import { NuvioServiceSource } from '../db/schemas.js';
import type { Manifest, MetaPreview, UserData } from '../db/schemas.js';
import { TMDB_IMAGES, tmdbFor } from '../jellyfin/tmdb-titles.js';
import {
  nuvioService,
  nuvioServiceQuery,
  SERVICE_ROW,
  serviceRowId,
} from '../utils/nuvio-services.js';
import { hasPosterService } from '../utils/posters.js';
import { applyPosterModifications } from './catalog.js';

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

/** Every row of a streaming service on the home screen, as the manifest has it. */
export function serviceRowCatalogs(userData: UserData): Manifest['catalogs'] {
  if (!servesServiceRows(userData)) return [];
  const rows = new Map<string, Manifest['catalogs'][number]>();
  for (const { folders, region } of userData.nuvioCollections ?? []) {
    for (const source of folders.flatMap((folder) => folder.sources)) {
      if (!('service' in source) || !nuvioService(source.service)) continue;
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
  const query = row && nuvioServiceQuery(row.source, row.region);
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
  return applyPosterModifications(
    { userData, addons: [], manifests: {}, manifestUrl: '' },
    titles.map((title) => ({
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
    })),
    type
  );
}
