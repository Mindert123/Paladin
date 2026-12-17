import { config as appConfig } from '../../config/index.js';
import type { Manifest, MetaPreview } from '../../db/schemas.js';
import {
  Cache,
  HOME_ROWS,
  createLogger,
  ExtrasParser,
  homeRow,
  isOwnRow,
  isTop10,
  makeRequest,
  type HomeRow,
} from '../../utils/index.js';
import { inEnglish } from './anime.js';
import { filteredTitles, listedTitles, topTitles } from './own-titles.js';
import { THEMED_TITLES } from './themed-titles.js';
import { withLoveTitles } from './with-love.js';

const logger = createLogger('home-rows');

const PAGE = 100;
/** How many titles Cinemeta gives at a time. */
const STEP = 50;
const RATED = 7.5;
const HOURS = 60 * 60;
export interface Title extends MetaPreview {
  released?: string | null;
  popularity?: number | null;
}

const cache = Cache.getInstance<string, MetaPreview[]>('home-rows', 500);
const building = new Map<string, Promise<MetaPreview[]>>();

async function titles(url: string): Promise<Title[]> {
  const response = await makeRequest(url, {
    timeout: 15000,
    ignoreRecursion: true,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { metas } = (await response.json()) as { metas?: Title[] };
  return Array.isArray(metas) ? metas : [];
}

/** Every page that could be read. One that fails only makes the row shorter. */
async function all(urls: string[]): Promise<Title[]> {
  const pages = await Promise.allSettled(urls.map(titles));
  const read = pages.flatMap((p) =>
    p.status === 'fulfilled' ? [p.value] : []
  );
  if (!read.length) throw (pages[0] as PromiseRejectedResult).reason;
  return read.flat();
}

const cinemeta = (type: string, list: string, genre?: string, page = 0) => {
  const extras = [
    genre && `genre=${encodeURIComponent(genre)}`,
    page && `skip=${page * STEP}`,
  ].filter(Boolean);
  return `${appConfig.presets.cinemeta.url[0]}/catalog/${type}/${[list, extras.join('&')].filter(Boolean).join('/')}.json`;
};

/** A title by its IMDb id. One that can't be read is left out. */
async function title(type: string, id: string): Promise<Title | undefined> {
  const response = await makeRequest(
    `${appConfig.presets.cinemeta.url[0]}/meta/${type}/${id}.json`,
    { timeout: 15000, ignoreRecursion: true }
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return ((await response.json()) as { meta?: Title }).meta;
}

const pages = (count: number) => Array.from({ length: count }, (_, i) => i);
const years = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => String(from + i));

const yearOf = (title: Title) => parseInt(String(title.releaseInfo), 10);
const byPopularity = (a: Title, b: Title) =>
  (b.popularity ?? 0) - (a.popularity ?? 0);

async function fetchTitles({ id, type, source }: HomeRow): Promise<Title[]> {
  switch (source.from) {
    case 'theme': {
      const ids = THEMED_TITLES[id].trim().split(/\s+/);
      const found = await Promise.allSettled(ids.map((i) => title(type, i)));
      const known = found.flatMap((f) =>
        f.status === 'fulfilled' ? (f.value ?? []) : []
      );
      // Half a list would stay for hours, so rather none and try again.
      if (known.length < ids.length / 2) throw new Error('titles are missing');
      return known;
    }
    case 'popular':
      return all(pages(4).map((p) => cinemeta(type, 'top', source.genre, p)));
    case 'rated':
      return (
        await all(pages(8).map((p) => cinemeta(type, 'top', source.genre, p)))
      ).filter((title) => Number(title.imdbRating) >= RATED);
    case 'new': {
      const last = new Date().getFullYear() - 1;
      return (
        await all(
          years(last, 2).flatMap((year) =>
            pages(3).map((p) => cinemeta(type, 'year', year, p))
          )
        )
      )
        .filter((title) => yearOf(title) >= last)
        .sort(byPopularity);
    }
    case 'lately': {
      // Most are far from the top of their year, so this reads deep into it.
      const last = new Date().getFullYear() - 2;
      return (
        await all(
          years(last, 3).flatMap((year) =>
            pages(12).map((p) => cinemeta(type, 'year', year, p))
          )
        )
      )
        .filter(
          (title) =>
            yearOf(title) >= last &&
            source.about.test(`${title.name} ${title.description ?? ''}`)
        )
        .sort((a, b) => yearOf(b) - yearOf(a) || byPopularity(a, b));
    }
    case 'decade':
      return (
        await all(
          years(source.since, 10).flatMap((year) =>
            pages(2).map((p) => cinemeta(type, 'year', year, p))
          )
        )
      )
        .filter(
          (title) =>
            yearOf(title) >= source.since && yearOf(title) < source.since + 10
        )
        .sort(byPopularity);
    case 'service': {
      const config = Buffer.from(source.code).toString('base64');
      return titles(
        `${appConfig.presets.streamingCatalogs.url[0]}/${config}/catalog/${type}/${source.code}.json`
      );
    }
    case 'list':
      return listedTitles(source.list, type, (id) => title(type, id));
    case 'withlove':
      return withLoveTitles(type, (id) => title(type, id));
    case 'top10':
      return topTitles(source, type);
    case 'filters':
      return filteredTitles(source, type);
    case 'anime': {
      const config = encodeURIComponent(
        JSON.stringify({ cinemeta: 'on', [source.code]: 'on' })
      );
      return inEnglish(
        await titles(
          `${appConfig.presets.animeCatalogs.url[0]}/${config}/catalog/anime/${source.code}.json`
        )
      );
    }
  }
}

/** The titles that can be opened and are out, without doubles. */
export function tidy(found: Title[], type: string, now = Date.now()) {
  const seen = new Set<string>();
  return found.flatMap((title): MetaPreview[] => {
    const { id, name, poster, background, logo, description } = title;
    if (
      !id?.startsWith('tt') ||
      (title.type && title.type !== type) ||
      seen.has(id) ||
      (title.released && Date.parse(title.released) > now)
    )
      return [];
    seen.add(id);
    const { releaseInfo, released, imdbRating, genres } = title;
    return [
      {
        ...{ id, type, name, poster, background, logo, description },
        ...{ releaseInfo, released, imdbRating, genres },
      },
    ];
  });
}

/** Everyone sees the same rows, so they are made once for all. */
async function contents(row: HomeRow): Promise<MetaPreview[]> {
  // One that someone made can change, and keeps its id.
  const key = isOwnRow(row.id)
    ? JSON.stringify([row.type, row.source])
    : row.id;
  const cached = await cache.get(key);
  if (cached) return cached;
  let pending = building.get(key);
  if (!pending) {
    pending = fetchTitles(row)
      .then(async (found) => {
        const metas = tidy(found, row.type);
        if (metas.length)
          await cache.set(
            key,
            metas,
            (row.source.from === 'theme' ? 72 : 6) * HOURS
          );
        return metas;
      })
      .finally(() => building.delete(key));
    building.set(key, pending);
  }
  return pending;
}

const rowsOf = (ids: string) =>
  ids.split(',').flatMap((id) => homeRow(id) ?? []);

/** Rows for the home screen, so there is something on it without any setup. */
export const HomeRows = {
  manifest: (ids: string): Manifest => ({
    id: 'paladin.home-rows',
    name: 'Home rows',
    version: '1.0.0',
    description: 'Rows of titles for the home screen.',
    types: ['movie', 'series'],
    resources: ['catalog'],
    catalogs: rowsOf(ids).map(({ id, name, type }) => ({
      ...{ id, name, type },
      // There is no second page of a Top 10.
      extra: isTop10(id) ? [] : [{ name: 'skip' }],
    })),
  }),

  /** The first titles of a catalog that is being made, and how many there are. */
  async preview(entry: string) {
    const row = isOwnRow(entry) ? homeRow(entry) : undefined;
    const metas = row ? await contents(row) : [];
    return {
      total: metas.length,
      titles: metas.slice(0, 12).map(({ id, name, poster }) => ({
        ...{ id, name, poster },
      })),
    };
  },

  /** Every title of a row. */
  async titles(id: string): Promise<MetaPreview[]> {
    const row = homeRow(id);
    return row ? contents(row) : [];
  },

  async catalog(ids: string, id: string, extras?: string) {
    const row = rowsOf(ids).find((r) => r.id === id);
    if (!row) return [];
    try {
      const skip = new ExtrasParser(extras).skip ?? 0;
      return (await contents(row)).slice(skip, skip + PAGE);
    } catch (error) {
      logger.warn(
        { row: id, error: error instanceof Error ? error.message : error },
        'could not make a home row'
      );
      throw error;
    }
  },
};
