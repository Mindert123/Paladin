import React from 'react';
import { toast } from 'sonner';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@aiostreams/ui/button';
import { Card } from '@aiostreams/ui/card';
import { formatDateTime } from '@aiostreams/ui/core/format';
import { Modal } from '@aiostreams/ui/modal';
import {
  ConfirmationDialog,
  useConfirmationDialog,
} from '@aiostreams/ui/shared/confirmation-dialog';
import { TextInput } from '@aiostreams/ui/text-input';
import { api } from '@/lib/api';

interface Account {
  id: string;
  username: string;
  setups: number;
  createdAt: number;
  lastLoginAt: number;
}

const KEY = ['dashboard', 'accounts'];
const setupsOf = ({ setups }: Account) =>
  `${setups} ${setups === 1 ? 'setup' : 'setups'}`;

/** People who signed up, and a way back in for whoever forgot a password. */
export function Accounts() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: () => api<{ accounts: Account[] }>('/dashboard/accounts'),
  });
  const [picked, setPicked] = React.useState<Account | null>(null);
  const [password, setPassword] = React.useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'That failed');
    }
  };
  const reset = useConfirmationDialog({
    title: `New password for ${picked?.username ?? ''}`,
    description:
      'Their old password stops working and they are signed out everywhere. You get a new one to pass on. Their install links keep working.',
    actionText: 'Make a new password',
    onConfirm: () =>
      run(async () => {
        const made = await api<{ password: string }>(
          `POST /dashboard/accounts/${picked?.id}/password`
        );
        setPassword(made.password);
      }),
  });
  const remove = useConfirmationDialog({
    title: `Delete ${picked?.username ?? ''}`,
    description: `Deletes the account and its ${picked ? setupsOf(picked) : ''}. Their install links stop working. This can’t be undone.`,
    actionText: 'Delete',
    actionIntent: 'alert',
    onConfirm: () =>
      run(async () => {
        await api(`DELETE /dashboard/accounts/${picked?.id}`);
        toast.success('Account deleted');
      }),
  });

  if (!data?.accounts.length) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-base font-medium text-white">Accounts</h2>
      <Card className="divide-y divide-[--border] p-0">
        {data.accounts.map((account) => (
          <div
            key={account.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate text-white">{account.username}</p>
              <p className="text-[--muted]">
                {setupsOf(account)}, last signed in{' '}
                {formatDateTime(account.lastLoginAt)}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                intent="gray-outline"
                onClick={() => {
                  setPicked(account);
                  reset.open();
                }}
              >
                New password
              </Button>
              <Button
                size="sm"
                intent="alert-subtle"
                onClick={() => {
                  setPicked(account);
                  remove.open();
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        ))}
      </Card>
      <ConfirmationDialog {...reset} />
      <ConfirmationDialog {...remove} />
      <Modal
        open={password !== null}
        onOpenChange={(open) => !open && setPassword(null)}
        title={`New password for ${picked?.username ?? ''}`}
        description="Pass it on. They can change it under My setups. You won’t see it again."
      >
        <TextInput
          aria-label="New password"
          readOnly
          className="font-mono"
          value={password ?? ''}
          onFocus={(e) => e.currentTarget.select()}
        />
      </Modal>
    </section>
  );
}
