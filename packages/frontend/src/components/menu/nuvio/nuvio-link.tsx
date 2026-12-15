import React from 'react';
import { toast } from 'sonner';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { TextInput } from '@aiostreams/ui/text-input';
import { copyToClipboard } from '@aiostreams/ui/utils/clipboard';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { buildManifestUrl } from '@/lib/manifest-url';

export const copy = (text: string, what: string) =>
  copyToClipboard(text, {
    onSuccess: () => toast.success(`${what} copied`),
    onError: () => toast.error(`Could not copy the ${what.toLowerCase()}`),
  });

/** Where Nuvio reaches this server. */
export const useBaseUrl = () =>
  useStatus().status?.settings?.baseUrl || window.location.origin;

/** The address Nuvio imports something from, once it is saved. */
export function NuvioLink({
  path,
  fields,
  ready,
  children,
}: {
  /** Under this configuration's own address. */
  path: string;
  /** What the import is made of. */
  fields: string[];
  ready: boolean;
  /** What to do with it. */
  children: React.ReactNode;
}) {
  const { uuid, encryptedPassword, changedFields } = useUserData();
  const baseUrl = useBaseUrl();
  if (!uuid || !encryptedPassword) {
    return (
      <p className="text-sm text-[--muted]">
        Save this configuration first. The import link shows here after that.
      </p>
    );
  }
  // ponytail: always the base config. Someone who installed a variant needs its
  // /v/<ids>/ in the link too, as the addon id Nuvio matches on includes it.
  const urlFrom = (base: string) =>
    buildManifestUrl({ baseUrl: base, uuid, encryptedPassword }).replace(
      /manifest\.json$/,
      `nuvio/${path}`
    );
  const url = urlFrom(baseUrl);
  const pending = changedFields.some((field) => fields.includes(field));
  const local = /^https?:\/\/(localhost|127\.|\[::1\])/i.test(baseUrl);
  const copyJson = async () => {
    try {
      const response = await fetch(urlFrom(''));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await copy(await response.text(), 'JSON');
    } catch {
      toast.error('Could not get the JSON. Save first, then try again.');
    }
  };
  return (
    <div className="space-y-4">
      {pending && (
        <Alert
          intent="info"
          description="You have unsaved changes. The link gives Nuvio what you last saved."
        />
      )}
      {local && (
        <Alert
          intent="warning"
          description="This address only works on this computer. A TV or phone can’t open it, or the images in it."
        />
      )}
      <TextInput
        label="Import link"
        help="Keep it to yourself: it opens your addon, like your install link."
        value={url}
        readOnly
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          intent="white"
          disabled={!ready}
          onClick={() => void copy(url, 'Link')}
        >
          Copy link
        </Button>
        <Button
          size="sm"
          intent="gray-outline"
          disabled={!ready}
          onClick={() => void copyJson()}
        >
          Copy JSON
        </Button>
      </div>
      {children}
    </div>
  );
}
