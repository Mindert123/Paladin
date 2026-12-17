import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import '../index.js';
import { CoverLook } from '../db/schemas.js';
import { homeRow, isTop10, top10Rows } from '../utils/index.js';
import { drawCover } from './draw.js';
import { packCover, unpackCover } from './index.js';

const cover = {
  ...{ v: 1, shape: 'wide', style: 'glass' },
  ...{ id: 'tt1', type: 'movie', name: 'Één', rank: 3, key: 'sleutel' },
} as const;

describe('covers', () => {
  it('have an address that only Paladin can read and make', () => {
    const packed = packCover(cover);
    assert.match(packed, /^[\w-]+$/);
    assert.equal(packed, packCover(cover));
    assert.deepEqual(unpackCover(packed), cover);
    assert.ok(!Buffer.from(packed, 'base64url').includes('sleutel'));
    const bytes = Buffer.from(packed, 'base64url');
    for (const at of [0, 20, bytes.length - 1]) {
      const other = Buffer.from(bytes);
      other[at] ^= 1;
      assert.equal(unpackCover(other.toString('base64url')), undefined);
    }
    assert.equal(unpackCover('abc'), undefined);
  });

  it('are drawn in every style and shape, without a logo too', async () => {
    const picture = await sharp({
      create: { width: 640, height: 360, channels: 3, background: '#805020' },
    })
      .jpeg()
      .toBuffer();
    const facts = { genre: 'Drama', rating: '8.1', year: '2024' };
    for (const style of CoverLook.shape.style.unwrap().options)
      for (const shape of ['wide', 'tall'] as const)
        for (const more of [{ rank: 10, brand: 'Netflix', ...facts }, {}]) {
          const drawn = await drawCover(
            ...([shape, style] as const),
            { name: 'A name of a few words', ...more },
            { picture }
          );
          const { width, height, format } = await sharp(drawn).metadata();
          assert.deepEqual(
            [width, height],
            shape === 'wide' ? [960, 540] : [600, 900]
          );
          assert.equal(format, style === 'clear' ? 'webp' : 'jpeg');
        }
    await assert.rejects(
      drawCover('tall', 'glass', { name: '進撃の巨人' }, { picture })
    );
  });

  it('are for rows with a Top 10, which each country has its own of', () => {
    const rows = top10Rows('NL');
    for (const row of rows) {
      assert.deepEqual(homeRow(row.id), row);
      assert.ok(isTop10(`a1be3b0.${row.id}`));
    }
    const ids = rows.map((r) => r.id);
    assert.ok(ids.includes('top10-nl-videoland-series'));
    assert.ok(ids.includes('top10-nl-all-movies'));
    assert.ok(!ids.some((id) => /hulu|withlove|mgm/.test(id)));
    for (const bad of ['top10-nl-nope-movies', 'top10-nl-withlove-movies'])
      assert.equal(homeRow(bad), undefined);
    assert.ok(!isTop10('a1be3b0.netflix-movies'));
  });
});
