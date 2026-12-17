import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { UserData } from '../db/schemas.js';
import { withoutAnime } from './without-anime.js';

const titles = ['tt1', 'tt2', 'kitsu:3', 'tt4'].map((id) => ({
  ...{ id, type: 'series', name: id },
}));
const among = async (ids: string[]) =>
  new Set(ids.filter((id) => id === 'tt2'));
const left = async (userData: object) =>
  (await withoutAnime(userData as UserData, titles, among)).map((t) => t.id);
const details = (anime: string) => ({
  presets: [{ type: 'details', options: { anime } }],
});

describe('lists without anime', () => {
  it('leave it out when asked, or when detail pages have none', async () => {
    const all = titles.map((t) => t.id);
    assert.deepEqual(await left({}), all);
    assert.deepEqual(await left(details('tmdb')), all);
    assert.deepEqual(await left({ excludeAnime: true }), ['tt1', 'tt4']);
    assert.deepEqual(await left(details('off')), ['tt1', 'tt4']);
    assert.deepEqual(
      await left({ ...details('off'), excludeAnime: false }),
      all
    );
  });

  it('stay whole when it can not be looked up', async () => {
    const down = async () => {
      throw new Error('down');
    };
    const userData = { excludeAnime: true } as UserData;
    assert.equal(await withoutAnime(userData, titles, down), titles);
  });
});
