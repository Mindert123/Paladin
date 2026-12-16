import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { config as appConfig } from '../config/index.js';
import type { Subtitle, UserData } from '../db/schemas.js';
import {
  readSubtitleEnrichment,
  subtitleLanguage,
} from '../jellyfin/enrichment.js';
import {
  convertSubtitle,
  cuesToSrt,
  parseCues,
} from '../jellyfin/subtitles.js';
import { createLogger } from '../logging/logger.js';
import { Cache } from '../utils/cache.js';
import { getSimpleTextHash } from '../utils/crypto.js';
import { makeRequest, readBodyCapped } from '../utils/http/index.js';
import { parseRetryAfter } from '../utils/http/cooldown.js';
import { LANGUAGES } from '../utils/language-list.js';
import { languageToIso6392B } from '../utils/languages.js';

const logger = createLogger('subtitles');

/** Nuvio gives up on a subtitle after 15 seconds. */
const WAIT_MS = 12_000;
const LINES_PER_REQUEST = 100;
const PARALLEL_REQUESTS = 4;
const CONTEXT_LINES = 6;
const ATTEMPTS = 4;
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const MAX_REPLY_BYTES = 2 * 1024 * 1024;
const KEEP_SECONDS = 60 * 24 * 60 * 60;
/** How often the note about unfinished lines comes back while watching. */
const NOTE_EVERY = 40;

/** A service with OpenAI's chat completions API. */
export interface TranslationService {
  baseUrl: string;
  apiKey?: string;
  model: string;
  /** The whole subtitle in one request, instead of parts of 100 lines. */
  whole?: boolean;
}

/** Reports each line as it arrives, so a reply that breaks off still counts. */
type Ask = (
  body: { before: string[]; lines: Record<string, string> },
  got: (line: number, text: string) => void
) => Promise<void>;

/** What a translation's address holds. */
const Translation = z.object({
  type: z.string(),
  id: z.string(),
  language: z.enum(LANGUAGES),
  url: z.url({ protocol: /^https?$/ }),
});
export type Translation = z.infer<typeof Translation>;

export function readTranslation(file: string): Translation | undefined {
  try {
    const json = Buffer.from(file, 'base64url').toString('utf8');
    return Translation.safeParse(JSON.parse(json)).data;
  } catch {
    return undefined;
  }
}

/** Codes that name a region, where ISO 639-2 has only the language. */
const REGION_CODES: Record<string, string> = {
  'Portuguese (Brazil)': 'pob',
  Latino: 'es-419',
};

export function translationServiceOf(
  userData: UserData
): TranslationService | undefined {
  const settings = userData.subtitleTranslation;
  if (!settings?.enabled || !settings.baseUrl || !settings.model) return;
  return {
    baseUrl: settings.baseUrl,
    model: settings.model,
    whole: settings.whole,
    apiKey: userData.subtitleTranslationKey,
  };
}

/**
 * What to translate from, best first: what is translated already, then English,
 * as models know it best and most other subtitles were made from it.
 */
export async function translationSources(
  subtitles: Subtitle[],
  language: string
): Promise<{ url: string; language: string }[]> {
  const sources = subtitles
    .filter((s) => /^https?:/i.test(s.url) && !readSubtitleEnrichment(s).forced)
    .flatMap((s) => {
      const from = subtitleLanguage(s.lang).name;
      return from && from !== language ? [{ url: s.url, language: from }] : [];
    });
  const ranked = [
    ...sources.filter((s) => s.language === 'English'),
    ...sources.filter((s) => s.language !== 'English'),
  ].slice(0, 20);
  const ready = await Promise.all(ranked.map((s) => isReady(language, s.url)));
  return [
    ...ranked.filter((_, i) => ready[i]),
    ...ranked.filter((_, i) => !ready[i]),
  ];
}

/**
 * The translations to list next to the subtitles the addons returned. The
 * address is the same every time, as players and servers cache by it.
 */
export async function offerTranslations(
  userData: UserData,
  type: string,
  id: string,
  subtitles: Subtitle[]
): Promise<Subtitle[]> {
  const settings = userData.subtitleTranslation;
  const { uuid, encryptedPassword } = userData;
  if (!translationServiceOf(userData) || !uuid || !encryptedPassword) return [];

  const base = `${appConfig.bootstrap.baseUrl?.replace(/\/$/, '')}/stremio/${uuid}/${encryptedPassword}/subtitles/translated`;
  const offers = (settings?.languages ?? []).map(async (language) => {
    const lang = REGION_CODES[language] ?? languageToIso6392B(language);
    const present = subtitles.some(
      (s) => subtitleLanguage(s.lang).name === language
    );
    if (!lang || (present && !settings?.always)) return [];
    const sources = await translationSources(subtitles, language);
    return sources.slice(0, settings?.choices ?? 1).map((source, i) => {
      const translation: Translation = { type, id, language, url: source.url };
      const file = Buffer.from(JSON.stringify(translation));
      return {
        id: `AI ${lang} ${i + 1}`,
        url: `${base}/${file.toString('base64url')}.srt`,
        lang,
        label: `Translated from ${source.language}`,
      };
    });
  });
  return (await Promise.all(offers)).flat();
}

/** The service said no in a way that asking again does not change. */
class RefusedError extends Error {}

/** A numbered line, complete with its closing quote. */
const LINE = /"(\d+)"\s*:\s*("(?:[^"\\]|\\.)*")/gs;

/** Picks the lines out of a reply that is still coming in, whatever is around them. */
export function lineReader(got: (line: number, text: string) => void) {
  let rest = '';
  return (chunk: string) => {
    rest += chunk;
    let end = 0;
    for (const match of rest.matchAll(LINE)) {
      end = match.index + match[0].length;
      try {
        const text = JSON.parse(match[2]).trim();
        if (text) got(Number(match[1]), text);
      } catch {}
    }
    rest = rest.slice(end);
  };
}

const instructions = (language: string) =>
  `You translate film and TV subtitles into ${language}.
You get a JSON object: "lines" holds numbered subtitles in order, "before" holds what was said just before them, for context only.
Reply with nothing but a JSON object that has the same numbers as "lines", each with its translation.
Never merge, split, skip or renumber. A sentence that runs over several numbers stays spread over them.
Write natural spoken ${language}, as short as the original so it can be read in time. Keep names, line breaks, dashes, music signs and tags such as <i>.`;

function askOf(service: TranslationService, language: string): Ask {
  const url = `${service.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  return async (body, got) => {
    const res = await makeRequest(url, {
      method: 'POST',
      // Streamed, so this only ends a reply that never finishes.
      timeout: 60_000 + Object.keys(body.lines).length * 500,
      // Every batch goes to the same address, and a full one is waited out here.
      ignoreRecursion: true,
      ignoreCooldown: true,
      headers: {
        'Content-Type': 'application/json',
        ...(service.apiKey && { Authorization: `Bearer ${service.apiKey}` }),
      },
      body: JSON.stringify({
        model: service.model,
        stream: true,
        messages: [
          { role: 'system', content: instructions(language) },
          { role: 'user', content: JSON.stringify(body) },
        ],
      }),
    });
    if (!res.ok) {
      const text = (await readBodyCapped(res, MAX_REPLY_BYTES)).toString();
      const message = `${res.status}: ${errorIn(text)}`;
      if (res.status === 429) {
        throw Object.assign(new Error(message), {
          retryAfter: parseRetryAfter(res.headers.get('retry-after')),
          busy: true,
        });
      }
      throw res.status >= 500 ? new Error(message) : new RefusedError(message);
    }
    const read = lineReader(got);
    const decoder = new TextDecoder();
    let events = '';
    let plain = '';
    let understood = false;
    const take = (data: string) => {
      try {
        const choice = JSON.parse(data)?.choices?.[0];
        understood ||= !!choice;
        // A service that does not stream sends one message.
        read(choice?.delta?.content ?? choice?.message?.content ?? '');
      } catch {}
    };
    for await (const chunk of (res.body ?? []) as AsyncIterable<Uint8Array>) {
      events += decoder.decode(chunk, { stream: true });
      const lines = events.split('\n');
      events = lines.pop()!;
      for (const line of lines) {
        if (line.startsWith('data:')) take(line.slice(5));
        else plain += line;
      }
      if (events.length + plain.length > MAX_REPLY_BYTES) {
        throw new Error('the reply is too long');
      }
    }
    if (events.startsWith('data:')) take(events.slice(5));
    if (!understood) take(plain + events);
    if (!understood) {
      throw new RefusedError('the address does not answer like an AI service');
    }
  };
}

/** Google wraps its errors in an array, others do not. */
function errorIn(body: string): string {
  try {
    const json = JSON.parse(body);
    const message = (Array.isArray(json) ? json[0] : json)?.error?.message;
    if (typeof message === 'string') return message.slice(0, 300);
  } catch {}
  return 'the service refused the request';
}

/**
 * Asks again for lines that are missing, and after a fault. Lines the model
 * keeps leaving out stay as they were.
 */
export async function translateLines(
  ask: Ask,
  lines: string[],
  before: string[] = [],
  onLine: (index: number, text: string) => void = () => {},
  wait: (ms: number) => Promise<unknown> = sleep
): Promise<string[]> {
  const out: (string | undefined)[] = lines.map((l) =>
    l.trim() ? undefined : l
  );
  for (let attempt = 1; ; attempt++) {
    const missing = Object.fromEntries(
      lines.flatMap((line, i) =>
        out[i] === undefined ? [[String(i + 1), line]] : []
      )
    );
    const wanted = Object.keys(missing).length;
    if (!wanted || attempt > ATTEMPTS) break;
    let received = 0;
    let fault: unknown;
    try {
      await ask({ before, lines: missing }, (n, text) => {
        if (!(n in missing) || out[n - 1] !== undefined) return;
        received++;
        out[n - 1] = text;
        onLine(n - 1, text);
      });
    } catch (error) {
      fault = error;
    }
    // A model with short replies needs several for a whole film.
    if (received > wanted / 10) attempt = 0;
    if (!fault) continue;
    if (fault instanceof RefusedError || attempt >= ATTEMPTS) throw fault;
    const { busy, retryAfter } = fault as {
      busy?: boolean;
      retryAfter?: number;
    };
    // Free plans count requests per minute.
    const seconds = busy
      ? (retryAfter ?? 10 * 2 ** Math.max(attempt - 1, 0))
      : attempt;
    await wait(Math.min(seconds, 60) * 1000);
  }
  return out.map((line, i) => line ?? lines[i]);
}

let store: Cache<string, string[]> | undefined;
/** Finished parts are kept, so a later view is quick and costs nothing. */
const finished = () =>
  (store ??= Cache.getInstance<string, string[]>(
    'subtitle-translation',
    50_000,
    appConfig.bootstrap.redisUri ? 'redis' : 'sql'
  ));

const readyKey = (language: string, url: string) =>
  `ready:${getSimpleTextHash(`${language} ${url}`)}`;

const isReady = (language: string, url: string): Promise<boolean> =>
  finished()
    .get(readyKey(language, url))
    .then(Boolean, () => false);

interface Job {
  cues: ReturnType<typeof parseCues>;
  texts: (string | undefined)[];
  error?: string;
  done: Promise<void>;
}

const jobs = new Map<string, Job>();

async function run(
  job: Job,
  service: TranslationService,
  language: string,
  url: string
): Promise<void> {
  const res = await makeRequest(url, { timeout: 10_000 });
  if (!res.ok) throw new Error(`the subtitle answered with ${res.status}`);
  const bytes = await readBodyCapped(res, MAX_SOURCE_BYTES);
  job.cues = parseCues(convertSubtitle(decode(bytes), 'srt', 'srt').body);
  if (!job.cues.length) throw new Error('the subtitle holds no text');

  const ask = askOf(service, language);
  const all = job.cues.map((cue) => cue.text);
  const size = service.whole ? all.length : LINES_PER_REQUEST;
  const starts: number[] = [];
  for (let i = 0; i < all.length; i += size) starts.push(i);

  const work = async () => {
    while (!job.error && starts.length) {
      const at = starts.shift()!;
      const lines = all.slice(at, at + size);
      const key = getSimpleTextHash(
        JSON.stringify([service.model, language, lines])
      );
      let texts = await finished()
        .get(key)
        .catch(() => undefined);
      if (!texts) {
        const before = all.slice(Math.max(0, at - CONTEXT_LINES), at);
        texts = await translateLines(ask, lines, before, (i, text) => {
          job.texts[at + i] = text;
        });
        await finished()
          .set(key, texts, KEEP_SECONDS)
          .catch(() => undefined);
      }
      texts.forEach((text, i) => (job.texts[at + i] = text));
    }
  };
  await Promise.all(
    Array.from({ length: PARALLEL_REQUESTS }, () =>
      work().catch((error) => {
        // The other requests would most likely fail the same way.
        job.error ??= messageOf(error);
      })
    )
  );
  if (!job.error) {
    await finished()
      .set(readyKey(language, url), [], KEEP_SECONDS)
      .catch(() => undefined);
  }
}

function decode(bytes: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Lines that are not ready stay in the original language, now and then with a note. */
export function renderTranslation(
  cues: Job['cues'],
  texts: (string | undefined)[],
  note: string
): string {
  let untranslated = 0;
  return cuesToSrt(
    cues.map((cue, i) => {
      const text = texts[i];
      if (text !== undefined) return { ...cue, text };
      return untranslated++ % NOTE_EVERY
        ? cue
        : { ...cue, text: `[${note}]\n${cue.text}` };
    })
  );
}

function jobFor(service: TranslationService, language: string, url: string) {
  const key = JSON.stringify([service, language, url]);
  const running = jobs.get(key);
  if (running) return running;
  const job: Job = { cues: [], texts: [], done: Promise.resolve() };
  job.done = run(job, service, language, url)
    .catch((error) => {
      job.error = messageOf(error);
    })
    .finally(() => {
      jobs.delete(key);
      if (job.error) {
        logger.warn({ language, error: job.error }, 'translation failed');
      }
    });
  jobs.set(key, job);
  return job;
}

/** Translates ahead of time. False when it did not work out. */
export async function prepareTranslation(
  service: TranslationService,
  language: string,
  url: string
): Promise<boolean> {
  const job = jobFor(service, language, url);
  await job.done;
  return !job.error;
}

/**
 * Answers in time for a player, with the part that is ready. The rest goes on
 * in the background, for when the subtitle is chosen again.
 */
export async function translateSubtitle(
  service: TranslationService,
  language: string,
  url: string
): Promise<{ body: string; complete: boolean; done: Promise<void> }> {
  const job = jobFor(service, language, url);
  const ended = await Promise.race([
    job.done.then(() => true),
    sleep(WAIT_MS, false, { ref: false }),
  ]);
  if (!job.cues.length) {
    throw new Error(job.error ?? 'the subtitle took too long to download');
  }
  return {
    body: renderTranslation(
      job.cues,
      job.texts,
      job.error
        ? `Translation stopped. ${job.error}`
        : 'Still translating. Choose this subtitle again in a minute.'
    ),
    complete: ended && !job.error,
    done: job.done,
  };
}

/** One line, to see whether the service, key and model work. */
export async function testTranslation(
  service: TranslationService,
  language: string
): Promise<string> {
  let reply = '';
  await askOf(service, language)(
    { before: [], lines: { 1: 'Good evening. Nice to see you again.' } },
    (_, text) => (reply ||= text)
  );
  if (!reply) throw new Error('the model did not follow the instructions');
  return reply;
}
