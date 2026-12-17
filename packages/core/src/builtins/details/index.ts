import { AnimeDatabase } from '../../anime-database/index.js';
import { config as appConfig } from '../../config/index.js';
import type { Manifest, Meta, MetaPreview } from '../../db/schemas.js';
import { TMDB_IMAGES, tmdbFor } from '../../jellyfin/tmdb-titles.js';
import { IdMappingDataset } from '../../metadata/id-mappings.js';
import type {
  TMDBDetails,
  TMDBEpisode,
  TMDBMetadata,
} from '../../metadata/tmdb.js';
import {
  Cache,
  createLogger,
  ExtrasParser,
  IdParser,
  makeRequest,
} from '../../utils/index.js';
import {
  animeEpisodes,
  animeInfo,
  bestId,
  searchAnime,
  type AnimeInfo,
  type AnimeSource,
} from './anime.js';

const logger = createLogger('details');

export interface DetailsConfig {
  /** As TMDB has it. */
  language: string;
  /** Where anime comes from: as everything else, one of its own, or not at all. */
  anime: 'off' | 'tmdb' | AnimeSource;
  tmdbApiKey?: string;
  tmdbAccessToken?: string;
  malClientId?: string;
}

const ANIME_IDS = ['kitsu', 'mal', 'anilist', 'anidb'];
const HOUR = 60 * 60;
const cache = Cache.getInstance<string, Meta>('details', 1000);

type Video = NonNullable<Meta['videos']>[number];
const day = (date?: string | null) => Date.parse(date?.slice(0, 10) ?? '');
const near = (a: number, b: number, days: number) =>
  Math.abs(a - b) <= days * 24 * HOUR * 1000;
const iso = (date?: string | null) =>
  date ? `${date}T00:00:00.000Z` : undefined;
const image = (path: string | null | undefined, size: string) =>
  path ? `${TMDB_IMAGES}${size}${path}` : undefined;

/** TMDB calls an episode without a title "Episode 5", in its own language. */
const ownName = (name: string | null | undefined, episode?: number | null) =>
  name && !new RegExp(`^\\S+ ${episode}$`).test(name) ? name : undefined;

/**
 * The texts of TMDB on the episodes there are. Their numbers stay, since that
 * is what stream addons look for; the date tells when TMDB counts differently.
 */
export function translateEpisodes(
  videos: Video[],
  episodes: TMDBEpisode[]
): Video[] {
  const numbered = new Map(
    episodes.map((e) => [`${e.season_number}:${e.episode_number}`, e])
  );
  /** Time zones put it a day off at times. With more than one it is a guess. */
  const only = (aired: number, days: number) => {
    const found = episodes.filter((e) => near(aired, day(e.air_date), days));
    return found.length === 1 ? found[0] : undefined;
  };
  return videos.map((video) => {
    const aired = day(video.released);
    const same = numbered.get(`${video.season}:${video.episode}`);
    const fits =
      same &&
      (!aired || !day(same.air_date) || near(aired, day(same.air_date), 3));
    const e = fits ? same : (only(aired, 0) ?? only(aired, 1));
    if (!e) return video;
    const title = ownName(e.name, e.episode_number);
    return {
      ...video,
      ...(title && { title, name: title }),
      ...(e.overview && { overview: e.overview, description: e.overview }),
      ...(e.still_path && { thumbnail: image(e.still_path, 'w500') }),
      ...(e.runtime && { runtime: `${e.runtime} min` }),
    };
  });
}

/** A title without Cinemeta, such as one that is too new for it. */
function fromTmdb(id: string, type: string, found: TMDBDetails): Meta {
  const date = found.release_date ?? found.first_air_date;
  return {
    ...{ id, type, name: found.title ?? found.name },
    releaseInfo: date?.slice(0, 4),
    released: iso(date),
    runtime: found.runtime ? `${found.runtime} min` : undefined,
    ...(type === 'series' && {
      videos: found.episodes.map((e) => ({
        id: `${id}:${e.season_number}:${e.episode_number}`,
        title: e.name ?? `Episode ${e.episode_number}`,
        ...{ season: e.season_number, episode: e.episode_number },
        released: iso(e.air_date),
      })),
    }),
  };
}

const NOT_LATIN = /[^\u0000-\u024f\u1e00-\u1eff\u2000-\u206f]/;
const languageOf = (language: string) => language.slice(0, 2);

/** What TMDB has on a title in a language, over what there was. */
export function translate(
  base: Meta,
  found: TMDBDetails,
  language: string
): Meta {
  const own = found.title ?? found.name;
  // Without a translation it can be the original, in a script few can read.
  const name = own && !NOT_LATIN.test(own) ? own : base.name;
  const inOwn = <T extends { iso_639_1?: string | null }>(all: T[] = []) =>
    all.filter((i) => i.iso_639_1 === languageOf(language));
  const logo = inOwn(found.images?.logos)[0]?.file_path;
  const genres = found.genres?.map((g) => g.name).filter(Boolean);
  const cast = found.credits?.cast?.slice(0, 25).map((c) => ({
    name: c.name,
    character: c.character || undefined,
    photo: image(c.profile_path, 'w276_and_h350_face'),
    tmdbId: c.id,
  }));
  const trailers = inOwn(found.videos?.results)
    .filter((v) => v.site === 'YouTube' && v.type === 'Trailer')
    .map((v) => ({ source: v.key, type: 'Trailer' }));
  const known = new Set(trailers.map((t) => t.source));
  return {
    ...base,
    name,
    description: found.overview || base.description,
    poster: image(found.poster_path, 'w500') ?? base.poster,
    background: image(found.backdrop_path, 'w1280') ?? base.background,
    // An English logo has the English name on it.
    logo: image(logo, 'w500') ?? (name === base.name ? base.logo : undefined),
    ...(genres?.length && {
      genres,
      links: [
        ...(base.links ?? []).filter((l) => l.category !== 'Genres'),
        ...genres.map((genre) => ({
          ...{ name: genre, category: 'Genres' },
          url: `stremio:///search?search=${encodeURIComponent(genre)}`,
        })),
      ],
    }),
    ...(cast?.length && {
      app_extras: { ...(base.app_extras as object | undefined), cast },
    }),
    ...(trailers.length && {
      trailers: [
        ...trailers,
        ...(base.trailers ?? []).filter((t) => !known.has(t.source ?? '')),
      ],
    }),
    ...(base.videos && {
      videos: translateEpisodes(base.videos, found.episodes),
    }),
  };
}

/** The pictures and texts of an anime source. Those in English come after a translation. */
export const withAnime = (
  meta: Meta,
  info: AnimeInfo,
  translated: boolean
): Meta => ({
  ...meta,
  name: translated ? meta.name : (info.name ?? meta.name),
  description: translated
    ? meta.description
    : (info.description ?? meta.description),
  poster: info.poster ?? meta.poster,
  background: info.background ?? meta.background,
  ...(!translated && info.name !== meta.name && { logo: undefined }),
});

async function cinemeta(type: string, id: string): Promise<Meta | undefined> {
  const response = await makeRequest(
    `${appConfig.presets.cinemeta.url[0]}/meta/${type}/${id}.json`,
    { timeout: 8000, ignoreRecursion: true }
  );
  if (!response.ok) throw new Error(`Cinemeta: HTTP ${response.status}`);
  const { meta } = (await response.json()) as { meta?: Meta };
  return meta?.id && meta.name ? meta : undefined;
}

/** Says why something is missing, and goes on without it. */
const orNone =
  (what: string, id: string) =>
  (error: unknown): undefined => {
    logger.warn(
      { id, error: error instanceof Error ? error.message : error },
      `no details from ${what}`
    );
  };

async function title(
  config: DetailsConfig,
  tmdb: TMDBMetadata | null,
  type: 'movie' | 'series',
  id: string
): Promise<Meta> {
  const { language } = config;
  const media = type === 'movie' ? 'movie' : 'tv';
  let tmdbId = id.startsWith('tmdb') ? Number(id.split(':')[1]) : undefined;
  let imdbId = id.startsWith('tt') ? id : undefined;
  const ids = IdMappingDataset.getInstance();
  if (tmdbId)
    imdbId =
      ids.imdbIdFor(type, 'tmdb', tmdbId) ??
      (await tmdb?.getImdbId(media, tmdbId));

  const base =
    imdbId && (await cinemeta(type, imdbId).catch(orNone('Cinemeta', imdbId)));
  const found = await (async () => {
    if (!tmdb) return undefined;
    tmdbId ??=
      Number((base as { moviedb_id?: number })?.moviedb_id) ||
      (imdbId && ids.resolve(type, { imdbId }).tmdbId) ||
      (imdbId && (await tmdb.findByImdbId(imdbId, language))?.tmdbId) ||
      undefined;
    return tmdbId ? tmdb.getDetails(media, tmdbId, language) : undefined;
  })().catch(orNone('TMDB', id));

  const start = base || (found && fromTmdb(imdbId ?? id, type, found));
  if (!start) throw new Error(`nothing is known about ${id}`);
  let meta = found ? translate(start, found, language) : start;

  if (config.anime !== 'off' && config.anime !== 'tmdb' && imdbId) {
    const entry = await AnimeDatabase.getInstance().getEntryById(
      'imdbId',
      imdbId
    );
    const info =
      entry?.mappings &&
      (await animeInfo(config.anime, entry.mappings, config.malClientId).catch(
        orNone(config.anime, id)
      ));
    if (info)
      meta = withAnime(
        meta,
        info,
        languageOf(language) !== 'en' && !!found?.overview
      );
  }
  return {
    ...meta,
    id,
    ...(imdbId && { imdb_id: imdbId }),
    ...(type === 'movie' && {
      behaviorHints: { ...meta.behaviorHints, defaultVideoId: imdbId ?? id },
    }),
  };
}

/** One season of an anime, by the id of a site about anime. */
async function animeTitle(
  config: DetailsConfig,
  type: string,
  id: string
): Promise<Meta> {
  const parsed = IdParser.parse(id, type);
  const ids =
    (parsed &&
      (
        await AnimeDatabase.getInstance().getEntryById(
          parsed.type,
          parsed.value
        )
      )?.mappings) ||
    (parsed ? { [parsed.type]: parsed.value } : {});
  const wanted = (
    ['off', 'tmdb'].includes(config.anime) ? 'anilist' : config.anime
  ) as AnimeSource;
  // The one that was chosen, and otherwise one that does know it.
  let info: AnimeInfo | undefined;
  for (const source of new Set<AnimeSource>([wanted, 'anilist', 'kitsu']))
    info ??= await animeInfo(source, ids, config.malClientId).catch(
      orNone(source, id)
    );
  if (!info) throw new Error(`nothing is known about ${id}`);

  const prefix = ids.kitsuId ? `kitsu:${ids.kitsuId}` : id;
  return {
    ...{ id, type, name: info.name, description: info.description },
    ...{ poster: info.poster, background: info.background },
    ...{ genres: info.genres, releaseInfo: info.year, runtime: info.runtime },
    ...(ids.imdbId && { imdb_id: ids.imdbId }),
    ...(info.movie || type === 'movie'
      ? { behaviorHints: { defaultVideoId: bestId(ids, id) } }
      : {
          videos: ids.kitsuId
            ? await animeEpisodes(ids.kitsuId, info.episodes, prefix)
            : Array.from({ length: info.episodes ?? 1 }, (_, i) => ({
                ...{ id: `${prefix}:${i + 1}`, title: `Episode ${i + 1}` },
                ...{ season: 1, episode: i + 1 },
              })),
        }),
  };
}

/** Detail pages and search, in the language and from the sources of someone's choice. */
export const Details = {
  manifest: (config: DetailsConfig): Manifest => {
    const anime = config.anime !== 'off';
    const search = (id: string, type: string, name: string) => ({
      ...{ id, type, name },
      extra: [{ name: 'search', isRequired: true }],
    });
    return {
      id: 'paladin.details',
      name: 'Detail pages',
      version: '1.0.0',
      description: 'Detail pages and search in your own language.',
      types: ['movie', 'series', ...(anime ? ['anime'] : [])],
      resources: [
        {
          name: 'meta',
          types: ['movie', 'series', ...(anime ? ['anime'] : [])],
          idPrefixes: [
            'tt',
            'tmdb:',
            ...(anime ? ANIME_IDS.map((prefix) => `${prefix}:`) : []),
          ],
        },
        { name: 'catalog', types: ['movie', 'series', 'anime'] },
      ],
      catalogs: [
        ...(tmdbFor(config)
          ? [
              search('search-movies', 'movie', 'Films'),
              search('search-series', 'series', 'Series'),
            ]
          : []),
        ...(anime ? [search('search-anime', 'anime', 'Anime')] : []),
      ],
    };
  },

  async meta(config: DetailsConfig, type: string, id: string): Promise<Meta> {
    const tmdb = tmdbFor(config);
    const { language, anime } = config;
    const key = JSON.stringify([type, id, language, anime, !!tmdb]);
    const known = await cache.get(key);
    if (known) return known;
    const meta = ANIME_IDS.includes(id.split(':')[0])
      ? await animeTitle(config, type, id)
      : await title(config, tmdb, type === 'movie' ? 'movie' : 'series', id);
    await cache.set(key, meta, 6 * HOUR);
    return meta;
  },

  async catalog(
    config: DetailsConfig,
    id: string,
    extras?: string
  ): Promise<MetaPreview[]> {
    const { search, skip } = new ExtrasParser(extras);
    if (!search || skip) return [];
    if (id === 'search-anime') return searchAnime(search);
    const tmdb = tmdbFor(config);
    if (!tmdb) return [];
    const type = id === 'search-movies' ? 'movie' : 'series';
    const media = type === 'movie' ? 'movie' : 'tv';
    const found = await tmdb.search(media, search, config.language);
    const metas = await Promise.all(
      found.map(async (t): Promise<MetaPreview> => {
        const imdbId =
          IdMappingDataset.getInstance().imdbIdFor(type, 'tmdb', t.tmdbId) ??
          (await tmdb.getImdbId(media, t.tmdbId).catch(() => undefined));
        return {
          ...{ id: imdbId ?? `tmdb:${t.tmdbId}`, type, name: t.title },
          poster: image(t.posterPath, 'w500'),
          background: image(t.backdropPath, 'w1280'),
          ...{ description: t.overview, releaseInfo: t.date?.slice(0, 4) },
        };
      })
    );
    return metas;
  },
};
