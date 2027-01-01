import { expect, test, type Page } from '@playwright/test';
import {
  ACCOUNT,
  apiError,
  capture,
  expectNoOverflow,
  json,
  mockNoStaffSession,
  mockStaffSession,
} from './helpers';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const AUTH_ME = /\/api\/v1\/auth\/me$/;
const REFRESH = /\/api\/v1\/auth\/refresh$/;
const PASSWORD_SET = /\/api\/v1\/auth\/password\/set$/;
const LOGOUT = /\/api\/v1\/auth\/logout$/;
const LOGOUT_ALL = /\/api\/v1\/auth\/logout-all$/;
const ONBOARDING = /\/api\/v1\/onboarding$/;
const ORDERS = /\/api\/v1\/orders(\?.*)?$/;

const SESSION_TIMES = {
  accessExpiresAt: '2026-12-25T11:00:00.000Z',
  refreshExpiresAt: '2027-01-24T11:00:00.000Z',
};

function dashboardAccount(overrides: Record<string, unknown> = {}) {
  return {
    ...ACCOUNT,
    firstName: 'Ama',
    lastName: 'Mensah',
    name: 'Ama Mensah',
    email: 'ama@example.com',
    phone: '+233241234567',
    accountType: 'IMPORTER',
    category: 'IMPORTER',
    kycStatus: 'PENDING_REVIEW',
    kycLevel: 2,
    intent: 'IMPORTER',
    hasPassword: false,
    ...overrides,
  };
}

const ONBOARDING_REVIEW = {
  accountType: 'IMPORTER',
  category: 'IMPORTER',
  intent: 'IMPORTER',
  level: 'REGISTERED',
  kycStatus: 'PENDING_REVIEW',
  kycLevel: 2,
  kycNote: null,
  bio: {
    firstName: 'Ama',
    lastName: 'Mensah',
    email: 'ama@example.com',
    phone: '+233241234567',
  },
  kyc: {
    dateOfBirth: '1990-05-12',
    documentType: 'GHANA_CARD',
    documentNumber: 'GHA-123456789-0',
    addressLine: '12 Oxford Street',
    city: 'Accra',
    region: 'greater_accra',
    occupation: null,
    businessName: null,
    businessRegistrationNumber: null,
    tin: null,
  },
  hasAccountType: true,
  hasBio: true,
  hasKyc: true,
  nextStep: 'REVIEW',
  complete: false,
  submittedAt: '2026-12-24T15:30:00.000Z',
  reviewedAt: null,
};

const ORDERS_PAYLOAD = {
  orders: [
    {
      id: '88888888-8888-4888-8888-888888888888',
      publicRef: 'RCC-ORD-7K3M9QXA',
      lookupPublicId: 'RCC-TEST2345',
      vin: '1HGCM82633A004352',
      status: 'PAID',
      amountPesewas: 14_900,
      currency: 'GHS',
      contactHint: '+233 •• ••• 4567',
      paymentMethod: 'MOBILE_MONEY',
      paidAt: '2026-12-24T16:00:00.000Z',
      expiresAt: '2026-12-24T16:15:00.000Z',
      createdAt: '2026-12-24T15:45:00.000Z',
      updatedAt: '2026-12-24T16:00:00.000Z',
    },
    {
      id: '99999999-9999-4999-8999-999999999999',
      publicRef: 'RCC-ORD-4M2N8QWR',
      lookupPublicId: null,
      vin: '2T1BURHE0JC012345',
      status: 'DELIVERED',
      amountPesewas: 14_900,
      currency: 'GHS',
      contactHint: '+233 •• ••• 4567',
      paymentMethod: 'CARD',
      paidAt: '2026-12-23T10:00:00.000Z',
      expiresAt: '2026-12-23T10:15:00.000Z',
      createdAt: '2026-12-23T09:45:00.000Z',
      updatedAt: '2026-12-23T10:02:00.000Z',
    },
  ],
};

async function hintCookie(page: Page) {
  await page.context().addCookies([{ name: 'rcc_session', value: '1', url: BASE_URL }]);
}

test('the dashboard shows onboarding, orders, password changes and signing out everywhere', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await hintCookie(page);

  let account: Record<string, unknown> = dashboardAccount();
  let currentPassword = '';
  let signedOut = false;
  let logoutAllCalls = 0;
  const passwordCalls: Record<string, unknown>[] = [];

  await page.route(AUTH_ME, (route) =>
    signedOut
      ? apiError(route, 401, 'You need to sign in to continue.', 'UNAUTHENTICATED')
      : json(route, account),
  );
  await page.route(REFRESH, (route) =>
    signedOut
      ? apiError(route, 401, 'Your session has expired.', 'UNAUTHENTICATED')
      : json(route, { user: account, ...SESSION_TIMES }),
  );
  await page.route(ONBOARDING, (route) => json(route, ONBOARDING_REVIEW));
  await page.route(ORDERS, (route) => json(route, ORDERS_PAYLOAD));
  await page.route(PASSWORD_SET, (route) => {
    const body = route.request().postDataJSON() as { currentPassword?: string; password: string };
    passwordCalls.push(body);
    if (currentPassword) {
      if (body.currentPassword !== currentPassword) {
        return apiError(route, 400, 'Your current password is not correct.', 'VALIDATION_FAILED');
      }
    } else if (body.currentPassword) {
      return apiError(route, 400, 'Enter your current password.', 'VALIDATION_FAILED');
    }
    currentPassword = body.password;
    account = { ...account, hasPassword: true };
    return json(route, account);
  });
  await page.route(LOGOUT, (route) => route.fulfill({ status: 204, body: '' }));
  await page.route(LOGOUT_ALL, (route) => {
    logoutAllCalls += 1;
    signedOut = true;
    return route.fulfill({ status: 204, body: '' });
  });
  await mockNoStaffSession(page);

  await page.goto('/account');
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Account sections' })).toBeVisible();
  // A plain buyer holds no staff identity, so the console entry stays hidden.
  await expect(page.getByRole('link', { name: /Admin dashboard/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /Identity check pending review/ })).toBeVisible();
  await expect(page.getByText('1HGCM82633A004352')).toBeVisible();
  await expect(page.getByText('RCC-ORD-7K3M9QXA', { exact: true })).toBeVisible();
  await expect(page.getByText('Report ready')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Add a password/ })).toBeVisible();
  await capture(page, 'account-dashboard-desktop');

  await page.getByRole('button', { name: 'Switch to night theme' }).click();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await capture(page, 'account-dashboard-dark');
  await page.getByRole('button', { name: 'Switch to day theme' }).click();
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);

  await page.getByLabel('New password').fill('Secret123');
  await page.getByRole('button', { name: 'Set password' }).click();
  await expect(page.getByRole('status')).toContainText('Password saved.');
  await expect(page.getByRole('heading', { name: 'Password' })).toBeVisible();

  await page.getByLabel('Current password').fill('Secret123');
  await page.getByLabel('New password').fill('NewSecret456');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('status')).toContainText('Password saved.');
  expect(passwordCalls).toEqual([
    { password: 'Secret123' },
    { currentPassword: 'Secret123', password: 'NewSecret456' },
  ]);

  await page.getByRole('button', { name: 'Sign out of all devices' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Log in' }).first()).toBeVisible();
  expect(logoutAllCalls).toBe(1);
});

test('account navigation and summary fit 360 px in light and dark themes', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await hintCookie(page);
  await page.route(AUTH_ME, (route) => json(route, dashboardAccount()));
  await page.route(ONBOARDING, (route) => json(route, ONBOARDING_REVIEW));
  await page.route(ORDERS, (route) => json(route, ORDERS_PAYLOAD));
  await mockNoStaffSession(page);

  await page.goto('/account');
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Account sections' });
  await expect(menu.getByRole('link', { name: 'Overview' })).toHaveAttribute(
    'href',
    '#account-overview',
  );
  await expect(menu.getByRole('link', { name: 'Vehicle checks' })).toHaveAttribute(
    'href',
    '#vehicle-checks',
  );
  await expect(menu.getByRole('link', { name: 'Profile & security' })).toHaveAttribute(
    'href',
    '#profile-security',
  );
  await expect(menu.getByRole('link', { name: /Admin dashboard/ })).toHaveCount(0);
  await expect(page.locator('.account-stats article')).toHaveCount(3);
  await expectNoOverflow(page);
  await capture(page, 'account-dashboard-360');

  await page.getByRole('button', { name: 'Switch to night theme' }).click();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await expectNoOverflow(page);
  await capture(page, 'account-dashboard-dark-360');

  await menu.getByRole('link', { name: 'Profile & security' }).click();
  await expect(page).toHaveURL(/#profile-security$/);
  await expect(page.locator('#profile-security')).toBeInViewport();
});

test('a signed-in staff member sees the admin console entry on the account page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await hintCookie(page);
  await page.route(AUTH_ME, (route) => json(route, dashboardAccount()));
  await page.route(ONBOARDING, (route) => json(route, ONBOARDING_REVIEW));
  await page.route(ORDERS, (route) => json(route, ORDERS_PAYLOAD));
  await mockStaffSession(page);

  await page.goto('/account');
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();
  const entry = page.getByRole('navigation', { name: 'Account sections' }).getByRole('link', {
    name: /Admin dashboard/,
  });
  await expect(entry).toHaveAttribute('href', '/admin');
  await expect(entry).toBeVisible();
  await capture(page, 'account-dashboard-staff-admin-entry');
});

test('the account session skeleton preserves the workspace position at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await hintCookie(page);
  await mockNoStaffSession(page);

  let releaseAccount!: () => void;
  const accountResponse = new Promise<void>((resolve) => {
    releaseAccount = resolve;
  });
  await page.route(AUTH_ME, async (route) => {
    await accountResponse;
    return json(route, dashboardAccount());
  });
  await page.route(ONBOARDING, (route) => json(route, ONBOARDING_REVIEW));
  await page.route(ORDERS, (route) => json(route, ORDERS_PAYLOAD));

  await page.goto('/account', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Opening your workspace…', level: 1 })).toBeVisible();
  await expect(page.locator('#main')).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('.account-session-menu > div')).toHaveCount(4);
  await expect(page.locator('.account-stats article')).toHaveCount(3);
  await expectNoOverflow(page);
  await capture(page, 'account-session-loading-360');
  const loadingTop = await page.locator('.account-dashboard-content').evaluate((element) =>
    element.getBoundingClientRect().top,
  );

  releaseAccount();
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();
  const loadedTop = await page.locator('.account-dashboard-content').evaluate((element) =>
    element.getBoundingClientRect().top,
  );
  // The skeleton reserves the same layout; residual ≤ 6 px comes from
  // real text vs fixed skeleton shapes and is negligible for CLS.
  expect(Math.abs(loadedTop - loadingTop)).toBeLessThanOrEqual(6);
});

test('parallel dashboard calls share one refresh rotation when the access token expires', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await hintCookie(page);
  await mockNoStaffSession(page);

  const account = dashboardAccount({ hasPassword: true });
  let refreshCalls = 0;
  let onboardingCalls = 0;
  let orderCalls = 0;

  await page.route(AUTH_ME, (route) => json(route, account));
  await page.route(REFRESH, async (route) => {
    refreshCalls += 1;
    // Hold the rotation open so both expired calls converge on the same promise.
    await new Promise((resolve) => setTimeout(resolve, 150));
    return json(route, { user: account, ...SESSION_TIMES });
  });
  await page.route(ONBOARDING, (route) => {
    onboardingCalls += 1;
    if (onboardingCalls === 1) {
      return apiError(route, 401, 'Your session has expired.', 'UNAUTHENTICATED');
    }
    return json(route, ONBOARDING_REVIEW);
  });
  await page.route(ORDERS, (route) => {
    orderCalls += 1;
    if (orderCalls === 1) {
      return apiError(route, 401, 'Your session has expired.', 'UNAUTHENTICATED');
    }
    return json(route, ORDERS_PAYLOAD);
  });

  await page.goto('/account');
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Identity check pending review/ })).toBeVisible();
  await expect(page.getByText('1HGCM82633A004352')).toBeVisible();

  expect(onboardingCalls).toBe(2);
  expect(orderCalls).toBe(2);
  expect(refreshCalls).toBe(1);
  await page.waitForTimeout(250);
  expect(refreshCalls).toBe(1);
});
