import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  homeItems,
  mergeAddons,
  mergeCollections,
  mergeHomeOrder,
  type NuvioHomeItem,
} from './nuvio-merge.js';

const UUID = '11111111-2222-3333-4444-555555555555';
const own = (host: string, password: string, variant = '') =>
  `${host}/stremio/${UUID}/${password}${variant}/manifest.json`;

describe('push to nuvio', () => {
  it('keeps every other addon, with its name, state and place', () => {
    const url = own('https://paladin.example', 'new');
    const { addons, outcomes } = mergeAddons(
      [
        { url: 'https://one.example/manifest.json', name: 'One' },
        // The same configuration, from before a move and a new password.
        { url: own('http://localhost:3055', 'old'), name: 'Mine' },
        { url: own('http://localhost:3055', 'older') },
        { url: own('http://localhost:3055', 'old', '/v/kids') },
        { url: 'https://two.example', enabled: false },
      ],
      [{ url, name: 'Paladin' }]
    );
    assert.deepEqual(addons, [
      {
        url: 'https://one.example/manifest.json',
        name: 'One',
        enabled: true,
        sort_order: 0,
      },
      { url, name: 'Mine', enabled: true, sort_order: 1 },
      {
        url: own('http://localhost:3055', 'old', '/v/kids'),
        enabled: true,
        sort_order: 2,
      },
      { url: 'https://two.example', enabled: false, sort_order: 3 },
    ]);
    assert.deepEqual(outcomes, [{ url, status: 'refreshed' }]);
    assert.equal(
      mergeAddons([], [{ url, name: 'Paladin' }]).addons[0].name,
      'Paladin'
    );
  });

  it('updates, adds and removes only its own collections', () => {
    assert.deepEqual(
      mergeCollections(
        [{ id: 'theirs' }, { id: 'a', title: 'Old' }, { id: 'gone' }],
        [{ id: 'new' }, { id: 'a', title: 'New' }],
        ['a', 'gone']
      ),
      [{ id: 'theirs' }, { id: 'new' }, { id: 'a', title: 'New' }]
    );
  });

  describe('home rows', () => {
    const row = (
      addon_id: string,
      catalog_id: string,
      extra: Partial<NuvioHomeItem> = {}
    ): NuvioHomeItem => ({ addon_id, type: 'movie', catalog_id, ...extra });
    const isOurs = (item: NuvioHomeItem) =>
      item.is_collection || item.addon_id === 'us';
    const names = (items: NuvioHomeItem[]) =>
      items.map((i) => i.collection_id || `${i.addon_id}.${i.catalog_id}`);
    const mine = homeItems(
      [{ id: 'last' }, { id: 'pinned', pinToTop: true }],
      [
        {
          manifest: {
            id: 'us',
            catalogs: [
              { type: 'movie', id: 'x' },
              {
                type: 'movie',
                id: 'find',
                extra: [{ name: 'search', isRequired: true }],
              },
              { type: 'movie', id: 'y' },
            ],
          },
        },
      ]
    );

    it('follow the preview, without rows that only search', () => {
      assert.deepEqual(names(mine), ['pinned', 'us.x', 'us.y', 'last']);
    });

    it('leave a collection above its catalog', () => {
      const manifest = {
        id: 'us',
        catalogs: ['x', 'y'].map((id) => ({ type: 'movie', id })),
      };
      const placed = homeItems(
        [{ id: 'last' }, { id: 'mid' }],
        [{ manifest }, { manifest }],
        { mid: 'movie/y', last: 'movie/gone' }
      );
      assert.deepEqual(names(placed), [
        ...['us.x', 'mid', 'us.y', 'us.x', 'us.y', 'last'],
      ]);
    });

    it('go on top the first time', () => {
      const result = mergeHomeOrder([row('them', '1')], mine, isOurs);
      assert.deepEqual(names(result), [...names(mine), 'them.1']);
    });

    it('stay between the rows of other addons after that', () => {
      const result = mergeHomeOrder(
        [
          row('them', '2', { order: 3 }),
          row('us', 'y', { order: 0, enabled: false, custom_title: 'Mine' }),
          row('them', '1', { order: 1 }),
          row('us', 'x', { order: 2 }),
        ],
        mine,
        isOurs
      );
      assert.deepEqual(names(result), [
        'pinned',
        'them.1',
        'us.x',
        'us.y',
        'last',
        'them.2',
      ]);
      assert.deepEqual(
        result.map((item) => item.order),
        [0, 1, 2, 3, 4, 5]
      );
      const hidden = result.find((item) => item.catalog_id === 'y');
      assert.equal(hidden?.enabled, false);
      assert.equal(hidden?.custom_title, 'Mine');
    });
  });
});
