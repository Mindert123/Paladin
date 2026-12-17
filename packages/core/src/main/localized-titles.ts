import pLimit from 'p-limit';
import type { MetaPreview, UserData } from '../db/schemas.js';
import { TMDB_IMAGES, tmdbFor } from '../jellyfin/tmdb-titles.js';
import { NOT_LATIN, type TMDBTitle } from '../metadata/tmdb.js';
import { Cache, createLogger } from '../utils/index.js';

const logger = createLogger('localized-titles');

/** How long a list waits. What isn't known by then stays as it was, until next time. */
const PATIENCE_MS = 4000;
const TTL = 30 * 24 * 60 * 60;

type Found = Pick<TMDBTitle, 'title' | 'overview' | 'posterPath'>;
type Find = (imdbId: string, language: string) => Promise<Found | undefined>;
type Item = MetaPreview & { imdb_id?: string | null };

const cache = Cache.getInstance<string, Partial<Found>>(
  'localized-titles',
  5000,
  'sql'
);
/** TMDB turns away who asks for more at once, whoever it is for. */
const limit = pLimit(20);
const asking = new Map<string, Promise<Partial<Found>>>();

const imdbIdOf = (item: Item) =>
  [item.imdb_id, item.id].find((id) => id?.startsWith('tt'));

/** Everyone gets the same answer, so it is kept for all. */
function lookUp(id: string, language: string, find: Find) {
  const key = `${language}:${id}`;
  let pending = asking.get(key);
  if (!pending) {
    pending = (async () => {
      const known = await cache.get(key);
      if (known) return known;
      const found = await limit(() => find(id, language));
      const { title, overview, posterPath } = found ?? {};
      const kept = { title, overview, posterPath };
      await cache.set(key, kept, TTL);
      return kept;
    })().finally(() => asking.delete(key));
    asking.set(key, pending);
  }
  return pending;
}

/**
 * The titles in the language of the home screen, with the description and the
 * poster of that language. Needs a TMDB key; without one they stay as they are.
 */
export async function inHomeLanguage<T extends MetaPreview>(
  userData: UserData,
  items: T[],
  { find, patience = PATIENCE_MS }: { find?: Find; patience?: number } = {}
): Promise<T[]> {
  const language = userData.homeLanguage;
  if (!language) return items;
  const ask = find ?? tmdbFor(userData)?.findByImdbId;
  if (!ask) return items;

  const found = new Map<T, Partial<Found>>();
  let failed: unknown;
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([
    Promise.all(
      items.map(async (item) => {
        const id = imdbIdOf(item);
        if (!id) return;
        try {
          found.set(item, await lookUp(id, language, ask));
        } catch (error) {
          failed = error;
        }
      })
    ),
    new Promise((resolve) => (timer = setTimeout(resolve, patience))),
  ]);
  clearTimeout(timer);
  if (failed)
    logger.warn(
      { error: failed instanceof Error ? failed.message : failed },
      'could not read every title in the language of the home screen'
    );

  return items.map((item) => {
    const { title: own, overview, posterPath } = found.get(item) ?? {};
    const title = own && !NOT_LATIN.test(own) ? own : undefined;
    return {
      ...item,
      ...(title && { name: title }),
      // It has the name on it in English.
      ...(title && title !== item.name && { logo: undefined }),
      ...(overview && { description: overview }),
      ...(posterPath && { poster: `${TMDB_IMAGES}w500${posterPath}` }),
    };
  });
}
