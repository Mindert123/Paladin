import { useState } from 'react';
import { toast } from 'sonner';
import { CopyIcon } from 'lucide-react';
import { Button } from '@aiostreams/ui/button';
import { Checkbox } from '@aiostreams/ui/checkbox';
import { PasswordInput } from '@aiostreams/ui/password-input';
import { TextInput } from '@aiostreams/ui/text-input';
import { copyToClipboard } from '@aiostreams/ui/utils/clipboard';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { useSession } from '@/context/session';
import { freeName, useSetups } from '@/context/setups';
import { createConfigSession, createUserConfig } from '@/lib/api';
import { AccountForm, passwordProblem } from './account-form';

const MIN_PASSWORD = 6;

/** Asks the browser to keep the login, in the browsers that can be asked. */
function offerToRemember(id: string, password: string) {
  if (!('PasswordCredential' in window)) return;
  const Credential = window.PasswordCredential as new (data: {
    id: string;
    password: string;
    name: string;
  }) => Credential;
  void navigator.credentials
    .store(new Credential({ id, password, name: 'Paladin' }))
    .catch(() => {});
}

type CreateConfigFormProps = {
  /** For a submit button elsewhere. */
  id?: string;
  onCreated?: (login: { uuid: string; password: string }) => void;
  onBusy?: (busy: boolean) => void;
  /** The submit button, when it is in the form. */
  children?: (busy: boolean) => React.ReactNode;
};

/** Saves the configuration as it is now for the first time. */
export function CreateConfigForm(props: CreateConfigFormProps) {
  const { user } = useSession();
  const { status } = useStatus();
  const { userData } = useUserData();
  const { create } = useSetups();
  if (user) return <NameForm {...props} />;
  if (!status?.settings.signUp) return <PasswordForm {...props} />;
  return (
    <AccountForm
      id={props.id}
      isNew
      before={async () => {
        props.onCreated?.(await create('My setup', userData));
      }}
      onBusy={props.onBusy}
    >
      {props.children}
    </AccountForm>
  );
}

/** For someone with an account, who only has to name it. */
function NameForm({ id, onCreated, onBusy, children }: CreateConfigFormProps) {
  const { userData } = useUserData();
  const { setups, create } = useSetups();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusyState] = useState(false);
  const setBusy = (value: boolean) => {
    setBusyState(value);
    onBusy?.(value);
  };
  const free = freeName('My setup', setups?.map((s) => s.label) ?? []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      onCreated?.(await create((name ?? free).trim(), userData));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save it');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form id={id} onSubmit={submit} className="space-y-4">
      <TextInput
        label="Name"
        required
        maxLength={64}
        value={name ?? free}
        onValueChange={setName}
        help="Only you see this. You can change it later."
      />
      {children?.(busy)}
    </form>
  );
}

/** Makes a login for this configuration alone, where nobody can sign up. */
function PasswordForm({
  id,
  onCreated,
  onBusy,
  children,
}: CreateConfigFormProps) {
  const { userData, setBaseline, setUuid, setPassword, setEncryptedPassword } =
    useUserData();
  const { status } = useStatus();
  const sessionsEnabled = status?.settings.configSessionsEnabled !== false;
  const [password, setNewPassword] = useState('');
  const [again, setAgain] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusyState] = useState(false);
  const setBusy = (value: boolean) => {
    setBusyState(value);
    onBusy?.(value);
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = passwordProblem(password, again, MIN_PASSWORD);
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy(true);
    try {
      const { uuid, encryptedPassword } = await createUserConfig(
        userData,
        password
      );
      setBaseline(userData);
      setUuid(uuid);
      setEncryptedPassword(encryptedPassword);
      setPassword(password);
      if (sessionsEnabled) {
        void createConfigSession(uuid, password, remember).catch(() => {});
      }
      offerToRemember(uuid, password);
      onCreated?.({ uuid, password });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not create your login'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form id={id} onSubmit={create} className="space-y-4">
      <PasswordInput
        label="Password"
        name="new-password"
        autoComplete="new-password"
        required
        value={password}
        onValueChange={setNewPassword}
        help={`At least ${MIN_PASSWORD} characters. Nobody can look it up for you, so pick one you can find back.`}
      />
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
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {children?.(busy)}
        {sessionsEnabled && (
          <Checkbox
            label="Remember me"
            fieldClass="flex w-auto gap-2"
            value={remember}
            onValueChange={(value) => setRemember(value === true)}
          />
        )}
      </div>
    </form>
  );
}

/** What someone has to keep to get back in. */
export function LoginDetails({
  uuid,
  password,
}: {
  uuid: string;
  password: string | null;
}) {
  const copy = (text: string, what: string) =>
    copyToClipboard(text, {
      onSuccess: () => toast.success(`${what} copied`),
      onError: () => toast.error('Could not copy it'),
    });
  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <TextInput
            label="User ID"
            name="username"
            autoComplete="username"
            readonly
            value={uuid}
            onFocus={(e) => e.currentTarget.select()}
          />
        </div>
        <Button intent="gray-outline" onClick={() => copy(uuid, 'User ID')}>
          Copy
        </Button>
      </div>
      {password && (
        <>
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="current-password"
            readonly
            value={password}
          />
          <Button
            intent="gray-outline"
            leftIcon={<CopyIcon className="h-4 w-4" />}
            onClick={() =>
              copy(
                `Paladin\n${window.location.origin}\nUser ID: ${uuid}\nPassword: ${password}`,
                'User ID and password'
              )
            }
          >
            Copy both
          </Button>
        </>
      )}
    </div>
  );
}
