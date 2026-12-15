import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nuvioCatalogs, toNuvioJson } from './nuvio.js';

type Config = Parameters<typeof toNuvioJson>[0];

const folder = (id: string, ...ids: string[]) => ({
  id,
  title: id,
  shape: 'landscape' as const,
  sources: ids.map((c): { id: string; type: string; genre?: string } => ({
    id: c,
    type: 'movie',
  })),
});

const config = {
  presets: [
    { type: 'custom', instanceId: 'abc', enabled: true, options: {} },
    { type: 'custom', instanceId: 'off', enabled: false, options: {} },
  ],
  catalogModifications: [
    { id: 'abc1234.popular', type: 'movie' },
    { id: 'abc1234.typed', type: 'movie', overrideType: 'Films' },
    { id: 'abc1234.disabled', type: 'movie', enabled: false },
    { id: 'abc1234.search', type: 'movie', onlyOnSearch: true },
    { id: 'abc1234.part', type: 'movie' },
    { id: 'abc1234.ids', type: 'movie', hideable: false },
    { id: 'abc1234.year', type: 'movie', hideable: false, genreRequired: true },
    { id: 'off1234.popular', type: 'movie' },
    { id: 'aiostreams.merged.x', type: 'movie' },
  ],
  mergedCatalogs: [
    {
      id: 'aiostreams.merged.x',
      name: 'X',
      type: 'movie',
      catalogIds: [`id=${encodeURIComponent('abc1234.part')}&type=movie`],
    },
  ],
} as unknown as Config;

const exported = (folders: ReturnType<typeof folder>[]) =>
  toNuvioJson(
    {
      ...config,
      nuvioCollections: [
        { id: 'c', title: 'C', viewMode: 'TABBED_GRID', folders },
      ],
    },
    'addon.id',
    'https://paladin.test'
  );

describe('nuvioCatalogs', () => {
  it('lists only what the installed addon lists', () => {
    assert.deepEqual(
      nuvioCatalogs(config).map((c) => c.id),
      [
        'abc1234.popular',
        'abc1234.typed',
        'abc1234.year',
        'aiostreams.merged.x',
      ]
    );
  });
});

describe('toNuvioJson', () => {
  it('refers to the addon by id and to a catalog by its listed type', () => {
    const typed = folder('f', 'abc1234.typed');
    const [collection] = exported([
      { ...typed, sources: [{ ...typed.sources[0], genre: 'Drama' }] },
    ]);
    assert.equal(collection.folders[0].tileShape, 'LANDSCAPE');
    assert.deepEqual(collection.folders[0].sources, [
      {
        provider: 'addon',
        addonId: 'addon.id',
        type: 'Films',
        catalogId: 'abc1234.typed',
        genre: 'Drama',
      },
    ]);
  });

  it('leaves out unavailable sources and the folders they empty', () => {
    const [collection] = exported([
      folder('kept', 'abc1234.popular', 'abc1234.disabled'),
      folder('emptied', 'abc1234.gone'),
    ]);
    assert.deepEqual(
      collection.folders.map((f) => [f.id, f.sources.length]),
      [['kept', 1]]
    );
    assert.deepEqual(exported([folder('emptied', 'abc1234.gone')]), []);
  });

  it('lists a service by TMDB provider, in a country it runs in', () => {
    const of = (service: string, region: string) => {
      const [collection] = toNuvioJson(
        {
          ...config,
          nuvioCollections: [
            {
              id: 'c',
              title: 'C',
              viewMode: 'FOLLOW_LAYOUT',
              region,
              folders: [{ ...folder(service), service }],
            },
          ],
        },
        'addon.id',
        'https://paladin.test'
      );
      return collection.folders[0];
    };
    const netflix = of('netflix', 'NL');
    assert.equal(
      netflix.coverImageUrl,
      'https://paladin.test/assets/nuvio/netflix.png'
    );
    assert.deepEqual(JSON.parse(JSON.stringify(netflix.sources[0])), {
      provider: 'tmdb',
      tmdbSourceType: 'DISCOVER',
      title: 'Movies',
      mediaType: 'MOVIE',
      sortBy: 'popularity.desc',
      filters: { watchRegion: 'NL', withWatchProviders: '8' },
    });
    const [hulu] = of('hulu', 'NL').sources;
    assert.ok('filters' in hulu && hulu.filters.watchRegion === 'US');
  });

  it('exports nothing when no collections were made', () => {
    assert.deepEqual(toNuvioJson(config, 'addon.id', ''), []);
  });
});
