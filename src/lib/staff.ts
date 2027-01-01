import { ApiRequestError, requestError } from './api';
import createClient from 'openapi-fetch';
import type { components, paths } from './generated/api';

/**
 * Staff auth client (ACC-06). Staff are a separate principal with their own cookie
 * pair (`rcc_staff_at`, `rcc_staff_rt`); this module never sees the tokens. The
 * console probes `/staff/auth/me` and rotates with `/staff/auth/refresh` using the
 * same single-flight rule as the buyer session, because a replayed token kills
 * the whole family.
 */
const client = createClient<paths>();

export type StaffUser = components['schemas']['StaffUserDto'];
export type StaffSession = components['schemas']['StaffSessionDto'];
export type StaffRole = StaffUser['role'];
export type StaffPermission = StaffUser['permissions'][number];
export type StaffLoginInput = components['schemas']['StaffLoginDto'];

export const STAFF_QUERY_KEY = ['staff', 'session'] as const;

export const STAFF_ROLES: readonly StaffRole[] = ['SUPER_ADMIN', 'OPERATIONS', 'FINANCE', 'SUPPORT'];

export const STAFF_ROLE_LABELS: Readonly<Record<StaffRole, string>> = {
  SUPER_ADMIN: 'Super admin',
  OPERATIONS: 'Operations',
  FINANCE: 'Finance',
  SUPPORT: 'Support',
};

/** Console-only hint. The API enforces every permission on every request. */
export function staffCan(staff: StaffUser | null | undefined, permission: StaffPermission): boolean {
  return Boolean(staff?.permissions.includes(permission));
}

function correlation(): Record<string, string> {
  return { 'x-correlation-id': crypto.randomUUID() };
}

export async function staffLogin(input: StaffLoginInput): Promise<StaffSession> {
  const { data, error, response } = await client.POST('/api/v1/staff/auth/login', {
    body: input,
    headers: correlation(),
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

export async function fetchStaffMe(signal?: AbortSignal): Promise<StaffUser> {
  const { data, error, response } = await client.GET('/api/v1/staff/auth/me', {
    headers: correlation(),
    signal,
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

let refreshInFlight: Promise<StaffSession> | null = null;

/**
 * Tabs share one cookie jar, so two tabs that both saw a 401 would present the
 * same refresh token and trip reuse detection, signing every device out. Web
 * Locks serialises rotation across tabs of this origin; the second tab then
 * spends the token the first tab was just handed. Insecure or unsupported
 * contexts fall back to the in-tab single-flight.
 */
function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks) return task();
  return locks.request('rcc-staff-refresh', task);
}

export function refreshStaffSession(): Promise<StaffSession> {
  if (!refreshInFlight) {
    refreshInFlight = withRefreshLock(rotateStaffRefreshToken).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function rotateStaffRefreshToken(): Promise<StaffSession> {
  const { data, error, response } = await client.POST('/api/v1/staff/auth/refresh', {
    headers: correlation(),
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

/** Retries an authenticated console call once after a single refresh rotation. */
export async function withStaffRefresh<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (!(error instanceof ApiRequestError) || error.status !== 401) throw error;
    await refreshStaffSession();
    return call();
  }
}

/**
 * Resolves the console session. Unlike buyers there is no readable hint cookie,
 * so the console always probes `/me` and rotates once on 401; a dead session
 * resolves to null and the console shows the staff sign-in.
 */
export async function loadStaffSession(signal?: AbortSignal): Promise<StaffUser | null> {
  try {
    return await fetchStaffMe(signal);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      try {
        const session = await refreshStaffSession();
        return session.user;
      } catch {
        return null;
      }
    }
    throw error;
  }
}

export async function staffSignOut(): Promise<void> {
  const { error, response } = await client.POST('/api/v1/staff/auth/logout', {
    headers: correlation(),
  });
  if (error !== undefined) throw requestError(response, error);
}

export function staffSignOutAll(): Promise<void> {
  return withStaffRefresh(async () => {
    const { error, response } = await client.POST('/api/v1/staff/auth/logout-all', {
      headers: correlation(),
    });
    if (error !== undefined) throw requestError(response, error);
  });
}
