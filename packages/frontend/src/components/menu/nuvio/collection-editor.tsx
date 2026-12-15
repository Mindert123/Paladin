import React from 'react';
import type {
  CatalogModification,
  NuvioCollection,
  NuvioFolder,
} from '@aiostreams/core';
import { Button } from '@aiostreams/ui/button';
import { cn } from '@aiostreams/ui/core/styling';
import { Modal } from '@aiostreams/ui/modal';
import { Switch } from '@aiostreams/ui/switch';
import { StaticTabs } from '@aiostreams/ui/tabs';
import { DndContext } from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FiPlus } from 'react-icons/fi';
import { LuGripVertical, LuListChecks } from 'react-icons/lu';
import { ItemActions, useSortableRows } from '../../shared/sortable-rows';
import {
  NUVIO_SERVICES,
  nuvioFolderArt,
} from '../../../../../core/src/utils/nuvio-services';
import { ratioOf, sourcesOf } from './catalog-metas';
import { FolderEditor, MediaField } from './folder-editor';
import { NuvioPreview } from './preview';
import { ServicePicker } from './service-picker';

const MAX_FOLDERS = 100;

/** Not `randomUUID`, which a page served over plain http lacks. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');

const SHAPES: { value: NuvioFolder['shape']; label: string }[] = [
  { value: 'poster', label: 'Poster' },
  { value: 'landscape', label: 'Landscape' },
  { value: 'square', label: 'Square' },
];

const VIEW_MODES: { value: NuvioCollection['viewMode']; label: string }[] = [
  { value: 'FOLLOW_LAYOUT', label: 'Like home' },
  { value: 'ROWS', label: 'Rows' },
  { value: 'TABBED_GRID', label: 'Tabs' },
];

/** A choice between a few things, all in sight. */
function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="text-sm font-medium text-white">{label}</p>
      <StaticTabs
        aria-label={label}
        className="w-fit max-w-full rounded-lg border border-[--border] px-1"
        triggerClass="h-8 rounded-md px-3"
        items={options.map((o) => ({
          name: o.label,
          isCurrent: o.value === value,
          onClick: () => onChange(o.value),
        }))}
      />
    </div>
  );
}

function FolderTile({
  id,
  folder,
  count,
  onOpen,
}: {
  id: string;
  folder: NuvioFolder;
  /** How many catalogs Nuvio gets. */
  count: number;
  onOpen: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const [hovered, setHovered] = React.useState(false);
  const { coverImageUrl: cover, focusGifUrl } = nuvioFolderArt(folder);
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        aspectRatio: ratioOf(folder.shape),
      }}
      className={cn('relative', isDragging && 'z-10 opacity-70')}
    >
      <button
        type="button"
        aria-label={`Edit ${folder.title}`}
        onClick={onOpen}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="absolute inset-0 overflow-hidden rounded-lg border border-[--border] bg-gray-900 outline-none hover:border-gray-500 focus-visible:ring-2 focus-visible:ring-white"
      >
        {cover ? (
          <img
            src={(hovered && focusGifUrl) || cover}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-3xl font-semibold text-[--muted]">
            {folder.coverEmoji || folder.title.slice(0, 2).toUpperCase()}
          </span>
        )}
        {!(cover && folder.hideTitle) && (
          <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent pb-2 pl-2.5 pr-9 pt-6 text-left text-sm font-medium text-white">
            {folder.title}
          </span>
        )}
      </button>
      <span
        {...attributes}
        {...listeners}
        aria-label={`Move ${folder.title}`}
        className="absolute left-0 top-0 cursor-grab touch-none rounded-br-lg rounded-tl-lg bg-black/50 p-1.5 text-white/80 hover:text-white active:cursor-grabbing"
      >
        <LuGripVertical className="h-3.5 w-3.5" />
      </span>
      <span
        className={cn(
          'pointer-events-none absolute bottom-1.5 right-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium',
          count ? 'bg-black/60 text-white/80' : 'bg-amber-500 text-black'
        )}
      >
        {count || 'No catalogs'}
      </span>
    </li>
  );
}

export function CollectionEditor({
  collections,
  collection,
  catalogs,
  onChange,
}: {
  /** All of them, for the preview. */
  collections: NuvioCollection[];
  collection: NuvioCollection;
  catalogs: CatalogModification[];
  onChange: (patch: Partial<NuvioCollection>) => void;
}) {
  const { folders } = collection;
  const rows = useSortableRows(folders, (next) => onChange({ folders: next }));
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [picking, setPicking] = React.useState(false);
  const [previewing, setPreviewing] = React.useState(false);
  const openIndex = folders.findIndex((f) => f.id === openId);
  const open = folders[openIndex];
  // A row looks best in one shape, so it is set for all folders at once.
  const shape = folders[0]?.shape ?? 'landscape';

  const addFolder = () => {
    const id = newId();
    onChange({
      folders: [...folders, { id, title: 'New folder', shape, sources: [] }],
    });
    setOpenId(id);
  };

  return (
    <div className="space-y-4 pt-4">
      {folders.length > 0 && (
        <Segments
          label="Tile shape"
          options={SHAPES}
          value={shape}
          onChange={(next) =>
            onChange({ folders: folders.map((f) => ({ ...f, shape: next })) })
          }
        />
      )}
      <Segments
        label="Inside a folder"
        options={VIEW_MODES}
        value={collection.viewMode}
        onChange={(viewMode) => onChange({ viewMode })}
      />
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
      <Switch
        side="right"
        label="All tab"
        help="A tab with everything, where a folder opens with tabs."
        value={collection.showAllTab ?? true}
        onValueChange={(show) =>
          onChange({ showAllTab: show ? undefined : false })
        }
      />
      <MediaField
        label="Backdrop"
        help="The large image on TV, for folders without a cover or backdrop."
        value={collection.backdropImageUrl}
        onChange={(backdropImageUrl) => onChange({ backdropImageUrl })}
      />
      {folders.length > 0 && (
        <DndContext {...rows.dndProps} modifiers={[]}>
          <SortableContext
            items={rows.sortableIds}
            strategy={rectSortingStrategy}
          >
            <ul
              className={cn(
                'grid gap-2',
                shape === 'landscape'
                  ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                  : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6'
              )}
            >
              {folders.map((folder, index) => (
                <FolderTile
                  key={rows.keyAt(index)}
                  id={rows.keyAt(index)}
                  folder={folder}
                  count={sourcesOf(folder, collection.region, catalogs).length}
                  onOpen={() => setOpenId(folder.id)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          intent="gray-outline"
          leftIcon={<LuListChecks />}
          onClick={() => setPicking(true)}
        >
          Streaming services {folders.filter((f) => f.service).length}/
          {NUVIO_SERVICES.length}
        </Button>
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
      <Modal
        open={picking}
        onOpenChange={setPicking}
        title="Streaming services"
        contentClass="max-w-2xl"
      >
        <ServicePicker
          collection={collection}
          shape={shape}
          onChange={onChange}
        />
      </Modal>
      <Modal
        // Steps aside for the preview, which needs the whole window.
        open={!!open && !previewing}
        onOpenChange={() => setOpenId(null)}
        title={open?.title || 'Folder'}
        contentClass="max-w-3xl"
        footer={
          <>
            <div className="mr-auto flex gap-1">
              {open && <ItemActions rows={rows} index={openIndex} />}
            </div>
            <Button intent="primary" onClick={() => setOpenId(null)}>
              Done
            </Button>
          </>
        }
      >
        {open && (
          <FolderEditor
            folder={open}
            region={collection.region}
            catalogs={catalogs}
            onPreview={() => setPreviewing(true)}
            onChange={(change) =>
              onChange({
                folders: folders.map((f) =>
                  f.id === open.id ? { ...f, ...change } : f
                ),
              })
            }
          />
        )}
      </Modal>
      {open && previewing && (
        <NuvioPreview
          collections={collections}
          catalogs={catalogs}
          focused={{ collection, folder: open }}
          onClose={() => setPreviewing(false)}
        />
      )}
    </div>
  );
}
