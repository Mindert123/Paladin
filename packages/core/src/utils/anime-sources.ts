/** Also used by the frontend, so without anything else from core. */
export const DETAILS_PRESET = 'details';

/** Whether lists leave out anime: as chosen, else as was said of detail pages. */
export const hidesAnime = (userData: {
  excludeAnime?: boolean;
  presets?: { type: string; options?: Record<string, any> }[];
}): boolean =>
  userData.excludeAnime ??
  !!userData.presets?.some(
    (p) => p.type === DETAILS_PRESET && p.options?.anime === 'off'
  );

/** Where details of an anime can come from. */
export const ANIME_DETAILS = [
  { id: 'tmdb', name: 'Same as other titles' },
  { id: 'anilist', name: 'AniList' },
  { id: 'kitsu', name: 'Kitsu' },
  { id: 'mal', name: 'MyAnimeList' },
] as const;
export type AnimeDetails = (typeof ANIME_DETAILS)[number]['id'];

/** Sites with lists of anime, and the rows of `HOME_ROWS` made of them. */
export const ANIME_LISTS = [
  {
    id: 'anilist',
    name: 'AniList',
    description: 'What is talked about now, and what is new this season.',
    rows: ['anime-trending', 'anime-season'],
  },
  {
    id: 'mal',
    name: 'MyAnimeList',
    description: 'The most watched and the highest rated ones, and films.',
    rows: ['anime-popular', 'anime-rated', 'anime-movies'],
  },
  {
    id: 'kitsu',
    name: 'Kitsu',
    description: 'What has new episodes now, and the favourites of its users.',
    rows: ['anime-airing', 'anime-kitsu'],
  },
] as const;
export type AnimeList = (typeof ANIME_LISTS)[number]['id'];
