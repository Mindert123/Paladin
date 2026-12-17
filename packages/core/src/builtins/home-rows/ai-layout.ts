import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { createLogger } from '../../logging/logger.js';
import { askAi, type TranslationService } from '../../subtitles/translate.js';
import {
  HOME_ROWS,
  homeRow,
  OWN_GENRES,
  ownRowEntry,
  type HomeRow,
} from '../../utils/home-rows.js';
import {
  NUVIO_SERVICES,
  NUVIO_THEMES,
  nuvioService,
  nuvioServiceRegion,
  nuvioTheme,
} from '../../utils/nuvio-services.js';
import { HomeRows } from './index.js';

const logger = createLogger('home-rows');

/** A home screen a model came up with, with only what Paladin can show. */
export interface AiLayout {
  name: string;
  /** Rows of titles, as the addon keeps them. */
  rows: string[];
  /** The ids of services and themes, which are its folders. */
  collections: { title: string; folders: string[] }[];
}

export interface LayoutWish {
  /** What someone likes, in their own words. */
  wish: string;
  /** What to change, when there is one already. */
  before?: AiLayout;
  language: string;
  region: string;
}

const MAX_ROWS = 16;
const MAX_COLLECTIONS = 5;
const MAX_FOLDERS = 16;
/** A row someone has to look for is no use on a home screen. */
const FEWEST_TITLES = 5;

const nameOf = (type: 'language' | 'region', code: string) =>
  new Intl.DisplayNames(['en'], { type }).of(code) ?? code;

const instructions = (language: string, region: string) =>
  `You put together the home screen of an app for films and series, for someone in ${nameOf('region', region)} who tells you what they like.
Reply with nothing but a JSON object:
{"name": a short name for this home screen,
 "rows": [rows of titles, the best fitting first],
 "collections": [{"title": short, "folders": [ids]}]}

"rows" has 6 to 12. Each is one of these ids:
${HOME_ROWS.filter(({ source }) => source.from !== 'filters')
  .map(({ id }) => id)
  .join(' ')}
Or one of your own, for anything these do not have:
{"name": short, "type": "movie" or "series", "sort": "popular", "new" or "top", "about": an actor, a director or a subject in one to three English words, "genre": ${Object.entries(
    OWN_GENRES
  )
    .map(([id, name]) => `"${id}" (${name})`)
    .join(
      ', '
    )}, "madeIn": a country as two capital letters, "since": year, "until": year, "minRating": IMDb rating from 1 to 10, "service": the id of a service}
Leave out of it what is not needed: everything you add leaves fewer titles. "about" holds one thing, never two.

"collections" has 1 to 4, each with 3 to 10 folders. The first is on top of the screen, above the rows. The ids of folders are:
Streaming services: ${servicesIn(region)
    .map(({ id }) => id)
    .join(' ')}
Themes: ${NUVIO_THEMES.map(({ id }) => id).join(' ')}

Follow what they ask closely, and leave out what they do not want. For children, choose only what suits them.
Write the name of the screen, of your own rows and of the collections in ${nameOf('language', language)}. Do not put "films" or "series" in the name of a row, as the app adds that.`;

const servicesIn = (region: string) =>
  NUVIO_SERVICES.filter((s) => nuvioServiceRegion(s, region) === region);

const short = z.string().trim().min(1).max(60);
const list = z.array(z.unknown()).catch([]);
const Reply = z.object({
  name: short.catch('My layout'),
  rows: list,
  collections: list,
});
const OwnRow = z
  .object({ name: short, type: z.enum(['movie', 'series']) })
  .loose();
const Collection = z.object({ title: short, folders: list });

/** Reads what a model said, and leaves out all that does not exist. */
export function readLayout(reply: string, region: string): AiLayout {
  const json = reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1);
  const { name, rows, collections } = Reply.parse(JSON.parse(json));
  const entries = rows.flatMap((row) => {
    if (typeof row === 'string')
      return homeRow(row) && !row.includes('.') ? row : [];
    const own = OwnRow.safeParse(row).data;
    if (!own) return [];
    const { name, type, ...filters } = own;
    // Goes through the same check as one that someone made by hand.
    const made = homeRow(
      ownRowEntry({
        id: `own-${randomBytes(6).toString('hex')}`,
        ...{ name, type },
        source: { ...filters, region, from: 'filters' } as HomeRow['source'],
      })
    );
    return made ? ownRowEntry(made) : [];
  });
  return {
    name,
    rows: [...new Set(entries)].slice(0, MAX_ROWS),
    collections: collections
      .flatMap((value) => {
        const { title, folders } = Collection.safeParse(value).data ?? {};
        const known = (folders ?? []).filter(
          (id): id is string =>
            typeof id === 'string' && !!(nuvioService(id) ?? nuvioTheme(id))
        );
        return title && known.length
          ? { title, folders: [...new Set(known)].slice(0, MAX_FOLDERS) }
          : [];
      })
      .slice(0, MAX_COLLECTIONS),
  };
}

/** How a model sees one it made before, as it can't read the entries. */
const described = ({ rows, ...layout }: AiLayout) => ({
  ...layout,
  rows: rows.map((entry) => {
    const row = homeRow(entry);
    if (row?.source.from !== 'filters') return entry;
    const { from: _, region: __, ...filters } = row.source;
    return { name: row.name, type: row.type, ...filters };
  }),
});

/** Has an AI service put together a home screen, and checks it has titles. */
export async function makeLayout(
  service: TranslationService,
  { wish, before, language, region }: LayoutWish
): Promise<AiLayout> {
  const reply = await askAi(
    service,
    [
      { role: 'system', content: instructions(language, region) },
      {
        role: 'user',
        content: before
          ? `You made this:\n${JSON.stringify(described(before))}\n\nGive all of it again, with this changed:\n${wish}`
          : wish,
      },
    ],
    // Cloudflare ends a request that takes longer than 100 seconds.
    { timeout: 80_000 }
  );
  let layout: AiLayout;
  try {
    layout = readLayout(reply, region);
  } catch {
    throw new Error(
      `${service.model} gave an answer Paladin can't read. Try again, or choose a larger model`
    );
  }
  const filled = await Promise.all(
    layout.rows.map((entry) =>
      HomeRows.preview(entry).then(
        // Only those made here can be empty.
        ({ total }) => !entry.includes('.') || total >= FEWEST_TITLES,
        () => true
      )
    )
  );
  const rows = layout.rows.filter((_, i) => filled[i]);
  logger.debug(
    { rows: rows.length, empty: layout.rows.length - rows.length },
    'an AI service made a home layout'
  );
  if (!rows.length && !layout.collections.length) {
    throw new Error('Nothing came out of that. Describe it in another way');
  }
  return { ...layout, rows };
}
