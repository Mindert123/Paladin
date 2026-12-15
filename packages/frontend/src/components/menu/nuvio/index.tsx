import React from 'react';
import { toast } from 'sonner';
import type {
  CatalogModification,
  NuvioCollection,
  NuvioFolder,
} from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button, IconButton } from '@aiostreams/ui/button';
import { Combobox } from '@aiostreams/ui/combobox';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { TextInput } from '@aiostreams/ui/text-input';
import { copyToClipboard } from '@aiostreams/ui/utils/clipboard';
import { FiChevronDown, FiChevronUp, FiPlus } from 'react-icons/fi';
import { useMenu } from '@/context/menu';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { buildManifestUrl } from '@/lib/manifest-url';
import { useAddonsSections } from '../addons';
import { catalogKey } from '../addons/_components/catalog-order';
import { SettingsCard } from '../../shared/settings-card';
import {
  ItemActions,
  SortableList,
  SortableRow,
  useSortableRows,
} from '../../shared/sortable-rows';
import { nuvioCatalogs } from '../../../../../core/src/utils/nuvio';
import { useCatalogMetas, useGenres } from './catalog-metas';
import { NuvioPreview } from './preview';

const MAX_COLLECTIONS = 50;
const MAX_FOLDERS = 100;

/** Not `randomUUID`, which a page served over plain http lacks. */
const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');

const SHAPES: { value: NuvioFolder['shape']; label: string }[] = [
  { value: 'landscape', label: 'Landscape' },
  { value: 'poster', label: 'Poster' },
  { value: 'square', label: 'Square' },
];

const VIEW_MODES: { value: NuvioCollection['viewMode']; label: string }[] = [
  { value: 'TABBED_GRID', label: 'Grid with a tab per catalog' },
  { value: 'ROWS', label: 'A row per catalog' },
  { value: 'FOLLOW_LAYOUT', label: 'Same as the home screen' },
];

const isImageUrl = (value: string) => /^https?:\/\/[^\s/]+/i.test(value);

function ImageField({
  label,
  help,
  value,
  onChange,
}: {
  label: string;
  help: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <TextInput
      label={label}
      help={help}
      placeholder="https://"
      value={value ?? ''}
      error={
        value && !isImageUrl(value)
          ? 'Enter an address that starts with http:// or https://'
          : undefined
      }
      onValueChange={(next) => onChange(next.trim() || undefined)}
    />
  );
}

/** Covers without hunting for an address: the artwork of a catalog's own titles. */
function ArtworkPicker({
  catalog,
  genre,
  shape,
  onPick,
}: {
  catalog: CatalogModification | undefined;
  genre: string | undefined;
  shape: NuvioFolder['shape'];
  onPick: (url: string) => void;
}) {
  const { data } = useCatalogMetas(catalog, genre);
  const images = (data ?? [])
    .flatMap((meta) => {
      const url = shape === 'landscape' ? meta.background : meta.poster;
      return url && isImageUrl(url) ? [{ url, name: meta.name ?? '' }] : [];
    })
    .slice(0, 12);
  if (!images.length) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-[--muted]">
        Or use artwork from {catalog?.name}
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {images.map(({ url, name }) => (
          <button
            key={url}
            type="button"
            aria-label={`Use artwork of ${name}`}
            onClick={() => onPick(url)}
            className="shrink-0 overflow-hidden rounded-md outline-none hover:ring-2 hover:ring-white focus-visible:ring-2 focus-visible:ring-white"
          >
            <img src={url} alt="" loading="lazy" className="h-16 w-auto" />
          </button>
        ))}
      </div>
    </div>
  );
}

function FolderEditor({
  folder,
  catalogs,
  onChange,
}: {
  folder: NuvioFolder;
  catalogs: CatalogModification[];
  onChange: (patch: Partial<NuvioFolder>) => void;
}) {
  const options = React.useMemo(
    () =>
      catalogs.map((c) => {
        const label = [c.name ?? c.id, c.overrideType ?? c.type, c.addonName]
          .filter(Boolean)
          .join(' · ');
        return { value: catalogKey(c), label, textValue: label };
      }),
    [catalogs]
  );
  const byKey = new Map(catalogs.map((c) => [catalogKey(c), c] as const));
  const missing = folder.sources.filter((s) => !byKey.has(catalogKey(s)));
  const artwork = folder.sources.find((s) => byKey.has(catalogKey(s)));
  const genres = useGenres();
  const genresOf = (c: CatalogModification | undefined) =>
    (c && genres?.get(`${c.overrideType ?? c.type}/${c.id}`)) ?? [];
  return (
    <div className="space-y-4 pt-3">
      <Combobox
        label="Catalogs"
        help="What the folder shows, in the order you pick them."
        multiple
        options={options}
        emptyMessage="No catalogs found"
        placeholder="Choose catalogs"
        value={folder.sources.map(catalogKey)}
        onValueChange={(keys) => {
          const known = new Map(
            [
              ...catalogs.map((c) => ({
                id: c.id,
                type: c.type,
                genre: c.genreRequired ? genresOf(c)[0] : undefined,
              })),
              ...folder.sources, // last, to keep the genres picked before
            ].map((source) => [catalogKey(source), source] as const)
          );
          onChange({ sources: keys.flatMap((key) => known.get(key) ?? []) });
        }}
      />
      {folder.sources.map((source) => {
        const key = catalogKey(source);
        const catalog = byKey.get(key);
        const choices = genresOf(catalog);
        // A genre set earlier stays in sight when the list isn't there.
        const listed = [...new Set([...choices, source.genre ?? ''])].filter(
          Boolean
        );
        if (!catalog || (!listed.length && !catalog.genreRequired)) return null;
        return (
          <Select
            key={key}
            label={`Genre of ${catalog.name ?? catalog.id} (${catalog.overrideType ?? catalog.type})`}
            placeholder={catalog.genreRequired ? 'Choose a genre' : 'All'}
            error={
              catalog.genreRequired && !source.genre
                ? listed.length
                  ? 'This catalog only works with a genre.'
                  : 'This catalog only works with a genre. Save to see which it has.'
                : undefined
            }
            options={listed.map((genre) => ({ value: genre, label: genre }))}
            value={source.genre ?? ''}
            onValueChange={(genre) =>
              onChange({
                sources: folder.sources.map((s) =>
                  s === source ? { ...s, genre: genre || undefined } : s
                ),
              })
            }
          />
        );
      })}
      {missing.length > 0 && (
        <Alert
          intent="warning"
          description={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {missing.length === 1
                  ? '1 catalog is turned off or gone, so Nuvio won’t get it.'
                  : `${missing.length} catalogs are turned off or gone, so Nuvio won’t get them.`}
              </span>
              <Button
                size="sm"
                intent="gray-outline"
                onClick={() =>
                  onChange({
                    sources: folder.sources.filter((s) =>
                      byKey.has(catalogKey(s))
                    ),
                  })
                }
              >
                Remove
              </Button>
            </div>
          }
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Shape"
          options={SHAPES}
          value={folder.shape}
          onValueChange={(shape) =>
            onChange({ shape: shape as NuvioFolder['shape'] })
          }
        />
        <TextInput
          label="Emoji"
          help="Shown when there is no cover."
          value={folder.coverEmoji ?? ''}
          maxLength={16}
          onValueChange={(emoji) =>
            onChange({ coverEmoji: emoji.trim() || undefined })
          }
        />
      </div>
      <ImageField
        label="Cover"
        help="The image on the folder's tile."
        value={folder.coverImageUrl}
        onChange={(coverImageUrl) => onChange({ coverImageUrl })}
      />
      <ArtworkPicker
        catalog={artwork && byKey.get(catalogKey(artwork))}
        genre={artwork?.genre}
        shape={folder.shape}
        onPick={(coverImageUrl) => onChange({ coverImageUrl })}
      />
      <ImageField
        label="Animated cover"
        help="A GIF. TVs play it while the tile is focused, phones show it instead of the cover."
        value={folder.focusGifUrl}
        onChange={(focusGifUrl) => onChange({ focusGifUrl })}
      />
      <ImageField
        label="Backdrop"
        help="The large image on TV while the tile is focused."
        value={folder.heroBackdropUrl}
        onChange={(heroBackdropUrl) => onChange({ heroBackdropUrl })}
      />
      <Switch
        side="right"
        label="Hide the title"
        help="For covers that already have the name on them."
        value={folder.hideTitle ?? false}
        onValueChange={(hide) => onChange({ hideTitle: hide || undefined })}
      />
    </div>
  );
}

function CollectionEditor({
  collection,
  catalogs,
  openFolder,
  onOpenFolder,
  onChange,
}: {
  collection: NuvioCollection;
  catalogs: CatalogModification[];
  openFolder: string | null;
  onOpenFolder: (id: string | null) => void;
  onChange: (patch: Partial<NuvioCollection>) => void;
}) {
  const { folders } = collection;
  const rows = useSortableRows(folders, (next) => onChange({ folders: next }));
  const available = new Set(catalogs.map(catalogKey));
  const addFolder = () => {
    const id = newId();
    onChange({
      folders: [
        ...folders,
        {
          id,
          title: 'New folder',
          // A row looks best in one shape.
          shape: folders.at(-1)?.shape ?? 'landscape',
          sources: [],
        },
      ],
    });
    onOpenFolder(id);
  };
  return (
    <div className="space-y-4 pt-3">
      <Select
        label="When a folder opens"
        options={VIEW_MODES}
        value={collection.viewMode}
        onValueChange={(mode) =>
          onChange({ viewMode: mode as NuvioCollection['viewMode'] })
        }
      />
      {collection.viewMode === 'TABBED_GRID' && (
        <Switch
          side="right"
          label="All tab"
          help="Adds a tab with everything, in folders with more than one catalog."
          value={collection.showAllTab ?? true}
          onValueChange={(show) =>
            onChange({ showAllTab: show ? undefined : false })
          }
        />
      )}
      <Switch
        side="right"
        label="Pin to the top"
        help="Above every catalog row. Otherwise Nuvio puts a new collection below them, and you can move it there."
        value={collection.pinToTop ?? false}
        onValueChange={(pin) => onChange({ pinToTop: pin || undefined })}
      />
      <Switch
        side="right"
        label="Glow on focus"
        help="TV only."
        value={collection.focusGlow ?? true}
        onValueChange={(glow) =>
          onChange({ focusGlow: glow ? undefined : false })
        }
      />
      <div className="space-y-2">
        <p className="text-sm font-medium text-white">Folders</p>
        {folders.length > 0 && (
          <SortableList rows={rows}>
            {folders.map((folder, index) => {
              const open = folder.id === openFolder;
              const patch = (change: Partial<NuvioFolder>) =>
                onChange({
                  folders: folders.map((f) =>
                    f.id === folder.id ? { ...f, ...change } : f
                  ),
                });
              return (
                <SortableRow key={rows.keyAt(index)} id={rows.keyAt(index)}>
                  <div className="w-full min-w-0">
                    <RowHead
                      name={folder.title}
                      noun="folder"
                      open={open}
                      onOpen={() => onOpenFolder(open ? null : folder.id)}
                      onRename={(title) => patch({ title })}
                      actions={<ItemActions rows={rows} index={index} />}
                    />
                    {!open &&
                      !folder.sources.some((s) =>
                        available.has(catalogKey(s))
                      ) && (
                        <p className="pt-1 text-xs text-[--orange]">
                          No catalogs, so Nuvio won’t get this folder.
                        </p>
                      )}
                    {open && (
                      <FolderEditor
                        folder={folder}
                        catalogs={catalogs}
                        onChange={patch}
                      />
                    )}
                  </div>
                </SortableRow>
              );
            })}
          </SortableList>
        )}
        <Button
          size="sm"
          intent="gray-outline"
          leftIcon={<FiPlus />}
          disabled={folders.length >= MAX_FOLDERS}
          onClick={addFolder}
        >
          Add folder
        </Button>
      </div>
    </div>
  );
}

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
  const { userData, setUserData, uuid } = useUserData();
  const { setPage } = useMenu();
  // Keeps the catalog list current, as the Catalogs page does.
  useAddonsSections({ catalogsShown: true });

  const catalogs = React.useMemo(
    () => nuvioCatalogs(userData),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userData.catalogModifications, userData.mergedCatalogs, userData.presets]
  );
  const collections = userData.nuvioCollections ?? [];
  const [openCollection, setOpenCollection] = React.useState<string | null>(
    null
  );
  const [openFolder, setOpenFolder] = React.useState<string | null>(null);

  const write = (next: NuvioCollection[]) =>
    setUserData((prev) => ({
      ...prev,
      nuvioCollections: next.length ? next : undefined,
    }));
  const rows = useSortableRows(collections, write);

  const add = () => {
    const id = newId();
    write([
      ...collections,
      { id, title: 'New collection', viewMode: 'TABBED_GRID', folders: [] },
    ]);
    setOpenCollection(id);
  };

  return (
    <div className="grid items-start gap-8 xl:grid-cols-2">
      <div className="min-w-0 xl:sticky xl:top-24 xl:order-last">
        <NuvioPreview
          collections={collections}
          catalogs={catalogs}
          selected={openFolder}
          saved={!!uuid}
        />
      </div>
      <div className="min-w-0 space-y-8">
        <SettingsCard
          id="nuvioCollections"
          title="Collections"
          description="A collection is a row of folders on the home screen. Each folder opens one or more of your catalogs."
        >
          {!catalogs.length && (
            <Alert
              intent="info"
              description={
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Folders are filled with catalogs, and your addons don’t have
                    any yet.
                  </span>
                  <Button
                    size="sm"
                    intent="gray-outline"
                    onClick={() => setPage('addons')}
                  >
                    Go to Addons
                  </Button>
                </div>
              }
            />
          )}
          {collections.length > 0 && (
            <SortableList rows={rows}>
              {collections.map((collection, index) => {
                const open = collection.id === openCollection;
                const patch = (change: Partial<NuvioCollection>) =>
                  write(
                    collections.map((c) =>
                      c.id === collection.id ? { ...c, ...change } : c
                    )
                  );
                return (
                  <SortableRow key={rows.keyAt(index)} id={rows.keyAt(index)}>
                    <div className="w-full min-w-0">
                      <RowHead
                        name={collection.title}
                        noun="collection"
                        open={open}
                        onOpen={() =>
                          setOpenCollection(open ? null : collection.id)
                        }
                        onRename={(title) => patch({ title })}
                        actions={<ItemActions rows={rows} index={index} />}
                      />
                      {open && (
                        <CollectionEditor
                          collection={collection}
                          catalogs={catalogs}
                          openFolder={openFolder}
                          onOpenFolder={setOpenFolder}
                          onChange={patch}
                        />
                      )}
                    </div>
                  </SortableRow>
                );
              })}
            </SortableList>
          )}
          <Button
            size="sm"
            intent="white"
            leftIcon={<FiPlus />}
            disabled={collections.length >= MAX_COLLECTIONS}
            onClick={add}
          >
            Add collection
          </Button>
        </SettingsCard>
        <SettingsCard title="Put it in Nuvio">
          <ImportCard ready={collections.length > 0} />
        </SettingsCard>
      </div>
    </div>
  );
}
