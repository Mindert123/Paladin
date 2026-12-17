import { useQuery } from '@tanstack/react-query';
import type {
  CatalogModification,
  NuvioFolder,
  NuvioKeptSource,
} from '@aiostreams/core';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { catalogKey } from '../addons/_components/catalog-order';
import {
  nuvioService,
  serviceRowId,
} from '../../../../../core/src/utils/nuvio-services';

export interface PreviewMeta {
  id: string;
  name?: string;
  poster?: string;
  posterShape?: string;
  background?: string;
  logo?: string;
  description?: string;
  releaseInfo?: string | number;
  imdbRating?: string | number;
  type?: string;
  genres?: string[];
  runtime?: string;
}

/** What the preview read, which a save makes out of date. */
export const PREVIEW_QUERY_ROOT = ['nuvio-preview'];

/** Reads from the saved configuration, the way Nuvio does. */
function useSaved<T>(
  path: string,
  enabled: boolean,
  read: (body: any) => T,
  staleTime = 10 * 60 * 1000
) {
  const { uuid, encryptedPassword } = useUserData();
  const url = `/stremio/${uuid}/${encodeURIComponent(encryptedPassword ?? '')}/${path}`;
  return useQuery({
    queryKey: [...PREVIEW_QUERY_ROOT, url],
    enabled: !!(uuid && encryptedPassword && enabled),
    staleTime,
    // A folder asks for all its rows at once, so a few in a row hit the limit.
    retry: (count, error) => count < 3 && error.message === 'HTTP 429',
    retryDelay: 5000,
    queryFn: async ({ signal }): Promise<T> => {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return read(await response.json());
    },
  });
}

/** One row of titles: a catalog of this addon, or a streaming service's. */
export interface Source {
  title: string;
  /** Where the saved configuration answers for it. Empty when only Nuvio can. */
  path: string;
}

export function catalogSource(
  catalog: CatalogModification,
  genre?: string
): Source {
  const type = encodeURIComponent(catalog.overrideType ?? catalog.type);
  const id = encodeURIComponent(catalog.id);
  // The = has to stay as it is, or the genre is ignored.
  const extra = genre ? `/genre=${encodeURIComponent(genre)}` : '';
  return {
    title: [catalog.name ?? catalog.id, genre].filter(Boolean).join(' · '),
    path: `catalog/${type}/${id}${extra}.json`,
  };
}

/** What to call a row of which Paladin only has what Nuvio noted. */
export const keptName = ({
  title,
  catalogId,
  genre,
}: NuvioKeptSource['kept']) =>
  [title || catalogId?.split(/[.:/]/).filter(Boolean).at(-1) || 'Row', genre]
    .filter(Boolean)
    .join(' · ');

/** What a folder shows, in order and without doubles, as Nuvio gets it. */
export function sourcesOf(
  folder: NuvioFolder,
  region: string | undefined,
  catalogs: CatalogModification[]
): Source[] {
  const sources = folder.sources.flatMap((source): Source[] => {
    if ('kept' in source) return [{ title: keptName(source.kept), path: '' }];
    if ('service' in source) {
      if (!nuvioService(source.service)) return [];
      const type = source.type === 'movie' ? 'movie' : 'series';
      const path = `catalog/${type}/${serviceRowId(source, region)}.json`;
      return [{ title: source.title, path }];
    }
    const key = catalogKey(source);
    const catalog = catalogs.find((c) => catalogKey(c) === key);
    return catalog ? [catalogSource(catalog, source.genre)] : [];
  });
  return [...new Map(sources.map((s) => [s.path || s.title, s])).values()];
}

/** Width to height of a folder's tile. */
export const ratioOf = (shape: NuvioFolder['shape']) =>
  shape === 'landscape' ? 16 / 9 : shape === 'square' ? 1 : 0.675;

/** Whether there is a TMDB key, of this configuration or of the server. */
export function useHasTmdb() {
  const { userData } = useUserData();
  const { status } = useStatus();
  const server = status?.settings?.metadata?.tmdb;
  return !!(
    userData.tmdbApiKey ||
    userData.tmdbAccessToken ||
    server?.apiKey ||
    server?.accessToken
  );
}

/** Until the first save there is nothing to ask, so the preview shows blanks. */
export function useMetas(source: Source | undefined) {
  return useSaved(source?.path ?? '', !!source?.path, (body): PreviewMeta[] =>
    (body.metas ?? [])
      // What the saved configuration says of an addon that is not saved yet.
      .filter((m: PreviewMeta) => m.description !== 'Addon not found')
      .slice(0, 24)
  );
}

/** The genres each catalog offers, by catalog id and listed type. */
export function useGenres() {
  const read = (body: any) => {
    const genres = new Map<string, string[]>();
    for (const catalog of body.catalogs ?? []) {
      const options = catalog.extra?.find(
        (e: { name: string }) => e.name === 'genre'
      )?.options;
      genres.set(
        `${catalog.type}/${catalog.id}`,
        // "None" is how a catalog kept off the home screen offers no genre.
        (options ?? []).filter((o: unknown) => o && o !== 'None')
      );
    }
    return genres;
  };
  // Saving can change what it lists, so it is asked for again each time.
  return useSaved('manifest.json', true, read, 0).data;
}
