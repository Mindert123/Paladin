import React from 'react';
import { toast } from 'sonner';
import type { ManagedAccount } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { LoadingSpinner } from '@aiostreams/ui/loading-spinner';
import { Modal } from '@aiostreams/ui/modal';
import { PasswordInput } from '@aiostreams/ui/password-input';
import {
  ConfirmationDialog,
  useConfirmationDialog,
} from '@aiostreams/ui/shared/confirmation-dialog';
import { TextInput } from '@aiostreams/ui/text-input';
import { DrillIn } from '@/app/configure/pages/rows';
import { SettingsCard } from '@/components/shared/settings-card';
import { useMenu } from '@/context/menu';
import { useSession } from '@/context/session';
import { signInToNuvio, signOutOfNuvio } from '@/lib/api';
import { Avatar } from '../nuvio/push';
import { SignedOut } from '../setups';
import { messageOf } from '../setups/dialogs';
import { ChangeDialog, type Draft } from './change-dialog';
import { AddonLogo, ProfileAddons } from './profile';
import {
  idOf,
  useAddonManager,
  type ManagedProfile,
  type Manager,
} from './use-addon-manager';

const LOGOS = 6;

function SignIn({ email = '', onDone }: { email?: string; onDone(): void }) {
  const [entered, setEntered] = React.useState({ email, password: '' });
  const [busy, setBusy] = React.useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await signInToNuvio(entered.email, entered.password);
      onDone();
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="space-y-4" onSubmit={(e) => void submit(e)}>
      <TextInput
        label="Email"
        type="email"
        autoComplete="username"
        required
        value={entered.email}
        onValueChange={(value) => setEntered({ ...entered, email: value })}
      />
      <PasswordInput
        label="Password"
        autoComplete="current-password"
        required
        value={entered.password}
        onValueChange={(value) => setEntered({ ...entered, password: value })}
        help="Used once to sign in and not stored. Paladin keeps the sign-in Nuvio returns, encrypted, until you disconnect."
      />
      <Button type="submit" intent="white" className="w-full" loading={busy}>
        Sign in to Nuvio
      </Button>
    </form>
  );
}

function ProfileCard({
  profile,
  source,
  manager,
  onOpen,
}: {
  profile: ManagedProfile;
  /** Whose addons it uses. */
  source?: ManagedProfile;
  manager: Manager;
  onOpen: () => void;
}) {
  const { addons } = profile;
  const down = addons.filter(
    (a) => a.enabled && manager.infoOf(a)?.state === 'down'
  ).length;
  const shared = !!source && source.id !== profile.id;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex h-full w-full flex-col justify-between gap-6 rounded-xl bg-gray-950 p-5 text-left transition-colors hover:bg-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      >
        <span className="flex w-full items-center gap-3">
          <Avatar profile={profile} style={{ width: 44, height: 44 }} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-medium text-white">
              {profile.name}
            </span>
            <span className="mt-0.5 block truncate text-sm text-[--muted]">
              {shared
                ? `Same addons as ${source.name}`
                : `${addons.length} ${addons.length === 1 ? 'addon' : 'addons'}`}
              {!shared && down > 0 && (
                <span className="text-red-300">
                  {' '}
                  · {down} {down === 1 ? 'does' : 'do'} not answer
                </span>
              )}
            </span>
          </span>
        </span>
        <span className="flex gap-1.5">
          {addons.slice(0, LOGOS).map((addon, i) => (
            <AddonLogo
              key={i}
              addon={addon}
              manager={manager}
              className={`h-8 w-8 ${addon.enabled && !shared ? '' : 'opacity-40'}`}
            />
          ))}
          {addons.length > LOGOS && (
            <span className="flex h-8 items-center px-1 text-sm text-[--muted]">
              +{addons.length - LOGOS}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

const link = 'text-sm text-[--brand] hover:underline';

/** The addons on every profile of every Nuvio account someone has. */
export function AddonManager() {
  const { user } = useSession();
  const { pageTab, setPage, back } = useMenu();
  const manager = useAddonManager();
  const { accounts, error, lists, reload } = manager;
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [signingIn, setSigningIn] = React.useState<string | null>(null);
  const [leaving, setLeaving] = React.useState<ManagedAccount | null>(null);

  const disconnect = useConfirmationDialog({
    title: `Disconnect ${leaving?.identity ?? ''}`,
    description:
      'Paladin signs out, and forgets this account and the earlier versions of its lists. The addons stay in Nuvio.',
    actionText: 'Disconnect',
    onConfirm: async () => {
      if (!leaving) return;
      try {
        await signOutOfNuvio(leaving.id);
      } catch (e) {
        toast.error(messageOf(e));
      }
      void reload();
    },
  });

  if (!user) {
    return (
      <SignedOut>
        <p>
          Sign in to Nuvio here once, and you see the addons of every profile
          side by side: yours, the children’s, or those of your parents.
        </p>
        <p>
          Add, remove, rename and reorder them, on one profile or on all of them
          at the same time. Your Paladin account keeps it together.
        </p>
      </SignedOut>
    );
  }
  if (error) return <Alert intent="alert" description={messageOf(error)} />;
  if (!accounts) return <LoadingSpinner />;

  const signedIn = () => {
    setSigningIn(null);
    void reload();
  };

  if (!accounts.length) {
    return (
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-16">
        <div className="max-w-xl space-y-4 text-base text-gray-300">
          <p>
            Sign in to Nuvio to see and change the addons of all its profiles.
          </p>
          <p>
            Before every change Paladin keeps the list as it was, so you can go
            back.
          </p>
        </div>
        <SettingsCard title="Sign in to Nuvio">
          <SignIn onDone={signedIn} />
        </SettingsCard>
      </div>
    );
  }

  const open = lists.find((list) => list.id === pageTab);

  return (
    <>
      {open ? (
        <DrillIn back="Addon manager" onBack={back}>
          <ProfileAddons
            key={open.id}
            list={open}
            manager={manager}
            onDraft={setDraft}
          />
        </DrillIn>
      ) : (
        <div className="space-y-10">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {lists.length > 1 && (
              <Button
                intent="white"
                onClick={() => setDraft({ op: 'add', targets: [] })}
              >
                Change several profiles
              </Button>
            )}
            <button
              type="button"
              className={link}
              onClick={() => setSigningIn('')}
            >
              Add another Nuvio account
            </button>
            <button
              type="button"
              className={link}
              onClick={() => void reload()}
            >
              Read from Nuvio again
            </button>
            <button
              type="button"
              className={link}
              disabled={manager.busy}
              title="So Nuvio picks up what you changed in them"
              onClick={() =>
                void manager.change(
                  lists.filter((list) => list.addons.length),
                  { op: 'reinstall' },
                  'Reinstalled on every profile'
                )
              }
            >
              Reinstall everywhere
            </button>
          </div>
          {accounts.map((account) => (
            <section key={account.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <h2 className="min-w-0 truncate text-lg font-medium text-white">
                  {account.identity}
                </h2>
                <button
                  type="button"
                  className={link}
                  onClick={() => {
                    setLeaving(account);
                    disconnect.open();
                  }}
                >
                  Disconnect
                </button>
              </div>
              {account.expired ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-950 p-5">
                  <p className="text-sm text-gray-300">
                    Nuvio asks you to sign in again.
                  </p>
                  <Button
                    size="sm"
                    intent="white"
                    onClick={() => setSigningIn(account.identity)}
                  >
                    Sign in
                  </Button>
                </div>
              ) : account.error ? (
                <Alert intent="alert" description={account.error} />
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {account.profiles.map((profile) => (
                    <ProfileCard
                      key={profile.id}
                      profile={profile}
                      source={account.profiles.find(
                        (p) => p.id === profile.addonsFrom
                      )}
                      manager={manager}
                      onOpen={() =>
                        setPage(
                          'addon-manager',
                          idOf({
                            account: account.id,
                            profile: profile.addonsFrom,
                          })
                        )
                      }
                    />
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      {draft && (
        <ChangeDialog
          start={draft}
          manager={manager}
          onClose={() => setDraft(null)}
        />
      )}
      <Modal
        open={signingIn !== null}
        onOpenChange={(isOpen) => !isOpen && setSigningIn(null)}
        title="Sign in to Nuvio"
      >
        <SignIn email={signingIn ?? ''} onDone={signedIn} />
      </Modal>
      <ConfirmationDialog {...disconnect} />
    </>
  );
}
