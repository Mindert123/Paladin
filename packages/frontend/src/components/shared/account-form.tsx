import { useState } from 'react';
import { toast } from 'sonner';
import { Checkbox } from '@aiostreams/ui/checkbox';
import { PasswordInput } from '@aiostreams/ui/password-input';
import { TextInput } from '@aiostreams/ui/text-input';
import { useSession } from '@/context/session';
import { remembers, setRemembers } from '@/context/setups';
import { APIError, login, signUp, type SessionUser } from '@/lib/api';

export const MIN_ACCOUNT_PASSWORD = 8;

/** Why a new password can't be used, if so. */
export const passwordProblem = (
  password: string,
  again: string,
  min: number
): string | null =>
  password.length < min
    ? `Use at least ${min} characters`
    : password !== again
      ? 'The passwords are not the same'
      : null;

const messageOf = (error: unknown) =>
  error instanceof APIError && error.is('RATE_LIMIT_EXCEEDED')
    ? 'Too many attempts. Try again in a few minutes.'
    : error instanceof Error
      ? error.message
      : 'Something went wrong. Try again.';

/** Signs in with a username, or makes an account with one. */
export function AccountForm({
  id,
  isNew,
  autoFocus,
  before,
  onDone,
  onBusy,
  children,
}: {
  /** For a submit button elsewhere. */
  id?: string;
  isNew: boolean;
  autoFocus?: boolean;
  /** Runs signed in, but before the rest of the page knows it. */
  before?: () => Promise<void>;
  onDone?: (user: SessionUser) => void;
  onBusy?: (busy: boolean) => void;
  /** The submit button, when it is in the form. */
  children?: (busy: boolean) => React.ReactNode;
}) {
  const { enter } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [remember, setRemember] = useState(remembers);
  const [busy, setBusyState] = useState(false);
  const setBusy = (value: boolean) => {
    setBusyState(value);
    onBusy?.(value);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem =
      isNew && passwordProblem(password, again, MIN_ACCOUNT_PASSWORD);
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy(true);
    try {
      const user = await (isNew ? signUp : login)(
        username.trim(),
        password,
        remember
      );
      setRemembers(remember);
      try {
        await before?.();
      } finally {
        // The account is there, whatever came after it.
        enter(user);
      }
      onDone?.(user);
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form id={id} onSubmit={submit} className="space-y-4">
      <TextInput
        label="Username"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        autoFocus={autoFocus}
        value={username}
        onValueChange={setUsername}
        help={isNew ? 'Anything you like, such as your first name.' : undefined}
      />
      <PasswordInput
        label="Password"
        name={isNew ? 'new-password' : 'password'}
        autoComplete={isNew ? 'new-password' : 'current-password'}
        required
        value={password}
        onValueChange={setPassword}
        help={
          isNew
            ? `At least ${MIN_ACCOUNT_PASSWORD} characters. Keep it somewhere safe.`
            : undefined
        }
      />
      {isNew && (
        <PasswordInput
          label="Password again"
          name="confirm-new-password"
          autoComplete="new-password"
          required
          value={again}
          onValueChange={setAgain}
          error={
            again && !password.startsWith(again)
              ? 'The passwords are not the same'
              : undefined
          }
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {children?.(busy)}
        <Checkbox
          label="Remember me"
          fieldClass="flex w-auto gap-2"
          value={remember}
          onValueChange={(value) => setRemember(value === true)}
        />
      </div>
    </form>
  );
}
