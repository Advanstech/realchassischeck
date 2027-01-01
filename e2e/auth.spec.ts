import { expect, test, type Page } from '@playwright/test';
import { ACCOUNT, apiError, capture, expectNoOverflow, json, mockNoStaffSession } from './helpers';

const POST_REQUEST = /\/api\/v1\/auth\/otp\/request$/;
const POST_VERIFY = /\/api\/v1\/auth\/otp\/verify$/;
const POST_PASSWORD_LOGIN = /\/api\/v1\/auth\/password\/login$/;
const AUTH_ME = /\/api\/v1\/auth\/me$/;
const POST_LOGOUT = /\/api\/v1\/auth\/logout$/;

function session(overrides: Record<string, unknown> = {}) {
  return {
    user: { ...ACCOUNT, ...overrides, isNew: false },
    accessExpiresAt: '2026-12-22T13:00:00.000Z',
    refreshExpiresAt: '2027-01-21T13:00:00.000Z',
  };
}

function channelOf(contact: string): 'sms' | 'email' {
  return contact.includes('@') ? 'email' : 'sms';
}

async function fillPin(page: Page, code: string) {
  for (const [index, digit] of code.split('').entries()) {
    await page.getByLabel(`Digit ${index + 1} of 6`).fill(digit);
  }
}

async function mockAuth(page: Page) {
  let account: Record<string, unknown> = { ...ACCOUNT };
  const requests: { contact: string }[] = [];
  await page.route(POST_REQUEST, (route) => {
    const body = route.request().postDataJSON() as { contact: string };
    requests.push({ contact: body.contact });
    const channel = channelOf(body.contact);
    return json(route, {
      channel,
      contactHint: channel === 'email' ? 'a***@example.com' : '+233 *** 000',
      expiresInSeconds: 300,
      resendAfterSeconds: 30,
      attemptsAllowed: 5,
      devCode: '123456',
    });
  });
  await page.route(POST_VERIFY, (route) => {
    const body = route.request().postDataJSON() as { contact: string; code: string };
    if (body.code !== '123456') {
      return apiError(route, 401, 'That code is not correct. Please check it and try again.', 'OTP_INVALID');
    }
    return json(
      route,
      session(channelOf(body.contact) === 'sms' ? { phone: '+233200000000' } : {}),
    );
  });
  await page.route(AUTH_ME, (route) => {
    if (route.request().method() === 'PATCH') {
      const body = route.request().postDataJSON() as { name?: string; language?: string };
      account = { ...account, ...body };
      return json(route, account);
    }
    return json(route, account);
  });
  await page.route(POST_LOGOUT, (route) => route.fulfill({ status: 204, body: '' }));
  await mockNoStaffSession(page);
  return { requests };
}

for (const [path, name] of [
  ['/login', 'login'],
  ['/register', 'register'],
] as const) {
  test(`${name} uses the standalone logo shell with the brand panel beside the form`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(path);

    await expect(page.locator('.site-header')).toHaveCount(0);
    await expect(page.locator('.auth-topbar .brand-logo')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to website' })).toHaveAttribute('href', '/');
    await expect(page.locator('.auth-journey')).toHaveCount(0);

    const intro = await page.locator('.auth-intro').boundingBox();
    const card = await page.locator('.auth-card').boundingBox();
    if (!intro || !card) throw new Error('Auth layout is not visible');
    expect(card.x).toBeGreaterThan(intro.x + intro.width - 1);
    await expectNoOverflow(page);
    await capture(page, `${name}-standalone-desktop`, false, false);
  });

  test(`${name} mobile keeps the form first under the logo bar`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);

    await expect(page.locator('.site-header')).toHaveCount(0);
    await expect(page.locator('.auth-topbar .brand-logo')).toBeVisible();
    const cardTop = await page
      .locator('.auth-card')
      .evaluate((element) => element.getBoundingClientRect().top);
    const introTop = await page
      .locator('.auth-intro')
      .evaluate((element) => element.getBoundingClientRect().top);
    expect(cardTop).toBeLessThan(introTop);
    const logoBox = await page.locator('.auth-topbar .brand-logo').boundingBox();
    const guestBox = await page.getByRole('link', { name: 'Back to website' }).boundingBox();
    if (!logoBox || !guestBox) throw new Error('Auth top bar is not visible');
    expect(guestBox.x).toBeGreaterThanOrEqual(logoBox.x + logoBox.width);
    await expectNoOverflow(page);
    await capture(page, `${name}-standalone-360`);
  });
}

test('auth panels and the theme toggle work without the site header', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/login');

  await expect(page.locator('.auth-panel')).toHaveCSS('animation-name', 'none');
  const progressContent = await page
    .locator('.auth-intro')
    .evaluate((element) => getComputedStyle(element, '::after').content);
  expect(progressContent).toBe('none');

  await page.getByRole('button', { name: 'Switch to night theme' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Switch to day theme' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});

test('register password checks in real time and reveals on click', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/register');
  const password = page.locator('#register-password');

  await expect(page.locator('.password-check')).toHaveCount(0);
  await password.click();
  await expect(page.locator('.password-check')).toBeVisible();

  await password.fill('abc');
  await expect(page.locator('.password-check-status')).toHaveText('1 of 3 requirements met.');
  await expect(page.locator('.password-check')).toHaveAttribute('data-strength', 'weak');

  await password.fill('secret123');
  await expect(page.locator('.password-check-status')).toHaveText('Password looks good.');
  await expect(page.locator('.password-check')).toHaveAttribute('data-strength', 'strong');
  await expect(page.locator('.password-check-rules li[data-met="true"]')).toHaveCount(3);

  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await capture(page, 'register-password-check-desktop', false, false);
});

test('code sign-in: wrong code, then email code, profile save and sign out', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const auth = await mockAuth(page);
  await page.goto('/login');

  await expect(page.locator('.auth-display')).toContainText('One secure sign-in.');
  await expect(page.locator('.auth-display')).toContainText('A clearer view.');
  // Password is the default: email address and password first.
  await expect(page.getByRole('heading', { name: 'Sign in to your account', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  const passwordInput = page.locator('#auth-password');
  await expect(passwordInput).toBeVisible();
  await expect(passwordInput).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(passwordInput).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(passwordInput).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Sign in with a 6-digit code instead' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in with a code', level: 1 })).toBeFocused();
  await page.getByLabel('Email address or phone number').fill('ama@example.com');
  await page.getByRole('button', { name: 'Send me a 6-digit code' }).click();

  await expect(page.getByTestId('mock-code')).toContainText('123456');
  await expect(page.getByRole('heading', { name: 'Enter your 6-digit code' })).toBeVisible();
  await expect(page.getByLabel('Digit 1 of 6')).toBeFocused();
  await expect(page.locator('.auth-card')).toContainText('We sent a 6-digit code to a***@example.com');
  await expect(page.locator('.code-notice')).toContainText('Check your inbox and spam folder.');
  await expect(page.getByRole('button', { name: /Resend code in \d+s/ })).toBeDisabled();
  await capture(page, 'login-otp-desktop');

  await fillPin(page, '000000');
  await page.getByRole('button', { name: 'Verify & sign in' }).click();
  await expect(page.locator('.form-error')).toHaveText(
    'That code is not correct. Please check it and try again.',
  );

  await page.getByRole('button', { name: 'Use this code' }).click();
  await expect(page.getByLabel('Digit 1 of 6')).toHaveValue('1');
  await expect(page.getByLabel('Digit 6 of 6')).toHaveValue('6');
  await page.getByRole('button', { name: 'Verify & sign in' }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: 'Hello, Ama.', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'My account' })).toBeVisible();
  expect(auth.requests).toEqual([{ contact: 'ama@example.com' }]);
  await expectNoOverflow(page);
  await capture(page, 'account-desktop');

  await page.getByLabel('Full name').fill('Ama Mensah');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('status')).toContainText('Profile saved.');
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Log in' }).first()).toBeVisible();
});

test('password sign-in shows loading feedback until the workspace opens', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mockAuth(page);
  await page.route(POST_PASSWORD_LOGIN, (route) => json(route, session()));
  // Hold the post-sign-in navigation open so the in-between state is observable.
  let releaseNavigation!: () => void;
  const navigation = new Promise<void>((resolve) => {
    releaseNavigation = resolve;
  });
  await page.route(/\/account(\?.*)?$/, async (route) => {
    await navigation;
    await route.fallback();
  });
  await page.goto('/login');

  await page.getByLabel('Email address').fill('ama@example.com');
  await page.locator('#auth-password').fill('Secret123');
  await page.getByRole('button', { name: 'Sign in with password' }).click();

  await expect(page.getByRole('status')).toContainText('Signed in. Opening your workspace…');
  await expect(page.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
  await expect(page.locator('#auth-contact')).toBeDisabled();
  await expect(page.locator('form[aria-busy="true"]')).toHaveCount(1);
  await expectNoOverflow(page);
  await capture(page, 'login-signing-in-desktop', false, false);

  releaseNavigation();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: 'Hello, Ama.', level: 1 })).toBeVisible();
});

test('SMS code sign-in fits 360 px inside the standalone login shell', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const auth = await mockAuth(page);
  await page.goto('/login');

  await expectNoOverflow(page);
  await expect(page.locator('#auth-contact')).toHaveCSS('font-size', '16px');
  const cardTop = await page.locator('.auth-card').evaluate((element) => element.getBoundingClientRect().top);
  const introTop = await page.locator('.auth-intro').evaluate((element) => element.getBoundingClientRect().top);
  expect(cardTop).toBeLessThan(introTop);
  await capture(page, 'login-360');

  await expect(page.locator('.site-header')).toHaveCount(0);
  await expect(page.locator('.auth-topbar .brand-logo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Sign in with a 6-digit code instead' }).click();
  await page.getByLabel('Email address or phone number').fill('020 000 0000');
  await page.getByRole('button', { name: 'Send me a 6-digit code' }).click();
  await expect(page.getByRole('heading', { name: 'Enter your 6-digit code' })).toBeVisible();
  await expect(page.getByLabel('Digit 1 of 6')).toBeFocused();
  await expect(page.locator('.auth-card')).toContainText('We sent a 6-digit code to +233 *** 000');
  await expect(page.locator('.code-notice')).toContainText('Check your messages.');
  await expect(page.getByTestId('mock-code')).toContainText('Development code: 123456');
  await expectNoOverflow(page);
  await capture(page, 'login-otp-360');
  expect(auth.requests).toEqual([{ contact: '020 000 0000' }]);

  await page.getByRole('button', { name: 'Use this code' }).click();
  await page.getByRole('button', { name: 'Verify & sign in' }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: 'Hello, Ama.', level: 1 })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'account-360');
});

test('account page sends signed-out visitors to sign in and back', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/account');
  await expect(page).toHaveURL(`/login?next=${encodeURIComponent('/account')}`);
  await expect(
    page.getByRole('heading', { name: 'Sign in to your account', level: 1 }),
  ).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'account-signed-out-360');
});

test('header Log in opens sign-in and Get started opens registration', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  const header = page.locator('.site-header');
  await expect(header.getByRole('link', { name: 'Log in', exact: true })).toHaveAttribute(
    'href',
    '/login',
  );
  await expect(header.getByRole('link', { name: /Get started/ })).toHaveAttribute(
    'href',
    '/register',
  );

  await header.getByRole('link', { name: /Get started/ }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByRole('heading', { name: 'Create your buyer account', level: 1 })).toBeVisible();

  await page.goto('/');
  await page.locator('.site-header').getByRole('link', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to your account', level: 1 })).toBeVisible();
});
