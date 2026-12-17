import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import '../utils/index.js';
import { addOwnDetails, ownDetailsFor } from './own-details.js';

const setup = (details?: boolean, meta?: object, catalogs = [{}]) =>
  ({
    userData: {
      presets:
        details === undefined
          ? []
          : [{ type: 'details', enabled: details, options: {} }],
    },
    finalCatalogs: catalogs,
    finalResources: meta ? [{ name: 'meta', ...meta }] : [],
  }) as any;
const ids = (ctx: any) => {
  addOwnDetails(ctx);
  return ctx.finalResources[0]?.idPrefixes;
};

describe('details Paladin has by itself', () => {
  it('are there for every title a setup shows', () => {
    assert.deepEqual(ids(setup()), ['tt', 'tmdb:']);
    assert.deepEqual(ids(setup(false)), ['tmdb:']);
    // An addon in the setup that only knows IMDb, or channels.
    const imdb = setup(false, { types: ['movie'], idPrefixes: ['tt'] });
    assert.deepEqual(ids(imdb), ['tt', 'tmdb:']);
    assert.deepEqual(imdb.finalResources[0].types, ['movie', 'series']);
    // One that takes every id, and a setup with only streams.
    assert.equal(ids(setup(false, { types: ['movie'] })), undefined);
    assert.equal(ids(setup(undefined, undefined, [])), undefined);
  });

  it('are not for ids another addon is meant to know', async () => {
    assert.equal(await ownDetailsFor(setup(false), 'movie', 'tt1'), undefined);
    assert.equal(await ownDetailsFor(setup(), 'tv', 'tt1'), undefined);
  });
});
