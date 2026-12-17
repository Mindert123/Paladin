import type {
  CatalogModification,
  NuvioCollection,
  NuvioFolder,
  NuvioKeptSource,
  NuvioServiceSource,
  UserData,
} from '../db/schemas.js';
import { hidesAnime } from './anime-sources.js';
import {
  nuvioFolderArt,
  nuvioService,
  nuvioServiceQuery,
  serviceRowId,
  unpackServiceRow,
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

/** Something on the home screen: a row of folders, or a catalog. */
export type HomeEntry = NuvioCollection | CatalogModification;

export const isCollection = (entry: HomeEntry): entry is NuvioCollection =>
  'folders' in entry;

const anchorOf = (c: { id: string; type: string }) => `${c.id}-${c.type}`;

/** The home screen from top to bottom. */
export function homeEntries(
  userData: Pick<UserData, 'nuvioCollections' | 'catalogModifications'>
): HomeEntry[] {
  const collections = userData.nuvioCollections ?? [];
  const catalogs = userData.catalogModifications ?? [];
  const anchors = new Set(catalogs.map(anchorOf));
  const loose = collections.filter((c) => !c.pinToTop);
  return [
    ...collections.filter((c) => c.pinToTop),
    ...catalogs.flatMap((catalog) => [
      ...loose.filter((c) => c.before === anchorOf(catalog)),
      catalog,
    ]),
    ...loose.filter((c) => !c.before || !anchors.has(c.before)),
  ];
}

/**
 * Writes the home screen back. Collections above the first catalog are pinned,
 * as that also keeps them above the rows of other addons.
 */
export function fromHomeEntries(
  entries: readonly HomeEntry[],
  onHome: (catalog: CatalogModification) => boolean
): Pick<UserData, 'nuvioCollections' | 'catalogModifications'> {
  const first = entries.findIndex((e) => !isCollection(e) && onHome(e));
  const collections = entries.flatMap((entry, index) => {
    if (!isCollection(entry)) return [];
    const pinned =
      first < 0
        ? entries.some((e) => isCollection(e) && e.pinToTop)
        : index < first;
    const next = entries
      .slice(index)
      .find((e): e is CatalogModification => !isCollection(e));
    const { pinToTop: _, before: __, ...collection } = entry;
    return [
      {
        ...collection,
        ...(pinned
          ? { pinToTop: true }
          : next
            ? { before: anchorOf(next) }
            : {}),
      },
    ];
  });
  return {
    nuvioCollections: collections.length ? collections : undefined,
    catalogModifications: entries.filter(
      (e): e is CatalogModification => !isCollection(e)
    ),
  };
}

/** `type/id` of the listed catalog each collection sits above, by collection. */
export function homeAnchors(
  userData: CatalogFields & Pick<UserData, 'nuvioCollections'>
): Record<string, string> {
  const listed = new Map(nuvioCatalogs(userData).map((c) => [anchorOf(c), c]));
  const anchors: Record<string, string> = {};
  let next: string | undefined;
  for (const entry of homeEntries(userData).reverse()) {
    if (isCollection(entry)) {
      if (next && !entry.pinToTop) anchors[entry.id] = next;
    } else {
      const catalog = listed.get(anchorOf(entry));
      if (catalog)
        next = keyOf({
          id: catalog.id,
          type: catalog.overrideType ?? catalog.type,
        });
    }
  }
  return anchors;
}

/**
 * The collections in the JSON Nuvio imports. Sources the addon no longer lists
 * are left out, and so are the folders and collections that leaves empty.
 * `serveRows` makes the addon answer for streaming services, instead of TMDB.
 */
export function toNuvioJson(
  userData: CatalogFields &
    Pick<UserData, 'excludeAnime' | 'homeLanguage' | 'nuvioCollections'>,
  addonId: string,
  baseUrl: string,
  serveRows = false
) {
  const catalogs = new Map(
    nuvioCatalogs(userData).map((c) => [keyOf(c), c] as const)
  );
  const sourceOf = (
    source: NuvioFolder['sources'][number],
    region: string | undefined
  ) => {
    if ('kept' in source) return source.kept;
    if ('service' in source) {
      const query = nuvioServiceQuery(source, region, hidesAnime(userData));
      if (query && (serveRows || nuvioService(source.service)?.listed)) {
        return {
          provider: 'addon',
          addonId,
          type: source.type === 'movie' ? 'movie' : 'series',
          catalogId: serviceRowId(source, region),
        };
      }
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
      ...nuvioFolderArt(folder, userData.homeLanguage, baseUrl),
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

const SHAPES: Record<string, NuvioFolder['shape']> = {
  POSTER: 'poster',
  LANDSCAPE: 'landscape',
  WIDE: 'landscape',
};
const VIEW_MODES = ['TABBED_GRID', 'ROWS', 'FOLLOW_LAYOUT'] as const;
/** What Nuvio has on a source, whatever it is of. */
const KEPT = [
  ...['title', 'addonId', 'type', 'catalogId', 'genre', 'tmdbSourceType'],
  ...['tmdbId', 'traktListId', 'mediaType', 'sortBy', 'sortHow'],
];

/**
 * Collections that Nuvio or another addon exported, to change here. What this
 * setup can show itself becomes one of its own catalogs; anything else is kept
 * as it was. Throws when the JSON isn't of collections.
 */
export function fromNuvioJson(
  json: unknown,
  userData: CatalogFields
): NuvioCollection[] {
  const catalogs = new Map(
    nuvioCatalogs(userData).map((c) => [
      keyOf({ id: c.id, type: c.overrideType ?? c.type }),
      c,
    ])
  );
  const isObject = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);
  const listOf = (value: unknown, most: number) =>
    (Array.isArray(value) ? value : []).filter(isObject).slice(0, most);
  const text = (value: unknown, most: number) =>
    typeof value === 'string'
      ? value.trim().slice(0, most) || undefined
      : undefined;
  const image = (value: unknown) => {
    const url = typeof value === 'string' ? value.trim() : '';
    return url.length <= 2048 && /^https?:\/\/[^\s/]+/i.test(url)
      ? url
      : undefined;
  };

  const collectionOf = (c: Record<string, unknown>): NuvioCollection => {
    let region: string | undefined;
    const sourceOf = (
      s: Record<string, unknown>
    ): NuvioFolder['sources'][number][] => {
      const provider = String(s.provider ?? 'addon').toLowerCase();
      if (provider !== 'addon' && provider !== 'tmdb' && provider !== 'trakt')
        return [];
      if (provider === 'addon') {
        const id = String(s.catalogId ?? '');
        const row = unpackServiceRow(id);
        const { service, title, type, sort } = row?.source ?? {};
        if (row && nuvioService(service) && title && type && sort) {
          region ??= row.region;
          return [row.source as NuvioServiceSource];
        }
        const own = catalogs.get(keyOf({ id, type: String(s.type) }));
        if (own)
          return [{ id: own.id, type: own.type, genre: text(s.genre, 100) }];
        if (!id || !s.addonId || !s.type || id.length > 2000) return [];
      }
      const isValue = (value: unknown) =>
        typeof value === 'number' ||
        (typeof value === 'string' && !!value && value.length <= 2000);
      const kept: Record<string, unknown> = { provider };
      for (const key of KEPT) if (isValue(s[key])) kept[key] = s[key];
      if (isObject(s.filters))
        kept.filters = Object.fromEntries(
          Object.entries(s.filters).filter(([, value]) => isValue(value))
        );
      return [{ kept: kept as NuvioKeptSource['kept'] }];
    };
    const folders = listOf(c.folders, 100).map((f): NuvioFolder => {
      const title = text(f.title, 100) ?? 'Folder';
      return {
        id: text(f.id, 64) ?? title.slice(0, 64),
        title,
        shape: SHAPES[String(f.tileShape).toUpperCase()] ?? 'square',
        coverImageUrl: image(f.coverImageUrl),
        coverEmoji: text(f.coverEmoji, 16),
        focusGifUrl: image(f.focusGifUrl),
        focusGifEnabled: f.focusGifEnabled === false ? false : undefined,
        heroBackdropUrl: image(f.heroBackdropUrl),
        heroVideoUrl: image(f.heroVideoUrl),
        titleLogoUrl: image(f.titleLogoUrl),
        hideTitle: f.hideTitle === true || undefined,
        // Before it had other sources, Nuvio called them catalogs.
        sources: listOf(f.sources ?? f.catalogSources, 50).flatMap(sourceOf),
      };
    });
    const title = text(c.title, 100) ?? 'Collection';
    return {
      id: text(c.id, 64) ?? title.slice(0, 64),
      title,
      backdropImageUrl: image(c.backdropImageUrl),
      pinToTop: c.pinToTop === true || undefined,
      focusGlow: c.focusGlowEnabled === false ? false : undefined,
      viewMode: VIEW_MODES.find((m) => m === c.viewMode) ?? 'TABBED_GRID',
      showAllTab: c.showAllTab === false ? false : undefined,
      region,
      folders,
    };
  };
  const all = isObject(json) ? (json.collections ?? [json]) : json;
  const found = listOf(all, 50).filter((c) => Array.isArray(c.folders));
  if (!found.length) throw new Error('There are no collections in this.');
  return [
    ...new Map(found.map(collectionOf).map((c) => [c.id, c] as const)).values(),
  ];
}
