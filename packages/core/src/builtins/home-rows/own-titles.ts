import pLimit from 'p-limit';
import type { HomeRow, OwnFilters } from '../../utils/home-rows.js';
import {
  Cache,
  justWatch,
  makeRequest,
  nuvioService,
  nuvioServiceRegion,
} from '../../utils/index.js';
import type { Title } from './index.js';

type Type = HomeRow['type'];

const DAY = 24 * 60 * 60;
/** How many titles of a list are shown. */
const MOST_LISTED = 1000;
/** How many titles that fit someone's choices are shown. */
const MOST = 200;
const POSTERS = 'https://images.metahub.space/poster/medium/';

interface Listed {
  imdb_id?: string | null;
  title?: string;
  mediatype?: string;
  release_year?: number | null;
}

const known = Cache.getInstance<string, Title>('home-titles', 20000);
/** Cinemeta is asked for each title of a list by itself. */
export const limit = pLimit(20);

/** What Cinemeta has on a title, which hardly changes. */
export async function listedTitle(
  id: string,
  find: (id: string) => Promise<Title | undefined>
): Promise<Title | undefined> {
  const before = await known.get(id);
  if (before) return before;
  const found = await find(id).catch(() => undefined);
  if (found) await known.set(id, found, 7 * DAY);
  return found;
}

/** The titles of a public list on MDBList, in its own order. */
export async function listedTitles(
  list: string,
  type: Type,
  find: (id: string) => Promise<Title | undefined>
): Promise<Title[]> {
  const response = await makeRequest(
    `https://mdblist.com/lists/${list}/json?limit=${MOST_LISTED}`,
    { timeout: 15000, ignoreRecursion: true }
  );
  if (!response.ok) throw new Error(`MDBList: HTTP ${response.status}`);
  const listed = (await response.json()) as Listed[];
  if (!Array.isArray(listed)) throw new Error('MDBList: unexpected answer');
  return Promise.all(
    listed
      .filter(
        ({ mediatype, imdb_id }) =>
          (mediatype === 'show' ? 'series' : 'movie') === type &&
          imdb_id?.startsWith('tt')
      )
      .map(({ imdb_id, title, release_year }) =>
        limit(async (): Promise<Title> => {
          const id = imdb_id!;
          // What the list itself has is enough to open it.
          return (
            (await listedTitle(id, find)) ?? {
              ...{ id, type, name: title },
              poster: `${POSTERS}${id}/img`,
              releaseInfo: release_year?.toString(),
            }
          );
        })
      )
  );
}

const CONTENT = `content(country: $country, language: "en") {
  title originalReleaseYear originalReleaseDate shortDescription posterUrl
  backdrops { backdropUrl } genres { translation(language: "en") }
  externalIds { imdbId } scoring { imdbScore }
}`;
const CHART = `query ($country: Country!, $filter: StreamingChartsFilter) {
  streamingCharts(country: $country, first: 20, filter: $filter) {
    edges { node { ${CONTENT} } }
  }
}`;
const PACKAGES = `query ($country: Country!) {
  packages(country: $country, platform: WEB) { packageId shortName }
}`;
/** `extra` is only asked for when needed, as it makes the answer much larger. */
const titlesQuery = (
  extra: string
) => `query ($country: Country!, $after: String, $filter: TitleFilter, $sort: PopularTitlesSorting!) {
  popularTitles(country: $country, first: 100, after: $after, filter: $filter, sortBy: $sort) {
    pageInfo { endCursor hasNextPage }
    edges { node { ${CONTENT} ${extra && `more: content(country: $country, language: "en") { ${extra} }`} } }
  }
}`;

interface Edge {
  node: {
    content: {
      title: string;
      originalReleaseYear?: number | null;
      originalReleaseDate?: string | null;
      shortDescription?: string | null;
      posterUrl?: string | null;
      backdrops?: { backdropUrl: string }[] | null;
      genres?: { translation: string }[] | null;
      externalIds?: { imdbId?: string | null } | null;
      scoring?: { imdbScore?: number | null } | null;
    };
    more?: {
      credits?: { name: string; role: string }[] | null;
      productionCountries?: string[] | null;
    };
  };
}
interface Found {
  popularTitles: {
    pageInfo: { endCursor: string; hasNextPage: boolean };
    edges: Edge[];
  };
}

type Packages = { packages: { packageId: number; shortName: string }[] };
const codes = Cache.getInstance<string, Packages['packages']>(
  'justwatch-packages',
  50
);

/** What JustWatch calls a service in a country. Its numbers are TMDB's too. */
async function packagesOf(providers: number[], country: string) {
  const all = await codes.wrap(
    async () => (await justWatch<Packages>(PACKAGES, { country })).packages,
    country,
    DAY
  );
  const found = all.filter((p) => providers.includes(p.packageId));
  if (!found.length) throw new Error(`the service is not in ${country}`);
  return found.map((p) => p.shortName);
}

const image = (path: string | undefined | null, size: string) =>
  path
    ? `https://images.justwatch.com${path.replace('{profile}', size).replace('{format}', 'jpg')}`
    : undefined;

function titleOf({ node: { content } }: Edge, type: Type): Title[] {
  const id = content.externalIds?.imdbId;
  if (!id) return [];
  const date = content.originalReleaseDate;
  return [
    {
      ...{ id, type, name: content.title },
      poster: image(content.posterUrl, 's592'),
      background: image(content.backdrops?.[0]?.backdropUrl, 's1920'),
      description: content.shortDescription ?? undefined,
      releaseInfo: content.originalReleaseYear?.toString(),
      released: date ? `${date}T00:00:00.000Z` : undefined,
      imdbRating: content.scoring?.imdbScore?.toFixed(1),
      genres: content.genres?.map((g) => g.translation),
    },
  ];
}

/**
 * What is watched most today, of one service or of all of them, in order. More
 * than ten, as someone can have some of them hidden.
 */
export async function topTitles(
  { service: id, region }: { service?: string; region: string },
  type: Type
): Promise<Title[]> {
  const service = nuvioService(id);
  const { streamingCharts } = await justWatch<{
    streamingCharts: { edges: Edge[] };
  }>(CHART, {
    country: region,
    filter: {
      objectType: type === 'movie' ? 'MOVIE' : 'SHOW',
      category: 'DAILY_POPULARITY_SAME_CONTENT_TYPE',
      packages: service && (await packagesOf(service.providers, region)),
    },
  });
  const top = streamingCharts.edges.flatMap((edge) => titleOf(edge, type));
  if (top.length >= 10 || !service) return top;
  // Few of what is on a small service is in the chart of its country.
  const popular = await filteredTitles(
    { sort: 'popular', service: id, region },
    type
  );
  return [...top, ...popular].slice(0, 20);
}

const SORTS = { popular: 'POPULAR', new: 'RELEASE_YEAR', top: 'IMDB_SCORE' };

const plainName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[^\p{L}]/gu, '')
    .toLowerCase();

/**
 * A search also finds what only looks like a name: Saving Private Ryan for Ryan
 * Gosling. When it is someone's name, what they had no part in goes, and so do
 * documentaries about them. For a director that is also what they only appear
 * in.
 */
export function ofPerson<T extends Pick<Edge, 'node'>>(
  edges: T[],
  { about = '', genre, directed }: Partial<OwnFilters>
): T[] {
  const name = plainName(about);
  const partIn = (role?: string) =>
    edges.filter(
      ({ node: { content, more } }) =>
        more?.credits?.some(
          (c) => plainName(c.name) === name && (!role || c.role === role)
        ) &&
        (genre === 'doc' ||
          !content.genres?.some((g) => g.translation === 'Documentary'))
    );
  const any = partIn();
  if (!name || any.length < 2) return edges;
  const made = partIn('DIRECTOR');
  return directed || made.length > partIn('ACTOR').length ? made : any;
}

/** Every title that fits what someone chose. */
export async function filteredTitles(
  source: OwnFilters,
  type: Type
): Promise<Title[]> {
  const { sort, about, genre, madeIn, since, until, minRating } = source;
  const onlyThere = !!(madeIn && source.onlyThere);
  const service = nuvioService(source.service);
  const country = service
    ? nuvioServiceRegion(service, source.region)
    : (source.region ?? 'US');
  // Weeds out a 10 from a handful of votes. There are fewer of what is narrow.
  const narrow = !!(about || madeIn);
  const votes = {
    popular: 0,
    new: narrow ? 50 : 500,
    top: narrow ? 1000 : 10000,
  };
  const filter = {
    objectTypes: [type === 'movie' ? 'MOVIE' : 'SHOW'],
    searchQuery: about,
    genres: genre && [genre],
    productionCountries: madeIn && [madeIn],
    releaseYear:
      since || until || sort === 'new'
        ? { min: since, max: until ?? new Date().getFullYear() }
        : undefined,
    imdbScore: minRating && { min: minRating },
    imdbVotes: votes[sort] ? { min: votes[sort] } : undefined,
    packages: service && (await packagesOf(service.providers, country)),
  };

  const query = titlesQuery(
    [about && 'credits { name role }', onlyThere && 'productionCountries']
      .filter(Boolean)
      .join(' ')
  );
  let edges: Edge[] = [];
  let after: string | undefined;
  // It only sorts by year, so the newest are picked from a whole lot.
  const pages = sort === 'new' || onlyThere ? 5 : MOST / 100;
  for (let page = 0; page < pages; page++) {
    const { popularTitles: found } = await justWatch<Found>(query, {
      ...{ country, after, filter },
      sort: SORTS[sort],
    });
    edges.push(
      ...found.edges.filter(
        ({ node }) => !onlyThere || node.more?.productionCountries?.length === 1
      )
    );
    if (!found.pageInfo.hasNextPage) break;
    after = found.pageInfo.endCursor;
  }
  if (about) edges = ofPerson(edges, source);
  const titles = edges.flatMap((edge) => titleOf(edge, type));
  if (sort === 'new')
    titles.sort((a, b) => (b.released ?? '').localeCompare(a.released ?? ''));
  return titles.slice(0, MOST);
}
