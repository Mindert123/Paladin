import { config as appConfig } from '../config/index.js';
import { LinkedAccountRepository } from '../db/repositories/linked-accounts.js';
import { APIError, ErrorCode } from '../utils/constants.js';
import { createLogger } from '../logging/logger.js';
import { manifestSetFingerprint } from '../utils/manifest-fingerprint.js';
import { requestJson } from './http.js';
import {
  assertOwnManifestUrl,
  assertOwnManifestUrls,
  type OwnManifestUrl,
} from './manifest-urls.js';
import { getPlatform } from './registry.js';
import type {
  CoverPage,
  CoverSearch,
  LinkedAccount,
  LinkedAccountPlatform,
  LinkedAccountPlatformId,
  NuvioProfile,
  NuvioPushSettings,
  ProbeResult,
  PushContext,
  PushResult,
  ResolvedLinkedAccount,
  ResolvedManifest,
} from './types.js';

const logger = createLogger('linked-accounts');

function assertEnabled(): void {
  if (!appConfig.linkedAccounts.enabled) {
    throw new APIError(
      ErrorCode.FORBIDDEN,
      403,
      'Linked accounts are disabled on this instance.'
    );
  }
}

function notFound(): never {
  throw new APIError(
    ErrorCode.BAD_REQUEST,
    404,
    'That linked account does not exist.'
  );
}

/** Asks a platform for something, and remembers a sign-in that has expired. */
async function read<T>(
  uuid: string,
  id: string,
  ask: (
    platform: LinkedAccountPlatform,
    account: ResolvedLinkedAccount,
    save: PushContext['save']
  ) => Promise<T>
): Promise<T> {
  assertEnabled();
  const account = await LinkedAccountRepository.resolve(uuid, id);
  if (!account) notFound();
  try {
    return await ask(getPlatform(account.platform), account, (patch) =>
      LinkedAccountRepository.update(uuid, id, patch)
    );
  } catch (error) {
    if (error instanceof APIError && error.statusCode === 401) {
      await LinkedAccountRepository.recordPush(uuid, id, {
        status: 'expired',
        error: error.message,
      });
    }
    throw error;
  }
}

export class LinkedAccountService {
  static async list(uuid: string): Promise<LinkedAccount[]> {
    return LinkedAccountRepository.list(uuid);
  }

  static async probe(
    platform: string,
    input: { instanceUrl?: string }
  ): Promise<ProbeResult> {
    assertEnabled();
    return getPlatform(platform).probe(input);
  }

  static async link(
    uuid: string,
    platform: string,
    input: Record<string, unknown>,
    manifestUrls: string[],
    label?: string
  ): Promise<LinkedAccount> {
    assertEnabled();

    const max = appConfig.linkedAccounts.maxPerUser;
    const linked = await LinkedAccountRepository.list(uuid);
    const urls = await assertOwnManifestUrls(manifestUrls, uuid);
    const driver = getPlatform(platform);
    const full = () =>
      new APIError(
        ErrorCode.BAD_REQUEST,
        400,
        `You can link at most ${max} accounts.`
      );
    // With profiles, one account is enough: signing in again renews it.
    if (!driver.profiles && linked.length >= max) throw full();

    const connected = await driver.connect(input);
    if (driver.profiles) {
      const known = linked.find(
        (account) =>
          account.platform === driver.id &&
          account.identity === connected.identity
      );
      if (known) {
        const updated = await LinkedAccountRepository.update(uuid, known.id, {
          credentials: connected.credentials,
        });
        if (updated) return updated;
      }
      if (linked.length >= max) throw full();
    }

    return LinkedAccountRepository.create({
      uuid,
      platform: driver.id as LinkedAccountPlatformId,
      label: (label?.trim() || connected.label).slice(0, 64),
      identity: connected.identity,
      credentials: connected.credentials,
      config: {
        ...connected.config,
        manifestUrls: urls.map((entry) => entry.url),
      },
    });
  }

  static async update(
    uuid: string,
    id: string,
    patch: {
      label?: string;
      autoPush?: boolean;
      manifestUrls?: string[];
      nuvio?: Pick<NuvioPushSettings, 'profiles' | 'layout' | 'order'>;
    }
  ): Promise<LinkedAccount> {
    assertEnabled();
    const existing = await LinkedAccountRepository.get(uuid, id);
    if (!existing) notFound();

    const { manifestUrls, nuvio } = patch;
    const config = (manifestUrls || nuvio) && {
      ...existing.config,
      ...(manifestUrls && {
        manifestUrls: await keepStoredUrls(
          await assertOwnManifestUrls(manifestUrls, uuid),
          existing.config.manifestUrls,
          uuid
        ),
      }),
      ...(nuvio && { nuvio: { ...existing.config.nuvio, ...nuvio } }),
    };

    const updated = await LinkedAccountRepository.update(uuid, id, {
      label: patch.label?.trim().slice(0, 64) || undefined,
      autoPush: patch.autoPush,
      config,
    });
    if (!updated) notFound();
    return updated;
  }

  static async unlink(uuid: string, id: string): Promise<void> {
    const account = await LinkedAccountRepository.resolve(uuid, id);
    if (!account) notFound();

    try {
      await getPlatform(account.platform).revoke?.(account);
    } catch (error) {
      logger.warn(
        {
          platform: account.platform,
          error: error instanceof Error ? error.message : String(error),
        },
        'could not withdraw credential on unlink'
      );
    }

    if (!(await LinkedAccountRepository.remove(uuid, id))) notFound();
  }

  /** Read from the platform each time, as they change there. */
  static profiles(uuid: string, id: string): Promise<NuvioProfile[]> {
    return read(
      uuid,
      id,
      async (platform, account, save) =>
        (await platform.profiles?.(account, save)) ?? []
    );
  }

  static covers(
    uuid: string,
    id: string,
    search: CoverSearch
  ): Promise<CoverPage> {
    return read(
      uuid,
      id,
      async (platform, account, save) =>
        (await platform.covers?.(account, save, search)) ?? {
          covers: [],
          more: false,
        }
    );
  }

  /**
   * Pushes one destination. Failures are recorded on the row and rethrown, so
   * a caller pushing several can report per-destination results.
   */
  static async push(
    uuid: string,
    id: string,
    options: Pick<PushContext, 'replaceCollections'> = {}
  ): Promise<PushResult> {
    assertEnabled();
    const account = await LinkedAccountRepository.resolve(uuid, id);
    if (!account) notFound();

    // Re-validated on every push: a password change rotates the encrypted
    // password in the URL, and an alias can be reassigned.
    const urls = await assertOwnManifestUrls(account.config.manifestUrls, uuid);

    try {
      // Fetched here rather than in each driver: Stremio needs the manifest to
      // store, and the fingerprint has to describe exactly what was pushed.
      const manifests = await fetchManifests(urls);
      const result = await getPlatform(account.platform).push(
        account,
        manifests,
        {
          ...options,
          save: (patch) => LinkedAccountRepository.update(uuid, id, patch),
        }
      );
      await LinkedAccountRepository.recordPush(uuid, id, {
        status: 'ok',
        manifestHash: manifestSetFingerprint(manifests.map((m) => m.manifest)),
      });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const expired = error instanceof APIError && error.statusCode === 401;
      await LinkedAccountRepository.recordPush(uuid, id, {
        status: expired ? 'expired' : 'error',
        error: message.slice(0, 500),
      });
      logger.warn(
        { platform: account.platform, error: message },
        'push to linked account failed'
      );
      throw error;
    }
  }

  /** Used by the save flow when the user has opted into automatic pushes. */
  static async pushAll(
    uuid: string
  ): Promise<
    Array<{ id: string; label: string; ok: boolean; error?: string }>
  > {
    const accounts = (await LinkedAccountRepository.list(uuid)).filter(
      (account) =>
        account.autoPush &&
        // Signed in, but no profile picked yet.
        account.config.nuvio?.profiles.length !== 0
    );
    const results = [];
    for (const account of accounts) {
      try {
        await this.push(uuid, account.id);
        results.push({ id: account.id, label: account.label, ok: true });
      } catch (error) {
        results.push({
          id: account.id,
          label: account.label,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return results;
  }
}

/**
 * Keeps the URL already on the row when the incoming one names the same addon.
 * The configure page rebuilds every URL from the session's encrypted password,
 * which is minted fresh each time, so an edit that only renames the account
 * would otherwise hand the platform a URL it has never seen.
 */
async function keepStoredUrls(
  incoming: OwnManifestUrl[],
  stored: string[],
  uuid: string
): Promise<string[]> {
  const known = new Map<string, string>();
  for (const url of stored) {
    try {
      const entry = await assertOwnManifestUrl(url, uuid);
      known.set(entry.identity, entry.url);
    } catch {
      // A stored URL that no longer validates has nothing worth keeping.
    }
  }
  return incoming.map((entry) => known.get(entry.identity) ?? entry.url);
}

async function fetchManifests(
  urls: OwnManifestUrl[]
): Promise<ResolvedManifest[]> {
  const resolved: ResolvedManifest[] = [];
  for (const { url, fetchUrl } of urls) {
    const { status, json, redirected } =
      await requestJson<Record<string, unknown>>(fetchUrl);
    if (
      redirected ||
      status >= 400 ||
      !json?.id ||
      !json?.name ||
      !json?.version
    ) {
      throw new APIError(
        ErrorCode.BAD_REQUEST,
        400,
        `Could not read a valid manifest from ${url}.`
      );
    }
    resolved.push({
      url,
      fetchUrl,
      manifest: {
        ...json,
        types: Array.isArray(json.types) ? json.types : [],
        resources: Array.isArray(json.resources) ? json.resources : [],
      },
    });
  }
  return resolved;
}
