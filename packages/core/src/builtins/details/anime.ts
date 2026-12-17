import type { Meta } from '../../db/schemas.js';
import {
  AnimeDatabase,
  type AnimeEntryMappings,
} from '../../anime-database/index.js';
import { Cache, makeRequest } from '../../utils/index.js';

/** Where the poster, the description and the title of an anime can come from. */
export type AnimeSource = 'anilist' | 'kitsu' | 'mal';

export interface AnimeInfo {
  name?: string;
  description?: string;
  poster?: string;
  background?: string;
  genres?: string[];
  year?: string;
  runtime?: string;
  movie: boolean;
  episodes?: number;
}

const DAY = 24 * 60 * 60;
const infos = Cache.getInstance<string, AnimeInfo>('details-anime', 2000);
const lists = Cache.getInstance<string, Meta['videos']>(
  'details-anime-episodes',
  500
);

/** Without the tags and the notes on where it was copied from. */
export const plain = (text?: string | null) =>
  text
    ?.replace(/<[^>]*>/g, '')
    .replace(/\s*(\(Source:[^)]*\)|\[Written by [^\]]*\])/gi, '')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim() || undefined;

const minutes = (count?: number | null) => (count ? `${count} min` : undefined);

async function read<T>(url: string, options: Record<string, any> = {}) {
  const response = await makeRequest(url, { timeout: 8000, ...options });
  if (!response.ok)
    throw new Error(`${new URL(url).host}: HTTP ${response.status}`);
  return (await response.json()) as T;
}

const aniList = async <T>(query: string, variables: object): Promise<T> =>
  (
    await read<{ data: T }>('https://graphql.anilist.co', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    })
  ).data;

interface AniListMedia {
  id: number;
  format?: string | null;
  title: { english?: string | null; romaji?: string | null };
  description?: string | null;
  bannerImage?: string | null;
  coverImage?: { extraLarge?: string | null } | null;
  genres?: string[] | null;
  episodes?: number | null;
  duration?: number | null;
  startDate?: { year?: number | null } | null;
}
const FIELDS = `id format title { english romaji } description bannerImage
  coverImage { extraLarge } genres episodes duration startDate { year }`;

const fromAniList = (media: AniListMedia): AnimeInfo => ({
  name: media.title.english ?? media.title.romaji ?? undefined,
  description: plain(media.description),
  poster: media.coverImage?.extraLarge ?? undefined,
  background: media.bannerImage ?? undefined,
  genres: media.genres ?? undefined,
  year: media.startDate?.year?.toString(),
  runtime: minutes(media.duration),
  movie: media.format === 'MOVIE',
  episodes: media.episodes ?? undefined,
});

type Read = (id: number, key?: string) => Promise<AnimeInfo>;
const READ: Record<AnimeSource, Read> = {
  anilist: async (id) =>
    fromAniList(
      (
        await aniList<{ Media: AniListMedia }>(
          `query ($id: Int) { Media(id: $id, type: ANIME) { ${FIELDS} } }`,
          { id }
        )
      ).Media
    ),
  kitsu: async (id) => {
    const { data, included } = await read<any>(
      `https://kitsu.io/api/edge/anime/${id}?include=categories`
    );
    const about = data.attributes;
    return {
      name: about.titles?.en ?? about.titles?.en_us ?? about.canonicalTitle,
      description: plain(about.synopsis),
      poster: about.posterImage?.large ?? about.posterImage?.original,
      background: about.coverImage?.original,
      genres: included
        ?.filter((i: any) => i.type === 'categories')
        .slice(0, 5)
        .map((i: any) => i.attributes.title),
      year: about.startDate?.slice(0, 4),
      runtime: minutes(about.episodeLength),
      movie: about.subtype === 'movie',
      episodes: about.episodeCount ?? undefined,
    };
  },
  mal: async (id, key) => {
    const about = await read<any>(
      `https://api.myanimelist.net/v2/anime/${id}?fields=alternative_titles,synopsis,genres,num_episodes,average_episode_duration,start_date,media_type`,
      { headers: { 'X-MAL-CLIENT-ID': key ?? '' } }
    );
    return {
      name: about.alternative_titles?.en || about.title,
      description: plain(about.synopsis),
      poster: about.main_picture?.large ?? about.main_picture?.medium,
      genres: about.genres?.map((g: any) => g.name),
      year: about.start_date?.slice(0, 4),
      runtime: minutes(Math.round((about.average_episode_duration ?? 0) / 60)),
      movie: about.media_type === 'movie',
      episodes: about.num_episodes || undefined,
    };
  },
};

const ID_OF = {
  anilist: 'anilistId',
  kitsu: 'kitsuId',
  mal: 'malId',
} as const;

/** What a source has on an anime. Nothing when it doesn't know it. */
export async function animeInfo(
  source: AnimeSource,
  ids: AnimeEntryMappings,
  malClientId?: string
): Promise<AnimeInfo | undefined> {
  const id = ids[ID_OF[source]];
  if (!id) return undefined;
  return infos.wrap(
    () => READ[source](id, malClientId),
    `${source}:${id}`,
    7 * DAY
  );
}

const PAGE = 20;
/** Kitsu's episodes, numbered from one as in the ids that stream addons take. */
export async function animeEpisodes(
  kitsuId: number,
  count: number | undefined,
  prefix: string
): Promise<NonNullable<Meta['videos']>> {
  const page = (offset: number) =>
    read<any>(
      `https://kitsu.io/api/edge/anime/${kitsuId}/episodes?sort=number&page[limit]=${PAGE}&page[offset]=${offset}`
    );
  const found = await lists.wrap(
    async () => {
      const first = await page(0);
      const data = [...first.data];
      const total = Math.min(first.meta?.count ?? 0, 2000);
      // ponytail: five pages at a time, so a thousand episodes take a while once.
      for (let at = PAGE; at < total; at += 5 * PAGE)
        data.push(
          ...(
            await Promise.all(
              [0, 1, 2, 3, 4]
                .map((i) => at + i * PAGE)
                .filter((offset) => offset < total)
                .map(page)
            )
          ).flatMap((next) => next.data)
        );
      return data.map(({ attributes: e }) => ({
        id: String(e.number),
        title: e.canonicalTitle || `Episode ${e.number}`,
        season: 1,
        episode: e.number,
        released: e.airdate ? `${e.airdate}T00:00:00.000Z` : undefined,
        overview: plain(e.synopsis),
        thumbnail: e.thumbnail?.original,
      }));
    },
    String(kitsuId),
    DAY / 2
  );
  const videos = found?.length
    ? found
    : Array.from({ length: count ?? 1 }, (_, i) => ({
        ...{ id: String(i + 1), title: `Episode ${i + 1}` },
        ...{ season: 1, episode: i + 1 },
      }));
  return videos.map((v) => ({ ...v, id: `${prefix}:${v.id}` }));
}

/** The official English titles AniList has, by its ids. */
export async function englishTitles(
  ids: number[]
): Promise<Map<number, string>> {
  const found = new Map<number, string>();
  for (let at = 0; at < ids.length; at += 50) {
    const { Page } = await aniList<{
      Page: { media: Pick<AniListMedia, 'id' | 'title'>[] };
    }>(
      `query ($ids: [Int]) { Page(perPage: 50) {
        media(id_in: $ids, type: ANIME) { id title { english } } } }`,
      { ids: ids.slice(at, at + 50) }
    );
    for (const { id, title } of Page.media)
      if (title.english) found.set(id, title.english);
  }
  return found;
}

/** The id Nuvio and stream addons know an anime best by. */
export const bestId = (ids: AnimeEntryMappings, otherwise: string) =>
  ids.imdbId ?? (ids.kitsuId ? `kitsu:${ids.kitsuId}` : otherwise);

/** Anime by its name. Seasons of one show are one title. */
export async function searchAnime(search: string) {
  const { Page } = await aniList<{ Page: { media: AniListMedia[] } }>(
    `query ($search: String) { Page(perPage: 25) {
      media(search: $search, type: ANIME, isAdult: false) { ${FIELDS} } } }`,
    { search }
  );
  const titles = await Promise.all(
    Page.media.map(async (media) => {
      const { movie, year, ...about } = fromAniList(media);
      const entry = await AnimeDatabase.getInstance().getEntryById(
        'anilistId',
        media.id
      );
      return {
        id: bestId(entry?.mappings ?? {}, `anilist:${media.id}`),
        type: movie ? 'movie' : 'series',
        ...{ name: about.name, poster: about.poster, genres: about.genres },
        ...{ background: about.background, description: about.description },
        releaseInfo: year,
      };
    })
  );
  return titles.filter(
    (title, i) => titles.findIndex((t) => t.id === title.id) === i
  );
}
