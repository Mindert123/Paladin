import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@aiostreams/ui/button';
import { cn } from '@aiostreams/ui/core/styling';
import { LoadingSpinner } from '@aiostreams/ui/loading-spinner';
import { Modal } from '@aiostreams/ui/modal';
import { Select } from '@aiostreams/ui/select';
import { TextInput } from '@aiostreams/ui/text-input';
import { SearchIcon } from 'lucide-react';
import {
  LuCheck,
  LuChevronRight,
  LuPlus,
  LuWandSparkles,
} from 'react-icons/lu';
import { toast } from 'sonner';
import { useMenu } from '@/context/menu';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { previewOwnCatalog } from '@/lib/api';
import { withCatalogs } from '@/lib/guided-setup';
import {
  HOME_ROWS,
  HOME_ROWS_PRESET,
  isOwnRow,
  top10Rows,
  type HomeRow,
} from '../../../../../core/src/utils/home-rows';
import { nuvioCatalogs } from '../../../../../core/src/utils/nuvio';
import {
  NUVIO_SERVICES,
  nuvioServiceRegion,
} from '../../../../../core/src/utils/nuvio-services';
import { catalogKey, presetOf } from '../addons/_components/catalog-order';
import {
  onHome,
  showOnHome,
} from '../addons/_components/sortable-catalog-item';
import { OwnCatalog, Posters } from './own-catalog';
import { REGION_OPTIONS } from './service-picker';

interface Choice {
  /** A row of `HOME_ROWS`, or else a catalog there is already. */
  row?: string;
  key: string;
  name: string;
  type: string;
  addon?: string;
}

const GROUPS = {
  mine: 'From your addons',
  top10: 'Top 10 of today',
  start: 'Popular and new',
  theme: 'Themes',
  genre: 'Genres',
  fresh: 'New, by genre',
  rated: 'Highly rated, by genre',
  actor: 'Actors',
  director: 'Directors',
  country: 'Made in',
  service: 'Streaming services',
  decade: 'Decades',
  anime: 'Anime',
};
type Group = keyof typeof GROUPS;

const groupOf = ({ id, source }: HomeRow): Group => {
  if (source.from === 'filters')
    return source.madeIn
      ? 'country'
      : !source.about
        ? 'fresh'
        : id.startsWith('actor-')
          ? 'actor'
          : 'director';
  if (source.from === 'popular' || source.from === 'rated')
    return !source.genre
      ? 'start'
      : source.from === 'rated'
        ? 'rated'
        : 'genre';
  if (source.from === 'new') return 'start';
  if (source.from === 'withlove') return 'service';
  return source.from === 'top10' ||
    source.from === 'decade' ||
    source.from === 'service' ||
    source.from === 'anime'
    ? source.from
    : 'theme';
};

/** How many a group shows until someone asks for the rest. */
const FIRST = 12;

const TYPE_OPTIONS = [
  { value: 'all', label: 'Movies and series' },
  { value: 'movie', label: 'Movies' },
  { value: 'series', label: 'Series' },
];
const typeName = (type: string) =>
  type === 'movie' ? 'Movies' : type.charAt(0).toUpperCase() + type.slice(1);

/** Catalogs that aren't on the home screen yet, to put there. */
export function AddCatalogs({
  region,
  onClose,
}: {
  region: string;
  onClose: () => void;
}) {
  const { status } = useStatus();
  const { userData, setUserData } = useUserData();
  const { setPage } = useMenu();
  const [search, setSearch] = React.useState('');
  const [type, setType] = React.useState('all');
  const [picked, setPicked] = React.useState<ReadonlyMap<string, Choice>>(
    new Map()
  );

  /** The groups that show all they have. */
  const [open, setOpen] = React.useState<ReadonlySet<Group>>(new Set());
  /** The one that was picked last, to show what is in it. */
  const [last, setLast] = React.useState<Choice>();
  const titles = useQuery({
    queryKey: ['own-catalog', last?.row],
    queryFn: () => previewOwnCatalog(last!.row!),
    enabled: !!last?.row,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  /** Whose Top 10s to choose from. */
  const [country, setCountry] = React.useState(region);
  /** A catalog to make, about what was searched for. */
  const [making, setMaking] = React.useState<{ about?: string }>();

  const groups = React.useMemo(() => {
    const groups = new Map<Group, Choice[]>(
      (Object.keys(GROUPS) as Group[]).map((group) => [group, []])
    );
    const shown = new Set(
      nuvioCatalogs(userData).filter(onHome).map(catalogKey)
    );
    const rowAddon = userData.presets.find((p) => p.type === HOME_ROWS_PRESET);
    const isRow = (id: string) => presetOf(id) === rowAddon?.instanceId;

    // As if they were all on, so what can't be on the home screen is left out.
    const all = (userData.catalogModifications ?? []).map((c) =>
      showOnHome({ ...c, enabled: true })
    );
    for (const c of nuvioCatalogs({ ...userData, catalogModifications: all }))
      if (
        onHome(c) &&
        (!isRow(c.id) || isOwnRow(c.id)) &&
        !shown.has(catalogKey(c))
      )
        groups.get('mine')!.push({
          key: catalogKey(c),
          name: c.name ?? c.id,
          type: c.overrideType ?? c.type,
          addon: isOwnRow(c.id) ? 'Made by you' : c.addonName,
        });

    const offered = status?.settings.presets.some(
      (p) => p.ID === HOME_ROWS_PRESET
    );
    const rowsShown = new Set(
      (userData.catalogModifications ?? [])
        .filter((c) => isRow(c.id) && shown.has(catalogKey(c)))
        .map((c) => c.id.slice(c.id.indexOf('.') + 1))
    );
    if (offered)
      for (const row of [...top10Rows(country), ...HOME_ROWS])
        if (!rowsShown.has(row.id))
          groups.get(groupOf(row))!.push({
            row: row.id,
            key: row.id,
            name: row.name,
            type: row.type,
          });

    const here = new Set(
      NUVIO_SERVICES.filter(
        (s) => nuvioServiceRegion(s, region) === region
      ).map((s) => s.id)
    );
    const isHere = ({ key }: Choice) => here.has(key.split('-')[0]);
    groups
      .get('service')!
      .sort((a, b) => Number(isHere(b)) - Number(isHere(a)));
    return groups;
  }, [userData, status, region, country]);

  const query = search.trim().toLowerCase();
  const visible = [...groups]
    .map(([group, choices]) => ({
      group,
      choices: choices.filter(
        (c) =>
          (type === 'all' || c.type === type) &&
          [c.name, c.addon, GROUPS[group]].some((text) =>
            text?.toLowerCase().includes(query)
          )
      ),
    }))
    .filter(({ choices }) => choices.length);

  const toggle = (choice: Choice) => {
    const next = new Map(picked);
    if (!next.delete(choice.key)) next.set(choice.key, choice);
    setPicked(next);
    setLast([...next.values()].at(-1));
  };

  const add = () => {
    if (!status) return;
    const chosen = [...picked.values()];
    const { presets, catalogModifications, mergedCatalogs, nuvioCollections } =
      userData;
    setUserData((prev) =>
      withCatalogs(
        prev,
        chosen.flatMap((c) => c.row ?? []),
        chosen.flatMap((c) => (c.row ? [] : c.key)),
        status.settings
      )
    );
    toast.success(
      chosen.length === 1
        ? `${chosen[0].name} is on your home screen`
        : `${chosen.length} catalogs are on your home screen`,
      {
        action: {
          label: 'Undo',
          onClick: () =>
            setUserData((prev) => ({
              ...prev,
              ...{ presets, catalogModifications },
              ...{ mergedCatalogs, nuvioCollections },
            })),
        },
      }
    );
    onClose();
  };

  const count = picked.size;
  const canMake = status?.settings.presets.some(
    (p) => p.ID === HOME_ROWS_PRESET
  );
  if (making)
    return <OwnCatalog region={region} {...making} onClose={onClose} />;
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Add catalogs"
      description="Rows of titles for your home screen. They go on top, below what is pinned there. Drag them where you want them afterwards."
      contentClass="max-w-3xl"
      footer={
        <>
          <Button
            intent="gray-outline"
            onClick={() => {
              onClose();
              setPage('addons');
            }}
          >
            Find more addons
          </Button>
          <Button intent="primary" disabled={!count} onClick={add}>
            {count > 1 ? `Add ${count} catalogs` : 'Add catalog'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr),11rem] gap-2">
        <TextInput
          value={search}
          onValueChange={setSearch}
          placeholder="Search"
          aria-label="Search catalogs"
          leftIcon={<SearchIcon className="h-4 w-4" />}
        />
        <Select
          aria-label="Type"
          options={TYPE_OPTIONS}
          value={type}
          onValueChange={setType}
        />
      </div>
      {canMake && (
        <button
          type="button"
          onClick={() => setMaking({ about: search.trim() })}
          className="flex w-full items-center gap-3 rounded-xl border border-gray-700/70 bg-gray-800/40 p-3 text-left outline-none transition-colors hover:border-gray-600 hover:bg-gray-800/70 focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <LuWandSparkles
            aria-hidden
            className="h-5 w-5 shrink-0 text-[--brand]"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-white">
              {search.trim()
                ? `Make a catalog about “${search.trim()}”`
                : 'Make your own catalog'}
            </span>
            <span className="block text-xs text-[--muted]">
              From an actor, a subject, a genre, years or a public list.
            </span>
          </span>
          <LuChevronRight aria-hidden className="h-4 w-4 text-[--muted]" />
        </button>
      )}
      <div className="-mx-1 h-[38dvh] space-y-6 overflow-y-auto p-1">
        {visible.map(({ group, choices }) => (
          <section key={group} aria-labelledby={`add-${group}`}>
            <h3
              id={`add-${group}`}
              className="mb-2 text-sm font-medium text-white"
            >
              {GROUPS[group]}
            </h3>
            {group === 'top10' && (
              <div className="mb-3 max-w-xs">
                <Select
                  aria-label="Country of the Top 10"
                  options={REGION_OPTIONS}
                  value={country}
                  onValueChange={(next) => next && setCountry(next)}
                />
              </div>
            )}
            <ul className="flex flex-wrap gap-2">
              {(query || open.has(group)
                ? choices
                : choices.slice(0, FIRST)
              ).map((choice) => {
                const on = picked.has(choice.key);
                const Icon = on ? LuCheck : LuPlus;
                return (
                  <li key={choice.key} className="max-w-full">
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(choice)}
                      className={cn(
                        'flex min-h-9 max-w-full items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500',
                        on
                          ? 'border-brand-500/70 bg-brand-500/10 text-white'
                          : 'border-gray-700/70 bg-gray-800/40 text-gray-200 hover:border-gray-600 hover:bg-gray-800/70'
                      )}
                    >
                      <Icon
                        aria-hidden
                        className={cn(
                          'h-4 w-4 shrink-0',
                          on ? 'text-[--brand]' : 'text-[--muted]'
                        )}
                      />
                      <span className="min-w-0 truncate">{choice.name}</span>
                      <span className="min-w-0 truncate text-xs text-[--muted]">
                        {[typeName(choice.type), choice.addon]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!query && !open.has(group) && choices.length > FIRST && (
              <Button
                intent="gray-link"
                size="sm"
                className="mt-1 px-1"
                onClick={() => setOpen(new Set(open).add(group))}
              >
                Show all {choices.length}
              </Button>
            )}
          </section>
        ))}
        {!visible.length && (
          <p className="py-8 text-center text-sm text-[--muted]">
            {query
              ? `Nothing found for “${search.trim()}”.`
              : 'Everything there is, is on your home screen already.'}
          </p>
        )}
      </div>
      {/* Always as high, or the list would move away from under the mouse. */}
      <section aria-live="polite" className="h-[10.5rem]">
        {last?.row ? (
          <>
            <h3 className="mb-2 text-sm font-medium text-white">
              {last.name}{' '}
              <span className="font-normal text-[--muted]">
                {typeName(last.type)}
                {titles.data && ` · ${titles.data.total} titles`}
              </span>
            </h3>
            {titles.isPending && <LoadingSpinner />}
            {titles.data && <Posters titles={titles.data.titles} />}
            {titles.isError && (
              <p className="text-sm text-[--muted]">
                The titles could not be looked up just now. You can still add
                it.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-[--muted]">
            Pick a catalog to see what is in it.
          </p>
        )}
      </section>
    </Modal>
  );
}
