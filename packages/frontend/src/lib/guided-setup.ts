import type {
  CatalogModification,
  Option,
  StatusResponse,
  UserData,
} from '@aiostreams/core';
import {
  ANIME_LISTS,
  DETAILS_PRESET,
  type AnimeDetails,
  type AnimeList,
} from '../../../core/src/utils/anime-sources';
import type { ServiceId } from '../../../core/src/utils/constants';
import {
  HOME_ROWS_HASH,
  HOME_ROWS_PRESET,
  homeRow,
  isOwnRow,
  ownRowEntry,
  type HomeRow,
} from '../../../core/src/utils/home-rows';
import { LANGUAGES } from '../../../core/src/utils/language-list';
import {
  fromHomeEntries,
  homeEntries,
  isCollection,
  nuvioCatalogs,
} from '../../../core/src/utils/nuvio';
import {
  catalogKey,
  presetOf as presetOfCatalog,
} from '../components/menu/addons/_components/catalog-order';
import {
  onHome,
  hideFromHome,
  showOnHome,
} from '../components/menu/addons/_components/sortable-catalog-item';
import { withHomeLanguage } from './home-language';
import {
  LAYOUTS,
  layoutCollections,
  ownRegion,
  type Layout,
} from '../components/menu/nuvio/layouts';
import { aiOf, type AiAccount } from './ai-services';
import type { AnyLayout } from './saved-layouts';
import { ACCOUNT_CATEGORY, POPULAR_ACCOUNTS } from './services';
import { addServiceInputs } from './templates/processors';
import type { TemplateInput } from './templates/types';

type Settings = StatusResponse['settings'];
type Preset = UserData['presets'][number];
type Language = (typeof LANGUAGES)[number];

export type Way = 'debrid' | 'usenet' | 'torrents';
export type Poster = NonNullable<UserData['posterService']>;
export type Picture = 'best' | 'smaller' | '1080p' | '720p';

export interface Answers {
  ways: Way[];
  accounts: ServiceId[];
  /** Plain torrents, played by the app itself. Shows the viewer's IP address. */
  direct: boolean;
  /** By the key `addServiceInputs` gives each field. */
  credentials: Record<string, string>;
  /** Only what differs from the recommendation. */
  addons: Record<string, boolean>;
  indexer: { url?: string; apiKey?: string };
  subtitles: string[];
  /** Subtitles an AI service translates, when there are none to find. */
  ai: AiAccount & { on: boolean };
  picture: Picture;
  poster: { service: Poster; key: string };
  /** A ready-made home screen, for Nuvio. Left as it is without one. */
  layout?: string;
  /** Or one of their own. */
  mine?: AnyLayout;
  region: string;
  /** Of detail pages, and of the titles and names on the home screen. */
  language: string;
  /** For titles in another language, when there is none yet. */
  tmdbKey: string;
  anime: {
    on: boolean;
    /** Sites whose lists are on the home screen. */
    lists: AnimeList[];
    details: AnimeDetails;
    /** MyAnimeList only answers with one. */
    malClientId: string;
  };
  app: 'nuvio' | 'stremio';
}

export interface Notes {
  pros: string[];
  cons: string[];
}

export const WAYS: ({
  id: Way;
  title: string;
  description: string;
  recommended?: boolean;
} & Notes)[] = [
  {
    id: 'debrid',
    title: 'Debrid',
    description:
      'A paid service downloads torrents for you, and you stream them from its servers.',
    recommended: true,
    pros: [
      'Easiest to set up: one account, one key',
      'Files it already has play right away',
      'Other torrent users see its address, not yours',
    ],
    cons: [
      'Costs a few euros a month',
      'The service can see what you play, and can block files',
    ],
  },
  {
    id: 'usenet',
    title: 'Usenet',
    description:
      'An older network of paid servers. You download straight from a provider.',
    pros: [
      'No sharing with other people, and nobody else sees your address',
      'Speed does not depend on how many people share a file',
    ],
    cons: [
      'More to set up: usually a provider and a separate search site, called an indexer',
      'Both tend to cost money',
      'Files can be taken down',
    ],
  },
  {
    id: 'torrents',
    title: 'Torrents',
    description: 'Straight from other people, without a service in between.',
    pros: ['Free, and no account needed'],
    cons: [
      'Your IP address is visible to everyone, unless you use a VPN',
      'You upload to others while you watch',
      'Speed depends on how many people share the file',
    ],
  },
];

/** Only what could be checked; the others show their own sign-up text. */
export const ACCOUNT_NOTES: Partial<Record<ServiceId, Notes>> = {
  realdebrid: {
    pros: ['Well known, and works with nearly every addon'],
    cons: [
      'Use it from one internet connection at a time, or it may suspend you',
      'Users report that it blocks many files since May 2026',
    ],
  },
  torbox: {
    pros: ['Does torrents and Usenet', 'Has a free plan to try it'],
    cons: [
      'Usenet only with the Pro plan',
      'The free plan stops at ten downloads a month',
    ],
  },
  alldebrid: {
    pros: ['One of the cheaper ones', 'Works with nearly every addon'],
    cons: ['Users report short blocks when several connections use it at once'],
  },
  premiumize: {
    pros: ['Traffic you do not use carries over'],
    cons: ['Costs more than most', 'Has a monthly limit of 3 TB'],
  },
  easynews: {
    pros: ['Has its own search, so you need no indexer'],
    cons: ['Costs more than most Usenet providers'],
  },
  nntp: {
    pros: ['Works with any Usenet provider', 'Nothing extra to run'],
    cons: [
      'Only plays in Stremio on some devices, and in the beta of Nuvio',
      'Needs an indexer',
    ],
  },
  nzbdav: {
    pros: ['Works with any Usenet provider', 'Plays in every app'],
    cons: ['You run it on your own server', 'Needs an indexer'],
  },
  qbittorrent: {
    pros: ['Free, and the files stay on your own computer'],
    cons: [
      'Your IP address is visible: run it behind a VPN',
      'You run it yourself',
    ],
  },
  putio: {
    pros: ['Downloads for you, so your address stays out of it'],
    cons: ['Paid', 'Only a few addons work with it'],
  },
  seedr: {
    pros: ['Downloads for you, so your address stays out of it'],
    cons: ['Only a few addons work with it'],
  },
};

const ANIME_ADDON = 'anime-tosho-new';
const TORRENT_ADDONS: {
  type: string;
  description: string;
  recommended?: boolean;
}[] = [
  {
    type: 'torrentio',
    description: 'The best known one. Finds most films and series.',
    recommended: true,
  },
  {
    type: 'comet',
    description: 'Fast, and finds things the others miss.',
    recommended: true,
  },
  {
    type: 'mediafusion',
    description: 'A large collection, also for less popular titles.',
    recommended: true,
  },
  {
    type: 'stremthruTorz',
    description: 'Searches a list that its users build together.',
    recommended: true,
  },
  {
    type: 'knaben',
    description: 'Searches many torrent sites at once.',
    recommended: true,
  },
  {
    type: ANIME_ADDON,
    description: 'Only for anime.',
  },
];
const EASYNEWS_ADDON = 'easynews-search';
const INDEXER_ADDON = 'newznab';
export const MAX_COLLECTIONS = 50;
const SUBTITLE_ADDON = 'opensubtitles-v3-plus';

export const PICTURES: { id: Picture; title: string; description: string }[] = [
  {
    id: 'best',
    title: 'Best picture',
    description:
      'Up to 4K, with the largest files first. For fast internet and a good TV.',
  },
  {
    id: 'smaller',
    title: '4K, without the largest files',
    description:
      'Leaves out untouched Blu-ray copies, which can be over 50 GB.',
  },
  {
    id: '1080p',
    title: 'Full HD',
    description:
      'Up to 1080p. Safe for most TVs, TV sticks and normal internet.',
  },
  {
    id: '720p',
    title: 'HD',
    description: 'Up to 720p. For slow internet, or to save data on a phone.',
  },
];

/** Where each keeps its key, and where to get one. */
export const POSTERS: {
  id: Exclude<Poster, 'none' | 'custom' | 'paladin'>;
  field:
    | 'rpdbApiKey'
    | 'topPosterApiKey'
    | 'aioratingsApiKey'
    | 'openposterdbApiKey';
  title: string;
  description: string;
  keys: string;
}[] = [
  {
    id: 'rpdb',
    field: 'rpdbApiKey',
    title: 'RPDB',
    description: 'Puts ratings on the poster. The best known one.',
    keys: 'https://ratingposterdb.com/api-key/',
  },
  {
    id: 'top-poster',
    field: 'topPosterApiKey',
    title: 'TOP Posters',
    description: 'Puts ratings on the poster, in its own style.',
    keys: 'https://api.top-posters.com/',
  },
  {
    id: 'aioratings',
    field: 'aioratingsApiKey',
    title: 'AIOratings',
    description: 'Puts ratings on the poster. You can design them on its site.',
    keys: 'https://aioratings.com',
  },
  {
    id: 'openposterdb',
    field: 'openposterdbApiKey',
    title: 'OpenPosterDB',
    description: 'Puts ratings on the poster. Open source.',
    keys: 'https://openposterdb.com',
  },
];

const ABOVE: Partial<Record<Picture, string[]>> = {
  '1080p': ['2160p', '1440p'],
  '720p': ['2160p', '1440p', '1080p'],
};
const ALL_ABOVE = ABOVE['720p']!;
const REMUX = 'BluRay REMUX';

const can = (settings: Settings, id: ServiceId, kind: 'torrents' | 'usenet') =>
  !!settings.services[id]?.capabilities.includes(kind);

/** The accounts to offer for one way, popular ones first. */
export function accountsFor(
  way: Way,
  ways: Way[],
  settings: Settings
): ServiceId[] {
  const rank = (id: ServiceId) => {
    const at = POPULAR_ACCOUNTS.indexOf(id);
    return at === -1 ? POPULAR_ACCOUNTS.length : at;
  };
  return (Object.keys(settings.services) as ServiceId[])
    .filter(
      (id) =>
        !settings.services[id]?.disabled &&
        (ACCOUNT_CATEGORY[id] === way ||
          // TorBox does Usenet too. With debrid picked it is already listed there.
          (way === 'usenet' &&
            !ways.includes('debrid') &&
            ACCOUNT_CATEGORY[id] === 'debrid' &&
            can(settings, id, 'usenet')))
    )
    .sort((a, b) => rank(a) - rank(b));
}

/** Without what was picked for a way that is no longer picked. */
export const activeAccounts = (a: Answers, settings: Settings) =>
  a.accounts.filter((id) =>
    a.ways.some((way) => accountsFor(way, a.ways, settings).includes(id))
  );

export const isDirect = (a: Answers) => a.direct && a.ways.includes('torrents');

/** The picked ways that cannot play anything yet. */
export function waysWithoutAccount(a: Answers, settings: Settings): Way[] {
  const accounts = activeAccounts(a, settings);
  return a.ways.filter((way) =>
    way === 'torrents'
      ? !a.direct && !accounts.some((id) => ACCOUNT_CATEGORY[id] === way)
      : way === 'usenet'
        ? !accounts.some((id) => can(settings, id, 'usenet'))
        : !accounts.some((id) => ACCOUNT_CATEGORY[id] === way)
  );
}

export const credentialInputs = (
  a: Answers,
  settings: Settings,
  userData: UserData
): TemplateInput[] =>
  addServiceInputs(
    activeAccounts(a, settings),
    { settings } as StatusResponse,
    userData
  );

const presetOf = (settings: Settings, type: string) =>
  settings.presets.find((p) => p.ID === type && !p.DISABLED);

/** The addons that work with these answers. */
export function addonsFor(a: Answers, settings: Settings) {
  const accounts = activeAccounts(a, settings);
  const torrents =
    a.ways.includes('debrid') || a.ways.includes('torrents')
      ? TORRENT_ADDONS.filter(({ type }) => {
          const preset = presetOf(settings, type);
          return (
            !!preset &&
            (accounts.some(
              (id) =>
                can(settings, id, 'torrents') &&
                preset.SUPPORTED_SERVICES.includes(id)
            ) ||
              (isDirect(a) && preset.SUPPORTED_STREAM_TYPES.includes('p2p')))
          );
        })
      : [];
  const easynews =
    accounts.includes('easynews') && presetOf(settings, EASYNEWS_ADDON)
      ? [
          {
            type: EASYNEWS_ADDON,
            description: 'Searches your Easynews account.',
            recommended: true,
          },
        ]
      : [];
  return [...torrents, ...easynews].map((addon) => ({
    ...addon,
    name: presetOf(settings, addon.type)!.NAME,
    selected:
      a.addons[addon.type] ??
      (addon.type === ANIME_ADDON ? a.anime.on : !!addon.recommended),
  }));
}

/** The field for a Usenet search site, when these answers need one. */
export function indexerOption(
  a: Answers,
  settings: Settings
): Option | undefined {
  const needed =
    a.ways.includes('usenet') &&
    activeAccounts(a, settings).some(
      (id) => id !== 'easynews' && can(settings, id, 'usenet')
    );
  return needed
    ? presetOf(settings, INDEXER_ADDON)?.OPTIONS.find((o) => o.id === 'api')
    : undefined;
}

export const subtitleOption = (settings: Settings) =>
  presetOf(settings, SUBTITLE_ADDON)?.OPTIONS.find((o) => o.id === 'language');

/** The languages OpenSubtitles has apart that a translation doesn't. */
const SAME_LANGUAGE: Record<string, Language> = {
  'pt-br': 'Portuguese (Brazil)',
  ea: 'Latino',
  sp: 'Spanish',
  ze: 'Chinese',
  'zh-cn': 'Chinese',
  'zh-tw': 'Chinese',
};

/** The picked languages that can be translated into, five at most. */
export function aiLanguages(a: Answers, settings: Settings): Language[] {
  const options = subtitleOption(settings)?.options ?? [];
  const names = a.subtitles.map(
    (code) =>
      SAME_LANGUAGE[code] ?? options.find((o) => o.value === code)?.label
  );
  return [...new Set(names)]
    .filter((name): name is Language => LANGUAGES.includes(name as Language))
    .slice(0, 5);
}

export const usesAi = (a: Answers, settings: Settings) =>
  a.ai.on && aiLanguages(a, settings).length > 0;

/** What is set up already, as answers, so running it again starts from there. */
export function answersFrom(userData: UserData, settings: Settings): Answers {
  const accounts = (userData.services ?? [])
    .filter((s) => s.enabled && settings.services[s.id])
    .map((s) => s.id);
  const excluded: string[] = userData.excludedResolutions ?? [];
  const direct = userData.presets.some((p) => p.options.includeP2P === true);
  const has = (type: string) =>
    userData.presets.some((p) => p.type === type && p.enabled);
  const ai = userData.subtitleTranslation;
  const languages: string[] =
    userData.presets.find((p) => p.type === SUBTITLE_ADDON)?.options.language ??
    [];
  const poster = userData.posterService ?? 'rpdb';
  const posterKey =
    poster === 'custom'
      ? userData.customPosterUrl
      : poster === 'paladin'
        ? 'none needed'
        : userData[POSTERS.find((p) => p.id === poster)?.field ?? 'rpdbApiKey'];
  const rows = rowsIn(userData);
  const details = userData.presets.find((p) => p.type === DETAILS_PRESET);
  const animeFrom = details?.options.anime ?? 'off';
  const lists = ANIME_LISTS.filter((l) => l.rows.some((r) => rows.includes(r)));
  const anime =
    !userData.excludeAnime &&
    (animeFrom !== 'off' || lists.length > 0 || has(ANIME_ADDON));
  return {
    ways: WAYS.map((w) => w.id).filter(
      (way) =>
        accounts.some((id) => ACCOUNT_CATEGORY[id] === way) ||
        (way === 'torrents' && direct)
    ),
    accounts,
    direct,
    credentials: {},
    addons: TORRENT_ADDONS.some(({ type }) => has(type))
      ? Object.fromEntries(TORRENT_ADDONS.map(({ type }) => [type, has(type)]))
      : {},
    indexer: {},
    subtitles: languages.filter(
      (code) =>
        // Was only added to translate from.
        code !== 'en' || !ai?.enabled || !!ai.languages?.includes('English')
    ),
    ai: { ...aiOf(userData), on: !!ai?.enabled },
    picture: excluded.includes('1080p')
      ? '720p'
      : excluded.includes('2160p')
        ? '1080p'
        : userData.excludedQualities?.includes(REMUX)
          ? 'smaller'
          : 'best',
    poster:
      poster !== 'none' && posterKey
        ? { service: poster, key: posterKey }
        : { service: 'none', key: '' },
    region:
      userData.nuvioCollections?.find((c) => c.region)?.region ?? ownRegion(),
    language: userData.homeLanguage ?? 'en',
    tmdbKey: userData.tmdbApiKey ?? '',
    anime: {
      on: anime,
      lists: anime ? lists.map((l) => l.id) : ['anilist'],
      details: animeFrom === 'off' ? 'tmdb' : animeFrom,
      malClientId: details?.options.malClientId ?? '',
    },
    app: 'nuvio',
  };
}

export const defaultOptions = (preset: {
  OPTIONS?: Option[];
}): Record<string, any> =>
  Object.fromEntries(
    (preset.OPTIONS ?? []).map((opt) => [
      opt.id,
      opt.forced ?? opt.default ?? undefined,
    ])
  );

/** An id for a new addon that none of these has. */
const freeId = (presets: Pick<Preset, 'instanceId'>[]): string => {
  const used = new Set(presets.map((p) => p.instanceId));
  let id: string;
  do {
    id = Math.floor(Math.random() * 0xfff)
      .toString(16)
      .padStart(3, '0');
  } while (used.has(id));
  return id;
};

/**
 * The addon with rows of titles, set to `rows`, and those rows as catalogs.
 * Nothing when this Paladin has no such addon.
 */
export function withRows(prev: UserData, rows: string[], settings: Settings) {
  const addon = presetOf(settings, HOME_ROWS_PRESET);
  if (!addon) return undefined;
  const mine = prev.presets.find((p) => p.type === HOME_ROWS_PRESET);
  const instanceId = mine?.instanceId ?? freeId(prev.presets);
  const home = {
    type: HOME_ROWS_PRESET,
    instanceId,
    enabled: true,
    options: { ...defaultOptions(addon), ...mine?.options, rows },
  } as Preset;
  const known = new Map(
    (prev.catalogModifications ?? []).map((m) => [catalogKey(m), m])
  );
  const listed = rows.flatMap((entry): CatalogModification[] => {
    const row = homeRow(entry);
    if (!row) return [];
    const { id, name, type } = row;
    const catalog = { id: `${instanceId}${HOME_ROWS_HASH}.${id}`, type };
    return [
      known.get(catalogKey(catalog)) ?? {
        ...catalog,
        name,
        enabled: true,
        usePosterService: true,
        hideable: true,
        addonName: home.options.name,
      },
    ];
  });
  return {
    instanceId,
    listed,
    presets: mine
      ? prev.presets.map((p) => (p === mine ? home : p))
      : [...prev.presets, home],
  };
}

/** The id in `HOME_ROWS` of a catalog that is one of those rows. */
const rowOf = (m: CatalogModification) => m.id.slice(m.id.indexOf('.') + 1);

/** The rows of titles someone has, by the ids of `HOME_ROWS`. */
export const rowsIn = (prev: UserData): string[] => {
  const mine = prev.presets.find((p) => p.type === HOME_ROWS_PRESET);
  return mine?.enabled ? (mine.options.rows ?? []) : [];
};

/**
 * Puts catalogs on the home screen, above the other ones but below what is
 * pinned: rows of titles by the ids of `HOME_ROWS`, and catalogs there are
 * already by their key.
 */
export function withCatalogs(
  prev: UserData,
  rows: string[],
  keys: string[],
  settings: Settings,
  /** Below the other ones instead. */
  last = false
): UserData {
  const home = rows.length
    ? withRows(prev, [...new Set([...rowsIn(prev), ...rows])], settings)
    : undefined;
  const asked = new Set(rows.map((row) => homeRow(row)?.id));
  const fresh = new Map(
    (home?.listed ?? [])
      .filter((m) => asked.has(rowOf(m)))
      .map((m) => [catalogKey(m), m])
  );
  const mods = prev.catalogModifications ?? [];
  const picked = new Set(keys);
  const added = [
    ...fresh.values(),
    ...mods.filter((m) => picked.has(catalogKey(m))),
  ].map((m) => showOnHome({ ...m, enabled: true }));
  const taken = new Set(added.map(catalogKey));
  // Rows the addon had before it was turned off don't come back with it.
  const stays = new Set(home?.listed.map(catalogKey));
  const entries = homeEntries(prev).filter(
    (e) =>
      isCollection(e) ||
      (!taken.has(catalogKey(e)) &&
        (!home ||
          presetOfCatalog(e.id) !== home.instanceId ||
          stays.has(catalogKey(e))))
  );
  const next = {
    ...prev,
    presets: home?.presets ?? prev.presets,
    mergedCatalogs: prev.mergedCatalogs?.map((m) =>
      picked.has(catalogKey(m)) ? { ...m, enabled: true } : m
    ),
    catalogModifications: [
      ...added,
      ...entries.filter((e): e is CatalogModification => !isCollection(e)),
    ],
  };
  const shown = new Set(nuvioCatalogs(next).filter(onHome).map(catalogKey));
  const first = entries.findIndex((e) => !(isCollection(e) && e.pinToTop));
  const at = last || first < 0 ? entries.length : first;
  return withHomeLanguage(
    {
      ...next,
      ...fromHomeEntries(
        [...entries.slice(0, at), ...added, ...entries.slice(at)],
        (c) => shown.has(catalogKey(c))
      ),
    },
    prev.homeLanguage
  );
}

/** Where the rows of titles keep the catalog with this id. */
const isRowOf = (id: string) => (row: string) =>
  homeRow(row)?.id === id.slice(id.indexOf('.') + 1);

/** A catalog someone made, with the name it has now. */
export function ownCatalog(
  { presets, catalogModifications }: UserData,
  id: string
): HomeRow | undefined {
  const rows: string[] =
    presets.find((p) => p.type === HOME_ROWS_PRESET)?.options.rows ?? [];
  const row = homeRow(rows.find(isRowOf(id)) ?? '');
  const name = catalogModifications?.find((m) => m.id === id)?.name;
  return row && { ...row, name: name || row.name };
}

const withOwnRows = (
  prev: UserData,
  change: (rows: string[]) => string[]
): Preset[] =>
  prev.presets.flatMap((p) => {
    if (p.type !== HOME_ROWS_PRESET) return [p];
    const rows = change(p.options.rows ?? []);
    // It does not work without any.
    return rows.length ? [{ ...p, options: { ...p.options, rows } }] : [];
  });

/** Changes what a catalog someone made shows. It stays where it is. */
export const withOwnCatalog = (
  prev: UserData,
  id: string,
  row: HomeRow
): UserData => ({
  ...prev,
  presets: withOwnRows(prev, (rows) =>
    rows.map((r) => (isRowOf(id)(r) ? ownRowEntry(row) : r))
  ),
  catalogModifications: prev.catalogModifications?.map((m) =>
    m.id === id ? { ...m, name: row.name } : m
  ),
});

export const withoutOwnCatalog = (prev: UserData, id: string): UserData => ({
  ...prev,
  presets: withOwnRows(prev, (rows) => rows.filter((r) => !isRowOf(id)(r))),
  catalogModifications: prev.catalogModifications?.filter((m) => m.id !== id),
});

/**
 * A ready-made home screen: its collections, and the rows of titles between
 * them. `keep` leaves the collections and rows there were, above the new ones.
 */
export function withLayout(
  prev: UserData,
  layout: Layout,
  region: string,
  settings: Settings,
  { keep = false, language = prev.homeLanguage } = {}
): UserData {
  const nuvioCollections = [
    ...(keep ? (prev.nuvioCollections ?? []) : []),
    ...layoutCollections(layout, region),
  ].slice(0, MAX_COLLECTIONS);
  const titles = layout.titles(region);
  const home = withRows(
    prev,
    // What someone made is nowhere else, so that is never thrown away.
    [
      ...new Set([
        ...(keep ? rowsIn(prev) : []),
        ...titles,
        ...rowsIn(prev).filter(isOwnRow),
      ]),
    ],
    settings
  );
  if (!home) return withHomeLanguage({ ...prev, nuvioCollections }, language);
  // A row of the layout that was turned off before is meant to show now.
  const asked = new Set(titles.map((title) => homeRow(title)?.id));
  const listed = home.listed.map((m) =>
    asked.has(rowOf(m))
      ? showOnHome({ ...m, enabled: true })
      : keep
        ? m
        : hideFromHome(m)
  );
  // These list the files in a debrid account by name, which is no home screen.
  const files = new Set(
    prev.presets.filter((p) => p.type === 'torrentio').map((p) => p.instanceId)
  );

  const others = (prev.catalogModifications ?? []).filter((m) => {
    const preset = presetOfCatalog(m.id);
    return preset !== home.instanceId && !files.has(preset);
  });
  const next = {
    ...prev,
    nuvioCollections,
    presets: home.presets.map((p) =>
      files.has(p.instanceId)
        ? { ...p, options: { ...p.options, resources: ['stream'] } }
        : p
    ),
    catalogModifications: keep
      ? [...others, ...listed]
      : [...listed, ...others],
  };
  return withHomeLanguage(next, language);
}

/**
 * The addon with detail pages, above the others since the first one that knows
 * a title is asked. Nothing changes when this Paladin has no such addon.
 */
export function withDetails(
  prev: UserData,
  settings: Settings,
  options: Record<string, any> = {}
): UserData {
  const addon = presetOf(settings, DETAILS_PRESET);
  if (!addon) return prev;
  const mine = prev.presets.find((p) => p.type === DETAILS_PRESET);
  const details = {
    type: DETAILS_PRESET,
    instanceId: mine?.instanceId ?? freeId(prev.presets),
    enabled: true,
    options: { ...defaultOptions(addon), ...mine?.options, ...options },
  } as Preset;
  return {
    ...prev,
    presets: mine
      ? prev.presets.map((p) => (p === mine ? details : p))
      : [details, ...prev.presets],
  };
}

/** Without the lists of anime that were not picked. */
function withoutOtherAnime(prev: UserData, { anime }: Answers): UserData {
  const gone = new Set<string>(
    ANIME_LISTS.filter((l) => !anime.on || !anime.lists.includes(l.id)).flatMap(
      (l) => l.rows
    )
  );
  const addon = prev.presets.find((p) => p.type === HOME_ROWS_PRESET);
  if (!addon || !rowsIn(prev).some((row) => gone.has(row))) return prev;
  return {
    ...prev,
    presets: withOwnRows(prev, (rows) => rows.filter((r) => !gone.has(r))),
    catalogModifications: prev.catalogModifications?.filter(
      (m) => presetOfCatalog(m.id) !== addon.instanceId || !gone.has(rowOf(m))
    ),
  };
}

/** With the picked lists of anime, below what there is. Those there are stay put. */
export function withAnimeLists(
  prev: UserData,
  { anime }: Answers,
  settings: Settings
): UserData {
  const have = rowsIn(prev);
  const rows = ANIME_LISTS.filter(
    (l) =>
      anime.on &&
      anime.lists.includes(l.id) &&
      !l.rows.some((row) => have.includes(row))
  ).flatMap((l) => [...l.rows]);
  return rows.length ? withCatalogs(prev, rows, [], settings, true) : prev;
}

/** Pins plain torrents below everything else, and excludes nothing. */
const P2P_LAST = "pin(type(streams, 'p2p'), 'bottom')";

/**
 * The configuration these answers lead to. Addons and settings the guide does
 * not ask about stay as they were.
 */
export function applyAnswers(
  prev: UserData,
  a: Answers,
  settings: Settings,
  /** Nothing set up yet, so defaults beyond the questions are welcome. */
  fresh: boolean
): UserData {
  const accounts = activeAccounts(a, settings);
  const direct = isDirect(a);

  const inputs = credentialInputs(a, settings, prev);
  const saved = prev.services ?? [];
  const services = [
    ...accounts.map((id) => {
      const credentials = {
        ...saved.find((s) => s.id === id)?.credentials,
      };
      for (const input of inputs) {
        const [, service, field] = (input.path as string).split('.');
        const value = (a.credentials[input.key] ?? input.value).trim();
        if (service !== id) continue;
        if (value) credentials[field] = value;
        else delete credentials[field];
      }
      return {
        ...saved.find((s) => s.id === id),
        id,
        enabled: true,
        credentials,
      };
    }),
    ...saved
      .filter((s) => !accounts.includes(s.id))
      .map((s) => ({ ...s, enabled: false })),
  ];

  const create = (type: string, options: Record<string, any>): Preset => {
    const preset = presetOf(settings, type)!;
    return {
      type,
      instanceId: freeId([...prev.presets, ...presets]),
      enabled: true,
      options: { ...defaultOptions(preset), ...options },
    } as Preset;
  };

  const ai = usesAi(a, settings);
  const posterField = POSTERS.find((p) => p.id === a.poster.service)?.field;
  const layout =
    a.app === 'nuvio' && LAYOUTS.find((layout) => layout.id === a.layout);

  const chosen = new Map<string, Record<string, any>>();
  for (const { type, selected } of addonsFor(a, settings)) {
    if (!selected) continue;
    const asks = presetOf(settings, type)!.OPTIONS.some(
      (o) => o.id === 'includeP2P'
    );
    chosen.set(type, {
      ...(asks ? { includeP2P: direct } : {}),
      ...(type === EASYNEWS_ADDON ? { services: ['easynews'] } : {}),
      ...(type === ANIME_ADDON ? { mediaTypes: ['anime'] } : {}),
    });
  }
  if (a.subtitles.length > 0 && presetOf(settings, SUBTITLE_ADDON)) {
    chosen.set(SUBTITLE_ADDON, {
      language:
        // There has to be something to translate from.
        ai && !a.subtitles.includes('en')
          ? [...a.subtitles, 'en']
          : a.subtitles,
    });
  }
  const asked = new Set([
    ...TORRENT_ADDONS.map((addon) => addon.type),
    EASYNEWS_ADDON,
    SUBTITLE_ADDON,
  ]);
  const presets = prev.presets
    .filter((p) => !asked.has(p.type) || chosen.has(p.type))
    .map((p) =>
      asked.has(p.type)
        ? {
            ...p,
            enabled: true,
            options: { ...p.options, ...chosen.get(p.type) },
          }
        : p
    );
  for (const [type, options] of chosen) {
    if (!presets.some((p) => p.type === type)) {
      presets.push(create(type, options));
    }
  }
  const { url, apiKey } = a.indexer;
  const indexer = indexerOption(a, settings);
  if (
    indexer &&
    url &&
    !presets.some((p) => p.type === INDEXER_ADDON && p.options.api?.url === url)
  ) {
    const known = (indexer.subOptions as Option[] | undefined)
      ?.find((o) => o.id === 'url')
      ?.options?.find((o) => o.value === url);
    presets.push(
      create(INDEXER_ADDON, {
        api: { url, apiKey },
        ...(known ? { name: known.label } : {}),
      })
    );
  }

  const without = <T extends string>(list: T[] | undefined, drop: string[]) =>
    (list ?? []).filter((value) => !drop.includes(value));

  const next: UserData = {
    ...prev,
    services,
    presets,
    ...(ai || a.ai.key.trim() || prev.subtitleTranslation
      ? {
          subtitleTranslation: {
            ...prev.subtitleTranslation,
            enabled: ai,
            ...(ai ? { languages: aiLanguages(a, settings) } : {}),
            baseUrl: a.ai.baseUrl,
            model: a.ai.model,
          },
          subtitleTranslationKey: a.ai.key.trim() || undefined,
        }
      : {}),
    posterService: a.poster.service,
    ...(posterField ? { [posterField]: a.poster.key.trim() } : {}),
    excludedResolutions: [
      ...without(prev.excludedResolutions, ALL_ABOVE),
      ...(ABOVE[a.picture] ?? []),
    ] as UserData['excludedResolutions'],
    excludedQualities: [
      ...without(prev.excludedQualities, [REMUX]),
      ...(a.picture === 'best' ? [] : [REMUX]),
    ] as UserData['excludedQualities'],
    // Some addons fall back to plain torrents when no account fits them, which
    // would show the viewer's address without them having chosen that.
    excludedStreamTypes: [
      ...without(prev.excludedStreamTypes, ['p2p']),
      ...(direct ? [] : (['p2p'] as const)),
    ],
    // With an account as well, the first stream should not be one that shows
    // the viewer's address.
    excludedStreamExpressions: [
      ...(prev.excludedStreamExpressions ?? []).filter(
        (e) => e.expression !== P2P_LAST
      ),
      ...(direct ? [{ expression: P2P_LAST, enabled: true }] : []),
    ],
    ...(fresh
      ? {
          // Unless another was chosen as the default for new setups.
          formatter:
            !prev.formatter || prev.formatter.id === 'gdrive'
              ? { id: 'prism' }
              : prev.formatter,
          seasonEpisodeMatching: {
            ...prev.seasonEpisodeMatching,
            enabled: true,
          },
        }
      : {}),
  };
  if (a.tmdbKey.trim()) next.tmdbApiKey = a.tmdbKey.trim();
  next.excludeAnime = !a.anime.on;
  // In English and without anime, what Paladin has by itself does fine.
  const detailed =
    a.anime.on ||
    a.language !== 'en' ||
    prev.presets.some((p) => p.type === DETAILS_PRESET)
      ? withDetails(next, settings, {
          language: 'home',
          anime: a.anime.on ? a.anime.details : 'off',
          malClientId: a.anime.malClientId.trim() || undefined,
        })
      : next;
  const ready = withoutOtherAnime(detailed, a);
  return withAnimeLists(
    layout
      ? withLayout(ready, layout, a.region, settings, { language: a.language })
      : withHomeLanguage(ready, a.language),
    a,
    settings
  );
}
