import type {
  CatalogModification,
  HomeLayout,
  MergedCatalog,
  SavedHomeLayout,
  UserData,
} from '@aiostreams/core';
import {
  HOME_ROWS_PRESET,
  homeRow,
  isOwnRow,
} from '../../../core/src/utils/home-rows';
import {
  fromHomeEntries,
  homeEntries,
  isCollection,
  nuvioCatalogs,
  type HomeEntry,
} from '../../../core/src/utils/nuvio';
import {
  catalogKey,
  presetOf,
} from '../components/menu/addons/_components/catalog-order';
import { encodeMergeSource } from '../components/menu/addons/_components/merged-catalogs';
import {
  hideFromHome,
  isMerged,
  onHome,
} from '../components/menu/addons/_components/sortable-catalog-item';
import { newId, type Layout } from '../components/menu/nuvio/layouts';
import { MAX_COLLECTIONS, rowsIn, withLayout, withRows } from './guided-setup';
import { withHomeLanguage } from './home-language';

type Ref = Pick<CatalogModification, 'id' | 'type'>;

const sourcesOf = ({ catalogIds }: MergedCatalog): Ref[] =>
  catalogIds.map((encoded) => {
    const source = new URLSearchParams(encoded);
    return { id: source.get('id') ?? '', type: source.get('type') ?? '' };
  });
const shownIn = (data: UserData) =>
  new Set(nuvioCatalogs(data).filter(onHome).map(catalogKey));

/** The home screen of a setup, without anything else of it. */
export function layoutOf(data: UserData): HomeLayout {
  const shown = shownIn(data);
  const merged = (data.mergedCatalogs ?? []).filter((m) =>
    shown.has(catalogKey(m))
  );
  // Folders and merged catalogs can show what isn't on the home screen itself.
  const needed = new Set([
    ...shown,
    ...merged.flatMap(sourcesOf).map(catalogKey),
    ...(data.nuvioCollections ?? []).flatMap((c) =>
      c.folders.flatMap((f) =>
        f.sources.flatMap((s) => ('service' in s ? [] : catalogKey(s)))
      )
    ),
  ]);
  const entries = homeEntries(data).filter(
    (e) => isCollection(e) || needed.has(catalogKey(e))
  );
  const catalogs = entries.filter(
    (e): e is CatalogModification => !isCollection(e)
  );
  const used = new Set(catalogs.map((c) => presetOf(c.id)));
  const ofRows = new Set(
    data.presets
      .filter((p) => p.type === HOME_ROWS_PRESET)
      .map((p) => p.instanceId)
  );
  const rows = new Set(
    catalogs
      .filter((c) => ofRows.has(presetOf(c.id)))
      .map((c) => c.id.slice(c.id.indexOf('.') + 1))
  );
  return {
    entries,
    merged,
    rows: rowsIn(data).filter((r) => rows.has(homeRow(r)?.id ?? '')),
    addons: Object.fromEntries(
      data.presets
        .filter((p) => used.has(p.instanceId))
        .map(({ instanceId, type, options }) => [
          instanceId,
          { type, name: String(options.name ?? type).slice(0, 200) },
        ])
    ),
  };
}

/**
 * A setup with that home screen: in place of its own, or below it. What comes
 * from an addon the setup lacks is left out, and `missing` has their names.
 */
export function withSavedLayout(
  prev: UserData,
  layout: HomeLayout,
  settings: Parameters<typeof withRows>[2],
  { keep = false, language = prev.homeLanguage } = {}
): { data: UserData; missing: string[] } {
  const before = rowsIn(prev);
  // By the id, as both can have another version of something made by hand.
  const rows = new Map(
    [...(keep ? before : before.filter(isOwnRow)), ...layout.rows].map(
      (row) => [homeRow(row)?.id, row]
    )
  );
  const home =
    layout.rows.length > 0
      ? withRows(prev, [...rows.values()], settings)
      : undefined;
  const presets = home?.presets ?? prev.presets;

  const missing = new Set<string>();
  const here = new Map<string, string>();
  for (const [id, { type, name }] of Object.entries(layout.addons)) {
    const same = presets.filter((p) => p.type === type && p.enabled);
    const addon =
      same.find((p) => p.instanceId === id) ??
      same.find((p) => p.options.name === name) ??
      same[0];
    if (addon) here.set(id, addon.instanceId);
    else missing.add(name);
  }
  const moved = <T extends Ref>(c: T): T[] => {
    if (isMerged(c)) return [c];
    const was = presetOf(c.id);
    const now = here.get(was);
    return now ? [{ ...c, id: now + c.id.slice(was.length) }] : [];
  };

  const merged = layout.merged.flatMap((m) => {
    const catalogIds = sourcesOf(m).flatMap(moved).map(encodeMergeSource);
    return catalogIds.length ? [{ ...m, catalogIds }] : [];
  });
  const isThere = new Set(merged.map((m) => m.id));
  const shown = shownIn(prev);
  const incoming = layout.entries.flatMap((entry): HomeEntry[] =>
    isCollection(entry)
      ? [
          {
            ...entry,
            id: newId(),
            folders: entry.folders.map((folder) => ({
              ...folder,
              sources: folder.sources.flatMap(
                (source): typeof folder.sources =>
                  'service' in source ? [source] : moved(source)
              ),
            })),
          },
        ]
      : moved(entry).filter(
          (c) =>
            (!isMerged(c) || isThere.has(c.id)) &&
            // What is on the home screen stays where it is.
            !(keep && shown.has(catalogKey(c)))
        )
  );
  const taken = new Set(
    incoming.flatMap((e) => (isCollection(e) ? [] : catalogKey(e)))
  );
  const kept = new Set(home?.listed.map(catalogKey));
  const rest = homeEntries(prev).flatMap((entry): HomeEntry[] => {
    if (isCollection(entry)) return keep ? [entry] : [];
    if (
      taken.has(catalogKey(entry)) ||
      // A row the addon no longer has.
      (home &&
        presetOf(entry.id) === home.instanceId &&
        !kept.has(catalogKey(entry)))
    )
      return [];
    return [keep || !onHome(entry) ? entry : hideFromHome(entry)];
  });

  const all = keep ? [...rest, ...incoming] : [...incoming, ...rest];
  const catalogs = all.filter(
    (e): e is CatalogModification => !isCollection(e)
  );
  const next: UserData = {
    ...prev,
    presets,
    mergedCatalogs: [
      ...(prev.mergedCatalogs ?? []).filter((m) => !isThere.has(m.id)),
      ...merged,
    ],
    catalogModifications: catalogs,
  };
  const on = shownIn(next);
  let room = MAX_COLLECTIONS;
  return {
    data: withHomeLanguage(
      {
        ...next,
        ...fromHomeEntries(
          all.filter((e) => !isCollection(e) || room-- > 0),
          (c) => on.has(catalogKey(c))
        ),
      },
      language
    ),
    missing: [...missing],
  };
}

/** Someone's own, a ready-made one, or one by an AI service. */
export type AnyLayout = Layout | SavedHomeLayout;

export const withAnyLayout = (
  prev: UserData,
  layout: AnyLayout,
  region: string,
  settings: Parameters<typeof withRows>[2],
  options: { keep?: boolean; language?: string }
): ReturnType<typeof withSavedLayout> =>
  'layout' in layout
    ? withSavedLayout(prev, layout.layout, settings, options)
    : {
        data: withLayout(prev, layout, region, settings, options),
        missing: [],
      };
