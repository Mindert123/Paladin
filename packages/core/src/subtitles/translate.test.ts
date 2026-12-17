import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Subtitle, UserData } from '../db/schemas.js';
import {
  BusyError,
  effortFor,
  errorIn,
  instructions,
  lineReader,
  offerTranslations,
  readTranslation,
  RefusedError,
  renderTranslation,
  serviceUrl,
  translateLines,
  translationServiceOf,
  withBackup,
} from './translate.js';

const now = async () => undefined;
const user = (settings: object) =>
  ({
    uuid: 'u',
    encryptedPassword: 'p',
    subtitleTranslation: {
      enabled: true,
      baseUrl: 'https://ai.example/v1',
      model: 'm',
      languages: ['Dutch'],
      ...settings,
    },
  }) as unknown as UserData;
const sub = (lang: string, extra: object = {}): Subtitle => ({
  id: lang,
  lang,
  url: `https://subs.example/${lang}.srt`,
  ...extra,
});

const upper = (
  lines: Record<string, string>,
  got: (n: number, t: string) => void
) => Object.entries(lines).forEach(([n, l]) => got(Number(n), l.toUpperCase()));

describe('translateLines', () => {
  it('asks again for lines the model left out, and only those', async () => {
    const asked: string[][] = [];
    const out = await translateLines(
      async ({ lines }, got) => {
        asked.push(Object.keys(lines));
        const { 2: skipped, ...rest } = lines;
        upper(asked.length === 1 ? rest : lines, got);
      },
      ['a', 'b', '', 'd']
    );
    assert.deepEqual(out, ['A', 'B', '', 'D']);
    assert.deepEqual(asked, [['1', '2', '4'], ['2']]);
  });

  it('keeps a line the model never returns', async () => {
    let calls = 0;
    const out = await translateLines(
      async (_, got) => {
        calls++;
        got(1, 'A');
      },
      ['a', 'b']
    );
    assert.deepEqual([out, calls], [['A', 'b'], 5]);
  });

  it('goes on where a reply broke off, however often', async () => {
    const lines = Array.from({ length: 60 }, (_, i) => `l${i}`);
    const out = await translateLines(
      async ({ lines }, got) => {
        upper(Object.fromEntries(Object.entries(lines).slice(0, 8)), got);
        throw new Error('cut');
      },
      lines,
      undefined,
      undefined,
      now
    );
    assert.deepEqual(
      out,
      lines.map((l) => l.toUpperCase())
    );
  });

  it('waits as long as a busy service asks, then goes on', async () => {
    const waits: number[] = [];
    let calls = 0;
    const out = await translateLines(
      async ({ lines }, got) => {
        if (!calls++) {
          throw new BusyError('429', 7);
        }
        upper(lines, got);
      },
      ['a'],
      undefined,
      undefined,
      async (ms) => waits.push(ms)
    );
    assert.deepEqual([out, waits], [['A'], [7000]]);
  });

  it('gives up on a service that keeps failing', async () => {
    let calls = 0;
    const failing = async () => {
      calls++;
      throw new Error('down');
    };
    await assert.rejects(
      translateLines(failing, ['a'], undefined, undefined, now),
      /down/
    );
    assert.equal(calls, 4);
  });
});

describe('asking a service', () => {
  it('adds /v1 to an address without a path, and keeps any other', () => {
    for (const [base, url] of [
      ['http://192.168.1.10:11434', 'http://192.168.1.10:11434/v1/models'],
      ['http://192.168.1.10:11434/', 'http://192.168.1.10:11434/v1/models'],
      ['http://nas:1234/v1/ ', 'http://nas:1234/v1/models'],
      ['https://api.z.ai/api/paas/v4', 'https://api.z.ai/api/paas/v4/models'],
    ]) {
      assert.equal(serviceUrl(base, 'models'), url);
    }
  });

  it('has Gemini think briefly, its Lite models as they are', () => {
    const google = 'https://generativelanguage.googleapis.com/v1beta/openai';
    const effort = (baseUrl: string, model: string) =>
      effortFor({ baseUrl, model }).reasoning_effort;
    assert.equal(effort(google, 'gemini-3.8-flash'), 'low');
    assert.equal(effort(google, 'gemini-3.5-flash-lite'), undefined);
    assert.equal(effort('https://api.openai.com/v1', 'm'), undefined);
    assert.equal(effort('http://192.168.1.10:11434', 'gemma3'), 'none');
  });

  it('finds the message in the errors of each service', () => {
    for (const body of [
      { error: { message: 'bad key', code: 401 } },
      [{ error: { message: 'bad key' } }],
      { code: 'invalid', error: 'bad key' },
      { message: 'bad key', type: 'x' },
      { detail: 'bad key' },
    ]) {
      assert.equal(errorIn(JSON.stringify(body)), 'bad key');
    }
    assert.equal(errorIn('<html>'), 'the service refused the request');
  });

  it('names the title only when it is known', () => {
    assert.match(
      instructions('Dutch', 'Heat (1995)'),
      /of "Heat \(1995\)" into/
    );
    assert.match(instructions('Dutch'), /of a film or series into Dutch/);
  });
});

describe('lineReader', () => {
  it('reads lines that arrive in pieces, whatever is around them', () => {
    const got: [number, string][] = [];
    const read = lineReader((n, text) => got.push([n, text]));
    const reply =
      'Sure!\n```json\n{"lines": {"1": "Zei je \\"5\\": nee?\\nJa.", "2": "42", "3": "half';
    for (const piece of reply.match(/.{1,3}/gs)!) read(piece);
    assert.deepEqual(got, [
      [1, 'Zei je "5": nee?\nJa.'],
      [2, '42'],
    ]);
  });
});

describe('offerTranslations', () => {
  const offer = (settings: object, found: Subtitle[]) =>
    offerTranslations(user(settings), 'series', 'tt1:1:2', found);

  it('translates from English when there is no subtitle in the language', async () => {
    const [first, ...more] = await offer({}, [sub('fre'), sub('eng')]);
    assert.equal(more.length, 0);
    assert.equal(first.lang, 'dut');
    assert.equal(first.label, 'Translated from English');
    const file = new URL(first.url).pathname.split('/').at(-1)!;
    assert.deepEqual(readTranslation(file.slice(0, -4)), {
      type: 'series',
      id: 'tt1:1:2',
      language: 'Dutch',
      url: 'https://subs.example/eng.srt',
      from: 'English',
    });
  });

  it('leaves a language alone that has a subtitle, unless asked', async () => {
    const found = [sub('eng'), sub('nld')];
    assert.deepEqual(await offer({}, found), []);
    assert.equal((await offer({ always: true }, found)).length, 1);
  });

  it('tells Brazilian from European Portuguese', async () => {
    const settings = { languages: ['Portuguese (Brazil)'] };
    assert.equal((await offer(settings, [sub('por')]))[0].lang, 'pob');
    assert.deepEqual(await offer(settings, [sub('pob')]), []);
  });

  it('offers nothing when off, or from forced subtitles only', async () => {
    assert.deepEqual(await offer({ enabled: false }, [sub('eng')]), []);
    assert.deepEqual(
      await offer({}, [sub('eng', { label: 'English forced' })]),
      []
    );
  });

  it('refuses an address that is not a web address', () => {
    const file = (url: string) =>
      Buffer.from(
        JSON.stringify({
          ...{ type: 'movie', id: 'tt1', language: 'Dutch' },
          ...{ url, from: 'English' },
        })
      ).toString('base64url');
    assert.ok(readTranslation(file('https://subs.example/a.srt')));
    assert.equal(readTranslation(file('file:///etc/passwd')), undefined);
    assert.equal(readTranslation('nonsense'), undefined);
  });
});

describe('renderTranslation', () => {
  it('keeps the timing, and notes what is not ready', () => {
    const cues = ['a', 'b'].map((text, i) => ({
      startMs: i * 1000,
      endMs: i * 1000 + 500,
      text,
    }));
    assert.equal(
      renderTranslation(cues, ['A'], 'Busy'),
      '1\n00:00:00,000 --> 00:00:00,500\nA\n\n2\n00:00:01,000 --> 00:00:01,500\n[Busy]\nb\n'
    );
  });
});

describe('a second key', () => {
  const service = {
    ...{ baseUrl: 'https://one.example', model: 'm', apiKey: 'first' },
    backup: { baseUrl: 'https://one.example', model: 'm', apiKey: 'second' },
  };

  it('takes over until the first may be asked again', async () => {
    const asked: (string | undefined)[] = [];
    let time = 0;
    let full = true;
    const use = () =>
      withBackup(
        service,
        async ({ apiKey }) => {
          asked.push(apiKey);
          if (full && apiKey === 'first') throw new BusyError('429', 30);
          return apiKey;
        },
        () => time
      );
    assert.equal(await use(), 'second');
    time = 20_000;
    assert.equal(await use(), 'second');
    full = false;
    time = 31_000;
    assert.equal(await use(), 'first');
    assert.deepEqual(asked, ['first', 'second', 'second', 'first']);
  });

  it('waits for the one that is busy when the other is refused', async () => {
    const failing = withBackup(service, async ({ apiKey }) => {
      throw apiKey === 'first'
        ? new BusyError('429', 5)
        : new RefusedError('401');
    });
    await assert.rejects(failing, (e) => e instanceof BusyError);
  });

  it('only counts once it is filled in', () => {
    const backup = { baseUrl: 'https://ai.example/v1', model: 'm' };
    const data = user({ backup });
    assert.equal(translationServiceOf(data)?.backup, undefined);
    data.subtitleTranslationBackupKey = 'k';
    assert.deepEqual(translationServiceOf(data)?.backup, {
      ...backup,
      apiKey: 'k',
    });
  });
});
