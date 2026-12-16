import type {
  NuvioCollection,
  NuvioFolder,
  NuvioServiceSource,
} from '@aiostreams/core';
import {
  NUVIO_REGIONS,
  NUVIO_SERVICES,
  nuvioService,
  nuvioServiceRegion,
  nuvioServiceRows,
  nuvioTheme,
  nuvioThemeRows,
  type NuvioService,
} from '../../../../../core/src/utils/nuvio-services';

/** Not `randomUUID`, which a page served over plain http lacks. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');

/** The browser's country, where it is one the services are known for. */
export const ownRegion = () =>
  navigator.languages
    .map((l) => l.split('-')[1]?.toUpperCase())
    .find((r) => r && NUVIO_REGIONS.includes(r)) ?? 'US';

/** A service's folder has its service's id, so importing again updates it. */
export const serviceFolder = (
  service: NuvioService,
  shape: NuvioFolder['shape']
): NuvioFolder => ({
  id: service.id,
  title: service.name,
  shape,
  service: service.id,
  hideTitle: true, // the cover has the name on it
  sources: nuvioServiceRows(service),
});

const themeFolder = (id: string): NuvioFolder => {
  const theme = nuvioTheme(id)!;
  return {
    id,
    title: theme.name,
    shape: 'landscape',
    service: id,
    hideTitle: true,
    sources: nuvioThemeRows(theme),
  };
};

type Keep = (row: NuvioServiceSource) => boolean;

/** Only the rows that fit, without the folders that leaves empty. */
const only = (folders: NuvioFolder[], keep: Keep) =>
  folders
    .map((folder) => ({
      ...folder,
      sources: folder.sources.filter((s) => 'service' in s && keep(s)),
    }))
    .filter((folder) => folder.sources.length);

const films: Keep = (row) => row.type === 'movie';
const series: Keep = (row) => row.type === 'tv';
const best: Keep = (row) => row.sort === 'top';
const forChildren: Keep = (row) => row.genre === 10751 || row.genre === 10762;

const themes = (...ids: string[]) => ids.map(themeFolder);
const services = (...ids: string[]) =>
  ids.map((id) => serviceFolder(nuvioService(id)!, 'landscape'));
/** All services of a country. */
const streaming = (region: string) =>
  NUVIO_SERVICES.filter((s) => nuvioServiceRegion(s, region) === region).map(
    (s) => serviceFolder(s, 'landscape')
  );

export interface Layout {
  id: string;
  name: string;
  description: string;
  rows: (region: string) => { title: string; folders: NuvioFolder[] }[];
}

/** Home screens to start from. */
export const LAYOUTS: Layout[] = [
  {
    id: 'everything',
    name: 'A bit of everything',
    description:
      'Your streaming services, what is popular now, and a folder for every mood.',
    rows: (region) => [
      { title: 'Streaming', folders: streaming(region) },
      { title: 'Discover', folders: themes('popular', 'new', 'top') },
      {
        title: 'What are you in the mood for?',
        folders: themes(
          ...['action', 'comedy', 'drama', 'thriller', 'scifi', 'crime'],
          ...['horror', 'romance', 'documentary', 'family']
        ),
      },
    ],
  },
  {
    id: 'services',
    name: 'Just the services',
    description:
      'One row with the streaming services of your country, and nothing else.',
    rows: (region) => [{ title: 'Streaming', folders: streaming(region) }],
  },
  {
    id: 'films',
    name: 'Film lover',
    description:
      'Films only: well-known studios, the best of each decade, and genres.',
    rows: () => [
      { title: 'Films', folders: only(themes('popular', 'new', 'top'), films) },
      {
        title: 'Studios',
        folders: themes('a24', 'ghibli', 'pixar', 'marvel', 'blumhouse'),
      },
      {
        title: 'By decade',
        folders: only(themes('2000s', '90s', '80s', '70s', 'classics'), films),
      },
      {
        title: 'Genres',
        folders: only(
          themes(
            ...['drama', 'thriller', 'scifi', 'crime', 'comedy', 'horror'],
            ...['mystery', 'romance', 'western', 'documentary']
          ),
          films
        ),
      },
    ],
  },
  {
    id: 'series',
    name: 'One more episode',
    description:
      'Series only: what just started, what everyone watches, and each service’s own.',
    rows: (region) => [
      {
        title: 'Series',
        folders: only(themes('popular', 'new', 'top'), series),
      },
      { title: 'Streaming', folders: only(streaming(region), series) },
      {
        title: 'Genres',
        folders: only(
          themes(
            ...['crime', 'drama', 'scifi', 'comedy', 'mystery', 'action'],
            ...['kdrama', 'documentary']
          ),
          series
        ),
      },
    ],
  },
  {
    id: 'rated',
    name: 'Worth your time',
    description: 'Only titles with high ratings, by genre and by decade.',
    rows: () => [
      { title: 'Highest rated', folders: themes('top') },
      {
        title: 'By genre',
        folders: only(
          themes(
            ...['drama', 'crime', 'comedy', 'scifi', 'thriller', 'mystery'],
            ...['animation', 'documentary']
          ),
          best
        ),
      },
      {
        title: 'By decade',
        folders: only(themes('2000s', '90s', '80s', '70s', 'classics'), best),
      },
    ],
  },
  {
    id: 'weekend',
    name: 'Friday night',
    description:
      'Easy picks for the evening: popular films, action, laughs and scares.',
    rows: () => [
      { title: 'Tonight', folders: themes('popular', 'new') },
      {
        title: 'Pick a mood',
        folders: themes(
          ...['comedy', 'action', 'thriller', 'horror', 'romance', 'scifi']
        ),
      },
      {
        title: 'Always good',
        folders: only(themes('marvel', 'blumhouse', '2000s', '90s'), films),
      },
    ],
  },
  {
    id: 'anime',
    name: 'Anime and K-drama',
    description: 'Japanese animation, Korean series and films, and Ghibli.',
    rows: () => [
      {
        title: 'From Japan and Korea',
        folders: themes('anime', 'kdrama', 'ghibli', 'korean-film'),
      },
      {
        title: 'Streaming',
        folders: services('crunchyroll', 'viki', 'netflix'),
      },
    ],
  },
  {
    id: 'kids',
    name: 'Kids’ corner',
    description:
      'Family films, cartoons and animation studios. Nice for a child’s own profile.',
    rows: () => [
      {
        title: 'For the kids',
        folders: themes('kids', 'family'),
      },
      {
        title: 'Cartoon studios',
        folders: themes(
          ...['pixar', 'disney-animation', 'dreamworks', 'illumination'],
          'ghibli'
        ),
      },
      {
        title: 'Streaming',
        folders: only(services('disney', 'netflix', 'prime'), forChildren),
      },
    ],
  },
  {
    id: 'classics',
    name: 'Golden oldies',
    description: 'From before 2000: decade by decade, and the best per genre.',
    rows: () => [
      {
        title: 'By decade',
        folders: themes('classics', '70s', '80s', '90s'),
      },
      {
        title: 'The best per genre',
        folders: only(
          themes(
            ...['western', 'crime', 'comedy', 'scifi', 'horror', 'romance']
          ),
          (row) => films(row) && best(row)
        ).map((folder) => ({
          ...folder,
          sources: folder.sources.map((s) => ({ ...s, until: 1999 })),
        })),
      },
    ],
  },
];

/** A layout as collections of this country, ready to save. */
export const layoutCollections = (
  layout: Layout,
  region: string
): NuvioCollection[] =>
  layout.rows(region).map(({ title, folders }, index) => ({
    id: newId(),
    title,
    viewMode: 'FOLLOW_LAYOUT',
    // Nuvio puts a collection below the catalogs unless it is pinned.
    ...(index === 0 ? { pinToTop: true } : {}),
    // Only what a service has differs per country.
    ...(folders.some((f) => nuvioService(f.service)) ? { region } : {}),
    folders,
  }));
