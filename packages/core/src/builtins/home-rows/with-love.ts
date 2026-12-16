import {
  Cache,
  createLogger,
  justWatch,
  makeRequest,
} from '../../utils/index.js';
import { limit, listedTitle } from './own-titles.js';
import type { Title } from './index.js';
import { WITH_LOVE_TITLES } from './with-love-titles.js';

type Type = 'movie' | 'series';

const logger = createLogger('with-love');

const DAY = 24 * 60 * 60;
/** IMDb ids of titles that were added since, or nothing when there is none. */
const added = Cache.getInstance<string, { id?: string }>(
  'with-love-added',
  500,
  'sql'
);

// Many of these films were only ever shown on television in America.
const SEARCH = `query ($filter: TitleFilter) {
  popularTitles(country: "US", first: 10, filter: $filter) {
    edges { node { content(country: "US", language: "en") {
      title originalTitle originalReleaseYear externalIds { imdbId } genres { shortName }
    } } }
  }
}`;

interface Found {
  popularTitles: {
    edges: {
      node: {
        content: {
          title: string;
          originalTitle?: string | null;
          originalReleaseYear?: number | null;
          externalIds?: { imdbId?: string | null } | null;
          genres?: { shortName: string }[];
        };
      };
    }[];
  };
}

/** As in an address, so "Love & Sunshine" is the same as "love-and-sunshine". */
const slugOf = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’.]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** What has exactly that name: rather a romance, and then the latest. */
export function pickNamed(
  slug: string,
  found: Found['popularTitles']['edges'][number]['node']['content'][]
): string | undefined {
  const romance = (genres?: { shortName: string }[]) =>
    Number(genres?.some(({ shortName }) => shortName === 'rma') ?? false);
  const [best] = found
    .filter(
      ({ title, originalTitle, originalReleaseYear, externalIds }) =>
        externalIds?.imdbId &&
        (originalReleaseYear ?? 0) <= new Date().getFullYear() &&
        [title, originalTitle].some((name) => name && slugOf(name) === slug)
    )
    .sort(
      (a, b) =>
        romance(b.genres) - romance(a.genres) ||
        (b.originalReleaseYear ?? 0) - (a.originalReleaseYear ?? 0)
    );
  return best?.externalIds?.imdbId ?? undefined;
}

async function lookUp(slug: string, type: Type): Promise<string | undefined> {
  const key = `${type}/${slug}`;
  const before = await added.get(key);
  if (before) return before.id;
  const { popularTitles } = await justWatch<Found>(SEARCH, {
    filter: {
      objectTypes: [type === 'movie' ? 'MOVIE' : 'SHOW'],
      searchQuery: slug.replace(/-/g, ' '),
    },
  });
  const id = pickNamed(
    slug,
    popularTitles.edges.map(({ node }) => node.content)
  );
  await added.set(key, { id }, (id ? 90 : 7) * DAY);
  return id;
}

/** What is on WithLove in the Netherlands now, from its own sitemap. */
async function onOffer(type: Type): Promise<string[]> {
  const [file, path] =
    type === 'movie' ? ['movies', 'film'] : ['series', 'serie'];
  const response = await makeRequest(
    `https://withlove.tv/sitemap-${file}-nl.xml`,
    { timeout: 15000, ignoreRecursion: true }
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const page = new RegExp(`<loc>[^<]*/nl/${path}/([\\w-]+)</loc>`, 'g');
  return [...(await response.text()).matchAll(page)].map(([, slug]) => slug);
}

/** Every title on WithLove, best known first. */
export async function withLoveTitles(
  type: Type,
  find: (id: string) => Promise<Title | undefined>
): Promise<Title[]> {
  const known = new Map(
    WITH_LOVE_TITLES[type]
      .trim()
      .split(/\s+/)
      .map((entry) => entry.split(':') as [string, string])
  );
  let slugs = await onOffer(type).catch((error) => {
    logger.warn(
      { error: error instanceof Error ? error.message : error },
      'could not read what is on WithLove'
    );
    return [];
  });
  // It changed, or is down: better what was there than next to nothing.
  if (slugs.length < known.size / 2) slugs = [...known.keys()];
  const titles = await Promise.all(
    slugs.map((slug) =>
      limit(async () => {
        const id =
          known.get(slug) ?? (await lookUp(slug, type).catch(() => undefined));
        return id?.startsWith('tt') ? listedTitle(id, find) : undefined;
      })
    )
  );
  // Some films are on it under two names.
  return [
    ...new Map(titles.flatMap((t) => (t ? [[t.id, t]] : []))).values(),
  ].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
}
