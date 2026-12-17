import { createLogger } from '../utils/index.js';
import { AnimeDatabase } from '../anime-database/index.js';
import type { UserData } from '../db/schemas.js';
import { IdParser } from '../utils/id-parser.js';
import { imdbIdOf } from './without-anime.js';

const logger = createLogger('original-titles');

interface Item {
  id: string;
  type: string;
  name?: string | null;
}

/** The title of an anime as it is in Japan, in our alphabet. */
async function originalTitle(item: Item): Promise<string | undefined> {
  const id = imdbIdOf(item) ?? item.id;
  const { type, value } = IdParser.parse(id, 'unknown') ?? {};
  if (!type || !value) return undefined;
  // Otherwise it can be that of a film or a special of the same show.
  const season = type === 'imdbId' && item.type !== 'movie' ? 1 : undefined;
  const anime = await AnimeDatabase.getInstance().getEntryById(
    type,
    value,
    season
  );
  // Other cartoons are stored too, but the sites for anime do not list those.
  return anime?.mappings?.malId || anime?.mappings?.anilistId
    ? anime.title
    : undefined;
}

/** Titles with anime under its original name, for who asked for that. */
export async function withOriginalTitles<T extends Item>(
  userData: UserData,
  items: T[],
  titleOf = originalTitle
): Promise<T[]> {
  if (!userData.originalAnimeTitles) return items;
  try {
    return await Promise.all(
      items.map(async (item) => {
        const name = await titleOf(item);
        return name ? { ...item, name } : item;
      })
    );
  } catch (error) {
    logger.warn({ err: error }, 'could not look up the original titles');
    return items;
  }
}
