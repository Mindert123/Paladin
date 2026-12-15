import type {
  CatalogModification,
  NuvioCollection,
  UserData,
} from '../db/schemas.js';
import {
  NUVIO_SERVICE_ROWS,
  nuvioService,
  nuvioServiceCover,
  nuvioServiceFilters,
} from './nuvio-services.js';

type CatalogFields = Pick<
  UserData,
  'catalogModifications' | 'mergedCatalogs' | 'presets'
>;

const keyOf = (c: { id: string; type: string }) => `${c.type}/${c.id}`;

/** The catalogs the installed addon lists, which are the ones a folder can show. */
export function nuvioCatalogs(userData: CatalogFields): CatalogModification[] {
  const merged = new Set(
    (userData.mergedCatalogs ?? [])
      .filter((m) => m.enabled !== false)
      .flatMap((m) => m.catalogIds)
      .map((encoded) => {
        const params = new URLSearchParams(encoded);
        return keyOf({
          id: params.get('id') ?? '',
          type: params.get('type') ?? '',
        });
      })
  );
  const off = new Set(
    (userData.presets ?? []).filter((p) => !p.enabled).map((p) => p.instanceId)
  );
  return (userData.catalogModifications ?? []).filter(
    (c) =>
      c.enabled !== false &&
      // A folder has no search term to send.
      !c.onlyOnSearch &&
      // Nor anything else a catalog can require, besides a genre.
      (c.hideable !== false || !!c.genreRequired) &&
      !merged.has(keyOf(c)) &&
      // A catalog id starts with its preset's id plus a 4-character hash.
      !off.has(c.id.split('.')[0].slice(0, -4))
  );
}

/**
 * The collections in the JSON Nuvio imports. Sources the addon no longer lists
 * are left out, and so are the folders and collections that leaves empty.
 */
export function toNuvioJson(
  userData: CatalogFields & Pick<UserData, 'nuvioCollections'>,
  addonId: string,
  baseUrl: string
) {
  const catalogs = new Map(
    nuvioCatalogs(userData).map((c) => [keyOf(c), c] as const)
  );
  /** Nuvio asks TMDB for these itself, so they need no addon. */
  const serviceSources = (id: string | undefined, region?: string) => {
    const service = nuvioService(id);
    if (!service) return [];
    return NUVIO_SERVICE_ROWS.map((row) => ({
      provider: 'tmdb',
      tmdbSourceType: 'DISCOVER',
      title: row.title,
      mediaType: row.mediaType.toUpperCase(),
      sortBy: row.sortBy,
      filters: nuvioServiceFilters(service, row, region),
    }));
  };
  const folderOf = (
    folder: NuvioCollection['folders'][number],
    region?: string
  ) => ({
    id: folder.id,
    title: folder.title,
    coverImageUrl:
      folder.coverImageUrl ??
      (nuvioService(folder.service) &&
        baseUrl + nuvioServiceCover(folder.service!)),
    coverEmoji: folder.coverEmoji,
    focusGifUrl: folder.focusGifUrl,
    heroBackdropUrl: folder.heroBackdropUrl,
    tileShape: folder.shape.toUpperCase(),
    hideTitle: folder.hideTitle ?? false,
    sources: [
      ...serviceSources(folder.service, region),
      ...folder.sources.flatMap((source) => {
        const catalog = catalogs.get(keyOf(source));
        return catalog
          ? [
              {
                provider: 'addon',
                addonId,
                // The type the manifest lists it under.
                type: catalog.overrideType ?? catalog.type,
                catalogId: catalog.id,
                genre: source.genre,
              },
            ]
          : [];
      }),
    ],
  });
  return (userData.nuvioCollections ?? [])
    .map((collection) => ({
      id: collection.id,
      title: collection.title,
      backdropImageUrl: collection.backdropImageUrl,
      pinToTop: collection.pinToTop ?? false,
      focusGlowEnabled: collection.focusGlow ?? true,
      viewMode: collection.viewMode,
      showAllTab: collection.showAllTab ?? true,
      folders: collection.folders
        .map((folder) => folderOf(folder, collection.region))
        .filter((folder) => folder.sources.length),
    }))
    .filter((collection) => collection.folders.length);
}
