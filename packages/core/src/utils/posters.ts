import type { UserData } from '../db/schemas.js';

type PosterFields = Pick<
  UserData,
  | 'posterService'
  | 'rpdbApiKey'
  | 'topPosterApiKey'
  | 'aioratingsApiKey'
  | 'openposterdbApiKey'
  | 'customPosterUrl'
>;

/** Whether the chosen poster service has the key or address it needs. */
export const hasPosterService = (userData: PosterFields): boolean =>
  !!{
    rpdb: userData.rpdbApiKey,
    'top-poster': userData.topPosterApiKey,
    aioratings: userData.aioratingsApiKey,
    openposterdb: userData.openposterdbApiKey,
    custom: userData.customPosterUrl,
    paladin: true,
    none: undefined,
  }[userData.posterService ?? 'rpdb'];

/**
 * Turns the poster service on for every catalog, unless someone chose which
 * ones. Catalogs found before there was a service used to start with it off,
 * so the posters of one set up later never showed.
 */
export function withPosters<
  T extends PosterFields & Pick<UserData, 'catalogModifications'>,
>(userData: T): T {
  const mods = userData.catalogModifications;
  if (!Array.isArray(mods) || userData.posterService === 'none')
    return userData;
  const on = mods.filter((m) => m.usePosterService).length;
  if (on === mods.length || (on && hasPosterService(userData))) return userData;
  return {
    ...userData,
    catalogModifications: mods.map((m) => ({ ...m, usePosterService: true })),
  };
}
