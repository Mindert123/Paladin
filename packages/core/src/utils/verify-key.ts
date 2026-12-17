import { z } from 'zod';
import { TVDBMetadata } from '../metadata/tvdb.js';
import { createPosterServiceFromParams } from '../poster/index.js';
import { makeRequest } from './http/index.js';
import { RateLimitedError } from './http/cooldown.js';

const POSTER_SERVICES = [
  'rpdb',
  'top-poster',
  'aioratings',
  'openposterdb',
  'custom',
] as const;

/** Titles every poster service knows. */
const EXAMPLES = [
  ['movie', 'tt0111161'],
  ['series', 'tt0903747'],
  ['movie', 'tt1375666'],
] as const;

type Check = {
  url: (key: string) => string;
  /** The key is in the address, and not in a header. */
  inUrl?: boolean;
  /** The header it is in, when that is not the usual one. */
  header?: string;
  /** For those that answer a wrong key with a 200. */
  ok?: (body: any) => boolean;
};

/** Each asks the service itself who the key is of, which costs nothing. */
const CHECKS = {
  tmdbApiKey: {
    url: (key) => `https://api.themoviedb.org/3/authentication?api_key=${key}`,
    inUrl: true,
  },
  tmdbAccessToken: { url: () => 'https://api.themoviedb.org/3/authentication' },
  realdebrid: { url: () => 'https://api.real-debrid.com/rest/1.0/user' },
  alldebrid: {
    url: () => 'https://api.alldebrid.com/v4/user?agent=paladin',
    ok: (body) => body.status === 'success',
  },
  premiumize: {
    url: (key) => `https://www.premiumize.me/api/account/info?apikey=${key}`,
    inUrl: true,
    ok: (body) => body.status === 'success',
  },
  debridlink: { url: () => 'https://debrid-link.com/api/v2/account/infos' },
  torbox: { url: () => 'https://api.torbox.app/v1/api/user/me' },
  myanimelist: {
    url: () => 'https://api.myanimelist.net/v2/anime/1',
    header: 'X-MAL-CLIENT-ID',
  },
} satisfies Record<string, Check>;

export const VerifyKeySchema = z.object({
  service: z.enum([
    ...(Object.keys(CHECKS) as (keyof typeof CHECKS)[]),
    'tvdbApiKey',
    ...POSTER_SERVICES,
  ]),
  key: z.string().trim().min(1).max(4096),
  /** What a poster service takes besides its key. */
  profileId: z.string().max(200).optional(),
  baseUrl: z.string().max(2048).optional(),
  parameters: z.string().max(2048).optional(),
});

export type KeyVerdict =
  { ok: true; posters?: string[] } | { ok: false; error: string };

const WRONG = 'This key was not accepted. Check that you copied all of it.';

async function check(
  { service, key, ...params }: z.infer<typeof VerifyKeySchema>,
  send: typeof makeRequest
): Promise<KeyVerdict> {
  if (service === 'tvdbApiKey') {
    await new TVDBMetadata({ apiKey: key }).validateApiKey();
    return { ok: true };
  }
  if (service in CHECKS) {
    const { url, inUrl, header, ok }: Check =
      CHECKS[service as keyof typeof CHECKS];
    const response = await send(url(encodeURIComponent(key)), {
      timeout: 10_000,
      headers: inUrl
        ? {}
        : header
          ? { [header]: key }
          : { Authorization: `Bearer ${key}` },
    });
    if (response.status >= 500 || response.status === 429) {
      return { ok: false, error: `It answered with HTTP ${response.status}.` };
    }
    const valid = response.ok && (!ok || ok(await response.json()));
    return valid ? { ok: true } : { ok: false, error: WRONG };
  }
  const posterService = createPosterServiceFromParams(
    service,
    key,
    Object.fromEntries(Object.entries(params).filter(([, value]) => value))
  )!;
  await posterService.validateApiKey();
  // An own address has no key to check, so there the posters are the proof.
  const own = service === 'custom';
  const posters = (
    await Promise.all(
      EXAMPLES.map(([type, id]) => posterService.getPosterUrl(type, id, own))
    )
  ).filter((url) => url !== null);
  return posters.length
    ? { ok: true, posters }
    : { ok: false, error: 'No poster came back from this address.' };
}

/** Asks a service whether it knows a key. Never throws, and never logs the key. */
export async function verifyKey(
  input: z.infer<typeof VerifyKeySchema>,
  send = makeRequest
): Promise<KeyVerdict> {
  try {
    return await check(input, send);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // With an address of one's own, what is wrong can be in there.
    const own = ['custom', 'openposterdb'].includes(input.service);
    if (own || error instanceof RateLimitedError)
      return { ok: false, error: message.replaceAll(input.key, '…') };
    return {
      ok: false,
      error: /invalid|unauthori[sz]ed|\b40[0-4]\b/i.test(message)
        ? WRONG
        : 'Could not reach the service. Try again in a moment.',
    };
  }
}
