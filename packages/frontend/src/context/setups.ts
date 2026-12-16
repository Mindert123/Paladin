import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserData } from '@aiostreams/core';
import { useSession } from '@/context/session';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import {
  createConfigSession,
  createSetup,
  deleteSetup,
  loadRawUserConfig,
  openConfigProfile,
  type ConfigProfile,
} from '@/lib/api';
import { configProfilesQuery } from '@/lib/queries';

const REMEMBER_KEY = 'paladin-remember';

/** Whether this browser keeps someone signed in after it closes. */
export const remembers = () => {
  try {
    return localStorage.getItem(REMEMBER_KEY) !== 'no';
  } catch {
    return true;
  }
};

export const setRemembers = (value: boolean) => {
  try {
    localStorage.setItem(REMEMBER_KEY, value ? 'yes' : 'no');
  } catch {
    /* storage is off */
  }
};

/** The name itself, or with the first number that makes it free. */
export function freeName(name: string, taken: string[]): string {
  const base = name.trim().slice(0, 58).trim() || 'My setup';
  let free = base;
  for (let n = 2; taken.includes(free); n++) free = `${base} (${n})`;
  return free;
}

/** The setups in someone's account, and the one open on the page. */
export function useSetups() {
  const {
    uuid,
    setUserData,
    setBaseline,
    setUuid,
    setPassword,
    setEncryptedPassword,
  } = useUserData();
  const { status } = useStatus();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    ...configProfilesQuery,
    enabled: !!user,
  });
  const setups = user ? data?.profiles : undefined;
  const sessionsEnabled = status?.settings.configSessionsEnabled !== false;

  const reload = useCallback(
    () =>
      queryClient.invalidateQueries({ queryKey: configProfilesQuery.queryKey }),
    [queryClient]
  );

  /** Puts a configuration on the page. */
  const load = useCallback(
    async (
      login: { uuid: string; password: string },
      remember = remembers()
    ) => {
      const result = await loadRawUserConfig(login.uuid, login.password);
      setUserData(() => result.userData);
      setBaseline(result.userData);
      setUuid(login.uuid);
      setPassword(login.password);
      setEncryptedPassword(result.encryptedPassword);
      if (sessionsEnabled) {
        // It is already open, so this failing is not a failed sign in.
        await createConfigSession(login.uuid, login.password, remember).catch(
          () => {}
        );
      }
    },
    [
      sessionsEnabled,
      setUserData,
      setBaseline,
      setUuid,
      setPassword,
      setEncryptedPassword,
    ]
  );

  const open = useCallback(
    async (setup: ConfigProfile) => {
      try {
        await load(await openConfigProfile(setup.id));
      } finally {
        void reload();
      }
    },
    [load, reload]
  );

  const create = async (label: string, config: UserData) => {
    const made = await createSetup(label, config);
    void reload();
    await load(made);
    return made;
  };

  const copy = async (setup: ConfigProfile) => {
    const login = await openConfigProfile(setup.id);
    const { userData } = await loadRawUserConfig(login.uuid, login.password);
    const label = freeName(
      setup.label,
      (setups ?? []).map((s) => s.label)
    );
    await createSetup(label, {
      ...userData,
      uuid: undefined,
      trusted: undefined,
    });
    await reload();
    return label;
  };

  const remove = async (setup: ConfigProfile) => {
    await deleteSetup(setup.id);
    if (setup.uuid === uuid) {
      setUuid(null);
      setPassword(null);
      setEncryptedPassword(null);
      setUserData(null);
    }
    await reload();
  };

  return {
    setups,
    isLoading,
    /** The one on the page, when it is in the account. */
    current: setups?.find((setup) => setup.uuid === uuid),
    load,
    open,
    create,
    copy,
    remove,
    reload,
  };
}
