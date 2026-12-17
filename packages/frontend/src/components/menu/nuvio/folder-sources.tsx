import React from 'react';
import type {
  CatalogModification,
  NuvioFolder,
  NuvioServiceSource,
} from '@aiostreams/core';
import { cn } from '@aiostreams/ui/core/styling';
import { Combobox } from '@aiostreams/ui/combobox';
import { Popover } from '@aiostreams/ui/popover';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { TextInput } from '@aiostreams/ui/text-input';
import { DndContext } from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { LuGripVertical, LuSlidersHorizontal, LuX } from 'react-icons/lu';
import { useUserData } from '@/context/userData';
import { homeName } from '../../../../../core/src/utils/home-names';
import { catalogKey } from '../addons/_components/catalog-order';
import {
  ItemActions,
  useSortableRows,
  type SortableRows,
} from '../../shared/sortable-rows';
import {
  NUVIO_GENRES,
  NUVIO_SERVICES,
  NUVIO_THEMES,
  nuvioService,
  nuvioServiceRows,
  nuvioThemeRows,
} from '../../../../../core/src/utils/nuvio-services';
import { keptName, useGenres } from './catalog-metas';

type FolderSource = NuvioFolder['sources'][number];
type AddonSource = Extract<FolderSource, { id: string }>;

const MAX_SOURCES = 50;
const TYPES = [
  { value: 'movie', label: 'Movies' },
  { value: 'tv', label: 'Series' },
];
export const SORTS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'new', label: 'Newest' },
  { value: 'top', label: 'Highest rated' },
];
export const RATINGS = [5, 6, 7, 8].map((n) => ({
  value: `${n}`,
  label: `${n}+`,
}));
const THIS_YEAR = new Date().getFullYear();
const YEARS = [
  ...Array.from({ length: 10 }, (_, i) => THIS_YEAR - i),
  ...[2010, 2000, 1990, 1980, 1970],
];
/** A ready-made folder can have a year that isn't in the list. */
export const yearsWith = (own: number | undefined) =>
  [...new Set([...YEARS, ...(own ? [own] : [])])]
    .sort((a, b) => b - a)
    .map((year) => ({ value: `${year}`, label: `${year}` }));

export const toNumber = (value: string) => (value ? Number(value) : undefined);

function ServiceSettings({
  source,
  onChange,
}: {
  source: NuvioServiceSource;
  onChange: (source: NuvioServiceSource) => void;
}) {
  const set = (patch: Partial<NuvioServiceSource>) =>
    onChange({ ...source, ...patch });
  const service = nuvioService(source.service);
  return (
    <>
      <TextInput
        label="Name"
        value={source.title}
        maxLength={100}
        error={source.title ? undefined : 'Enter a name'}
        onValueChange={(title) => set({ title })}
      />
      <Select
        label="Shows"
        options={TYPES}
        value={source.type}
        onValueChange={(type) =>
          // Movies and series don't have the same genres.
          set({ type: type as NuvioServiceSource['type'], genre: undefined })
        }
      />
      <Select
        label="Order"
        options={SORTS}
        value={source.sort}
        onValueChange={(sort) =>
          set({ sort: sort as NuvioServiceSource['sort'] })
        }
      />
      <Select
        label="Genre"
        placeholder="All"
        options={Object.entries(NUVIO_GENRES[source.type])
          .map(([value, label]) => ({ value, label }))
          .sort((a, b) => a.label.localeCompare(b.label))}
        value={source.genre?.toString() ?? ''}
        onValueChange={(genre) => set({ genre: toNumber(genre) })}
      />
      <Select
        label="Rating"
        placeholder="Any"
        options={RATINGS}
        value={source.minRating?.toString() ?? ''}
        onValueChange={(rating) => set({ minRating: toNumber(rating) })}
      />
      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Released since"
          placeholder="Any year"
          options={yearsWith(source.since)}
          value={source.since?.toString() ?? ''}
          onValueChange={(year) => set({ since: toNumber(year) })}
        />
        <Select
          label="Released until"
          placeholder="Any year"
          options={yearsWith(source.until)}
          value={source.until?.toString() ?? ''}
          onValueChange={(year) => set({ until: toNumber(year) })}
        />
      </div>
      {source.type === 'tv' && service?.networks && (
        <Switch
          side="right"
          label={`Only ${service.name} originals`}
          value={source.originals ?? false}
          onValueChange={(on) => set({ originals: on || undefined })}
        />
      )}
      {service?.listed && (
        <Switch
          side="right"
          label="Only Christmas"
          value={source.christmas ?? false}
          onValueChange={(on) => set({ christmas: on || undefined })}
        />
      )}
    </>
  );
}

function CatalogSettings({
  source,
  catalog,
  genres,
  onChange,
}: {
  source: AddonSource;
  catalog: CatalogModification | undefined;
  genres: string[];
  onChange: (source: AddonSource) => void;
}) {
  if (!catalog) {
    return (
      <p className="text-sm text-[--muted]">
        This catalog is turned off or gone, so Nuvio won’t get it.
      </p>
    );
  }
  // A genre set earlier stays in sight when the list isn't there.
  const listed = [...new Set([...genres, source.genre ?? ''])].filter(Boolean);
  if (!listed.length && !catalog.genreRequired) {
    return (
      <p className="text-sm text-[--muted]">
        This catalog has no genres to choose from.
      </p>
    );
  }
  return (
    <Select
      label="Genre"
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
        onChange({ ...source, genre: genre || undefined })
      }
    />
  );
}

function Chip({
  rows,
  index,
  name,
  type,
  filters,
  problem,
  children,
}: {
  rows: SortableRows;
  index: number;
  name: string;
  type: string;
  /** How many narrow it down. */
  filters: number;
  /** Nuvio can't show it like this. */
  problem: boolean;
  /** Its settings. */
  children: React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: rows.keyAt(index) });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'flex max-w-full items-center gap-1 rounded-full border bg-gray-950 px-1 text-sm',
        problem ? 'border-amber-500/70' : 'border-[--border]',
        isDragging && 'z-10 opacity-70'
      )}
    >
      <span
        {...attributes}
        {...listeners}
        aria-label={`Move ${name}`}
        className="shrink-0 cursor-grab touch-none p-1.5 text-[--muted] hover:text-white active:cursor-grabbing"
      >
        <LuGripVertical className="h-4 w-4" />
      </span>
      <span className="truncate text-white">{name}</span>
      {!name.toLowerCase().includes(type) && (
        <span className="shrink-0 text-[--muted]">{type}</span>
      )}
      <Popover
        className="max-h-[--radix-popover-content-available-height] space-y-3 overflow-y-auto overflow-x-hidden"
        trigger={
          <button
            type="button"
            aria-label={`Settings of ${name}`}
            className="relative shrink-0 rounded-full p-2 text-[--muted] hover:text-white"
          >
            <LuSlidersHorizontal className="h-4 w-4" />
            {(problem || filters > 0) && (
              <span
                className={cn(
                  'absolute right-0 top-0 flex h-4 w-4 items-center justify-center rounded-full text-[0.625rem] font-semibold',
                  problem
                    ? 'bg-amber-500 text-black'
                    : 'bg-brand-500 text-gray-950'
                )}
              >
                {problem ? '!' : filters}
              </span>
            )}
          </button>
        }
      >
        {children}
        <div className="flex justify-end gap-1 border-t border-[--border] pt-3">
          <ItemActions rows={rows} index={index} />
        </div>
      </Popover>
      <button
        type="button"
        aria-label={`Remove ${name}`}
        onClick={() => rows.removeAt(index)}
        className="shrink-0 rounded-full p-2 text-[--muted] hover:text-white"
      >
        <LuX className="h-4 w-4" />
      </button>
    </li>
  );
}

/** What a folder shows, in order: rows of streaming services and own catalogs. */
export function FolderSources({
  folder,
  catalogs,
  onChange,
}: {
  folder: NuvioFolder;
  catalogs: CatalogModification[];
  onChange: (sources: FolderSource[]) => void;
}) {
  const { sources } = folder;
  const { homeLanguage } = useUserData().userData;
  const rows = useSortableRows(sources, onChange);
  const genres = useGenres();
  const genresOf = (c: CatalogModification | undefined) =>
    (c && genres?.get(`${c.overrideType ?? c.type}/${c.id}`)) ?? [];
  const byKey = new Map(catalogs.map((c) => [catalogKey(c), c] as const));
  const replace = (index: number, source: FolderSource) =>
    onChange(sources.map((s, i) => (i === index ? source : s)));

  const addable = React.useMemo(() => {
    const listed = new Set(
      folder.sources.map((s) => ('service' in s ? s.title : ''))
    );
    const addableOf = (all: NuvioServiceSource[]) =>
      all
        .map((row) => ({ ...row, title: homeName(row.title, homeLanguage) }))
        .filter((row) => !listed.has(row.title))
        .map((row): [string, FolderSource] => [row.title, row]);
    const ofService = (own: boolean) =>
      addableOf(
        NUVIO_SERVICES.filter((s) => (s.id === folder.service) === own).flatMap(
          nuvioServiceRows
        )
      );
    return new Map<string, FolderSource>([
      ...ofService(true),
      ...catalogs.map((c): [string, FolderSource] => [
        [c.name ?? c.id, c.overrideType ?? c.type, c.addonName]
          .filter(Boolean)
          .join(' · '),
        { id: c.id, type: c.type },
      ]),
      ...addableOf(NUVIO_THEMES.flatMap(nuvioThemeRows)),
      ...ofService(false),
    ]);
  }, [folder.service, folder.sources, catalogs, homeLanguage]);

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-medium text-white">
        Catalogs <span className="text-[--muted]">({sources.length})</span>
      </h3>
      {sources.length > 0 && (
        <DndContext {...rows.dndProps} modifiers={[]}>
          <SortableContext
            items={rows.sortableIds}
            strategy={rectSortingStrategy}
          >
            <ul className="flex flex-wrap gap-2">
              {sources.map((source, index) => {
                const key = rows.keyAt(index);
                if ('service' in source) {
                  return (
                    <Chip
                      key={key}
                      rows={rows}
                      index={index}
                      name={source.title}
                      type={source.type === 'tv' ? 'series' : 'movie'}
                      filters={
                        [
                          source.genre,
                          source.minRating,
                          source.since,
                          source.until,
                          source.originals,
                          source.christmas,
                        ].filter(Boolean).length
                      }
                      problem={!source.title}
                    >
                      <ServiceSettings
                        source={source}
                        onChange={(next) => replace(index, next)}
                      />
                    </Chip>
                  );
                }
                if ('kept' in source) {
                  const { kept } = source;
                  const from =
                    kept.provider === 'addon'
                      ? `the addon ${kept.addonId}`
                      : { tmdb: 'TMDB', trakt: 'Trakt' }[kept.provider];
                  return (
                    <Chip
                      key={key}
                      rows={rows}
                      index={index}
                      name={keptName(kept)}
                      type={
                        /^(tv|series)$/i.test(kept.type ?? kept.mediaType ?? '')
                          ? 'series'
                          : 'movie'
                      }
                      filters={0}
                      problem={false}
                    >
                      <p className="text-sm text-[--muted]">
                        Nuvio gets this from {from}, so Paladin leaves it as it
                        is and can’t show it in the preview.
                      </p>
                    </Chip>
                  );
                }
                const catalog = byKey.get(catalogKey(source));
                return (
                  <Chip
                    key={key}
                    rows={rows}
                    index={index}
                    name={catalog?.name ?? source.id}
                    type={catalog?.overrideType ?? source.type}
                    filters={source.genre ? 1 : 0}
                    problem={
                      !catalog || (!!catalog.genreRequired && !source.genre)
                    }
                  >
                    <CatalogSettings
                      source={source}
                      catalog={catalog}
                      genres={genresOf(catalog)}
                      onChange={(next) => replace(index, next)}
                    />
                  </Chip>
                );
              })}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      {sources.length < MAX_SOURCES && (
        <Combobox
          aria-label="Add a catalog"
          multiple
          options={[...addable.keys()].map((name) => ({
            value: name,
            label: name,
            textValue: name,
          }))}
          emptyMessage="No catalogs found"
          placeholder="Add a catalog: your own, or one of any streaming service"
          // Always empty: what is chosen goes to the list above.
          value={[]}
          onValueChange={(names) => {
            const source = addable.get(names.at(-1) ?? '');
            if (!source) return;
            const catalog =
              'id' in source ? byKey.get(catalogKey(source)) : undefined;
            onChange([
              ...sources,
              catalog?.genreRequired
                ? { ...source, genre: genresOf(catalog)[0] }
                : source,
            ] as FolderSource[]);
          }}
        />
      )}
    </section>
  );
}
