import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { verifyKey } from './index.js';

const answering = (status: number, body: object, seen: any[] = []) =>
  (async (url: string, options: any) => {
    seen.push({ url, headers: options.headers });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as Parameters<typeof verifyKey>[1];

describe('verifyKey', () => {
  it('accepts a key the service knows', async () => {
    const seen: any[] = [];
    const verdict = await verifyKey(
      { service: 'realdebrid', key: 'abc' },
      answering(200, { id: 1 }, seen)
    );
    assert.deepEqual(verdict, { ok: true });
    assert.equal(seen[0].headers.Authorization, 'Bearer abc');
  });

  it('refuses a wrong key, also when the answer is a 200', async () => {
    const send = answering(200, { status: 'error' });
    for (const service of ['alldebrid', 'premiumize'] as const) {
      const verdict = await verifyKey({ service, key: 'abc' }, send);
      assert.equal(verdict.ok, false);
    }
    const tmdb = answering(401, { success: false });
    assert.equal(
      (await verifyKey({ service: 'tmdbApiKey', key: 'abc' }, tmdb)).ok,
      false
    );
  });

  it('does not call a key wrong when the service is down', async () => {
    const down = (async () => {
      throw new Error('connect ECONNREFUSED');
    }) as unknown as Parameters<typeof verifyKey>[1];
    for (const send of [down, answering(503, {})]) {
      const verdict = await verifyKey({ service: 'torbox', key: 'abc' }, send);
      assert.ok(!verdict.ok && !/not accepted/.test(verdict.error));
    }
  });

  it('keeps a key in the address out of its path', async () => {
    const seen: any[] = [];
    await verifyKey(
      { service: 'tmdbApiKey', key: 'a/../b?c' },
      answering(200, {}, seen)
    );
    assert.equal(new URL(seen[0].url).pathname, '/3/authentication');
  });
});
