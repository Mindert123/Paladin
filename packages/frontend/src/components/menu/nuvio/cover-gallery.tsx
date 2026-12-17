import React from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { useDebounce } from '@aiostreams/ui/hooks/debounce';
import { LoadingSpinner } from '@aiostreams/ui/loading-spinner';
import { Modal } from '@aiostreams/ui/modal';
import { Select } from '@aiostreams/ui/select';
import { TextInput } from '@aiostreams/ui/text-input';
import { SearchIcon } from 'lucide-react';
import { useMenu } from '@/context/menu';
import { useUserData } from '@/context/userData';
import { fetchNuvioCovers, type CoverSearch } from '@/lib/api';
import { linkedAccountsQuery } from '@/lib/queries';

const ORIENTATIONS = [
  { value: 'all', label: 'Wide and tall' },
  { value: 'landscape', label: 'Wide' },
  { value: 'portrait', label: 'Tall' },
];
const FORMATS = [
  { value: 'all', label: 'Still and moving' },
  { value: 'gif', label: 'Moving (GIF)' },
];
const SORTS = [
  { value: 'popular', label: 'Most liked' },
  { value: 'recent', label: 'Newest' },
];

/** The covers people share on nuvio.tv, which needs a sign-in to see them. */
function CoverGallery({
  orientation: shape,
  moving,
  onPick,
  onClose,
}: {
  orientation: CoverSearch['orientation'];
  /** Only GIFs. */
  moving?: boolean;
  onPick: (url: string) => void;
  onClose: () => void;
}) {
  const { uuid, password } = useUserData();
  const { setPage } = useMenu();
  const credentials = uuid ? { uuid, password } : null;
  const linked = useQuery(linkedAccountsQuery(credentials));
  const account = linked.data?.find(
    (a) => a.platform === 'nuvio' && a.lastStatus !== 'expired'
  );

  const [search, setSearch] = React.useState('');
  const [orientation, setOrientation] = React.useState(shape);
  const [format, setFormat] = React.useState<CoverSearch['format']>(
    moving ? 'gif' : 'all'
  );
  const [sort, setSort] = React.useState<CoverSearch['sort']>('popular');
  const asked = {
    search: useDebounce(search.trim(), 500),
    ...{ orientation, format, sort },
  };
  const found = useInfiniteQuery({
    queryKey: ['nuvio-covers', account?.id, asked],
    enabled: !!(credentials && account),
    staleTime: 10 * 60 * 1000,
    retry: false,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchNuvioCovers(credentials!, account!.id, {
        ...asked,
        page: pageParam,
      }),
    getNextPageParam: (last, _, page) => (last.more ? page + 1 : undefined),
  });
  // A new one shared in the meantime moves the others along.
  const covers = [
    ...new Map(
      found.data?.pages.flatMap((p) => p.covers).map((c) => [c.id, c])
    ).values(),
  ];

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Covers from nuvio.tv"
      description="Made and shared by people who use Nuvio. The picture stays where its maker put it, so it can disappear."
      contentClass="max-w-3xl"
    >
      {credentials && linked.isPending ? (
        <LoadingSpinner />
      ) : !account ? (
        <div className="space-y-4">
          <p className="text-sm text-[--muted]">
            {credentials
              ? 'Nuvio only shows these to who is signed in. Sign in to Nuvio on the Install page, then come back here.'
              : 'Save this setup first, and sign in to Nuvio on the Install page. Nuvio only shows these to who is signed in.'}
          </p>
          <Button
            intent="white"
            onClick={() => {
              onClose();
              setPage('nuvio');
            }}
          >
            Open the Install page
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr),9.5rem,10.5rem,8.5rem]">
            <TextInput
              fieldClass="col-span-2 sm:col-span-1"
              value={search}
              onValueChange={setSearch}
              placeholder="Search"
              aria-label="Search covers"
              leftIcon={<SearchIcon className="h-4 w-4" />}
            />
            <Select
              aria-label="Shape"
              options={ORIENTATIONS}
              value={orientation}
              onValueChange={(v) =>
                setOrientation(v as CoverSearch['orientation'])
              }
            />
            <Select
              aria-label="Kind"
              options={FORMATS}
              value={format}
              disabled={moving}
              onValueChange={(v) => setFormat(v as CoverSearch['format'])}
            />
            <Select
              aria-label="Order"
              options={SORTS}
              value={sort}
              onValueChange={(v) => setSort(v as CoverSearch['sort'])}
            />
          </div>
          <div
            aria-live="polite"
            className="-mx-1 h-[55dvh] space-y-4 overflow-y-auto p-1"
          >
            {found.isPending && <LoadingSpinner />}
            {found.isError && (
              <Alert intent="alert" description={found.error.message} />
            )}
            {found.isSuccess && !covers.length && (
              <p className="py-8 text-center text-sm text-[--muted]">
                No covers found. Search for something else, in English.
              </p>
            )}
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {covers.map(({ id, title, image, thumbnail }) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onPick(image)}
                    className="group block w-full text-left outline-none"
                  >
                    <img
                      src={thumbnail}
                      alt=""
                      loading="lazy"
                      className="aspect-video w-full rounded-lg bg-gray-800 object-contain group-hover:ring-2 group-hover:ring-white group-focus-visible:ring-2 group-focus-visible:ring-white"
                    />
                    <span className="mt-1 block truncate text-xs text-[--muted] group-hover:text-white">
                      {title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {found.hasNextPage && (
              <Button
                className="w-full"
                intent="gray-outline"
                loading={found.isFetchingNextPage}
                onClick={() => void found.fetchNextPage()}
              >
                Show more
              </Button>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}

/** A button that opens them. */
export function NuvioCovers({
  onPick,
  ...props
}: Omit<React.ComponentProps<typeof CoverGallery>, 'onClose'>) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button size="xs" intent="gray-outline" onClick={() => setOpen(true)}>
        nuvio.tv
      </Button>
      {open && (
        <CoverGallery
          {...props}
          onPick={(url) => {
            onPick(url);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
