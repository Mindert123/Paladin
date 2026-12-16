import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getSimpleTextHash,
  HOME_ROWS,
  HOME_ROWS_HASH,
} from '../../utils/index.js';
import { HomeRows, tidy } from './index.js';
import { THEMED_TITLES } from './themed-titles.js';

describe('home rows', () => {
  it('have an id of their own, that fits in an address', () => {
    assert.equal(new Set(HOME_ROWS.map((r) => r.id)).size, HOME_ROWS.length);
    for (const { id } of HOME_ROWS) assert.match(id, /^[a-z0-9-]+$/);
    assert.equal(HOME_ROWS_HASH, getSimpleTextHash('').slice(0, 4));
  });

  it('around a theme have titles, each one once', () => {
    const themed = HOME_ROWS.filter((r) => r.source.from === 'theme');
    assert.deepEqual(
      themed.map((r) => r.id).sort(),
      Object.keys(THEMED_TITLES).sort()
    );
    for (const { id } of themed) {
      const ids = THEMED_TITLES[id].trim().split(/\s+/);
      for (const title of ids) assert.match(title, /^tt\d{7,8}$/, id);
      assert.equal(new Set(ids).size, ids.length, id);
      assert.ok(ids.length >= 8, id);
    }
  });

  it('for Christmas know what is about it', () => {
    const { source } = HOME_ROWS.find((r) => r.id === 'christmas-new-movies')!;
    assert.ok(source.from === 'lately');
    const { about } = source;
    for (const text of ['My Secret Santa', 'A Merry Little Ex-Mas', 'Xmas'])
      assert.match(text, about);
    for (const text of ['A Santa Monica detective', 'Summer Holidays', 'Roma'])
      assert.doesNotMatch(text, about);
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
