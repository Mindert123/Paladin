import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { TMDBDetails } from '../../metadata/tmdb.js';
import { plain } from './anime.js';
import { Details, translate, translateEpisodes, withAnime } from './index.js';

const video = (season: number, episode: number, released?: string) => ({
  id: `tt1:${season}:${episode}`,
  title: `S${season}E${episode}`,
  ...{ season, episode, released },
});
const theirs = (
  season_number: number,
  episode_number: number,
  air_date: string,
  name: string
) => ({
  ...{ season_number, episode_number, air_date, name },
  overview: `over ${name}`,
});

describe('detail pages', () => {
  it('keeps the numbers of episodes when TMDB counts differently', () => {
    const videos = [
      video(1, 1, '2020-10-02T15:30:00.000Z'),
      video(1, 2, '2020-10-09T15:30:00.000Z'),
      video(2, 1, '2023-07-06T15:30:00.000Z'),
      video(2, 2, '2023-07-13T15:30:00.000Z'),
    ];
    const told = translateEpisodes(videos, [
      theirs(1, 1, '2020-10-03', 'Een'),
      // Only a number, so it was not translated.
      theirs(1, 2, '2020-10-09', 'Aflevering 2'),
      // One long season there.
      theirs(1, 25, '2023-07-07', 'Vijfentwintig'),
      theirs(2, 2, '2030-01-01', 'Iets heel anders'),
    ]);
    assert.deepEqual(
      told.map((v) => [v.id, v.title]),
      [
        ['tt1:1:1', 'Een'],
        ['tt1:1:2', 'S1E2'],
        ['tt1:2:1', 'Vijfentwintig'],
        ['tt1:2:2', 'S2E2'],
      ]
    );
    assert.equal(told[0].overview, 'over Een');
  });

  it('only takes what there is in the language', () => {
    const base = {
      ...{ id: 'tt1', type: 'movie', name: 'Home Alone' },
      ...{ description: 'English', logo: 'logo', poster: 'poster' },
    };
    const found = (change: Partial<TMDBDetails>) =>
      translate(base, { episodes: [], ...change }, 'nl');
    const full = found({ title: 'Alleen thuis', overview: 'Nederlands' });
    assert.equal(full.name, 'Alleen thuis');
    assert.equal(full.description, 'Nederlands');
    assert.equal(full.logo, undefined);
    const none = found({ title: '呪術廻戦', overview: '' });
    assert.equal(none.name, 'Home Alone');
    assert.equal(none.description, 'English');
    assert.equal(none.logo, 'logo');

    const info = { movie: true, name: 'A', description: 'B', poster: 'C' };
    assert.equal(withAnime(full, info, true).description, 'Nederlands');
    assert.equal(withAnime(full, info, true).poster, 'C');
    assert.equal(withAnime(none, info, false).description, 'B');
  });

  it('leaves anime out for who does not watch it', () => {
    const ids = (anime: 'off' | 'kitsu') => {
      const { resources, catalogs } = Details.manifest({
        ...{ language: 'nl', anime },
      });
      return [JSON.stringify(resources), catalogs.map((c) => c.id)] as const;
    };
    assert.ok(!ids('off')[0].includes('kitsu:'));
    assert.ok(!ids('off')[1].includes('search-anime'));
    assert.ok(ids('kitsu')[0].includes('anidb:'));
    assert.ok(ids('kitsu')[1].includes('search-anime'));
  });

  it('cleans up descriptions', () => {
    assert.equal(
      plain('One &amp; two.<br>\n<i>Three</i>\n\n(Source: Somewhere)'),
      'One & two.\nThree'
    );
  });
});
