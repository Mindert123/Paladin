import React from 'react';
import { toast } from 'sonner';
import { LuRefreshCw } from 'react-icons/lu';
import { Button } from '@aiostreams/ui/button';
import { Modal } from '@aiostreams/ui/modal';
import { Alert } from '@aiostreams/ui/alert';
import { Select } from '@aiostreams/ui/select';
import { TextInput } from '@aiostreams/ui/text-input';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  linkedAccountPlatformsQuery,
  LINKED_ACCOUNTS_QUERY_ROOT,
} from '@/lib/queries';
import {
  linkAccount,
  pushLinkedAccount,
  type Credentials,
  type LinkedAccount,
} from '@/lib/api';
import {
  PlatformCredentialFields,
  initialCredentialState,
  platformCredentialsComplete,
  platformLinkInput,
  type PlatformCredentialState,
} from '@/components/shared/linked-accounts/platform-credential-fields';
import { useMenu } from '@/context/menu';
import { copy } from './nuvio/nuvio-link';
import { NuvioPushDialog } from './nuvio/push';

export const LINK_OFFER_DISMISSED_KEY =
  'aiostreams:linked-accounts:offer-dismissed';

export function linkOfferDismissed(): boolean {
  if (typeof window === 'undefined') return true;
  return localStorage.getItem(LINK_OFFER_DISMISSED_KEY) === 'true';
}

interface LinkOfferModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  credentials: Credentials;
  manifestUrl: string;
}

/**
 * Offered once, right after a configuration is created, because that is when
 * someone has a manifest URL and no idea what to do with it. Only platforms
 * that are apps you install into are offered here.
 */
export function LinkOfferModal({
  open,
  onOpenChange,
  credentials,
  manifestUrl,
}: LinkOfferModalProps) {
  const queryClient = useQueryClient();
  const { data: platforms = [] } = useQuery(
    linkedAccountPlatformsQuery(credentials)
  );
  const clients = platforms.filter((entry) => entry.kind === 'client');

  // On the page of an app, that app comes first.
  const { page } = useMenu();
  const [platformId, setPlatformId] = React.useState<string>(page);
  const platform =
    clients.find((entry) => entry.id === platformId) ?? clients[0] ?? null;

  const [state, setState] = React.useState<PlatformCredentialState | null>(
    null
  );
  const [linking, setLinking] = React.useState(false);
  const [linked, setLinked] = React.useState<string | null>(null);
  // Signed in to Nuvio, where the profiles come next.
  const [nuvio, setNuvio] = React.useState<LinkedAccount | null>(null);

  React.useEffect(() => {
    setState(platform ? initialCredentialState(platform) : null);
  }, [platform?.id]);

  const dismiss = (permanently: boolean) => {
    if (permanently) localStorage.setItem(LINK_OFFER_DISMISSED_KEY, 'true');
    onOpenChange(false);
  };

  const handleLink = async () => {
    if (!platform || !state) return;
    setLinking(true);
    try {
      const account = await linkAccount(credentials, {
        platform: platform.id,
        input: platformLinkInput(platform, state),
        manifestUrls: [manifestUrl],
      });
      if (account.platform === 'nuvio') {
        setNuvio(account);
        return;
      }
      await pushLinkedAccount(credentials, account.id);
      await queryClient.invalidateQueries({
        queryKey: LINKED_ACCOUNTS_QUERY_ROOT,
      });
      setLinked(account.identity ?? platform.name);
      toast.success(
        `Paladin installed to ${account.identity ?? platform.name}`
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Could not link your ${platform.name} account`
      );
    } finally {
      setLinking(false);
    }
  };

  if (!platform) return null;
  if (nuvio) {
    return (
      <NuvioPushDialog
        account={nuvio}
        credentials={credentials}
        manifestUrl={manifestUrl}
        onClose={() => dismiss(false)}
      />
    );
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) dismiss(false);
      }}
      title={linked ? 'All set' : `Install to ${platform.name}?`}
      description={linked ? undefined : platform.description}
      contentClass="max-w-lg"
    >
      {linked ? (
        <div className="min-w-0 space-y-4">
          <Alert
            intent="success"
            title={`Paladin is installed to ${linked}.`}
            description="
                Whenever you change your configuration you will be offered the
                chance to push the update, so you never have to reinstall by
                hand.
              
            "
          />
        </div>
      ) : (
        <div className="min-w-0 space-y-4">
          {clients.length > 1 && (
            <Select
              label="Install to"
              value={platform.id}
              onValueChange={setPlatformId}
              options={clients.map((entry) => ({
                value: entry.id,
                label: entry.name,
              }))}
            />
          )}

          {state && (
            <PlatformCredentialFields
              platform={platform}
              value={state}
              onChange={setState}
            />
          )}

          <Button
            intent="primary"
            className="w-full"
            disabled={!state || !platformCredentialsComplete(platform, state)}
            loading={linking}
            onClick={handleLink}
            leftIcon={<LuRefreshCw className="h-4 w-4" />}
          >
            {platform.id === 'nuvio'
              ? 'Sign in and pick profiles'
              : `Install to ${platform.name}`}
          </Button>
        </div>
      )}

      <div className="min-w-0 space-y-4 border-t border-[--border] pt-4">
        <TextInput
          label={linked ? 'Install link' : 'Or use the link yourself'}
          help="Paste it under Addons in your app. Keep it to yourself: whoever has it can use your accounts."
          value={manifestUrl}
          readOnly
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="flex items-center justify-between gap-3">
          {!linked && (
            <button
              type="button"
              onClick={() => dismiss(true)}
              className="text-xs text-gray-500 hover:text-white"
            >
              Don&apos;t show this again
            </button>
          )}
          <div className="ml-auto flex gap-2">
            <Button
              intent="gray-outline"
              onClick={() => void copy(manifestUrl, 'Link')}
            >
              Copy link
            </Button>
            <Button intent="white" onClick={() => dismiss(false)}>
              Done
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
