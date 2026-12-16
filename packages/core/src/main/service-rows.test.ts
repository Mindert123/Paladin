import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { UserData } from '../db/schemas.js';
import { toNuvioJson } from '../utils/nuvio.js';
import { serviceRowId } from '../utils/nuvio-services.js';
import {
  parseServiceRow,
  pickListed,
  serviceRowCatalogs,
  servesServiceRows,
} from './service-rows.js';

const row = {
  service: 'netflix',
  title: 'Séries & plus · 映画',
  type: 'tv' as const,
  sort: 'top' as const,
  genre: 18,
  minRating: 7.5,
  originals: true,
};
const config = {
  // Both, so it doesn't look for one of the server.
  tmdbApiKey: 'key',
  tmdbAccessToken: 'token',
  posterService: 'custom',
  customPosterUrl: 'https://posters.test/{tmdb_id}',
  nuvioCollections: [
    {
      id: 'c',
      title: 'C',
      viewMode: 'ROWS',
      region: 'NL',
      folders: [
        { id: 'a', title: 'A', shape: 'poster', sources: [row] },
        { id: 'b', title: 'B', shape: 'poster', sources: [row] },
        {
          id: 'x',
          title: 'X',
          shape: 'poster',
          sources: [{ ...row, service: 'gone' }],
        },
      ],
    },
  ],
} as unknown as UserData;

describe('rows of streaming services', () => {
  it('holds the whole row in its id', () => {
    const id = serviceRowId(row, 'NL');
    assert.match(id, /^paladin\.row\.[\w-]+$/);
    const parsed = parseServiceRow(id);
    // Without what is undefined.
    assert.deepEqual(JSON.parse(JSON.stringify(parsed)), {
      source: row,
      region: 'NL',
    });
    assert.equal(parseServiceRow(serviceRowId(row))?.region, undefined);
    assert.equal(parseServiceRow('paladin.row.nonsense'), undefined);
    assert.equal(parseServiceRow('abc1234.popular'), undefined);
  });

  it('lists each row once, where only folders find it', () => {
    const [catalog, ...more] = serviceRowCatalogs(config);
    assert.equal(more.length, 0);
    assert.equal(catalog.name, row.title);
    assert.deepEqual(
      catalog.extra?.filter((e) => e.isRequired).map((e) => e.name),
      ['search', 'folder']
    );
    // A folder has to point at exactly what the manifest lists.
    const [{ folders }] = toNuvioJson(config, 'addon.id', '', true);
    assert.deepEqual(folders[0].sources, [
      {
        provider: 'addon',
        addonId: 'addon.id',
        type: catalog.type,
        catalogId: catalog.id,
      },
    ]);
  });

  it('lists a service TMDB does not know, whatever is set up', () => {
    const source = {
      ...{ service: 'withlove', title: 'A', type: 'movie', sort: 'popular' },
      christmas: true,
    } as const;
    const [collection] = config.nuvioCollections!;
    const plain = {
      nuvioCollections: [
        {
          ...collection,
          folders: [{ ...collection.folders[0], sources: [source, row] }],
        },
      ],
    } as unknown as UserData;
    const catalogs = serviceRowCatalogs(plain);
    assert.equal(catalogs.length, 1);
    assert.deepEqual(parseServiceRow(catalogs[0].id)?.source.christmas, true);
    const [first, second] = toNuvioJson(plain, 'addon.id', '')[0].folders[0]
      .sources as { provider: string }[];
    assert.equal(first.provider, 'addon');
    assert.equal(second.provider, 'tmdb');

    const title = (name: string, releaseInfo: string, imdbRating: string) => ({
      ...{ id: name, type: 'movie', name, releaseInfo, imdbRating },
      genres: ['Romance'],
    });
    const all = [
      title('Summer Love', '2020', '6'),
      title('A Christmas Kiss', '2011', '5'),
      title('Christmas Again', '2024', '7'),
    ];
    const names = (patch: object) =>
      pickListed(all, { ...source, christmas: undefined, ...patch }).map(
        (t) => t.name
      );
    assert.deepEqual(names({ christmas: true }), [all[1].name, all[2].name]);
    assert.deepEqual(names({ sort: 'new', since: 2015 }), [
      all[2].name,
      all[0].name,
    ]);
    assert.equal(names({ sort: 'top' })[0], all[2].name);
    assert.deepEqual(names({ genre: 27 }), []);
  });

  it('leaves them to Nuvio without a poster service or a language', () => {
    assert.equal(servesServiceRows(config), true);
    const plain = { ...config, posterService: 'none' } as UserData;
    assert.equal(servesServiceRows(plain), false);
    assert.deepEqual(serviceRowCatalogs(plain), []);
    assert.equal(servesServiceRows({ ...plain, homeLanguage: 'nl' }), true);
  });
});
