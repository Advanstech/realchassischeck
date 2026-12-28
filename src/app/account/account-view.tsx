'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { PasswordChecklist } from '@/components/password-checklist';
import { SiteShell } from '@/components/site-shell';
import { ApiRequestError, friendlyError } from '@/lib/api';
import { setPassword, signOut, signOutAll, updateProfile, type AuthAccount } from '@/lib/auth';
import { evaluatePassword } from '@/lib/password';
import { formatDateTime, formatMoney } from '@/lib/format';
import {
  KYC_STATUS_LABELS,
  ONBOARDING_QUERY_KEY,
  categoryLabel,
  getOnboardingState,
  type OnboardingState,
} from '@/lib/onboarding';
import {
  ORDER_STATUS_LABELS,
  ORDERS_QUERY_KEY,
  listMyOrders,
  orderStatusTone,
  type BuyerOrder,
} from '@/lib/orders';
import { AUTH_QUERY_KEY, loadSession } from '@/lib/use-auth';

function ProfileForm({ account }: { readonly account: AuthAccount }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(account.name ?? '');
  const profile = useMutation({
    mutationFn: () => updateProfile({ name: name.trim(), language: 'en' }),
    onSuccess: (updated) => queryClient.setQueryData(AUTH_QUERY_KEY, updated),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    profile.mutate();
  }

  return (
    <form className="content-card stack-form" onSubmit={submit} aria-labelledby="profile-title">
      <div>
        <span className="eyebrow">BUYER PROFILE</span>
        <h2 id="profile-title">Your details</h2>
        <p>Keep your profile current so your workspace reflects how you use the service.</p>
      </div>
      <label htmlFor="profile-name">Full name</label>
      <input
        id="profile-name"
        className="field-input"
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          profile.reset();
        }}
        minLength={2}
        maxLength={80}
        autoComplete="name"
        required
      />
      <p className="field-hint">
        Your category{account.category ? ` (${categoryLabel(account.category)})` : ''} and identity
        check are managed in onboarding.
      </p>
      {profile.error ? (
        <p className="form-error" role="alert">
          {friendlyError(profile.error, 'Your profile could not be saved. Please try again.')}
        </p>
      ) : null}
      {profile.isSuccess ? (
        <p className="inline-success" role="status">
          <CheckCircle2 size={15} /> Profile saved.
        </p>
      ) : null}
      <button
        type="submit"
        className="button navy"
        disabled={profile.isPending || name.trim().length < 2}
      >
        {profile.isPending ? 'Saving…' : 'Save profile'}
      </button>
    </form>
  );
}

function PasswordForm({ account }: { readonly account: AuthAccount }) {
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const hasPassword = Boolean(account.hasPassword);
  const passwordReady = evaluatePassword(password).valid;
  const save = useMutation({
    mutationFn: () =>
      setPassword({
        password,
        ...(hasPassword ? { currentPassword } : {}),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, updated);
      setCurrentPassword('');
      setNewPassword('');
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section className="content-card" aria-labelledby="password-title">
      <span className="eyebrow">SIGN-IN BACKUP</span>
      <h2 id="password-title">
        <KeyRound size={22} /> {hasPassword ? 'Password' : 'Add a password'}
      </h2>
      <p>
        {hasPassword
          ? 'Change the password you use to sign in when a one-time code cannot reach you.'
          : 'You sign in with one-time codes today. Add a password as a backup for when a code cannot reach you.'}
      </p>
      <form className="stack-form" onSubmit={submit}>
        {hasPassword ? (
          <>
            <label htmlFor="account-current-password">Current password</label>
            <input
              id="account-current-password"
              className="field-input"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                save.reset();
              }}
              required
              disabled={save.isPending}
            />
          </>
        ) : null}
        <label htmlFor="account-new-password">New password</label>
        <div className="password-input">
          <input
            id="account-new-password"
            className="field-input"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            aria-describedby="account-new-password-hint"
            value={password}
            onChange={(event) => {
              setNewPassword(event.target.value);
              save.reset();
            }}
            onFocus={() => setPasswordFocused(true)}
            onBlur={() => setPasswordFocused(false)}
            minLength={8}
            maxLength={128}
            required
            disabled={save.isPending}
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((visible) => !visible)}
            disabled={save.isPending}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <p className="field-hint" id="account-new-password-hint">
          At least 8 characters, including a letter and a number.
        </p>
        {passwordFocused || password ? <PasswordChecklist value={password} /> : null}
        {save.error ? (
          <p className="form-error" role="alert">
            {friendlyError(save.error, 'Your password could not be saved. Please try again.')}
          </p>
        ) : null}
        {save.isSuccess ? (
          <p className="inline-success" role="status">
            <CheckCircle2 size={15} /> Password saved.
          </p>
        ) : null}
        <button
          type="submit"
          className="button navy"
          disabled={save.isPending || !passwordReady || (hasPassword && !currentPassword)}
        >
          {save.isPending ? 'Saving…' : hasPassword ? 'Change password' : 'Set password'}
        </button>
      </form>
    </section>
  );
}

function OnboardingCard({
  state,
  isLoading,
  isError,
  onRetry,
}: {
  readonly state: OnboardingState | undefined;
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly onRetry: () => void;
}) {
  if (isLoading) {
    return (
      <section className="content-card" aria-labelledby="onboarding-status-title" aria-live="polite">
        <span className="eyebrow">ACCOUNT REVIEW</span>
        <h2 id="onboarding-status-title">Checking your onboarding status…</h2>
      </section>
    );
  }

  if (isError || !state) {
    return (
      <section className="content-card" aria-labelledby="onboarding-status-title">
        <span className="eyebrow">ACCOUNT REVIEW</span>
        <h2 id="onboarding-status-title">Onboarding status unavailable</h2>
        <p>We could not load your onboarding progress right now.</p>
        <button type="button" className="button secondary-button" onClick={onRetry}>
          <RefreshCw size={15} /> Try again
        </button>
      </section>
    );
  }

  if (state.nextStep === 'DONE') {
    return (
      <section className="content-card" aria-labelledby="onboarding-status-title">
        <span className="eyebrow">ACCOUNT REVIEW</span>
        <h2 id="onboarding-status-title">
          <BadgeCheck size={22} /> Account verified
        </h2>
        <p>
          Your identity check was approved. Account level{' '}
          <strong>{state.level.replaceAll('_', ' ')}</strong>
          {state.reviewedAt ? ` · reviewed ${formatDateTime(state.reviewedAt)}` : ''}. Category{' '}
          <strong>{categoryLabel(state.category) ?? 'not set'}</strong> · KYC level{' '}
          <strong>{state.kycLevel}</strong>.
        </p>
      </section>
    );
  }

  if (state.nextStep === 'REVIEW') {
    return (
      <section className="content-card" aria-labelledby="onboarding-status-title">
        <span className="eyebrow">ACCOUNT REVIEW</span>
        <h2 id="onboarding-status-title">
          <Clock size={22} /> Identity check pending review
        </h2>
        <p>
          Submitted{state.submittedAt ? ` ${formatDateTime(state.submittedAt)}` : ''}. Our team
          usually finishes reviews within one working day.
        </p>
        <Link href="/onboarding" className="button secondary-button">
          View review status <ArrowRight size={15} />
        </Link>
      </section>
    );
  }

  return (
    <section className="content-card onboarding-callout" aria-labelledby="onboarding-status-title">
      <span className="eyebrow">FINISH SETTING UP</span>
      <h2 id="onboarding-status-title">Your onboarding is not finished yet</h2>
      <p>
        Choose your category (individual, dealer, importer, port agent or other), add your details
        and submit your identity check. It takes about two minutes and you can pause at any step.
      </p>
      <Link href="/onboarding" className="button red">
        Continue onboarding <ArrowRight size={16} />
      </Link>
    </section>
  );
}

function hasReport(status: BuyerOrder['status']): boolean {
  return status === 'PAID' || status === 'FULFILLING' || status === 'DELIVERED';
}

function OrdersCard({
  loading,
  error,
  orders,
  onRetry,
}: {
  readonly loading: boolean;
  readonly error: unknown;
  readonly orders: ReadonlyArray<BuyerOrder> | undefined;
  readonly onRetry: () => void;
}) {
  return (
    <section className="content-card" aria-labelledby="orders-title">
      <span className="eyebrow">REPORTS & ORDERS</span>
      <h2 id="orders-title">Your vehicle checks</h2>
      {loading ? (
        <p aria-live="polite">Loading your orders…</p>
      ) : error ? (
        <>
          <p role="alert">
            {friendlyError(error, 'Your orders could not be loaded right now.')}
          </p>
          <button type="button" className="button secondary-button" onClick={onRetry}>
            <RefreshCw size={15} /> Try again
          </button>
        </>
      ) : !orders || orders.length === 0 ? (
        <>
          <p>No orders yet. Run a free VIN check to see the vehicle before you buy a report.</p>
          <Link href="/vin-check" className="button navy">
            Check a VIN <ArrowRight size={15} />
          </Link>
        </>
      ) : (
        <ul className="order-list">
          {orders.map((order) => (
            <li key={order.id}>
              <div className="order-row-head">
                <strong>{order.vin ?? order.publicRef}</strong>
                <span className={`pill ${orderStatusTone(order.status)}`}>
                  {ORDER_STATUS_LABELS[order.status]}
                </span>
              </div>
              <div className="order-row-meta">
                <span>{order.publicRef}</span>
                <span>{formatDateTime(order.createdAt)}</span>
                <span>{formatMoney(order.amountPesewas, order.currency)}</span>
                {hasReport(order.status) ? (
                  <Link
                    href={`/report/${order.id}`}
                    className="order-row-link"
                    aria-label={`View report for ${order.vin ?? order.publicRef}`}
                  >
                    View report <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AccountView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const account = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: ({ signal }) => loadSession(signal),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const user = account.data ?? null;

  const onboarding = useQuery({
    queryKey: ONBOARDING_QUERY_KEY,
    queryFn: ({ signal }) => getOnboardingState(signal),
    enabled: Boolean(user),
    retry: false,
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const orders = useQuery({
    queryKey: ORDERS_QUERY_KEY,
    queryFn: ({ signal }) => listMyOrders(50, signal),
    enabled: Boolean(user),
    retry: false,
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['auth'] });
      router.push('/');
    },
  });
  const logoutAll = useMutation({
    mutationFn: signOutAll,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['auth'] });
      router.push('/');
    },
  });

  if (account.isPending) {
    return (
      <SiteShell>
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" />
          <h1>Opening your workspace…</h1>
          <p>Checking your secure session.</p>
        </main>
      </SiteShell>
    );
  }

  if (account.isError || !account.data) {
    const unauthenticated =
      account.data === null ||
      (account.error instanceof ApiRequestError && account.error.status === 401);
    return (
      <SiteShell>
        <main className="container page-state" id="main">
          <UserRound size={36} />
          <span className="eyebrow">BUYER WORKSPACE</span>
          <h1>
            {unauthenticated ? 'Sign in to open your account.' : 'We couldn’t load your account.'}
          </h1>
          <p role="alert">
            {unauthenticated
              ? 'Sign in with your email address and password, or with a one-time code sent to your email or phone.'
              : friendlyError(account.error, 'Check your connection and try again.')}
          </p>
          <div className="state-actions">
            <Link href="/login" className="button red">
              Log in or create an account <ArrowRight size={16} />
            </Link>
            {!unauthenticated ? (
              <button type="button" className="button navy" onClick={() => void account.refetch()}>
                <RefreshCw size={16} /> Try again
              </button>
            ) : null}
          </div>
        </main>
      </SiteShell>
    );
  }

  const currentUser = account.data;
  const kycStatus = KYC_STATUS_LABELS[currentUser.kycStatus ?? 'NOT_STARTED'] ?? 'Not started';
  const accountType = (currentUser.accountType ?? 'REGISTERED').replaceAll('_', ' ');
  const category = categoryLabel(currentUser.category);
  const kycLevel = currentUser.kycLevel ?? 0;
  const signOutError = logout.error ?? logoutAll.error;

  return (
    <SiteShell>
      <main className="inner-page account-page" id="main">
        <section className="page-hero account-hero">
          <div className="container">
            <span className="eyebrow inverse">YOUR BUYER WORKSPACE</span>
            <h1>{currentUser.name ? `Hello, ${currentUser.name}.` : 'Welcome to your workspace.'}</h1>
            <p>Manage your buyer details, follow your onboarding and start your next check.</p>
            <Link href="/vin-check" className="button red">
              Check another VIN <ArrowRight size={16} />
            </Link>
          </div>
        </section>
        <div className="container account-grid">
          <div className="account-main">
            <OnboardingCard
              state={onboarding.data}
              isLoading={onboarding.isPending}
              isError={onboarding.isError}
              onRetry={() => void onboarding.refetch()}
            />
            <OrdersCard
              loading={orders.isPending}
              error={orders.error}
              orders={orders.data}
              onRetry={() => void orders.refetch()}
            />
            <ProfileForm key={currentUser.id} account={currentUser} />
          </div>
          <div className="account-side">
            <section className="content-card" aria-labelledby="contact-title">
              <span className="eyebrow">SIGN-IN CONTACT</span>
              <h2 id="contact-title">Verified contact</h2>
              <div className="account-contact">
                {currentUser.email ? <Mail size={19} /> : <Smartphone size={19} />}
                <span>{currentUser.email ?? currentUser.phone ?? 'Verified account'}</span>
              </div>
              <p>
                Your one-time codes are delivered to this contact. Session tokens are never stored
                in browser local storage.
              </p>
            </section>
            <PasswordForm key={`password-${currentUser.id}`} account={currentUser} />
            <section className="content-card" aria-labelledby="security-title">
              <span className="eyebrow">ACCOUNT SECURITY</span>
              <h2 id="security-title">
                <ShieldCheck size={22} /> Sessions
              </h2>
              <p>
                Sign out when you finish on a shared device. Signing out everywhere revokes every
                session for this account, including phones and other browsers.
              </p>
              {signOutError ? (
                <p className="form-error" role="alert">
                  {friendlyError(signOutError, 'Sign out failed. Please try again.')}
                </p>
              ) : null}
              <div className="session-actions">
                <button
                  type="button"
                  className="button secondary-button"
                  onClick={() => logout.mutate()}
                  disabled={logout.isPending}
                >
                  <LogOut size={16} /> {logout.isPending ? 'Signing out…' : 'Sign out'}
                </button>
                <button
                  type="button"
                  className="button secondary-button"
                  onClick={() => logoutAll.mutate()}
                  disabled={logoutAll.isPending}
                >
                  {logoutAll.isPending ? 'Signing out…' : 'Sign out of all devices'}
                </button>
              </div>
            </section>
            <section className="level-card">
              <span>BUYER LEVEL</span>
              <strong>{currentUser.level.replaceAll('_', ' ')}</strong>
              <p>
                {category ? `Category ${category} · ` : ''}Account type {accountType} · KYC{' '}
                {kycStatus}
                {kycLevel > 0 ? ` (level ${kycLevel})` : ''}. Your level is managed by the service
                after profile and KYC review.
              </p>
              <Link href="/onboarding" className="level-card-link">
                Review onboarding <ArrowRight size={14} />
              </Link>
            </section>
          </div>
        </div>
      </main>
    </SiteShell>
  );
}
