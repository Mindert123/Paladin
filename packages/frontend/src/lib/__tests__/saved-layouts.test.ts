import type { StatusResponse, UserData } from '@aiostreams/core';
import { describe, expect, it } from 'vitest';
import {
  homeRow,
  ownRowEntry,
  type HomeRow,
} from '../../../../core/src/utils/home-rows';
import {
  homeEntries,
  isCollection,
  nuvioCatalogs,
} from '../../../../core/src/utils/nuvio';
import { onHome } from '../../components/menu/addons/_components/sortable-catalog-item';
import { LAYOUTS, madeLayout } from '../../components/menu/nuvio/layouts';
import {
  ownCatalog,
  withCatalogs,
  withLayout,
  withOwnCatalog,
  withoutOwnCatalog,
} from '../guided-setup';
import { layoutOf, withSavedLayout } from '../saved-layouts';

const settings = {
  presets: [
    { ID: 'home-rows', OPTIONS: [{ id: 'name', default: 'Home rows' }] },
  ],
  services: {},
} as unknown as StatusResponse['settings'];
const addon = (type: string, instanceId: string, name = type) =>
  ({ type, instanceId, enabled: true, options: { name } }) as never;
const setup = (...presets: never[]) =>
  ({ presets, catalogModifications: [] }) as unknown as UserData;
const films = LAYOUTS.find((l) => l.id === 'films')!;
const made: HomeRow = {
  id: 'own-a1',
  name: 'Tom Hanks',
  type: 'movie',
  source: { from: 'filters', sort: 'popular', about: 'Tom Hanks' },
};

/** What is on the home screen, from top to bottom. */
const screen = (data: UserData) => {
  const shown = new Set(nuvioCatalogs(data).filter(onHome));
  return homeEntries(data).flatMap((e) =>
    isCollection(e) ? `[${e.title}]` : shown.has(e) ? (e.name ?? e.id) : []
  );
};

/** With a catalog of another addon, also shown in a folder, and one made by hand. */
const first = () => {
  const start = setup(addon('trakt', '00a', 'Lists'), addon('gone', '00b'));
  const withRows = withLayout(start, films, 'NL', settings);
  const more = withCatalogs(withRows, [ownRowEntry(made)], [], settings);
  const catalog = (id: string, name: string, rest = {}) => ({
    ...{ id, name, type: 'movie', enabled: true, hideable: true },
    ...rest,
  });
  return {
    ...more,
    catalogModifications: [
      ...more.catalogModifications!,
      catalog('00axxxx.mine', 'My list'),
      catalog('00axxxx.deep', 'Only in a folder', { onlyOnDiscover: true }),
      catalog('00axxxx.off', 'Not used', { enabled: false }),
      catalog('00bxxxx.there', 'Of an addon the other lacks'),
    ],
    nuvioCollections: more.nuvioCollections!.map((c, i) =>
      i
        ? c
        : {
            ...c,
            folders: [
              {
                ...c.folders[0],
                sources: [{ id: '00axxxx.deep', type: 'movie' }],
              },
              ...c.folders,
            ],
          }
    ),
  } as UserData;
};

describe('a saved layout', () => {
  const saved = layoutOf(first());

  it('holds the home screen and nothing else', () => {
    const names = saved.entries.map((e) => ('folders' in e ? '' : e.name));
    expect(names).toContain('Only in a folder');
    expect(names).not.toContain('Not used');
    expect(Object.values(saved.addons)).toContainEqual({
      type: 'trakt',
      name: 'Lists',
    });
    expect(JSON.stringify(saved)).not.toContain('"options"');
  });

  it('looks the same in another setup', () => {
    const other = withCatalogs(
      setup(addon('trakt', '0ff', 'Lists')),
      ['popular-series'],
      [],
      settings
    );
    const { data, missing } = withSavedLayout(other, saved, settings);
    expect(missing).toEqual(['gone']);
    expect(screen(data)).toEqual(
      screen(first()).filter((name) => !name.startsWith('Of an addon'))
    );
    const ids = new Set(data.catalogModifications!.map((m) => m.id));
    expect(ids).toContain('0ffxxxx.mine');
    // Folders point at the addon this setup has.
    expect(data.nuvioCollections![0].folders[0].sources).toEqual([
      { id: '0ffxxxx.deep', type: 'movie' },
    ]);
    const rows = data.presets.find((p) => p.type === 'home-rows')!;
    expect(rows.options.rows.map((r: string) => homeRow(r)?.name)).toContain(
      'Tom Hanks'
    );
    // Again changes nothing.
    expect(screen(withSavedLayout(data, saved, settings).data)).toEqual(
      screen(data)
    );
  });

  it('goes below what there is when that stays', () => {
    const other = withCatalogs(setup(), ['popular-series'], [], settings);
    const { data } = withSavedLayout(other, saved, settings, { keep: true });
    expect(screen(data)[0]).toBe('Popular');
    expect(screen(data).length).toBeGreaterThan(8);
  });
});

describe('a catalog someone made', () => {
  const start = withCatalogs(
    setup(),
    ['popular-movies', ownRowEntry(made)],
    [],
    settings
  );
  const id = start.catalogModifications!.find((m) => m.name === made.name)!.id;

  it('can change, and stays where it is', () => {
    expect(ownCatalog(start, id)).toEqual(homeRow(ownRowEntry(made)));
    const changed = withOwnCatalog(start, id, {
      ...made,
      name: 'Horror',
      source: { from: 'filters', sort: 'top', genre: 'hrr' },
    });
    expect(screen(changed)).toEqual(['Popular', 'Horror']);
    expect(ownCatalog(changed, id)).toMatchObject({
      name: 'Horror',
      source: { sort: 'top', genre: 'hrr' },
    });
    expect(ownCatalog(changed, id)!.source).not.toHaveProperty('about', 'Tom');
  });

  it('can come with a layout by a model', () => {
    const layout = madeLayout({
      name: 'For me',
      rows: ['popular-series', ownRowEntry({ ...made, id: 'own-b2' })],
      collections: [{ title: 'On', folders: ['netflix', 'crime'] }],
    });
    const data = withLayout(start, layout, 'NL', settings);
    // What was there is hidden, but still there.
    expect(screen(data)).toEqual(['[On]', 'Popular', 'Tom Hanks']);
    expect(ownCatalog(data, id)?.name).toBe('Tom Hanks');
    expect(data.nuvioCollections![0].folders.map((f) => f.title)).toEqual([
      'Netflix',
      'Crime',
    ]);
  });

  it('is only gone when it is deleted', () => {
    const other = withLayout(start, films, 'NL', settings);
    expect(ownCatalog(other, id)?.name).toBe('Tom Hanks');
    const { data } = withSavedLayout(
      start,
      { entries: [], merged: [], rows: ['new-movies'], addons: {} },
      settings
    );
    expect(ownCatalog(data, id)?.name).toBe('Tom Hanks');
    expect(screen(data)).toEqual([]);
    const left = withoutOwnCatalog(start, id);
    expect(ownCatalog(left, id)).toBeUndefined();
    expect(screen(left)).toEqual(['Popular']);
  });
});
