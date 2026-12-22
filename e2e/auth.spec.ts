import { expect, test, type Page } from '@playwright/test';
import { ACCOUNT, apiError, capture, expectNoOverflow, json } from './helpers';

const POST_REQUEST = /\/api\/v1\/auth\/otp\/request$/;
const POST_VERIFY = /\/api\/v1\/auth\/otp\/verify$/;
const AUTH_ME = /\/api\/v1\/auth\/me$/;
const POST_REFRESH = /\/api\/v1\/auth\/refresh$/;
const POST_LOGOUT = /\/api\/v1\/auth\/logout$/;

function session(overrides: Record<string, unknown> = {}) {
  return {
    user: { ...ACCOUNT, ...overrides, isNew: false },
    accessExpiresAt: '2026-12-22T13:00:00.000Z',
    refreshExpiresAt: '2027-01-21T13:00:00.000Z',
  };
}

async function mockAuth(page: Page) {
  let account: Record<string, unknown> = { ...ACCOUNT };
  await page.route(POST_REQUEST, (route) => {
    const body = route.request().postDataJSON() as { channel: 'sms' | 'email'; contact: string };
    return json(route, {
      channel: body.channel,
      contactHint: body.channel === 'email' ? 'a***@example.com' : '+233 •• ••• 0000',
      expiresInSeconds: 300,
      resendAfterSeconds: 30,
      attemptsAllowed: 5,
      devCode: '123456',
    });
  });
  await page.route(POST_VERIFY, (route) => {
    const body = route.request().postDataJSON() as { channel: 'sms' | 'email'; code: string };
    if (body.code !== '123456') {
      return apiError(route, 401, 'That code is not correct. Please check it and try again.', 'OTP_INVALID');
    }
    return json(route, session(body.channel === 'sms' ? { phone: '+233200000000' } : {}));
  });
  await page.route(AUTH_ME, (route) => {
    if (route.request().method() === 'PATCH') {
      const body = route.request().postDataJSON() as { name?: string; intent?: string };
      account = { ...account, ...body };
      return json(route, account);
    }
    return json(route, account);
  });
  await page.route(POST_LOGOUT, (route) => route.fulfill({ status: 204, body: '' }));
}

test('wrong code, then email sign-in, profile save and sign out', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mockAuth(page);
  await page.goto('/login');

  await expect(page.getByRole('heading', { name: 'One secure sign-in. A clearer view.' })).toBeVisible();
  await page.getByRole('button', { name: 'Email', exact: true }).click();
  await page.getByLabel('Email address').fill('ama@example.com');
  await page.getByRole('button', { name: 'Send my secure code' }).click();

  await expect(page.getByTestId('mock-code')).toContainText('123456');
  await expect(page.getByRole('heading', { name: 'Enter your six-digit code' })).toBeVisible();
  await capture(page, 'login-otp-desktop');

  await page.getByLabel('One-time code').fill('000000');
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page.locator('.form-error')).toHaveText(
    'That code is not correct. Please check it and try again.',
  );

  await page.getByRole('button', { name: 'Use this code' }).click();
  await expect(page.getByLabel('One-time code')).toHaveValue('123456');
  await page.getByRole('button', { name: 'Verify and continue' }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: 'Hello, Ama.', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'My account' })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'account-desktop');

  await page.getByLabel('Full name').fill('Ama Mensah');
  await page.getByLabel('How will you use Real Chassis Check?').selectOption('BUSINESS');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('status')).toContainText('Profile saved.');
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Log in' }).first()).toBeVisible();
});

test('SMS sign-in fits 360 px and the mobile menu opens on the login page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockAuth(page);
  await page.goto('/login');

  await expectNoOverflow(page);
  await capture(page, 'login-360');

  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('link', { name: 'For businesses' })).toBeVisible();
  await page.getByRole('button', { name: 'Close navigation' }).click();

  await expect(page.getByRole('button', { name: 'SMS', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('Phone number').fill('+233 20 000 0000');
  await page.getByRole('button', { name: 'Send my secure code' }).click();
  await expect(page.getByTestId('mock-code')).toContainText('Development code: 123456');
  await page.getByRole('button', { name: 'Use this code' }).click();
  await page.getByRole('button', { name: 'Verify and continue' }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: 'Hello, Ama.', level: 1 })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'account-360');
});

test('account page prompts signed-out visitors to log in', async ({ page }) => {
  await page.route(AUTH_ME, (route) =>
    apiError(route, 401, 'You need to sign in to continue.', 'UNAUTHENTICATED'),
  );
  await page.route(POST_REFRESH, (route) =>
    apiError(route, 401, 'Your session has expired.', 'UNAUTHENTICATED'),
  );

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/account');
  await expect(
    page.getByRole('heading', { name: 'Sign in to open your account.', level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Log in or create an account' })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'account-signed-out-360');
});
