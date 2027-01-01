'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, BadgeCheck, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { PasswordChecklist } from '@/components/password-checklist';
import { friendlyError } from '@/lib/api';
import { registerWithPassword, safeNextPath } from '@/lib/auth';
import { AUTH_QUERY_KEY } from '@/lib/use-auth';

/**
 * Password registration (ACC-02/ACC-05). Registration signs the buyer in and
 * hands them to the onboarding wizard, which collects the account type, bio and
 * KYC details. One-time-code sign-in stays available on `/login`.
 */
export function RegisterView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get('next') ?? undefined, '');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  // Stays true from a successful registration until the destination route unmounts
  // this view, so the buyer sees feedback for the whole navigation.
  const [redirecting, setRedirecting] = useState(false);

  const register = useMutation({
    mutationFn: () =>
      registerWithPassword({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      }),
    onSuccess: (session) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, session.user);
      setRedirecting(true);
      // Finish the task that asked for an account (e.g. checkout); otherwise onboard.
      router.push(next || '/onboarding');
    },
  });

  const busy = register.isPending || redirecting;

  function submit(event: FormEvent) {
    event.preventDefault();
    register.mutate();
  }

  return (
    <AuthShell>
      <main className="auth-main" id="main">
        <section className="auth-intro">
          <span className="eyebrow inverse">YOUR REAL CHASSIS CHECK WORKSPACE</span>
          <p className="auth-display">
            Start with your details.
            <br />
            Finish with a report.
          </p>
          <p>
            One account keeps your checks, reports and review status in one place. It takes a
            minute to create.
          </p>
          <ul>
            <li>
              <BadgeCheck size={19} />
              <span>
                <strong>Guided onboarding</strong>Choose an account type, complete your bio and
                submit KYC in one flow.
              </span>
            </li>
            <li>
              <LockKeyhole size={19} />
              <span>
                <strong>Passwords stay private</strong>Hashed on the server and never stored in the
                browser. You can still sign in with one-time codes.
              </span>
            </li>
            <li>
              <ShieldCheck size={19} />
              <span>
                <strong>Secure by default</strong>Session tokens stay in HttpOnly cookies that
                scripts cannot read.
              </span>
            </li>
          </ul>
        </section>
        <div className="auth-flow">
          <section className="auth-card" aria-labelledby="register-title">
          <form onSubmit={submit} className="stack-form" aria-busy={busy}>
            <div>
              <span className="eyebrow">CREATE ACCOUNT</span>
              <h1 id="register-title">Create your buyer account</h1>
              <p>Use the email and phone number you check vehicles with.</p>
            </div>
            <div className="form-row">
              <div className="field-group">
                <label htmlFor="register-first-name">First name</label>
                <input
                  id="register-first-name"
                  className="field-input"
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(event) => {
                    setFirstName(event.target.value);
                    register.reset();
                  }}
                  minLength={2}
                  maxLength={80}
                  required
                  disabled={busy}
                />
              </div>
              <div className="field-group">
                <label htmlFor="register-last-name">Last name</label>
                <input
                  id="register-last-name"
                  className="field-input"
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(event) => {
                    setLastName(event.target.value);
                    register.reset();
                  }}
                  minLength={2}
                  maxLength={80}
                  required
                  disabled={busy}
                />
              </div>
            </div>
            <label htmlFor="register-email">Email address</label>
            <input
              id="register-email"
              className="field-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                register.reset();
              }}
              maxLength={254}
              required
              disabled={busy}
            />
            <label htmlFor="register-phone">Phone number</label>
            <input
              id="register-phone"
              className="field-input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="024 123 4567"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                register.reset();
              }}
              minLength={7}
              maxLength={24}
              required
              disabled={busy}
            />
            <label htmlFor="register-password">Password</label>
            <div className="password-input">
              <input
                id="register-password"
                className="field-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                aria-describedby="register-password-hint"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  register.reset();
                }}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
                minLength={8}
                maxLength={128}
                required
                disabled={busy}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
                disabled={busy}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <p className="field-hint" id="register-password-hint">
              At least 8 characters, including a letter and a number.
            </p>
            {passwordFocused || password ? <PasswordChecklist value={password} /> : null}
            {register.error ? (
              <p role="alert" className="form-error">
                {friendlyError(
                  register.error,
                  'We could not create your account. Check your details and try again.',
                )}
              </p>
            ) : null}
            {redirecting ? (
              <p className="auth-progress" role="status">
                <span className="loading-mark" aria-hidden="true" />
                Account created. Opening your workspace…
              </p>
            ) : null}
            <button type="submit" className="button red auth-submit" disabled={busy}>
              {busy ? 'Creating account…' : 'Create my account'}{' '}
              <ArrowRight size={17} />
            </button>
            <p className="auth-terms">
              By continuing, you agree to use the service lawfully and only for vehicles you are
              authorised to check.
            </p>
          </form>
          <p className="auth-switch">
            Already have an account?{' '}
            <Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}>Log in</Link>
          </p>
          <Link href="/" className="auth-back">
            Continue as a guest
          </Link>
          </section>
        </div>
      </main>
    </AuthShell>
  );
}
