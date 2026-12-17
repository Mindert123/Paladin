import { HOME_COUNTRIES, countryName } from './home-names.js';
import {
  NUVIO_SERVICES,
  nuvioService,
  nuvioServiceRegion,
} from './nuvio-services.js';

/** A row of titles Paladin can put on a home screen, without any key. */
export interface HomeRow {
  id: string;
  /** Without what it holds: apps put the type behind it. */
  name: string;
  type: 'movie' | 'series';
  source:
    | { from: 'popular' | 'new' | 'rated'; genre?: string }
    | { from: 'decade'; since: number }
    /** A list of well-known titles, kept in `THEMED_TITLES` by the row's id. */
    | { from: 'theme' }
    /** What came out lately and is about this, by its name or description. */
    | { from: 'lately'; about: RegExp }
    /** A streaming service, or anime, by the code its own source uses. */
    | { from: 'service' | 'anime'; code: string }
    /** The ten most watched today, of a service or of all of them together. */
    | { from: 'top10'; service?: string; region: string }
    /** What is on WithLove, by its own sitemap. */
    | { from: 'withlove' }
    /** A public list on MDBList, as `user/name`. */
    | { from: 'list'; list: string }
    /** What someone chose to see. */
    | ({ from: 'filters' } & OwnFilters);
}

/** What a catalog of one's own is narrowed down to. */
export interface OwnFilters {
  sort: 'popular' | 'new' | 'top';
  /** An actor, a director or a subject. */
  about?: string;
  /** Only what who it is about has directed. */
  directed?: boolean;
  /** One of `OWN_GENRES`. */
  genre?: string;
  /** Where it was made, as two letters. */
  madeIn?: string;
  /** Not what it made together with other countries. */
  onlyThere?: boolean;
  since?: number;
  until?: number;
  minRating?: number;
  /** One of `NUVIO_SERVICES`. */
  service?: string;
  /** The country whose services count. */
  region?: string;
}

const NOUN = { movie: 'movies', series: 'series' } as const;
const TYPES = ['movie', 'series'] as const;

const pair = (
  id: string,
  name: string,
  source: HomeRow['source'],
  types: readonly HomeRow['type'][] = TYPES
): HomeRow[] =>
  types.map((type) => ({ id: `${id}-${NOUN[type]}`, name, type, source }));

/** By the id the service has in `NUVIO_SERVICES`. */
// prettier-ignore
const SERVICE_CODES: Record<string, string> = {
  netflix: 'nfx', prime: 'amp', disney: 'dnp', hbomax: 'hbm', appletv: 'atp', paramount: 'pmp', hulu: 'hlu',
  peacock: 'pcp', crunchyroll: 'cru', skyshowtime: 'sst', videoland: 'vil', nlziet: 'nlz', canal: 'cpd',
  viki: 'vik', starz: 'stz',
};

/** The genres worth a row, as Cinemeta calls them. */
// prettier-ignore
const GENRES: [id: string, genre: string, word: string, types?: readonly HomeRow['type'][]][] = [
  ['action', 'Action', 'Action'],
  ['adventure', 'Adventure', 'Adventure', ['movie']],
  ['comedy', 'Comedy', 'Comedy'],
  ['drama', 'Drama', 'Drama'],
  ['crime', 'Crime', 'Crime'],
  ['thriller', 'Thriller', 'Thriller'],
  ['scifi', 'Sci-Fi', 'Sci-fi'],
  ['fantasy', 'Fantasy', 'Fantasy'],
  ['mystery', 'Mystery', 'Mystery'],
  ['horror', 'Horror', 'Horror', ['movie']],
  ['romance', 'Romance', 'Romance', ['movie']],
  ['family', 'Family', 'Family', ['movie']],
  ['animation', 'Animation', 'Animation', ['movie']],
  ['western', 'Western', 'Western', ['movie']],
  ['war', 'War', 'War', ['movie']],
  ['documentary', 'Documentary', 'Documentary'],
];

/** Their titles are in `THEMED_TITLES`. */
// prettier-ignore
const THEMES: [id: string, name: string, types?: readonly HomeRow['type'][]][] = [
  ['christmas', 'Christmas'],
  ['christmas-family', 'Christmas with the kids'],
  ['halloween', 'Halloween'],
  ['halloween-family', 'Halloween with the kids'],
  ['romcoms', 'Rom-coms'],
  ['feelgood', 'Feel-good'],
  ['oscars', 'Oscar winners'],
  ['superheroes', 'Superheroes'],
  ['heists', 'Heists'],
  ['time-travel', 'Time travel'],
  ['space', 'Space'],
  ['zombies', 'Zombies'],
  ['vampires', 'Vampires'],
  ['spies', 'Spies'],
  ['true-stories', 'True stories'],
  ['twists', 'Plot twists'],
  ['disasters', 'Disasters'],
  ['monsters', 'Monsters'],
  ['sports', 'Sports'],
  ['musicals', 'Musicals'],
  ['martial-arts', 'Martial arts'],
  ['survival', 'Survival'],
  ['dystopia', 'Dystopia'],
  ['high-school', 'High school'],
  ['courtroom', 'Courtroom'],
  ['whodunits', 'Whodunits'],
  ['gangsters', 'Gangsters'],
  ['star-wars', 'Star Wars'],
  ['marvel', 'Marvel Cinematic Universe'],
  ['james-bond', 'James Bond'],
  ['harry-potter', 'Harry Potter'],
  ['middle-earth', 'Middle-earth'],
  ['fast-furious', 'Fast & Furious'],
  ['disney-classics', 'Disney classics'],
  ['dutch', 'Dutch', TYPES],
  ['sitcoms', 'Sitcoms', ['series']],
  ['miniseries', 'Miniseries', ['series']],
  ['british-crime', 'British crime', ['series']],
  ['nordic-crime', 'Nordic crime', ['series']],
];

/** By the code JustWatch has for them, with what `GENRES` calls them. */
// prettier-ignore
const NEW_GENRES: [id: string, code: string][] = [
  ['action', 'act'], ['comedy', 'cmy'], ['drama', 'drm'], ['crime', 'crm'], ['thriller', 'trl'], ['scifi', 'scf'],
  ['fantasy', 'fnt'], ['horror', 'hrr'], ['romance', 'rma'], ['family', 'fml'], ['animation', 'ani'],
  ['documentary', 'doc'],
];

// prettier-ignore
const ACTORS = [
  'Adam Sandler', 'Al Pacino', 'Anthony Hopkins', 'Arnold Schwarzenegger', 'Brad Pitt', 'Bruce Willis',
  'Cillian Murphy', 'Clint Eastwood', 'Denzel Washington', 'Dwayne Johnson', 'Emma Stone', 'Harrison Ford',
  'Jackie Chan', 'Jason Statham', 'Jim Carrey', 'Julia Roberts', 'Keanu Reeves', 'Leonardo DiCaprio', 'Liam Neeson',
  'Margot Robbie', 'Matt Damon', 'Meryl Streep', 'Morgan Freeman', 'Robert De Niro', 'Robin Williams', 'Ryan Gosling',
  'Sandra Bullock', 'Scarlett Johansson', 'Sylvester Stallone', 'Tom Cruise', 'Tom Hanks', 'Will Smith',
];
// prettier-ignore
const DIRECTORS = [
  'Alfred Hitchcock', 'Bong Joon Ho', 'Christopher Nolan', 'David Fincher', 'Denis Villeneuve',
  'Francis Ford Coppola', 'Guy Ritchie', 'Hayao Miyazaki', 'James Cameron', 'Joel Coen',
  'Martin Scorsese', 'Paul Verhoeven', 'Peter Jackson', 'Quentin Tarantino', 'Ridley Scott', 'Stanley Kubrick',
  'Steven Spielberg', 'Tim Burton', 'Wes Anderson',
];
const idOf = (name: string) => name.toLowerCase().replace(/ /g, '-');

/** Ready-made lists that JustWatch fills, so they stay up to date. */
const LISTS: HomeRow[] = [
  ...NEW_GENRES.flatMap(([id, genre]) =>
    pair(
      `new-${id}`,
      `New ${GENRES.find((g) => g[0] === id)![2].toLowerCase()}`,
      { from: 'filters', sort: 'new', genre }
    )
  ),
  ...HOME_COUNTRIES.map((madeIn) => ({ madeIn, name: countryName(madeIn) }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap(({ madeIn, name }) =>
      pair(`from-${madeIn.toLowerCase()}`, name, {
        ...{
          from: 'filters',
          sort: 'popular',
          madeIn,
          onlyThere: true,
          minRating: 6,
        },
      })
    ),
  ...ACTORS.flatMap((about) =>
    pair(
      `actor-${idOf(about)}`,
      about,
      { from: 'filters', sort: 'popular', about },
      ['movie']
    )
  ),
  ...DIRECTORS.flatMap((about) =>
    pair(
      `director-${idOf(about)}`,
      about,
      { from: 'filters', sort: 'popular', about, directed: true },
      ['movie']
    )
  ),
];

/** What is about Christmas, by its name or description. */
export const CHRISTMAS =
  /\b(christmas|(e?x)-?mas|holidaze|the holidays|holiday season|santas?(?! (ana|barbara|clara|cruz|fe|maria|monica)\b))\b/i;

export const HOME_ROWS: HomeRow[] = [
  ...pair('popular', 'Popular', { from: 'popular' }),
  ...pair('new', 'New', { from: 'new' }),
  ...pair('rated', 'Highly rated', { from: 'rated' }),
  ...pair(
    'christmas-new',
    'New for Christmas',
    { from: 'lately', about: CHRISTMAS },
    ['movie']
  ),
  ...THEMES.flatMap(([id, name, types = ['movie']]) =>
    pair(id, name, { from: 'theme' }, types)
  ),
  ...GENRES.flatMap(([id, genre, name, types]) => [
    ...pair(id, name, { from: 'popular', genre }, types),
    ...pair(
      `rated-${id}`,
      `Highly rated ${name.toLowerCase()}`,
      { from: 'rated', genre },
      types
    ),
  ]),
  ...[1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].flatMap((since) =>
    pair(
      `${since}s`,
      `Favourites from the ${since}s`,
      { from: 'decade', since },
      ['movie']
    )
  ),
  ...Object.entries(SERVICE_CODES).flatMap(([id, code]) =>
    pair(id, `Popular on ${nuvioService(id)!.name}`, { from: 'service', code })
  ),
  ...pair('withlove', 'Popular on WithLove', { from: 'withlove' }),
  ...pair('netflix-kids', 'For kids on Netflix', {
    from: 'service',
    code: 'nfk',
  }),
  ...[
    ['anime-trending', 'Trending anime', 'anilist_trending-now'],
    ['anime-season', 'Anime of this season', 'anilist_popular-this-season'],
    ['anime-popular', 'Most watched anime', 'myanimelist_popular'],
    ['anime-rated', 'Highest rated anime', 'myanimelist_top-all-time'],
    ['anime-airing', 'Anime airing now', 'kitsu_top-airing'],
    ['anime-kitsu', 'Popular on Kitsu', 'kitsu_most-popular'],
  ].map(([id, name, code]): HomeRow => ({
    id,
    name,
    type: 'series',
    source: { from: 'anime', code },
  })),
  {
    id: 'anime-movies',
    name: 'Anime films',
    type: 'movie',
    source: { from: 'anime', code: 'myanimelist_top-movies' },
  },
  ...LISTS,
];

/** Only part of another service there, so JustWatch has no chart of it. */
const NO_CHART = new Set(['mgm']);
const TOP10 = /^top10-([a-z]{2})-([a-z0-9]+)-(movies|series)$/;

/** A Top 10 by its id. There is one for every country, so they aren't listed. */
function top10Row(id: string): HomeRow | undefined {
  const [, region, code, noun] = TOP10.exec(id) ?? [];
  const service = nuvioService(code);
  if (!region || service?.listed || !(service || code === 'all'))
    return undefined;
  return {
    id,
    name: service ? `Top 10 on ${service.name}` : 'Top 10 today',
    type: noun === 'movies' ? 'movie' : 'series',
    source: {
      from: 'top10',
      service: service?.id,
      region: region.toUpperCase(),
    },
  };
}

/** Whether a catalog, or a row, is a Top 10. */
export const isTop10 = (id: string) =>
  TOP10.test(id.slice(id.indexOf('.') + 1));

/** Every Top 10 of a country: of all services together, and of each one there. */
export const top10Rows = (region: string): HomeRow[] =>
  [
    'all',
    ...NUVIO_SERVICES.filter(
      (s) =>
        !s.listed &&
        !NO_CHART.has(s.id) &&
        nuvioServiceRegion(s, region) === region
    ).map((s) => s.id),
  ].flatMap((code) =>
    TYPES.flatMap(
      (type) =>
        top10Row(`top10-${region.toLowerCase()}-${code}-${NOUN[type]}`) ?? []
    )
  );

/** The genres to choose from for a catalog of one's own, by JustWatch's code. */
// prettier-ignore
export const OWN_GENRES: Record<string, string> = {
  act: 'Action and adventure', ani: 'Animation', cmy: 'Comedy', crm: 'Crime', doc: 'Documentary', drm: 'Drama',
  fml: 'Family', fnt: 'Fantasy', hrr: 'Horror', hst: 'History', msc: 'Music and musicals', trl: 'Mystery and thriller',
  rly: 'Reality TV', rma: 'Romance', scf: 'Science fiction', spt: 'Sport', war: 'War', wsn: 'Western',
};

const OWN_ID = /^own-[a-z0-9]{1,16}$/;
const LIST = /^[\w-]{1,80}\/(?:external\/)?[\w-]{1,120}$/;

/** The list behind a link to MDBList. */
export const listFromLink = (link: string) =>
  /^(?:https?:\/\/)?(?:www\.)?mdblist\.com\/lists\/([\w-]+\/(?:external\/)?[\w-]+)(?:\/json)?\/?(?:[?#].*)?$/i.exec(
    link.trim()
  )?.[1];

/**
 * A catalog someone made, as it is kept among the rows of the addon: the id it
 * keeps through every change, and behind the dot all that it is.
 */
export function ownRowEntry({ id, name, type, source }: HomeRow): string {
  const all = new URLSearchParams();
  for (const [key, value] of Object.entries({ name, type, ...source }))
    if (value) all.set(key, String(value));
  const packed = btoa(all.toString()).replace(/\+/g, '-').replace(/\//g, '_');
  return `${id}.${packed.replace(/=+$/, '')}`;
}

function ownRow(entry: string): HomeRow | undefined {
  const [id, packed] = entry.split('.');
  if (!OWN_ID.test(id) || !packed) return undefined;
  let all: URLSearchParams;
  try {
    all = new URLSearchParams(
      atob(packed.replace(/-/g, '+').replace(/_/g, '/'))
    );
  } catch {
    return undefined;
  }
  const text = (key: string, valid: RegExp) => {
    const value = all.get(key) ?? '';
    return valid.test(value) ? value : undefined;
  };
  const number = (key: string) =>
    Number(text(key, /^\d{1,4}(\.\d)?$/)) || undefined;
  const name = (all.get('name') || 'My catalog').slice(0, 100);
  const type = all.get('type') === 'series' ? 'series' : 'movie';

  if (all.get('from') === 'list') {
    const list = text('list', LIST);
    return list
      ? { id, name, type, source: { from: 'list', list } }
      : undefined;
  }
  const genre = all.get('genre') ?? '';
  return {
    ...{ id, name, type },
    source: {
      from: 'filters',
      sort: (text('sort', /^(new|top)$/) ?? 'popular') as OwnFilters['sort'],
      about: all.get('about')?.trim().slice(0, 100) || undefined,
      directed: all.get('directed') === 'true' || undefined,
      genre: Object.hasOwn(OWN_GENRES, genre) ? genre : undefined,
      madeIn: text('madeIn', /^[A-Z]{2}$/),
      onlyThere: all.get('onlyThere') === 'true' || undefined,
      since: number('since'),
      until: number('until'),
      minRating: number('minRating'),
      service: nuvioService(all.get('service') ?? undefined)?.id,
      region: text('region', /^[A-Z]{2}$/),
    },
  };
}

/** Whether a catalog, or a row, is one that someone made. */
export const isOwnRow = (id: string) => /(^|\.)own-/.test(id);

const BY_ID = new Map(HOME_ROWS.map((row) => [row.id, row]));
/** A row by its id, or one that someone made by its whole entry. */
export const homeRow = (id: string) =>
  BY_ID.get(id) ?? top10Row(id) ?? ownRow(id);

/** The addon that has these rows. */
export const HOME_ROWS_PRESET = 'home-rows';
/** What an addon's catalogs have after its preset's id: a hash of no identifier. */
export const HOME_ROWS_HASH = 'e3b0';
