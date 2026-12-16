import React from 'react';
import { toast } from 'sonner';
import { Button } from '@aiostreams/ui/button';
import { Modal } from '@aiostreams/ui/modal';
import { PasswordInput } from '@aiostreams/ui/password-input';
import { TextInput } from '@aiostreams/ui/text-input';
import {
  MIN_ACCOUNT_PASSWORD,
  passwordProblem,
} from '@/components/shared/account-form';
import { useSession } from '@/context/session';
import { remembers } from '@/context/setups';
import { changeAccountPassword } from '@/lib/api';

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Try again.';

function Actions({
  action,
  busy,
  onClose,
}: {
  action: string;
  busy: boolean;
  onClose: () => void;
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button
        type="button"
        intent="gray-outline"
        disabled={busy}
        onClick={onClose}
      >
        Cancel
      </Button>
      <Button type="submit" intent="white" loading={busy}>
        {action}
      </Button>
    </div>
  );
}

export interface Naming {
  title: string;
  name: string;
  action: string;
  help?: string;
  submit: (name: string) => Promise<void>;
}

/** Asks for a name, then does what it is for. */
export function NameDialog({
  naming,
  onClose,
}: {
  naming: Naming;
  onClose: () => void;
}) {
  const [name, setName] = React.useState(naming.name);
  const [busy, setBusy] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await naming.submit(name.trim());
      onClose();
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      onOpenChange={(open) => !open && !busy && onClose()}
      title={naming.title}
    >
      <form onSubmit={submit} className="space-y-4">
        <TextInput
          label="Name"
          required
          autoFocus
          maxLength={64}
          value={name}
          onValueChange={setName}
          onFocus={(e) => e.currentTarget.select()}
          help={
            naming.help ??
            'Such as a language, a person or a TV. Only you see it.'
          }
        />
        <Actions action={naming.action} busy={busy} onClose={onClose} />
      </form>
    </Modal>
  );
}

export function PasswordDialog({ onClose }: { onClose: () => void }) {
  const { enter, user } = useSession();
  const [current, setCurrent] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [again, setAgain] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password, again, MIN_ACCOUNT_PASSWORD);
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy(true);
    try {
      enter(await changeAccountPassword(current, password, remembers()));
      toast.success('Password changed. Other devices have to sign in again.');
      onClose();
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      onOpenChange={(open) => !open && !busy && onClose()}
      title="Change password"
      description="Your install links keep working."
    >
      <form onSubmit={submit} className="space-y-4">
        {/* Not display:none, so password managers update the right entry. */}
        <input
          type="text"
          name="username"
          autoComplete="username"
          value={user?.username ?? ''}
          readOnly
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
        />
        <PasswordInput
          label="Current password"
          name="current-password"
          autoComplete="current-password"
          required
          value={current}
          onValueChange={setCurrent}
        />
        <PasswordInput
          label="New password"
          name="new-password"
          autoComplete="new-password"
          required
          value={password}
          onValueChange={setPassword}
          help={`At least ${MIN_ACCOUNT_PASSWORD} characters.`}
        />
        <PasswordInput
          label="New password again"
          name="confirm-new-password"
          autoComplete="new-password"
          required
          value={again}
          onValueChange={setAgain}
        />
        <Actions action="Change password" busy={busy} onClose={onClose} />
      </form>
    </Modal>
  );
}
