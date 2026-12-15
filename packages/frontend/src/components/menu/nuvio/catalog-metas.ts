import { useQuery } from '@tanstack/react-query';
import type { CatalogModification } from '@aiostreams/core';
import { useUserData } from '@/context/userData';

export interface PreviewMeta {
  id: string;
  name?: string;
  poster?: string;
  background?: string;
  logo?: string;
  description?: string;
  releaseInfo?: string | number;
  imdbRating?: string | number;
}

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
    queryKey: ['nuvio-preview', url],
    enabled: !!(uuid && encryptedPassword && enabled),
    staleTime,
    retry: false,
    queryFn: async ({ signal }): Promise<T> => {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return read(await response.json());
    },
  });
}

/** Until the first save there is nothing to ask, so the preview shows blanks. */
export function useCatalogMetas(
  catalog: CatalogModification | undefined,
  genre?: string
) {
  const type = encodeURIComponent(catalog?.overrideType ?? catalog?.type ?? '');
  const id = encodeURIComponent(catalog?.id ?? '');
  // The = has to stay as it is, or the genre is ignored.
  const extra = genre ? `/genre=${encodeURIComponent(genre)}` : '';
  return useSaved(
    `catalog/${type}/${id}${extra}.json`,
    !!catalog,
    (body): PreviewMeta[] => (body.metas ?? []).slice(0, 24)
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
