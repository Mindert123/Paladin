import { pickNamed } from './with-love.js';
import { WITH_LOVE_TITLES } from './with-love-titles.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getSimpleTextHash,
  HOME_ROWS,
  HOME_ROWS_HASH,
  homeRow,
  listFromLink,
  ownRowEntry,
} from '../../utils/index.js';
import { readLayout } from './ai-layout.js';
import { HomeRows, tidy } from './index.js';
import { ofPerson } from './own-titles.js';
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

  it('about someone only have what they made, or were in', () => {
    const film = (title: string, ...credits: [string, string][]) =>
      ({
        title,
        node: {
          content: {
            genres: title === 'QT8' ? [{ translation: 'Documentary' }] : [],
          },
          more: { credits: credits.map(([name, role]) => ({ name, role })) },
        },
      }) as any;
    const films = [
      film('Drive', ['Ryan Gosling', 'ACTOR']),
      film('Saving Private Ryan', ['Tom Hanks', 'ACTOR']),
      film('Lost River', ['Ryan Gosling', 'DIRECTOR']),
      film('Jaws', ['Steven Spielberg', 'DIRECTOR']),
      film('E.T.', ['Steven Spielberg', 'DIRECTOR']),
      film('Paul', ['Steven Spielberg', 'ACTOR']),
      film('QT8', ['Steven Spielberg', 'ACTOR']),
      film('The Host', ['Bong Joon-ho', 'DIRECTOR']),
      film('Mother', ['Bong Joon-ho', 'DIRECTOR']),
    ];
    const about = (about: string, directed?: boolean) =>
      ofPerson(films, { about, directed }).map((f: any) => f.title);
    assert.deepEqual(about('ryan gosling'), ['Drive', 'Lost River']);
    assert.deepEqual(about('Ryan Gosling', true), ['Lost River']);
    assert.deepEqual(about('Steven Spielberg'), ['Jaws', 'E.T.']);
    assert.deepEqual(about('Bong Joon Ho'), ['The Host', 'Mother']);
    assert.equal(about('sharks').length, films.length);
  });

  it('of your own are in the address whole, and nothing else fits there', () => {
    const made = {
      id: 'own-a1',
      name: 'Één & één ✨',
      type: 'series',
      source: {
        from: 'filters',
        ...{ sort: 'top', about: 'A, B/C', genre: 'hrr', madeIn: 'NL' },
        ...{ since: 1980, until: 1989, minRating: 7, service: 'netflix' },
        region: 'NL',
      },
    } as const;
    const entry = ownRowEntry(made);
    assert.match(entry, /^[\w.-]+$/);
    // Without what is left out, which is there as undefined.
    assert.deepEqual(JSON.parse(JSON.stringify(homeRow(entry))), made);
    assert.deepEqual(
      HomeRows.manifest(`new-series,${entry}`).catalogs.map((c) => c.id),
      ['new-series', 'own-a1']
    );
    const list = (list: string) =>
      homeRow(
        ownRowEntry({ ...made, source: { from: 'list', list } } as const)
      );
    assert.ok(list('someone/external/12'));
    for (const bad of ['../x', 'a/../b', 'a/b?c', 'a'])
      assert.equal(list(bad), undefined, bad);
    for (const bad of ['own-a1', 'own-a1.%', 'own-A.b', ''])
      assert.equal(homeRow(bad), undefined, bad);
  });

  it('come from a link to a list, however it is written', () => {
    for (const link of [
      'https://mdblist.com/lists/some-one/my_list',
      ' mdblist.com/lists/some-one/my_list/json ',
      'https://www.mdblist.com/lists/some-one/my_list/?sort=rank',
    ])
      assert.equal(listFromLink(link), 'some-one/my_list');
    for (const link of [
      'https://example.com/mdblist.com/lists/a/b',
      'https://mdblist.com/lists/a',
      'https://mdblist.com.evil.com/lists/a/b',
    ])
      assert.equal(listFromLink(link), undefined);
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

describe('a layout by a model', () => {
  it('keeps what exists, and nothing else', () => {
    const { rows, ...layout } = readLayout(
      `Sure! \`\`\`json
      {"name": "Noir", "rows": ["popular-movies", "made-up", "popular-movies", 5, "own-a.b",
        {"name": "Nordic", "type": "series", "genre": "crm", "madeIn": "SE", "service": "nope", "sort": "top", "minRating": 7.5},
        {"name": "No type"}],
       "collections": [{"title": "On", "folders": ["netflix", "nowhere", "crime", "netflix"]}, {"title": "Empty", "folders": ["x"]}]}
      \`\`\` Enjoy!`,
      'NL'
    );
    assert.deepEqual(layout, {
      name: 'Noir',
      collections: [{ title: 'On', folders: ['netflix', 'crime'] }],
    });
    assert.equal(rows.length, 2);
    assert.equal(rows[0], 'popular-movies');
    const own = homeRow(rows[1])!;
    assert.equal(own.name, 'Nordic');
    assert.deepEqual(JSON.parse(JSON.stringify(own.source)), {
      ...{ from: 'filters', sort: 'top', genre: 'crm', madeIn: 'SE' },
      ...{ minRating: 7.5, region: 'NL' },
    });
  });
});

describe('WithLove', () => {
  const film = (title: string, year: number, imdbId?: string) => ({
    title,
    originalReleaseYear: year,
    externalIds: { imdbId },
  });

  it('finds a new title by its exact name, a romance and the latest first', () => {
    const found = [
      film('Love & Sunshine Again', 2025, 'tt1'),
      film('Love & Sunshine', 2019, 'tt2'),
      film("Love and Sunshine's", 2026, 'tt3'),
      film('Love and Sunshine', 2023, 'tt4'),
      film('Love and Sunshine', 2026),
    ];
    assert.equal(pickNamed('love-and-sunshine', found), 'tt4');
    assert.equal(pickNamed('something-else', found), undefined);
    const romance = {
      ...film('Love & Sunshine', 2001, 'tt5'),
      genres: [{ shortName: 'rma' }],
    };
    const later = film('Love & Sunshine', 9999, 'tt6');
    assert.equal(
      pickNamed('love-and-sunshine', [...found, later, romance]),
      'tt5'
    );
  });

  it('has an id or a dash for every title', () => {
    for (const list of Object.values(WITH_LOVE_TITLES))
      for (const entry of list.trim().split(/\s+/))
        assert.match(entry, /^[\w-]+:(tt\d+|-)$/);
  });
});
