import createClient from 'openapi-fetch';
import { requestError } from './api';
import { withSessionRefresh } from './auth';
import type { components, paths } from './generated/api';

/**
 * Buyer onboarding client (ACC-05 / ACC-07). The API owns the step machine:
 * `nextStep` in the state is authoritative, so the wizard resumes wherever the
 * buyer left off and never decides completion on its own.
 */
const client = createClient<paths>();

export type OnboardingState = components['schemas']['OnboardingStateDto'];
export type OnboardingStep = OnboardingState['nextStep'];
export type AccountType = OnboardingState['accountType'];
export type BuyerCategory = NonNullable<OnboardingState['category']>;
export type KycStatus = OnboardingState['kycStatus'];
export type OnboardingCategoryInput = components['schemas']['OnboardingCategoryDto'];
export type OnboardingBioInput = components['schemas']['OnboardingBioDto'];
export type OnboardingBioDraftInput = components['schemas']['OnboardingBioDraftDto'];
export type OnboardingKycInput = components['schemas']['OnboardingKycDto'];
export type OnboardingKycDraftInput = components['schemas']['OnboardingKycDraftDto'];
export type OnboardingKycView = OnboardingState['kyc'];
export type KycDocumentType = OnboardingKycInput['documentType'];
export type GhanaRegion = OnboardingKycInput['region'];

export const ONBOARDING_QUERY_KEY = ['buyer', 'onboarding'] as const;

function correlation(): Record<string, string> {
  return { 'x-correlation-id': crypto.randomUUID() };
}

export function getOnboardingState(signal?: AbortSignal): Promise<OnboardingState> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/onboarding', {
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function selectCategory(input: OnboardingCategoryInput): Promise<OnboardingState> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/onboarding/category', {
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function saveBio(input: OnboardingBioInput): Promise<OnboardingState> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/onboarding/bio', {
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

/** "Save for later" on the bio step: partial values are kept on the account. */
export function saveBioDraft(input: OnboardingBioDraftInput): Promise<OnboardingState> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/onboarding/bio/draft', {
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function submitKyc(input: OnboardingKycInput): Promise<OnboardingState> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/onboarding/kyc', {
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

/** "Save for later" on the identity check: stored as a draft, never reviewed. */
export function saveKycDraft(input: OnboardingKycDraftInput): Promise<OnboardingState> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/onboarding/kyc/draft', {
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

/**
 * Older accounts store only a single full name. Splitting it lets the bio step
 * still prefill first and last name; the buyer can correct either field.
 */
export function splitFullName(fullName: string | null | undefined): {
  firstName: string;
  lastName: string;
} {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  const [firstName = '', ...rest] = parts;
  return { firstName, lastName: rest.join(' ') };
}

/**
 * Onboarding step 1 (ACC-05). The buyer tells us who they are; the API maps the
 * category to an account type and an onboarding intent. `documents` is what our
 * review team expects to see for that category — the API enforces which business
 * fields are required, and the review queue shows the same checklist.
 */
export interface CategoryDefinition {
  readonly label: string;
  readonly summary: string;
  readonly needsBusinessName: boolean;
  readonly needsRegistrationNumber: boolean;
  readonly documents: readonly string[];
}

export const BUYER_CATEGORIES: readonly BuyerCategory[] = [
  'INDIVIDUAL',
  'DEALER',
  'IMPORTER',
  'PORT',
  'OTHER',
];

export const CATEGORY_DEFINITIONS: Readonly<Record<BuyerCategory, CategoryDefinition>> = {
  INDIVIDUAL: {
    label: 'Individual',
    summary: 'Checking a vehicle for yourself or your family, not for resale.',
    needsBusinessName: false,
    needsRegistrationNumber: false,
    documents: [
      'Ghana Card or passport',
      'A selfie holding the same document',
      'Proof of address, such as a utility bill or bank statement',
    ],
  },
  DEALER: {
    label: 'Dealer',
    summary: 'Buying or selling vehicles from a car lot, showroom or dealership.',
    needsBusinessName: true,
    needsRegistrationNumber: true,
    documents: [
      'Ghana Card of the owner or an authorised signatory',
      'Certificate of Incorporation or business registration certificate',
      'Business TIN certificate',
      'Proof of business address, such as a utility bill or lease',
      'Dealer licence or VAT certificate, if you have one',
    ],
  },
  IMPORTER: {
    label: 'Importer',
    summary: 'Bringing vehicles into Ghana for personal use or for resale.',
    needsBusinessName: true,
    needsRegistrationNumber: false,
    documents: [
      'Ghana Card of the owner or an authorised signatory',
      'Business name certificate or importer registration',
      'Business TIN certificate',
      'Proof of business address',
      'A recent import declaration or bill of lading, if you have one',
    ],
  },
  PORT: {
    label: 'Port or clearing agent',
    summary: 'Clearing vehicles at the port or acting for buyers as a customs agent.',
    needsBusinessName: true,
    needsRegistrationNumber: true,
    documents: [
      'Ghana Card of the owner or an authorised signatory',
      'Business registration certificate',
      'Customs house agent licence from the GRA',
      'GPHA or port access permit',
      'Proof of business address',
    ],
  },
  OTHER: {
    label: 'Other',
    summary: 'Fleet operator, insurer, financier or another organisation.',
    needsBusinessName: true,
    needsRegistrationNumber: false,
    documents: [
      'Ghana Card of the owner or an authorised signatory',
      'Business name or registration certificate',
      'Proof of business address',
      'Any sector licence or regulator permit, if you have one',
    ],
  },
};

export const KYC_STATUS_LABELS: Readonly<Record<KycStatus, string>> = {
  NOT_STARTED: 'Not started',
  IN_PROGRESS: 'In progress',
  PENDING_REVIEW: 'Pending review',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
};

export const KYC_LEVEL_LABELS: Readonly<Record<number, string>> = {
  0: 'No KYC yet',
  1: 'Level 1 — basic details',
  2: 'Level 2 — standard checks',
  3: 'Level 3 — full checks',
};

/** Kept for admin and legacy summaries: the account type behind each category. */
export const ACCOUNT_TYPE_LABELS: Readonly<Record<AccountType, { label: string; summary: string }>> = {
  REGISTERED: {
    label: 'Personal checks',
    summary: 'For buyers checking vehicles for themselves. Upgrades are reviewed by our team.',
  },
  IMPORTER: {
    label: 'Importer',
    summary: 'For buyers bringing vehicles into Ghana. Adds business details to your review.',
  },
  BUSINESS: {
    label: 'Dealer, port or business',
    summary: 'For dealers, clearing agents and fleet buyers. Requires business details.',
  },
};

export const INTENT_LABELS: Readonly<Record<NonNullable<OnboardingState['intent']>, string>> = {
  PERSONAL: 'Personal',
  IMPORTER: 'Importer',
  BUSINESS: 'Business',
};

export const DOCUMENT_TYPE_LABELS: Readonly<Record<KycDocumentType, string>> = {
  GHANA_CARD: 'Ghana Card',
  PASSPORT: 'Passport',
  DRIVER_LICENSE: 'Driver’s licence',
  VOTER_ID: 'Voter ID',
};

export const REGION_LABELS: Readonly<Record<GhanaRegion, string>> = {
  greater_accra: 'Greater Accra',
  ashanti: 'Ashanti',
  western: 'Western',
  western_north: 'Western North',
  central: 'Central',
  eastern: 'Eastern',
  volta: 'Volta',
  oti: 'Oti',
  northern: 'Northern',
  savannah: 'Savannah',
  north_east: 'North East',
  upper_east: 'Upper East',
  upper_west: 'Upper West',
  bono: 'Bono',
  bono_east: 'Bono East',
  ahafo: 'Ahafo',
};

export function categoryLabel(category: BuyerCategory | null | undefined): string | null {
  return category ? CATEGORY_DEFINITIONS[category].label : null;
}
