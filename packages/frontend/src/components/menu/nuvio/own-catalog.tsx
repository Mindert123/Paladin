import React from 'react';
import { useQueries } from '@tanstack/react-query';
import { Button } from '@aiostreams/ui/button';
import { cn } from '@aiostreams/ui/core/styling';
import { useDebounce } from '@aiostreams/ui/hooks/debounce';
import { LoadingSpinner } from '@aiostreams/ui/loading-spinner';
import { Modal } from '@aiostreams/ui/modal';
import { Select } from '@aiostreams/ui/select';
import { StaticTabs } from '@aiostreams/ui/tabs';
import { TextInput } from '@aiostreams/ui/text-input';
import { toast } from 'sonner';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { previewOwnCatalog } from '@/lib/api';
import { ownCatalog, withCatalogs, withOwnCatalog } from '@/lib/guided-setup';
import {
  listFromLink,
  OWN_GENRES,
  ownRowEntry,
  type HomeRow,
  type OwnFilters,
} from '../../../../../core/src/utils/home-rows';
import {
  NUVIO_SERVICES,
  nuvioService,
  nuvioServiceRegion,
} from '../../../../../core/src/utils/nuvio-services';
import { RATINGS, SORTS, toNumber, yearsWith } from './folder-sources';
import { newId } from './layouts';

type Type = HomeRow['type'];

const TYPE_OPTIONS = [
  { value: 'movie', label: 'Movies' },
  { value: 'series', label: 'Series' },
];
const byLabel = (a: { label: string }, b: { label: string }) =>
  a.label.localeCompare(b.label);
const GENRES = Object.entries(OWN_GENRES)
  .map(([value, label]) => ({ value, label }))
  .sort(byLabel);
// prettier-ignore
const COUNTRIES = [
  'AR', 'AU', 'AT', 'BE', 'BR', 'CA', 'CN', 'CZ', 'DE', 'DK', 'ES', 'FI', 'FR', 'GB', 'GR', 'HK', 'IE', 'IL', 'IN',
  'IR', 'IS', 'IT', 'JP', 'KR', 'MX', 'NL', 'NO', 'NZ', 'PL', 'PT', 'RO', 'SE', 'TH', 'TR', 'TW', 'UA', 'US', 'ZA',
];
const countryName = (code: string) =>
  new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
const MADE_IN = COUNTRIES.map((value) => ({
  value,
  label: countryName(value),
})).sort(byLabel);

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** What the choices come down to, until someone gives it a name. */
function nameOf(f: OwnFilters, type: Type): string {
  const about = f.about?.trim();
  const kind = f.genre
    ? OWN_GENRES[f.genre]
    : type === 'movie'
      ? 'Movies'
      : 'Series';
  const word = { popular: '', top: 'Best', new: 'New' }[f.sort];
  const what = about
    ? { popular: about, top: `Best of ${about}`, new: `New: ${about}` }[f.sort]
    : word
      ? `${word} ${kind.charAt(0).toLowerCase()}${kind.slice(1)}`
      : kind;
  const years =
    f.since && f.until
      ? `${f.since}–${f.until}`
      : f.since
        ? `since ${f.since}`
        : f.until && `until ${f.until}`;
  return sentence(
    [
      what,
      f.madeIn && `from ${countryName(f.madeIn)}`,
      f.service && `on ${nuvioService(f.service)?.name}`,
      years,
    ]
      .filter(Boolean)
      .join(' ')
  ).slice(0, 60);
}

/** `top-watched-movies` as a name. */
const nameOfList = (list: string) =>
  /\/external\//.test(list)
    ? ''
    : sentence(
        list
          .slice(list.indexOf('/') + 1)
          .replace(/[-_]+/g, ' ')
          .trim()
      );

/** Makes a catalog, from choices or a list, or changes one. */
export function OwnCatalog({
  region,
  about,
  edit,
  onClose,
}: {
  region: string;
  /** To start with. */
  about?: string;
  /** The id of the catalog to change. */
  edit?: string;
  onClose: () => void;
}) {
  const { status } = useStatus();
  const { userData, setUserData } = useUserData();
  const [before] = React.useState(() =>
    edit ? ownCatalog(userData, edit) : undefined
  );
  const was = before?.source;
  const [from, setFrom] = React.useState<'filters' | 'list'>(
    was?.from === 'list' ? 'list' : 'filters'
  );
  const [type, setType] = React.useState<Type>(before?.type ?? 'movie');
  const [filters, setFilters] = React.useState<OwnFilters>(() =>
    was?.from === 'filters'
      ? was
      : { sort: 'popular', about: about || undefined, region }
  );
  const [link, setLink] = React.useState(
    was?.from === 'list' ? `https://mdblist.com/lists/${was.list}` : ''
  );
  const [named, setNamed] = React.useState(() =>
    // One it got by itself follows what is chosen.
    !before || (was?.from === 'filters' && before.name === nameOf(was, type))
      ? ''
      : before.name
  );
  const set = (patch: Partial<OwnFilters>) =>
    setFilters((prev) => ({ ...prev, ...patch }));

  const list = listFromLink(link);
  const name =
    named.trim() ||
    (from === 'filters' ? nameOf(filters, type) : nameOfList(list ?? ''));

  // A list can have both, and those are two rows on a home screen.
  const types: Type[] =
    from === 'filters' || before ? [type] : ['movie', 'series'];
  const source: HomeRow['source'] | undefined =
    from === 'list'
      ? list
        ? { from, list }
        : undefined
      : { ...filters, from, about: filters.about?.trim() || undefined };
  const [ids] = React.useState(() =>
    before ? [before.id] : [0, 1].map(() => `own-${newId().slice(0, 12)}`)
  );
  const rows = source
    ? types.map((type, i): HomeRow => ({ id: ids[i], name, type, source }))
    : [];

  // The name does not change what is in it.
  const asked = rows.map((row) => ownRowEntry({ ...row, name: '' }));
  const settled = useDebounce(asked.join(), 400);
  const waiting = settled !== asked.join();
  const found = useQueries({
    queries: settled
      .split(',')
      .filter(Boolean)
      .map((row) => ({
        queryKey: ['own-catalog', row],
        queryFn: () => previewOwnCatalog(row),
        staleTime: 10 * 60 * 1000,
        retry: 1,
      })),
  });
  const loading = !!rows.length && (waiting || found.some((f) => f.isPending));
  const failed = !loading && found.some((f) => f.isError);
  const shown = loading
    ? []
    : rows.flatMap((row, i) => {
        const data = found[i]?.data;
        return data?.total ? [{ row, ...data }] : [];
      });

  const save = () => {
    if (!status || !shown.length) return;
    if (edit) {
      setUserData((prev) => withOwnCatalog(prev, edit, shown[0].row));
      toast.success(`${name} is changed`);
    } else {
      setUserData((prev) =>
        withCatalogs(
          prev,
          shown.map(({ row }) => ownRowEntry(row)),
          [],
          status.settings
        )
      );
      toast.success(`${name} is on your home screen`);
    }
    onClose();
  };

  const services = NUVIO_SERVICES.filter(
    (s) =>
      // JustWatch knows nothing of one that Paladin lists itself.
      !s.listed &&
      (nuvioServiceRegion(s, region) === region || s.id === filters.service)
  ).map((s) => ({ value: s.id, label: s.name }));

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={before ? 'Change catalog' : 'Make your own catalog'}
      description="It stays up to date by itself, so new titles appear when there are any."
      contentClass="max-w-3xl"
      footer={
        <>
          <Button intent="gray-outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            intent="primary"
            disabled={loading || !shown.length || !name}
            onClick={save}
          >
            {before ? 'Change catalog' : 'Add to home screen'}
          </Button>
        </>
      }
    >
      {!before && (
        <StaticTabs
          className="rounded-xl bg-gray-950 p-1"
          triggerClass="h-9 flex-1"
          items={[
            {
              name: 'Choose what is in it',
              isCurrent: from === 'filters',
              onClick: () => setFrom('filters'),
            },
            {
              name: 'From a list',
              isCurrent: from === 'list',
              onClick: () => setFrom('list'),
            },
          ]}
        />
      )}
      {from === 'list' ? (
        <TextInput
          label="Link to the list"
          type="url"
          placeholder="https://mdblist.com/lists/someone/their-list"
          help="A public list on mdblist.com. Lists from IMDb and Letterboxd can be added there first."
          error={
            link.trim() && !list
              ? 'Only lists on mdblist.com can be read, such as mdblist.com/lists/someone/their-list.'
              : undefined
          }
          value={link}
          onValueChange={setLink}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <TextInput
            fieldClass="col-span-2 sm:col-span-6"
            label="About"
            placeholder="An actor, a director or a subject, such as Tom Hanks or Christmas"
            maxLength={100}
            value={filters.about ?? ''}
            onValueChange={(about) => set({ about })}
          />
          <Select
            fieldClass="sm:col-span-2"
            label="Shows"
            options={TYPE_OPTIONS}
            disabled={!!before}
            value={type}
            onValueChange={(value) => setType(value as Type)}
          />
          <Select
            fieldClass="sm:col-span-2"
            label="Order"
            options={SORTS}
            value={filters.sort}
            onValueChange={(sort) => set({ sort: sort as OwnFilters['sort'] })}
          />
          <Select
            fieldClass="sm:col-span-2"
            label="Genre"
            placeholder="All"
            options={GENRES}
            value={filters.genre ?? ''}
            onValueChange={(genre) => set({ genre: genre || undefined })}
          />
          <Select
            fieldClass="sm:col-span-2"
            label="Made in"
            placeholder="Anywhere"
            options={MADE_IN}
            value={filters.madeIn ?? ''}
            onValueChange={(madeIn) => set({ madeIn: madeIn || undefined })}
          />
          <Select
            fieldClass="sm:col-span-2"
            label="On"
            placeholder="Any service"
            options={services}
            value={filters.service ?? ''}
            onValueChange={(service) =>
              set({ service: service || undefined, region })
            }
          />
          <Select
            fieldClass="sm:col-span-2"
            label="Rating"
            placeholder="Any"
            options={RATINGS}
            value={filters.minRating?.toString() ?? ''}
            onValueChange={(rating) => set({ minRating: toNumber(rating) })}
          />
          <Select
            fieldClass="sm:col-span-3"
            label="Released since"
            placeholder="Any year"
            options={yearsWith(filters.since)}
            value={filters.since?.toString() ?? ''}
            onValueChange={(year) => set({ since: toNumber(year) })}
          />
          <Select
            fieldClass="sm:col-span-3"
            label="Released until"
            placeholder="Any year"
            options={yearsWith(filters.until)}
            value={filters.until?.toString() ?? ''}
            onValueChange={(year) => set({ until: toNumber(year) })}
          />
        </div>
      )}
      <TextInput
        label="Name"
        placeholder={name || 'What to call it on your home screen'}
        maxLength={60}
        value={named}
        onValueChange={setNamed}
      />
      <div aria-live="polite" className="min-h-[11rem] space-y-4">
        {loading && <LoadingSpinner />}
        {failed && (
          <p className="text-sm text-[--muted]">
            {from === 'list'
              ? 'This list could not be read. Check the link, and that the list is public.'
              : 'The titles could not be looked up just now. Try again in a moment.'}
          </p>
        )}
        {!loading && !failed && !!rows.length && !shown.length && (
          <p className="text-sm text-[--muted]">
            Nothing fits this. Leave something out, or write it differently.
          </p>
        )}
        {shown.map(({ row, total, titles }) => (
          <section key={row.type}>
            <h3 className="mb-2 text-sm font-medium text-white">
              {row.type === 'movie' ? 'Movies' : 'Series'}{' '}
              <span className="font-normal text-[--muted]">
                {total} {total === 1 ? 'title' : 'titles'}
              </span>
            </h3>
            <ul className="flex gap-2 overflow-x-auto pb-1">
              {titles.map((title) => (
                <li key={title.id} className="w-20 shrink-0">
                  <img
                    src={title.poster}
                    alt={title.name ?? ''}
                    title={title.name}
                    loading="lazy"
                    className={cn(
                      'aspect-[2/3] w-full rounded-md bg-gray-800 object-cover',
                      'text-[0.625rem] text-[--muted]'
                    )}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}
