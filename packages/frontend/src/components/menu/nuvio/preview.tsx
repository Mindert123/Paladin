import React from 'react';
import type {
  CatalogModification,
  NuvioCollection,
  NuvioFolder,
} from '@aiostreams/core';
import { StaticTabs } from '@aiostreams/ui/tabs';
import { cn } from '@aiostreams/ui/core/styling';
import { LuArrowLeft, LuMonitor, LuSmartphone } from 'react-icons/lu';
import { catalogKey } from '../addons/_components/catalog-order';
import { onHome } from '../addons/_components/sortable-catalog-item';
import { useCatalogMetas, type PreviewMeta } from './catalog-metas';

type Device = 'tv' | 'mobile';

/** Sizes in dp, from Nuvio's own defaults (TV: Modern layout). */
const DEVICES = {
  tv: { width: 960, height: 540, poster: 126, gap: 16, inset: 52, radius: 12 },
  mobile: {
    width: 390,
    height: 780,
    poster: 110,
    gap: 10,
    inset: 16,
    radius: 12,
  },
} as const;

/** Every catalog row loads its posters, so only the first ones are drawn. */
const MAX_CATALOG_ROWS = 8;

interface Focus {
  title: string;
  image?: string;
  logo?: string;
  facts?: string;
  text?: string;
}

const DeviceContext = React.createContext<{
  device: Device;
  /** A length in dp, as a share of the screen's width. */
  dp: (n: number) => string;
  focus: (focus: Focus) => void;
}>({ device: 'tv', dp: String, focus: () => {} });

const focusOf = (meta: PreviewMeta): Focus => ({
  title: meta.name ?? '',
  image: meta.background ?? meta.poster,
  logo: meta.logo,
  facts: [meta.imdbRating && `★ ${meta.imdbRating}`, meta.releaseInfo]
    .filter(Boolean)
    .join(' · '),
  text: meta.description,
});

function Shelf({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { device, dp } = React.useContext(DeviceContext);
  const { inset, gap } = DEVICES[device];
  return (
    <div style={{ paddingBottom: dp(20) }}>
      <p
        className="truncate font-semibold text-white"
        style={{
          fontSize: dp(18),
          lineHeight: 1.3,
          padding: `0 ${dp(inset)} ${dp(10)}`,
        }}
      >
        {title}
      </p>
      <div
        className="flex overflow-x-auto [scrollbar-width:none]"
        style={{ gap: dp(gap), padding: `${dp(3)} ${dp(inset)}` }}
      >
        {children}
      </div>
    </div>
  );
}

function Poster({
  meta,
  fluid,
  order,
}: {
  meta?: PreviewMeta;
  fluid?: boolean;
  order?: number;
}) {
  const { device, dp, focus } = React.useContext(DeviceContext);
  const { poster, radius } = DEVICES[device];
  return (
    <div
      className="relative shrink-0 overflow-hidden bg-[#20242a] hover:ring-2 hover:ring-white"
      style={{
        width: fluid ? '100%' : dp(poster),
        aspectRatio: 0.675,
        borderRadius: dp(radius),
        order,
      }}
      onMouseEnter={() => meta && focus(focusOf(meta))}
    >
      {meta?.poster ? (
        <img
          src={meta.poster}
          alt={meta.name ?? ''}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <span
          className="absolute inset-0 flex items-center justify-center p-1 text-center text-white/60"
          style={{ fontSize: dp(11) }}
        >
          {meta?.name}
        </span>
      )}
    </div>
  );
}

const BLANKS = Array.from({ length: 9 }, () => undefined);

/** A catalog row, or one source of a folder. */
interface Source {
  catalog: CatalogModification;
  genre?: string;
}

const sourceName = ({ catalog, genre }: Source) =>
  [catalog.name ?? catalog.id, genre].filter(Boolean).join(' · ');

function CatalogShelf(source: Source) {
  const { data, isSuccess } = useCatalogMetas(source.catalog, source.genre);
  // Nuvio leaves an empty row out too.
  if (isSuccess && !data.length) return null;
  return (
    <Shelf title={sourceName(source)}>
      {(data ?? BLANKS).map((meta, i) => (
        <Poster key={meta?.id ?? i} meta={meta} />
      ))}
    </Shelf>
  );
}

function FolderTile({
  folder,
  collection,
  selected,
  onOpen,
}: {
  folder: NuvioFolder;
  collection: NuvioCollection;
  selected: boolean;
  onOpen: () => void;
}) {
  const { device, dp, focus } = React.useContext(DeviceContext);
  const [hovered, setHovered] = React.useState(false);
  const { poster, radius } = DEVICES[device];
  const tv = device === 'tv';
  const wide = folder.shape === 'landscape';
  // Nuvio's phone app plays the GIF in place of the cover; TV only on focus.
  const image =
    (!tv || hovered) && folder.focusGifUrl
      ? folder.focusGifUrl
      : folder.coverImageUrl;
  const title = !folder.hideTitle && (
    <span
      className={cn(
        'block truncate text-white',
        tv && 'absolute inset-x-0 bottom-0 text-center'
      )}
      style={
        tv
          ? { fontSize: dp(12), padding: dp(8) }
          : { fontSize: dp(14), paddingTop: dp(6) }
      }
    >
      {folder.title}
    </span>
  );
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open ${folder.title}`}
      className="shrink-0 text-left"
      style={{ width: dp(wide ? poster * (16 / 9) : poster) }}
      onMouseEnter={() => {
        setHovered(true);
        focus({
          title: folder.title,
          image:
            folder.heroBackdropUrl ??
            collection.backdropImageUrl ??
            folder.coverImageUrl,
          facts: collection.title,
        });
      }}
      onMouseLeave={() => setHovered(false)}
    >
      <span
        className={cn(
          'relative flex items-center justify-center overflow-hidden bg-[#20242a]',
          'hover:ring-2 hover:ring-white',
          selected && 'ring-2 ring-white'
        )}
        style={{
          aspectRatio: wide ? 16 / 9 : folder.shape === 'square' ? 1 : 0.675,
          borderRadius: dp(radius),
          boxShadow:
            tv && hovered && collection.focusGlow !== false
              ? `0 0 ${dp(24)} rgb(255 255 255 / 0.35)`
              : undefined,
        }}
      >
        {image ? (
          <img
            src={image}
            alt=""
            // As Nuvio does: TV stretches a cover to its tile, phones crop it.
            className={cn('h-full w-full', tv ? 'object-fill' : 'object-cover')}
          />
        ) : (
          <span
            className="font-semibold text-white/60"
            style={{ fontSize: dp(folder.coverEmoji ? 44 : 28) }}
          >
            {folder.coverEmoji || folder.title.slice(0, 2).toUpperCase()}
          </span>
        )}
        {tv && title}
      </span>
      {!tv && title}
    </button>
  );
}

function CatalogGrid({ catalog, genre }: Source) {
  const { data } = useCatalogMetas(catalog, genre);
  return (data ?? BLANKS).map((meta, i) => (
    // The All tab takes turns between its catalogs, so their firsts come first.
    <Poster key={meta?.id ?? i} meta={meta} fluid order={i} />
  ));
}

function OpenFolder({
  collection,
  folder,
  catalogs,
  onBack,
}: {
  collection: NuvioCollection;
  folder: NuvioFolder;
  catalogs: Map<string, CatalogModification>;
  onBack: () => void;
}) {
  const { device, dp } = React.useContext(DeviceContext);
  const { inset, gap } = DEVICES[device];
  const [tab, setTab] = React.useState(0);
  const sources = folder.sources.flatMap((s): Source[] => {
    const catalog = catalogs.get(catalogKey(s));
    return catalog ? [{ catalog, genre: s.genre }] : [];
  });
  const all = collection.showAllTab !== false && sources.length > 1;
  const tabs = [...(all ? ['All'] : []), ...sources.map(sourceName)];
  const active = Math.min(tab, Math.max(tabs.length - 1, 0));
  const shown =
    all && active === 0
      ? sources
      : sources.slice(active - +all, active - +all + 1);
  return (
    <div style={{ paddingTop: dp(device === 'tv' ? 28 : 44) }}>
      <button
        type="button"
        onClick={onBack}
        className="flex max-w-full items-center font-semibold text-white"
        style={{
          gap: dp(10),
          fontSize: dp(24),
          padding: `0 ${dp(inset)} ${dp(14)}`,
        }}
      >
        <LuArrowLeft className="shrink-0" aria-label="Back to home" />
        <span className="truncate">{folder.title}</span>
      </button>
      {!sources.length ? (
        <p
          className="text-white/60"
          style={{ fontSize: dp(14), padding: `0 ${dp(inset)}` }}
        >
          This folder has no catalogs yet.
        </p>
      ) : collection.viewMode !== 'TABBED_GRID' ? (
        sources.map((s) => <CatalogShelf key={catalogKey(s.catalog)} {...s} />)
      ) : (
        <>
          {tabs.length > 1 && (
            <div
              className="flex overflow-x-auto [scrollbar-width:none]"
              style={{ gap: dp(8), padding: `0 ${dp(inset)} ${dp(14)}` }}
            >
              {tabs.map((label, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={i === active}
                  onClick={() => setTab(i)}
                  className={cn(
                    'shrink-0 rounded-full',
                    i === active
                      ? 'bg-white text-black'
                      : 'bg-[#20242a] text-white/70'
                  )}
                  style={{ fontSize: dp(13), padding: `${dp(6)} ${dp(14)}` }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div
            className="grid"
            style={{
              gap: dp(gap),
              padding: `${dp(3)} ${dp(inset)} ${dp(24)}`,
              gridTemplateColumns: `repeat(${device === 'tv' ? 6 : 3}, minmax(0, 1fr))`,
            }}
          >
            {shown.map((s) => (
              <CatalogGrid key={catalogKey(s.catalog)} {...s} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Hero({ focus }: { focus: Focus | null }) {
  const { device, dp } = React.useContext(DeviceContext);
  const tv = device === 'tv';
  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{ height: dp(tv ? 270 : 330) }}
    >
      {focus?.image && (
        <img
          src={focus.image}
          alt=""
          className="absolute inset-y-0 right-0 h-full object-cover object-top"
          style={{ width: tv ? '68%' : '100%' }}
        />
      )}
      <div
        className="absolute inset-0"
        style={{
          background: tv
            ? 'linear-gradient(to right, #0c0d0f 32%, transparent 75%), linear-gradient(to top, #0c0d0f, transparent 35%)'
            : 'linear-gradient(to top, #0c0d0f 5%, transparent 70%)',
        }}
      />
      {focus && (
        <div
          className={cn(
            'absolute bottom-0 text-white',
            !tv && 'inset-x-0 flex flex-col items-center text-center'
          )}
          style={{
            padding: `0 ${dp(tv ? 52 : 20)} ${dp(16)}`,
            width: tv ? dp(480) : undefined,
          }}
        >
          {focus.logo ? (
            <img
              src={focus.logo}
              alt={focus.title}
              className="max-w-full object-contain object-left"
              style={{ height: dp(64) }}
            />
          ) : (
            <p
              className="line-clamp-2 font-bold"
              style={{ fontSize: dp(28), lineHeight: 1.15 }}
            >
              {focus.title}
            </p>
          )}
          {focus.facts && (
            <p
              className="text-white/70"
              style={{ fontSize: dp(13), paddingTop: dp(8) }}
            >
              {focus.facts}
            </p>
          )}
          {focus.text && (
            <p
              className="line-clamp-3 text-white/70"
              style={{ fontSize: dp(13), lineHeight: 1.4, paddingTop: dp(6) }}
            >
              {focus.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export interface OpenFolderId {
  collection: string;
  folder: string;
}

/** The home screen Nuvio draws from these collections and the catalog rows. */
export function NuvioPreview({
  collections,
  catalogs,
  selected,
  saved,
}: {
  collections: NuvioCollection[];
  catalogs: CatalogModification[];
  /** The folder open in the editor. */
  selected: string | null;
  saved: boolean;
}) {
  const [device, setDevice] = React.useState<Device>('tv');
  const [opened, setOpened] = React.useState<OpenFolderId | null>(null);
  const [focus, setFocus] = React.useState<Focus | null>(null);
  const { width, height } = DEVICES[device];
  const context = React.useMemo(
    () => ({
      device,
      dp: (n: number) => `${((n * 100) / width).toFixed(3)}cqw`,
      focus: setFocus,
    }),
    [device, width]
  );

  const byKey = React.useMemo(
    () => new Map(catalogs.map((c) => [catalogKey(c), c] as const)),
    [catalogs]
  );
  const homeRows = catalogs.filter(onHome);
  const drawn = homeRows.slice(0, MAX_CATALOG_ROWS);
  // Until something is pointed at, the first title there is fills the hero.
  const first = useCatalogMetas(drawn[0]).data?.[0];
  const hero = focus ?? (first ? focusOf(first) : null);

  const openCollection = collections.find((c) => c.id === opened?.collection);
  const openFolder = openCollection?.folders.find(
    (f) => f.id === opened?.folder
  );

  const shelves = (pinned: boolean) =>
    collections
      .filter((c) => !!c.pinToTop === pinned && c.folders.length)
      .map((collection) => (
        <Shelf key={collection.id} title={collection.title}>
          {collection.folders.map((folder) => (
            <FolderTile
              key={folder.id}
              folder={folder}
              collection={collection}
              selected={folder.id === selected}
              onOpen={() =>
                setOpened({ collection: collection.id, folder: folder.id })
              }
            />
          ))}
        </Shelf>
      ));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Preview</h2>
        <StaticTabs
          className="w-fit rounded-full border border-[--border] px-1"
          triggerClass="h-8 rounded-full px-3"
          items={[
            {
              name: 'TV',
              iconType: LuMonitor,
              isCurrent: device === 'tv',
              onClick: () => setDevice('tv'),
            },
            {
              name: 'Phone',
              iconType: LuSmartphone,
              isCurrent: device === 'mobile',
              onClick: () => setDevice('mobile'),
            },
          ]}
        />
      </div>
      <div
        className={cn(
          'mx-auto overflow-hidden border-4 border-gray-800 bg-[#0c0d0f] [container-type:inline-size]',
          device === 'tv' ? 'rounded-xl' : 'max-w-[20rem] rounded-[2rem]'
        )}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <DeviceContext.Provider value={context}>
          {openCollection && openFolder ? (
            <div className="h-full overflow-y-auto [scrollbar-width:none]">
              <OpenFolder
                key={openFolder.id}
                collection={openCollection}
                folder={openFolder}
                catalogs={byKey}
                onBack={() => setOpened(null)}
              />
            </div>
          ) : (
            <div
              className={cn(
                'h-full [scrollbar-width:none]',
                // On TV the hero stays put while the rows move under it.
                device === 'tv' ? 'flex flex-col' : 'overflow-y-auto'
              )}
            >
              <Hero focus={hero} />
              <div
                className={cn(
                  '[scrollbar-width:none]',
                  device === 'tv' && 'min-h-0 flex-1 overflow-y-auto'
                )}
                style={{ paddingTop: context.dp(8) }}
              >
                {shelves(true)}
                {drawn.map((c) => (
                  <CatalogShelf key={catalogKey(c)} catalog={c} />
                ))}
                {homeRows.length > drawn.length && (
                  <p
                    className="text-white/50"
                    style={{
                      fontSize: context.dp(13),
                      padding: `0 ${context.dp(DEVICES[device].inset)} ${context.dp(20)}`,
                    }}
                  >
                    {homeRows.length - drawn.length} more catalog rows
                  </p>
                )}
                {shelves(false)}
              </div>
            </div>
          )}
        </DeviceContext.Provider>
      </div>
      <p className="text-xs text-[--muted]">
        {saved
          ? 'Point at a tile to focus it, click a folder to open it, and scroll for more rows. Posters come from your saved configuration.'
          : 'Posters show once you have saved this configuration.'}{' '}
        Drawn with Nuvio’s default layout and card size; your own Nuvio settings
        can change both.
      </p>
    </div>
  );
}
