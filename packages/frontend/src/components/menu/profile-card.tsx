import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@aiostreams/ui/button';
import { PasswordInput } from '@aiostreams/ui/password-input';
import { TextInput } from '@aiostreams/ui/text-input';
import { SettingsCard } from '@/components/shared/settings-card';
import { LoginDetails } from '@/components/shared/create-config';
import { useMenu } from '@/context/menu';
import { useSession } from '@/context/session';
import { useUserData } from '@/context/userData';
import { configProfilesQuery } from '@/lib/queries';
import {
  saveConfigProfile,
  updateConfigProfile,
  deleteConfigProfile,
  openConfigProfile,
} from '@/lib/api';

/** Saving is explicit because it puts the config password on the server. */
export function ProfileCard() {
  const { user: sessionUser } = useSession();
  const { uuid, password } = useUserData();
  const { setPage } = useMenu();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    ...configProfilesQuery,
    enabled: Boolean(sessionUser),
  });
  const profile = data?.profiles.find((p) => p.uuid === uuid) ?? null;

  const [label, setLabel] = React.useState('');
  const [alias, setAlias] = React.useState('');
  const [typed, setTyped] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [login, setLogin] = React.useState<{
    uuid: string;
    password: string;
  } | null>(null);

  React.useEffect(() => {
    setLabel(profile?.label ?? '');
    setAlias(profile?.alias ?? '');
  }, [profile?.id, profile?.label, profile?.alias]);
  React.useEffect(() => setLogin(null), [uuid]);

  if (!uuid) return null;
  if (!sessionUser) {
    return (
      <SettingsCard
        title="Your account"
        description="Keep this setup in an account with a username, next to others you make."
      >
        <Button
          intent="gray-outline"
          size="sm"
          onClick={() => setPage('setups')}
        >
          Sign in or create one
        </Button>
      </SettingsCard>
    );
  }
  // A restored sign-in does not hold the password, so saving asks for it again.
  const savePassword = password || typed;

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await action();
      await queryClient.invalidateQueries({
        queryKey: configProfilesQuery.queryKey,
      });
      if (success) toast.success(success);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsCard
      title={profile ? 'In your account' : 'Your account'}
      description={
        profile
          ? 'Open it from My setups, without its own password.'
          : `Add this setup to ${sessionUser.username}, so you find it under My setups.`
      }
    >
      {!profile ? (
        <div className="flex flex-col sm:flex-row sm:items-end gap-2">
          <TextInput
            label="Name"
            value={label}
            onValueChange={setLabel}
            placeholder="Optional"
            className="flex-1"
          />
          {!password && (
            <PasswordInput
              label="Password"
              value={typed}
              onValueChange={setTyped}
              placeholder="This configuration's password"
              className="flex-1"
            />
          )}
          <Button
            intent="white"
            rounded
            loading={busy}
            disabled={!savePassword}
            onClick={() =>
              run(
                () =>
                  saveConfigProfile(
                    uuid,
                    savePassword,
                    label.trim() || undefined
                  ),
                'Saved to your account'
              )
            }
          >
            Add to my setups
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
            <TextInput
              label="Name"
              value={label}
              onValueChange={setLabel}
              className="flex-1"
            />
            <Button
              intent="gray-subtle"
              rounded
              loading={busy}
              disabled={!label.trim() || label.trim() === profile.label}
              onClick={() =>
                run(
                  () =>
                    updateConfigProfile(profile.id, { label: label.trim() }),
                  'Renamed'
                )
              }
            >
              Rename
            </Button>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-col sm:flex-row sm:items-end gap-2">
              <TextInput
                label="Share alias"
                value={alias}
                onValueChange={setAlias}
                placeholder="Optional, e.g. living-room"
                className="flex-1"
              />
              <Button
                intent="gray-subtle"
                rounded
                loading={busy}
                disabled={alias.trim().toLowerCase() === (profile.alias ?? '')}
                onClick={() =>
                  run(
                    () =>
                      updateConfigProfile(profile.id, {
                        alias: alias.trim() ? alias.trim() : null,
                      }),
                    alias.trim() ? 'Alias set' : 'Alias removed'
                  )
                }
              >
                {alias.trim() ? 'Set alias' : 'Clear alias'}
              </Button>
            </div>
            <p className="text-sm text-[--muted]">
              {profile.alias
                ? 'Your manifest URL and sign-in picker address use this alias. Anyone with it can install this configuration, so treat it like the long URL, and keep it hard to guess.'
                : 'An alias shortens your manifest URL and sign-in picker address. It replaces the user ID and password in them, so it grants the same access.'}
            </p>
          </div>

          {login && <LoginDetails {...login} />}
          {!login && !profile.needsRelink ? (
            <Button
              intent="gray-subtle"
              rounded
              size="sm"
              loading={busy}
              onClick={() =>
                run(async () => setLogin(await openConfigProfile(profile.id)))
              }
            >
              Show its user ID and password
            </Button>
          ) : (
            // Only next to its login: outside the account that is the way in.
            <>
              {login && (
                <p className="text-sm text-[--muted]">
                  Outside your account, these two are the only way to open this
                  setup. Keep them before you remove it.
                </p>
              )}
              <Button
                intent="alert-subtle"
                rounded
                size="sm"
                loading={busy}
                onClick={() =>
                  run(
                    () => deleteConfigProfile(profile.id),
                    'Removed from your account. The setup itself still works.'
                  )
                }
              >
                Remove from your account
              </Button>
            </>
          )}
        </div>
      )}
    </SettingsCard>
  );
}
