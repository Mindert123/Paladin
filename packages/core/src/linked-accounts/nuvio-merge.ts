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
 * The profile's collections with ours in our order, in the places they had, or
 * at the end when they had none. `pushed` are the ones we put there before:
 * those no longer in the layout go, and any others stay.
 */
export function mergeCollections(
  existing: readonly NuvioCollectionJson[],
  mine: readonly NuvioCollectionJson[],
  pushed: readonly string[]
): NuvioCollectionJson[] {
  const own = new Set(mine.map(({ id }) => id));
  const isOurs = ({ id }: NuvioCollectionJson) => own.has(id);
  const kept = existing.filter((c) => isOurs(c) || !pushed.includes(c.id));
  const queue = [...mine];
  const last = kept.findLastIndex(isOurs);
  return [
    ...kept.flatMap((collection, index) =>
      isOurs(collection)
        ? queue.splice(0, index === last ? queue.length : 1)
        : [collection]
    ),
    ...queue,
  ];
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

/**
 * Our rows from top to bottom, as Paladin's own preview shows them. `anchors`
 * has the `type/id` of the catalog a collection sits above.
 */
export function homeItems(
  collections: readonly NuvioCollectionJson[],
  manifests: readonly Pick<ResolvedManifest, 'manifest'>[],
  anchors: Record<string, string> = {}
): NuvioHomeItem[] {
  const shelves = (shown: (collection: NuvioCollectionJson) => boolean) =>
    collections.filter(shown).map((collection) => ({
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
  const keyOf = (row: NuvioHomeItem) => `${row.type}/${row.catalog_id}`;
  // Two variants can list the same catalog; a collection goes above the first.
  const firsts = new Map([...rows].reverse().map((row) => [keyOf(row), row]));
  return [
    ...shelves((c) => !!c.pinToTop),
    ...rows.flatMap((row) => [
      ...shelves(
        (c) =>
          !c.pinToTop &&
          anchors[c.id] === keyOf(row) &&
          firsts.get(keyOf(row)) === row
      ),
      row,
    ]),
    ...shelves((c) => !c.pinToTop && !firsts.has(anchors[c.id])),
  ];
}
