import assert from 'node:assert/strict';
import { test } from 'node:test';

test('the AIOStreams names of settings still work, and the new name wins', async () => {
  process.env.SECRET_KEY ??= '0'.repeat(64);
  process.env.BASE_URL ??= 'http://localhost:3000';
  delete process.env.PALADIN_AUTH;
  process.env.AIOSTREAMS_AUTH = 'old:pass';
  process.env.AIOSTREAMS_AUTH_ADMINS = 'old';
  process.env.PALADIN_AUTH_ADMINS = 'new';
  const { Env } = await import('./env.js');
  assert.deepEqual([...Env.PALADIN_AUTH.keys()], ['old']);
  assert.deepEqual(Env.PALADIN_AUTH_ADMINS, ['new']);
});
