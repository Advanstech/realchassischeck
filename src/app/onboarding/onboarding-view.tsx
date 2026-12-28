'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Anchor,
  ArrowRight,
  BadgeCheck,
  Building2,
  Car,
  Check,
  ChevronDown,
  Clock,
  FileCheck2,
  FileText,
  RefreshCw,
  Ship,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SiteShell } from '@/components/site-shell';
import { ApiRequestError, friendlyError } from '@/lib/api';
import type { AuthAccount } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';
import {
  BUYER_CATEGORIES,
  CATEGORY_DEFINITIONS,
  DOCUMENT_TYPE_LABELS,
  KYC_LEVEL_LABELS,
  KYC_STATUS_LABELS,
  ONBOARDING_QUERY_KEY,
  REGION_LABELS,
  categoryLabel,
  getOnboardingState,
  saveBio,
  saveBioDraft,
  saveKycDraft,
  selectCategory,
  splitFullName,
  submitKyc,
  type BuyerCategory,
  type GhanaRegion,
  type KycDocumentType,
  type KycStatus,
  type OnboardingBioDraftInput,
  type OnboardingKycDraftInput,
  type OnboardingKycInput,
  type OnboardingState,
} from '@/lib/onboarding';
import { AUTH_QUERY_KEY, useRequiredBuyer } from '@/lib/use-auth';

const STEPS = [
  { key: 'ACCOUNT_TYPE', label: 'Category' },
  { key: 'BIO', label: 'Your details' },
  { key: 'KYC', label: 'Identity check' },
  { key: 'REVIEW', label: 'Review' },
] as const;

const CATEGORY_ICONS: Readonly<Record<BuyerCategory, typeof UserRound>> = {
  INDIVIDUAL: UserRound,
  DEALER: Car,
  IMPORTER: Ship,
  PORT: Anchor,
  OTHER: Building2,
};

function kycStatusTone(status: KycStatus): string {
  if (status === 'VERIFIED') return 'ok';
  if (status === 'PENDING_REVIEW') return 'warn';
  if (status === 'REJECTED') return 'bad';
  return 'neutral';
}

function kycLevelText(level: number): string {
  return KYC_LEVEL_LABELS[level] ?? `Level ${level}`;
}

function stepIndex(step: OnboardingState['nextStep']): number {
  if (step === 'ACCOUNT_TYPE') return 0;
  if (step === 'BIO') return 1;
  if (step === 'KYC') return 2;
  return 3;
}

export function OnboardingView() {
  const queryClient = useQueryClient();
  const gate = useRequiredBuyer();
  const account = gate.account;
  const onboarding = useQuery({
    queryKey: ONBOARDING_QUERY_KEY,
    queryFn: ({ signal }) => getOnboardingState(signal),
    enabled: Boolean(account),
    retry: false,
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const sessionExpired =
    onboarding.error instanceof ApiRequestError && onboarding.error.status === 401;

  // A dead session drops the cached account so the gate redirects to sign-in.
  useEffect(() => {
    if (sessionExpired) queryClient.setQueryData(AUTH_QUERY_KEY, null);
  }, [sessionExpired, queryClient]);

  const nextStep = onboarding.data?.nextStep;
  const mainRef = useRef<HTMLDivElement | null>(null);
  const previousStep = useRef<OnboardingState['nextStep'] | null>(null);

  // A saved step is a new task: bring its heading into view and move keyboard focus with it.
  useEffect(() => {
    if (!nextStep) return;
    if (previousStep.current === null) {
      previousStep.current = nextStep;
      return;
    }
    if (previousStep.current === nextStep) return;
    previousStep.current = nextStep;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    mainRef.current?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
    mainRef.current
      ?.querySelector<HTMLElement>('#onboarding-title')
      ?.focus({ preventScroll: true });
  }, [nextStep]);

  function adoptState(next: OnboardingState) {
    queryClient.setQueryData(ONBOARDING_QUERY_KEY, next);
    // Account type, intent and level live on the account too; refresh the header/session.
    void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
  }

  if (gate.isPending || gate.isLocating) {
    return (
      <SiteShell>
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" />
          <h1>Opening your onboarding…</h1>
          <p>Checking your secure session.</p>
        </main>
      </SiteShell>
    );
  }

  if (gate.isRedirecting || sessionExpired) {
    return (
      <SiteShell>
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" aria-hidden="true" />
          <h1>Taking you to sign in…</h1>
          <p>Sign in to finish setting up your account, then we will bring you straight back here.</p>
        </main>
      </SiteShell>
    );
  }

  if (gate.isError || !account) {
    return (
      <SiteShell>
        <main className="container page-state" id="main">
          <UserRound size={36} />
          <span className="eyebrow">BUYER ONBOARDING</span>
          <h1>We couldn’t check your session.</h1>
          <p role="alert">
            {friendlyError(gate.error, 'Your session could not be checked. Try again.')}
          </p>
          <div className="state-actions">
            <button type="button" className="button navy" onClick={() => void gate.refetch()}>
              <RefreshCw size={16} /> Try again
            </button>
          </div>
        </main>
      </SiteShell>
    );
  }

  const user = account;
  const state = onboarding.data;

  return (
    <SiteShell>
      <main className="inner-page onboarding-page" id="main">
        <section className="page-hero onboarding-hero">
          <div className="container">
            <span className="eyebrow inverse">BUYER ONBOARDING</span>
            <h1>Finish setting up your account.</h1>
            <p>
              A few quick steps so reports and receipts can be addressed to you and your account
              review can start.
            </p>
          </div>
        </section>
        <div className="container onboarding-layout">
          <ol className="onboarding-steps" aria-label="Onboarding progress">
            {STEPS.map((step, index) => {
              const active = state ? stepIndex(state.nextStep) === index : index === 0;
              const done = state
                ? state.nextStep === 'DONE'
                  ? true
                  : stepIndex(state.nextStep) > index
                : false;
              return (
                <li
                  key={step.key}
                  data-active={active || undefined}
                  data-done={done || undefined}
                  aria-current={active ? 'step' : undefined}
                >
                  <span className="onboarding-step-mark" aria-hidden="true">
                    {done ? <Check size={15} /> : index + 1}
                  </span>
                  <span>{step.label}</span>
                </li>
              );
            })}
          </ol>
          <div className="onboarding-main" ref={mainRef}>
            {state ? (
              <p className="kyc-status-strip" aria-label="KYC status and level">
                <span className={`pill ${kycStatusTone(state.kycStatus)}`}>
                  {KYC_STATUS_LABELS[state.kycStatus]}
                </span>
                <span>
                  {categoryLabel(state.category) ?? 'Category not chosen yet'} ·{' '}
                  {kycLevelText(state.kycLevel)}
                </span>
              </p>
            ) : null}
            {onboarding.isPending ? (
              <section className="content-card onboarding-card" aria-live="polite">
                <div className="loading-mark" />
                <p>Loading your onboarding status…</p>
              </section>
            ) : onboarding.isError || !state ? (
              <section className="content-card onboarding-card" role="alert">
                <ShieldAlert size={26} />
                <h2>We couldn’t load your onboarding</h2>
                <p>
                  {friendlyError(onboarding.error, 'Check your connection and try again.')}
                </p>
                <button
                  type="button"
                  className="button navy"
                  onClick={() => void onboarding.refetch()}
                >
                  <RefreshCw size={16} /> Try again
                </button>
              </section>
            ) : state.nextStep === 'ACCOUNT_TYPE' ? (
              <CategoryStep
                state={state}
                onSubmit={async (category) => {
                  const next = await selectCategory({ category });
                  adoptState(next);
                }}
              />
            ) : state.nextStep === 'BIO' ? (
              <BioStep
                key={`bio-${state.category}`}
                state={state}
                account={user}
                onSubmit={async (input) => {
                  const next = await saveBio(input);
                  adoptState(next);
                }}
                onSaveDraft={async (input) => {
                  const next = await saveBioDraft(input);
                  adoptState(next);
                }}
              />
            ) : state.nextStep === 'KYC' ? (
              <KycStep
                key={`kyc-${state.category}`}
                state={state}
                onSubmit={async (input) => {
                  const next = await submitKyc(input);
                  adoptState(next);
                }}
                onSaveDraft={async (input) => {
                  const next = await saveKycDraft(input);
                  adoptState(next);
                }}
              />
            ) : (
              <ReviewStep
                state={state}
                name={[user.firstName, user.lastName].filter(Boolean).join(' ') || user.name}
                onRefresh={() => void onboarding.refetch()}
                refreshing={onboarding.isFetching}
              />
            )}
          </div>
        </div>
      </main>
    </SiteShell>
  );
}

function CategoryStep({
  state,
  onSubmit,
}: {
  readonly state: OnboardingState;
  readonly onSubmit: (category: BuyerCategory) => Promise<void>;
}) {
  const select = useMutation({ mutationFn: onSubmit });

  return (
    <section className="content-card onboarding-card" aria-labelledby="onboarding-title">
      <span className="eyebrow">STEP 1 OF 4</span>
      <h2 id="onboarding-title" tabIndex={-1}>Who are you checking vehicles for?</h2>
      <p>
        Pick the one that fits you best. Dealers, importers, port agents and other businesses give
        business details in the identity check; individuals do not.
      </p>
      <div className="option-grid">
        {BUYER_CATEGORIES.map((category) => {
          const definition = CATEGORY_DEFINITIONS[category];
          const Icon = CATEGORY_ICONS[category];
          const selected = state.hasAccountType && state.category === category;
          return (
            <button
              key={category}
              type="button"
              className={selected ? 'account-option selected' : 'account-option'}
              aria-pressed={selected}
              aria-busy={select.isPending && select.variables === category}
              disabled={select.isPending}
              onClick={() => select.mutate(category)}
            >
              <Icon size={20} aria-hidden="true" />
              <strong>{definition.label}</strong>
              <span>{definition.summary}</span>
              <span className="account-option-cta">
                {select.isPending && select.variables === category
                  ? 'Saving your choice…'
                  : selected
                    ? 'Selected'
                    : 'Choose this category'}
                <ArrowRight size={14} aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>
      {select.error ? (
        <p role="alert" className="form-error">
          {friendlyError(select.error, 'We could not save your choice. Please try again.')}
        </p>
      ) : null}
    </section>
  );
}

function BioStep({
  state,
  account,
  onSubmit,
  onSaveDraft,
}: {
  readonly state: OnboardingState;
  readonly account: AuthAccount;
  readonly onSubmit: (input: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  }) => Promise<void>;
  readonly onSaveDraft: (input: OnboardingBioDraftInput) => Promise<void>;
}) {
  // Registration stores first/last name; OTP accounts may carry only one full
  // name or none at all. Prefill whatever we already know so the buyer never
  // retypes what they just gave us.
  const fallbackName = splitFullName(account.name);
  const [firstName, setFirstName] = useState(
    state.bio.firstName ?? account.firstName ?? fallbackName.firstName,
  );
  const [lastName, setLastName] = useState(
    state.bio.lastName ?? account.lastName ?? fallbackName.lastName,
  );
  const [email, setEmail] = useState(state.bio.email ?? account.email ?? '');
  const [phone, setPhone] = useState(state.bio.phone ?? account.phone ?? '');
  const save = useMutation({ mutationFn: onSubmit });
  const draft = useMutation({ mutationFn: onSaveDraft });
  const busy = save.isPending || draft.isPending;
  const error = save.error ?? draft.error;

  function clearFeedback() {
    save.reset();
    draft.reset();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phone: phone.trim(),
    });
  }

  function saveForLater() {
    draft.mutate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phone: phone.trim(),
    });
  }

  return (
    <section className="content-card onboarding-card" aria-labelledby="onboarding-title">
      <form onSubmit={submit} className="stack-form">
        <div>
          <span className="eyebrow">STEP 2 OF 4</span>
          <h2 id="onboarding-title" tabIndex={-1}>Your details</h2>
          <p>
            These appear on your receipts and help our team match your identity check. Changing
            them here also updates your sign-in contact.
          </p>
        </div>
        <div className="form-row">
          <div className="field-group">
            <label htmlFor="bio-first-name">First name</label>
            <input
              id="bio-first-name"
              className="field-input"
              autoComplete="given-name"
              value={firstName}
              onChange={(event) => {
                setFirstName(event.target.value);
                clearFeedback();
              }}
              minLength={1}
              maxLength={60}
              required
              disabled={busy}
            />
          </div>
          <div className="field-group">
            <label htmlFor="bio-last-name">Last name</label>
            <input
              id="bio-last-name"
              className="field-input"
              autoComplete="family-name"
              value={lastName}
              onChange={(event) => {
                setLastName(event.target.value);
                clearFeedback();
              }}
              minLength={1}
              maxLength={60}
              required
              disabled={busy}
            />
          </div>
        </div>
        <label htmlFor="bio-email">Email address</label>
        <input
          id="bio-email"
          className="field-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            clearFeedback();
          }}
          maxLength={254}
          required
          disabled={busy}
        />
        <label htmlFor="bio-phone">Phone number</label>
        <input
          id="bio-phone"
          className="field-input"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="024 123 4567"
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value);
            clearFeedback();
          }}
          minLength={7}
          maxLength={24}
          required
          disabled={busy}
        />
        <p className="field-hint">A Ghana mobile number, for example 024 123 4567.</p>
        {error ? (
          <p role="alert" className="form-error">
            {friendlyError(error, 'We could not save your details. Please try again.')}
          </p>
        ) : null}
        {draft.isSuccess ? (
          <p role="status" className="field-hint">
            Saved for later. Pick up from this page anytime, or{' '}
            <Link href="/account">go to your workspace</Link>.
          </p>
        ) : null}
        <button type="submit" className="button red onboarding-submit" disabled={busy}>
          {save.isPending ? 'Saving…' : 'Save and continue'} <ArrowRight size={16} />
        </button>
        <button
          type="button"
          className="button navy onboarding-submit"
          disabled={busy}
          onClick={saveForLater}
        >
          {draft.isPending ? 'Saving…' : 'Save for later'}
        </button>
      </form>
    </section>
  );
}

function KycStep({
  state,
  onSubmit,
  onSaveDraft,
}: {
  readonly state: OnboardingState;
  readonly onSubmit: (input: OnboardingKycInput) => Promise<void>;
  readonly onSaveDraft: (input: OnboardingKycDraftInput) => Promise<void>;
}) {
  const category = state.category ?? 'INDIVIDUAL';
  const definition = CATEGORY_DEFINITIONS[category];
  const needsBusiness = definition.needsBusinessName;
  const needsRegistration = definition.needsRegistrationNumber;
  // Resume from the saved draft (or a rejected application being corrected).
  const [dateOfBirth, setDateOfBirth] = useState(state.kyc.dateOfBirth ?? '');
  const [documentType, setDocumentType] = useState<KycDocumentType>(
    state.kyc.documentType ?? 'GHANA_CARD',
  );
  const [documentNumber, setDocumentNumber] = useState(state.kyc.documentNumber ?? '');
  const [addressLine, setAddressLine] = useState(state.kyc.addressLine ?? '');
  const [city, setCity] = useState(state.kyc.city ?? '');
  const [region, setRegion] = useState<GhanaRegion>(state.kyc.region ?? 'greater_accra');
  const [occupation, setOccupation] = useState(state.kyc.occupation ?? '');
  const [businessName, setBusinessName] = useState(state.kyc.businessName ?? '');
  const [businessRegistrationNumber, setBusinessRegistrationNumber] = useState(
    state.kyc.businessRegistrationNumber ?? '',
  );
  const [tin, setTin] = useState(state.kyc.tin ?? '');
  const submit = useMutation({ mutationFn: onSubmit });
  const draft = useMutation({ mutationFn: onSaveDraft });
  const busy = submit.isPending || draft.isPending;
  const error = submit.error ?? draft.error;

  function clearFeedback() {
    submit.reset();
    draft.reset();
  }

  function send(event: FormEvent) {
    event.preventDefault();
    const input: OnboardingKycInput = {
      dateOfBirth,
      documentType,
      documentNumber: documentNumber.trim(),
      addressLine: addressLine.trim(),
      city: city.trim(),
      region,
      ...(occupation.trim() ? { occupation: occupation.trim() } : {}),
      ...(needsBusiness && businessName.trim() ? { businessName: businessName.trim() } : {}),
      ...(needsRegistration && businessRegistrationNumber.trim()
        ? { businessRegistrationNumber: businessRegistrationNumber.trim() }
        : {}),
      ...(needsBusiness && tin.trim() ? { tin: tin.trim() } : {}),
    };
    submit.mutate(input);
  }

  function saveForLater() {
    draft.mutate({
      dateOfBirth,
      documentType,
      documentNumber: documentNumber.trim(),
      addressLine: addressLine.trim(),
      city: city.trim(),
      region,
      occupation: occupation.trim(),
      ...(needsBusiness ? { businessName: businessName.trim() } : {}),
      ...(needsRegistration
        ? { businessRegistrationNumber: businessRegistrationNumber.trim() }
        : {}),
      ...(needsBusiness ? { tin: tin.trim() } : {}),
    });
  }

  return (
    <section className="content-card onboarding-card" aria-labelledby="onboarding-title">
      <form onSubmit={send} className="stack-form">
        <div>
          <span className="eyebrow">STEP 3 OF 4</span>
          <h2 id="onboarding-title" tabIndex={-1}>Identity check</h2>
          <p>
            Our team reviews these details before an account is verified. Only staff with review
            permission can see them.
          </p>
        </div>
        <details className="documents-panel">
          <summary className="documents-panel-head">
            <FileText size={18} aria-hidden="true" />
            <div>
              <strong>Documents to have ready for {definition.label} accounts</strong>
              <span>
                {definition.documents.length} items. Our review team may ask for copies before
                approving your KYC level.
              </span>
            </div>
            <ChevronDown className="documents-chevron" size={18} aria-hidden="true" />
          </summary>
          <ul className="document-list">
            {definition.documents.map((document) => (
              <li key={document}>{document}</li>
            ))}
          </ul>
        </details>
        {state.kycStatus === 'REJECTED' ? (
          <div className="warning-message" role="alert">
            <ShieldAlert size={19} />
            <div>
              <strong>Your previous submission needs attention</strong>
              <p>
                {state.kycNote ?? 'Update your details and submit them again.'}
              </p>
            </div>
          </div>
        ) : null}
        <fieldset className="form-section">
          <legend>Personal identity</legend>
          <div className="form-section-fields">
        <label htmlFor="kyc-dob">Date of birth</label>
        <input
          id="kyc-dob"
          className="field-input"
          type="date"
          autoComplete="bday"
          max={new Date().toISOString().slice(0, 10)}
          value={dateOfBirth}
          onChange={(event) => {
            setDateOfBirth(event.target.value);
            clearFeedback();
          }}
          required
          disabled={busy}
        />
        <div className="form-row">
          <div className="field-group">
            <label htmlFor="kyc-document-type">Document type</label>
            <select
              id="kyc-document-type"
              className="field-input"
              value={documentType}
              onChange={(event) => {
                setDocumentType(event.target.value as KycDocumentType);
                clearFeedback();
              }}
              disabled={busy}
            >
              {(Object.keys(DOCUMENT_TYPE_LABELS) as KycDocumentType[]).map((type) => (
                <option key={type} value={type}>
                  {DOCUMENT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="kyc-document-number">Document number</label>
            <input
              id="kyc-document-number"
              className="field-input"
              value={documentNumber}
              onChange={(event) => {
                setDocumentNumber(event.target.value);
                clearFeedback();
              }}
              minLength={4}
              maxLength={40}
              required
              disabled={busy}
            />
          </div>
        </div>
          </div>
        </fieldset>
        <fieldset className="form-section">
          <legend>Address and occupation</legend>
          <div className="form-section-fields">
        <label htmlFor="kyc-address">Street address</label>
        <input
          id="kyc-address"
          className="field-input"
          autoComplete="street-address"
          value={addressLine}
          onChange={(event) => {
            setAddressLine(event.target.value);
            clearFeedback();
          }}
          minLength={3}
          maxLength={160}
          required
          disabled={busy}
        />
        <div className="form-row">
          <div className="field-group">
            <label htmlFor="kyc-city">City or town</label>
            <input
              id="kyc-city"
              className="field-input"
              autoComplete="address-level2"
              value={city}
              onChange={(event) => {
                setCity(event.target.value);
                clearFeedback();
              }}
              minLength={2}
              maxLength={80}
              required
              disabled={busy}
            />
          </div>
          <div className="field-group">
            <label htmlFor="kyc-region">Region</label>
            <select
              id="kyc-region"
              className="field-input"
              value={region}
              onChange={(event) => {
                setRegion(event.target.value as GhanaRegion);
                clearFeedback();
              }}
              disabled={busy}
            >
              {(Object.keys(REGION_LABELS) as GhanaRegion[]).map((key) => (
                <option key={key} value={key}>
                  {REGION_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label htmlFor="kyc-occupation">Occupation (optional)</label>
        <input
          id="kyc-occupation"
          className="field-input"
          autoComplete="organization-title"
          value={occupation}
          onChange={(event) => {
            setOccupation(event.target.value);
            clearFeedback();
          }}
          minLength={2}
          maxLength={80}
          disabled={busy}
        />
          </div>
        </fieldset>
        {needsBusiness ? (
          <fieldset className="form-section">
            <legend>{definition.label} details</legend>
            <div className="form-section-fields">
              <label htmlFor="kyc-business-name">Business name</label>
              <input
                id="kyc-business-name"
                className="field-input"
                autoComplete="organization"
                value={businessName}
                onChange={(event) => {
                  setBusinessName(event.target.value);
                  clearFeedback();
                }}
                minLength={2}
                maxLength={120}
                required
                disabled={busy}
              />
              {definition.needsRegistrationNumber ? null : (
                <p className="field-hint">
                  The name on your business registration or importer certificate.
                </p>
              )}
              {needsRegistration ? (
                <>
                  <label htmlFor="kyc-business-registration">Business registration number</label>
                  <input
                    id="kyc-business-registration"
                    className="field-input"
                    value={businessRegistrationNumber}
                    onChange={(event) => {
                      setBusinessRegistrationNumber(event.target.value);
                      clearFeedback();
                    }}
                    minLength={2}
                    maxLength={60}
                    required
                    disabled={busy}
                  />
                </>
              ) : null}
              <label htmlFor="kyc-tin">TIN (optional)</label>
              <input
                id="kyc-tin"
                className="field-input"
                value={tin}
                onChange={(event) => {
                  setTin(event.target.value);
                  clearFeedback();
                }}
                minLength={2}
                maxLength={40}
                disabled={busy}
              />
            </div>
          </fieldset>
        ) : null}
        {error ? (
          <p role="alert" className="form-error">
            {friendlyError(error, 'We could not save your details. Please try again.')}
          </p>
        ) : null}
        {draft.isSuccess ? (
          <p role="status" className="field-hint">
            Saved for later. Pick up from this page anytime, or{' '}
            <Link href="/account">go to your workspace</Link>.
          </p>
        ) : null}
        <button type="submit" className="button red onboarding-submit" disabled={busy}>
          {submit.isPending ? 'Submitting…' : 'Submit for review'} <ArrowRight size={16} />
        </button>
        <button
          type="button"
          className="button navy onboarding-submit"
          disabled={busy}
          onClick={saveForLater}
        >
          {draft.isPending ? 'Saving…' : 'Save for later'}
        </button>
      </form>
    </section>
  );
}

function ReviewStep({
  state,
  name,
  onRefresh,
  refreshing,
}: {
  readonly state: OnboardingState;
  readonly name: string | null;
  readonly onRefresh: () => void;
  readonly refreshing: boolean;
}) {
  if (state.nextStep === 'DONE') {
    return (
      <section className="content-card onboarding-card" aria-labelledby="onboarding-title">
        <span className="eyebrow">STEP 4 OF 4</span>
        <h2 id="onboarding-title" tabIndex={-1}>
          <BadgeCheck size={24} /> You’re verified.
        </h2>
        <p>
          Your identity check was approved{state.reviewedAt ? ` on ${formatDateTime(state.reviewedAt)}` : ''}.
          Your account level is <strong>{state.level.replaceAll('_', ' ')}</strong> at KYC level{' '}
          {state.kycLevel}.
        </p>
        <ul className="onboarding-summary">
          <li>
            <span>Category</span>
            <strong>{categoryLabel(state.category) ?? 'Not set'}</strong>
          </li>
          <li>
            <span>Status</span>
            <strong>Verified</strong>
          </li>
          <li>
            <span>KYC level</span>
            <strong>
              <FileCheck2 size={15} /> {kycLevelText(state.kycLevel)}
            </strong>
          </li>
        </ul>
        <div className="state-actions onboarding-actions">
          <Link href="/account" className="button red">
            Open my workspace <ArrowRight size={16} />
          </Link>
          <Link href="/vin-check" className="button navy">
            Check a VIN
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="content-card onboarding-card" aria-labelledby="onboarding-title">
      <span className="eyebrow">STEP 4 OF 4</span>
      <h2 id="onboarding-title" tabIndex={-1}>
        <Clock size={24} /> Your details are with our team.
      </h2>
      <p>
        {name ? `${name}, your` : 'Your'} identity check was submitted
        {state.submittedAt ? ` on ${formatDateTime(state.submittedAt)}` : ''}. Most reviews are
        finished within one working day. You can keep using your workspace while you wait.
      </p>
      <ul className="onboarding-summary">
        <li>
          <span>Category</span>
          <strong>{categoryLabel(state.category) ?? 'Not set'}</strong>
        </li>
        <li>
          <span>Status</span>
          <strong>Pending review</strong>
        </li>
        <li>
          <span>KYC level</span>
          <strong>
            <FileCheck2 size={15} /> {kycLevelText(state.kycLevel)}
          </strong>
        </li>
      </ul>
      <div className="state-actions onboarding-actions">
        <Link href="/account" className="button red">
          Open my workspace <ArrowRight size={16} />
        </Link>
        <button type="button" className="button navy" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw size={16} /> {refreshing ? 'Checking…' : 'Refresh status'}
        </button>
      </div>
      <p className="card-note">
        <ShieldCheck size={15} /> Staff with review permission approve or reject submissions. We
        never show your document number to other buyers.
      </p>
    </section>
  );
}
