import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  timingSafeEqual,
} from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import pLimit from 'p-limit';
import { z } from 'zod';
import { config as appConfig } from '../config/index.js';
import { CoverLook } from '../db/schemas.js';
import type { MetaPreview, UserData } from '../db/schemas.js';
import { TMDB_IMAGES, tmdbFor } from '../jellyfin/tmdb-titles.js';
import { IdMappingDataset } from '../metadata/id-mappings.js';
import {
  createLogger,
  getCacheFolder,
  makeRequest,
  nuvioService,
} from '../utils/index.js';
import type { CoverArt, CoverShape } from './draw.js';

const logger = createLogger('covers');

/** Goes up when covers are drawn differently, so the old ones aren't kept. */
const VERSION = 1;
const METAHUB = 'https://images.metahub.space/';
/** Where a picture that comes with a title may be read from. */
const HOSTS = [METAHUB, TMDB_IMAGES, 'https://images.justwatch.com/'];
const MOST_BYTES = 20 * 1024 * 1024;
/** About 80 kB each. */
const MOST_KEPT = 4000;
const KEPT_MS = 60 * 24 * 60 * 60 * 1000;

/** All it takes to draw a cover, which is what its address holds. */
const Cover = z.object({
  v: z.literal(VERSION),
  shape: z.enum(['wide', 'tall']),
  style: CoverLook.shape.style.unwrap(),
  id: z.string(),
  type: z.enum(['movie', 'series']),
  name: z.string(),
  rank: z.number().optional(),
  genre: z.string().optional(),
  rating: z.string().optional(),
  year: z.string().optional(),
  /** The service whose Top 10 it is in. */
  service: z.string().optional(),
  language: z.string().optional(),
  /** What the title came with: its own picture, and its poster. */
  picture: z.string().optional(),
  poster: z.string().optional(),
  /** The TMDB keys of who it is for. */
  key: z.string().optional(),
  token: z.string().optional(),
});
type Cover = z.infer<typeof Cover>;

/* Addresses ---------------------------------------------------------------- */

const secret = (use: string) =>
  createHmac('sha256', appConfig.bootstrap.secretKey)
    .update(`cover-${use}`)
    .digest();
const stampOf = (text: Buffer) =>
  createHmac('sha256', secret('stamp')).update(text).digest().subarray(0, 16);

/**
 * The address holds someone's TMDB key, so it can't be read, and as nobody else
 * can make one, only what Paladin asks for is drawn. The same cover always has
 * the same address, or apps would load it again each time.
 */
export function packCover(cover: Cover): string {
  const text = Buffer.from(JSON.stringify(cover));
  const stamp = stampOf(text);
  const cipher = createCipheriv('aes-256-ctr', secret('key'), stamp);
  return Buffer.concat([
    ...[stamp, cipher.update(text), cipher.final()],
  ]).toString('base64url');
}

export function unpackCover(packed: string): Cover | undefined {
  const all = Buffer.from(packed, 'base64url');
  if (all.length < 18) return undefined;
  const stamp = all.subarray(0, 16);
  const cipher = createDecipheriv('aes-256-ctr', secret('key'), stamp);
  const text = Buffer.concat([cipher.update(all.subarray(16)), cipher.final()]);
  if (!timingSafeEqual(stamp, stampOf(text))) return undefined;
  return Cover.safeParse(JSON.parse(text.toString())).data;
}

/** "Action & Adventure" is too long for a cover. */
const genreOf = (genre?: string) => genre?.split(' & ')[0].slice(0, 24);

/** A title with a cover of Paladin's own, if it is one that can have it. */
export function withCover<T extends MetaPreview>(
  userData: UserData,
  item: T,
  type: string,
  {
    rank,
    shape,
    service,
  }: { rank?: number; shape?: CoverShape; service?: string } = {}
): T {
  const id = [(item as { imdb_id?: string | null }).imdb_id, item.id].find(
    (i) => i && /^(tt\d+|tmdb:\d+)$/.test(i)
  );
  const kind = item.type ?? type;
  if (!id || !item.name || (kind !== 'movie' && kind !== 'series')) return item;
  const look = userData.covers ?? {};
  const rating = Number(item.imdbRating);
  const address = (shape: CoverShape) =>
    `${appConfig.bootstrap.baseUrl}/covers/${packCover({
      ...{ v: VERSION, shape, id, type: kind, rank, service },
      style: look.style ?? 'glass',
      name: item.name!.slice(0, 120),
      genre: look.genre === false ? undefined : genreOf(item.genres?.[0]),
      rating: look.rating === false || !rating ? undefined : rating.toFixed(1),
      year:
        look.year === false
          ? undefined
          : /^\d{4}/.exec(String(item.releaseInfo ?? ''))?.[0],
      language: userData.homeLanguage,
      picture: (item as { background?: string | null }).background ?? undefined,
      poster: item.poster ?? undefined,
      key: userData.tmdbApiKey || undefined,
      token: userData.tmdbAccessToken || undefined,
    })}.jpg`;
  return {
    ...item,
    poster: address(shape ?? 'tall'),
    // Nuvio shows this one where it makes every row wide.
    landscapePoster: address('wide'),
    ...(shape === 'wide' && { posterShape: 'landscape' }),
  };
}

/* Pictures ----------------------------------------------------------------- */

async function read(url: string): Promise<Buffer> {
  const response = await makeRequest(url, {
    timeout: 10000,
    ignoreRecursion: true,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for a picture`);
  if (Number(response.headers.get('content-length')) > MOST_BYTES)
    throw new Error('the picture is too large');
  return Buffer.from(await response.arrayBuffer());
}

/** The first picture that can be read. */
async function first(
  urls: (string | undefined)[]
): Promise<Buffer | undefined> {
  for (const url of urls) {
    if (!url || !HOSTS.some((host) => url.startsWith(host))) continue;
    const found = await read(url).catch(() => undefined);
    if (found) return found;
  }
  return undefined;
}

/**
 * Where the art of a title may be, best first. TMDB has posters without a name
 * on them, and logos in many languages, but needs a key.
 */
async function artOf(cover: Cover): Promise<CoverArt> {
  const { id, type, shape, language = 'en' } = cover;
  const ids = IdMappingDataset.getInstance();
  const tmdbId = id.startsWith('tmdb:')
    ? Number(id.slice(5))
    : ids.resolve(type, { imdbId: id }).tmdbId;
  const imdbId = id.startsWith('tt')
    ? id
    : ids.imdbIdFor(type, 'tmdb', Number(tmdbId));
  const mediaType = type === 'movie' ? 'movie' : 'tv';
  const tmdb = tmdbFor({
    tmdbApiKey: cover.key,
    tmdbAccessToken: cover.token,
  });
  const images =
    tmdb && tmdbId
      ? await tmdb.getImages(mediaType, tmdbId, language).catch(() => undefined)
      : undefined;
  const without = (
    all: { file_path: string; iso_639_1?: string | null }[] = []
  ) => all.find((i) => !i.iso_639_1)?.file_path;
  const tmdbImage = (size: string, file?: string) =>
    file && `${TMDB_IMAGES}${size}${file}`;
  const metahub = (kind: string) =>
    imdbId && `${METAHUB}${kind}/medium/${imdbId}/img`;

  // One that is drawn at any size is only there as it was made.
  const logos = (images?.logos ?? []).filter(
    (l) => !l.file_path.endsWith('.svg')
  );
  const logo =
    [language.slice(0, 2), 'en']
      .map((l) => logos.find((i) => i.iso_639_1 === l))
      .find(Boolean) ?? undefined;
  const [picture, mark] = await Promise.all([
    first([
      shape === 'tall'
        ? tmdbImage('w780', without(images?.posters))
        : undefined,
      tmdbImage('w1280', without(images?.backdrops)),
      cover.picture,
      metahub('background'),
    ]),
    first([tmdbImage('w500', logo?.file_path), metahub('logo')]),
  ]);
  if (!picture) throw new Error('there is no picture of it');
  return { picture, logo: mark };
}

/** Of each service: two to go from one to the other, and one for letters. */
// prettier-ignore
const COLORS: Record<string, string[] | undefined> = {
  netflix: ['#1a0204', '#000000', '#e50914'], prime: ['#0f79ff', '#02122b', '#ffffff'],
  disney: ['#1b2fa8', '#050720', '#ffffff'], hbomax: ['#4a1fd1', '#0b0318', '#ffffff'],
  appletv: ['#8e88a8', '#3a3550', '#ffffff'], paramount: ['#0a6cff', '#021a4d', '#ffffff'],
  hulu: ['#123b34', '#050f12', '#1ce783'], peacock: ['#3a3a3f', '#0b0b0d', '#ffffff'],
  shudder: ['#26455a', '#0a1218', '#e0261b'], crunchyroll: ['#2b1503', '#000000', '#ff640a'],
  mgm: ['#4a3a12', '#0b0802', '#e9c46a'], discovery: ['#0e49c9', '#030b2b', '#ffffff'],
  viki: ['#08324a', '#03090f', '#1fa2ff'], skyshowtime: ['#5a18c9', '#12042e', '#ffffff'],
  videoland: ['#ff2a5f', '#4a0318', '#ffffff'], npo: ['#ff6d00', '#5a1f00', '#ffffff'],
  nlziet: ['#e3195a', '#2b0413', '#ffffff'], viaplay: ['#e2175b', '#2a0412', '#ffffff'],
  canal: ['#2a2a2d', '#000000', '#ffffff'], mubi: ['#1226c9', '#050a38', '#ffffff'],
  bbc: ['#ff3a8a', '#3a0420', '#ffffff'], itvx: ['#1a4a5a', '#04121a', '#deeb52'],
  channel4: ['#0f8a5f', '#03231a', '#ffffff'], now: ['#0a7f86', '#02191b', '#ffffff'],
  rtl: ['#4a3bd6', '#0f0a36', '#ffffff'], joyn: ['#5a22d6', '#16063d', '#ffffff'],
  amc: ['#2a2d33', '#000000', '#ffffff'], starz: ['#1f3a44', '#030708', '#ffffff'],
  britbox: ['#0f4a8a', '#031226', '#ffffff'], criterion: ['#4a4a4a', '#111111', '#ffffff'],
  tubi: ['#7408ff', '#1c0240', '#fff200'], crave: ['#00a5e0', '#02283a', '#ffffff'],
  stan: ['#0a72e8', '#021c3d', '#ffffff'], withlove: ['#c8203a', '#2c040c', '#ffffff'],
};

/* Drawing ------------------------------------------------------------------ */

/** Drawing takes a processor for a moment, so a screen full goes in turns. */
const limit = pLimit(2);
const drawing = new Map<string, Promise<Buffer>>();
let sinceTidied = Infinity;

const folder = () => path.join(getCacheFolder(), 'covers');

/** Throws out the oldest covers once there are too many. */
async function tidy() {
  const files = await Promise.all(
    (await fs.readdir(folder())).map(async (name) => {
      const file = path.join(folder(), name);
      return { file, at: (await fs.stat(file)).mtimeMs };
    })
  );
  files.sort((a, b) => b.at - a.at);
  const old = Date.now() - KEPT_MS;
  await Promise.all(
    files
      .filter(({ at }, i) => i >= MOST_KEPT || at < old)
      .map(({ file }) => fs.rm(file, { force: true }))
  );
}

async function make(cover: Cover, name: string): Promise<Buffer> {
  const file = path.join(folder(), `${name}.jpg`);
  const before = await fs.readFile(file).catch(() => undefined);
  if (before) return before;
  const drawn = await limit(async () => {
    // Only now, as Paladin runs without it where it can not be loaded.
    const { drawCover } = await import('./draw.js');
    return drawCover(
      cover.shape,
      cover.style,
      {
        ...cover,
        brand: nuvioService(cover.service)?.name,
        colors: COLORS[cover.service ?? ''],
      },
      await artOf(cover)
    );
  });
  // Without a place to keep it, it is only drawn again next time.
  try {
    await fs.mkdir(folder(), { recursive: true });
    await fs.writeFile(`${file}.new`, drawn);
    await fs.rename(`${file}.new`, file);
    if (++sinceTidied > 200) {
      sinceTidied = 0;
      await tidy();
    }
  } catch (error) {
    logger.warn(
      { error: error instanceof Error ? error.message : error },
      'could not keep a cover'
    );
  }
  return drawn;
}

/** The cover behind an address, drawn once. */
async function getCover(cover: Cover): Promise<Buffer> {
  // Not of the key, as that changes nothing about what is drawn.
  const { key, token, ...shown } = cover;
  const name = createHash('sha256')
    .update(JSON.stringify({ ...shown, tmdb: !!(key || token) }))
    .digest('hex');
  let pending = drawing.get(name);
  if (!pending) {
    pending = make(cover, name).finally(() => drawing.delete(name));
    drawing.set(name, pending);
  }
  return pending;
}

export const coverType = (style: CoverLook['style']) =>
  style === 'clear' ? 'webp' : 'jpeg';

/**
 * The picture for an address, or else the poster the title came with. Nothing
 * for an address Paladin never made.
 */
export async function readCover(
  packed: string
): Promise<{ image: Buffer; type: string } | { poster?: string } | undefined> {
  const cover = unpackCover(packed);
  if (!cover) return undefined;
  try {
    return { image: await getCover(cover), type: coverType(cover.style) };
  } catch (error) {
    logger.debug(
      { id: cover.id, error: error instanceof Error ? error.message : error },
      'could not draw a cover'
    );
    return { poster: cover.poster };
  }
}

/** A film to show what a look is like. */
export const exampleCover = (
  look: CoverLook,
  shape: CoverShape,
  rank?: number
): Promise<Buffer> =>
  getCover({
    ...{ v: VERSION, shape, rank, id: 'tt1375666', type: 'movie' },
    service: rank ? 'paramount' : undefined,
    ...{ name: 'Inception', style: look.style ?? 'glass' },
    genre: look.genre === false ? undefined : 'Action',
    rating: look.rating === false ? undefined : '8.8',
    year: look.year === false ? undefined : '2010',
  });
