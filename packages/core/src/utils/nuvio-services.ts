import type { NuvioFolder, NuvioServiceSource } from '../db/schemas.js';

/** A streaming service Nuvio can list by itself, through TMDB. */
export interface NuvioService {
  id: string;
  name: string;
  /** TMDB watch provider ids. They differ per country, so any of them counts. */
  providers: number[];
  /** TMDB networks its own series are listed under. */
  networks?: number[];
  /** The countries it runs in, its own first. Everywhere when left out. */
  regions?: string[];
  /** TMDB doesn't know it, so Paladin keeps its titles and always lists them. */
  listed?: boolean;
  /** In a new streaming collection. */
  preset?: boolean;
}

/** The countries `regions` below was checked for, on TMDB in December 2026. */
export const NUVIO_REGIONS = [
  ...['AU', 'BE', 'BR', 'CA', 'DE', 'DK', 'ES', 'FR', 'GB', 'IE', 'IT', 'MX'],
  ...['NL', 'NO', 'PL', 'PT', 'SE', 'US'],
];

// prettier-ignore
export const NUVIO_SERVICES: NuvioService[] = [
  { id: 'netflix', name: 'Netflix', providers: [8], networks: [213], preset: true },
  { id: 'prime', name: 'Prime Video', providers: [9, 119], networks: [1024], preset: true },
  { id: 'disney', name: 'Disney+', providers: [337], networks: [2739], preset: true },
  { id: 'hbomax', name: 'HBO Max', providers: [1899], networks: [3186, 49], regions: ['US', ...NUVIO_REGIONS.filter((r) => r !== 'CA')], preset: true },
  { id: 'appletv', name: 'Apple TV+', providers: [350], networks: [2552], preset: true },
  { id: 'paramount', name: 'Paramount+', providers: [531, 2303, 2616], networks: [4330], regions: ['US', 'AU', 'BR', 'CA', 'DE', 'FR', 'GB', 'IE', 'IT', 'MX'], preset: true },
  { id: 'hulu', name: 'Hulu', providers: [15], networks: [453], regions: ['US'], preset: true },
  { id: 'peacock', name: 'Peacock', providers: [386, 387], networks: [3353], regions: ['US'], preset: true },
  { id: 'shudder', name: 'Shudder', providers: [99], networks: [2949], regions: ['US', 'AU', 'CA', 'GB', 'IE'], preset: true },
  { id: 'crunchyroll', name: 'Crunchyroll', providers: [283], networks: [1112], preset: true },
  { id: 'mgm', name: 'MGM+', providers: [34, 2141], networks: [6219], regions: ['US', 'BE', 'BR', 'DE', 'DK', 'ES', 'GB', 'IE', 'IT', 'MX', 'NL', 'NO', 'PT'], preset: true },
  { id: 'discovery', name: 'Discovery+', providers: [520, 524, 584], networks: [4353], regions: ['US', 'BR', 'CA', 'DE', 'GB', 'IE', 'IT'], preset: true },
  { id: 'viki', name: 'Rakuten Viki', providers: [344], regions: ['US', 'CA', 'DE', 'ES'], preset: true },
  { id: 'skyshowtime', name: 'SkyShowtime', providers: [1773], regions: ['NL', 'DK', 'ES', 'NO', 'PL', 'PT', 'SE'] },
  { id: 'videoland', name: 'Videoland', providers: [72], regions: ['NL'] },
  { id: 'npo', name: 'NPO', providers: [360, 1986], regions: ['NL'] },
  { id: 'nlziet', name: 'NLZIET', providers: [472], regions: ['NL'] },
  { id: 'viaplay', name: 'Viaplay', providers: [76], regions: ['SE', 'DK', 'NL', 'NO'] },
  { id: 'canal', name: 'Canal+', providers: [381], regions: ['FR', 'NL'] },
  { id: 'mubi', name: 'MUBI', providers: [11] },
  { id: 'bbc', name: 'BBC iPlayer', providers: [38], regions: ['GB'] },
  { id: 'itvx', name: 'ITVX', providers: [41], regions: ['GB'] },
  { id: 'channel4', name: 'Channel 4', providers: [103], networks: [26], regions: ['GB', 'IE'] },
  { id: 'now', name: 'NOW', providers: [39], regions: ['GB', 'IE', 'IT'] },
  { id: 'rtl', name: 'RTL+', providers: [2750], regions: ['DE'] },
  { id: 'joyn', name: 'Joyn', providers: [304, 421], regions: ['DE'] },
  { id: 'amc', name: 'AMC+', providers: [526], networks: [174], regions: ['US', 'AU', 'CA'] },
  { id: 'starz', name: 'Starz', providers: [43], networks: [318], regions: ['US'] },
  { id: 'britbox', name: 'BritBox', providers: [151], regions: ['US', 'AU', 'CA', 'DK', 'NO', 'SE'] },
  { id: 'criterion', name: 'Criterion Channel', providers: [258], regions: ['US', 'CA'] },
  { id: 'tubi', name: 'Tubi', providers: [73], regions: ['US', 'AU', 'CA', 'GB', 'MX'] },
  { id: 'crave', name: 'Crave', providers: [230], regions: ['CA'] },
  { id: 'stan', name: 'Stan', providers: [21], regions: ['AU'] },
  { id: 'withlove', name: 'WithLove', providers: [], regions: ['NL', 'BE'], listed: true },
];

/** TMDB's genres, by id. */
// prettier-ignore
export const NUVIO_GENRES: Record<NuvioServiceSource['type'], Record<number, string>> = {
  movie: {
    28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama',
    10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance',
    878: 'Science Fiction', 53: 'Thriller', 10752: 'War', 37: 'Western',
  },
  tv: {
    10759: 'Action & Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama',
    10751: 'Family', 10762: 'Kids', 9648: 'Mystery', 10764: 'Reality', 10765: 'Sci-Fi & Fantasy', 10766: 'Soap',
    10767: 'Talk', 10768: 'War & Politics', 37: 'Western',
  },
};

/** What a row's `service` says when it isn't of one: every title TMDB has. */
export const NUVIO_ANY: NuvioService = {
  id: 'any',
  name: 'All titles',
  providers: [],
};

type Filter = Pick<
  NuvioServiceSource,
  'genre' | 'since' | 'until' | 'language' | 'company'
>;

/** A folder that isn't of a service, with artwork of its own. */
export interface NuvioTheme {
  id: string;
  name: string;
  /** How its rows call it, as in "Popular action movies". */
  word: string;
  movie?: Filter;
  tv?: Filter;
  sorts?: NuvioServiceSource['sort'][];
}

const ALL_SORTS: NuvioServiceSource['sort'][] = ['popular', 'new', 'top'];
const OLD: NuvioServiceSource['sort'][] = ['popular', 'top'];

/** The company ids were checked against TMDB's own list in December 2026. */
// prettier-ignore
export const NUVIO_THEMES: NuvioTheme[] = [
  { id: 'popular', name: 'Popular now', word: '', movie: {}, tv: {}, sorts: ['popular'] },
  { id: 'new', name: 'Just out', word: '', movie: {}, tv: {}, sorts: ['new'] },
  { id: 'top', name: 'Highest rated', word: '', movie: {}, tv: {}, sorts: ['top'] },
  { id: 'action', name: 'Action', word: 'action', movie: { genre: 28 }, tv: { genre: 10759 } },
  { id: 'comedy', name: 'Comedy', word: 'comedy', movie: { genre: 35 }, tv: { genre: 35 } },
  { id: 'drama', name: 'Drama', word: 'drama', movie: { genre: 18 }, tv: { genre: 18 } },
  { id: 'crime', name: 'Crime', word: 'crime', movie: { genre: 80 }, tv: { genre: 80 } },
  { id: 'mystery', name: 'Mystery', word: 'mystery', movie: { genre: 9648 }, tv: { genre: 9648 } },
  { id: 'scifi', name: 'Sci-fi', word: 'sci-fi', movie: { genre: 878 }, tv: { genre: 10765 } },
  { id: 'documentary', name: 'Documentary', word: 'documentary', movie: { genre: 99 }, tv: { genre: 99 } },
  { id: 'thriller', name: 'Thriller', word: 'thriller', movie: { genre: 53 } },
  { id: 'horror', name: 'Horror', word: 'horror', movie: { genre: 27 } },
  { id: 'romance', name: 'Romance', word: 'romance', movie: { genre: 10749 } },
  { id: 'western', name: 'Western', word: 'western', movie: { genre: 37 } },
  { id: 'family', name: 'Family', word: 'family', movie: { genre: 10751 }, tv: { genre: 10751 } },
  { id: 'animation', name: 'Animation', word: 'animated', movie: { genre: 16 }, tv: { genre: 16 } },
  { id: 'kids', name: 'For little ones', word: 'kids', tv: { genre: 10762 } },
  { id: 'anime', name: 'Anime', word: 'anime', movie: { genre: 16, language: 'ja' }, tv: { genre: 16, language: 'ja' } },
  { id: 'kdrama', name: 'K-drama', word: 'Korean', tv: { genre: 18, language: 'ko' } },
  { id: 'korean-film', name: 'Korean film', word: 'Korean', movie: { language: 'ko' } },
  { id: 'classics', name: 'Before 1970', word: 'classic', movie: { until: 1969 }, sorts: OLD },
  { id: '70s', name: 'The 70s', word: '70s', movie: { since: 1970, until: 1979 }, sorts: OLD },
  { id: '80s', name: 'The 80s', word: '80s', movie: { since: 1980, until: 1989 }, tv: { since: 1980, until: 1989 }, sorts: OLD },
  { id: '90s', name: 'The 90s', word: '90s', movie: { since: 1990, until: 1999 }, tv: { since: 1990, until: 1999 }, sorts: OLD },
  { id: '2000s', name: 'The 2000s', word: '2000s', movie: { since: 2000, until: 2009 }, tv: { since: 2000, until: 2009 }, sorts: OLD },
  { id: 'pixar', name: 'Pixar', word: 'Pixar', movie: { company: 3 } },
  { id: 'disney-animation', name: 'Disney Animation', word: 'Disney Animation', movie: { company: 6125 } },
  { id: 'ghibli', name: 'Studio Ghibli', word: 'Ghibli', movie: { company: 10342 } },
  { id: 'dreamworks', name: 'DreamWorks', word: 'DreamWorks', movie: { company: 521 } },
  { id: 'illumination', name: 'Illumination', word: 'Illumination', movie: { company: 6704 } },
  { id: 'a24', name: 'A24', word: 'A24', movie: { company: 41077 } },
  { id: 'marvel', name: 'Marvel Studios', word: 'Marvel', movie: { company: 420 } },
  { id: 'blumhouse', name: 'Blumhouse', word: 'Blumhouse', movie: { company: 3172 } },
];

export const nuvioTheme = (id: string | undefined) =>
  NUVIO_THEMES.find((theme) => theme.id === id);

/** The rows a theme's folder starts with. */
export function nuvioThemeRows(theme: NuvioTheme): NuvioServiceSource[] {
  const start = { popular: 'Popular', new: 'New', top: 'Top rated' };
  return (theme.sorts ?? ALL_SORTS).flatMap((sort) =>
    (['movie', 'tv'] as const).flatMap((type) =>
      theme[type]
        ? [
            {
              service: NUVIO_ANY.id,
              title: [
                start[sort],
                theme.word,
                type === 'movie' ? 'movies' : 'series',
              ]
                .filter(Boolean)
                .join(' '),
              type,
              sort,
              ...theme[type],
            },
          ]
        : []
    )
  );
}

/** The rows a service's folder starts with. */
export function nuvioServiceRows({
  id: service,
  name,
  networks,
  listed,
}: NuvioService): NuvioServiceSource[] {
  // prettier-ignore
  return [
    ...(listed
      ? [{ service, title: `${name} Christmas movies`, type: 'movie', sort: 'popular', christmas: true } as const]
      : []),
    { service, title: `${name} movies`, type: 'movie', sort: 'popular' },
    { service, title: `${name} series`, type: 'tv', sort: 'popular' },
    { service, title: `Latest ${name} movies`, type: 'movie', sort: 'new' },
    { service, title: `Latest ${name} series`, type: 'tv', sort: 'new' },
    { service, title: `Top rated ${name} movies`, type: 'movie', sort: 'top' },
    { service, title: `Top rated ${name} series`, type: 'tv', sort: 'top' },
    ...(listed
      ? []
      : [
          { service, title: `${name} family movies`, type: 'movie', sort: 'popular', genre: 10751 } as const,
          { service, title: `${name} kids series`, type: 'tv', sort: 'popular', genre: 10762 } as const,
        ]),
    ...(networks
      ? [{ service, title: `${name} originals`, type: 'tv', sort: 'popular', originals: true } as const]
      : []),
  ];
}

/** The cover made for a service. */
export const nuvioServiceCover = (id: string) => `/assets/nuvio/${id}.png`;

export const nuvioService = (id: string | undefined) =>
  id === NUVIO_ANY.id
    ? NUVIO_ANY
    : NUVIO_SERVICES.find((service) => service.id === id);

/** The country a service's titles are listed for: the one asked for, or its own. */
export function nuvioServiceRegion(
  { regions }: NuvioService,
  region = 'US'
): string {
  return !regions || regions.includes(region) ? region : regions[0];
}

/**
 * The artwork of a folder: its own, or what `baseUrl` has for its service. The
 * name of a theme is on its cover, so that is drawn in every language.
 */
export function nuvioFolderArt(
  folder: NuvioFolder,
  language: string | undefined,
  baseUrl = ''
) {
  const theme = nuvioTheme(folder.service);
  const base = language?.slice(0, 2);
  // A studio is called the same everywhere.
  const of =
    base && base !== 'en' && theme && !theme.movie?.company ? `.${base}` : '';
  const made = (file: string) =>
    (theme ?? nuvioService(folder.service)) &&
    `${baseUrl}/assets/nuvio/${folder.service}${file}`;
  const label = !!folder.coverEmoji && !folder.coverImageUrl;
  const coverImageUrl =
    folder.coverImageUrl ??
    (label ? undefined : made(of ? `${of}.webp` : '.png'));
  return {
    coverImageUrl,
    focusGifUrl:
      folder.focusGifEnabled === false
        ? undefined
        : // The animation is of the cover that comes with the service.
          (folder.focusGifUrl ??
          (label || theme || folder.coverImageUrl ? undefined : made('.gif'))),
    heroBackdropUrl: folder.heroBackdropUrl ?? made('-hero.webp'),
    titleLogoUrl: folder.titleLogoUrl ?? made(`-logo${of}.png`),
  };
}

/** Where films are rented and bought: Apple, Google, Amazon, Rakuten, Pathé, YouTube. */
const SHOPS = [2, 3, 10, 35, 71, 192];

/** Everyone who has films in a country, so one only in cinemas is not listed. */
const atHome = (region: string) => [
  ...SHOPS,
  ...NUVIO_SERVICES.filter(
    (s) => nuvioServiceRegion(s, region) === region
  ).flatMap((s) => s.providers),
];

/** TMDB's keyword for anime. */
const TMDB_ANIME = '210024';

/** Rows that are there for anime keep it, whatever else leaves it out. */
export const isForAnime = ({ service, language }: NuvioServiceSource) =>
  service === 'crunchyroll' || language === 'ja';

/** The query for a row, the way Nuvio takes it in a collection. */
export function nuvioServiceQuery(
  source: NuvioServiceSource,
  region = 'US',
  hideAnime = false
) {
  const service = nuvioService(source.service);
  if (!service) return undefined;
  const { type, sort } = source;
  // Every title there is holds far more that nobody knows than one service.
  const votes =
    service === NUVIO_ANY ? { new: 10, top: 300 } : { new: 3, top: 100 };
  return {
    mediaType: type,
    sortBy: {
      popular: 'popularity.desc',
      top: 'vote_average.desc',
      new:
        type === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc',
    }[sort],
    filters: {
      withGenres: source.genre?.toString(),
      releaseDateGte: source.since && `${source.since}-01-01`,
      releaseDateLte: source.until && `${source.until}-12-31`,
      voteAverageGte: source.minRating,
      // Weeds out what nobody has seen yet, and a 10 from a single vote.
      voteCountGte: { popular: undefined, ...votes }[sort],
      withNetworks:
        source.originals && type === 'tv'
          ? service.networks?.join('|')
          : undefined,
      withOriginalLanguage: source.language,
      withCompanies: source.company?.toString(),
      withoutKeywords:
        hideAnime && !isForAnime(source) ? TMDB_ANIME : undefined,
      ...(service !== NUVIO_ANY && {
        watchRegion: nuvioServiceRegion(service, region),
        withWatchProviders: service.providers.join('|'),
      }),
      ...(service === NUVIO_ANY &&
        type === 'movie' &&
        sort !== 'top' &&
        !source.until && {
          watchRegion: region,
          withWatchProviders: atHome(region).join('|'),
        }),
    },
  };
}

/** What the catalog id of a row starts with, when Paladin itself lists it. */
export const SERVICE_ROW = 'paladin.row.';

/** An id with the whole row in it, so it works whatever is saved since. */
export function serviceRowId(source: NuvioServiceSource, region?: string) {
  const row = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...source, region }))
    if (value) row.set(key, String(value));
  row.sort();
  const id = btoa(row.toString()).replace(/\+/g, '-').replace(/\//g, '_');
  return SERVICE_ROW + id.replace(/=+$/, '');
}

/** What `serviceRowId` put in an id. Nothing has checked it yet. */
export function unpackServiceRow(id: string) {
  if (!id.startsWith(SERVICE_ROW)) return undefined;
  let all: Record<string, string>;
  try {
    const packed = id.slice(SERVICE_ROW.length);
    all = Object.fromEntries(
      new URLSearchParams(atob(packed.replace(/-/g, '+').replace(/_/g, '/')))
    );
  } catch {
    return undefined;
  }
  const { region, ...row } = all;
  const number = (value?: string) => (value ? Number(value) : undefined);
  return {
    source: {
      ...row,
      genre: number(row.genre),
      minRating: number(row.minRating),
      since: number(row.since),
      until: number(row.until),
      company: number(row.company),
      originals: row.originals === 'true' || undefined,
      christmas: row.christmas === 'true' || undefined,
    } as Partial<NuvioServiceSource>,
    region: /^[A-Z]{2}$/.test(region ?? '') ? region : undefined,
  };
}
