import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { NuvioBadgePack } from '../db/schemas.js';
import {
  matchNuvioBadges,
  NUVIO_BADGE_STYLES,
  nuvioBadgePreset,
  nuvioBadgeRegExp,
  nuvioBadgesInOrder,
  nuvioBadgeSvg,
  readNuvioBadges,
  toNuvioBadgeJson,
} from './nuvio-badges.js';

const pack: NuvioBadgePack = {
  id: 'p',
  name: 'P',
  style: 'frost',
  ...nuvioBadgePreset(),
};
const names = (text: string) =>
  matchNuvioBadges(pack, text).map((badge) => badge.name);

describe('matchNuvioBadges', () => {
  // prettier-ignore
  const FILES: [string, string[]][] = [
    ['Movie.2026.2160p.UHD.BluRay.REMUX.DV.HDR10+.HEVC.TrueHD.7.1.Atmos-GRP.mkv',
      ['4K', 'Remux', 'Dolby Vision', 'HDR10+', 'Dolby Atmos', 'TrueHD', '7.1', 'HEVC']],
    ['Show.S01E02.1080p.NF.WEB-DL.DDP5.1.Atmos.H.264-GRP.mkv',
      ['1080p', 'WEB-DL', 'Dolby Atmos', 'Dolby Digital+', '5.1', 'AVC', 'Netflix']],
    ['Movie.1999.1080p.BluRay.DTS.x264-GRP.mkv', ['1080p', 'Blu-ray', 'DTS', 'AVC']],
    ['Movie.2020.2160p.BluRay.x265.10bit.HDR10.DTS-HD.MA.5.1-GRP',
      ['4K', 'Blu-ray', 'HDR10', '10-bit', 'DTS-HD MA', '5.1', 'HEVC']],
    ['Movie.2018.IMAX.2160p.DTS-X.7.1.HDR.x265', ['4K', 'HDR', 'IMAX', 'DTS:X', '7.1', 'HEVC']],
    ['Movie.2021.720p.WEBRip.AC3.2.0', ['720p', 'WEBRip', 'Dolby Digital', '2.0']],
    ['Show.1080p.MAX.WEB.E-AC-3.AV1', ['1080p', 'WEB-DL', 'Dolby Digital+', 'AV1', 'HBO Max']],
    // Words that only look like one, and sizes that look like channels.
    ['Mad.Max.The.Webster.Opusculum 5.1 GB 7.1MB/s', []],
  ];
  for (const [file, expected] of FILES) {
    it(file, () => assert.deepEqual(names(file), expected));
  }

  it('leaves out what is off, broken or the same image', () => {
    const badge = { id: 'a', name: 'A', pattern: 'x', text: 'A' };
    const shown = matchNuvioBadges(
      {
        ...pack,
        badges: [
          { ...badge, off: true },
          { ...badge, id: 'b', pattern: '(' },
          { ...badge, id: 'c' },
          { ...badge, id: 'd' },
        ],
      },
      'x'
    );
    assert.deepEqual(
      shown.map((b) => b.id),
      ['c']
    );
  });

  it('minds case as Nuvio does', () => {
    assert.equal(nuvioBadgeRegExp('REMUX')!.test('remux'), false);
    assert.equal(nuvioBadgeRegExp('(?i)REMUX')!.test('remux'), true);
  });
});

describe('a pack', () => {
  it('has unique ids, and every pattern compiles', () => {
    const ids = pack.badges.map((b) => b.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const { pattern } of pack.badges) assert.ok(nuvioBadgeRegExp(pattern));
  });

  it('is exported by group, with an address for each image', () => {
    const groups = [...pack.groups].reverse();
    const json = toNuvioBadgeJson({ ...pack, groups }, 'https://paladin.test');
    assert.equal(json.filters[0].groupId, groups[0].id);
    const dv = json.filters.find((f) => f.name === 'Dolby Vision')!;
    assert.equal(
      dv.imageURL,
      'https://paladin.test/nuvio/badge.svg?v=1&style=frost&text=Dolby&sub=VISION&icon=dolby&color=ec4899'
    );
    assert.deepEqual(
      nuvioBadgesInOrder({ ...pack, groups }).map((b) => b.id),
      json.filters.map((f) => f.id)
    );
  });

  it('reads another app’s pack, and draws what has no image', () => {
    const image = 'https://x.test/a.png';
    const read = readNuvioBadges({
      groups: [{ id: 'g', name: 'G' }],
      filters: [
        {
          id: '1',
          name: 'A',
          pattern: 'a',
          groupId: 'g',
          imageURL: image,
          tagStyle: 'filled',
          tagColor: '#80112233',
          borderColor: '#00000000',
        },
        { id: '1', name: 'B', pattern: 'b', groupId: 'gone', isEnabled: false },
        { name: 'no pattern' },
      ],
    })!;
    const [a, b] = read.badges;
    assert.equal(read.badges.length, 2);
    assert.equal(a.imageUrl, image);
    assert.equal(a.fill, '#80112233');
    assert.equal(a.border, undefined);
    assert.equal(b.text, 'B');
    assert.equal(b.group, undefined);
    assert.equal(b.off, true);
    assert.notEqual(a.id, b.id);
    const [back] = toNuvioBadgeJson({ ...pack, ...read }, '').filters;
    assert.equal(back.imageURL, image);
    assert.equal(back.tagStyle, 'filled');
    assert.equal(readNuvioBadges({ collections: [] }), null);
    assert.equal(readNuvioBadges('x'), null);
  });

  it('draws every style without text an app would need a font for', () => {
    for (const { id: style } of NUVIO_BADGE_STYLES) {
      const svg = nuvioBadgeSvg({
        style,
        text: '<é"',
        sub: '&',
        icon: 'disc',
        color: '#123456',
        border: '#80ffffff',
      });
      assert.match(svg, /^<svg [^>]+viewBox="0 0 \d+ 64">/);
      assert.doesNotMatch(svg, /NaN|undefined|<text|&/);
    }
  });
});
