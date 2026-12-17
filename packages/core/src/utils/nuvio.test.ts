import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  fromHomeEntries,
  fromNuvioJson,
  homeAnchors,
  homeEntries,
  nuvioCatalogs,
  toNuvioJson,
} from './nuvio.js';
import { HomeLayoutSchema } from '../db/schemas.js';
import { withPosters } from './posters.js';
import {
  NUVIO_SERVICES,
  NUVIO_THEMES,
  nuvioService,
  nuvioServiceQuery,
  nuvioServiceRows,
  nuvioTheme,
  nuvioThemeRows,
} from './nuvio-services.js';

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

describe('the home screen', () => {
  const collection = (id: string, extra = {}) =>
    ({ id, title: id, viewMode: 'ROWS', folders: [], ...extra }) as const;
  const home = {
    ...config,
    nuvioCollections: [
      collection('bottom'),
      collection('mid', { before: 'abc1234.disabled-movie' }),
      collection('top', { pinToTop: true }),
      collection('lost', { before: 'gone-movie' }),
    ],
  };
  const ids = (entries: { id: string }[]) =>
    entries.map((e) => e.id.replace('abc1234.', ''));

  it('puts collections between the catalogs', () => {
    const order = ids(homeEntries(home));
    assert.equal(order[0], 'top');
    assert.equal(order[order.indexOf('mid') + 1], 'disabled');
    assert.deepEqual(order.slice(-2), ['bottom', 'lost']);
  });

  it('comes back the same, and pins what is above every catalog', () => {
    const entries = homeEntries(home);
    const again = fromHomeEntries(entries, () => true);
    assert.deepEqual(ids(homeEntries(again)), ids(entries));
    const [last] = entries.splice(entries.length - 1, 1);
    const moved = fromHomeEntries([last, ...entries], () => true);
    assert.deepEqual(
      moved.nuvioCollections?.map((c) => [c.id, !!c.pinToTop]),
      [
        ['lost', true],
        ['top', true],
        ['mid', false],
        ['bottom', false],
      ]
    );
  });

  it('anchors a push to the next catalog Nuvio gets', () => {
    assert.deepEqual(homeAnchors(home), { mid: 'movie/abc1234.year' });
  });
});

describe('withPosters', () => {
  const on = (...states: (boolean | undefined)[]) => {
    const { catalogModifications } = withPosters({
      posterService: 'top-poster',
      topPosterApiKey: 'key',
      catalogModifications: states.map((usePosterService, i) => ({
        id: `a.${i}`,
        type: 'movie',
        usePosterService,
      })),
    });
    return catalogModifications?.map((c) => c.usePosterService);
  };

  it('reaches catalogs from before there was a service', () => {
    assert.deepEqual(on(false, undefined), [true, true]);
  });

  it('leaves a choice alone', () => {
    assert.deepEqual(on(false, true), [false, true]);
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

  it('asks TMDB for a service, in a country it runs in', () => {
    const of = (id: string, region: string, patch = {}) => {
      const [collection] = toNuvioJson(
        {
          ...config,
          nuvioCollections: [
            {
              id: 'c',
              title: 'C',
              viewMode: 'FOLLOW_LAYOUT',
              region,
              folders: [
                {
                  ...folder(id),
                  service: id,
                  sources: nuvioServiceRows(nuvioService(id)!),
                  ...patch,
                },
              ],
            },
          ],
        },
        'addon.id',
        'https://paladin.test'
      );
      // As Nuvio gets it, without what is undefined.
      return JSON.parse(JSON.stringify(collection.folders[0]));
    };
    const netflix = of('netflix', 'NL');
    const art = 'https://paladin.test/assets/nuvio/netflix';
    assert.equal(netflix.coverImageUrl, `${art}.png`);
    assert.equal(netflix.focusGifUrl, `${art}.gif`);
    assert.deepEqual(netflix.sources[0], {
      provider: 'tmdb',
      tmdbSourceType: 'DISCOVER',
      title: 'Netflix movies',
      mediaType: 'MOVIE',
      sortBy: 'popularity.desc',
      filters: { watchRegion: 'NL', withWatchProviders: '8' },
    });
    assert.equal(netflix.sources.at(-1).filters.withNetworks, '213');
    assert.equal(of('hulu', 'NL').sources[0].filters.watchRegion, 'US');

    // Another cover doesn't turn into the service's on focus.
    const custom = of('netflix', 'NL', { coverImageUrl: 'https://x.test/a' });
    assert.equal(custom.focusGifUrl, undefined);

    const row = { service: 'netflix', title: 'A', type: 'tv', sort: 'top' };
    const adjusted = { ...row, genre: 18, minRating: 7.5, since: 2020 };
    const { sources } = of('netflix', 'NL', { sources: [adjusted, adjusted] });
    assert.equal(sources.length, 1);
    assert.deepEqual(sources[0].filters, {
      withGenres: '18',
      releaseDateGte: '2020-01-01',
      voteAverageGte: 7.5,
      voteCountGte: 100,
      watchRegion: 'NL',
      withWatchProviders: '8',
    });
  });

  it('exports nothing when no collections were made', () => {
    assert.deepEqual(toNuvioJson(config, 'addon.id', ''), []);
  });
});

describe('nuvioServiceQuery', () => {
  it('asks for all titles without a service, within a theme', () => {
    const [popular] = nuvioThemeRows(nuvioTheme('90s')!);
    const query = nuvioServiceQuery(popular, 'NL');
    assert.equal(query?.filters.releaseDateGte, '1990-01-01');
    assert.equal(query?.filters.releaseDateLte, '1999-12-31');
    assert.equal(query?.filters.watchRegion, undefined);
    assert.equal(query?.filters.withWatchProviders, undefined);
    const anime = nuvioServiceQuery(nuvioThemeRows(nuvioTheme('anime')!)[0]);
    // What is only in cinemas can't be watched yet.
    const [films, series] = nuvioThemeRows(nuvioTheme('action')!).map((row) =>
      nuvioServiceQuery(row, 'NL')
    );
    assert.equal(films?.filters.watchRegion, 'NL');
    const at = films?.filters.withWatchProviders?.split('|') ?? [];
    assert.ok(at.includes('2') && at.includes('8') && at.includes('72'));
    assert.ok(!at.includes('15'), 'Hulu is not in the Netherlands');
    assert.equal(series?.filters.withWatchProviders, undefined);
    assert.equal(anime?.filters.withOriginalLanguage, 'ja');
  });

  it('never names a theme like a service, as they share their artwork', () => {
    const ids = [...NUVIO_SERVICES, ...NUVIO_THEMES].map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length);
  });
});

describe('fromNuvioJson', () => {
  const trakt = {
    provider: 'trakt',
    title: 'Mine',
    traktListId: 12,
    mediaType: 'MOVIE',
    sortBy: 'rank',
    sortHow: 'asc',
  };
  const other = {
    provider: 'addon',
    addonId: 'com.other',
    type: 'movie',
    catalogId: 'top',
  };
  const netflix = nuvioServiceRows(nuvioService('netflix')!)[0];
  const collection = {
    id: 'c',
    title: 'C',
    viewMode: 'ROWS' as const,
    showAllTab: false,
    region: 'NL',
    folders: [
      {
        id: 'f',
        title: 'F',
        shape: 'landscape' as const,
        coverImageUrl: 'https://example.com/a.png',
        sources: [
          netflix,
          { id: 'abc1234.typed', type: 'movie', genre: 'Drama' },
          { kept: other as any },
          { kept: trakt as any },
        ],
      },
    ],
  };
  const plain = (value: unknown) => JSON.parse(JSON.stringify(value));
  const out = (collections: any) =>
    plain(
      toNuvioJson(
        { ...config, nuvioCollections: collections },
        'addon.id',
        'https://paladin.test',
        true
      )
    );

  it('reads back what was exported, and keeps what is of something else', () => {
    const read = fromNuvioJson(out([collection]), config);
    assert.deepEqual(plain(read), [plain(collection)]);
    assert.deepEqual(out(read), out([collection]));
  });

  it('reads old files, and leaves out what can not be saved', () => {
    const [read] = fromNuvioJson(
      [
        {
          id: 'old',
          title: 'x'.repeat(200),
          folders: [
            {
              id: 'f',
              title: 'F',
              tileShape: 'wide',
              coverImageUrl: 'javascript:alert(1)',
              catalogSources: [
                { addonId: 'com.other', type: 'movie', catalogId: 'top' },
                { addonId: 'com.other', type: 'movie' },
                null,
              ],
            },
          ],
        },
      ],
      config
    );
    assert.equal(read.title.length, 100);
    assert.equal(read.folders[0].shape, 'landscape');
    assert.equal(read.folders[0].coverImageUrl, undefined);
    assert.deepEqual(read.folders[0].sources, [{ kept: other }]);
    assert.ok(
      HomeLayoutSchema.safeParse({
        entries: [read],
        merged: [],
        rows: [],
        addons: {},
      }).success
    );
    for (const wrong of [null, {}, [], 'text', [{ id: 'a' }]])
      assert.throws(() => fromNuvioJson(wrong, config));
  });
});
