import { setTimeout as sleep } from 'node:timers/promises';
import { config as appConfig } from '../config/index.js';
import type { MetaPreview } from '../db/schemas.js';
import { isTrailer } from '../streams/utils.js';
import { Cache, createLogger, makeRequest } from '../utils/index.js';

const logger = createLogger('films-at-home');

const HOUR = 60 * 60;
const HOUR_MS = HOUR * 1000;
/** A film that has been out for longer is taken to be available. */
const NEW_MS = 180 * 24 * HOUR_MS;
/** How long a list waits. What isn't known by then is shown. */
const PATIENCE_MS = 5000;
/** Between two films, as Torrentio turns away who asks for many at once. */
const PAUSE_MS = 2000;

const JUSTWATCH = 'https://apis.justwatch.com/graphql';
const JUSTWATCH_PAGES = 15;
const JUSTWATCH_QUERY = `query ($after: String, $filter: TitleFilter) {
  popularTitles(country: "US", first: 100, after: $after, filter: $filter, sortBy: POPULAR) {
    pageInfo { endCursor hasNextPage }
    edges { node { content(country: "US", language: "en") { externalIds { imdbId } } } }
  }
}`;
/** Leaves out recordings from the cinema, and asks for no more than needed. */
const TORRENTIO_CONFIG = encodeURIComponent(
  'qualityfilter=threed,scr,cam,unknown|limit=2'
);

type Film = MetaPreview & { released?: string | null; imdb_id?: string | null };
type Check = (imdbId: string) => Promise<boolean | undefined>;

const offers = Cache.getInstance<string, string[]>('films-offered', 5, 'sql');
const sources = Cache.getInstance<string, { atHome: boolean; at: number }>(
  'films-at-home',
  5000,
  'sql'
);

interface Page {
  data?: {
    popularTitles: {
      pageInfo: { endCursor: string; hasNextPage: boolean };
      edges: {
        node: { content: { externalIds?: { imdbId?: string | null } | null } };
      }[];
    };
  };
}

/** The best known new films that a service or shop has, by IMDb id. */
async function fetchOffered(): Promise<string[]> {
  const ids: string[] = [];
  let after: string | undefined;
  for (let i = 0; i < JUSTWATCH_PAGES; i++) {
    const response = await makeRequest(JUSTWATCH, {
      method: 'POST',
      timeout: 10000,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: JUSTWATCH_QUERY,
        variables: {
          after,
          filter: {
            objectTypes: ['MOVIE'],
            releaseYear: { min: new Date(Date.now() - NEW_MS).getFullYear() },
            monetizationTypes: ['FLATRATE', 'FREE', 'ADS', 'RENT', 'BUY'],
          },
        },
      }),
      ignoreRecursion: true,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const page = ((await response.json()) as Page).data?.popularTitles;
    if (!page) throw new Error('unexpected answer');
    for (const { node } of page.edges) {
      const id = node.content.externalIds?.imdbId;
      if (id) ids.push(id);
    }
    if (!page.pageInfo.hasNextPage) break;
    after = page.pageInfo.endCursor;
  }
  return ids;
}

let offered: { ids: Promise<Set<string> | undefined>; until: number } = {
  ids: Promise.resolve(undefined),
  until: 0,
};

/** Films on offer, read anew twice a day. Undefined if that isn't possible. */
function filmsOffered(): Promise<Set<string> | undefined> {
  if (offered.until < Date.now()) {
    const ids = (async () => {
      try {
        let list = await offers.get('US');
        if (!list) {
          list = await fetchOffered();
          await offers.set('US', list, 12 * HOUR);
        }
        return new Set(list);
      } catch (error) {
        logger.warn(
          { error: error instanceof Error ? error.message : error },
          'could not read which films are on offer'
        );
        offered.until = Date.now() + HOUR_MS / 6;
        return undefined;
      }
    })();
    offered = { ids, until: Date.now() + HOUR_MS };
  }
  return offered.ids;
}

/** Looks for a source that is not a recording from the cinema or a trailer. */
async function findSource(id: string): Promise<void> {
  const response = await makeRequest(
    `${appConfig.presets.torrentio.url[0]}/${TORRENTIO_CONFIG}/stream/movie/${id}.json`,
    { timeout: 10000, ignoreRecursion: true }
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { streams } = (await response.json()) as {
    streams?: { title?: string }[];
  };
  if (!Array.isArray(streams)) throw new Error('unexpected answer');
  const atHome = streams.some(
    ({ title }) =>
      !isTrailer({ type: 'p2p', filename: title?.split('\n')[0] }, [])
  );
  await sources.set(id, { atHome, at: Date.now() }, 30 * 24 * HOUR);
}

const waiting = new Set<string>();
let searching = false;

/** Goes through the waiting films in the background, one by one. */
async function search(): Promise<void> {
  if (searching) return;
  searching = true;
  try {
    for (const id of waiting) {
      await findSource(id);
      waiting.delete(id);
      await sleep(PAUSE_MS, undefined, { ref: false });
    }
  } catch (error) {
    logger.debug(
      { error: error instanceof Error ? error.message : error },
      'could not look for sources of new films'
    );
    // They are added again when a list is opened.
    waiting.clear();
  } finally {
    searching = false;
  }
}

/** Whether a film can be watched at home yet, or undefined if that is unclear. */
const check: Check = async (id) => {
  const onOffer = await filmsOffered();
  if (onOffer?.has(id)) return true;
  const known = await sources.get(id);
  if (!known?.atHome && !(known && known.at > Date.now() - 6 * HOUR_MS)) {
    waiting.add(id);
    void search();
  }
  return known?.atHome ?? (onOffer ? false : undefined);
};

/** The film's IMDb id, if it is so new that it may only be in cinemas. */
function doubtful(film: Film, type: string, now: number): string | undefined {
  const id = [film.imdb_id, film.id].find((i) => i?.startsWith('tt'));
  if (!id || (film.type ?? type) !== 'movie') return undefined;
  const since = now - NEW_MS;
  const released = Date.parse(film.released ?? '');
  const recent = Number.isNaN(released)
    ? parseInt(String(film.releaseInfo), 10) >= new Date(since).getFullYear()
    : released > since;
  return recent ? id : undefined;
}

/**
 * The list without films that have no source yet, such as those that are only
 * in cinemas. A list that is mostly such films is meant to be, and stays whole.
 */
export async function withoutCinemaFilms<T extends MetaPreview>(
  items: T[],
  type: string,
  { now = Date.now(), atHome = check, patience = PATIENCE_MS } = {}
): Promise<T[]> {
  const ids = [
    ...new Set(items.flatMap((item) => doubtful(item, type, now) ?? [])),
  ];
  if (!ids.length) return items;

  const missing = new Set<string>();
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([
    Promise.all(
      ids.map(async (id) => (await atHome(id)) === false && missing.add(id))
    ),
    new Promise((resolve) => (timer = setTimeout(resolve, patience))),
  ]);
  clearTimeout(timer);

  const left = items.filter(
    (item) => !missing.has(doubtful(item, type, now) ?? '')
  );
  return left.length < items.length / 2 ? items : left;
}
