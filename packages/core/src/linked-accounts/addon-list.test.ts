import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addonAddress, changeAddons, manifestOf } from './addon-list.js';
import { addonKey } from './nuvio-merge.js';

const setup = (n: number, password: string) =>
  `https://p.example/stremio/${String(n).repeat(8)}-2222-3333-4444-555555555555/${password}/manifest.json`;
const A = 'https://a.example/manifest.json';
const B = 'https://b.example/key=secret/manifest.json';
const C = 'https://c.example';
const rows = [{ url: A, name: 'Mine' }, { url: B, enabled: false }, { url: C }];
const urls = (list: { url: string }[]) => list.map((row) => row.url);

describe('changing the addons of a profile', () => {
  it('adds at the end, and once', () => {
    const D = 'https://d.example/manifest.json';
    const added = changeAddons(rows, { op: 'add', url: D });
    assert.deepEqual(urls(added), [A, B, C, D]);
    const again = changeAddons(rows, { op: 'add', url: `${C}/manifest.json` });
    assert.equal(again.length, 3);
  });

  it('puts one setup in the place of another', () => {
    const next = changeAddons(
      [{ url: A }, { url: setup(1, 'x'), name: 'NL' }, { url: C }],
      {
        op: 'add',
        url: setup(2, 'y'),
        instead: [addonKey(setup(1, 'z'))],
      }
    );
    assert.deepEqual(urls(next), [A, setup(2, 'y'), C]);
    assert.equal(next[1].name, undefined);
    // It is there already: only its address is renewed.
    const same = changeAddons(
      [{ url: setup(1, 'x') }, { url: setup(2, 'old') }],
      {
        op: 'add',
        url: setup(2, 'new'),
        instead: [addonKey(setup(1, 'x')), addonKey(setup(2, 'x'))],
      }
    );
    assert.deepEqual(urls(same), [setup(1, 'x'), setup(2, 'new')]);
  });

  it('changes one and leaves the rest as it was', () => {
    const key = addonKey(B);
    assert.deepEqual(changeAddons(rows, { op: 'enable', key, enabled: true }), [
      { url: A, name: 'Mine', enabled: true, sort_order: 0 },
      { url: B, enabled: true, sort_order: 1 },
      { url: C, enabled: true, sort_order: 2 },
    ]);
    const moved = changeAddons(rows, { op: 'replace', key, url: `${C}/new` });
    assert.deepEqual(urls(moved), [A, `${C}/new`, C]);
    assert.equal(moved[1].enabled, false);
    // The link it becomes was there too: not twice.
    const double = changeAddons(rows, { op: 'replace', key, url: C });
    assert.deepEqual(urls(double), [A, C]);
    const absent = changeAddons(rows, { op: 'replace', key: 'nope', url: C });
    assert.deepEqual(urls(absent), [A, B, C]);
  });

  it('reinstalls at an address that is new, of the same addon', () => {
    const key = addonKey(C);
    const once = changeAddons(rows, { op: 'reinstall', key });
    assert.deepEqual(urls(once).slice(0, 2), [A, B]);
    assert.match(once[2].url, /^https:\/\/c\.example\?reload=\w+$/);
    assert.equal(addonKey(once[2].url), key);
    const all = changeAddons(once, { op: 'reinstall' });
    assert.ok(all.every((row) => row.url.split('reload=').length === 2));
    const asked = changeAddons([{ url: `${B}?x=1` }], { op: 'reinstall' });
    assert.match(asked[0].url, /\?x=1&reload=\w+$/);
    assert.equal(all[0].name, 'Mine');
  });

  it('keeps an addon it was not told about when ordering', () => {
    const keys = [addonKey(C), addonKey(A)];
    const ordered = changeAddons(rows, { op: 'order', keys });
    assert.deepEqual(urls(ordered), [C, A, B]);
  });

  it('never leaves a profile empty', () => {
    assert.throws(
      () => changeAddons([{ url: A }], { op: 'remove', key: addonKey(A) }),
      /at least one/
    );
  });

  it('reads addresses the way people paste them', () => {
    assert.equal(
      addonAddress(' stremio://a.example/manifest.json '),
      'https://a.example/manifest.json'
    );
    for (const wrong of ['a.example', 'javascript:alert(1)', 'file:///etc'])
      assert.throws(() => addonAddress(wrong), /not a link/);
    assert.equal(manifestOf(C), 'https://c.example/manifest.json');
    assert.equal(manifestOf(`${C}/x/?v=1`), `${C}/x/manifest.json?v=1`);
  });
});
