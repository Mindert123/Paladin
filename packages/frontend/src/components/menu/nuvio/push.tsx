import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NuvioProfile } from '@aiostreams/core';
import { toast } from 'sonner';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { LoadingSpinner } from '@aiostreams/ui/loading-spinner';
import { Modal } from '@aiostreams/ui/modal';
import {
  ConfirmationDialog,
  useConfirmationDialog,
} from '@aiostreams/ui/shared/confirmation-dialog';
import { Switch } from '@aiostreams/ui/switch';
import {
  PlatformCredentialFields,
  initialCredentialState,
  platformCredentialsComplete,
  platformLinkInput,
  type PlatformCredentialState,
} from '@/components/shared/linked-accounts/platform-credential-fields';
import {
  PushTargetsField,
  pushTargetsToUrls,
  type PushTarget,
} from '@/components/shared/linked-accounts/push-targets-field';
import { Pick } from '@/components/shared/pick';
import { useUserData } from '@/context/userData';
import {
  fetchNuvioProfiles,
  linkAccount,
  pushLinkedAccount,
  unlinkAccount,
  updateLinkedAccount,
  type Credentials,
  type LinkedAccount,
} from '@/lib/api';
import { parseVariantIds } from '@/lib/manifest-url';
import {
  linkedAccountPlatformsQuery,
  linkedAccountsQuery,
  LINKED_ACCOUNTS_QUERY_ROOT,
} from '@/lib/queries';
import { relativeTime } from '../linked-accounts';
import { LocalAddressAlert, useBaseUrl } from './nuvio-link';

const messageOf = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Try again.';

export function Avatar({
  profile,
  style,
}: {
  profile: Pick<NuvioProfile, 'name' | 'color' | 'avatar'>;
  style?: React.CSSProperties;
}) {
  const [broken, setBroken] = React.useState(false);
  return (
    <span
      aria-hidden
      className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-700 text-sm font-medium text-white"
      style={{ backgroundColor: profile.color, ...style }}
    >
      {profile.avatar && !broken ? (
        <img
          src={profile.avatar}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        profile.name.slice(0, 1)
      )}
    </span>
  );
}

function Choice({
  legend,
  children,
}: {
  legend: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium text-white">{legend}</legend>
      {children}
    </fieldset>
  );
}

const Line = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-1 text-sm text-[--muted]">{children}</p>
);

/** Asks which profiles to push to and how, remembers it, and pushes. */
export function NuvioPushDialog({
  account,
  credentials,
  manifestUrl,
  onClose,
}: {
  account: LinkedAccount;
  credentials: Credentials;
  manifestUrl: string;
  onClose: () => void;
}) {
  const { userData, uuid, encryptedPassword, unsaved } = useUserData();
  const baseUrl = useBaseUrl();
  const queryClient = useQueryClient();
  const settings = account.config.nuvio;
  const last = settings?.profiles ?? [];
  const variants = userData.variants ?? [];
  const collections = userData.nuvioCollections ?? [];

  const { data: profiles, error } = useQuery({
    queryKey: ['nuvio-profiles', account.id],
    queryFn: () => fetchNuvioProfiles(credentials, account.id),
    retry: false,
    staleTime: 0,
  });
  const [picked, setPicked] = React.useState<number[] | null>(null);
  // Nothing to choose with one profile. With more, start from the last choice.
  const selected = (
    picked ?? (profiles?.length === 1 ? [profiles[0].id] : last)
  ).filter((id) => profiles?.some((profile) => profile.id === id));

  const [layout, setLayout] = React.useState(settings?.layout ?? true);
  const [order, setOrder] = React.useState(settings?.order ?? 'paladin');
  // Not remembered: later pushes should never empty a profile unasked.
  const [replace, setReplace] = React.useState(false);
  const [targets, setTargets] = React.useState<PushTarget[]>(
    account.config.manifestUrls.map(parseVariantIds)
  );
  const [pushing, setPushing] = React.useState(false);

  const push = async () => {
    setPushing(true);
    try {
      await updateLinkedAccount(credentials, account.id, {
        nuvio: { profiles: selected, layout, order },
        manifestUrls: variants.length
          ? pushTargetsToUrls(targets, {
              baseUrl,
              uuid: uuid ?? '',
              encryptedPassword: encryptedPassword ?? undefined,
            })
          : [manifestUrl],
      });
      await pushLinkedAccount(credentials, account.id, {
        replaceCollections: layout && collections.length > 0 && replace,
      });
      toast.success('Pushed. Close Nuvio and open it again to see it.');
      onClose();
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setPushing(false);
      void queryClient.invalidateQueries({
        queryKey: LINKED_ACCOUNTS_QUERY_ROOT,
      });
    }
  };

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && !pushing) onClose();
      }}
      title="Push to Nuvio"
      description="Puts Paladin on the profiles you pick. Their other addons stay."
      contentClass="max-w-xl"
    >
      <div className="min-w-0 space-y-6">
        <LocalAddressAlert />
        {unsaved && (
          <Alert
            intent="info"
            description="You have unsaved changes. Nuvio gets what you last saved."
          />
        )}

        {error ? (
          <Alert intent="alert" description={messageOf(error)} />
        ) : !profiles ? (
          <LoadingSpinner />
        ) : (
          <Choice legend="Profiles">
            {profiles.map((profile) => {
              const source = profiles.find((p) => p.id === profile.addonsFrom);
              return (
                <Pick
                  key={profile.id}
                  selected={selected.includes(profile.id)}
                  onSelect={() =>
                    setPicked(
                      selected.includes(profile.id)
                        ? selected.filter((id) => id !== profile.id)
                        : [...selected, profile.id]
                    )
                  }
                  icon={<Avatar profile={profile} />}
                  title={profile.name}
                  tag={
                    last.includes(profile.id)
                      ? 'Last used'
                      : profile.locked
                        ? 'Locked'
                        : undefined
                  }
                >
                  {profile.addonsFrom !== profile.id && (
                    <Line>
                      Shares its addons with {source?.name ?? 'the first one'},
                      so Paladin shows up there too.
                    </Line>
                  )}
                </Pick>
              );
            })}
          </Choice>
        )}

        {profiles && (
          <>
            <PushTargetsField
              variants={variants}
              value={targets}
              onChange={setTargets}
              baseUrl={baseUrl}
              uuid={uuid ?? ''}
              encryptedPassword={encryptedPassword ?? undefined}
            />

            <Switch
              side="right"
              label="Push my home layout"
              help="Your collections and the order of the rows on the home screen."
              value={layout}
              onValueChange={setLayout}
            />

            {layout && collections.length > 0 && (
              <Choice legend="How should collections be pushed?">
                <Pick
                  group="nuvio-collections"
                  selected={!replace}
                  onSelect={() => setReplace(false)}
                  title="Merge with existing collections"
                >
                  <Line>
                    Updates the ones from Paladin, adds new ones and removes
                    those you deleted here. Other collections stay.
                  </Line>
                </Pick>
                <Pick
                  group="nuvio-collections"
                  selected={replace}
                  onSelect={() => setReplace(true)}
                  title="Replace all collections"
                >
                  <Line>
                    Deletes every collection on the profiles you picked and puts
                    yours there. This can’t be undone, and is done only this
                    once.
                  </Line>
                </Pick>
              </Choice>
            )}

            {layout && (
              <Choice legend="How should your home row order be pushed?">
                <Pick
                  group="nuvio-order"
                  selected={order === 'paladin'}
                  onSelect={() => setOrder('paladin')}
                  title="Use my Paladin order"
                >
                  <Line>
                    Rows and collections get the order you gave them here. Rows
                    from other addons keep their place around them.
                  </Line>
                </Pick>
                <Pick
                  group="nuvio-order"
                  selected={order === 'nuvio'}
                  onSelect={() => setOrder('nuvio')}
                  title="Keep my Nuvio order"
                >
                  <Line>
                    Nothing on your devices moves. New rows and collections go
                    at the bottom.
                  </Line>
                </Pick>
              </Choice>
            )}
          </>
        )}

        <div className="flex justify-end gap-2">
          <Button intent="gray-outline" disabled={pushing} onClick={onClose}>
            Cancel
          </Button>
          <Button
            intent="white"
            loading={pushing}
            disabled={!selected.length}
            onClick={() => void push()}
          >
            Push to Nuvio
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function SignIn({
  credentials,
  manifestUrl,
  onSignedIn,
}: {
  credentials: Credentials;
  manifestUrl: string;
  onSignedIn: (account: LinkedAccount) => void;
}) {
  const platform = useQuery(
    linkedAccountPlatformsQuery(credentials)
  ).data?.find((entry) => entry.id === 'nuvio');
  const [entered, setEntered] = React.useState<PlatformCredentialState | null>(
    null
  );
  const [busy, setBusy] = React.useState(false);
  if (!platform) return null;
  const state = entered ?? initialCredentialState(platform);

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      onSignedIn(
        await linkAccount(credentials, {
          platform: 'nuvio',
          input: platformLinkInput(platform, state),
          manifestUrls: [manifestUrl],
        })
      );
      setEntered(null);
    } catch (e) {
      toast.error(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={(e) => void signIn(e)}>
      <PlatformCredentialFields
        platform={platform}
        value={state}
        onChange={setEntered}
      />
      <Button
        type="submit"
        intent="white"
        className="w-full"
        loading={busy}
        disabled={!platformCredentialsComplete(platform, state)}
      >
        Sign in to Nuvio
      </Button>
    </form>
  );
}

/** The Nuvio accounts this configuration is pushed to, or a way to add one. */
export function NuvioPush({ manifestUrl }: { manifestUrl: string }) {
  const { uuid, password } = useUserData();
  const credentials = { uuid: uuid ?? '', password };
  const queryClient = useQueryClient();
  const { data } = useQuery(linkedAccountsQuery(credentials));
  const accounts = data?.filter((account) => account.platform === 'nuvio');
  const [pushing, setPushing] = React.useState<LinkedAccount | null>(null);
  const [signingIn, setSigningIn] = React.useState(false);
  const [leaving, setLeaving] = React.useState<LinkedAccount | null>(null);
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: LINKED_ACCOUNTS_QUERY_ROOT });

  const disconnect = useConfirmationDialog({
    title: 'Disconnect from Nuvio',
    description:
      'Paladin signs out and forgets this account. What you pushed stays in Nuvio.',
    actionText: 'Disconnect',
    onConfirm: async () => {
      if (!leaving) return;
      try {
        await unlinkAccount(credentials, leaving.id);
      } catch (e) {
        toast.error(messageOf(e));
      }
      void reload();
    },
  });

  const status = (account: LinkedAccount) => {
    if (account.lastStatus === 'expired') return 'Sign in again';
    if (account.lastStatus === 'error')
      return account.lastError ?? 'The last push failed';
    return account.lastSyncedAt
      ? `Pushed ${relativeTime(account.lastSyncedAt)}`
      : 'Signed in, not pushed yet';
  };

  return (
    <>
      {!accounts ? (
        <LoadingSpinner />
      ) : (
        <>
          {accounts.map((account) => (
            <div
              key={account.id}
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm text-white">
                  {account.identity}
                </p>
                <p className="text-sm text-[--muted]">{status(account)}</p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  intent="gray-outline"
                  onClick={() => {
                    setLeaving(account);
                    disconnect.open();
                  }}
                >
                  Disconnect
                </Button>
                {account.lastStatus !== 'expired' && (
                  <Button
                    size="sm"
                    intent="white"
                    onClick={() => setPushing(account)}
                  >
                    Push to Nuvio
                  </Button>
                )}
              </div>
            </div>
          ))}
          {accounts.every((account) => account.lastStatus === 'expired') && (
            <Button
              intent="white"
              className="w-full shadow-md"
              onClick={() => setSigningIn(true)}
            >
              Sign in to Nuvio
            </Button>
          )}
        </>
      )}
      <Modal
        open={signingIn}
        onOpenChange={setSigningIn}
        title="Sign in to Nuvio"
        description="After this you pick your profiles."
      >
        <SignIn
          credentials={credentials}
          manifestUrl={manifestUrl}
          onSignedIn={(account) => {
            setSigningIn(false);
            setPushing(account);
            void reload();
          }}
        />
      </Modal>
      {pushing && (
        <NuvioPushDialog
          account={pushing}
          credentials={credentials}
          manifestUrl={manifestUrl}
          onClose={() => setPushing(null)}
        />
      )}
      <ConfirmationDialog {...disconnect} />
    </>
  );
}
