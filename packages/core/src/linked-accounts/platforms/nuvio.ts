import { config as appConfig } from '../../config/index.js';
import { APIError, ErrorCode } from '../../utils/constants.js';
import { createLogger } from '../../logging/logger.js';
import { requestJson, unexpectedResponse } from '../http.js';
import {
  homeItems,
  mergeAddons,
  mergeCollections,
  mergeHomeOrder,
  type NuvioAddonRow,
  type NuvioCollectionJson,
  type NuvioHomeItem,
} from '../nuvio-merge.js';
import type {
  ConnectResult,
  CoverPage,
  CoverSearch,
  LinkedAccountPlatform,
  NuvioProfile,
  PushOutcome,
  PushResult,
  ResolvedLinkedAccount,
  ResolvedManifest,
} from '../types.js';

/** Nuvio's documented API: https://nuvio.tv/docs/server-api */

const logger = createLogger('linked-accounts');

// Nuvio's apps share the order of the home rows under this name. It is the one
// thing here their documentation leaves out; the rest of the call is in it.
const HOME_PLATFORM = 'home_catalog_shared';

interface RemoteProfile {
  profile_index: number;
  name: string;
  avatar_color_hex?: string | null;
  uses_primary_addons?: boolean;
  avatar_id?: string | null;
  avatar_url?: string | null;
  pin_enabled?: boolean;
}

interface Session {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { email?: string };
}

/** How many covers Nuvio's own site asks for at a time. */
const COVERS = 24;

const baseUrl = () => appConfig.linkedAccounts.nuvioUrl.replace(/\/+$/, '');

const failed = (message: string, status = 502) =>
  new APIError(
    status === 401 ? ErrorCode.UNAUTHORIZED : ErrorCode.BAD_REQUEST,
    status,
    message
  );

const expired = () =>
  failed('Your Nuvio sign-in has expired. Sign in again.', 401);

async function request<T>(
  path: string,
  body?: Record<string, unknown>,
  token?: string
) {
  const response = await requestJson<T & { msg?: string; message?: string }>(
    path.startsWith('/') ? `${baseUrl()}${path}` : path,
    {
      method: body ? 'POST' : 'GET',
      body,
      headers: {
        apikey: appConfig.linkedAccounts.nuvioKey,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }
  );
  if (response.redirected) {
    throw failed(unexpectedResponse('Nuvio', response));
  }
  return response;
}

const rejected = (response: Awaited<ReturnType<typeof request>>) =>
  failed(
    `Nuvio did not accept that: ${response.json?.msg ?? response.json?.message ?? `HTTP ${response.status}`}`,
    response.status < 500 ? 400 : 502
  );

function credentialsOf(session: Session | null): Record<string, string> {
  if (!session?.access_token || !session.refresh_token) {
    throw failed('Nuvio did not return a sign-in.');
  }
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: String(Date.now() + (session.expires_in ?? 3600) * 1000),
  };
}

/** Whose sign-in a call is for: a link of a setup, or of the addon manager. */
type SignedIn = Pick<ResolvedLinkedAccount, 'credentials'>;
type Save = (patch: {
  credentials: Record<string, string>;
}) => Promise<unknown>;

async function refresh(account: SignedIn, save: Save) {
  const response = await request<Session>(
    '/auth/v1/token?grant_type=refresh_token',
    { refresh_token: account.credentials.refreshToken }
  );
  if (response.status >= 500) throw rejected(response);
  if (response.status >= 400) throw expired();
  account.credentials = credentialsOf(response.json);
  // At once: the old token is spent, so losing this one ends the session.
  await save({ credentials: account.credentials });
}

/** A call on behalf of the account, with a sign-in that is still valid. */
async function call<T>(
  account: SignedIn,
  save: Save,
  path: string,
  body?: Record<string, unknown>
): Promise<T | null> {
  if (Number(account.credentials.expiresAt) < Date.now() + 60_000) {
    await refresh(account, save);
  }
  const send = () => request<T>(path, body, account.credentials.accessToken);
  let response = await send();
  if (response.status === 401) {
    await refresh(account, save);
    response = await send();
    if (response.status === 401) throw expired();
  }
  if (response.status >= 400) throw rejected(response);
  return response.json;
}

/** Everything read here is written back whole, so never guess at an answer. */
function rowsOf<T>(value: unknown): T[] {
  if (!Array.isArray(value)) {
    throw failed('Nuvio sent something unexpected, so nothing was changed.');
  }
  return value;
}

async function remoteProfiles(account: SignedIn, save: Save) {
  const rows = rowsOf<RemoteProfile>(
    await call(account, save, '/rest/v1/rpc/sync_pull_profiles', {})
  );
  // Nobody has made one yet, but the first one always exists.
  return rows.length
    ? rows.sort((a, b) => a.profile_index - b.profile_index)
    : [{ profile_index: 1, name: 'Profile 1' }];
}

/** Profiles can share the addons of the first one, and then have none. */
const addonsFrom = (profile: RemoteProfile) =>
  profile.uses_primary_addons ? 1 : profile.profile_index;

/** The addons of a profile that has its own, in order. */
export const readAddons = async (
  account: SignedIn,
  save: Save,
  profile: number
) =>
  rowsOf<NuvioAddonRow>(
    await call(
      account,
      save,
      `/rest/v1/addons?select=*&profile_id=eq.${profile}&order=sort_order`
    )
  );

/** Replaces all of a profile's addons. */
export const writeAddons = (
  account: SignedIn,
  save: Save,
  profile: number,
  addons: NuvioAddonRow[]
) =>
  call(account, save, '/rest/v1/rpc/sync_push_addons', {
    p_profile_id: profile,
    p_addons: addons,
  });

/**
 * The collections a manifest's own configuration makes, as Nuvio takes them,
 * and the catalogs they sit above.
 */
async function layoutOf(manifest: ResolvedManifest): Promise<{
  collections: NuvioCollectionJson[];
  anchors: Record<string, string>;
}> {
  const response = await requestJson<any>(
    manifest.fetchUrl.replace('/manifest.json', '/nuvio/layout.json')
  );
  if (response.status >= 400 || !Array.isArray(response.json?.collections)) {
    throw failed('Could not read your home layout.');
  }
  return response.json;
}

export async function nuvioSignOut(
  account: SignedIn,
  save: Save = async () => {}
): Promise<void> {
  // Without a scope this signs the user out on their own devices too.
  await call(account, save, '/auth/v1/logout?scope=local', {});
}

export async function nuvioProfiles(
  account: SignedIn,
  save: Save
): Promise<NuvioProfile[]> {
  const profiles = await remoteProfiles(account, save);
  const catalog = profiles.some((p) => p.avatar_id && !p.avatar_url)
    ? await call<{ id: string; storage_path: string }[]>(
        account,
        save,
        '/rest/v1/rpc/get_avatar_catalog',
        {}
      ).catch(() => null)
    : null;
  return profiles.map((profile) => {
    const path = catalog?.find((a) => a.id === profile.avatar_id)?.storage_path;
    return {
      id: profile.profile_index,
      name: profile.name,
      color: profile.avatar_color_hex ?? undefined,
      avatar:
        profile.avatar_url ||
        (path &&
          new URL(path, `${baseUrl()}/storage/v1/object/public/avatars/`)
            .href) ||
        undefined,
      locked: !!profile.pin_enabled,
      addonsFrom: addonsFrom(profile),
    };
  });
}

/** Only what has a picture that others can load. */
export function coversIn(json: unknown, site: string): CoverPage {
  const items = (json as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) {
    throw failed('Nuvio sent something unexpected instead of covers.');
  }
  const address = (path: unknown) => {
    if (typeof path !== 'string' || !path) return undefined;
    const url = URL.canParse(path, site) ? new URL(path, site) : undefined;
    return url && /^https?:$/.test(url.protocol) ? url.href : undefined;
  };
  return {
    covers: items.flatMap((item) => {
      const image = address(item?.image_url);
      return image
        ? [
            {
              id: String(item.id),
              title: String(item.title || 'Cover'),
              image,
              thumbnail: address(item.thumbnail_url) ?? image,
            },
          ]
        : [];
    }),
    more: items.length >= COVERS,
  };
}

/** Nuvio keeps these on its site, and only shows them to who is signed in. */
async function nuvioCovers(
  account: SignedIn,
  save: Save,
  { search, orientation, format, sort, page }: CoverSearch
): Promise<CoverPage> {
  const site = baseUrl().replace('://api.', '://');
  const query = new URLSearchParams({
    ...{ sort, orientation, page: String(page), limit: String(COVERS) },
    ...(format === 'all' ? {} : { format }),
    ...(search ? { search } : {}),
  });
  return coversIn(
    await call(account, save, `${site}/api/covers?${query}`),
    site
  );
}

export const nuvioPlatform: LinkedAccountPlatform = {
  id: 'nuvio',
  name: 'Nuvio',
  kind: 'client',
  description:
    'Puts Paladin and your home layout on the Nuvio profiles you pick.',
  authMethods: [
    {
      id: 'login',
      label: 'Email and password',
      fields: [
        { key: 'email', label: 'Email', type: 'email' },
        {
          key: 'password',
          label: 'Password',
          type: 'password',
          help: 'Used once to sign in and not stored. Paladin keeps the sign-in Nuvio returns, which gives access to your account until you disconnect.',
        },
      ],
    },
  ],

  async probe() {
    return { ok: true };
  },

  async connect(input): Promise<ConnectResult> {
    const email = String(input.email ?? '').trim();
    const password = String(input.password ?? '');
    if (!email || !password) {
      throw new APIError(
        ErrorCode.MISSING_REQUIRED_FIELDS,
        400,
        'An email and password are both required.'
      );
    }
    const response = await request<Session>(
      '/auth/v1/token?grant_type=password',
      { email, password }
    );
    if (response.status >= 400) throw rejected(response);
    const identity = response.json?.user?.email ?? email;
    return {
      credentials: credentialsOf(response.json),
      config: {
        mintedSession: true,
        nuvio: { profiles: [], layout: true, order: 'paladin' },
      },
      identity,
      label: `Nuvio (${identity})`,
    };
  },

  revoke: (account) => nuvioSignOut(account),

  profiles: nuvioProfiles,
  covers: nuvioCovers,

  async push(
    account,
    manifests,
    { save, replaceCollections }
  ): Promise<PushResult> {
    const settings = account.config.nuvio;
    const profiles = (await remoteProfiles(account, save)).filter((profile) =>
      settings?.profiles.includes(profile.profile_index)
    );
    if (!settings || !profiles.length) {
      throw failed('Pick a Nuvio profile first.', 400);
    }
    const rpc = <T>(name: string, body: Record<string, unknown>) =>
      call<T>(account, save, `/rest/v1/rpc/${name}`, body);

    // Read first, so nothing is half done when this fails.
    // ponytail: with several variants linked, the first one's layout counts.
    const layout = settings.layout ? await layoutOf(manifests[0]) : null;
    const mine = layout?.collections;

    let outcomes: PushOutcome[] = [];
    for (const id of new Set(profiles.map(addonsFrom))) {
      const rows = await readAddons(account, save, id);
      const merged = mergeAddons(
        rows,
        manifests.map(({ url, manifest }) => ({
          url,
          name: String(manifest.name),
        }))
      );
      await writeAddons(account, save, id, merged.addons);
      outcomes = merged.outcomes;
    }

    if (layout && mine) {
      const pushed = settings.collectionIds ?? [];
      const own = new Set([...pushed, ...mine.map(({ id }) => id)]);
      const addonIds = new Set(manifests.map((m) => String(m.manifest.id)));
      const items = homeItems(mine, manifests, layout.anchors);

      for (const { profile_index: p_profile_id } of profiles) {
        const [current] = rowsOf<{ collections_json?: unknown }>(
          await rpc('sync_pull_collections', { p_profile_id })
        );
        const existing = rowsOf<NuvioCollectionJson>(
          current?.collections_json ?? []
        );
        // An empty layout has nothing to replace theirs with.
        const replace = !!replaceCollections && mine.length > 0;
        // Keeping Nuvio's order is keeping that of its collections too.
        const place = (c: NuvioCollectionJson) =>
          existing.findIndex(({ id }) => id === c.id) >>> 0;
        const ordered =
          settings.order === 'paladin'
            ? mine
            : mine.toSorted((a, b) => place(a) - place(b));
        const next = replace
          ? mine
          : mergeCollections(existing, ordered, pushed);
        if (next.length || existing.length) {
          await rpc('sync_push_collections', {
            p_profile_id,
            p_collections_json: next,
          });
        }
        if (settings.order !== 'paladin') continue;

        const target = { p_profile_id, p_platform: HOME_PLATFORM };
        const [home] = rowsOf<{ settings_json?: Record<string, unknown> }>(
          await rpc('sync_pull_home_catalog_settings', target)
        );
        await rpc('sync_push_home_catalog_settings', {
          ...target,
          p_settings_json: {
            ...home?.settings_json,
            items: mergeHomeOrder(
              rowsOf<NuvioHomeItem>(home?.settings_json?.items ?? []),
              items,
              (item) =>
                item.is_collection
                  ? replace || own.has(item.collection_id ?? '')
                  : addonIds.has(item.addon_id)
            ),
          },
        });
      }
      await save({
        config: {
          ...account.config,
          // All of them: a profile skipped for a while may still have one.
          nuvio: { ...settings, collectionIds: [...own] },
        },
      });
    }
    logger.info(
      { profiles: profiles.length, layout: settings.layout },
      'pushed to nuvio'
    );
    return { outcomes };
  },
};
