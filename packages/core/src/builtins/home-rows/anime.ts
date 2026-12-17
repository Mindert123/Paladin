import { AnimeDatabase } from '../../anime-database/index.js';
import { createLogger } from '../../utils/index.js';
import { englishTitles } from '../details/anime.js';
import type { Title } from './index.js';

const logger = createLogger('home-rows');

/** As the lists of anime have it, with the English name first if it knows one. */
export interface AnimeTitle extends Title {
  kitsu_id?: string | number | null;
  aliases?: string[] | null;
}

const anilistIdOf = async ({ kitsu_id }: AnimeTitle) =>
  kitsu_id
    ? (
        await AnimeDatabase.getInstance().getEntryById(
          'kitsuId',
          Number(kitsu_id)
        )
      )?.mappings?.anilistId
    : undefined;

/** A list of anime with the titles in English, where there is one. */
export async function inEnglish(
  titles: AnimeTitle[],
  { idOf = anilistIdOf, ask = englishTitles } = {}
): Promise<AnimeTitle[]> {
  const named = titles.map((t) => ({ ...t, name: t.aliases?.[0] || t.name }));
  try {
    // The same in both can be without an English name, which AniList may have.
    const ids = await Promise.all(
      titles.map(async (t, i) =>
        named[i].name === t.name
          ? Number(await idOf(t)) || undefined
          : undefined
      )
    );
    const asked = [...new Set(ids.filter((id) => id !== undefined))];
    const english = asked.length ? await ask(asked) : new Map();
    return named.map((t, i) => ({ ...t, name: english.get(ids[i]) ?? t.name }));
  } catch (error) {
    logger.warn(
      { error: error instanceof Error ? error.message : error },
      'could not ask for the english titles of anime'
    );
    return named;
  }
}
