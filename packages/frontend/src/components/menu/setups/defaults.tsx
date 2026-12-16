import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserData } from '@aiostreams/core';
import { Button } from '@aiostreams/ui/button';
import { Checkbox } from '@aiostreams/ui/checkbox';
import { LoadingSpinner } from '@aiostreams/ui/loading-spinner';
import { Modal } from '@aiostreams/ui/modal';
import { Select } from '@aiostreams/ui/select';
import { toast } from 'sonner';
import {
  APIError,
  loadRawUserConfig,
  openConfigProfile,
  saveSetupDefaults,
  updateUserConfig,
  type ConfigProfile,
} from '@/lib/api';
import { setupDefaultsQuery } from '@/lib/queries';
import {
  defaultsFrom,
  PARTS,
  partsIn,
  withDefaults,
} from '@/lib/setup-defaults';
import { messageOf } from './dialogs';

const toggled = (list: string[], id: string) =>
  list.includes(id) ? list.filter((other) => other !== id) : [...list, id];

const listed = (names: string[]) =>
  new Intl.ListFormat('en', { type: 'conjunction' }).format(names);

/** Waits when there were many requests just now, as several setups take. */
async function patiently<T>(request: () => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      return await request();
    } catch (error) {
      if (!(error instanceof APIError && error.status === 429) || tries > 5)
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

async function read(setup: ConfigProfile) {
  const { uuid, password } = await patiently(() => openConfigProfile(setup.id));
  const { userData } = await patiently(() => loadRawUserConfig(uuid, password));
  return { uuid, password, userData };
}

/** A row with a checkbox, and what it stands for. */
function Choice({
  name,
  description,
  checked,
  disabled,
  onToggle,
}: {
  name: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="px-4 py-3">
      <Checkbox
        label={name}
        help={description}
        value={checked}
        disabled={disabled}
        onValueChange={onToggle}
      />
    </li>
  );
}

const choices =
  'divide-y divide-[--border] overflow-hidden rounded-xl bg-gray-950';

/** Takes the defaults from a setup that is as someone likes it. */
function TakeDialog({
  setups,
  current,
  onSave,
  onClose,
}: {
  setups: ConfigProfile[];
  /** The parts that are in the defaults now. */
  current: string[];
  onSave: (data: Partial<UserData>) => Promise<void>;
  onClose: () => void;
}) {
  const [from, setFrom] = React.useState(setups[0].id);
  const [parts, setParts] = React.useState(
    current.length ? current : PARTS.map((p) => p.id)
  );
  const [busy, setBusy] = React.useState(false);
  const setup = useQuery({
    queryKey: ['setup-for-defaults', from],
    queryFn: () => read(setups.find((s) => s.id === from)!),
    staleTime: 0,
    // It has keys in it.
    gcTime: 0,
    retry: false,
  });
  const found = setup.data?.userData;
  const has = partsIn(found ?? {}).map((p) => p.id);
  const chosen = parts.filter((id) => has.includes(id));
  return (
    <Modal
      open
      onOpenChange={(open) => !open && !busy && onClose()}
      title="Defaults for new setups"
      description="Choose a setup that is as you like it, and what to take from it."
      footer={
        <>
          <Button intent="gray-outline" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            intent="primary"
            loading={busy}
            disabled={!found || !chosen.length}
            onClick={async () => {
              setBusy(true);
              try {
                await onSave(defaultsFrom(found!, chosen));
                onClose();
              } catch (error) {
                toast.error(messageOf(error));
              } finally {
                setBusy(false);
              }
            }}
          >
            Save defaults
          </Button>
        </>
      }
    >
      <Select
        label="Take them from"
        options={setups.map((s) => ({ value: s.id, label: s.label }))}
        value={from}
        onValueChange={(id) => id && setFrom(id)}
      />
      {setup.isPending ? (
        <LoadingSpinner />
      ) : setup.isError ? (
        <p className="text-sm text-[--muted]">{messageOf(setup.error)}</p>
      ) : (
        <ul className={choices}>
          {PARTS.map(({ id, name, description }) => (
            <Choice
              key={id}
              name={name}
              description={
                has.includes(id) ? description : 'Not set in this setup.'
              }
              checked={chosen.includes(id)}
              disabled={!has.includes(id)}
              onToggle={() => setParts(toggled(parts, id))}
            />
          ))}
        </ul>
      )}
    </Modal>
  );
}

/** Puts the defaults into setups someone already has. */
function UseDialog({
  setups,
  defaults,
  onDone,
  onClose,
}: {
  setups: ConfigProfile[];
  defaults: Partial<UserData>;
  onDone: (changed: ConfigProfile[]) => void;
  onClose: () => void;
}) {
  const [chosen, setChosen] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const names = partsIn(defaults).map((p) => p.name);
  const apply = async () => {
    setBusy(true);
    const changed: ConfigProfile[] = [];
    for (const setup of setups.filter((s) => chosen.includes(s.id))) {
      try {
        const { uuid, password, userData } = await read(setup);
        const next = withDefaults(userData, defaults);
        await patiently(() => updateUserConfig(uuid, next, password));
        changed.push(setup);
      } catch (error) {
        toast.error(`${setup.label}: ${messageOf(error)}`);
      }
    }
    setBusy(false);
    if (!changed.length) return;
    toast.success(`Changed ${listed(changed.map((s) => s.label))}`);
    onClose();
    onDone(changed);
  };
  return (
    <Modal
      open
      onOpenChange={(open) => !open && !busy && onClose()}
      title="Use in setups you have"
      description={`This replaces what they have now for: ${listed(names)}. That can't be undone. Addons and home screens stay as they are.`}
      footer={
        <>
          <Button intent="gray-outline" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            intent="primary"
            loading={busy}
            disabled={!chosen.length}
            onClick={() => void apply()}
          >
            Change {chosen.length || ''}{' '}
            {chosen.length === 1 ? 'setup' : 'setups'}
          </Button>
        </>
      }
    >
      <ul className={choices}>
        {setups.map(({ id, label }) => (
          <Choice
            key={id}
            name={label}
            checked={chosen.includes(id)}
            onToggle={() => setChosen(toggled(chosen, id))}
          />
        ))}
      </ul>
    </Modal>
  );
}

/** What a new setup starts with, so nobody enters the same keys twice. */
export function SetupDefaults({
  setups,
  leave,
  onChanged,
}: {
  setups: ConfigProfile[];
  /** Asks first when there are changes on the page that would be lost. */
  leave: (action: () => void) => void;
  onChanged: (setups: ConfigProfile[]) => void;
}) {
  const queryClient = useQueryClient();
  const { data: defaults } = useQuery(setupDefaultsQuery);
  const [dialog, setDialog] = React.useState<'take' | 'use' | null>(null);
  const usable = setups.filter((s) => !s.needsRelink);
  if (!defaults || !usable.length) return null;
  const parts = partsIn(defaults);
  const save = async (data: Partial<UserData>) => {
    await saveSetupDefaults(data);
    await queryClient.invalidateQueries(setupDefaultsQuery);
  };
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-xl bg-gray-950 p-5">
      <div className="min-w-0 flex-[1_1_20rem]">
        <h2 className="text-base font-medium text-white">
          Defaults for new setups
        </h2>
        <p className="mt-0.5 text-sm text-[--muted]">
          {parts.length
            ? `New setups start with these: ${listed(parts.map((p) => p.name))}.`
            : 'Let new setups start with your accounts, keys and preferences, so you enter them once.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          intent="gray-outline"
          onClick={() => setDialog('take')}
        >
          {parts.length ? 'Change' : 'Choose them'}
        </Button>
        {parts.length > 0 && (
          <>
            <Button
              size="sm"
              intent="gray-outline"
              onClick={() => leave(() => setDialog('use'))}
            >
              Use in setups you have
            </Button>
            <Button
              size="sm"
              intent="gray-subtle"
              onClick={() =>
                save({}).then(
                  () =>
                    toast.success('New setups start empty again', {
                      action: {
                        label: 'Undo',
                        onClick: () => void save(defaults),
                      },
                    }),
                  (error) => toast.error(messageOf(error))
                )
              }
            >
              Clear
            </Button>
          </>
        )}
      </div>
      {dialog === 'take' && (
        <TakeDialog
          setups={usable}
          current={parts.map((p) => p.id)}
          onSave={async (data) => {
            await save(data);
            toast.success('Your next new setup starts with these');
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'use' && (
        <UseDialog
          setups={usable}
          defaults={defaults}
          onDone={onChanged}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  );
}
