import { DETAILS_PRESET, hidesAnime } from '../utils/anime-sources.js';
import type { Addon, UserData } from '../db/index.js';
import { PresetManager } from '../presets/index.js';
import type { AIOStreamsContext } from './types.js';

type Setup = {
  userData: Pick<UserData, 'presets' | 'nuvioCollections'>;
  finalCatalogs: unknown[];
};

const chosen = ({ presets }: Setup['userData']) =>
  presets?.find((p) => p.type === DETAILS_PRESET);

/**
 * The ids Paladin has details of by itself. Paladin is often the only addon,
 * and a title it shows would not open when no addon in the setup knows it.
 * Whoever turned detail pages off has another addon for them, but few of those
 * know the ids of TMDB, which the folders of streaming services are full of.
 */
export function ownDetailIds({ userData, finalCatalogs }: Setup): string[] {
  if (!finalCatalogs.length && !userData.nuvioCollections?.length) return [];
  return chosen(userData)?.enabled === false ? ['tmdb:'] : ['tt', 'tmdb:'];
}

/** Adds those ids to what the manifest says there are details of. */
export function addOwnDetails(
  ctx: Setup & Pick<AIOStreamsContext, 'finalResources'>
): void {
  const ids = ownDetailIds(ctx);
  if (!ids.length) return;
  const types = ['movie', 'series'];
  const meta = ctx.finalResources.find((r) => r.name === 'meta');
  if (!meta) {
    ctx.finalResources.push({ name: 'meta', types, idPrefixes: ids });
  } else if (meta.idPrefixes) {
    meta.types = [...new Set([...meta.types, ...types])];
    meta.idPrefixes = [...new Set([...meta.idPrefixes, ...ids])];
  }
}

/** The addon to ask when no other has details of a title. */
export async function ownDetailsFor(
  ctx: Pick<AIOStreamsContext, 'userData' | 'finalCatalogs'>,
  type: string,
  id: string
): Promise<Addon | undefined> {
  if (
    !['movie', 'series'].includes(type) ||
    !ownDetailIds(ctx).some((prefix) => id.startsWith(prefix))
  )
    return undefined;
  const { userData } = ctx;
  const [addon] = await PresetManager.fromId(DETAILS_PRESET).generateAddons(
    userData,
    {
      language: chosen(userData)?.options?.language,
      anime: hidesAnime(userData) ? 'off' : 'tmdb',
    }
  );
  return addon;
}
