import type { UserData } from '@aiostreams/core';
import { FIELD_META, type FieldMeta } from '../../../core/src/utils/fieldMeta';

type Field = keyof UserData;

const fieldsWhere = (fits: (meta: FieldMeta, key: string) => boolean) =>
  Object.entries(FIELD_META)
    .filter(([key, meta]) => meta && fits(meta, key))
    .map(([key]) => key as Field);

/** What can be the same in every new setup. A home screen is saved as a layout. */
export const PARTS: {
  id: string;
  name: string;
  description: string;
  fields: Field[];
}[] = [
  {
    id: 'accounts',
    name: 'Accounts and keys',
    description: 'TorBox, Real-Debrid and the like, TMDB and TVDB.',
    fields: ['services', 'tmdbApiKey', 'tmdbAccessToken', 'tvdbApiKey'],
  },
  {
    id: 'posters',
    name: 'Posters',
    description: 'The poster service with its key, and how covers look.',
    fields: fieldsWhere(
      ({ sectionId }, key) =>
        key === 'posterService' ||
        sectionId === 'posterService' ||
        sectionId === 'covers'
    ),
  },
  {
    id: 'ai',
    name: 'AI and translated subtitles',
    description: 'The AI service with its keys, and what to translate into.',
    fields: fieldsWhere(({ page }) => page === 'subtitles'),
  },
  {
    id: 'language',
    name: 'Home screen language',
    description: 'What the names and titles are in.',
    fields: [
      'homeLanguage',
      'excludeCinemaFilms',
      'excludeAnime',
      'originalAnimeTitles',
    ],
  },
  {
    id: 'filters',
    name: 'Filters and sorting',
    description: 'Which results you want, in which order, and how many.',
    fields: fieldsWhere(
      ({ group }, key) =>
        (group === 'filters' || group === 'sorting') &&
        // Those point at addons that another setup does not have.
        !key.endsWith('FromAddons')
    ),
  },
  {
    id: 'look',
    name: 'How results look',
    description: 'The text of each result, and the badges.',
    fields: ['formatter', 'nuvioBadgePacks'],
  },
];

const isSet = (value: unknown) =>
  Array.isArray(value) ? value.length > 0 : value !== undefined;

/** The parts of a setup, without its addons and home screen. */
export const defaultsFrom = (
  setup: Partial<UserData>,
  parts: string[]
): Partial<UserData> =>
  Object.fromEntries(
    PARTS.filter((p) => parts.includes(p.id))
      .flatMap((p) => p.fields)
      .filter((field) => isSet(setup[field]))
      .map((field) => [
        field,
        field === 'services'
          ? setup.services?.filter((s) => s.enabled)
          : setup[field],
      ])
      .filter(([, value]) => isSet(value))
  );

export const partsIn = (defaults: Partial<UserData>) =>
  PARTS.filter((p) => p.fields.some((field) => isSet(defaults[field])));

/** A setup with the defaults in it. Accounts it already had stay. */
export const withDefaults = (
  setup: UserData,
  { services, ...defaults }: Partial<UserData>
): UserData => ({
  ...setup,
  ...defaults,
  ...(services && {
    services: [
      ...services,
      ...(setup.services ?? []).filter(
        (s) => !services.some(({ id }) => id === s.id)
      ),
    ],
  }),
});
