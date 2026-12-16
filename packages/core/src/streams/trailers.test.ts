import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import '../utils/index.js';
import { isTrailer } from './utils.js';

describe('isTrailer', () => {
  const dune = ['Dune: Part Three'];
  const named = (filename: string, titles = dune) =>
    isTrailer({ filename, type: 'debrid' }, titles, 151);

  it('knows one by its name', () => {
    for (const name of [
      'Dune-part-three--trailer-3.mov',
      'Dune-part-three Tlr-1.mkv',
      'Dune.Part.Three.2026.Teaser.2160p.mp4',
      'Dune_Part_Three_Trailer2.mp4',
    ])
      assert.ok(named(name), name);
    for (const name of [
      'Dune.Part.Three.2026.2160p.WEB-DL.mkv',
      'Dune.Part.Three.2026.1080p.TRAiLERPARK.mkv',
    ])
      assert.ok(!named(name), name);
    assert.ok(
      !named('Trailer.Park.Boys.The.Movie.mkv', [
        'Trailer Park Boys: The Movie',
      ])
    );
  });

  it('knows one by its length', () => {
    const lasts = (minutes: number, runtime?: number, type = 'debrid') =>
      isTrailer(
        {
          filename: 'Dune-part-three (2026).mkv',
          duration: minutes * 60_000,
          type: type as 'debrid',
        },
        dune,
        runtime
      );
    assert.ok(lasts(2.85, 151));
    assert.ok(!lasts(150, 151));
    assert.ok(!lasts(5, 7), 'a short film');
    assert.ok(!lasts(3), 'nothing to compare with');
    assert.ok(!lasts(3, 151, 'usenet'));
  });
});
