import React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { NuvioCollection } from '@aiostreams/core';
import { Button } from '@aiostreams/ui/button';
import { Modal } from '@aiostreams/ui/modal';
import { Switch } from '@aiostreams/ui/switch';
import { FiPlus } from 'react-icons/fi';
import {
  LuBookmarkPlus,
  LuFileUp,
  LuLayoutTemplate,
  LuPlay,
} from 'react-icons/lu';
import { toast } from 'sonner';
import { useMenu } from '@/context/menu';
import { useSession } from '@/context/session';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { aiOf } from '@/lib/ai-services';
import { saveHomeLayout } from '@/lib/api';
import { MAX_COLLECTIONS, withDetails } from '@/lib/guided-setup';
import { withHomeLanguage } from '@/lib/home-language';
import { homeLayoutsQuery } from '@/lib/queries';
import { layoutOf, withAnyLayout, type AnyLayout } from '@/lib/saved-layouts';
import {
  CatalogSettingsCard,
  entryKey,
} from '../addons/_components/catalog-settings';
import {
  MergedCatalogEditor,
  type MergeRequest,
} from '../addons/_components/merged-catalogs';
import { onHome } from '../addons/_components/sortable-catalog-item';
import { useCatalogList } from '../addons/_components/use-catalog-list';
import { SettingsCard } from '../../shared/settings-card';
import { NameDialog } from '../setups/dialogs';
import {
  DETAILS_PRESET,
  hidesAnime,
} from '../../../../../core/src/utils/anime-sources';
import { nuvioCatalogs } from '../../../../../core/src/utils/nuvio';
import { AddCatalogs } from './add-catalogs';
import { CollectionEditor } from './collection-editor';
import { CollectionRow } from './collection-row';
import { ImportCollections } from './import-collections';
import { LanguageSelect, LayoutPicker } from './layout-picker';
import { newId, ownRegion } from './layouts';
import { LayoutImport, LocalAddressAlert } from './nuvio-link';
import { OwnCatalog } from './own-catalog';
import { NuvioPreview } from './preview';

export function HomeLayout() {
  const { status } = useStatus();
  const { userData, setUserData } = useUserData();
  const list = useCatalogList();
  const [merging, setMerging] = React.useState<MergeRequest | null>(null);
  const merged = React.useCallback(() => setMerging(null), []);

  const catalogs = React.useMemo(
    () => nuvioCatalogs(userData),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userData.catalogModifications, userData.mergedCatalogs, userData.presets]
  );
  const collections = userData.nuvioCollections ?? [];
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [previewing, setPreviewing] = React.useState(false);
  const [picking, setPicking] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const { user } = useSession();
  const queryClient = useQueryClient();
  /** The catalog of one's own that is open. */
  const [own, setOwn] = React.useState<string | null>(null);
  const [picked, setPicked] = React.useState<AnyLayout>();

  const write = (next: NuvioCollection[]) =>
    setUserData((prev) => ({
      ...prev,
      nuvioCollections: next.length ? next : undefined,
    }));
  const patch = (id: string, change: Partial<NuvioCollection>) =>
    write(collections.map((c) => (c.id === id ? { ...c, ...change } : c)));

  const add = (collection: Omit<NuvioCollection, 'id'>) => {
    const id = newId();
    // On top, where it is in sight.
    write([{ id, ...collection }, ...collections]);
    setOpenId(id);
  };
  const [region, setRegion] = React.useState(
    () => collections.find((c) => c.region)?.region ?? ownRegion()
  );
  const [language, setLanguage] = React.useState('en');
  const pick = () => {
    setLanguage(userData.homeLanguage ?? 'en');
    setPicking(true);
  };
  const remove = (collection: NuvioCollection) => {
    write(collections.filter((c) => c.id !== collection.id));
    toast.success(`${collection.title} is removed`, {
      action: {
        label: 'Undo',
        onClick: () =>
          setUserData((prev) => ({ ...prev, nuvioCollections: collections })),
      },
    });
  };
  const apply = (layout: AnyLayout, keep: boolean) => {
    if (!status) return;
    const { nuvioCollections, presets, catalogModifications, homeLanguage } =
      userData;
    const { mergedCatalogs } = userData;
    const { data, missing } = withAnyLayout(
      userData,
      layout,
      region,
      status.settings,
      { keep, language }
    );
    setUserData(() => data);
    if (missing.length)
      toast.warning(
        `Left out what comes from ${missing.join(', ')}, as this setup does not have that addon.`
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
            ...{ mergedCatalogs, homeLanguage },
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
        <NuvioPreview config={userData} onClose={() => setPreviewing(false)} />
      )}
      <MergedCatalogEditor request={merging} onRequestHandled={merged} />
      <CatalogSettingsCard
        {...list}
        onMerge={setMerging}
        onEditOwn={setOwn}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              intent={collections.length ? 'gray-outline' : 'white'}
              leftIcon={<LuLayoutTemplate />}
              onClick={pick}
            >
              Layouts
            </Button>
            <Button
              size="sm"
              intent={collections.length ? 'white' : 'gray-outline'}
              leftIcon={<FiPlus />}
              onClick={() => setAdding(true)}
            >
              Add catalogs
            </Button>
            <Button
              size="sm"
              intent="gray-outline"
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
            <Button
              size="sm"
              intent="gray-outline"
              leftIcon={<LuFileUp />}
              onClick={() => setImporting(true)}
            >
              Import
            </Button>
            {user && (
              <Button
                size="sm"
                intent="gray-outline"
                leftIcon={<LuBookmarkPlus />}
                disabled={!catalogs.some(onHome) && !collections.length}
                onClick={() => setSaving(true)}
              >
                Save as layout
              </Button>
            )}
          </div>
        }
        renderCollection={(collection, onMove) => {
          const open = collection.id === openId;
          return (
            <CollectionRow
              id={entryKey(collection)}
              collection={collection}
              open={open}
              onOpen={() => setOpenId(open ? null : collection.id)}
              onRename={(title) => patch(collection.id, { title })}
              onMove={onMove}
              onRemove={() => remove(collection)}
            >
              <CollectionEditor
                collection={collection}
                catalogs={catalogs}
                onChange={(change) => patch(collection.id, change)}
              />
            </CollectionRow>
          );
        }}
      />
      {importing && <ImportCollections onClose={() => setImporting(false)} />}
      {saving && (
        <NameDialog
          naming={{
            title: 'Save as layout',
            name: 'My layout',
            action: 'Save layout',
            help: 'You can pick it under Layouts in every setup you have. One with the same name is replaced.',
            submit: async (name) => {
              await saveHomeLayout(name, layoutOf(userData));
              await queryClient.invalidateQueries(homeLayoutsQuery);
              toast.success(`${name} is saved as a layout`);
            },
          }}
          onClose={() => setSaving(false)}
        />
      )}
      {own && (
        <OwnCatalog region={region} edit={own} onClose={() => setOwn(null)} />
      )}
      {adding && (
        <AddCatalogs region={region} onClose={() => setAdding(false)} />
      )}
      <Modal
        open={picking}
        onOpenChange={setPicking}
        title="Layouts"
        description="A whole home screen at once. You can change everything afterwards, on this page."
        contentClass="max-w-2xl"
        footer={
          <>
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
            value={picked}
            region={region}
            onChange={setPicked}
            onRegion={setRegion}
            language={language}
            onLanguage={setLanguage}
            ai={aiOf(userData)}
            onAi={(account) =>
              setUserData((prev) => ({
                ...prev,
                subtitleTranslation: {
                  ...prev.subtitleTranslation,
                  baseUrl: account.baseUrl,
                  model: account.model,
                },
                subtitleTranslationKey: account.key || undefined,
              }))
            }
          />
        </div>
      </Modal>
    </div>
  );
}

/** What the rows show, and in which language. */
export function CatalogTitles() {
  const { status } = useStatus();
  const { userData, setUserData } = useUserData();
  const details = userData.presets.find((p) => p.type === DETAILS_PRESET);
  return (
    <SettingsCard id="catalogTitles" title="Titles">
      <LanguageSelect
        value={userData.homeLanguage}
        onChange={(language) =>
          setUserData((prev) => withHomeLanguage(prev, language))
        }
      />
      <Switch
        id="detailPages"
        side="right"
        label="Detail pages from Paladin"
        help="In the language above, with its trailers and cast, and with the episodes of a series. Choose where anime comes from at Detail pages on the Addons page. In your app, Paladin has to be above Cinemeta. After a change here, choose Reinstall for Paladin in the addon manager. Without this, the app needs another addon for them, such as Cinemeta, or no title opens."
        value={details?.enabled ?? true}
        onValueChange={(on) =>
          status &&
          setUserData((prev) => {
            const next = withDetails(prev, status.settings);
            return {
              ...next,
              presets: next.presets.map((p) =>
                p.type === DETAILS_PRESET ? { ...p, enabled: on } : p
              ),
            };
          })
        }
      />
      <Switch
        id="excludeAnime"
        side="right"
        label="Hide anime"
        help="Left out of every catalog and folder, while other cartoons stay. Searching still finds it. Folders that are only for anime, such as Crunchyroll, stay until you remove them."
        value={hidesAnime(userData)}
        onValueChange={(value) =>
          setUserData((prev) => ({ ...prev, excludeAnime: value }))
        }
      />
      {!hidesAnime(userData) && (
        <Switch
          id="originalAnimeTitles"
          side="right"
          label="Original titles for anime"
          help="Such as Shingeki no Kyojin for Attack on Titan, in your catalogs and folders and on detail pages. Without this it has its English title, or the one in the language above where TMDB has it."
          value={!!userData.originalAnimeTitles}
          onValueChange={(value) =>
            setUserData((prev) => ({ ...prev, originalAnimeTitles: value }))
          }
        />
      )}
      <Switch
        id="excludeCinemaFilms"
        side="right"
        label="Hide films you can't watch yet"
        help="New films are looked up, and left out of your catalogs until there is a source for them other than a recording from the cinema. Films in cinemas that are also out at home stay. A catalog that is mostly films without a source, such as one with what is in cinemas, stays whole."
        value={userData.excludeCinemaFilms ?? true}
        onValueChange={(value) =>
          setUserData((prev) => ({ ...prev, excludeCinemaFilms: value }))
        }
      />
    </SettingsCard>
  );
}

export function HomeLayoutInstall() {
  const { setPage } = useMenu();
  const { userData } = useUserData();
  return (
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
      <LayoutImport ready={!!userData.nuvioCollections?.length} />
    </SettingsCard>
  );
}
