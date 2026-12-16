import type { NuvioCollection, NuvioFolder, UserData } from '@aiostreams/core';
import {
  HOME_NAME_LANGUAGES,
  homeName,
} from '../../../core/src/utils/home-names';
import { HOME_ROWS_PRESET, homeRow } from '../../../core/src/utils/home-rows';
import {
  NUVIO_SERVICES,
  NUVIO_THEMES,
  nuvioServiceRows,
  nuvioTheme,
  nuvioThemeRows,
} from '../../../core/src/utils/nuvio-services';
import { presetOf } from '../components/menu/addons/_components/catalog-order';
import { LAYOUTS } from '../components/menu/nuvio/layouts';

/** What each of these is called in any language, with its English name. */
const inAny = (names: Iterable<string>) => {
  const english = new Map<string, string>();
  for (const name of names)
    for (const language of ['en', ...HOME_NAME_LANGUAGES]) {
      const shown = homeName(name, language);
      if (!english.has(shown)) english.set(shown, name);
    }
  return english;
};

let names: Record<'collections' | 'rows', Map<string, string>> | undefined;
const ownNames = () =>
  (names ??= {
    collections: inAny(
      LAYOUTS.flatMap((l) => l.rows('US')).map(({ title }) => title)
    ),
    rows: inAny(
      [
        ...NUVIO_THEMES.flatMap(nuvioThemeRows),
        ...NUVIO_SERVICES.flatMap(nuvioServiceRows),
      ].map(({ title }) => title)
    ),
  });

/** A folder just made, with the names of its rows in a language. */
export const folderIn = (
  folder: NuvioFolder,
  language: string | undefined
): NuvioFolder => ({
  ...folder,
  sources: folder.sources.map((source) =>
    'service' in source
      ? { ...source, title: homeName(source.title, language) }
      : source
  ),
});

/**
 * The home screen in a language: what its titles are in, and the names Paladin
 * gave to rows, collections and folders. Names someone made up stay.
 */
export function withHomeLanguage<
  T extends Pick<
    UserData,
    'catalogModifications' | 'homeLanguage' | 'nuvioCollections' | 'presets'
  >,
>(data: T, language = 'en'): T {
  const { collections, rows } = ownNames();
  // Only when it still has a name Paladin gave it, in whatever language.
  const called = (name: string, english = '') =>
    inAny([english]).has(name) ? homeName(english, language) : name;
  const addons = new Set(
    data.presets
      .filter((p) => p.type === HOME_ROWS_PRESET)
      .map((p) => p.instanceId)
  );
  const collection = (c: NuvioCollection): NuvioCollection => ({
    ...c,
    title: called(c.title, collections.get(c.title)),
    folders: c.folders.map((folder) => ({
      ...folder,
      title: called(folder.title, nuvioTheme(folder.service)?.name),
      sources: folder.sources.map((source) =>
        'service' in source
          ? { ...source, title: called(source.title, rows.get(source.title)) }
          : source
      ),
    })),
  });
  return {
    ...data,
    homeLanguage: language === 'en' ? undefined : language,
    nuvioCollections: data.nuvioCollections?.map(collection),
    catalogModifications: data.catalogModifications?.map((m) => {
      const row = addons.has(presetOf(m.id))
        ? homeRow(m.id.slice(m.id.indexOf('.') + 1))
        : undefined;
      return row ? { ...m, name: called(m.name ?? row.name, row.name) } : m;
    }),
  };
}
