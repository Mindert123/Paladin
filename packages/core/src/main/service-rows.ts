import { HomeRows } from '../builtins/home-rows/index.js';
import { NuvioServiceSource } from '../db/schemas.js';
import type { Manifest, MetaPreview, UserData } from '../db/schemas.js';
import { TMDB_IMAGES, tmdbFor } from '../jellyfin/tmdb-titles.js';
import { hidesAnime } from '../utils/anime-sources.js';
import { CHRISTMAS } from '../utils/home-rows.js';
import {
  isForAnime,
  NUVIO_GENRES,
  nuvioService,
  nuvioServiceQuery,
  SERVICE_ROW,
  serviceRowId,
} from '../utils/nuvio-services.js';
import { hasPosterService } from '../utils/posters.js';
import { applyPosterModifications } from './catalog.js';
import { inHomeLanguage } from './localized-titles.js';
import { withOriginalTitles } from './original-titles.js';
import { withoutAnime } from './without-anime.js';

/** What TMDB has on a page. */
const PAGE = 20;

/**
 * Whether the rows of streaming services go through Paladin. Nuvio can ask TMDB
 * for them itself, but then no poster service gets to see them, and they are in
 * the language the app is set to.
 */
export const servesServiceRows = (userData: UserData): boolean =>
  (hasPosterService(userData) || !!userData.homeLanguage) &&
  !!tmdbFor(userData);

/**
 * The titles that fit a row of a service whose titles Paladin keeps itself, out
 * of everything it has, best known first.
 */
export function pickListed(
  titles: MetaPreview[],
  source: NuvioServiceSource
): MetaPreview[] {
  const { sort, genre, minRating = 0, since, until, christmas } = source;
  // Cinemeta has "Action" and "Adventure" apart, TMDB has series of both.
  const words = genre && NUVIO_GENRES[source.type][genre]?.split(' & ');
  const rating = (title: MetaPreview) => Number(title.imdbRating) || 0;
  const year = (title: MetaPreview) =>
    parseInt(String(title.releaseInfo), 10) || 0;
  const fitting = titles.filter(
    (title) =>
      (!words || words.some((word) => title.genres?.includes(word))) &&
      rating(title) >= minRating &&
      (!since || year(title) >= since) &&
      (!until || year(title) <= until) &&
      (!christmas || CHRISTMAS.test(`${title.name} ${title.description ?? ''}`))
  );
  if (sort === 'top') return fitting.sort((a, b) => rating(b) - rating(a));
  if (sort === 'new') return fitting.sort((a, b) => year(b) - year(a));
  return fitting;
}

/** Every row of a streaming service on the home screen, as the manifest has it. */
export function serviceRowCatalogs(userData: UserData): Manifest['catalogs'] {
  const all = servesServiceRows(userData);
  const rows = new Map<string, Manifest['catalogs'][number]>();
  for (const { folders, region } of userData.nuvioCollections ?? []) {
    for (const source of folders.flatMap((folder) => folder.sources)) {
      const service = 'service' in source && nuvioService(source.service);
      if (!service || !(all || service.listed)) continue;
      const id = serviceRowId(source, region);
      rows.set(id, {
        id,
        type: source.type === 'movie' ? 'movie' : 'series',
        name: source.title,
        pageSize: PAGE,
        extra: [
          // Only folders open these. Asking for a search and for something no
          // app has keeps them off the home screen, out of Discover and search.
          { name: 'search', isRequired: true },
          { name: 'folder', isRequired: true },
          { name: 'skip' },
        ],
      });
    }
  }
  return [...rows.values()];
}

/** The row an id stands for, which the id itself holds. */
export function parseServiceRow(id: string) {
  if (!id.startsWith(SERVICE_ROW)) return undefined;
  const { region, ...row } = Object.fromEntries(
    new URLSearchParams(
      Buffer.from(id.slice(SERVICE_ROW.length), 'base64url').toString()
    )
  );
  const number = (value?: string) => (value ? Number(value) : undefined);
  const { data } = NuvioServiceSource.safeParse({
    ...row,
    genre: number(row.genre),
    minRating: number(row.minRating),
    since: number(row.since),
    until: number(row.until),
    company: number(row.company),
    originals: row.originals === 'true' || undefined,
    christmas: row.christmas === 'true' || undefined,
  });
  return (
    data && {
      source: data,
      region: /^[A-Z]{2}$/.test(region ?? '') ? region : undefined,
    }
  );
}

/** The titles of a row, with the posters of the chosen service. */
export async function getServiceRow(
  userData: UserData,
  id: string,
  skip = 0
): Promise<MetaPreview[]> {
  const row = parseServiceRow(id);
  if (row && nuvioService(row.source.service)?.listed) {
    const { service, type } = row.source;
    const all = await HomeRows.titles(
      `${service}-${type === 'movie' ? 'movies' : 'series'}`
    );
    return applyPosterModifications(
      { userData, addons: [], manifests: {}, manifestUrl: '' },
      await inHomeLanguage(
        userData,
        pickListed(all, row.source).slice(skip, skip + PAGE)
      ),
      type === 'movie' ? 'movie' : 'series'
    );
  }
  const query =
    row && nuvioServiceQuery(row.source, row.region, hidesAnime(userData));
  const tmdb = tmdbFor(userData);
  if (!query || !tmdb) return [];
  const { filters, mediaType, sortBy } = query;
  const date =
    mediaType === 'movie' ? 'primary_release_date' : 'first_air_date';
  const params = {
    sort_by: sortBy,
    language: userData.homeLanguage,
    with_genres: filters.withGenres,
    [`${date}.gte`]: filters.releaseDateGte,
    [`${date}.lte`]: filters.releaseDateLte,
    with_original_language: filters.withOriginalLanguage,
    with_companies: filters.withCompanies,
    without_keywords: filters.withoutKeywords,
    'vote_average.gte': filters.voteAverageGte,
    'vote_count.gte': filters.voteCountGte,
    with_networks: filters.withNetworks,
    watch_region: filters.watchRegion,
    with_watch_providers: filters.withWatchProviders,
    with_watch_monetization_types:
      filters.withWatchProviders && 'flatrate|free|ads|rent|buy',
    // Up, so a page that came back a title short isn't asked for again.
    page: skip > 0 ? Math.ceil(skip / PAGE) + 1 : undefined,
  };
  const titles = await tmdb.discover(
    mediaType,
    Object.fromEntries(
      Object.entries(params).flatMap(([key, value]) =>
        value ? [[key, String(value)]] : []
      )
    )
  );
  const type = mediaType === 'movie' ? 'movie' : 'series';
  const image = (size: string, path?: string) =>
    path ? `${TMDB_IMAGES}${size}${path}` : undefined;
  const items = titles.map((title) => ({
    // The id Nuvio gives them too.
    id: `tmdb:${title.tmdbId}`,
    type,
    name: title.title,
    poster:
      image('w500', title.posterPath) ?? image('w780', title.backdropPath),
    background: image('w1280', title.backdropPath),
    description: title.overview,
    releaseInfo: title.date?.slice(0, 4),
    released: title.date && `${title.date}T00:00:00.000Z`,
    imdbRating: title.rating?.toFixed(1),
  }));
  return applyPosterModifications(
    { userData, addons: [], manifests: {}, manifestUrl: '' },
    // Not everything that is anime has the keyword.
    await withOriginalTitles(
      userData,
      isForAnime(row.source) ? items : await withoutAnime(userData, items)
    ),
    type
  );
}
