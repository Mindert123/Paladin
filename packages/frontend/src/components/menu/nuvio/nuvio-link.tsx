import React from 'react';
import type { NuvioBadgePack } from '@aiostreams/core';
import { toast } from 'sonner';
import { CopyIcon } from 'lucide-react';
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

/** A link to take along, with the button that copies it. */
export function LinkRow({
  label,
  help,
  value,
  disabled,
}: {
  label: string;
  help?: string;
  value: string;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-gray-200">{label}</p>
      <div className="flex items-center gap-2">
        <TextInput
          aria-label={label}
          readOnly
          value={value}
          className="flex-1 bg-black/20 font-mono text-sm"
          onClick={(e) => e.currentTarget.select()}
        />
        <Button
          intent="white"
          className="shrink-0 px-3"
          aria-label={`Copy: ${label}`}
          disabled={disabled}
          onClick={() => void copy(value, 'Link')}
        >
          <CopyIcon className="h-4 w-4" />
        </Button>
      </div>
      {help && <p className="text-sm text-[--muted]">{help}</p>}
    </div>
  );
}

/** Where Nuvio reaches this server. */
export const useBaseUrl = () =>
  useStatus().status?.settings?.baseUrl || window.location.origin;

export function LocalAddressAlert() {
  if (!/^https?:\/\/(localhost|127\.|\[::1\])/i.test(useBaseUrl())) return null;
  return (
    <Alert
      intent="warning"
      description="Paladin runs at an address that only works on this computer. A TV or phone can’t open it."
    />
  );
}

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
      <LinkRow
        label="Import link"
        help="Keep it to yourself: it opens your addon, like your install link."
        value={url}
        disabled={!ready}
      />
      {children}
      <Button
        size="sm"
        intent="gray-outline"
        disabled={!ready}
        onClick={() => void copyJson()}
      >
        Copy as JSON
      </Button>
    </div>
  );
}

export function LayoutImport({ ready }: { ready: boolean }) {
  return (
    <NuvioLink
      path="collections.json"
      fields={['nuvioCollections', 'catalogModifications', 'mergedCatalogs']}
      ready={ready}
    >
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-[--muted]">
        <li>
          <b className="text-white">On TV:</b> open Collections in Nuvio’s
          settings, choose Import, and enter the link. Collections you import
          again are updated; others stay.
        </li>
        <li>
          <b className="text-white">On a phone:</b> open Collections, choose
          Import, and paste the JSON. This replaces every collection in the app,
          including ones you made there.
        </li>
        <li>
          Nuvio needs this addon installed, and doesn’t follow later changes:
          save here, then import again.
        </li>
      </ul>
    </NuvioLink>
  );
}

export function BadgeImport({ pack }: { pack: NuvioBadgePack }) {
  return (
    <NuvioLink
      path={`badges/${pack.id}.json`}
      fields={['nuvioBadgePacks']}
      ready={pack.badges.some((b) => !b.off)}
    >
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-[--muted]">
        <li>
          <b className="text-white">On TV:</b> open Settings, Layout, Fusion
          badge URLs.
        </li>
        <li>
          <b className="text-white">On a phone:</b> open Settings, Streams, and
          look for the badge URLs.
        </li>
        <li>
          Paste the link and import it. Nuvio doesn’t follow later changes: save
          here, then update it there.
        </li>
      </ul>
    </NuvioLink>
  );
}
