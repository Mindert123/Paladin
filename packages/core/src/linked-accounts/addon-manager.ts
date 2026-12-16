import { config as appConfig } from '../config/index.js';
import { ConfigProfileRepository } from '../db/repositories/config-profiles.js';
import {
  NuvioAccountRepository,
  type NuvioAccount,
  type SignedInNuvioAccount,
} from '../db/repositories/nuvio-accounts.js';
import { createLogger } from '../logging/logger.js';
import { Cache } from '../utils/cache.js';
import { APIError, ErrorCode } from '../utils/constants.js';
import { isRefusedUrl } from '../utils/http/private-addresses.js';
import {
  addonAddress,
  changeAddons,
  manifestOf,
  sameAddons,
  type AddonChange,
} from './addon-list.js';
import { requestJson } from './http.js';
import { baseUrl } from './manifest-urls.js';
import { addonKey, type NuvioAddonRow } from './nuvio-merge.js';
import {
  nuvioPlatform,
  nuvioProfiles,
  nuvioSignOut,
  readAddons,
  writeAddons,
} from './platforms/nuvio.js';
import type { NuvioProfile } from './types.js';

const logger = createLogger('addon-manager');

export interface ManagedAddon {
  /** Names the same addon on every profile. */
  key: string;
  url: string;
  /** Given in Nuvio. Without one it goes by the name in its manifest. */
  name?: string;
  enabled: boolean;
  /** The one of the user's setups this is, by its id. */
  setup?: string;
}

export interface ManagedAccount extends NuvioAccount {
  /** Why its profiles could not be read. */
  error?: string;
  profiles: (NuvioProfile & { addons: ManagedAddon[] })[];
}

export interface AddonTarget {
  account: string;
  profile: number;
}

/** As the page asks for it: the parts only the server knows are left out. */
export type RequestedChange =
  | Exclude<AddonChange, { op: 'add' | 'list' }>
  | { op: 'add'; url: string }
  | { op: 'setup'; setup: string }
  | { op: 'copy'; from: AddonTarget };

export interface ChangeResult extends AddonTarget {
  addons?: ManagedAddon[];
  /** What it was before, to go back to. */
  backup?: string;
  error?: string;
}

export interface AddonInfo {
  /** `unknown` is not for this server to say, such as an address at home. */
  state: 'ok' | 'down' | 'unknown';
  name?: string;
  version?: string;
  description?: string;
  logo?: string;
  configurable?: boolean;
  configurationRequired?: boolean;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const isExpired = (error: unknown) =>
  error instanceof APIError && error.statusCode === 401;

const bad = (message: string, status = 400) =>
  new APIError(ErrorCode.BAD_REQUEST, status, message);

function assertEnabled(): void {
  if (!appConfig.linkedAccounts.enabled) {
    throw new APIError(
      ErrorCode.FORBIDDEN,
      403,
      'Linked accounts are disabled on this instance.'
    );
  }
}

/**
 * One thing at a time per account: its list is read, changed and written back
 * whole, and a sign-in can be renewed only once.
 * ponytail: within this process. Several servers on one database need a lock there.
 */
const queues = new Map<string, Promise<unknown>>();
function inTurn<T>(id: string, action: () => Promise<T>): Promise<T> {
  const turn = (queues.get(id) ?? Promise.resolve()).then(action);
  const settled = turn.then(
    () => {},
    () => {}
  );
  queues.set(id, settled);
  void settled.then(() => {
    if (queues.get(id) === settled) queues.delete(id);
  });
  return turn;
}

type Save = (patch: { credentials: Record<string, string> }) => Promise<void>;

function withAccount<T>(
  owner: string,
  id: string,
  action: (account: SignedInNuvioAccount, save: Save) => Promise<T>
): Promise<T> {
  return inTurn(id, async () => {
    const account = await NuvioAccountRepository.open(owner, id);
    if (!account) throw bad('That Nuvio account is not here anymore.', 404);
    try {
      return await action(account, ({ credentials }) =>
        NuvioAccountRepository.renew(id, credentials)
      );
    } catch (error) {
      if (isExpired(error)) await NuvioAccountRepository.markExpired(id);
      throw error;
    }
  });
}

/** Recognises the owner's setups in any address they were installed with. */
async function setupFinder(owner: string) {
  const setups = await ConfigProfileRepository.list(owner);
  return (url: string): string | undefined => {
    const [, alias, uuid] =
      /\/stremio\/(?:u\/([^/?]+)|([0-9a-f-]{36})\/)/i.exec(url) ?? [];
    return setups.find(
      (s) =>
        (uuid && s.uuid.toLowerCase() === uuid.toLowerCase()) ||
        (alias && s.alias === alias.toLowerCase())
    )?.id;
  };
}

type SetupOf = Awaited<ReturnType<typeof setupFinder>>;

const toAddon = (row: NuvioAddonRow, setupOf: SetupOf): ManagedAddon => ({
  key: addonKey(row.url),
  url: row.url,
  name: row.name || undefined,
  enabled: row.enabled ?? true,
  setup: setupOf(row.url),
});

const infos = Cache.getInstance<string, AddonInfo>(
  'addon-manager',
  1000,
  'memory'
);

async function readInfo(address: string): Promise<AddonInfo> {
  try {
    if (await isRefusedUrl(address)) return { state: 'unknown' };
    const response = await requestJson(manifestOf(address));
    // Followed by an app, but not by us: it could lead inside the network.
    if (response.redirected) return { state: 'unknown' };
    const { json } = response;
    if (response.status >= 400 || !json?.id || !json.name) {
      return { state: 'down' };
    }
    const text = (value: unknown, length: number) =>
      typeof value === 'string' ? value.slice(0, length) : undefined;
    return {
      state: 'ok',
      name: text(json.name, 100),
      version: text(json.version, 30),
      description: text(json.description, 500),
      logo: /^https?:\/\//i.test(json.logo) ? text(json.logo, 2048) : undefined,
      configurable: json.behaviorHints?.configurable === true,
      configurationRequired: json.behaviorHints?.configurationRequired === true,
    };
  } catch {
    return { state: 'down' };
  }
}

async function infoOf(address: string, fresh = false): Promise<AddonInfo> {
  const cached = fresh ? undefined : await infos.get(address);
  if (cached) return cached;
  const info = await readInfo(address);
  await infos.set(address, info, info.state === 'down' ? 30 : 600);
  return info;
}

/** Refuses what would not work in Nuvio either. */
async function checked(raw: string): Promise<string> {
  const url = addonAddress(raw);
  const info = await infoOf(url, true);
  if (info.state === 'down') {
    throw bad(
      'No addon answers at that link. Copy the whole link, up to and including manifest.json.'
    );
  }
  if (info.configurationRequired) {
    throw bad(
      `${info.name} has to be set up first. Open its page, fill it in, and copy the link it gives you.`
    );
  }
  return url;
}

/** What is the same for every profile is worked out once, up front. */
async function resolve(
  owner: string,
  change: RequestedChange,
  setupOf: SetupOf
): Promise<(rows: NuvioAddonRow[]) => AddonChange> {
  switch (change.op) {
    case 'add': {
      const url = await checked(change.url);
      return () => ({ op: 'add', url });
    }
    case 'replace': {
      const url = await checked(change.url);
      return () => ({ ...change, url });
    }
    case 'setup': {
      const setup = await ConfigProfileRepository.openSecret(
        owner,
        change.setup
      );
      if (!setup) throw bad('That setup is not in your account anymore.');
      const url = `${baseUrl()}/stremio/${setup.uuid}/${setup.encryptedPassword}/manifest.json`;
      return (rows) => ({
        op: 'add',
        url,
        instead: rows
          .filter((row) => setupOf(row.url))
          .map((row) => addonKey(row.url)),
      });
    }
    case 'copy': {
      const { account, profile } = change.from;
      const addons = await withAccount(owner, account, async (open, save) => {
        const profiles = await nuvioProfiles(open, save);
        const source = profiles.find((p) => p.id === profile);
        if (!source) throw bad('That profile is not in Nuvio anymore.');
        return readAddons(open, save, source.addonsFrom);
      });
      if (!addons.length) throw bad('There are no addons to copy there.');
      return () => ({ op: 'list', addons });
    }
    default:
      return () => change;
  }
}

async function write(
  owner: string,
  targets: AddonTarget[],
  changeFor: (rows: NuvioAddonRow[]) => AddonChange,
  setupOf: SetupOf
): Promise<ChangeResult[]> {
  const ids = [...new Set(targets.map((t) => t.account))];
  const results = await Promise.all(
    ids.map(async (account): Promise<ChangeResult[]> => {
      const wanted = targets.flatMap((t) =>
        t.account === account ? [t.profile] : []
      );
      const done: ChangeResult[] = [];
      try {
        await withAccount(owner, account, async (open, save) => {
          const profiles = await nuvioProfiles(open, save);
          // Two profiles that share their addons are one list to change.
          const sources = new Set(
            wanted.flatMap(
              (id) => profiles.find((p) => p.id === id)?.addonsFrom ?? []
            )
          );
          for (const profile of sources) {
            try {
              const rows = await readAddons(open, save, profile);
              const next = changeAddons(rows, changeFor(rows));
              let backup: string | undefined;
              if (!sameAddons(rows, next)) {
                backup = await NuvioAccountRepository.backUp(
                  account,
                  profile,
                  rows
                );
                await writeAddons(open, save, profile, next);
              }
              const addons = next.map((row) => toAddon(row, setupOf));
              done.push({ account, profile, backup, addons });
            } catch (error) {
              if (isExpired(error)) throw error;
              done.push({ account, profile, error: messageOf(error) });
            }
          }
        });
        return done;
      } catch (error) {
        return [
          ...done,
          ...wanted
            .filter((id) => !done.some((d) => d.profile === id))
            .map((profile) => ({ account, profile, error: messageOf(error) })),
        ];
      }
    })
  );
  const flat = results.flat();
  logger.info(
    {
      changed: flat.filter((r) => r.backup && !r.error).length,
      failed: flat.filter((r) => r.error).length,
    },
    'changed the addons of nuvio profiles'
  );
  return flat;
}

export const AddonManager = {
  async signIn(
    owner: string,
    input: { email: string; password: string }
  ): Promise<void> {
    assertEnabled();
    const { credentials, identity } = await nuvioPlatform.connect(input);
    const accounts = await NuvioAccountRepository.list(owner);
    const max = appConfig.linkedAccounts.maxPerUser;
    if (
      accounts.length >= max &&
      !accounts.some((a) => a.identity === identity)
    ) {
      throw bad(`You can add at most ${max} Nuvio accounts.`);
    }
    await NuvioAccountRepository.save(owner, identity, credentials);
  },

  async signOut(owner: string, id: string): Promise<void> {
    await withAccount(owner, id, nuvioSignOut).catch((error) =>
      logger.warn({ error: messageOf(error) }, 'could not sign out of nuvio')
    );
    await NuvioAccountRepository.remove(owner, id);
  },

  /** Read from Nuvio each time, as people change things there too. */
  async list(owner: string): Promise<ManagedAccount[]> {
    assertEnabled();
    const setupOf = await setupFinder(owner);
    const accounts = await NuvioAccountRepository.list(owner);
    return Promise.all(
      accounts.map(async (account): Promise<ManagedAccount> => {
        if (account.expired) return { ...account, profiles: [] };
        try {
          const profiles = await withAccount(
            owner,
            account.id,
            async (open, save) => {
              const found = await nuvioProfiles(open, save);
              const lists = new Map<number, ManagedAddon[]>();
              for (const source of new Set(found.map((p) => p.addonsFrom))) {
                const rows = await readAddons(open, save, source);
                lists.set(
                  source,
                  rows.map((row) => toAddon(row, setupOf))
                );
              }
              return found.map((profile) => ({
                ...profile,
                addons: lists.get(profile.addonsFrom) ?? [],
              }));
            }
          );
          return { ...account, profiles };
        } catch (error) {
          return isExpired(error)
            ? { ...account, expired: true, profiles: [] }
            : { ...account, error: messageOf(error), profiles: [] };
        }
      })
    );
  },

  async info(
    urls: string[],
    fresh = false
  ): Promise<Record<string, AddonInfo>> {
    const entries = [...new Set(urls)].map(
      async (url) => [url, await infoOf(url, fresh)] as const
    );
    return Object.fromEntries(await Promise.all(entries));
  },

  /**
   * Does the same on every profile asked for. One that fails leaves the others
   * be, and each is backed up before it is written.
   */
  async change(
    owner: string,
    targets: AddonTarget[],
    change: RequestedChange
  ): Promise<ChangeResult[]> {
    assertEnabled();
    const setupOf = await setupFinder(owner);
    const changeFor = await resolve(owner, change, setupOf);
    return write(owner, targets, changeFor, setupOf);
  },

  /** Puts back earlier lists. What they replace is backed up as well. */
  async restore(owner: string, backups: string[]): Promise<ChangeResult[]> {
    assertEnabled();
    const setupOf = await setupFinder(owner);
    const results: ChangeResult[] = [];
    for (const id of backups) {
      const backup = await NuvioAccountRepository.backup(owner, id);
      if (!backup) throw bad('That earlier version is not here anymore.', 404);
      const { account, profile, addons } = backup;
      results.push(
        ...(await write(
          owner,
          [{ account, profile }],
          () => ({ op: 'list', addons }),
          setupOf
        ))
      );
    }
    return results;
  },

  backups: (owner: string, account: string, profile: number) =>
    NuvioAccountRepository.backups(owner, account, profile),
};
