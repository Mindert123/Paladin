import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { withoutCinemaFilms } from './films-at-home.js';

const now = Date.parse('2026-12-16');
const film = (id: string, more = {}) => ({
  id,
  name: id,
  type: 'movie',
  ...more,
});
const left = async (
  items: ReturnType<typeof film>[],
  available: Record<string, boolean | undefined>
) => {
  const asked: string[] = [];
  const found = await withoutCinemaFilms(items, 'movie', {
    now,
    atHome: async (id) => {
      asked.push(id);
      return available[id];
    },
  });
  return { left: found.map((f) => f.id), asked };
};

describe('films at home', () => {
  it('only leaves out new films that nothing has yet', async () => {
    const result = await left(
      [
        film('tt1', { released: '2026-12-12' }),
        film('tt2', { released: '2026-12-12' }),
        film('tt3', { releaseInfo: '2026' }),
        film('tt4', { released: '2020-01-01' }),
        film('tt5', { releaseInfo: '2026', type: 'series' }),
        film('tt6', { releaseInfo: '2026' }),
        film('tmdb:7', { releaseInfo: '2026' }),
      ],
      { tt1: true, tt2: false, tt3: false }
    );
    assert.deepEqual(result.asked, ['tt1', 'tt2', 'tt3', 'tt6']);
    assert.deepEqual(result.left, ['tt1', 'tt4', 'tt5', 'tt6', 'tmdb:7']);
  });

  it('keeps a list of what is in cinemas', async () => {
    const list = ['tt1', 'tt2', 'tt3'].map((id) =>
      film(id, { released: '2026-12-12' })
    );
    const result = await left(list, { tt1: false, tt2: false, tt3: true });
    assert.deepEqual(result.left, ['tt1', 'tt2', 'tt3']);
  });

  it('shows what is not known in time', async () => {
    const list = [film('tt1', { releaseInfo: '2026' }), film('tt2')];
    assert.equal(
      (
        await withoutCinemaFilms(list, 'movie', {
          now,
          atHome: () => new Promise(() => {}),
          patience: 5,
        })
      ).length,
      2
    );
  });
});
