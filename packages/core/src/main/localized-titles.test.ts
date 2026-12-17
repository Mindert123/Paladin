import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { UserData } from '../db/schemas.js';
import { Cache } from '../utils/index.js';
import { inHomeLanguage } from './localized-titles.js';

const titles = [
  {
    ...{ id: 'tt1', type: 'movie', name: 'Home Alone', description: 'A boy' },
    logo: 'https://logo.test/1',
  },
  { id: 'tmdb:2', type: 'movie', name: 'Two', imdb_id: 'tt2' },
  { id: 'kitsu:3', type: 'movie', name: 'Three' },
  { id: 'tt4', type: 'movie', name: 'Four' },
  { id: 'tt5', type: 'series', name: 'Five' },
];
const dutch = { homeLanguage: 'nl' } as UserData;

describe('titles in the language of the home screen', () => {
  it('are left alone without a language', async () => {
    assert.equal(await inHomeLanguage({} as UserData, titles), titles);
  });

  it('get what TMDB has, and keep the rest', async (t) => {
    const stored = new Map<string, unknown>();
    const cache = Cache.getInstance<string, any>('localized-titles');
    t.mock.method(cache, 'get', async (key: string) => stored.get(key));
    t.mock.method(cache, 'set', async (key: string, value: unknown) => {
      stored.set(key, value);
    });
    const asked: string[] = [];
    const find = async (id: string, language: string) => {
      asked.push(`${language} ${id}`);
      if (id === 'tt4') throw new Error('down');
      return id === 'tt1'
        ? { title: 'Maman, j’ai raté l’avion', posterPath: '/p.jpg' }
        : {
            title: id === 'tt5' ? 'ブラッククローバー' : 'Twee',
            overview: 'Over twee',
          };
    };
    const [one, two, three, four, five] = await inHomeLanguage(dutch, titles, {
      find,
    });
    assert.deepEqual(one, {
      id: 'tt1',
      type: 'movie',
      name: 'Maman, j’ai raté l’avion',
      description: 'A boy',
      logo: undefined,
      poster: 'https://image.tmdb.org/t/p/w500/p.jpg',
    });
    assert.equal(two.name, 'Twee');
    assert.equal(two.description, 'Over twee');
    assert.equal(three.name, 'Three');
    assert.equal(four.name, 'Four');
    // Without a translation TMDB has the original.
    assert.equal(five.name, 'Five');
    assert.equal(titles[0].name, 'Home Alone');

    await inHomeLanguage(dutch, titles.slice(0, 2), { find });
    assert.deepEqual(asked, ['nl tt1', 'nl tt2', 'nl tt4', 'nl tt5']);
  });

  it('don’t keep a list waiting', async () => {
    const find = () => new Promise<undefined>(() => {});
    const [one] = await inHomeLanguage(
      { homeLanguage: 'de' } as UserData,
      titles.slice(0, 1),
      { find, patience: 10 }
    );
    assert.equal(one.name, 'Home Alone');
  });
});
