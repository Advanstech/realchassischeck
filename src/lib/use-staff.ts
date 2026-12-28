'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { STAFF_QUERY_KEY, loadStaffSession, staffSignOut, staffSignOutAll, type StaffUser } from './staff';

/**
 * One staff session query shared by every console screen. Signed-out visitors
 * resolve to null; the console redirects them to `/admin/login`.
 */
export function useStaff(initialStaff?: StaffUser | null) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: STAFF_QUERY_KEY,
    queryFn: ({ signal }) => loadStaffSession(signal),
    initialData: initialStaff,
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const out = useMutation({
    mutationFn: staffSignOut,
    onSuccess: () => queryClient.setQueryData(STAFF_QUERY_KEY, null),
  });
  const all = useMutation({
    mutationFn: staffSignOutAll,
    onSuccess: () => queryClient.setQueryData(STAFF_QUERY_KEY, null),
  });

  return {
    staff: query.data ?? null,
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    signOut: out.mutateAsync,
    signOutAll: all.mutateAsync,
    isSigningOut: out.isPending || all.isPending,
  };
}
