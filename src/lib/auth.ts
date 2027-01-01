import createClient from 'openapi-fetch';
import { ApiRequestError, requestError } from './api';
import type { components, paths } from './generated/api';

/**
 * Buyer auth client (ACC-01…ACC-06). Tokens are HttpOnly cookies set by the API;
 * this module never sees or stores them. Every call is same-origin through the
 * `/api/v1` rewrite, so SameSite=Lax is the CSRF defence.
 */
const client = createClient<paths>();

/**
 * Readable presence flag set by the API alongside the HttpOnly session cookies
 * (SESSION_HINT_COOKIE in packages/contracts). It carries no secret; it only
 * tells the web whether probing `/auth/me` is worth a request.
 */
export const SESSION_HINT_COOKIE = 'rcc_session';

export function hasSessionHint(): boolean {
  return document.cookie.split('; ').some((entry) => entry === `${SESSION_HINT_COOKIE}=1`);
}

export type AuthAccount = components['schemas']['AccountProfileDto'];
export type AuthSession = components['schemas']['AuthSessionDto'];
export type AuthChannel = components['schemas']['OtpRequestResponseDto']['channel'];
export type AccountIntent = NonNullable<components['schemas']['AccountUpdateDto']['intent']>;
export type AccountUpdateInput = components['schemas']['AccountUpdateDto'];
export type OtpChallenge = components['schemas']['OtpRequestResponseDto'];
export type OtpRequestInput = components['schemas']['OtpRequestDto'];
export type OtpVerifyInput = components['schemas']['OtpVerifyDto'];
export type PasswordRegisterInput = components['schemas']['PasswordRegisterDto'];
export type PasswordLoginInput = components['schemas']['PasswordLoginDto'];
export type PasswordSetInput = components['schemas']['PasswordSetDto'];

function correlation(): Record<string, string> {
  return { 'x-correlation-id': crypto.randomUUID() };
}

export async function requestOtp(input: OtpRequestInput, signal?: AbortSignal): Promise<OtpChallenge> {
  const { data, error, response } = await client.POST('/api/v1/auth/otp/request', {
    body: input,
    headers: correlation(),
    signal,
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

export async function verifyOtp(input: OtpVerifyInput, signal?: AbortSignal): Promise<AuthSession> {
  const { data, error, response } = await client.POST('/api/v1/auth/otp/verify', {
    body: input,
    headers: correlation(),
    signal,
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

/** Completes or edits the buyer profile (ACC-05 onboarding). */
export async function updateProfile(
  input: AccountUpdateInput,
  signal?: AbortSignal,
): Promise<AuthAccount> {
  const { data, error, response } = await client.PATCH('/api/v1/auth/me', {
    body: input,
    headers: correlation(),
    signal,
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

export async function fetchMe(signal?: AbortSignal): Promise<AuthAccount> {
  const { data, error, response } = await client.GET('/api/v1/auth/me', {
    headers: correlation(),
    signal,
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

/** Fetches the profile, rotating an expired access session once before giving up. */
export function fetchMeWithRefresh(signal?: AbortSignal): Promise<AuthAccount> {
  return withSessionRefresh(() => fetchMe(signal));
}

let refreshInFlight: Promise<AuthSession> | null = null;

/**
 * Rotates the refresh token; the API clears the cookies when the family is dead.
 * Concurrent 401s share one rotation because a replayed refresh token revokes the
 * whole family (ACC-04 reuse detection).
 */
export function refreshSession(): Promise<AuthSession> {
  if (!refreshInFlight) {
    refreshInFlight = withRefreshLock(rotateRefreshToken).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

/**
 * Tabs share one cookie jar, so two tabs that both saw a 401 would present the
 * same refresh token and trip reuse detection, signing every device out. Web
 * Locks serialises rotation across tabs of this origin; the second tab then
 * spends the token the first tab was just handed.
 */
function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks) return task();
  return locks.request('rcc-buyer-refresh', task);
}

async function rotateRefreshToken(): Promise<AuthSession> {
  const { data, error, response } = await client.POST('/api/v1/auth/refresh', {
    headers: correlation(),
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

/** Retries an authenticated buyer call once after a single refresh rotation. */
export async function withSessionRefresh<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (!(error instanceof ApiRequestError) || error.status !== 401) throw error;
    await refreshSession();
    return call();
  }
}

/** Creates a buyer account with a password and signs in (201). */
export async function registerWithPassword(input: PasswordRegisterInput): Promise<AuthSession> {
  const { data, error, response } = await client.POST('/api/v1/auth/password/register', {
    body: input,
    headers: correlation(),
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

/** Signs in with email address or phone number and a password. */
export async function loginWithPassword(input: PasswordLoginInput): Promise<AuthSession> {
  const { data, error, response } = await client.POST('/api/v1/auth/password/login', {
    body: input,
    headers: correlation(),
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

/** Sets the first password or changes the current one; returns the updated profile. */
export function setPassword(input: PasswordSetInput): Promise<AuthAccount> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/auth/password/set', {
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export async function signOut(): Promise<void> {
  const { error, response } = await client.POST('/api/v1/auth/logout', { headers: correlation() });
  if (error !== undefined) throw requestError(response, error);
}

/** Signs out every device; refreshes first so an expired access token cannot block it. */
export function signOutAll(): Promise<void> {
  return withSessionRefresh(async () => {
    const { error, response } = await client.POST('/api/v1/auth/logout-all', {
      headers: correlation(),
    });
    if (error !== undefined) throw requestError(response, error);
  });
}

/** Only internal paths are honoured after sign-in, never an off-site redirect. */
export function safeNextPath(value: string | undefined, fallback = '/'): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : fallback;
}
