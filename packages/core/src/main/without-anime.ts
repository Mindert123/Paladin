import { createLogger } from '../utils/index.js';
import { AnimeRepository } from '../db/repositories/anime.js';
import type { MetaPreview, UserData } from '../db/schemas.js';
import { IdMappingDataset } from '../metadata/id-mappings.js';
import { hidesAnime } from '../utils/anime-sources.js';

const logger = createLogger('without-anime');

/** Ids only anime has. */
const ANIME_ID = /^(kitsu|mal|anilist|anidb):/;

export function imdbIdOf(item: {
  id: string;
  type: string;
  imdb_id?: string | null;
}) {
  const imdbId = [item.imdb_id, item.id].find((id) => id?.startsWith('tt'));
  if (imdbId) return imdbId;
  const tmdbId = /^tmdb:(\d+)/.exec(item.id)?.[1];
  return tmdbId
    ? IdMappingDataset.getInstance().imdbIdFor(
        item.type === 'movie' ? 'movie' : 'series',
        'tmdb',
        Number(tmdbId)
      )
    : undefined;
}

/** A list for someone who doesn't watch anime. Other cartoons stay. */
export async function withoutAnime<T extends MetaPreview>(
  userData: UserData,
  items: T[],
  among = AnimeRepository.animeAmong
): Promise<T[]> {
  if (!hidesAnime(userData)) return items;
  const ids = new Map(items.map((item) => [item, imdbIdOf(item)]));
  try {
    const anime = await among(
      [...ids.values()].filter((id) => !!id) as string[]
    );
    return items.filter(
      (item) => !ANIME_ID.test(item.id) && !anime.has(ids.get(item) ?? '')
    );
  } catch (error) {
    logger.warn({ err: error }, 'could not look up which titles are anime');
    return items;
  }
}
