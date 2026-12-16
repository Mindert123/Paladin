import { config as appConfig } from '../config/index.js';
import { Cache } from '../utils/index.js';
import type { MetaPreview } from '../db/schemas.js';

export const shuffleCache = Cache.getInstance<string, MetaPreview[]>('shuffle');

export type MergedCatalogSkipState = {
  sourceSkips: Record<string, number>; // What skip to send to each upstream source
};
export const mergedCatalogCache = Cache.getInstance<
  string,
  MergedCatalogSkipState
>('merged_catalog');

/** The file an episode was last played from, by configuration and video id. */
export const playedFileCache = Cache.getInstance<string, string>(
  'played-file',
  5000,
  'memory'
);

export const precacheCache = Cache.getInstance<string, boolean>(
  'precache',
  undefined,
  appConfig.bootstrap.redisUri ? 'redis' : 'memory'
);
