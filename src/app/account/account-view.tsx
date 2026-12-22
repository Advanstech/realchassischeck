'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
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
import { SiteShell } from '@/components/site-shell';
import { ApiRequestError, friendlyError } from '@/lib/api';
import { signOut, updateProfile, type AccountIntent, type AuthAccount } from '@/lib/auth';
import { AUTH_QUERY_KEY, loadSession } from '@/lib/use-auth';

function ProfileForm({ account }: { readonly account: AuthAccount }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(account.name ?? '');
  const [intent, setIntent] = useState<AccountIntent>(account.intent ?? 'PERSONAL');
  const profile = useMutation({
    mutationFn: () => updateProfile({ name: name.trim(), language: 'en', intent }),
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
      <label htmlFor="profile-intent">How will you use Real Chassis Check?</label>
      <select
        id="profile-intent"
        className="field-input"
        value={intent}
        onChange={(event) => {
          setIntent(event.target.value as AccountIntent);
          profile.reset();
        }}
      >
        <option value="PERSONAL">Personal vehicle checks</option>
        <option value="IMPORTER">Vehicle importing</option>
        <option value="BUSINESS">Dealer or business use</option>
      </select>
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
  const logout = useMutation({
    mutationFn: signOut,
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
              ? 'Use a one-time code sent to your phone or email.'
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

  const user = account.data;
  return (
    <SiteShell>
      <main className="inner-page account-page" id="main">
        <section className="page-hero account-hero">
          <div className="container">
            <span className="eyebrow inverse">YOUR BUYER WORKSPACE</span>
            <h1>{user.name ? `Hello, ${user.name}.` : 'Welcome to your workspace.'}</h1>
            <p>Manage your buyer details and start your next vehicle check.</p>
            <Link href="/#check" className="button red">
              Check another VIN <ArrowRight size={16} />
            </Link>
          </div>
        </section>
        <div className="container account-grid">
          <ProfileForm key={user.id} account={user} />
          <div className="account-side">
            <section className="content-card" aria-labelledby="contact-title">
              <span className="eyebrow">SIGN-IN CONTACT</span>
              <h2 id="contact-title">Verified contact</h2>
              <div className="account-contact">
                {user.email ? <Mail size={19} /> : <Smartphone size={19} />}
                <span>{user.email ?? user.phone ?? 'Verified account'}</span>
              </div>
              <p>
                Your one-time codes are delivered to this contact. Session tokens are never stored
                in browser local storage.
              </p>
            </section>
            <section className="content-card" aria-labelledby="security-title">
              <span className="eyebrow">ACCOUNT SECURITY</span>
              <h2 id="security-title">
                <ShieldCheck size={22} /> Passwordless session
              </h2>
              <p>
                Sign out when you finish on a shared device. Signing out revokes this device’s
                session.
              </p>
              {logout.error ? (
                <p className="form-error" role="alert">
                  {friendlyError(logout.error, 'Sign out failed. Please try again.')}
                </p>
              ) : null}
              <button
                type="button"
                className="button secondary-button"
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
              >
                <LogOut size={16} /> {logout.isPending ? 'Signing out…' : 'Sign out'}
              </button>
            </section>
            <section className="level-card">
              <span>BUYER LEVEL</span>
              <strong>{user.level.replaceAll('_', ' ')}</strong>
              <p>Your account level is managed by the service based on your verified profile.</p>
            </section>
          </div>
        </div>
      </main>
    </SiteShell>
  );
}
