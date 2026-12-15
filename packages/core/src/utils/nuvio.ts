import type {
  CatalogModification,
  NuvioFolder,
  UserData,
} from '../db/schemas.js';
import { nuvioFolderArt, nuvioServiceQuery } from './nuvio-services.js';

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
  const sourceOf = (
    source: NuvioFolder['sources'][number],
    region: string | undefined
  ) => {
    if ('service' in source) {
      const query = nuvioServiceQuery(source, region);
      // Nuvio asks TMDB for these itself, so they need no addon.
      return (
        query && {
          provider: 'tmdb',
          tmdbSourceType: 'DISCOVER',
          title: source.title,
          mediaType: query.mediaType.toUpperCase(),
          sortBy: query.sortBy,
          filters: query.filters,
        }
      );
    }
    const catalog = catalogs.get(keyOf(source));
    return (
      catalog && {
        provider: 'addon',
        addonId,
        // The type the manifest lists it under.
        type: catalog.overrideType ?? catalog.type,
        catalogId: catalog.id,
        genre: source.genre,
      }
    );
  };
  const folderOf = (folder: NuvioFolder, region: string | undefined) => {
    return {
      id: folder.id,
      title: folder.title,
      coverEmoji: folder.coverEmoji,
      ...nuvioFolderArt(folder, baseUrl),
      focusGifEnabled: folder.focusGifEnabled ?? true,
      heroVideoUrl: folder.heroVideoUrl,
      tileShape: folder.shape.toUpperCase(),
      hideTitle: folder.hideTitle ?? false,
      // The same row twice would be one too many for Nuvio's list of tabs.
      sources: [
        ...new Map(
          folder.sources
            .flatMap((source) => sourceOf(source, region) ?? [])
            .map((source) => [JSON.stringify(source), source] as const)
        ).values(),
      ],
    };
  };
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
