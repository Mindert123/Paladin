import { addonUrlKey } from './matching.js';
import type { PushOutcome, ResolvedManifest } from './types.js';

/**
 * What a Nuvio profile holds once ours is in it. Nuvio replaces a whole list
 * at a time, so whatever these leave out is gone there.
 */

export interface NuvioAddonRow {
  url: string;
  name?: string | null;
  enabled?: boolean;
  sort_order?: number;
}

/** As Nuvio imports it. Only what this file reads is spelled out. */
export interface NuvioCollectionJson {
  id: string;
  pinToTop?: boolean;
  [key: string]: unknown;
}

export interface NuvioHomeItem {
  addon_id: string;
  type: string;
  catalog_id: string;
  enabled?: boolean;
  order?: number;
  custom_title?: string;
  is_collection?: boolean;
  collection_id?: string;
}

/**
 * One configuration keeps one address apart from the password in it, which is
 * minted anew, and the host, which changes when Paladin moves.
 */
export function addonKey(url: string): string {
  const own = /\/stremio\/([0-9a-f-]{36})\/[^/]+((?:\/v\/[^/?]+)?)/i.exec(url);
  return own ? `${own[1]}${own[2]}`.toLowerCase() : addonUrlKey(url);
}

/** The profile's addons with ours in place, or added at the end. */
export function mergeAddons(
  rows: readonly NuvioAddonRow[],
  mine: readonly Pick<NuvioAddonRow, 'url' | 'name'>[]
): { addons: NuvioAddonRow[]; outcomes: PushOutcome[] } {
  const ours = new Map(mine.map((addon) => [addonKey(addon.url), addon]));
  const placed = new Set<string>();
  const addons: NuvioAddonRow[] = [];
  for (const row of rows) {
    const key = addonKey(row.url);
    const own = ours.get(key);
    // An older address of the same addon would show the user two of it.
    if (own && placed.has(key)) continue;
    if (own) placed.add(key);
    addons.push({
      url: own?.url ?? row.url,
      ...(row.name ? { name: row.name } : {}),
      enabled: row.enabled ?? true,
    });
  }
  const outcomes = [...ours].map(([key, { url, name }]): PushOutcome => {
    if (placed.has(key)) return { url, status: 'refreshed' };
    addons.push({ url, name, enabled: true });
    return { url, status: 'installed' };
  });
  return {
    addons: addons.map((addon, sort_order) => ({ ...addon, sort_order })),
    outcomes,
  };
}

/**
 * The profile's collections with ours updated where they are and new ones at
 * the end. `pushed` are the ones we put there before: those no longer in the
 * layout go, and any others stay.
 */
export function mergeCollections(
  existing: readonly NuvioCollectionJson[],
  mine: readonly NuvioCollectionJson[],
  pushed: readonly string[]
): NuvioCollectionJson[] {
  const left = new Map(mine.map((collection) => [collection.id, collection]));
  const kept = existing.flatMap((collection) => {
    const update = left.get(collection.id);
    left.delete(collection.id);
    if (update) return [update];
    return pushed.includes(collection.id) ? [] : [collection];
  });
  return [...kept, ...left.values()];
}

const homeKey = (item: NuvioHomeItem) =>
  item.is_collection
    ? `collection/${item.collection_id}`
    : `${item.addon_id}/${item.type}/${item.catalog_id}`;

/**
 * Puts our rows in our order. They take the places they already had among the
 * rows of other addons, or the top when they had none.
 */
export function mergeHomeOrder(
  existing: readonly NuvioHomeItem[],
  mine: readonly NuvioHomeItem[],
  isOurs: (item: NuvioHomeItem) => boolean
): NuvioHomeItem[] {
  const sorted = [...existing].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const before = new Map(sorted.map((item) => [homeKey(item), item]));
  // Hidden rows and own titles were set in Nuvio, so they stay.
  const queue = mine.map((item) => ({ ...item, ...before.get(homeKey(item)) }));
  const last = sorted.findLastIndex(isOurs);
  const result = last < 0 ? queue.splice(0) : [];
  sorted.forEach((item, index) => {
    if (!isOurs(item)) result.push(item);
    else result.push(...queue.splice(0, index === last ? queue.length : 1));
  });
  return result.map((item, order) => ({ ...item, order }));
}

/** Our rows from top to bottom, as Paladin's own preview shows them. */
export function homeItems(
  collections: readonly NuvioCollectionJson[],
  manifests: readonly Pick<ResolvedManifest, 'manifest'>[]
): NuvioHomeItem[] {
  const shelves = (pinned: boolean) =>
    collections
      .filter((collection) => !!collection.pinToTop === pinned)
      .map((collection) => ({
        addon_id: '',
        type: '',
        catalog_id: '',
        enabled: true,
        custom_title: '',
        is_collection: true,
        collection_id: collection.id,
      }));
  const rows = manifests.flatMap(({ manifest }) =>
    ((manifest.catalogs ?? []) as any[])
      .filter(
        (catalog) =>
          !catalog.extra?.some(
            (extra: any) => extra.name === 'search' && extra.isRequired
          )
      )
      .map((catalog) => ({
        addon_id: String(manifest.id),
        type: String(catalog.type),
        catalog_id: String(catalog.id),
        enabled: true,
        custom_title: '',
        is_collection: false,
        collection_id: '',
      }))
  );
  return [...shelves(true), ...rows, ...shelves(false)];
}
