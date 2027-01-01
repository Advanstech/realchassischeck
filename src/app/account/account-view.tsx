'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CarFront,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { PasswordChecklist } from '@/components/password-checklist';
import { SiteShell } from '@/components/site-shell';
import { friendlyError } from '@/lib/api';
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
import { AUTH_QUERY_KEY, useRequiredBuyer } from '@/lib/use-auth';
import { useStaff } from '@/lib/use-staff';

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
    <form
      className="content-card stack-form account-profile-card"
      id="profile-security"
      onSubmit={submit}
      aria-labelledby="profile-title"
    >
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

function enumLabel(value: string): string {
  const label = value.toLowerCase().replaceAll('_', ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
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
  const count = orders?.length ?? 0;

  return (
    <section className="content-card account-orders-card" id="vehicle-checks" aria-labelledby="orders-title">
      <div className="account-card-heading">
        <div>
          <span className="eyebrow">REPORTS & ORDERS</span>
          <h2 id="orders-title">Your vehicle checks</h2>
          <p>Follow every check from payment to the completed vehicle history report.</p>
        </div>
        {count > 0 ? (
          <span className="account-count">
            {count} {count === 1 ? 'check' : 'checks'}
          </span>
        ) : null}
      </div>
      {loading ? (
        <p className="account-loading-copy" aria-live="polite">Loading your orders…</p>
      ) : error ? (
        <div className="account-inline-state">
          <p role="alert">{friendlyError(error, 'Your orders could not be loaded right now.')}</p>
          <button type="button" className="button secondary-button" onClick={onRetry}>
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      ) : !orders || orders.length === 0 ? (
        <div className="account-empty-state">
          <span className="account-empty-icon" aria-hidden="true"><CarFront size={25} /></span>
          <div>
            <h3>No vehicle checks yet</h3>
            <p>Start with a free VIN check. Your orders and reports will appear here.</p>
          </div>
          <Link href="/vin-check" className="button navy">
            Check a VIN <ArrowRight size={15} />
          </Link>
        </div>
      ) : (
        <ul className="order-list">
          {orders.map((order) => (
            <li key={order.id}>
              <span className="order-vehicle-icon" aria-hidden="true"><CarFront size={21} /></span>
              <div className="order-row-content">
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
                </div>
              </div>
              {hasReport(order.status) ? (
                <Link
                  href={`/report/${order.id}`}
                  className="order-row-link"
                  aria-label={`View report for ${order.vin ?? order.publicRef}`}
                >
                  View report <ArrowRight size={13} aria-hidden="true" />
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AccountSessionLoading() {
  return (
    <SiteShell>
      <main
        className="inner-page account-page account-dashboard account-session-loading"
        id="main"
        aria-live="polite"
        aria-busy="true"
      >
        <section className="page-hero account-hero">
          <div className="container account-hero-grid">
            <div className="account-hero-copy">
              <span className="eyebrow inverse">YOUR BUYER WORKSPACE</span>
              <h1>Opening your workspace…</h1>
              <p>Your vehicle checks, reports and account details — brought together in one calm, clear workspace.</p>
              <div className="account-hero-actions" aria-hidden="true">
                <span className="account-skeleton account-skeleton-button" />
                <span className="account-skeleton account-skeleton-hero-link" />
              </div>
            </div>
            <aside className="account-identity" aria-hidden="true">
              <div className="account-identity-main">
                <span className="account-avatar account-skeleton" />
                <div>
                  <span className="account-identity-label">Signed in as</span>
                  <span className="account-skeleton account-skeleton-identity-name" />
                  <span className="account-skeleton account-skeleton-identity-contact" />
                </div>
              </div>
              <div className="account-identity-meta">
                <span className="account-skeleton account-skeleton-meta-wide" />
                <span className="account-skeleton account-skeleton-meta" />
                <span className="account-skeleton account-skeleton-meta" />
              </div>
            </aside>
          </div>
        </section>

        <div className="container account-dashboard-content" aria-hidden="true">
          <div className="account-menu account-session-menu">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="account-skeleton" key={index} />
            ))}
          </div>
          <section className="account-stats">
            {Array.from({ length: 3 }, (_, index) => (
              <article key={index}>
                <span className="account-stat-icon account-skeleton" />
                <div>
                  <span className="account-skeleton account-skeleton-stat-value" />
                  <span className="account-skeleton account-skeleton-stat-label" />
                </div>
              </article>
            ))}
          </section>
          <div className="account-grid">
            <div className="account-main">
              {['onboarding', 'orders', 'profile'].map((card) => (
                <section className={`content-card account-session-card account-session-${card}`} key={card}>
                  <span className="account-skeleton account-skeleton-eyebrow" />
                  <span className="account-skeleton account-skeleton-title" />
                  <span className="account-skeleton account-skeleton-copy" />
                  <span className="account-skeleton account-skeleton-panel" />
                </section>
              ))}
            </div>
            <div className="account-side">
              {['password', 'security'].map((card) => (
                <section className={`content-card account-session-card account-session-${card}`} key={card}>
                  <span className="account-skeleton account-skeleton-eyebrow" />
                  <span className="account-skeleton account-skeleton-title" />
                  <span className="account-skeleton account-skeleton-copy" />
                  <span className="account-skeleton account-skeleton-panel" />
                </section>
              ))}
            </div>
          </div>
        </div>
        <span className="sr-only">Checking your secure session.</span>
      </main>
    </SiteShell>
  );
}

export function AccountView() {
  const queryClient = useQueryClient();
  const gate = useRequiredBuyer();
  const user = gate.account;
  // Staff console entry is only offered to a signed-in staff identity (separate
  // rcc_staff_* cookies); ordinary buyers never see it.
  const staff = useStaff(undefined, { enabled: Boolean(user) });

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

  function leaveAfterSignOut() {
    queryClient.clear();
    // A full reload clears every cached buyer screen; a client-side push would
    // race the session gate into a login redirect on this gated page.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/');
  }
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: leaveAfterSignOut,
  });
  const logoutAll = useMutation({
    mutationFn: signOutAll,
    onSuccess: leaveAfterSignOut,
  });

  if (gate.isPending || gate.isLocating) {
    return <AccountSessionLoading />;
  }

  if (gate.isRedirecting) {
    return (
      <SiteShell>
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" aria-hidden="true" />
          <h1>Taking you to sign in…</h1>
          <p>Sign in to open your buyer workspace, then we will bring you straight back here.</p>
        </main>
      </SiteShell>
    );
  }

  if (gate.isError || !user) {
    return (
      <SiteShell>
        <main className="container page-state" id="main">
          <RefreshCw size={36} />
          <span className="eyebrow">BUYER WORKSPACE</span>
          <h1>We couldn’t load your account.</h1>
          <p role="alert">{friendlyError(gate.error, 'Check your connection and try again.')}</p>
          <div className="state-actions">
            <button type="button" className="button navy" onClick={() => void gate.refetch()}>
              <RefreshCw size={16} /> Try again
            </button>
          </div>
        </main>
      </SiteShell>
    );
  }

  const currentUser = user;
  const kycStatus = KYC_STATUS_LABELS[currentUser.kycStatus ?? 'NOT_STARTED'] ?? 'Not started';
  const category = categoryLabel(currentUser.category);
  const signOutError = logout.error ?? logoutAll.error;
  const displayName = currentUser.name?.trim() || currentUser.email || currentUser.phone || 'Your account';
  const contact = currentUser.email ?? currentUser.phone ?? 'Verified account';
  const initials = displayName
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const checkCount = orders.data ? String(orders.data.length) : '—';
  const readyCount = orders.data
    ? String(orders.data.filter((order) => order.status === 'DELIVERED').length)
    : '—';

  return (
    <SiteShell>
      <main className="inner-page account-page account-dashboard" id="main">
        <section className="page-hero account-hero">
          <div className="container account-hero-grid">
            <div className="account-hero-copy">
              <span className="eyebrow inverse">YOUR BUYER WORKSPACE</span>
              <h1>{currentUser.name ? `Hello, ${currentUser.name}.` : 'Welcome to your workspace.'}</h1>
              <p>Your vehicle checks, reports and account details — brought together in one calm, clear workspace.</p>
              <div className="account-hero-actions">
                <Link href="/vin-check" className="button red">
                  Start a VIN check <ArrowRight size={16} />
                </Link>
                <a href="#vehicle-checks" className="account-hero-link">
                  View vehicle checks <ArrowRight size={14} />
                </a>
              </div>
            </div>
            <aside className="account-identity" aria-label="Signed-in buyer account">
              <div className="account-identity-main">
                <span className="account-avatar" aria-hidden="true">{initials}</span>
                <div>
                  <span className="account-identity-label">Signed in as</span>
                  <strong>{displayName}</strong>
                  <p>{currentUser.email ? <Mail size={15} /> : <Smartphone size={15} />}{contact}</p>
                </div>
              </div>
              <div className="account-identity-meta">
                <span><ShieldCheck size={14} /> Verified contact</span>
                <span>{enumLabel(currentUser.level)}</span>
                {category ? <span>{category}</span> : null}
              </div>
            </aside>
          </div>
        </section>

        <div className="container account-dashboard-content">
          <nav className="account-menu" aria-label="Account sections">
            <a href="#account-overview">
              <LayoutDashboard size={19} />
              <span>Overview</span>
            </a>
            <a href="#vehicle-checks">
              <CarFront size={19} />
              <span>Vehicle checks</span>
            </a>
            <a href="#profile-security">
              <UserRound size={19} />
              <span>Profile & security</span>
            </a>
            {staff.staff ? (
              <Link href="/admin" className="account-menu-admin">
                <ShieldCheck size={19} />
                <span>Admin dashboard<small>Staff console</small></span>
                <ArrowUpRight size={16} />
              </Link>
            ) : null}
          </nav>

          <section className="account-stats" id="account-overview" aria-label="Account summary">
            <article>
              <span className="account-stat-icon" aria-hidden="true"><CarFront size={21} /></span>
              <div><strong>{checkCount}</strong><span>Vehicle checks</span></div>
            </article>
            <article>
              <span className="account-stat-icon" aria-hidden="true"><BadgeCheck size={21} /></span>
              <div><strong>{readyCount}</strong><span>Reports ready</span></div>
            </article>
            <article>
              <span className="account-stat-icon" aria-hidden="true"><ShieldCheck size={21} /></span>
              <div><strong>{kycStatus}</strong><span>Identity status</span></div>
            </article>
          </section>

          <div className="account-grid">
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
              <PasswordForm key={`password-${currentUser.id}`} account={currentUser} />
              <section className="content-card account-security-card" aria-labelledby="security-title">
                <span className="eyebrow">ACCOUNT SECURITY</span>
                <h2 id="security-title"><ShieldCheck size={22} /> Sessions</h2>
                <p>Sign out on shared devices. Signing out everywhere revokes this account’s sessions on phones and other browsers.</p>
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
            </div>
          </div>
        </div>
      </main>
    </SiteShell>
  );
}
