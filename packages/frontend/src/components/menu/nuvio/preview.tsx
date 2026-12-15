import React from 'react';
import type {
  CatalogModification,
  NuvioCollection,
  NuvioFolder,
} from '@aiostreams/core';
import { StaticTabs } from '@aiostreams/ui/tabs';
import { cn } from '@aiostreams/ui/core/styling';
import { LuArrowLeft, LuMonitor, LuSmartphone, LuX } from 'react-icons/lu';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { onHome } from '../addons/_components/sortable-catalog-item';
import { nuvioFolderArt } from '../../../../../core/src/utils/nuvio-services';
import {
  catalogSource,
  ratioOf,
  sourcesOf,
  useMetas,
  type PreviewMeta,
  type Source,
} from './catalog-metas';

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
  video?: string;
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

const focusOfFolder = (
  folder: NuvioFolder,
  collection: NuvioCollection
): Focus => {
  const art = nuvioFolderArt(folder);
  return {
    // Hiding the title hides it here too.
    title: folder.hideTitle ? '' : folder.title,
    facts: folder.hideTitle ? undefined : collection.title,
    logo: art.titleLogoUrl,
    image:
      art.heroBackdropUrl ?? art.coverImageUrl ?? collection.backdropImageUrl,
    video: folder.heroVideoUrl,
  };
};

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
      className="group shrink-0"
      style={{ width: fluid ? '100%' : dp(poster), order }}
      onMouseEnter={() => meta && focus(focusOf(meta))}
    >
      <div
        className="overflow-hidden bg-[#20242a] group-hover:ring-2 group-hover:ring-white"
        style={{ aspectRatio: 0.675, borderRadius: dp(radius) }}
      >
        {meta?.poster && (
          <img
            src={meta.poster}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        )}
      </div>
      <p
        className="truncate text-white"
        style={{ fontSize: dp(13), lineHeight: 1.4, paddingTop: dp(6) }}
      >
        {meta?.name ?? '\u00a0'}
      </p>
      <p
        className="truncate text-white/60"
        style={{ fontSize: dp(11), lineHeight: 1.4 }}
      >
        {meta?.releaseInfo ?? '\u00a0'}
      </p>
    </div>
  );
}

const BLANKS = Array.from({ length: 9 }, () => undefined);

function SourceShelf({ source }: { source: Source }) {
  const { data, isSuccess } = useMetas(source);
  // Nuvio leaves an empty row out too.
  if (isSuccess && !data.length) return null;
  return (
    <Shelf title={source.title}>
      {(data ?? BLANKS).map((meta, i) => (
        <Poster key={meta?.id ?? i} meta={meta} />
      ))}
    </Shelf>
  );
}

function FolderTile({
  folder,
  collection,
  onOpen,
}: {
  folder: NuvioFolder;
  collection: NuvioCollection;
  onOpen: () => void;
}) {
  const { device, dp, focus } = React.useContext(DeviceContext);
  const [hovered, setHovered] = React.useState(false);
  const art = nuvioFolderArt(folder);
  const { poster, radius } = DEVICES[device];
  const tv = device === 'tv';
  const wide = folder.shape === 'landscape';
  // Nuvio's phone app plays the GIF in place of the cover; TV only on focus.
  const image = ((!tv || hovered) && art.focusGifUrl) || art.coverImageUrl;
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
        focus(focusOfFolder(folder, collection));
      }}
      onMouseLeave={() => setHovered(false)}
    >
      <span
        className={cn(
          'relative flex items-center justify-center overflow-hidden bg-[#20242a]',
          'hover:ring-2 hover:ring-white'
        )}
        style={{
          aspectRatio: ratioOf(folder.shape),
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

function SourceGrid({ source }: { source: Source }) {
  const { data } = useMetas(source);
  return (data ?? BLANKS).map((meta, i) => (
    // The All tab takes turns between its catalogs, so their firsts come first.
    <Poster key={meta?.id ?? i} meta={meta} fluid order={i} />
  ));
}

function OpenFolder({
  collection,
  folder,
  sources,
  onBack,
}: {
  collection: NuvioCollection;
  folder: NuvioFolder;
  sources: Source[];
  onBack: () => void;
}) {
  const { device, dp } = React.useContext(DeviceContext);
  const { inset, gap } = DEVICES[device];
  const [tab, setTab] = React.useState(0);
  const all = collection.showAllTab !== false && sources.length > 1;
  const tabs = [...(all ? ['All'] : []), ...sources.map((s) => s.title)];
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
        sources.map((s) => <SourceShelf key={s.path} source={s} />)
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
              <SourceGrid key={s.path} source={s} />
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
      {focus?.video && tv ? (
        <video
          key={focus.video}
          src={focus.video}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-y-0 right-0 h-full object-cover"
          style={{ width: '68%' }}
        />
      ) : (
        focus?.image && (
          <img
            src={focus.image}
            alt=""
            className="absolute inset-y-0 right-0 h-full object-cover object-top"
            style={{ width: tv ? '68%' : '100%' }}
          />
        )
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

/**
 * The home screen Nuvio draws from these collections and the catalog rows,
 * over the whole window.
 */
export function NuvioPreview({
  collections,
  catalogs,
  focused,
  onClose,
}: {
  collections: NuvioCollection[];
  catalogs: CatalogModification[];
  /** The folder to start on. */
  focused?: { collection: NuvioCollection; folder: NuvioFolder };
  onClose: () => void;
}) {
  const { userData, uuid, changedFields } = useUserData();
  const { status } = useStatus();
  const dialog = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => {
    dialog.current?.showModal();
    // Otherwise the page behind it scrolls, and its scrollbar covers the edge.
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, []);

  const [device, setDevice] = React.useState<Device>('tv');
  const [opened, setOpened] = React.useState<{
    collection: NuvioCollection;
    folder: NuvioFolder;
  } | null>(null);
  const [focus, setFocus] = React.useState<Focus | null>(
    focused ? focusOfFolder(focused.folder, focused.collection) : null
  );
  const { width, height, inset } = DEVICES[device];
  const tv = device === 'tv';
  const context = React.useMemo(
    () => ({
      device,
      dp: (n: number) => `${((n * 100) / width).toFixed(3)}cqw`,
      focus: setFocus,
    }),
    [device, width]
  );

  const homeRows = catalogs.filter(onHome);
  const drawn = homeRows
    .slice(0, MAX_CATALOG_ROWS)
    .map((catalog) => catalogSource(catalog));
  // Until something is pointed at, the first title there is fills the hero.
  const first = useMetas(drawn[0]).data?.[0];
  const hero = focus ?? (first ? focusOf(first) : null);

  const tmdb = status?.settings?.metadata?.tmdb;
  const noTmdb =
    !userData.tmdbApiKey &&
    !userData.tmdbAccessToken &&
    !tmdb?.apiKey &&
    !tmdb?.accessToken;
  const note = !uuid
    ? 'Posters show once you have saved this configuration.'
    : noTmdb &&
        collections.some((c) =>
          c.folders.some((f) => f.sources.some((s) => 'service' in s))
        )
      ? 'Streaming services show posters here once you add a TMDB key on the Services page. Nuvio doesn’t need one.'
      : changedFields.some((f) => f === 'presets' || f.startsWith('tmdb'))
        ? 'Save to see posters from what you changed.'
        : 'Drawn with Nuvio’s default layout and card size.';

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
              onOpen={() => setOpened({ collection, folder })}
            />
          ))}
        </Shelf>
      ));

  return (
    <dialog
      ref={dialog}
      aria-label="Nuvio preview"
      onClose={onClose}
      // Escape steps out of an open folder first, like Back on a remote.
      onCancel={(e) => {
        if (!opened) return;
        e.preventDefault();
        setOpened(null);
      }}
      className="!m-0 h-dvh max-h-none w-screen max-w-none flex-col bg-[#0c0d0f] p-0 text-white open:flex"
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4">
        <p className="line-clamp-2 min-w-0 text-xs text-white/60 sm:text-sm">
          {note}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <StaticTabs
            className="w-fit rounded-full border border-white/10 px-1"
            triggerClass="h-8 rounded-full px-3"
            items={[
              {
                name: 'TV',
                iconType: LuMonitor,
                isCurrent: tv,
                onClick: () => setDevice('tv'),
              },
              {
                name: 'Phone',
                iconType: LuSmartphone,
                isCurrent: !tv,
                onClick: () => setDevice('mobile'),
              },
            ]}
          />
          <button
            type="button"
            aria-label="Close preview"
            onClick={() => dialog.current?.close()}
            className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <LuX className="h-5 w-5" />
          </button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div
          className={cn(
            'overflow-hidden [container-type:inline-size]',
            !tv && 'rounded-[2rem] border border-white/15'
          )}
          style={{
            aspectRatio: `${width} / ${height}`,
            // As large as the window allows, in the device's own proportions.
            width: `min(100vw, calc((100dvh - ${tv ? 3.5 : 5.5}rem) * ${width / height}))`,
          }}
        >
          <DeviceContext.Provider value={context}>
            {opened ? (
              <div className="h-full overflow-y-auto [scrollbar-width:none]">
                <OpenFolder
                  collection={opened.collection}
                  folder={opened.folder}
                  sources={sourcesOf(
                    opened.folder,
                    opened.collection.region,
                    catalogs
                  )}
                  onBack={() => setOpened(null)}
                />
              </div>
            ) : (
              <div
                className={cn(
                  'h-full [scrollbar-width:none]',
                  // On TV the hero stays put while the rows move under it.
                  tv ? 'flex flex-col' : 'overflow-y-auto'
                )}
              >
                <Hero focus={hero} />
                <div
                  className={cn(
                    '[scrollbar-width:none]',
                    tv && 'min-h-0 flex-1 overflow-y-auto'
                  )}
                  style={{ paddingTop: context.dp(8) }}
                >
                  {shelves(true)}
                  {drawn.map((source) => (
                    <SourceShelf key={source.path} source={source} />
                  ))}
                  {homeRows.length > drawn.length && (
                    <p
                      className="text-white/50"
                      style={{
                        fontSize: context.dp(13),
                        padding: `0 ${context.dp(inset)} ${context.dp(20)}`,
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
      </div>
    </dialog>
  );
}
