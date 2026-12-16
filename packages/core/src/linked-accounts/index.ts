export * from './types.js';
export { getPlatform, listPlatforms } from './registry.js';
export {
  assertOwnManifestUrl,
  assertOwnManifestUrls,
  MAX_MANIFEST_URLS,
  type OwnManifestUrl,
} from './manifest-urls.js';
export { LinkedAccountService } from './service.js';
export {
  AddonManager,
  type AddonInfo,
  type AddonTarget,
  type ChangeResult,
  type ManagedAccount,
  type ManagedAddon,
  type RequestedChange,
} from './addon-manager.js';
export type { NuvioBackup } from '../db/repositories/nuvio-accounts.js';
