import React from 'react';
import type { RequestedChange } from '@aiostreams/core';
import { Button } from '@aiostreams/ui/button';
import { Modal } from '@aiostreams/ui/modal';
import { Select } from '@aiostreams/ui/select';
import { TextInput } from '@aiostreams/ui/text-input';
import { Pick } from '@/components/shared/pick';
import { LocalAddressAlert } from '../nuvio/nuvio-link';
import { Avatar } from '../nuvio/push';
import { hostOf, type AddonList, type Manager } from './use-addon-manager';

type Op = 'add' | 'setup' | 'replace' | 'remove' | 'copy';

export interface Draft {
  op: Op;
  /** Ids of the lists to change. */
  targets: string[];
  url?: string;
  setup?: string;
  key?: string;
  /** Id of the list to copy. */
  from?: string;
}

const OPS: Record<Op, { label: string; action: string; done: string }> = {
  add: { label: 'Add an addon', action: 'Add', done: 'Added' },
  setup: { label: 'Use one of my setups', action: 'Use it', done: 'Setup set' },
  replace: { label: 'Replace an addon', action: 'Replace', done: 'Replaced' },
  remove: { label: 'Remove an addon', action: 'Remove', done: 'Removed' },
  copy: { label: 'Copy a whole list', action: 'Copy', done: 'Copied' },
};

const Muted = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm text-[--muted]">{children}</p>
);

/** One change, on as many profiles as wanted. */
export function ChangeDialog({
  start,
  manager,
  onClose,
}: {
  start: Draft;
  manager: Manager;
  onClose: () => void;
}) {
  const { lists, setups, busy, nameOf, change } = manager;
  const [draft, setDraft] = React.useState(start);
  const set = (patch: Partial<Draft>) =>
    setDraft((prev) => ({ ...prev, ...patch }));
  const { op } = draft;
  const url = draft.url ?? '';

  const addons = new Map(
    lists.flatMap((list) => list.addons.map((a) => [a.key, a] as const))
  );
  const key = addons.has(draft.key ?? '') ? draft.key! : [...addons.keys()][0];
  const setup = draft.setup ?? setups[0]?.id;
  const from = draft.from ?? lists[0]?.id;

  const fits = (list: AddonList) =>
    op === 'copy'
      ? list.id !== from
      : op === 'add' || op === 'setup'
        ? true
        : list.addons.some((a) => a.key === key);
  const shown = lists.filter(fits);
  const targets = shown.filter((list) => draft.targets.includes(list.id));
  const several = new Set(lists.map((l) => l.account)).size > 1;

  const requested = (): RequestedChange | null => {
    switch (op) {
      case 'add':
        return url.trim() ? { op, url: url.trim() } : null;
      case 'setup':
        return setup ? { op, setup } : null;
      case 'replace':
        return key && url.trim() ? { op, key, url: url.trim() } : null;
      case 'remove':
        return key ? { op, key } : null;
      case 'copy': {
        const list = lists.find((l) => l.id === from);
        if (!list) return null;
        const { account, profile } = list;
        return { op, from: { account, profile } };
      }
    }
  };
  const ready = requested();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (ready && (await change(targets, ready, OPS[op].done))) onClose();
  };

  const titleOf = (list: AddonList) =>
    several ? `${list.owner.name} (${list.identity})` : list.owner.name;

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !busy && onClose()}
      title="Change profiles"
      description="You can undo it afterwards."
      contentClass="max-w-xl"
    >
      <form className="min-w-0 space-y-6" onSubmit={(e) => void submit(e)}>
        <Select
          label="What to do"
          value={op}
          options={(Object.keys(OPS) as Op[])
            .filter((id) => id !== 'setup' || setups.length)
            .filter((id) => id !== 'copy' || lists.length > 1)
            .map((id) => ({ value: id, label: OPS[id].label }))}
          onValueChange={(value) => set({ op: value as Op })}
        />

        {op === 'setup' && (
          <>
            <LocalAddressAlert />
            <Select
              label="Setup"
              value={setup}
              options={setups.map((s) => ({ value: s.id, label: s.label }))}
              onValueChange={(value) => set({ setup: value })}
              help="Takes the place of the setup a profile has now. Its other addons stay."
            />
          </>
        )}
        {(op === 'replace' || op === 'remove') && (
          <Select
            label="Addon"
            value={key}
            options={[...addons.values()].map((a) => ({
              value: a.key,
              label: `${nameOf(a)} · ${hostOf(a.url)}`,
            }))}
            onValueChange={(value) => set({ key: value })}
          />
        )}
        {(op === 'add' || op === 'replace') && (
          <TextInput
            label={op === 'add' ? 'Link to the addon' : 'Link to the new one'}
            placeholder="https://…/manifest.json"
            autoFocus={!url}
            value={url}
            onValueChange={(value) => set({ url: value })}
            help="The install link from the addon's own page."
          />
        )}
        {op === 'copy' && (
          <Select
            label="From"
            value={from}
            options={lists.map((l) => ({
              value: l.id,
              label: `${titleOf(l)} · ${l.addons.length} addons`,
            }))}
            onValueChange={(value) => set({ from: value })}
            help="The profiles you pick get exactly this list. What they have now is replaced."
          />
        )}

        <fieldset className="space-y-2">
          <div className="mb-2 flex items-center justify-between gap-4">
            <legend className="float-left text-sm font-medium text-white">
              {op === 'copy' ? 'To' : 'Profiles'}
            </legend>
            {shown.length > 1 && (
              <button
                type="button"
                className="text-sm text-[--brand] hover:underline"
                onClick={() =>
                  set({
                    targets:
                      targets.length === shown.length
                        ? []
                        : shown.map((list) => list.id),
                  })
                }
              >
                {targets.length === shown.length ? 'None' : 'All'}
              </button>
            )}
          </div>
          {shown.map((list) => (
            <Pick
              key={list.id}
              selected={targets.includes(list)}
              onSelect={() =>
                set({
                  targets: targets.includes(list)
                    ? draft.targets.filter((id) => id !== list.id)
                    : [...draft.targets, list.id],
                })
              }
              icon={<Avatar profile={list.owner} />}
              title={titleOf(list)}
            >
              {list.sharedWith.length > 0 && (
                <Muted>
                  Also for {list.sharedWith.map((p) => p.name).join(', ')}
                </Muted>
              )}
            </Pick>
          ))}
        </fieldset>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            intent="gray-outline"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            intent="white"
            loading={busy}
            disabled={!ready || !targets.length}
          >
            {OPS[op].action}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
