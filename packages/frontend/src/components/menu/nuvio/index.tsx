import React from 'react';
import { toast } from 'sonner';
import type { NuvioCollection } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button, IconButton } from '@aiostreams/ui/button';
import { TextInput } from '@aiostreams/ui/text-input';
import { copyToClipboard } from '@aiostreams/ui/utils/clipboard';
import { FiChevronDown, FiChevronUp, FiPlus } from 'react-icons/fi';
import { LuPlay } from 'react-icons/lu';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { buildManifestUrl } from '@/lib/manifest-url';
import { useAddonsSections } from '../addons';
import { SettingsCard } from '../../shared/settings-card';
import {
  ItemActions,
  SortableList,
  SortableRow,
  useSortableRows,
} from '../../shared/sortable-rows';
import { nuvioCatalogs } from '../../../../../core/src/utils/nuvio';
import { NUVIO_SERVICES } from '../../../../../core/src/utils/nuvio-services';
import { CollectionEditor, newId } from './collection-editor';
import { NuvioPreview } from './preview';
import { ownRegion, serviceFolder } from './service-picker';

const MAX_COLLECTIONS = 50;

function RowHead({
  name,
  noun,
  open,
  onOpen,
  onRename,
  actions,
}: {
  name: string;
  noun: string;
  open: boolean;
  onOpen: () => void;
  onRename: (name: string) => void;
  actions: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
      <div className="min-w-0 flex-[1_1_10rem]">
        <TextInput
          aria-label={`Name of the ${noun}`}
          value={name}
          maxLength={100}
          error={name ? undefined : 'Enter a name'}
          onValueChange={onRename}
        />
      </div>
      <div className="flex shrink-0 gap-1">
        {actions}
        <IconButton
          size="sm"
          rounded
          intent="gray-subtle"
          icon={open ? <FiChevronUp /> : <FiChevronDown />}
          aria-label={open ? `Close ${name}` : `Edit ${name}`}
          aria-expanded={open}
          onClick={onOpen}
        />
      </div>
    </div>
  );
}

function ImportCard({ ready }: { ready: boolean }) {
  const { uuid, encryptedPassword, changedFields } = useUserData();
  const { status } = useStatus();
  if (!uuid || !encryptedPassword) {
    return (
      <p className="text-sm text-[--muted]">
        Save this configuration first. The import link shows here after that.
      </p>
    );
  }
  // ponytail: always the base config. Someone who installed a variant needs its
  // /v/<ids>/ in the link too, as the addon id Nuvio matches on includes it.
  const urlFrom = (baseUrl: string) =>
    buildManifestUrl({ baseUrl, uuid, encryptedPassword }).replace(
      /manifest\.json$/,
      'nuvio/collections.json'
    );
  const url = urlFrom(status?.settings?.baseUrl || window.location.origin);
  const pending = changedFields.some((field) =>
    ['nuvioCollections', 'catalogModifications', 'mergedCatalogs'].includes(
      field
    )
  );
  const copy = (text: string, what: string) =>
    copyToClipboard(text, {
      onSuccess: () => toast.success(`${what} copied`),
      onError: () => toast.error(`Could not copy the ${what.toLowerCase()}`),
    });
  const copyJson = async () => {
    try {
      const response = await fetch(urlFrom(''));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await copy(await response.text(), 'JSON');
    } catch {
      toast.error('Could not get the collections. Try again.');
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
    </div>
  );
}

export function NuvioHome() {
  const { userData, setUserData } = useUserData();
  // Keeps the catalog list current, as the Catalogs page does.
  useAddonsSections({ catalogsShown: true });

  const catalogs = React.useMemo(
    () => nuvioCatalogs(userData),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userData.catalogModifications, userData.mergedCatalogs, userData.presets]
  );
  const collections = userData.nuvioCollections ?? [];
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [previewing, setPreviewing] = React.useState(false);

  const write = (next: NuvioCollection[]) =>
    setUserData((prev) => ({
      ...prev,
      nuvioCollections: next.length ? next : undefined,
    }));
  const rows = useSortableRows(collections, write);
  const patch = (id: string, change: Partial<NuvioCollection>) =>
    write(collections.map((c) => (c.id === id ? { ...c, ...change } : c)));

  const add = (collection: Omit<NuvioCollection, 'id'>) => {
    const id = newId();
    write([...collections, { id, ...collection }]);
    setOpenId(id);
  };
  const hasStreaming = collections.some((c) => c.region);
  const addStreaming = () =>
    add({
      title: 'Streaming',
      viewMode: 'FOLLOW_LAYOUT',
      pinToTop: true,
      region: ownRegion(),
      folders: NUVIO_SERVICES.filter((s) => s.preset).map((s) =>
        serviceFolder(s, 'landscape')
      ),
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[--border] bg-gray-950/50 p-4">
        <div className="min-w-0 flex-[1_1_16rem]">
          <p className="text-sm font-semibold text-white">Live preview</p>
          <p className="text-xs text-[--muted]">
            See how Nuvio draws your home screen on a TV and a phone.
          </p>
        </div>
        <Button
          intent="primary"
          leftIcon={<LuPlay />}
          onClick={() => setPreviewing(true)}
        >
          Open preview
        </Button>
      </div>
      {previewing && (
        <NuvioPreview
          collections={collections}
          catalogs={catalogs}
          onClose={() => setPreviewing(false)}
        />
      )}
      <SettingsCard
        id="nuvioCollections"
        title="Collections"
        description="A collection is a row of folders on the home screen. Each folder opens a streaming service or your own catalogs."
      >
        {collections.length > 0 && (
          <SortableList rows={rows}>
            {collections.map((collection, index) => {
              const open = collection.id === openId;
              return (
                <SortableRow key={rows.keyAt(index)} id={rows.keyAt(index)}>
                  <div className="w-full min-w-0">
                    <RowHead
                      name={collection.title}
                      noun="collection"
                      open={open}
                      onOpen={() => setOpenId(open ? null : collection.id)}
                      onRename={(title) => patch(collection.id, { title })}
                      actions={<ItemActions rows={rows} index={index} />}
                    />
                    {open && (
                      <CollectionEditor
                        collections={collections}
                        collection={collection}
                        catalogs={catalogs}
                        onChange={(change) => patch(collection.id, change)}
                      />
                    )}
                  </div>
                </SortableRow>
              );
            })}
          </SortableList>
        )}
        <div className="flex flex-wrap gap-2">
          {!hasStreaming && (
            <Button
              size="sm"
              intent="white"
              leftIcon={<FiPlus />}
              disabled={collections.length >= MAX_COLLECTIONS}
              onClick={addStreaming}
            >
              Add streaming services
            </Button>
          )}
          <Button
            size="sm"
            intent={hasStreaming ? 'white' : 'gray-outline'}
            leftIcon={<FiPlus />}
            disabled={collections.length >= MAX_COLLECTIONS}
            onClick={() =>
              add({
                title: 'New collection',
                viewMode: 'FOLLOW_LAYOUT',
                folders: [],
              })
            }
          >
            Add collection
          </Button>
        </div>
      </SettingsCard>
      <SettingsCard title="Put it in Nuvio">
        <ImportCard ready={collections.length > 0} />
      </SettingsCard>
    </div>
  );
}
