'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AnansiCompanion } from '@/components/anansi-companion';
import { SiteShell } from '@/components/site-shell';
import { friendlyError } from '@/lib/api';
import {
  requestOtp,
  verifyOtp,
  type AuthChannel,
  type OtpChallenge,
} from '@/lib/auth';
import { AUTH_QUERY_KEY } from '@/lib/use-auth';

export function LoginView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [channel, setChannel] = useState<AuthChannel>('sms');
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);

  const request = useMutation({
    mutationFn: () => requestOtp({ channel, contact: contact.trim() }),
    onSuccess: (result) => {
      setChallenge(result);
      setCode('');
      verify.reset();
    },
  });
  const verify = useMutation({
    mutationFn: () => verifyOtp({ channel, contact: contact.trim(), code }),
    onSuccess: (session) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, session.user);
      router.push('/account');
    },
  });

  function sendCode(event: FormEvent) {
    event.preventDefault();
    request.mutate();
  }

  function submitCode(event: FormEvent) {
    event.preventDefault();
    if (/^\d{6}$/.test(code)) verify.mutate();
  }

  function changeChannel(next: AuthChannel) {
    setChannel(next);
    setChallenge(null);
    setCode('');
    request.reset();
    verify.reset();
  }

  const error = request.error ?? verify.error;

  return (
    <SiteShell>
      <main className="container auth-layout" id="main">
        <section className="auth-intro">
          <span className="eyebrow inverse">YOUR REAL CHASSIS CHECK WORKSPACE</span>
          <h1>
            One secure sign-in.
            <br />A clearer view.
          </h1>
          <p>New and returning buyers use the same one-time-code flow. No password to remember.</p>
          <ul>
            <li>
              <ShieldCheck size={19} />
              <span>
                <strong>Secure by default</strong>Session tokens stay in HttpOnly cookies.
              </span>
            </li>
            <li>
              <Check size={19} />
              <span>
                <strong>Simple access</strong>Use your phone number or email address.
              </span>
            </li>
            <li>
              <KeyRound size={19} />
              <span>
                <strong>No shared passwords</strong>Each sign-in requires a fresh six-digit code.
              </span>
            </li>
          </ul>
          <AnansiCompanion note="Enter a VIN to see the vehicle details and records returned by the checked sources." />
        </section>
        <section className="auth-card" aria-labelledby="auth-title">
          {!challenge ? (
            <form onSubmit={sendCode} className="stack-form">
              <div>
                <span className="eyebrow">WELCOME</span>
                <h2 id="auth-title">Log in or create your account</h2>
                <p>Choose how you want to receive your one-time code.</p>
              </div>
              <div className="channel-picker" role="group" aria-label="Code delivery channel">
                <button
                  type="button"
                  aria-pressed={channel === 'sms'}
                  className={channel === 'sms' ? 'selected' : ''}
                  onClick={() => changeChannel('sms')}
                >
                  <Smartphone size={17} /> SMS
                </button>
                <button
                  type="button"
                  aria-pressed={channel === 'email'}
                  className={channel === 'email' ? 'selected' : ''}
                  onClick={() => changeChannel('email')}
                >
                  <Mail size={17} /> Email
                </button>
              </div>
              <label htmlFor="auth-contact">
                {channel === 'sms' ? 'Phone number' : 'Email address'}
              </label>
              <input
                id="auth-contact"
                className="field-input"
                type={channel === 'sms' ? 'tel' : 'email'}
                inputMode={channel === 'sms' ? 'tel' : 'email'}
                autoComplete={channel === 'sms' ? 'tel' : 'email'}
                placeholder={channel === 'sms' ? '+233 20 000 0000' : 'you@example.com'}
                value={contact}
                onChange={(event) => {
                  setContact(event.target.value);
                  request.reset();
                }}
                minLength={3}
                maxLength={254}
                required
                disabled={request.isPending}
              />
              {error ? (
                <p role="alert" className="form-error">
                  {friendlyError(
                    error,
                    'We could not send the code. Check your connection and try again.',
                  )}
                </p>
              ) : null}
              <button type="submit" className="button red auth-submit" disabled={request.isPending}>
                {request.isPending ? 'Sending code…' : 'Send my secure code'}{' '}
                <ArrowRight size={17} />
              </button>
              <p className="auth-terms">
                By continuing, you agree to use the service lawfully and only for vehicles you are
                authorised to check.
              </p>
            </form>
          ) : (
            <form onSubmit={submitCode} className="stack-form">
              <div>
                <span className="eyebrow">CODE SENT</span>
                <h2 id="auth-title">Enter your six-digit code</h2>
                <p>
                  We sent a code to <strong>{challenge.contactHint}</strong>. It expires in{' '}
                  {Math.ceil(challenge.expiresInSeconds / 60)} minutes.
                </p>
              </div>
              <label htmlFor="auth-code">One-time code</label>
              <input
                id="auth-code"
                className="field-input otp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, ''));
                  verify.reset();
                }}
                required
                autoFocus
                disabled={verify.isPending}
              />
              {challenge.devCode ? (
                <div className="dev-code" data-testid="mock-code">
                  <strong>Development code: {challenge.devCode}</strong>
                  <button type="button" onClick={() => setCode(challenge.devCode ?? '')}>
                    Use this code
                  </button>
                </div>
              ) : null}
              {error ? (
                <p role="alert" className="form-error">
                  {friendlyError(error, 'We could not verify the code. Check it and try again.')}
                </p>
              ) : null}
              <button
                type="submit"
                className="button red auth-submit"
                disabled={verify.isPending || code.length !== 6}
              >
                {verify.isPending ? 'Verifying…' : 'Verify and continue'} <ArrowRight size={17} />
              </button>
              <div className="auth-secondary-actions">
                <button type="button" onClick={() => request.mutate()} disabled={request.isPending}>
                  <RefreshCw size={14} /> Resend code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChallenge(null);
                    setCode('');
                    request.reset();
                    verify.reset();
                  }}
                >
                  Change contact
                </button>
              </div>
            </form>
          )}
          <Link href="/" className="auth-back">
            Continue as a guest
          </Link>
        </section>
      </main>
    </SiteShell>
  );
}
