import React from 'react';
import { toast } from 'sonner';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { Checkbox } from '@aiostreams/ui/checkbox';
import { LoadingSpinner } from '@aiostreams/ui/loading-spinner';
import { Modal } from '@aiostreams/ui/modal';
import { PasswordInput } from '@aiostreams/ui/password-input';
import { TextInput } from '@aiostreams/ui/text-input';
import { AccountForm } from '@/components/shared/account-form';
import { useSession } from '@/context/session';
import { freeName, useSetups } from '@/context/setups';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { saveConfigProfile, type ConfigProfile } from '@/lib/api';

interface ConfigModalProps {
  open: boolean;
  onSuccess: () => void;
  onOpenChange: (v: boolean) => void;
  initialUuid?: string;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not open it. Try again.';

/** Opens one configuration with its own user ID and password. */
function IdForm({
  initialUuid,
  onSuccess,
}: {
  initialUuid?: string;
  onSuccess: () => void;
}) {
  const { user } = useSession();
  const { status } = useStatus();
  const { setups, load, reload } = useSetups();
  const sessionsEnabled = status?.settings.configSessionsEnabled !== false;
  const [uuid, setUuid] = React.useState(initialUuid ?? '');
  const [password, setPassword] = React.useState('');
  const [keep, setKeep] = React.useState(true);
  const [name, setName] = React.useState('');
  const [remember, setRemember] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const id = uuid.trim();
      await load({ uuid: id, password }, remember);
      if (user && keep) {
        const known = setups?.find((s) => s.uuid === id);
        const others = (setups ?? []).filter((s) => s !== known);
        try {
          await saveConfigProfile(
            id,
            password,
            freeName(
              name.trim() || known?.label || '',
              others.map((s) => s.label)
            )
          );
          void reload();
        } catch (error) {
          // It did open, so this is not a failed sign in.
          toast.error(`Opened, but not added: ${messageOf(error)}`);
        }
      }
      onSuccess();
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextInput
        label="User ID"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={uuid}
        onValueChange={setUuid}
        required
        readOnly={!!initialUuid}
        className={initialUuid ? 'opacity-50' : undefined}
      />
      <PasswordInput
        label="Password"
        name="password"
        value={password}
        onValueChange={setPassword}
        required
        autoFocus={!!initialUuid}
      />
      {user && (
        <>
          <Checkbox
            label="Add it to my setups"
            value={keep}
            onValueChange={(v) => setKeep(v === true)}
          />
          {keep && (
            <TextInput
              label="Name"
              maxLength={64}
              value={name}
              onValueChange={setName}
              placeholder="My setup"
            />
          )}
        </>
      )}
      {!user && sessionsEnabled && (
        <Checkbox
          label="Remember me"
          value={remember}
          onValueChange={(v) => setRemember(v === true)}
        />
      )}
      <Button type="submit" intent="white" loading={busy}>
        Open
      </Button>
    </form>
  );
}

export type WayIn = 'sign-in' | 'sign-up' | 'id';

export const WAY_IN_TITLES: Record<WayIn, string> = {
  'sign-in': 'Sign in',
  'sign-up': 'Create an account',
  id: 'Open with a user ID',
};

/** The ways in: an account, a new account, or one configuration by its ID. */
export function WaysIn({
  view,
  onView,
  onDone,
  initialUuid,
}: {
  view: WayIn;
  onView: (view: WayIn) => void;
  onDone: () => void;
  initialUuid?: string;
}) {
  const { user } = useSession();
  const { status } = useStatus();
  const canSignUp = status?.settings.signUp === true;
  const link = (to: WayIn, text: string) => (
    <button
      type="button"
      onClick={() => onView(to)}
      className="text-[--brand] hover:underline"
    >
      {text}
    </button>
  );
  return (
    <div className="space-y-5">
      {view === 'id' ? (
        <IdForm initialUuid={initialUuid} onSuccess={onDone} />
      ) : (
        <AccountForm
          key={view}
          isNew={view === 'sign-up'}
          onDone={(entered) => {
            toast.success(`Signed in as ${entered.username}`);
            onDone();
          }}
        >
          {(busy) => (
            <Button type="submit" intent="white" loading={busy}>
              {view === 'sign-up' ? 'Create account' : 'Sign in'}
            </Button>
          )}
        </AccountForm>
      )}
      {!user && !initialUuid && (
        <div className="flex flex-col items-start gap-2 border-t border-[--border] pt-4 text-sm">
          {view !== 'sign-in' && link('sign-in', 'Sign in with a username')}
          {view !== 'sign-up' &&
            canSignUp &&
            link('sign-up', 'Create an account')}
          {view !== 'id' && link('id', 'I have a user ID and password')}
        </div>
      )}
    </div>
  );
}

export function ConfigModal({
  open,
  onSuccess,
  onOpenChange,
  initialUuid,
}: ConfigModalProps) {
  const { user } = useSession();
  const { uuid } = useUserData();
  const { setups, isLoading, open: openSetup } = useSetups();
  const [picked, setPicked] = React.useState<WayIn | null>(null);
  const asksForId =
    new URLSearchParams(window.location.search).get('guest') === 'id';
  const view = picked ?? (user || initialUuid || asksForId ? 'id' : 'sign-in');
  React.useEffect(() => {
    if (!open) setPicked(null);
  }, [open]);

  // Nothing to ask for when the uuid in the address is already in the account.
  const known = initialUuid
    ? setups?.find((s) => s.uuid === initialUuid && !s.needsRelink)
    : undefined;
  const opened = React.useRef<string | null>(null);
  const [opening, setOpening] = React.useState(false);
  React.useEffect(() => {
    if (!open || !known || opened.current === known.id) return;
    opened.current = known.id;
    const start = async (setup: ConfigProfile) => {
      setOpening(true);
      try {
        if (setup.uuid !== uuid) await openSetup(setup);
        onSuccess();
      } catch (error) {
        toast.error(messageOf(error));
      } finally {
        setOpening(false);
      }
    };
    void start(known);
  }, [open, known, uuid, openSetup, onSuccess]);

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={WAY_IN_TITLES[view]}>
      {opening || (initialUuid && isLoading) ? (
        <div className="flex justify-center py-6">
          <LoadingSpinner />
        </div>
      ) : (
        <div className="space-y-4">
          {initialUuid && user && !known && (
            <Alert
              intent="info"
              description="This one is not in your account yet. Open it once with its password to add it."
            />
          )}
          <WaysIn
            view={view}
            onView={setPicked}
            onDone={onSuccess}
            initialUuid={initialUuid}
          />
        </div>
      )}
    </Modal>
  );
}
