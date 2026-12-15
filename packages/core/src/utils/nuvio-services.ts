/** A streaming service Nuvio can list by itself, through TMDB. */
export interface NuvioService {
  id: string;
  name: string;
  /** TMDB watch provider ids. They differ per country, so any of them counts. */
  providers: number[];
  /** The countries it runs in, its own first. Everywhere when left out. */
  regions?: string[];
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
  { id: 'netflix', name: 'Netflix', providers: [8], preset: true },
  { id: 'prime', name: 'Prime Video', providers: [9, 119], preset: true },
  { id: 'disney', name: 'Disney+', providers: [337], preset: true },
  { id: 'hbomax', name: 'HBO Max', providers: [1899], regions: ['US', ...NUVIO_REGIONS.filter((r) => r !== 'CA')], preset: true },
  { id: 'appletv', name: 'Apple TV+', providers: [350], preset: true },
  { id: 'paramount', name: 'Paramount+', providers: [531, 2303, 2616], regions: ['US', 'AU', 'BR', 'CA', 'DE', 'FR', 'GB', 'IE', 'IT', 'MX'], preset: true },
  { id: 'hulu', name: 'Hulu', providers: [15], regions: ['US'], preset: true },
  { id: 'peacock', name: 'Peacock', providers: [386, 387], regions: ['US'], preset: true },
  { id: 'shudder', name: 'Shudder', providers: [99], regions: ['US', 'AU', 'CA', 'GB', 'IE'], preset: true },
  { id: 'crunchyroll', name: 'Crunchyroll', providers: [283], preset: true },
  { id: 'mgm', name: 'MGM+', providers: [34, 2141], regions: ['US', 'BE', 'BR', 'DE', 'DK', 'ES', 'GB', 'IE', 'IT', 'MX', 'NL', 'NO', 'PT'], preset: true },
  { id: 'discovery', name: 'Discovery+', providers: [520, 524, 584], regions: ['US', 'BR', 'CA', 'DE', 'GB', 'IE', 'IT'], preset: true },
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
  { id: 'channel4', name: 'Channel 4', providers: [103], regions: ['GB', 'IE'] },
  { id: 'now', name: 'NOW', providers: [39], regions: ['GB', 'IE', 'IT'] },
  { id: 'rtl', name: 'RTL+', providers: [2750], regions: ['DE'] },
  { id: 'joyn', name: 'Joyn', providers: [304, 421], regions: ['DE'] },
  { id: 'amc', name: 'AMC+', providers: [526], regions: ['US', 'AU', 'CA'] },
  { id: 'starz', name: 'Starz', providers: [43], regions: ['US'] },
  { id: 'britbox', name: 'BritBox', providers: [151], regions: ['US', 'AU', 'CA', 'DK', 'NO', 'SE'] },
  { id: 'criterion', name: 'Criterion Channel', providers: [258], regions: ['US', 'CA'] },
  { id: 'tubi', name: 'Tubi', providers: [73], regions: ['US', 'AU', 'CA', 'GB', 'MX'] },
  { id: 'crave', name: 'Crave', providers: [230], regions: ['CA'] },
  { id: 'stan', name: 'Stan', providers: [21], regions: ['AU'] },
];

export interface NuvioServiceRow {
  id: string;
  title: string;
  mediaType: 'movie' | 'tv';
  sortBy: string;
  withGenres?: string;
  voteCountGte?: number;
}

const POPULAR = 'popularity.desc';

/** What a service's folder holds. Genres are TMDB's ids. */
// prettier-ignore
export const NUVIO_SERVICE_ROWS: NuvioServiceRow[] = [
  { id: 'movies', title: 'Movies', mediaType: 'movie', sortBy: POPULAR },
  { id: 'series', title: 'Series', mediaType: 'tv', sortBy: POPULAR },
  // A few votes weed out entries nobody has seen yet.
  { id: 'new-movies', title: 'Latest movies', mediaType: 'movie', sortBy: 'primary_release_date.desc', voteCountGte: 3 },
  { id: 'new-series', title: 'Latest series', mediaType: 'tv', sortBy: 'first_air_date.desc', voteCountGte: 3 },
  { id: 'action', title: 'Action movies', mediaType: 'movie', sortBy: POPULAR, withGenres: '28' },
  { id: 'comedy', title: 'Comedy movies', mediaType: 'movie', sortBy: POPULAR, withGenres: '35' },
  { id: 'drama', title: 'Drama series', mediaType: 'tv', sortBy: POPULAR, withGenres: '18' },
  { id: 'crime', title: 'Crime series', mediaType: 'tv', sortBy: POPULAR, withGenres: '80' },
];

export const nuvioService = (id: string | undefined) =>
  NUVIO_SERVICES.find((service) => service.id === id);

/** The country a service's titles are listed for: the one asked for, or its own. */
export function nuvioServiceRegion(
  { regions }: NuvioService,
  region = 'US'
): string {
  return !regions || regions.includes(region) ? region : regions[0];
}

/** Where the server has the cover made for a service. */
export const nuvioServiceCover = (id: string) => `/assets/nuvio/${id}.png`;

/** The same filters Nuvio applies, as it takes them in a collection. */
export function nuvioServiceFilters(
  service: NuvioService,
  row: NuvioServiceRow,
  region: string | undefined
) {
  return {
    withGenres: row.withGenres,
    voteCountGte: row.voteCountGte,
    watchRegion: nuvioServiceRegion(service, region),
    withWatchProviders: service.providers.join('|'),
  };
}
