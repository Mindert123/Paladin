import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { inEnglish } from '../builtins/home-rows/anime.js';
import type { UserData } from '../db/schemas.js';
import { withOriginalTitles } from './original-titles.js';

const names = (items: { name?: string | null }[]) => items.map((i) => i.name);

describe('titles of anime', () => {
  it('are in English, with help where the list has none', async () => {
    const list = [
      { name: 'Yani Neko', aliases: ['Chainsmoker Cat', 'Yani Neko'] },
      { name: 'Ryoumin 0-nin', aliases: ['Ryoumin 0-nin'], kitsu_id: '2' },
      { name: 'One Piece', aliases: ['One Piece'], kitsu_id: '3' },
      { name: 'Bleach' },
    ].map((t, i) => ({ ...t, id: `tt${i}`, type: 'series' }));
    const asked: number[][] = [];
    const idOf = async (t: { kitsu_id?: unknown }) =>
      t.kitsu_id ? Number(t.kitsu_id) * 10 : undefined;
    const ask = async (ids: number[]) => {
      asked.push(ids);
      return new Map([[20, 'The Frontier Lord']]);
    };
    const english = await inEnglish(list, { idOf, ask });
    assert.deepEqual(names(english), [
      'Chainsmoker Cat',
      'The Frontier Lord',
      'One Piece',
      'Bleach',
    ]);
    assert.deepEqual(asked, [[20, 30]]);
    const down = async () => {
      throw new Error('down');
    };
    assert.equal(
      names(await inEnglish(list, { idOf, ask: down }))[0],
      'Chainsmoker Cat'
    );
  });

  it('are the original ones when asked', async () => {
    const items = [
      { id: 'tt1', type: 'series', name: 'Attack on Titan' },
      { id: 'tt2', type: 'series', name: 'Breaking Bad' },
    ];
    const titleOf = async ({ id }: { id: string }) =>
      id === 'tt1' ? 'Shingeki no Kyojin' : undefined;
    const asked = { originalAnimeTitles: true } as UserData;
    assert.deepEqual(names(await withOriginalTitles(asked, items, titleOf)), [
      'Shingeki no Kyojin',
      'Breaking Bad',
    ]);
    assert.equal(
      await withOriginalTitles({} as UserData, items, titleOf),
      items
    );
  });
});
