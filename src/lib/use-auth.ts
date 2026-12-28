'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { ApiRequestError } from './api';
import {
  fetchMe,
  hasSessionHint,
  refreshSession,
  safeNextPath,
  signOut,
  signOutAll,
  type AuthAccount,
} from './auth';

export const AUTH_QUERY_KEY = ['auth', 'session'] as const;

/** Sign-in URL that returns the buyer to `next` once they are authenticated. */
export function loginHref(next?: string): string {
  const target = safeNextPath(next, '');
  return target ? `/login?next=${encodeURIComponent(target)}` : '/login';
}

/** The current browser path with its query string, never the origin. */
export function currentPath(): string {
  return `${window.location.pathname}${window.location.search}`;
}

function noopSubscribe() {
  return () => {};
}

function browserReturnTo(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function serverReturnTo(): null {
  return null;
}

/**
 * The header and account page share one session query. Signed-out visitors (no
 * readable hint cookie) resolve to null without a request, so public pages log
 * no 401s. A 401 from `/me` tries a single refresh rotation; if that fails the
 * visitor is signed out, not stuck in a retry loop. The API clears dead cookies
 * on a failed rotation.
 */
export async function loadSession(signal: AbortSignal): Promise<AuthAccount | null> {
  if (!hasSessionHint()) return null;
  try {
    return await fetchMe(signal);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      try {
        const session = await refreshSession();
        return session.user;
      } catch {
        return null;
      }
    }
    throw error;
  }
}

export function useAuth() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: ({ signal }) => loadSession(signal),
    retry: false,
    staleTime: 30_000,
  });

  const out = useMutation({
    mutationFn: signOut,
    onSuccess: () => queryClient.setQueryData(AUTH_QUERY_KEY, null),
  });
  const all = useMutation({
    mutationFn: signOutAll,
    onSuccess: () => queryClient.setQueryData(AUTH_QUERY_KEY, null),
  });

  return {
    account: query.data ?? null,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    signOut: out.mutateAsync,
    signOutAll: all.mutateAsync,
    isSigningOut: out.isPending || all.isPending,
  };
}

/**
 * Session gate for buyer-only screens. Once the session resolves without an
 * account, the buyer is sent to `/login` with the current path (query and hash
 * included) so they come straight back after signing in. Render a loading state
 * while `isPending || isLocating || isRedirecting`.
 */
export function useRequiredBuyer() {
  const auth = useAuth();
  const router = useRouter();
  // Read the destination on the client only: it is browser-only and can carry a hash.
  const returnTo = useSyncExternalStore(noopSubscribe, browserReturnTo, serverReturnTo);

  const signedOut = !auth.isPending && !auth.isError && auth.account === null;
  const isRedirecting = signedOut && returnTo !== null;

  useEffect(() => {
    if (!isRedirecting || returnTo === null) return;
    router.replace(loginHref(returnTo));
  }, [isRedirecting, returnTo, router]);

  return {
    ...auth,
    isLocating: returnTo === null,
    isRedirecting,
  };
}
