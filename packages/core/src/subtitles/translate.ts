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
import {
  isRefusedUrl,
  isUnsafeRemoteUrl,
  makeRequest,
  readBodyCapped,
} from '../utils/http/index.js';
import { parseRetryAfter } from '../utils/http/cooldown.js';
import { LANGUAGES } from '../utils/language-list.js';
import { languageToIso6392B } from '../utils/languages.js';

const logger = createLogger('subtitles');

/** Nuvio gives up on a subtitle after 15 seconds. */
const WAIT_MS = 12_000;
const LINES_PER_REQUEST = 100;
const PARALLEL_REQUESTS = 4;
const CONTEXT_LINES = 6;
const LINES_AFTER = 3;
/** Raise it when the prompt changes, or earlier translations stay. */
const PROMPT_VERSION = 2;
const ATTEMPTS = 4;
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const MAX_REPLY_BYTES = 2 * 1024 * 1024;
const KEEP_SECONDS = 365 * 24 * 60 * 60;
/** How many finished translations of a title are kept per language. */
const MAX_SHARED = 5;
/** How often the note about unfinished lines comes back while watching. */
const NOTE_EVERY = 40;

/** A service with OpenAI's chat completions API. */
export interface TranslationService {
  baseUrl: string;
  apiKey?: string;
  model: string;
  /** The whole subtitle in one request, instead of parts of 100 lines. */
  whole?: boolean;
  /** Translate it anew, also when someone else on this server had it made. */
  alone?: boolean;
  /** Takes over when the first reached its limit, or fails. */
  backup?: Omit<TranslationService, 'backup' | 'whole' | 'alone'>;
}

/** What is said around the lines to translate. */
interface Around {
  before: string[];
  after: string[];
}

/** Reports each line as it arrives, so a reply that breaks off still counts. */
type Ask = (
  body: Around & { lines: Record<string, string> },
  got: (line: number, text: string) => void
) => Promise<void>;

/** What a translation's address holds. */
const About = z.object({
  type: z.string(),
  id: z.string(),
  language: z.enum(LANGUAGES),
});
const Translation = z.union([
  About.extend({
    url: z.url({ protocol: /^https?$/ }),
    from: z.string(),
  }),
  // One that is finished, by anyone. Their addon's address may hold a key.
  About.extend({ shared: z.string() }),
]);
export type Translation = z.infer<typeof Translation>;
type ToMake = Extract<Translation, { url: string }>;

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
  const { backup } = settings;
  const backupKey = userData.subtitleTranslationBackupKey;
  return {
    baseUrl: settings.baseUrl,
    model: settings.model,
    whole: settings.whole,
    alone: settings.shared === false,
    apiKey: userData.subtitleTranslationKey,
    // The same service without a key is one that is not filled in yet.
    ...(backup?.baseUrl &&
      backup.model &&
      (backupKey || backup.baseUrl !== settings.baseUrl) && {
        backup: {
          baseUrl: backup.baseUrl,
          model: backup.model,
          apiKey: backupKey,
        },
      }),
  };
}

/**
 * What to translate from, best first: English, as models know it best and most
 * other subtitles were made from it.
 */
export function translationSources(
  subtitles: Subtitle[],
  language: string
): { url: string; from: string }[] {
  const sources = subtitles
    .filter((s) => /^https?:/i.test(s.url) && !readSubtitleEnrichment(s).forced)
    .flatMap((s) => {
      const from = subtitleLanguage(s.lang).name;
      return from && from !== language ? [{ url: s.url, from }] : [];
    });
  return [
    ...sources.filter((s) => s.from === 'English'),
    ...sources.filter((s) => s.from !== 'English'),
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
    // Finished ones first, as those cost nothing.
    const shared =
      settings?.shared === false
        ? []
        : await sharedTranslations({ type, id, language });
    const sources = [
      ...shared.map(({ key, from }) => ({ from, at: { shared: key } })),
      ...translationSources(subtitles, language)
        .filter(
          ({ url }) => !shared.some((s) => s.key === keyOf(language, url))
        )
        .map(({ url, from }) => ({ from, at: { url, from } })),
    ];
    return sources.slice(0, settings?.choices ?? 1).map((source, i) => {
      const translation: Translation = { type, id, language, ...source.at };
      const file = Buffer.from(JSON.stringify(translation));
      return {
        id: `AI ${lang} ${i + 1}`,
        url: `${base}/${file.toString('base64url')}.srt`,
        lang,
        label: `Translated from ${source.from}`,
      };
    });
  });
  return (await Promise.all(offers)).flat();
}

/** The service said no in a way that asking again does not change. */
export class RefusedError extends Error {}

/** It has had enough requests for now. */
export class BusyError extends Error {
  constructor(
    message: string,
    /** In seconds, where it says so. */
    readonly retryAfter?: number
  ) {
    super(message);
  }
}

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

export const instructions = (language: string, title?: string) =>
  `You translate the subtitles of ${title ? `"${title}"` : 'a film or series'} into ${language}.
You get a JSON object: "lines" holds numbered subtitles in order. "before" and "after" hold what is said around them, for context only.
Reply with nothing but a JSON object that has the same numbers as "lines", each with its translation.
Never merge, split, skip or renumber. A sentence that runs over several numbers stays spread over them.
Write ${language} as people really speak it, as short as the original so it can be read in time.
Translate what is meant, not word for word: use a ${language} expression for an idiom or joke.
Keep the tone, including slang and swearing. If ${language} has formal and informal address, choose by how the characters relate, and keep to it.
Keep names, line breaks, dashes, music signs and tags such as <i>.`;

/** An address on its own is enough, as nearly all services use /v1. */
export function serviceUrl(baseUrl: string, path: string): string {
  const base = baseUrl.trim().replace(/\/+$/, '');
  return `${base}${new URL(base).pathname === '/' ? '/v1' : ''}/${path}`;
}

/** An AI on someone's own computer answers slowly, and one request at a time. */
const isOwn = (service: Pick<TranslationService, 'baseUrl'>) =>
  isUnsafeRemoteUrl(service.baseUrl);

async function send(
  service: Pick<TranslationService, 'baseUrl' | 'apiKey'>,
  path: string,
  options: Pick<
    Parameters<typeof makeRequest>[1],
    'method' | 'timeout' | 'body' | 'headers'
  >
) {
  const url = serviceUrl(service.baseUrl, path);
  if (await isRefusedUrl(url)) {
    throw new RefusedError(
      'This Paladin may not connect to private addresses. Its owner can turn on “Allow private addresses” in the dashboard.'
    );
  }
  return makeRequest(url, {
    ...options,
    // Every batch goes to the same address, and a full one is waited out here.
    ignoreRecursion: true,
    ignoreCooldown: true,
    headers: {
      ...options.headers,
      ...(service.apiKey && { Authorization: `Bearer ${service.apiKey}` }),
    },
  });
}

/** The models someone can choose from, or none when the service does not say. */
export async function translationModels(
  service: Pick<TranslationService, 'baseUrl' | 'apiKey'>
): Promise<string[]> {
  const res = await send(service, 'models', { timeout: 10_000 });
  const body = await readBodyCapped(res, MAX_SOURCE_BYTES);
  if (!res.ok) return [];
  const { data } = z
    .object({ data: z.array(z.object({ id: z.string() })) })
    .parse(JSON.parse(body.toString()));
  // Google puts "models/" in front of each.
  return data.map(({ id }) => id.replace(/^models\//, '')).sort();
}

/** How long a model may think first, where it would by itself take too long. */
export function effortFor(
  service: Pick<TranslationService, 'baseUrl' | 'model'>
): { reasoning_effort?: string } {
  // Thinking takes a home computer minutes, and fills what it can read.
  if (isOwn(service)) return { reasoning_effort: 'none' };
  // Gemini's larger models can't go without. Lite hardly does already.
  return /\.googleapis\.com\//.test(service.baseUrl) &&
    !service.model.includes('lite')
    ? { reasoning_effort: 'low' }
    : {};
}

type Message = { role: 'system' | 'user'; content: string };

/** Sends messages to one service, and hands over the reply as it comes in. */
async function converse(
  service: TranslationService,
  messages: Message[],
  onText: (text: string) => void,
  timeout: number
): Promise<void> {
  const request = (extra: object) =>
    send(service, 'chat/completions', {
      method: 'POST',
      // Streamed, so this only ends a reply that never finishes.
      timeout: isOwn(service) ? 15 * 60_000 : timeout,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: service.model,
        stream: true,
        messages,
        ...extra,
      }),
    });
  const effort = effortFor(service);
  let res = await request(effort);
  if (res.status === 400 && effort.reasoning_effort) {
    // Not every program or model knows the setting.
    await readBodyCapped(res, MAX_REPLY_BYTES);
    res = await request({});
  }
  if (!res.ok) {
    const text = (await readBodyCapped(res, MAX_REPLY_BYTES)).toString();
    const message = `${res.status}: ${errorIn(text)}`;
    if (res.status === 429) {
      throw new BusyError(
        `Your AI service has had enough requests for now (${message}). Wait a while, or use another key`,
        parseRetryAfter(res.headers.get('retry-after'))
      );
    }
    throw res.status >= 500 ? new Error(message) : new RefusedError(message);
  }
  const decoder = new TextDecoder();
  let events = '';
  let plain = '';
  let understood = false;
  const take = (data: string) => {
    try {
      const choice = JSON.parse(data)?.choices?.[0];
      understood ||= !!choice;
      // A service that does not stream sends one message.
      onText(choice?.delta?.content ?? choice?.message?.content ?? '');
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
    throw new RefusedError('The address does not answer like an AI service');
  }
}

/** Until when a service is left alone, as it reached its limit or said no. */
const resting = new Map<string, number>();
const REST_SECONDS = 60;

/**
 * Uses the service, or its backup as long as the first can't. With both at
 * their limit, the one that says so decides how long to wait.
 */
export async function withBackup<T>(
  { backup, ...first }: TranslationService,
  use: (service: TranslationService) => Promise<T>,
  now = Date.now
): Promise<T> {
  const all = (backup ? [first, backup] : [first]).map((service) => ({
    service,
    key: getSimpleTextHash(
      JSON.stringify([service.baseUrl, service.model, service.apiKey])
    ),
  }));
  const ready = all.filter(({ key }) => (resting.get(key) ?? 0) <= now());
  const faults: unknown[] = [];
  for (const { service, key } of ready.length ? ready : all) {
    try {
      const result = await use(service);
      resting.delete(key);
      return result;
    } catch (error) {
      faults.push(error);
      if (error instanceof BusyError || error instanceof RefusedError) {
        const seconds =
          (error instanceof BusyError && error.retryAfter) || REST_SECONDS;
        resting.set(key, now() + Math.min(seconds, 3600) * 1000);
      }
    }
  }
  // One that is only busy can still do it later.
  throw (
    faults.find((f) => f instanceof BusyError) ??
    faults.find((f) => !(f instanceof RefusedError)) ??
    faults[0]
  );
}

/** Sends messages and returns the reply, from the backup if it has to. */
export const askAi = (
  service: TranslationService,
  messages: Message[],
  {
    timeout = 60_000,
    reader,
  }: {
    timeout?: number;
    /** Takes the reply as it comes in, anew for each service that is asked. */
    reader?: () => (text: string) => void;
  } = {}
): Promise<string> =>
  withBackup(service, async (one) => {
    let reply = '';
    const read = reader?.();
    try {
      await converse(
        one,
        messages,
        (text) => {
          reply += text;
          read?.(text);
        },
        timeout
      );
    } catch (error) {
      throw (error as Error)?.name === 'TimeoutError'
        ? new Error(
            `${one.model} took too long to answer. Try again later, or choose a smaller model`
          )
        : error;
    }
    return reply;
  });

const askOf =
  (service: TranslationService, language: string, title?: string): Ask =>
  async (body, got) => {
    await askAi(
      service,
      [
        { role: 'system', content: instructions(language, title) },
        { role: 'user', content: JSON.stringify(body) },
      ],
      {
        timeout: 60_000 + Object.keys(body.lines).length * 500,
        reader: () => lineReader(got),
      }
    );
  };

/** Google wraps its errors in an array, and not all use OpenAI's shape. */
export function errorIn(body: string): string {
  try {
    const json = JSON.parse(body);
    const error = Array.isArray(json) ? json[0] : json;
    const message = [
      error?.error?.message,
      error?.error,
      error?.message,
      error?.detail,
    ].find((m) => typeof m === 'string');
    if (message) return message.slice(0, 300);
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
  around: Around = { before: [], after: [] },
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
      await ask({ ...around, lines: missing }, (n, text) => {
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
    // Free plans count requests per minute.
    const seconds =
      fault instanceof BusyError
        ? (fault.retryAfter ?? 10 * 2 ** Math.max(attempt - 1, 0))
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

const keyOf = (language: string, url: string) =>
  getSimpleTextHash(`${PROMPT_VERSION} ${language} ${url}`);

type About = z.infer<typeof About>;
const sharedKey = ({ type, id, language }: About) =>
  `shared:${PROMPT_VERSION}:${language}:${type}:${id}`;

/**
 * The finished translations of a title, whoever on this server had them made
 * and with which service.
 */
export async function sharedTranslations(
  about: About
): Promise<{ key: string; from: string }[]> {
  const found = await finished()
    .get(sharedKey(about))
    .catch(() => undefined);
  return (found ?? []).map((entry) => {
    const space = entry.indexOf(' ');
    return { key: entry.slice(0, space), from: entry.slice(space + 1) };
  });
}

const sharedText = (key: string): Promise<string | undefined> =>
  finished()
    .get(`text:${key}`)
    .then(
      (text) => text?.[0],
      () => undefined
    );

// ponytail: anyone with a setup here can add to this, fine among people who
// share a server. A public one would want it per group of accounts.
async function share(about: About, key: string, from: string, body: string) {
  // Made anew by someone who wanted their own. The others keep what they have.
  if (await sharedText(key)) return;
  await finished().set(`text:${key}`, [body], KEEP_SECONDS);
  const others = (await sharedTranslations(about)).filter((s) => s.key !== key);
  await finished().set(
    sharedKey(about),
    [...others.slice(0, MAX_SHARED - 1), { key, from }].map(
      (s) => `${s.key} ${s.from}`
    ),
    KEEP_SECONDS
  );
}

interface Job {
  cues: ReturnType<typeof parseCues>;
  texts: (string | undefined)[];
  error?: string;
  done: Promise<void>;
}

/** Looks up what is being translated. The AI may know it. */
type TitleOf = () => Promise<string | undefined>;

const jobs = new Map<string, Job>();

async function run(
  job: Job,
  service: TranslationService,
  { url, from, ...about }: ToMake,
  titleOf: TitleOf
): Promise<void> {
  const { language } = about;
  const knownTitle = Promise.race([
    titleOf().catch(() => undefined),
    sleep(5_000, undefined, { ref: false }),
  ]);
  const res = await makeRequest(url, { timeout: 10_000 });
  if (!res.ok) throw new Error(`the subtitle answered with ${res.status}`);
  const bytes = await readBodyCapped(res, MAX_SOURCE_BYTES);
  job.cues = parseCues(convertSubtitle(decode(bytes), 'srt', 'srt').body);
  if (!job.cues.length) throw new Error('the subtitle holds no text');

  const ask = askOf(service, language, await knownTitle);
  const own = isOwn(service);
  const all = job.cues.map((cue) => cue.text);
  const size = service.whole
    ? all.length
    : // Ollama reads no more than 4096 tokens at once, unless told otherwise.
      LINES_PER_REQUEST /
      (own || (service.backup && isOwn(service.backup)) ? 2 : 1);
  const starts: number[] = [];
  for (let i = 0; i < all.length; i += size) starts.push(i);

  const work = async () => {
    while (!job.error && starts.length) {
      const at = starts.shift()!;
      const lines = all.slice(at, at + size);
      const key = getSimpleTextHash(
        JSON.stringify([PROMPT_VERSION, service.model, language, lines])
      );
      let texts = await finished()
        .get(key)
        .catch(() => undefined);
      if (!texts) {
        const around = {
          before: all.slice(Math.max(0, at - CONTEXT_LINES), at),
          after: all.slice(at + size, at + size + LINES_AFTER),
        };
        texts = await translateLines(ask, lines, around, (i, text) => {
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
    Array.from({ length: own ? 1 : PARALLEL_REQUESTS }, () =>
      work().catch((error) => {
        // The other requests would most likely fail the same way.
        job.error ??= messageOf(error);
      })
    )
  );
  if (!job.error) {
    const body = renderTranslation(job.cues, job.texts, '');
    await share(about, keyOf(language, url), from, body).catch(() => undefined);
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

/** Whoever asks while it is being translated gets the same one, if they share. */
function jobFor(
  service: TranslationService,
  translation: ToMake,
  titleOf: TitleOf
) {
  const { language, url } = translation;
  const key = keyOf(language, url) + (service.alone ? service.model : '');
  const running = jobs.get(key);
  if (running) return running;
  const job: Job = { cues: [], texts: [], done: Promise.resolve() };
  job.done = run(job, service, translation, titleOf)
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
  translation: ToMake,
  titleOf: TitleOf
): Promise<boolean> {
  const job = jobFor(service, translation, titleOf);
  await job.done;
  return !job.error;
}

/**
 * Answers in time for a player, with the part that is ready. The rest goes on
 * in the background, for when the subtitle is chosen again.
 */
export async function translateSubtitle(
  service: TranslationService,
  translation: Translation,
  titleOf: TitleOf
): Promise<{ body: string; complete: boolean; done: Promise<void> }> {
  const shared = 'shared' in translation;
  const key = shared
    ? translation.shared
    : keyOf(translation.language, translation.url);
  const text = service.alone && !shared ? undefined : await sharedText(key);
  if (text) return { body: text, complete: true, done: Promise.resolve() };
  if ('shared' in translation) {
    throw new Error('this translation is no longer kept');
  }
  const job = jobFor(service, translation, titleOf);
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

/** An idiom, a pun, swearing and sarcasm: what a poor translation gets wrong. */
const TEST_LINES = [
  "It's raining cats and dogs, and you forgot the damn umbrella?",
  '- You said it would be a piece of cake!\n- I was talking about dessert.',
  "My ex called. I let it ring. Best talk we've had in years.",
  "Relax, I've done this a hundred times. Well, twice. Okay, I saw a video.",
];

/** Shows that the service, key and model work, and how natural it sounds. */
export async function testTranslation(
  service: TranslationService,
  language: string
): Promise<{ from: string; to: string }[]> {
  const found = new Map<number, string>();
  await askOf(service, language)(
    {
      before: [],
      lines: Object.fromEntries(TEST_LINES.map((line, i) => [i + 1, line])),
      after: [],
    },
    (n, text) => found.set(n, text)
  );
  const lines = TEST_LINES.flatMap((from, i) => {
    const to = found.get(i + 1);
    return to ? [{ from, to }] : [];
  });
  if (!lines.length)
    throw new Error('the model did not follow the instructions');
  return lines;
}
