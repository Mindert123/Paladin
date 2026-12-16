import { nuvioService } from './nuvio-services.js';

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
    | { from: 'service' | 'anime'; code: string };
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

const CHRISTMAS =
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
  ...[1950, 1960, 1970, 1980, 1990, 2000, 2010].flatMap((since) =>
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
  ...pair('netflix-kids', 'For kids on Netflix', {
    from: 'service',
    code: 'nfk',
  }),
  ...[
    ['anime-trending', 'Trending anime', 'anilist_trending-now'],
    ['anime-season', 'Anime of this season', 'anilist_popular-this-season'],
    ['anime-popular', 'Most watched anime', 'myanimelist_popular'],
    ['anime-rated', 'Highest rated anime', 'myanimelist_top-all-time'],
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
];

const BY_ID = new Map(HOME_ROWS.map((row) => [row.id, row]));
export const homeRow = (id: string) => BY_ID.get(id);

/** The addon that has these rows. */
export const HOME_ROWS_PRESET = 'home-rows';
/** What an addon's catalogs have after its preset's id: a hash of no identifier. */
export const HOME_ROWS_HASH = 'e3b0';
