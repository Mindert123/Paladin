import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getSimpleTextHash,
  HOME_ROWS,
  HOME_ROWS_HASH,
} from '../../utils/index.js';
import { HomeRows, tidy } from './index.js';

describe('home rows', () => {
  it('have an id of their own, that fits in an address', () => {
    assert.equal(new Set(HOME_ROWS.map((r) => r.id)).size, HOME_ROWS.length);
    for (const { id } of HOME_ROWS) assert.match(id, /^[a-z0-9-]+$/);
    assert.equal(HOME_ROWS_HASH, getSimpleTextHash('').slice(0, 4));
  });

  it('are listed in the order asked for, without unknown ones', () => {
    assert.deepEqual(
      HomeRows.manifest('new-series,nope,popular-movies').catalogs.map(
        (c) => c.id
      ),
      ['new-series', 'popular-movies']
    );
  });

  it('only show what is out and can be opened, once', () => {
    const title = (id: string, more = {}) => ({ id, type: 'movie', ...more });
    const found = [
      title('tt1', { released: '2020-01-01' }),
      title('tt1'),
      title('tt2', { released: '2030-01-01' }),
      title('kitsu:3'),
      title('tt4', { type: 'series' }),
      title('tt5', { released: null }),
    ];
    assert.deepEqual(
      tidy(found, 'movie', Date.parse('2026-01-01')).map((m) => m.id),
      ['tt1', 'tt5']
    );
  });
});
