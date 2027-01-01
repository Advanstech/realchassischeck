'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { AuthShell } from '@/components/auth-shell';
import { friendlyError } from '@/lib/api';
import {
  loginWithPassword,
  requestOtp,
  safeNextPath,
  verifyOtp,
  type AuthSession,
  type OtpChallenge,
} from '@/lib/auth';
import { AUTH_QUERY_KEY } from '@/lib/use-auth';

type SignInMode = 'password' | 'code';
const PIN_LENGTH = 6;
const EMPTY_PIN: readonly string[] = Array<string>(PIN_LENGTH).fill('');

/**
 * Buyer sign-in (ACC-03). Two ways in with one contract: the email address and
 * password the buyer registered with, or a single field that accepts either an
 * email address or a Ghana mobile number and sends a six-digit code. The API
 * infers SMS vs email from the contact itself, so there is no channel picker.
 */
export function LoginView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get('next') ?? undefined, '');
  const [mode, setMode] = useState<SignInMode>('password');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [digits, setDigits] = useState<readonly string[]>(EMPTY_PIN);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  // Stays true from a successful sign-in until the destination route unmounts this view,
  // so the buyer sees feedback for the whole navigation, not only the API call.
  const [redirecting, setRedirecting] = useState(false);
  const authView = challenge ? 'challenge' : mode;
  const authCardRef = useRef<HTMLElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const previousAuthView = useRef(authView);
  const pinRefs = useRef<Array<HTMLInputElement | null>>([]);

  const code = digits.join('');

  // One-second resend countdown while the challenge is on screen (ACC-03).
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  // Restore context after changing views instead of leaving the buyer halfway down a form.
  useEffect(() => {
    if (previousAuthView.current === authView) return;
    previousAuthView.current = authView;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    authCardRef.current?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
    if (authView === 'challenge') {
      pinRefs.current[0]?.focus({ preventScroll: true });
      pinRefs.current[0]?.select();
    } else {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [authView]);

  function completeSignIn(session: AuthSession) {
    queryClient.setQueryData(AUTH_QUERY_KEY, session.user);
    setRedirecting(true);
    if (next) {
      // Return the buyer to the page that asked them to sign in (checkout, report…).
      router.push(next);
      return;
    }
    // New accounts go straight to onboarding; existing buyers to their workspace.
    router.push(session.user.isNew ? '/onboarding' : '/account');
  }

  const request = useMutation({
    mutationFn: (value: string) => requestOtp({ contact: value.trim() }),
    onSuccess: (result) => {
      setChallenge(result);
      setDigits(EMPTY_PIN);
      setResendIn(result.resendAfterSeconds);
      verify.reset();
    },
  });
  const verify = useMutation({
    mutationFn: (value: { contact: string; code: string }) => verifyOtp(value),
    onSuccess: completeSignIn,
  });
  const passwordSignIn = useMutation({
    mutationFn: (value: { contact: string; password: string }) => loginWithPassword(value),
    onSuccess: completeSignIn,
  });

  function resetFeedback() {
    request.reset();
    verify.reset();
    passwordSignIn.reset();
  }

  function switchMode(next: SignInMode) {
    setMode(next);
    setChallenge(null);
    setDigits(EMPTY_PIN);
    setPassword('');
    setShowPassword(false);
    setResendIn(0);
    resetFeedback();
  }

  function startOver() {
    setChallenge(null);
    setDigits(EMPTY_PIN);
    setResendIn(0);
    resetFeedback();
  }

  function signInWithPassword(event: FormEvent) {
    event.preventDefault();
    passwordSignIn.mutate({ contact: contact.trim(), password });
  }

  function sendCode(event: FormEvent) {
    event.preventDefault();
    request.mutate(contact);
  }

  function verifyCode(event: FormEvent) {
    event.preventDefault();
    if (code.length === PIN_LENGTH && challenge) {
      verify.mutate({ contact: contact.trim(), code });
    }
  }

  function focusBox(index: number) {
    const clamped = Math.max(0, Math.min(PIN_LENGTH - 1, index));
    const target = pinRefs.current[clamped];
    target?.focus();
    target?.select();
  }

  function fillDigits(index: number, raw: string) {
    const incoming = raw.replace(/\D/g, '');
    const next = [...digits];
    if (!incoming) {
      next[index] = '';
      setDigits(next);
      verify.reset();
      return;
    }
    let cursor = index;
    for (const char of incoming) {
      if (cursor >= PIN_LENGTH) break;
      next[cursor] = char;
      cursor += 1;
    }
    setDigits(next);
    if (cursor < PIN_LENGTH) focusBox(cursor);
    verify.reset();
  }

  function handlePinKey(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace') {
      if (digits[index]) return; // let the change handler clear this box first
      event.preventDefault();
      if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        focusBox(index - 1);
      }
      return;
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === 'ArrowRight' && index < PIN_LENGTH - 1) {
      event.preventDefault();
      focusBox(index + 1);
    }
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    event.preventDefault();
    fillDigits(pasted.length >= PIN_LENGTH ? 0 : index, pasted);
  }

  const pending = request.isPending || verify.isPending || passwordSignIn.isPending;
  // The form stays locked and labelled as busy while the post-sign-in navigation runs.
  const busy = pending || redirecting;
  const formError = mode === 'password' ? passwordSignIn.error : request.error;
  const codeError = verify.error ?? request.error;

  return (
    <AuthShell>
      <main className="auth-main" id="main">
        <section className="auth-intro">
          <span className="eyebrow inverse">YOUR REAL CHASSIS CHECK WORKSPACE</span>
          <p className="auth-display">
            One secure sign-in.
            <br />A clearer view.
          </p>
          <p>
            Sign in with the email address and password you registered with, or ask for a
            six-digit code by email or SMS.
          </p>
          <ul>
            <li>
              <ShieldCheck size={19} />
              <span>
                <strong>Secure by default</strong>Session tokens stay in HttpOnly cookies and renew
                quietly before they expire.
              </span>
            </li>
            <li>
              <KeyRound size={19} />
              <span>
                <strong>Password, or a one-time code</strong>Your email address and password get
                you in fast. A single-use six-digit code works when you would rather not type it.
              </span>
            </li>
            <li>
              <Check size={19} />
              <span>
                <strong>One field for codes</strong>Enter an email address or a phone number and we
                send the code to it, and to it only.
              </span>
            </li>
          </ul>
        </section>
        <div className="auth-flow">
          <section className="auth-card" aria-labelledby="auth-title" ref={authCardRef}>
          <div className="auth-panel" key={authView}>
          {challenge ? (
            <form onSubmit={verifyCode} className="stack-form" aria-busy={busy}>
              <div>
                <span className="eyebrow">CODE SENT</span>
                <h1 id="auth-title" ref={titleRef} tabIndex={-1}>Enter your 6-digit code</h1>
                <p>
                  We sent a 6-digit code to <strong>{challenge.contactHint}</strong>.
                </p>
              </div>
              <div className="code-notice" id="code-delivery-note" role="status">
                {challenge.channel === 'email' ? (
                  <Mail size={18} aria-hidden="true" />
                ) : (
                  <Smartphone size={18} aria-hidden="true" />
                )}
                <span>
                  The code is valid for {Math.ceil(challenge.expiresInSeconds / 60)} minutes. Check
                  your {challenge.channel === 'email' ? 'inbox and spam folder' : 'messages'}.
                </span>
              </div>
              <div
                className="pin-field"
                role="group"
                aria-label="6-digit code"
                aria-describedby="code-delivery-note"
              >
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(element) => {
                      pinRefs.current[index] = element;
                    }}
                    className="pin-box"
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    aria-label={`Digit ${index + 1} of 6`}
                    aria-invalid={Boolean(codeError)}
                    value={digit}
                    onChange={(event) => fillDigits(index, event.target.value)}
                    onKeyDown={(event) => handlePinKey(index, event)}
                    onPaste={(event) => handlePaste(index, event)}
                    onFocus={(event) => event.currentTarget.select()}
                    maxLength={1}
                    autoFocus={index === 0}
                    disabled={verify.isPending}
                  />
                ))}
              </div>
              {challenge.devCode ? (
                <div className="dev-code" data-testid="mock-code">
                  <strong>Development code: {challenge.devCode}</strong>
                  <button
                    type="button"
                    onClick={() => {
                      setDigits(challenge.devCode?.split('') ?? EMPTY_PIN);
                      focusBox(PIN_LENGTH - 1);
                      verify.reset();
                    }}
                  >
                    Use this code
                  </button>
                </div>
              ) : null}
              {codeError ? (
                <p role="alert" className="form-error">
                  {friendlyError(codeError, 'We could not verify the code. Check it and try again.')}
                </p>
              ) : null}
              {redirecting ? (
                <p className="auth-progress" role="status">
                  <span className="loading-mark" aria-hidden="true" />
                  Signed in. Opening your workspace…
                </p>
              ) : null}
              <button
                type="submit"
                className="button red auth-submit"
                disabled={busy || code.length !== PIN_LENGTH}
              >
                {verify.isPending || redirecting ? 'Verifying…' : 'Verify & sign in'} <ArrowRight size={17} />
              </button>
              <div className="auth-secondary-actions">
                <button
                  type="button"
                  onClick={() => request.mutate(contact)}
                  disabled={request.isPending || resendIn > 0}
                >
                  <RefreshCw size={14} />{' '}
                  {request.isPending
                    ? 'Sending…'
                    : resendIn > 0
                      ? `Resend code in ${resendIn}s`
                      : 'Resend code'}
                </button>
                <button type="button" onClick={startOver} disabled={busy}>
                  Use a different email or phone
                </button>
              </div>
              <button
                type="button"
                className="auth-link-button"
                onClick={() => switchMode('password')}
                disabled={redirecting}
              >
                Sign in with password instead
              </button>
            </form>
          ) : mode === 'password' ? (
            <form onSubmit={signInWithPassword} className="stack-form" aria-busy={busy}>
              <div>
                <span className="eyebrow">WELCOME BACK</span>
                <h1 id="auth-title" ref={titleRef} tabIndex={-1}>Sign in to your account</h1>
                <p>Enter the email address and password for your Real Chassis Check account.</p>
              </div>
              <label htmlFor="auth-contact">Email address</label>
              <input
                id="auth-contact"
                className="field-input"
                type="email"
                inputMode="email"
                autoComplete="username"
                placeholder="you@example.com"
                value={contact}
                onChange={(event) => {
                  setContact(event.target.value);
                  passwordSignIn.reset();
                }}
                minLength={3}
                maxLength={254}
                required
                disabled={busy}
              />
              <label htmlFor="auth-password">Password</label>
              <div className="password-input">
                <input
                  id="auth-password"
                  className="field-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    passwordSignIn.reset();
                  }}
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
              {formError ? (
                <p role="alert" className="form-error">
                  {friendlyError(
                    formError,
                    'We could not sign you in. Check your details and try again.',
                  )}
                </p>
              ) : null}
              {redirecting ? (
                <p className="auth-progress" role="status">
                  <span className="loading-mark" aria-hidden="true" />
                  Signed in. Opening your workspace…
                </p>
              ) : null}
              <button type="submit" className="button red auth-submit" disabled={busy}>
                {passwordSignIn.isPending || redirecting ? 'Signing in…' : 'Sign in with password'}{' '}
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="auth-link-button"
                onClick={() => switchMode('code')}
                disabled={redirecting}
              >
                Sign in with a 6-digit code instead
              </button>
              <p className="auth-terms">
                By continuing, you agree to use the service lawfully and only for vehicles you are
                authorised to check.
              </p>
            </form>
          ) : (
            <form onSubmit={sendCode} className="stack-form">
              <div>
                <span className="eyebrow">ONE-TIME CODE</span>
                <h1 id="auth-title" ref={titleRef} tabIndex={-1}>Sign in with a code</h1>
                <p>
                  Enter your email address or phone number and we will send you a 6-digit code.
                </p>
              </div>
              <label htmlFor="auth-contact">Email address or phone number</label>
              <input
                id="auth-contact"
                className="field-input"
                type="text"
                autoComplete="username"
                placeholder="you@example.com or 024 123 4567"
                value={contact}
                onChange={(event) => {
                  setContact(event.target.value);
                  request.reset();
                }}
                minLength={3}
                maxLength={254}
                required
                disabled={busy}
              />
              <p className="field-hint">
                Use your email address, or a Ghana mobile number like 024 123 4567.
              </p>
              {formError ? (
                <p role="alert" className="form-error">
                  {friendlyError(
                    formError,
                    'We could not send the code. Check your connection and try again.',
                  )}
                </p>
              ) : null}
              {redirecting ? (
                <p className="auth-progress" role="status">
                  <span className="loading-mark" aria-hidden="true" />
                  Signed in. Opening your workspace…
                </p>
              ) : null}
              <button type="submit" className="button red auth-submit" disabled={busy}>
                {request.isPending ? 'Sending code…' : 'Send me a 6-digit code'}{' '}
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="auth-link-button"
                onClick={() => switchMode('password')}
                disabled={redirecting}
              >
                Sign in with password instead
              </button>
              <p className="auth-terms">
                By continuing, you agree to use the service lawfully and only for vehicles you are
                authorised to check.
              </p>
            </form>
          )}
          </div>
          <p className="auth-switch">
            New to Real Chassis Check?{' '}
            <Link href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'}>
              Open an account
            </Link>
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
