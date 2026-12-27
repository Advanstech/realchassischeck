'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { BrandLogo } from '@/components/site-shell';
import { friendlyError } from '@/lib/api';
import { safeNextPath } from '@/lib/auth';
import { STAFF_QUERY_KEY, staffLogin } from '@/lib/staff';
import { useStaff } from '@/lib/use-staff';

/**
 * Staff sign-in (ACC-06). There is no self-service staff registration: accounts
 * are provisioned by a super admin or the seed. A successful sign-in lands on the
 * console; an existing session skips this screen.
 */
export function StaffLoginView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { staff } = useStaff();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const target = safeNextPath(searchParams.get('next') ?? undefined, '/admin');
  const next = target.startsWith('/admin') ? target : '/admin';

  useEffect(() => {
    if (staff) router.replace(next);
  }, [staff, next, router]);

  const login = useMutation({
    mutationFn: () => staffLogin({ email: email.trim(), password }),
    onSuccess: (session) => {
      queryClient.setQueryData(STAFF_QUERY_KEY, session.user);
      router.replace(next);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    login.mutate();
  }

  return (
    <div className="admin-login-page">
      <header className="container admin-login-head">
        <Link href="/" aria-label="Real Chassis Check home">
          <BrandLogo />
        </Link>
        <span className="admin-badge">Staff console</span>
      </header>
      <main className="container admin-login-main" id="main">
        <section className="auth-card admin-login-card" aria-labelledby="staff-login-title">
          <form onSubmit={submit} className="stack-form">
            <div>
              <span className="eyebrow">STAFF ACCESS</span>
              <h1 id="staff-login-title">Sign in to the console</h1>
              <p>
                Staff accounts are separate from buyer accounts and use role-based permissions.
              </p>
            </div>
            <label htmlFor="staff-email">Work email</label>
            <input
              id="staff-email"
              className="field-input"
              type="email"
              inputMode="email"
              autoComplete="username"
              placeholder="name@realchassischeck.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                login.reset();
              }}
              maxLength={254}
              required
              disabled={login.isPending}
            />
            <label htmlFor="staff-password">Password</label>
            <input
              id="staff-password"
              className="field-input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                login.reset();
              }}
              maxLength={256}
              required
              disabled={login.isPending}
            />
            {login.error ? (
              <p role="alert" className="form-error">
                {friendlyError(login.error, 'We could not sign you in. Check your details.')}
              </p>
            ) : null}
            <button type="submit" className="button red auth-submit" disabled={login.isPending}>
              {login.isPending ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} />
            </button>
            <p className="auth-terms">
              <ShieldCheck size={13} /> Sessions expire after a working day. Five failed attempts
              lock the account for 15 minutes.
            </p>
          </form>
          <p className="auth-switch">
            <KeyRound size={14} /> Need a staff account? Ask a super admin to provision one.
          </p>
          <Link href="/" className="auth-back">
            Back to Real Chassis Check
          </Link>
        </section>
      </main>
    </div>
  );
}
