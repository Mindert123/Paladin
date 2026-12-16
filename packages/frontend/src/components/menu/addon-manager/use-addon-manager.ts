import React from 'react';
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import type {
  AddonInfo,
  AddonTarget,
  ChangeResult,
  ManagedAccount,
  ManagedAddon,
  RequestedChange,
} from '@aiostreams/core';
import { useSession } from '@/context/session';
import { useSetups } from '@/context/setups';
import {
  changeNuvioAddons,
  fetchAddonInfo,
  restoreNuvioAddons,
} from '@/lib/api';
import { nuvioAccountsQuery } from '@/lib/queries';
import { messageOf } from '../setups/dialogs';

export type ManagedProfile = ManagedAccount['profiles'][number];

/** One list of addons, with the profiles that use it. */
export interface AddonList extends AddonTarget {
  id: string;
  identity: string;
  owner: ManagedProfile;
  sharedWith: ManagedProfile[];
  addons: ManagedAddon[];
}

export const idOf = ({ account, profile }: AddonTarget) =>
  `${account}.${profile}`;

/** Links to addons can hold keys, so only this much of one is shown. */
export const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url.slice(0, 40);
  }
};

export const listsOf = (accounts: ManagedAccount[]): AddonList[] =>
  accounts.flatMap(({ id: account, identity, profiles }) =>
    profiles
      .filter((owner) => owner.addonsFrom === owner.id)
      .map((owner) => ({
        ...{ id: idOf({ account, profile: owner.id }), account, identity },
        ...{ profile: owner.id, owner, addons: owner.addons },
        sharedWith: profiles.filter(
          (p) => p.addonsFrom === owner.id && p.id !== owner.id
        ),
      }))
  );

/** Everything on the page, and the one way to change it: with a way back. */
export function useAddonManager() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const { setups } = useSetups();
  const { data: accounts, error } = useQuery({
    ...nuvioAccountsQuery,
    enabled: !!user,
  });
  const [busy, setBusy] = React.useState(false);

  const lists = React.useMemo(() => listsOf(accounts ?? []), [accounts]);
  const urls = React.useMemo(
    () =>
      [...new Set(lists.flatMap((l) => l.addons.map((a) => a.url)))]
        .sort()
        .slice(0, 200),
    [lists]
  );
  const infoKey = ['nuvio-addon-info', urls] as const;
  const { data: infos } = useQuery({
    queryKey: infoKey,
    queryFn: () => fetchAddonInfo(urls),
    enabled: urls.length > 0,
    staleTime: 5 * 60_000,
    retry: false,
    placeholderData: keepPreviousData,
  });

  const reload = () =>
    queryClient.invalidateQueries({ queryKey: nuvioAccountsQuery.queryKey });

  const show = (results: Pick<ChangeResult, keyof AddonTarget | 'addons'>[]) =>
    queryClient.setQueryData(nuvioAccountsQuery.queryKey, (old) =>
      old?.map((account) => ({
        ...account,
        profiles: account.profiles.map((profile) => {
          const result = results.find(
            (r) => r.account === account.id && r.profile === profile.addonsFrom
          );
          return result?.addons
            ? { ...profile, addons: result.addons }
            : profile;
        }),
      }))
    );

  /** Shows what came of it. True when it worked on every profile. */
  const run = async (
    action: () => Promise<ChangeResult[]>,
    done: string
  ): Promise<boolean> => {
    setBusy(true);
    try {
      const results = await action();
      show(results);
      const failed = results.filter((r) => r.error);
      const backups = results.flatMap((r) =>
        r.backup && !r.error ? [r.backup] : []
      );
      if (failed.length) {
        const names = failed.map(
          (r) =>
            lists.find((l) => l.id === idOf(r))?.owner.name ??
            `profile ${r.profile}`
        );
        toast.error(`Not changed on ${names.join(', ')}`, {
          description: failed[0].error,
        });
        void reload();
      }
      if (backups.length) {
        toast.success(done, {
          duration: 10_000,
          description: 'Nuvio shows it after you close and open it.',
          action: {
            label: 'Undo',
            onClick: () =>
              void run(() => restoreNuvioAddons(backups), 'Put back'),
          },
        });
      } else if (!failed.length) {
        toast.info('It already was like that');
      }
      return !failed.length;
    } catch (e) {
      toast.error(messageOf(e));
      void reload();
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    accounts,
    error,
    lists,
    busy,
    reload,
    setups: setups?.filter((setup) => !setup.needsRelink) ?? [],
    infoOf: (addon: ManagedAddon): AddonInfo | undefined => infos?.[addon.url],
    nameOf: (addon: ManagedAddon): string =>
      addon.name ?? infos?.[addon.url]?.name ?? hostOf(addon.url),
    change: (targets: AddonTarget[], change: RequestedChange, done: string) =>
      run(
        () =>
          changeNuvioAddons(
            targets.map(({ account, profile }) => ({ account, profile })),
            change
          ),
        done
      ),
    /** Shows the list at once, for what can't look different afterwards. */
    changeList: (
      { account, profile }: AddonTarget,
      addons: ManagedAddon[],
      change: RequestedChange,
      done: string
    ) => {
      show([{ account, profile, addons }]);
      return run(() => changeNuvioAddons([{ account, profile }], change), done);
    },
    restore: (backups: string[], done: string) =>
      run(() => restoreNuvioAddons(backups), done),
    /** Asks the addons themselves again. */
    check: async (addons: ManagedAddon[]) => {
      try {
        const fresh = await fetchAddonInfo(
          addons.map((a) => a.url),
          true
        );
        queryClient.setQueryData<typeof fresh>(infoKey, (old) => ({
          ...old,
          ...fresh,
        }));
        const down = addons.filter((a) => fresh[a.url]?.state === 'down');
        if (down.length) {
          toast.error(
            `${down.map((a) => a.name ?? fresh[a.url].name ?? hostOf(a.url)).join(', ')} ${down.length > 1 ? 'do' : 'does'} not answer`
          );
        } else {
          toast.success(addons.length > 1 ? 'All addons answer' : 'It answers');
        }
      } catch (e) {
        toast.error(messageOf(e));
      }
    },
  };
}

export type Manager = ReturnType<typeof useAddonManager>;
