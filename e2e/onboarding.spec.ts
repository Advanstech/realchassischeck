import { expect, test, type Page } from '@playwright/test';
import { ACCOUNT, apiError, capture, expectNoOverflow, json } from './helpers';

const REGISTER = /\/api\/v1\/auth\/password\/register$/;
const PASSWORD_LOGIN = /\/api\/v1\/auth\/password\/login$/;
const AUTH_ME = /\/api\/v1\/auth\/me$/;
const ONBOARDING = /\/api\/v1\/onboarding$/;
const CATEGORY = /\/api\/v1\/onboarding\/category$/;
const KYC = /\/api\/v1\/onboarding\/kyc$/;
const ORDERS = /\/api\/v1\/orders(\?.*)?$/;
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

type AccountType = 'REGISTERED' | 'IMPORTER' | 'BUSINESS';
type Intent = 'PERSONAL' | 'IMPORTER' | 'BUSINESS';
type BuyerCategory = 'INDIVIDUAL' | 'DEALER' | 'IMPORTER' | 'PORT' | 'OTHER';

interface BuyerAccount {
  id: string;
  role: 'BUYER';
  level: string;
  phone: string | null;
  email: string | null;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  accountType: AccountType;
  category: BuyerCategory | null;
  kycStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED';
  kycLevel: 0 | 1 | 2 | 3;
  language: string;
  intent: Intent | null;
  hasPassword: boolean;
}

interface OnboardingFixture {
  accountType: AccountType;
  category: BuyerCategory | null;
  intent: Intent | null;
  level: string;
  kycStatus: string;
  kycLevel: number;
  kycNote: string | null;
  bio: {
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    phone: string | null;
  };
  hasAccountType: boolean;
  hasBio: boolean;
  hasKyc: boolean;
  nextStep: 'ACCOUNT_TYPE' | 'BIO' | 'KYC' | 'REVIEW' | 'DONE';
  complete: boolean;
  submittedAt: string | null;
  reviewedAt: string | null;
}

const ACCOUNT_TYPE_BY_CATEGORY: Readonly<Record<BuyerCategory, AccountType>> = {
  INDIVIDUAL: 'REGISTERED',
  DEALER: 'BUSINESS',
  IMPORTER: 'IMPORTER',
  PORT: 'BUSINESS',
  OTHER: 'BUSINESS',
};

const INTENT_BY_CATEGORY: Readonly<Record<BuyerCategory, Intent>> = {
  INDIVIDUAL: 'PERSONAL',
  DEALER: 'BUSINESS',
  IMPORTER: 'IMPORTER',
  PORT: 'BUSINESS',
  OTHER: 'BUSINESS',
};

function session(user: BuyerAccount, isNew = false) {
  return {
    user: { ...user, isNew },
    accessExpiresAt: '2026-12-25T11:00:00.000Z',
    refreshExpiresAt: '2027-01-24T11:00:00.000Z',
  };
}

function freshAccount(): BuyerAccount {
  return {
    ...ACCOUNT,
    firstName: 'Ama',
    lastName: 'Mensah',
    name: 'Ama Mensah',
    email: 'ama@example.com',
    phone: '+233241234567',
    accountType: 'REGISTERED',
    category: null,
    kycStatus: 'NOT_STARTED',
    kycLevel: 0,
    intent: null,
    hasPassword: true,
  };
}

function initialState(account: BuyerAccount): OnboardingFixture {
  return {
    accountType: account.accountType,
    category: account.category,
    intent: account.intent,
    level: 'REGISTERED',
    kycStatus: account.kycStatus,
    kycLevel: account.kycLevel,
    kycNote: null,
    bio: {
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
      phone: account.phone,
    },
    hasAccountType: false,
    hasBio: Boolean(account.firstName && account.lastName && account.email && account.phone),
    hasKyc: false,
    nextStep: 'ACCOUNT_TYPE',
    complete: false,
    submittedAt: null,
    reviewedAt: null,
  };
}

/**
 * Mocks the buyer auth + onboarding surface behind the API contract. Registering
 * fills the bio from the submitted details, so (as on the real API) the wizard
 * moves straight from account type to KYC.
 */
async function mockBuyerFlow(page: Page) {
  let account = freshAccount();
  let state = initialState(account);
  const registrations: Record<string, unknown>[] = [];
  const passwordLogins: Record<string, unknown>[] = [];

  // The real API sets the readable `rcc_session=1` hint cookie with the HttpOnly
  // session cookies on every sign-in; mocked responses have to mirror that.
  async function setHintCookie() {
    await page.context().addCookies([{ name: 'rcc_session', value: '1', url: BASE_URL }]);
  }

  await page.route(REGISTER, async (route) => {
    await setHintCookie();
    const body = route.request().postDataJSON() as Record<string, string>;
    registrations.push(body);
    account = {
      ...account,
      firstName: body.firstName ?? account.firstName,
      lastName: body.lastName ?? account.lastName,
      name: `${body.firstName ?? ''} ${body.lastName ?? ''}`.trim(),
      email: body.email ?? account.email,
      phone: body.phone ?? account.phone,
    };
    state = {
      ...state,
      bio: {
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
        phone: account.phone,
      },
      hasBio: true,
    };
    return json(route, session(account, true), 201);
  });
  await page.route(PASSWORD_LOGIN, async (route) => {
    const body = route.request().postDataJSON() as Record<string, string>;
    passwordLogins.push(body);
    if (body.password !== 'Secret123') {
      return apiError(
        route,
        401,
        'That email address and password do not match. Check them, or sign in with a one-time code.',
        'INVALID_CREDENTIALS',
      );
    }
    await setHintCookie();
    return json(route, session(account));
  });
  await page.route(AUTH_ME, (route) => {
    if (route.request().method() === 'PATCH') {
      const body = route.request().postDataJSON() as Partial<BuyerAccount>;
      account = { ...account, ...body };
      return json(route, account);
    }
    return json(route, account);
  });
  await page.route(ONBOARDING, (route) => json(route, state));
  await page.route(CATEGORY, (route) => {
    const body = route.request().postDataJSON() as { category: BuyerCategory };
    const accountType = ACCOUNT_TYPE_BY_CATEGORY[body.category];
    const kycStatus: BuyerAccount['kycStatus'] =
      state.kycStatus === 'NOT_STARTED' ? 'IN_PROGRESS' : account.kycStatus;
    account = { ...account, category: body.category, accountType, intent: INTENT_BY_CATEGORY[body.category], kycStatus, kycLevel: 1 };
    state = {
      ...state,
      accountType,
      category: body.category,
      intent: account.intent,
      kycStatus,
      kycLevel: 1,
      hasAccountType: true,
      nextStep: 'KYC',
    };
    return json(route, state);
  });
  await page.route(KYC, (route) => {
    state = {
      ...state,
      hasKyc: true,
      kycStatus: 'PENDING_REVIEW',
      kycLevel: 2,
      nextStep: 'REVIEW',
      submittedAt: '2026-12-25T10:00:00.000Z',
    };
    account = { ...account, kycStatus: 'PENDING_REVIEW', kycLevel: 2 };
    return json(route, state);
  });
  await page.route(ORDERS, (route) => json(route, { orders: [] }));

  return { registrations, passwordLogins };
}

test('password registration walks a buyer through onboarding into the workspace', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const flow = await mockBuyerFlow(page);

  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Create your buyer account', level: 1 })).toBeVisible();
  await capture(page, 'register-desktop');

  await page.getByLabel('First name').fill('Ama');
  await page.getByLabel('Last name').fill('Mensah');
  await page.getByLabel('Email address').fill('ama@example.com');
  await page.getByLabel('Phone number').fill('024 123 4567');
  await page.getByLabel('Password', { exact: true }).fill('Secret123');
  await page.getByRole('button', { name: 'Create my account' }).click();

  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(
    page.getByRole('heading', { name: 'Finish setting up your account.', level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Who are you checking vehicles for?', level: 2 }),
  ).toBeVisible();
  await expect(page.locator('.onboarding-steps li[aria-current="step"]')).toContainText(
    'Category',
  );
  await expect(page.locator('.kyc-status-strip')).toContainText('Not started');
  await capture(page, 'onboarding-category-desktop');

  expect(flow.registrations).toHaveLength(1);
  expect(flow.registrations[0]).toMatchObject({
    firstName: 'Ama',
    lastName: 'Mensah',
    email: 'ama@example.com',
    phone: '024 123 4567',
    password: 'Secret123',
  });

  await page.getByRole('button', { name: /Individual/ }).click();
  const individualIdentityHeading = page.getByRole('heading', { name: 'Identity check', level: 2 });
  await expect(individualIdentityHeading).toBeVisible();
  await expect(individualIdentityHeading).toBeFocused();
  await expect(page.getByRole('group', { name: 'Personal identity' })).toBeVisible();
  await expect(page.locator('.kyc-status-strip')).toContainText('In progress');
  const individualDocuments = page.locator('.documents-panel');
  await expect(individualDocuments).toContainText(
    'Documents to have ready for Individual accounts',
  );
  await expect(individualDocuments.locator('.document-list')).toBeHidden();
  await expect(page.getByLabel('Business name')).toHaveCount(0);
  await capture(page, 'onboarding-kyc-desktop');
  await individualDocuments.locator('summary').click();
  await expect(individualDocuments.locator('.document-list')).toBeVisible();

  await page.getByLabel('Date of birth').fill('1990-05-12');
  await page.getByLabel('Document number').fill('GHA-123456789-0');
  await page.getByLabel('Street address').fill('12 Oxford Street');
  await page.getByLabel('City or town').fill('Accra');
  await page.getByLabel('Region').selectOption('ashanti');
  await page.getByRole('button', { name: 'Submit for review' }).click();

  await expect(page.getByRole('heading', { name: /Your details are with our team\./ })).toBeVisible();
  const summary = page.locator('.onboarding-summary');
  await expect(summary).toContainText('Individual');
  await expect(summary).toContainText('Pending review');
  await expect(summary).toContainText('Level 2 — standard checks');
  await capture(page, 'onboarding-review-desktop');

  await page.getByRole('link', { name: 'Open my workspace' }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Identity check pending review/ })).toBeVisible();
  await capture(page, 'account-dashboard-desktop');
});

test('business onboarding asks for business details and fits 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockBuyerFlow(page);

  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Create your buyer account', level: 1 })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'register-360');

  await page.getByLabel('First name').fill('Ama');
  await page.getByLabel('Last name').fill('Mensah');
  await page.getByLabel('Email address').fill('ama@example.com');
  await page.getByLabel('Phone number').fill('024 123 4567');
  await page.getByLabel('Password', { exact: true }).fill('Secret123');
  await page.getByRole('button', { name: 'Create my account' }).click();

  await expect(
    page.getByRole('heading', { name: 'Who are you checking vehicles for?', level: 2 }),
  ).toBeVisible();
  await capture(page, 'onboarding-category-360');

  await page.getByRole('button', { name: /Dealer/ }).click();
  const dealerIdentityHeading = page.getByRole('heading', { name: 'Identity check', level: 2 });
  await expect(dealerIdentityHeading).toBeVisible();
  await expect(dealerIdentityHeading).toBeFocused();
  const dealerDocuments = page.locator('.documents-panel');
  await expect(dealerDocuments).toContainText(
    'Documents to have ready for Dealer accounts',
  );
  await expect(dealerDocuments.locator('.document-list')).toBeHidden();
  await expectNoOverflow(page);
  await capture(page, 'onboarding-kyc-360');
  await dealerDocuments.locator('summary').click();
  await expect(dealerDocuments.locator('.document-list')).toBeVisible();
  await expect(dealerDocuments).toContainText('Dealer licence');

  await page.getByLabel('Date of birth').fill('1988-03-04');
  await page.getByLabel('Document number').fill('GHA-987654321-0');
  await page.getByLabel('Street address').fill('4 Adum Road');
  await page.getByLabel('City or town').fill('Kumasi');
  await page.getByLabel('Region').selectOption('ashanti');
  await page.getByLabel('Business name').fill('Mensah Motors');
  await page.getByLabel('Business registration number').fill('CS-123456789');
  await page.getByRole('button', { name: 'Submit for review' }).click();

  await expect(page.getByRole('heading', { name: /Your details are with our team\./ })).toBeVisible();
  await expect(page.locator('.onboarding-summary')).toContainText('Dealer');
  await capture(page, 'onboarding-review-360');

  await page.getByRole('link', { name: 'Open my workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();
  await capture(page, 'account-dashboard-360');
});

test('the login page signs in with a password and refuses a wrong one', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const flow = await mockBuyerFlow(page);

  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to your account', level: 1 })).toBeVisible();
  await page.getByLabel('Email address').fill('ama@example.com');
  await page.getByLabel('Password', { exact: true }).fill('WrongPass1');
  await page.getByRole('button', { name: 'Sign in with password' }).click();
  await expect(page.locator('p.form-error')).toContainText(
    'That email address and password do not match. Check them, or sign in with a one-time code.',
  );

  await page.getByLabel('Password', { exact: true }).fill('Secret123');
  await page.getByRole('button', { name: 'Sign in with password' }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();
  await expect(page.getByText(/No orders yet/)).toBeVisible();
  expect(flow.passwordLogins).toEqual([
    { contact: 'ama@example.com', password: 'WrongPass1' },
    { contact: 'ama@example.com', password: 'Secret123' },
  ]);
});
