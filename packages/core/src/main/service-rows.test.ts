import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { UserData } from '../db/schemas.js';
import { toNuvioJson } from '../utils/nuvio.js';
import { serviceRowId } from '../utils/nuvio-services.js';
import {
  parseServiceRow,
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

  it('leaves them to Nuvio without a poster service or a language', () => {
    assert.equal(servesServiceRows(config), true);
    const plain = { ...config, posterService: 'none' } as UserData;
    assert.equal(servesServiceRows(plain), false);
    assert.deepEqual(serviceRowCatalogs(plain), []);
    assert.equal(servesServiceRows({ ...plain, homeLanguage: 'nl' }), true);
  });
});
