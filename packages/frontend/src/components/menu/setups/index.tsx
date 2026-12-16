import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { MoreVerticalIcon, PlusIcon } from 'lucide-react';
import type { UserData } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button, IconButton } from '@aiostreams/ui/button';
import { relativeTime } from '@aiostreams/ui/core/format';
import { cn } from '@aiostreams/ui/core/styling';
import { DropdownMenu, DropdownMenuItem } from '@aiostreams/ui/dropdown-menu';
import { LoadingSpinner } from '@aiostreams/ui/loading-spinner';
import {
  ConfirmationDialog,
  useConfirmationDialog,
} from '@aiostreams/ui/shared/confirmation-dialog';
import { WAY_IN_TITLES, WaysIn, type WayIn } from '@/components/config-modal';
import { SettingsCard } from '@/components/shared/settings-card';
import { ConfigTemplatesModal } from '@/components/shared/templates';
import { useConfigAuth } from '@/context/config-auth';
import { useMenu } from '@/context/menu';
import { useSession } from '@/context/session';
import { freeName, useSetups } from '@/context/setups';
import { useStatus } from '@/context/status';
import {
  applyMigrations,
  freshConfig,
  hasWork,
  useUserData,
} from '@/context/userData';
import {
  deleteConfigProfile,
  updateConfigProfile,
  type ConfigProfile,
} from '@/lib/api';
import { setupDefaultsQuery } from '@/lib/queries';
import { withDefaults } from '@/lib/setup-defaults';
import { SetupDefaults } from './defaults';
import { messageOf, NameDialog, PasswordDialog, type Naming } from './dialogs';

function SetupCard({
  setup,
  here,
  busy,
  disabled,
  onOpen,
  onInstall,
  children,
}: {
  setup: ConfigProfile;
  /** It is the one on the page now. */
  here: boolean;
  busy: boolean;
  disabled: boolean;
  onOpen: () => void;
  onInstall: () => void;
  /** Its menu. */
  children: React.ReactNode;
}) {
  return (
    <li
      className={cn(
        'flex flex-col justify-between gap-6 rounded-xl bg-gray-950 p-5 ring-1 ring-inset',
        here ? 'ring-brand-400/60' : 'ring-transparent'
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-lg font-medium',
            here ? 'bg-brand-400 text-gray-950' : 'bg-gray-800 text-gray-200'
          )}
        >
          {[...setup.label][0].toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-medium text-white">
            {setup.label}
          </h3>
          <p className="mt-0.5 truncate text-sm text-[--muted]">
            {setup.needsRelink
              ? 'Its password was changed'
              : here
                ? 'Open now'
                : setup.lastOpenedAt
                  ? `Opened ${relativeTime(setup.lastOpenedAt)}`
                  : `Made ${relativeTime(setup.createdAt)}`}
          </p>
        </div>
        {children}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="sm"
          intent="white"
          loading={busy}
          disabled={disabled}
          onClick={onOpen}
        >
          {setup.needsRelink ? 'Add again' : 'Edit'}
        </Button>
        <Button
          size="sm"
          intent="gray-outline"
          disabled={disabled || setup.needsRelink}
          onClick={onInstall}
        >
          Install
        </Button>
      </div>
    </li>
  );
}

/** What an account is for, and the ways into one. */
export function SignedOut({ children }: { children: React.ReactNode }) {
  const { status } = useStatus();
  const { uuid } = useUserData();
  const { setPage } = useMenu();
  const [view, setView] = React.useState<WayIn>(
    status?.settings.signUp ? 'sign-up' : 'sign-in'
  );
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-16">
      <div className="max-w-xl space-y-4 text-base text-gray-300">
        {children}
        {uuid && (
          <p className="text-sm text-[--muted]">
            The setup you have open stays as it is. You can add it to your
            account once you are signed in.
          </p>
        )}
      </div>
      <SettingsCard title={WAY_IN_TITLES[view]}>
        <WaysIn
          view={view}
          onView={setView}
          onDone={() => {
            if (view === 'id') setPage('home');
          }}
        />
      </SettingsCard>
    </div>
  );
}

const link = 'text-[--brand] hover:underline';

/** What someone who signs in starts from: every setup in their account. */
export function Setups() {
  const { user } = useSession();
  const { status } = useStatus();
  const { uuid, userData, unsaved: changed } = useUserData();
  const { setPage } = useMenu();
  const { openSignIn, openSignOut } = useConfigAuth();
  const { setups, isLoading, open, create, copy, remove, reload } = useSetups();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [naming, setNaming] = React.useState<Naming | null>(null);
  const [leaving, setLeaving] = React.useState<ConfigProfile | null>(null);
  const [changing, setChanging] = React.useState(false);
  const [guide, setGuide] = React.useState(false);
  const { data: defaults } = useQuery({
    ...setupDefaultsQuery,
    enabled: !!user,
  });
  const file = React.useRef<HTMLInputElement>(null);
  const next = React.useRef<(() => void) | null>(null);

  const run = async (id: string, action: () => Promise<void>) => {
    setBusy(id);
    try {
      await action();
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = useConfirmationDialog({
    title: `Delete “${leaving?.label ?? ''}”`,
    description:
      'Its settings are gone and its install links stop working. This can’t be undone.',
    actionText: 'Delete',
    actionIntent: 'alert',
    onConfirm: () => {
      if (!leaving) return;
      void run(leaving.id, async () => {
        await remove(leaving);
        toast.success(`“${leaving.label}” is deleted`);
      });
    },
  });

  const discard = useConfirmationDialog({
    title: 'You have changes that are not saved',
    description:
      'Opening another setup drops them. Cancel and press Save first to keep them.',
    actionText: 'Drop the changes',
    actionIntent: 'alert',
    onConfirm: () => next.current?.(),
  });

  if (!user || !status) {
    return (
      <SignedOut>
        <p>
          With an account you keep several setups next to each other: one per
          language, one for the living room, or one for someone else.
        </p>
        <p>
          Each has its own addons, home screen and install link. You get to all
          of them with one username and password.
        </p>
      </SignedOut>
    );
  }
  if (isLoading) return <LoadingSpinner />;

  const unsaved = !uuid && hasWork(userData);
  const loose = !!uuid && !!setups && !setups.some((s) => s.uuid === uuid);

  /** Another setup takes the place of the one on the page. */
  const leave = (action: () => void) => {
    if (!(uuid ? changed : unsaved)) return action();
    next.current = action;
    discard.open();
  };

  const nameNew = (
    title: string,
    name: string,
    config: UserData,
    then: () => void
  ) =>
    setNaming({
      title,
      name: freeName(name, setups?.map((s) => s.label) ?? []),
      action: 'Create',
      submit: async (label) => {
        await create(label, config);
        then();
      },
    });

  const importFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    if (!picked) return;
    const text = await picked.text();
    if (file.current) file.current.value = '';
    try {
      const parsed = JSON.parse(text);
      if (parsed.metadata || !Array.isArray(parsed.presets)) throw new Error();
      delete parsed.uuid;
      delete parsed.trusted;
      nameNew(
        'Import a setup',
        parsed.addonName || 'Imported setup',
        { ...freshConfig(status), ...applyMigrations(parsed) },
        () => setPage('home')
      );
    } catch {
      toast.error('That file is not a Paladin export');
    }
  };

  const edit = (setup: ConfigProfile) => {
    if (setup.needsRelink) return openSignIn(setup.uuid);
    if (setup.uuid === uuid) return setPage('home');
    return leave(() =>
      run(setup.id, async () => {
        await open(setup);
        setPage('home');
      })
    );
  };

  const install = (setup: ConfigProfile) =>
    setup.uuid === uuid
      ? setPage('nuvio')
      : leave(() =>
          run(setup.id, async () => {
            await open(setup);
            setPage('nuvio');
          })
        );

  return (
    <div className="space-y-8">
      {(unsaved || loose) && (
        <Alert
          intent="info"
          description={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                {unsaved
                  ? 'You were making a setup that is not saved yet.'
                  : 'The setup you have open is not in your account yet.'}
              </span>
              <Button
                size="sm"
                intent="white"
                onClick={() =>
                  unsaved
                    ? nameNew('Save this setup', 'My setup', userData, () =>
                        toast.success('Saved')
                      )
                    : setPage('configuration')
                }
              >
                {unsaved ? 'Save it' : 'Add it'}
              </Button>
            </div>
          }
        />
      )}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {setups?.map((setup) => (
          <SetupCard
            key={setup.id}
            setup={setup}
            here={setup.uuid === uuid}
            busy={busy === setup.id}
            disabled={busy !== null}
            onOpen={() => edit(setup)}
            onInstall={() => install(setup)}
          >
            <DropdownMenu
              align="end"
              trigger={
                <IconButton
                  size="sm"
                  intent="gray-basic"
                  icon={<MoreVerticalIcon className="h-4 w-4" />}
                  aria-label={`More for ${setup.label}`}
                  disabled={busy !== null}
                />
              }
            >
              <DropdownMenuItem
                onSelect={() =>
                  setNaming({
                    title: 'Rename',
                    name: setup.label,
                    action: 'Rename',
                    submit: async (label) => {
                      await updateConfigProfile(setup.id, { label });
                      await reload();
                    },
                  })
                }
              >
                Rename
              </DropdownMenuItem>
              {setup.needsRelink ? (
                <DropdownMenuItem
                  onSelect={() =>
                    void run(setup.id, async () => {
                      await deleteConfigProfile(setup.id);
                      await reload();
                    })
                  }
                >
                  Remove from my setups
                </DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuItem
                    onSelect={() =>
                      void run(setup.id, async () => {
                        toast.success(`Copied to “${await copy(setup)}”`);
                      })
                    }
                  >
                    Make a copy
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-red-300"
                    onSelect={() => {
                      setLeaving(setup);
                      confirmDelete.open();
                    }}
                  >
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenu>
          </SetupCard>
        ))}
        <li>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              leave(() =>
                nameNew(
                  'New setup',
                  'My setup',
                  withDefaults(freshConfig(status), defaults ?? {}),
                  () => setGuide(true)
                )
              )
            }
            className="flex h-full min-h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gray-700 text-sm text-gray-300 transition-colors hover:border-gray-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <PlusIcon className="h-5 w-5" />
            New setup
          </button>
        </li>
      </ul>

      {setups && (
        <SetupDefaults
          setups={setups}
          leave={leave}
          onChanged={(changed) => {
            // The page still has it as it was.
            const here = changed.find((s) => s.uuid === uuid);
            if (here) void run(here.id, () => open(here));
          }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-[--border] pt-6 text-sm">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <button
            type="button"
            className={link}
            onClick={() => leave(() => file.current?.click())}
          >
            Import from a file
          </button>
          <button type="button" className={link} onClick={() => openSignIn()}>
            Add one with a user ID
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void importFile(e)}
          />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-[--muted]">
          <span>
            Signed in as <span className="text-white">{user.username}</span>
          </span>
          {user.source === 'account' && (
            <button
              type="button"
              className={link}
              onClick={() => setChanging(true)}
            >
              Change password
            </button>
          )}
          <button type="button" className={link} onClick={openSignOut}>
            Sign out
          </button>
        </div>
      </div>

      {naming && <NameDialog naming={naming} onClose={() => setNaming(null)} />}
      {changing && <PasswordDialog onClose={() => setChanging(false)} />}
      <ConfirmationDialog {...confirmDelete} />
      <ConfirmationDialog {...discard} />
      <ConfigTemplatesModal
        open={guide}
        onOpenChange={setGuide}
        startAtWelcome
        onStartFresh={() => setPage('services')}
      />
    </div>
  );
}
