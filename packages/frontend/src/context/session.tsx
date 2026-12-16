import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { logout as apiLogout, SessionUser } from '@/lib/api';
import { configProfilesQuery, sessionQuery } from '@/lib/queries';

export type { SessionUser };

export function useSession() {
  const qc = useQueryClient();
  const { data: user, isLoading: loading } = useQuery(sessionQuery);

  const refresh = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: sessionQuery.queryKey });
  }, [qc]);

  const { mutateAsync: signOutMutate } = useMutation({
    mutationFn: apiLogout,
    onSettled: () => {
      qc.setQueryData(sessionQuery.queryKey, null as never);
      qc.removeQueries({ queryKey: configProfilesQuery.queryKey });
    },
  });

  const signOut = useCallback(async () => {
    await signOutMutate();
  }, [signOutMutate]);

  /** After a sign in, so the page knows who is there. */
  const enter = useCallback(
    (entered: SessionUser) => {
      qc.removeQueries({ queryKey: configProfilesQuery.queryKey });
      qc.setQueryData(sessionQuery.queryKey, entered);
    },
    [qc]
  );

  return {
    user: user ?? null,
    loading,
    refresh,
    enter,
    signOut,
  };
}
