import React from 'react';
import type { NuvioCollection } from '@aiostreams/core';
import { Button, IconButton } from '@aiostreams/ui/button';
import { Modal } from '@aiostreams/ui/modal';
import { TextInput } from '@aiostreams/ui/text-input';
import { FiChevronDown, FiChevronUp, FiPlus } from 'react-icons/fi';
import { LuLayoutTemplate, LuPlay } from 'react-icons/lu';
import { toast } from 'sonner';
import { useMenu } from '@/context/menu';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { MAX_COLLECTIONS, withLayout } from '@/lib/guided-setup';
import { useAddonsSections } from '../addons';
import { SettingsCard } from '../../shared/settings-card';
import {
  ItemActions,
  SortableList,
  SortableRow,
  useSortableRows,
} from '../../shared/sortable-rows';
import { nuvioCatalogs } from '../../../../../core/src/utils/nuvio';
import { CollectionEditor } from './collection-editor';
import { LayoutPicker } from './layout-picker';
import { newId, ownRegion, type Layout } from './layouts';
import { LayoutImport, LocalAddressAlert } from './nuvio-link';
import { NuvioPreview } from './preview';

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

export function HomeLayout() {
  const { setPage } = useMenu();
  const { status } = useStatus();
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
  const [picking, setPicking] = React.useState(false);
  const [picked, setPicked] = React.useState<Layout>();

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
  const [region, setRegion] = React.useState(
    () => collections.find((c) => c.region)?.region ?? ownRegion()
  );
  const apply = (layout: Layout, keep: boolean) => {
    if (!status) return;
    const { nuvioCollections, presets, catalogModifications } = userData;
    setUserData((prev) =>
      withLayout(prev, layout, region, status.settings, keep)
    );
    setOpenId(null);
    setPicking(false);
    toast.success(`${layout.name} is on your home screen`, {
      action: {
        label: 'Undo',
        onClick: () =>
          setUserData((prev) => ({
            ...prev,
            ...{ nuvioCollections, presets, catalogModifications },
          })),
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-950 p-4">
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
        description="A collection is a row of folders on the home screen. Each folder opens a streaming service or your own catalogs. Nuvio shows them; Stremio has no folders, and shows the rows of the Catalogs page."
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
          <Button
            size="sm"
            intent={collections.length ? 'gray-outline' : 'white'}
            leftIcon={<LuLayoutTemplate />}
            onClick={() => setPicking(true)}
          >
            Ready-made layouts
          </Button>
          <Button
            size="sm"
            intent={collections.length ? 'white' : 'gray-outline'}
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
        <Modal
          open={picking}
          onOpenChange={setPicking}
          title="Ready-made layouts"
          description="Collections, and rows of titles between them. You can change everything afterwards, here and on the Catalogs page."
          contentClass="max-w-2xl"
          footer={
            <>
              {' '}
              {collections.length > 0 && (
                <Button
                  intent="gray-outline"
                  disabled={!picked}
                  onClick={() => picked && apply(picked, false)}
                >
                  Replace mine
                </Button>
              )}
              <Button
                intent="primary"
                disabled={!picked}
                onClick={() => picked && apply(picked, collections.length > 0)}
              >
                {collections.length ? 'Add below mine' : 'Use this layout'}
              </Button>
            </>
          }
        >
          <div className="-mx-1 max-h-[60dvh] overflow-y-auto p-1">
            <LayoutPicker
              value={picked?.id}
              region={region}
              onChange={setPicked}
              onRegion={setRegion}
            />
          </div>
        </Modal>
      </SettingsCard>
      <SettingsCard
        title="Put it in Nuvio"
        description="Push it to your profiles from the Install page, or import it by hand."
        action={
          <Button size="sm" intent="white" onClick={() => setPage('nuvio')}>
            Push to Nuvio
          </Button>
        }
      >
        <LocalAddressAlert />
        <LayoutImport ready={collections.length > 0} />
      </SettingsCard>
    </div>
  );
}
