import React from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  CatalogModification,
  NuvioCollection,
  NuvioFolder,
  UserData,
} from '@aiostreams/core';
import { useInView } from 'motion/react';
import { StaticTabs } from '@aiostreams/ui/tabs';
import { cn } from '@aiostreams/ui/core/styling';
import {
  LuArrowLeft,
  LuChevronLeft,
  LuChevronRight,
  LuMonitor,
  LuSmartphone,
  LuX,
} from 'react-icons/lu';
import {
  MdCalendarMonth,
  MdHome,
  MdSearch,
  MdSettings,
  MdVideoLibrary,
} from 'react-icons/md';
import { useUserData } from '@/context/userData';
import { fetchNuvioProfiles } from '@/lib/api';
import { linkedAccountsQuery } from '@/lib/queries';
import { onHome } from '../addons/_components/sortable-catalog-item';
import { catalogKey } from '../addons/_components/catalog-order';
import {
  homeEntries,
  isCollection,
  nuvioCatalogs,
} from '../../../../../core/src/utils/nuvio';
import {
  nuvioFolderArt,
  nuvioService,
} from '../../../../../core/src/utils/nuvio-services';
import { hasPosterService } from '../../../../../core/src/utils/posters';
import {
  catalogSource,
  ratioOf,
  sourcesOf,
  useHasTmdb,
  useMetas,
  type PreviewMeta,
  type Source,
} from './catalog-metas';
import { Avatar } from './push';

type Device = 'tv' | 'mobile';

/**
 * Sizes in dp, from the source of Nuvio's own apps with their default settings.
 * `width` is how many of them fit across. A TV has 960, but up close that looks
 * huge, so the preview fits more. `sidebar` is how far it moves the TV's home
 * screen over.
 */
const DEVICES = {
  tv: {
    width: 1600,
    poster: 114.3,
    wide: 209.4,
    square: 171.5,
    gap: 12,
    inset: 52,
    radius: 12,
    sidebar: 54,
    title: 16,
    rowGap: 24,
  },
  mobile: {
    width: 390,
    poster: 126,
    wide: 206,
    square: 126,
    gap: 10,
    inset: 16,
    radius: 12,
    sidebar: 0,
    title: 20,
    rowGap: 20,
  },
} as const;

/** How much of the TV's height the rows take, and the hero they overlap. */
const ROWS_HEIGHT = 0.52;
const HERO_HEIGHT = 0.55;

/** Settings that change which titles or posters the saved configuration gives. */
const SHOWS =
  /^(presets|tmdb|catalogMod|mergedCat|excludeCinema|homeLang|covers)|poster|rpdb|aioratings/i;

type HomeConfig = Parameters<typeof nuvioCatalogs>[0] &
  Parameters<typeof homeEntries>[0] &
  Pick<UserData, 'homeLanguage'>;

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
  /** Of the covers. */
  language?: string;
}>({ device: 'tv', dp: String, focus: () => {} });

const typeName = (type: string) =>
  type.slice(0, 1).toUpperCase() + type.slice(1);

const focusOf = (meta: PreviewMeta): Focus => ({
  title: meta.name ?? '',
  image: meta.background ?? meta.poster,
  logo: meta.logo,
  facts: [
    [meta.type && typeName(meta.type), meta.genres?.[0]]
      .filter(Boolean)
      .join(' • '),
    meta.runtime,
    meta.releaseInfo,
    meta.imdbRating && `★ ${meta.imdbRating}`,
  ]
    .filter(Boolean)
    .join('  ·  '),
  text: meta.description,
});

const focusOfFolder = (
  folder: NuvioFolder,
  collection: NuvioCollection,
  language: string | undefined
): Focus => {
  const art = nuvioFolderArt(folder, language);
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

/** The tile an arrow key leads to, by where the tiles are on the screen. */
function nextTile(screen: HTMLElement, from: Element, key: string) {
  const a = from.getBoundingClientRect();
  const sideways = key === 'ArrowLeft' || key === 'ArrowRight';
  const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
  let best: HTMLElement | undefined;
  let least = Infinity;
  for (const el of screen.querySelectorAll<HTMLElement>('[data-tile]')) {
    const b = el.getBoundingClientRect();
    const dx = b.left - a.left;
    const dy = b.top - a.top;
    const sameRow = b.top < a.bottom - 1 && b.bottom > a.top + 1;
    if (sideways ? !sameRow || dx * sign <= 0 : sameRow || dy * sign <= 0)
      continue;
    // Up and down: the nearest row first, then the nearest tile in it.
    const distance = sideways ? dx * sign : dy * sign * 1000 + Math.abs(dx);
    if (distance < least) [best, least] = [el, distance];
  }
  return best;
}

/** Focuses a tile and, as Nuvio does, moves it to the start of its row. */
function goTo(tile: HTMLElement, behavior: ScrollBehavior = 'smooth') {
  tile.focus({ preventScroll: true });
  const row = tile.closest<HTMLElement>('[data-row]');
  row?.scrollTo({
    left:
      row.scrollLeft +
      tile.getBoundingClientRect().left -
      row.getBoundingClientRect().left -
      parseFloat(getComputedStyle(row).paddingLeft),
    behavior,
  });
  const shelf = tile.closest<HTMLElement>('[data-shelf]');
  (shelf ?? tile).scrollIntoView({
    block: (shelf?.dataset.shelf ?? 'center') as ScrollLogicalPosition,
    behavior,
  });
}

/** Pointing at a tile focuses it, but not when it only scrolls past. */
const focusOnMove = (e: React.MouseEvent<HTMLElement>) => {
  if (e.movementX || e.movementY)
    e.currentTarget.focus({ preventScroll: true });
};

/** A row that scrolls sideways, with arrow buttons for the mouse. */
function Row({
  style,
  children,
}: {
  style: React.CSSProperties;
  children: React.ReactNode;
}) {
  const row = React.useRef<HTMLDivElement>(null);
  const [more, setMore] = React.useState({ left: false, right: false });
  const measure = () => {
    const { scrollLeft, scrollWidth, clientWidth } = row.current!;
    setMore({
      left: scrollLeft > 1,
      right: scrollLeft + clientWidth < scrollWidth - 1,
    });
  };
  return (
    <div className="group/row relative" onMouseEnter={measure}>
      <div
        ref={row}
        data-row
        onScroll={measure}
        className="flex overflow-x-auto [scrollbar-width:none]"
        style={style}
      >
        {children}
      </div>
      {(['left', 'right'] as const).map(
        (side) =>
          more[side] && (
            <button
              key={side}
              type="button"
              tabIndex={-1}
              aria-label={`Scroll ${side}`}
              // The tile keeps the focus.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                row.current?.scrollBy({
                  left:
                    row.current.clientWidth * (side === 'left' ? -0.8 : 0.8),
                  behavior: 'smooth',
                })
              }
              className={cn(
                'absolute inset-y-0 flex items-center px-2 text-white opacity-0 group-hover/row:opacity-100',
                side === 'left'
                  ? 'left-0 bg-gradient-to-r from-[#0d0d0d] to-transparent'
                  : 'right-0 bg-gradient-to-l from-[#0d0d0d] to-transparent'
              )}
            >
              {side === 'left' ? (
                <LuChevronLeft className="h-9 w-9 rounded-full bg-white p-1.5 text-black" />
              ) : (
                <LuChevronRight className="h-9 w-9 rounded-full bg-white p-1.5 text-black" />
              )}
            </button>
          )
      )}
    </div>
  );
}

function Shelf({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { device, dp } = React.useContext(DeviceContext);
  const { inset, gap, title: titleSize, rowGap } = DEVICES[device];
  return (
    <div
      // Phones scroll the hero along, so there a row moves only if it has to.
      data-shelf={device === 'tv' ? 'start' : 'nearest'}
      style={{ paddingBottom: dp(rowGap) }}
    >
      <p
        className="truncate font-semibold text-white"
        style={{
          fontSize: dp(titleSize),
          lineHeight: 1.5,
          padding: `0 ${dp(inset)} ${dp(11)}`,
        }}
      >
        {title}
      </p>
      <Row style={{ gap: dp(gap), padding: `${dp(3)} ${dp(inset)}` }}>
        {children}
      </Row>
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
  const { poster, wide, radius } = DEVICES[device];
  const landscape = meta?.posterShape === 'landscape';
  // Nuvio's TV home screen shows posters without their titles.
  const labels = fluid || device === 'mobile';
  const tile = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (meta && tile.current === document.activeElement) focus(focusOf(meta));
  }, [meta, focus]);
  return (
    <div
      ref={tile}
      data-tile
      tabIndex={-1}
      className="group shrink-0 outline-none"
      style={{
        width: fluid ? '100%' : dp(landscape ? wide : poster),
        order,
      }}
      onMouseMove={focusOnMove}
      onFocus={() => meta && focus(focusOf(meta))}
    >
      <div
        className="overflow-hidden bg-[#222222] group-focus:ring-2 group-focus:ring-white"
        style={{
          aspectRatio: landscape ? 16 / 9 : 0.675,
          borderRadius: dp(radius),
        }}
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
      {labels && (
        <>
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
        </>
      )}
    </div>
  );
}

const BLANKS = Array.from({ length: 14 }, () => undefined);

function SourceShelf({ source }: { source: Source }) {
  // A row asks for its titles once it comes into sight.
  const row = React.useRef<HTMLDivElement>(null);
  const seen = useInView(row, { once: true });
  const { data, isSuccess } = useMetas(seen ? source : undefined);
  // Nuvio leaves an empty row out too.
  if (isSuccess && !data.length) return null;
  return (
    <div ref={row}>
      <Shelf title={source.title}>
        {(data ?? BLANKS).map((meta, i) => (
          // By place, so a tile keeps the focus when its title arrives.
          <Poster key={i} meta={meta} />
        ))}
      </Shelf>
    </div>
  );
}

/** Where the example titles of Continue watching were left. */
const WATCHED = [
  { done: 0.62, left: '43m left' },
  { done: 0.3, left: '1h 24m left' },
  { done: 0, left: 'Next Up' },
  { done: 0.85, left: '12m left' },
  { done: 0.48, left: '31m left' },
  { done: 0.15, left: '1h 38m left' },
  { done: 0, left: 'Next Up' },
  { done: 0.74, left: '25m left' },
];

/** Nuvio's first row once someone has watched something. */
function ContinueWatching({ metas }: { metas: PreviewMeta[] }) {
  const { device, dp, focus } = React.useContext(DeviceContext);
  const { wide, radius } = DEVICES[device];
  return (
    <Shelf title="Continue Watching">
      {WATCHED.map(({ done, left }, i) => {
        const meta = metas[i];
        const series = meta?.type === 'series';
        // Only a series has a next one.
        const progress = done || (series ? 0 : 0.5);
        return (
          <div
            key={i}
            data-tile
            tabIndex={-1}
            className="relative shrink-0 overflow-hidden bg-[#222222] text-white outline-none focus:ring-2 focus:ring-white"
            style={{
              width: dp(wide * (device === 'tv' ? 1 : 1.2)),
              aspectRatio: 1.77,
              borderRadius: dp(radius),
            }}
            onMouseMove={focusOnMove}
            onFocus={() => meta && focus(focusOf(meta))}
          >
            {meta && (
              <>
                <img
                  src={meta.background}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 top-[45%] bg-gradient-to-t from-[#0d0d0d]/95 via-[#0d0d0d]/70 to-transparent" />
                <span
                  className="absolute rounded bg-[#0d0d0d]/80 font-medium"
                  style={{
                    top: dp(8),
                    right: dp(8),
                    fontSize: dp(10),
                    padding: `${dp(3)} ${dp(8)}`,
                  }}
                >
                  {progress && !done ? '52m left' : left}
                </span>
                <div
                  className="absolute inset-x-0 bottom-0"
                  style={{ padding: dp(12), lineHeight: 1.35 }}
                >
                  {series && (
                    <p className="font-medium" style={{ fontSize: dp(12) }}>
                      S1 E{i + 2}
                    </p>
                  )}
                  <p
                    className="truncate font-medium"
                    style={{ fontSize: dp(14) }}
                  >
                    {meta.name}
                  </p>
                </div>
                {!!progress && (
                  <div
                    className="absolute overflow-hidden rounded-full bg-black/30"
                    style={{
                      left: dp(10),
                      right: dp(10),
                      bottom: dp(4),
                      height: dp(3),
                    }}
                  >
                    <div
                      className="h-full rounded-full bg-[#f5f5f5]"
                      style={{ width: `${progress * 100}%` }}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
    </Shelf>
  );
}

type Profile = React.ComponentProps<typeof Avatar>['profile'];

/** The linked Nuvio account's profile, the one pushed to last if there is one. */
function useProfile(): Profile {
  const { uuid, password } = useUserData();
  const credentials = uuid && password ? { uuid, password } : null;
  const account = useQuery(linkedAccountsQuery(credentials)).data?.find(
    (a) => a.platform === 'nuvio'
  );
  const { data } = useQuery({
    queryKey: ['nuvio-profiles', account?.id],
    queryFn: () => fetchNuvioProfiles(credentials!, account!.id),
    enabled: !!(credentials && account),
    retry: false,
    staleTime: Infinity,
  });
  const last = account?.config.nuvio?.profiles;
  return (
    data?.find((profile) => last?.includes(profile.id)) ??
    data?.[0] ?? { name: 'You', color: '#1e88e5' }
  );
}

const NAV = [
  { name: 'Home', icon: MdHome },
  { name: 'Search', icon: MdSearch },
  { name: 'Library', icon: MdVideoLibrary },
  { name: 'Calendar', icon: MdCalendarMonth },
  { name: 'Settings', icon: MdSettings },
];

/** The TV's menu: icons, and the profile and names when pointed at. */
function Sidebar({ profile }: { profile: Profile }) {
  const { dp } = React.useContext(DeviceContext);
  const label =
    'invisible whitespace-nowrap font-medium group-hover/nav:visible';
  return (
    <div
      aria-hidden
      className="group/nav absolute inset-y-0 left-0 z-10 w-[--closed] overflow-hidden bg-[#0d0d0d] text-[#b3b3b3] hover:w-[--open]"
      style={
        {
          '--closed': dp(72),
          '--open': dp(196),
          fontSize: dp(14),
        } as React.CSSProperties
      }
    >
      <div
        className={cn('absolute flex items-center', label)}
        style={{ top: dp(42), left: dp(30), gap: dp(12) }}
      >
        <Avatar
          profile={profile}
          style={{ width: dp(34), height: dp(34), fontSize: dp(14) }}
        />
        {profile.name}
      </div>
      <div
        className="absolute inset-x-0 top-1/2 flex flex-col"
        style={{
          gap: dp(10),
          padding: `0 ${dp(24)}`,
          transform: `translateY(calc(-50% + ${dp(28)}))`,
        }}
      >
        {NAV.map(({ name, icon: Icon }, i) => (
          <div
            key={name}
            className={cn(
              'flex items-center rounded-full',
              i === 0
                ? 'text-[#f5f5f5] group-hover/nav:bg-[#f5f5f5] group-hover/nav:text-[#111111]'
                : 'text-[#808080] group-hover/nav:text-[#b3b3b3]'
            )}
            style={{ height: dp(48), gap: dp(19), paddingLeft: dp(13) }}
          >
            <Icon
              className="shrink-0"
              style={{ width: dp(22), height: dp(22) }}
            />
            <span className={label}>{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The phone's floating bar; its last tab is the profile. */
function BottomBar({ profile }: { profile: Profile }) {
  const { dp } = React.useContext(DeviceContext);
  return (
    <div
      aria-hidden
      className="absolute flex justify-evenly rounded-full bg-[#1c1c1e]/80 text-[#b3b3b3] backdrop-blur-xl"
      style={{
        left: dp(28),
        right: dp(28),
        bottom: dp(20),
        padding: `${dp(4)} ${dp(6)}`,
        fontSize: dp(10),
      }}
    >
      {[...NAV.slice(0, 3), { name: 'Profile', icon: null }].map(
        ({ name, icon: Icon }, i) => (
          <div
            key={name}
            className={cn(
              'flex flex-1 flex-col items-center rounded-full',
              i === 0 && 'bg-white/10 font-semibold text-white'
            )}
            style={{ gap: dp(2), padding: `${dp(6)} 0` }}
          >
            {Icon ? (
              <Icon style={{ width: dp(28), height: dp(28) }} />
            ) : (
              <Avatar
                profile={profile}
                style={{ width: dp(28), height: dp(28), fontSize: dp(13) }}
              />
            )}
            {name}
          </div>
        )
      )}
    </div>
  );
}

const tileId = (collection: NuvioCollection, folder: NuvioFolder) =>
  `${collection.id}/${folder.id}`;

function FolderTile({
  folder,
  collection,
  onOpen,
}: {
  folder: NuvioFolder;
  collection: NuvioCollection;
  onOpen: () => void;
}) {
  const { device, dp, focus, language } = React.useContext(DeviceContext);
  const [focused, setFocused] = React.useState(false);
  const art = nuvioFolderArt(folder, language);
  const sizes = DEVICES[device];
  const tv = device === 'tv';
  // Nuvio's phone app plays the GIF in place of the cover; TV only on focus.
  const image = ((!tv || focused) && art.focusGifUrl) || art.coverImageUrl;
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
      data-tile={tileId(collection, folder)}
      aria-label={`Open ${folder.title}`}
      className="group shrink-0 text-left outline-none"
      style={{
        width: dp(
          sizes[
            folder.shape === 'landscape' ? 'wide' : (folder.shape ?? 'poster')
          ]
        ),
      }}
      onMouseMove={focusOnMove}
      onFocus={() => {
        setFocused(true);
        focus(focusOfFolder(folder, collection, language));
      }}
      onBlur={() => setFocused(false)}
    >
      <span
        className={cn(
          'relative flex items-center justify-center overflow-hidden bg-[#222222]',
          'group-focus:ring-2 group-focus:ring-white'
        )}
        style={{
          aspectRatio: ratioOf(folder.shape),
          borderRadius: dp(sizes.radius),
          boxShadow:
            tv && focused && collection.focusGlow !== false
              ? `0 0 0 2px white, 0 0 ${dp(24)} rgb(255 255 255 / 0.35)`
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
    <Poster key={i} meta={meta} fluid order={i} />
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
        data-tile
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
            <Row style={{ gap: dp(8), padding: `0 ${dp(inset)} ${dp(14)}` }}>
              {tabs.map((label, i) => (
                <button
                  key={i}
                  type="button"
                  data-tile
                  aria-pressed={i === active}
                  onClick={() => setTab(i)}
                  className={cn(
                    'shrink-0 rounded-full',
                    i === active
                      ? 'bg-white text-black'
                      : 'bg-[#222222] text-white/70'
                  )}
                  style={{ fontSize: dp(13), padding: `${dp(6)} ${dp(14)}` }}
                >
                  {label}
                </button>
              ))}
            </Row>
          )}
          <div
            className="grid"
            style={{
              gap: dp(gap),
              padding: `${dp(3)} ${dp(inset)} ${dp(24)}`,
              gridTemplateColumns:
                device === 'tv'
                  ? `repeat(auto-fill, minmax(${dp(DEVICES.tv.poster)}, 1fr))`
                  : 'repeat(3, minmax(0, 1fr))',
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
  const media = cn(
    'h-full w-full object-cover',
    tv ? 'object-right-top' : 'object-center'
  );
  return (
    <div
      className={cn(
        'overflow-hidden',
        tv ? 'absolute inset-x-0 top-0' : 'relative'
      )}
      style={{ height: tv ? `${HERO_HEIGHT * 100}%` : dp(554) }}
    >
      <div
        className="absolute inset-y-0"
        // Nuvio lets the TV's picture run off the right edge.
        style={tv ? { right: dp(-56), width: '72%' } : { inset: 0 }}
      >
        {focus?.video && tv ? (
          <video
            key={focus.video}
            src={focus.video}
            autoPlay
            muted
            loop
            playsInline
            className={media}
          />
        ) : (
          focus?.image && <img src={focus.image} alt="" className={media} />
        )}
        <div
          // A pixel over, or the picture's own edge shows beside it.
          className="absolute -inset-px"
          style={{
            background: tv
              ? 'linear-gradient(to right, #0d0d0d, rgb(13 13 13 / 0.86) 10%, rgb(13 13 13 / 0.56) 21%, rgb(13 13 13 / 0.16) 34%, transparent 45%), linear-gradient(to top, #0d0d0d, rgb(13 13 13 / 0.65) 4.5%, rgb(13 13 13 / 0.25) 11%, transparent 18%)'
              : 'linear-gradient(to top, #0d0d0d, transparent 40%), linear-gradient(to top, rgb(13 13 13 / 0.78), rgb(13 13 13 / 0.02))',
          }}
        />
      </div>
      {focus && (
        <div
          className={cn(
            'absolute text-white',
            !tv && 'inset-x-0 flex flex-col items-center text-center'
          )}
          style={
            tv
              ? {
                  left: dp(DEVICES.tv.inset),
                  width: dp(460),
                  bottom: `calc(${(1 - (1 - ROWS_HEIGHT) / HERO_HEIGHT) * 100}% + ${dp(16)})`,
                }
              : { padding: `0 ${dp(24)}`, bottom: dp(16) }
          }
        >
          {focus.logo ? (
            <img
              src={focus.logo}
              alt={focus.title}
              className={cn(
                'max-w-full object-contain',
                tv ? 'object-left' : 'object-center'
              )}
              style={
                tv
                  ? { height: dp(100), maxWidth: dp(220) }
                  : { width: '62%', aspectRatio: 2.6 }
              }
            />
          ) : (
            <p
              className={cn(
                'line-clamp-2',
                tv ? 'font-semibold' : 'font-black'
              )}
              style={{ fontSize: dp(tv ? 26 : 36), lineHeight: 1.25 }}
            >
              {focus.title}
            </p>
          )}
          {focus.facts && (
            <p
              className="truncate font-medium text-[#b3b3b3]"
              style={{
                fontSize: dp(tv ? 12 : 14),
                paddingTop: dp(tv ? 8 : 12),
              }}
            >
              {focus.facts}
            </p>
          )}
          {tv && focus.text && (
            <p
              className="line-clamp-4 text-[#b3b3b3]"
              style={{
                fontSize: dp(12.6),
                lineHeight: 1.43,
                marginTop: dp(8),
              }}
            >
              {focus.text}
            </p>
          )}
          {!tv && (
            <span
              className="rounded-full bg-[#f5f5f5] font-bold text-[#0d0d0d]"
              style={{
                marginTop: dp(14),
                padding: `${dp(11)} ${dp(28)}`,
                fontSize: dp(16),
              }}
            >
              View Details
            </span>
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
  config,
  focused,
  onClose,
}: {
  /** Instead of the one being edited. */
  config?: HomeConfig;
  /** The folder to start on. */
  focused?: { collection: NuvioCollection; folder: NuvioFolder };
  onClose: () => void;
}) {
  const { userData, uuid, changedFields } = useUserData();
  const home = config ?? userData;
  const collections = home.nuvioCollections ?? [];
  const catalogs = nuvioCatalogs(home);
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
    focused
      ? focusOfFolder(focused.folder, focused.collection, home.homeLanguage)
      : null
  );
  const screen = React.useRef<HTMLDivElement>(null);
  // Where the home screen starts, or continues after leaving a folder.
  const last = React.useRef(
    focused && tileId(focused.collection, focused.folder)
  );
  React.useEffect(() => {
    if (opened) last.current = tileId(opened.collection, opened.folder);
    const tile = [
      ...(screen.current?.querySelectorAll<HTMLElement>('[data-tile]') ?? []),
    ].find(
      (el) =>
        opened ||
        // A TV always has something focused, a phone never.
        (device === 'tv' && !last.current) ||
        el.dataset.tile === last.current
    );
    if (tile) goTo(tile, 'instant');
  }, [opened, device]);
  const { width, inset } = DEVICES[device];
  const tv = device === 'tv';
  const context = React.useMemo(
    () => ({
      device,
      // In a small window the TV keeps its text readable, and fits less.
      dp: (n: number) =>
        `max(${((n * 100) / width).toFixed(3)}cqw, ${device === 'tv' ? n * 0.75 : 0}px)`,
      focus: setFocus,
      language: home.homeLanguage,
    }),
    [device, width, home.homeLanguage]
  );

  const rowOf = (catalog: CatalogModification) => ({
    ...catalogSource(catalog),
    title: `${catalog.name ?? catalog.id} - ${typeName(catalog.overrideType ?? catalog.type)}`,
  });
  const homeRows = new Set(catalogs.filter(onHome));
  const drawn = [...homeRows].slice(0, 2).map(rowOf);
  const profile = useProfile();
  // Paladin can't see what someone watched, so titles of their own stand in.
  const top = [useMetas(drawn[0]).data, useMetas(drawn[1]).data];
  const watching = [1, 2, 3, 4, 5, 6, 7]
    .flatMap((i) => top.flatMap((metas) => metas?.[i] ?? []))
    .filter(
      (m, i, all) => m.background && all.findIndex((o) => o.id === m.id) === i
    );
  // Until something is pointed at, the first title there is fills the hero. A
  // phone's hero does not follow the rows.
  const first = tv ? (watching[0] ?? top[0]?.[0]) : top[0]?.[0];
  const hero = (tv && focus) || (first ? focusOf(first) : null);

  const hasTmdb = useHasTmdb();
  const note = !uuid
    ? 'Posters show once you have saved this configuration.'
    : changedFields.some((f) => SHOWS.test(f))
      ? 'Save to see the titles and posters of what you changed.'
      : !hasTmdb &&
          collections.some((c) =>
            c.folders.some((f) =>
              f.sources.some(
                (s) => 'service' in s && !nuvioService(s.service)?.listed
              )
            )
          )
        ? hasPosterService(userData)
          ? 'Add a TMDB key on the Services page to see streaming services here, and to use your poster service for them in Nuvio.'
          : 'Streaming services show posters here once you add a TMDB key on the Services page. Nuvio doesn’t need one.'
        : collections.some((c) =>
              c.folders.some((f) => f.sources.some((s) => 'kept' in s))
            )
          ? 'Rows that came along from other addons stay empty here. Nuvio fills them.'
          : 'Drawn smaller than on your TV, so more fits. Continue Watching shows example titles. The arrow keys work like a remote.';

  const shelves = homeEntries(home).map((entry) => {
    if (!isCollection(entry))
      return (
        homeRows.has(entry) && (
          <SourceShelf key={catalogKey(entry)} source={rowOf(entry)} />
        )
      );
    return (
      entry.folders.length > 0 && (
        <Shelf key={entry.id} title={entry.title}>
          {entry.folders.map((folder) => (
            <FolderTile
              key={folder.id}
              folder={folder}
              collection={entry}
              onOpen={() => setOpened({ collection: entry, folder })}
            />
          ))}
        </Shelf>
      )
    );
  });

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
      // The arrow keys are the remote.
      onKeyDown={(e) => {
        // A window below this one keeps Escape from becoming a cancel.
        if (e.key === 'Escape') {
          e.preventDefault();
          if (opened) setOpened(null);
          else dialog.current?.close();
        }
        if (!screen.current || !/^Arrow(Up|Down|Left|Right)$/.test(e.key))
          return;
        e.preventDefault();
        const at = document.activeElement;
        const tile =
          at && screen.current.contains(at)
            ? nextTile(screen.current, at, e.key)
            : screen.current.querySelector<HTMLElement>('[data-tile]');
        if (tile) goTo(tile);
      }}
      className={cn(
        '!m-0 h-dvh max-h-none w-screen max-w-none flex-col p-0 text-white open:flex',
        tv ? 'bg-[#0d0d0d]' : 'bg-[#1b1c1f]'
      )}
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
          ref={screen}
          className={cn(
            'relative overflow-clip bg-[#0d0d0d] [container-type:inline-size]',
            // A TV fills the window; a phone is no larger than one is.
            tv
              ? 'h-full w-full'
              : 'aspect-[1/2] w-[min(100vw,390px,(100dvh-6rem)/2)] rounded-[2rem] border border-white/15 shadow-2xl'
          )}
        >
          <DeviceContext.Provider key={device} value={context}>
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
              <>
                <div
                  className={cn(
                    '[scrollbar-width:none]',
                    tv ? 'absolute inset-y-0 right-0' : 'h-full overflow-y-auto'
                  )}
                  style={{ left: context.dp(DEVICES[device].sidebar) }}
                >
                  {(tv || hero) && <Hero focus={hero} />}
                  <div
                    className={cn(
                      '[scrollbar-width:none]',
                      // On TV the hero stays put while the rows move under it.
                      tv && 'absolute inset-x-0 bottom-0 overflow-y-auto'
                    )}
                    style={{
                      height: tv ? `${ROWS_HEIGHT * 100}%` : undefined,
                      paddingTop: tv ? undefined : context.dp(hero ? 12 : 48),
                      // Room to bring the last row up, and for the phone's bar.
                      paddingBottom: context.dp(tv ? 70 : 90),
                    }}
                  >
                    {uuid && drawn.length > 0 && (
                      <ContinueWatching metas={watching} />
                    )}
                    {shelves}
                  </div>
                </div>
                {tv ? (
                  <Sidebar profile={profile} />
                ) : (
                  <BottomBar profile={profile} />
                )}
              </>
            )}
          </DeviceContext.Provider>
        </div>
      </div>
    </dialog>
  );
}
