import { expect, test, type Page } from '@playwright/test';
import {
  ACCOUNT,
  PREVIEW_PAYLOAD,
  PREVIEW_PUBLIC_ID,
  apiError,
  capture,
  json,
  mockBuyerSession,
} from './helpers';

const ORDER_ID = '0192f3a4-5b6c-7d8e-9f01-23456789abcd';
const ORDER_REF = 'RCC-ORD-7K3M9QXA';
const GATEWAY_ORDER_ID = 'mock-gw-7k3m9qxa';
const VIN = '1HGCM82633A004352';
const PHONE = '024 123 4567';
const EMAIL = 'ama@example.com';

const POST_LOOKUP = /\/api\/v1\/lookups$/;
const GET_PREVIEW = new RegExp(`/api/v1/lookups/${PREVIEW_PUBLIC_ID}$`);
const POST_ORDERS = /\/api\/v1\/orders$/;
const PAY_ORDER = new RegExp(`/api/v1/orders/${ORDER_ID}/pay$`);
const ORDER_STATUS = /\/api\/v1\/orders\/[^/]+\/status$/;
const MOCK_CHECKOUT = `/checkout/mock?order=${GATEWAY_ORDER_ID}&ref=${ORDER_REF}&rccOrder=${ORDER_ID}`;
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const LOGIN_NEXT = /\/api\/v1\/auth\/password\/login$/;
const REFRESH = /\/api\/v1\/auth\/refresh$/;

type OrderStatus =
  | 'CREATED'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_FAILED'
  | 'EXPIRED'
  | 'PAID'
  | 'HELD'
  | 'FULFILLING'
  | 'DELIVERED'
  | 'FAILED'
  | 'REFUNDED'
  | 'CREDITED'
  | 'CANCELLED';

type Method = 'MOBILE_MONEY' | 'CARD';

interface StatusOptions {
  readonly status?: OrderStatus;
  readonly paymentMethod?: Method | null;
  readonly reportReady?: boolean;
  readonly paidAt?: string | null;
}

function orderSummary(status: OrderStatus, paymentMethod: Method | null, paidAt: string | null) {
  return {
    id: ORDER_ID,
    publicRef: ORDER_REF,
    lookupPublicId: PREVIEW_PUBLIC_ID,
    vin: VIN,
    status,
    amountPesewas: 14_900,
    currency: 'GHS',
    contactHint: '+233 •• ••• 4567',
    paymentMethod,
    paidAt,
    expiresAt: '2026-12-25T12:15:00.000Z',
    createdAt: '2026-12-25T12:00:00.000Z',
    updatedAt: '2026-12-25T12:00:00.000Z',
  };
}

function statusPayload(options: StatusOptions = {}) {
  return {
    order: orderSummary(
      options.status ?? 'PAYMENT_PENDING',
      options.paymentMethod === undefined ? 'MOBILE_MONEY' : options.paymentMethod,
      options.paidAt ?? null,
    ),
    payment: null,
    reportReady: options.reportReady ?? false,
  };
}

async function openPreview(page: Page) {
  await page.route(POST_LOOKUP, (route) => json(route, PREVIEW_PAYLOAD, 201));
  await page.route(GET_PREVIEW, (route) => json(route, PREVIEW_PAYLOAD));
  await page.goto(`/preview/${PREVIEW_PUBLIC_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'We found available vehicle records.',
  );
}

async function openCheckoutForm(page: Page) {
  await page.getByRole('button', { name: 'Get the detailed report' }).click();
  await expect(page.getByRole('form', { name: 'Report checkout' })).toBeVisible();
}

function signInUrl(next: string): string {
  return `/login?next=${encodeURIComponent(next)}`;
}

test.describe('checkout on a desktop viewport', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('a signed-in buyer pays with mobile money through the simulated gateway', async ({ page }) => {
    let createCalls = 0;
    let createKey = '';
    let createBody: unknown = null;
    let payBody: unknown = null;
    let statusCalls = 0;

    await mockBuyerSession(page);
    await openPreview(page);
    await page.route(POST_ORDERS, (route) => {
      createCalls += 1;
      createKey = route.request().headers()['idempotency-key'] ?? '';
      createBody = route.request().postDataJSON();
      return json(route, orderSummary('CREATED', null, null), 201);
    });
    await page.route(PAY_ORDER, (route) => {
      payBody = route.request().postDataJSON();
      return json(route, {
        order: orderSummary('PAYMENT_PENDING', 'MOBILE_MONEY', null),
        payment: {
          id: '0192f3a4-5b6c-7d8e-9f02-23456789abcd',
          gateway: 'mock',
          gatewayReference: null,
          gatewayOrderReference: GATEWAY_ORDER_ID,
          status: 'PENDING',
          amountPesewas: 14_900,
          currency: 'GHS',
          checkoutUrl: MOCK_CHECKOUT,
          createdAt: '2026-12-25T12:00:00.000Z',
          updatedAt: '2026-12-25T12:00:00.000Z',
        },
        checkoutUrl: MOCK_CHECKOUT,
      });
    });

    await openCheckoutForm(page);
    await page.getByLabel('Phone number', { exact: true }).fill(PHONE);
    await page.getByLabel('Email address', { exact: true }).fill(EMAIL);
    await page.getByLabel('Name on your mobile money wallet').fill('Ama Mensah');
    await page.getByRole('checkbox', { name: /I agree to be contacted/ }).check();
    await capture(page, 'checkout-form-desktop');

    await page.getByRole('button', { name: 'Pay GH₵149.00' }).click();
    await expect(page).toHaveURL(/\/checkout\/mock\?/);

    expect(createCalls).toBe(1);
    expect(createKey).toMatch(/^[A-Za-z0-9._~-]{8,120}$/);
    expect(createBody).toEqual({
      lookupPublicId: PREVIEW_PUBLIC_ID,
      contactPhone: PHONE,
      contactEmail: EMAIL,
      consent: true,
    });
    expect(payBody).toEqual({ method: 'MOBILE_MONEY', payerName: 'Ama Mensah' });

    await expect(page.getByRole('heading', { name: 'Review your payment' })).toBeVisible();
    await expect(page.getByText(ORDER_REF)).toBeVisible();
    await expect(page.getByText('Test — no money taken')).toBeVisible();
    await capture(page, 'checkout-mock-desktop');

    await page.route(ORDER_STATUS, (route) => {
      statusCalls += 1;
      return json(
        route,
        statusPayload({
          status: 'PAID',
          paymentMethod: 'MOBILE_MONEY',
          reportReady: true,
          paidAt: '2026-12-25T12:01:00.000Z',
        }),
      );
    });
    await page.getByRole('link', { name: 'Pay now' }).click();
    await expect(page).toHaveURL(new RegExp(`/checkout/return\\?order=${ORDER_ID}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Payment confirmed.');
    await expect(
      page.getByText(
        'The payment gateway confirmed your payment and your detailed report is ready in your account.',
      ),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'View your orders' })).toHaveAttribute(
      'href',
      '/account',
    );
    const facts = page.getByRole('list', { name: 'Order summary' });
    await expect(facts).toContainText(ORDER_REF);
    await expect(facts).toContainText('GH₵149.00');
    await expect(facts).toContainText(VIN);
    await expect(facts).toContainText('Mobile money');
    await expect(facts).toContainText('Paid');
    expect(statusCalls).toBeGreaterThanOrEqual(1);
    await capture(page, 'checkout-return-confirmed-desktop');
  });

  test('a pending mobile money payment asks for the prompt and counts down', async ({ page }) => {
    let statusCalls = 0;
    await mockBuyerSession(page);
    await page.route(ORDER_STATUS, (route) => {
      statusCalls += 1;
      return json(
        route,
        statusPayload({ status: 'PAYMENT_PENDING', paymentMethod: 'MOBILE_MONEY' }),
      );
    });

    await page.goto(`/checkout/return?order=${ORDER_ID}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Waiting for your payment…');
    await expect(page.getByText('Approve the payment prompt on your phone.')).toBeVisible();
    await expect(page.getByText('+233 •• ••• 4567')).toBeVisible();
    await expect(page.locator('.checkout-countdown strong')).toHaveText(/\d:\d{2}/);
    const facts = page.getByRole('list', { name: 'Order summary' });
    await expect(facts).toContainText('Mobile money');
    await expect(facts).toContainText('Payment pending');
    await expect(page.getByRole('link', { name: 'Try payment again' })).toHaveAttribute(
      'href',
      `/preview/${PREVIEW_PUBLIC_ID}`,
    );
    await capture(page, 'checkout-return-prompt-desktop');

    // SRS PAY-05: the page keeps asking the API every 3 s while the prompt is open.
    await expect.poll(() => statusCalls, { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
  });

  test('cancelling at the gateway is a notice, never a confirmation', async ({ page }) => {
    await mockBuyerSession(page);
    await page.route(ORDER_STATUS, (route) =>
      json(route, statusPayload({ status: 'PAYMENT_PENDING', paymentMethod: 'MOBILE_MONEY' })),
    );

    await page.goto(`/checkout/return?order=${ORDER_ID}&cancelled=1`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Waiting for your payment…');
    await expect(page.getByText('You cancelled on the payment page')).toBeVisible();
    await expect(page.getByText('Approve the payment prompt on your phone.')).toHaveCount(0);
    await expect(page.getByText('Payment pending')).toBeVisible();
  });
});

test('card retry keeps one order and polls until the gateway confirms', async ({ page }) => {
  let createCalls = 0;
  let payCalls = 0;
  const payBodies: unknown[] = [];
  let statusCalls = 0;

  await mockBuyerSession(page);
  await openPreview(page);
  await page.route(POST_ORDERS, (route) => {
    createCalls += 1;
    return json(route, orderSummary('CREATED', null, null), 201);
  });
  await page.route(PAY_ORDER, (route) => {
    payCalls += 1;
    payBodies.push(route.request().postDataJSON());
    if (payCalls === 1) {
      return apiError(
        route,
        503,
        'The payment service is unavailable. Please try again.',
        'SERVICE_UNAVAILABLE',
      );
    }
    return json(route, {
      order: orderSummary('PAYMENT_PENDING', 'CARD', null),
      payment: null,
      checkoutUrl: `/checkout/return?order=${ORDER_ID}`,
    });
  });
  await page.route(ORDER_STATUS, (route) => {
    statusCalls += 1;
    if (statusCalls === 1) {
      return json(route, statusPayload({ status: 'PAYMENT_PENDING', paymentMethod: 'CARD' }));
    }
    return json(
      route,
      statusPayload({
        status: 'PAID',
        paymentMethod: 'CARD',
        reportReady: true,
        paidAt: '2026-12-25T12:01:00.000Z',
      }),
    );
  });

  await openCheckoutForm(page);
  await page.getByLabel('Phone number', { exact: true }).fill(PHONE);
  await page.getByLabel('Email address', { exact: true }).fill(EMAIL);
  await page.locator('label.checkout-method', { hasText: 'Visa or Mastercard' }).click();
  await expect(page.getByLabel('Name on your mobile money wallet')).toHaveCount(0);
  await page.getByRole('checkbox', { name: /I agree to be contacted/ }).check();
  await capture(page, 'checkout-form-card-360');

  await page.getByRole('button', { name: 'Pay GH₵149.00' }).click();
  await expect(page.locator('p.form-error')).toHaveText(
    'The payment service is unavailable. Please try again.',
  );
  expect(createCalls).toBe(1);
  expect(payCalls).toBe(1);
  await capture(page, 'checkout-error-360');

  await page.getByRole('button', { name: 'Pay GH₵149.00' }).click();
  await expect(page).toHaveURL(new RegExp(`/checkout/return\\?order=${ORDER_ID}$`));
  expect(createCalls).toBe(1);
  expect(payCalls).toBe(2);
  expect(payBodies[1]).toEqual({ method: 'CARD' });

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Waiting for your payment…');
  const facts = page.getByRole('list', { name: 'Order summary' });
  await expect(facts).toContainText('Card');
  await expect(facts).toContainText('Payment pending');
  await capture(page, 'checkout-return-pending-360');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Payment confirmed.', {
    timeout: 12_000,
  });
  expect(statusCalls).toBeGreaterThanOrEqual(2);
  await capture(page, 'checkout-return-confirmed-360');
});

const SETTLED_CASES: ReadonlyArray<{ readonly status: OrderStatus; readonly heading: string }> = [
  { status: 'HELD', heading: 'Payment received — held for review.' },
  { status: 'PAYMENT_FAILED', heading: 'Payment failed.' },
  { status: 'FAILED', heading: 'Payment failed.' },
  { status: 'EXPIRED', heading: 'This order expired.' },
  { status: 'CANCELLED', heading: 'This order was cancelled.' },
  { status: 'REFUNDED', heading: 'Payment refunded.' },
  { status: 'CREDITED', heading: 'Payment refunded.' },
];

test('settled outcomes explain the result and stop polling', async ({ page }) => {
  let current: OrderStatus = 'HELD';
  let statusCalls = 0;
  await mockBuyerSession(page);
  await page.route(ORDER_STATUS, (route) => {
    statusCalls += 1;
    return json(route, statusPayload({ status: current, paymentMethod: 'CARD' }));
  });

  for (const outcomeCase of SETTLED_CASES) {
    current = outcomeCase.status;
    await page.goto(`/checkout/return?order=${ORDER_ID}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(outcomeCase.heading);
    if (outcomeCase.status === 'PAYMENT_FAILED') {
      await expect(page.getByRole('link', { name: 'Try payment again' })).toHaveAttribute(
        'href',
        `/preview/${PREVIEW_PUBLIC_ID}`,
      );
      await capture(page, 'checkout-return-failed-360');
    }
  }

  // The last case is settled, so the 3 s poll must be off.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Payment refunded.');
  const callsAtEnd = statusCalls;
  await page.waitForTimeout(3500);
  expect(statusCalls).toBe(callsAtEnd);
});

test('incomplete payment links explain themselves without calling the status API', async ({
  page,
}) => {
  let statusCalls = 0;
  await mockBuyerSession(page);
  await page.route(ORDER_STATUS, (route) => {
    statusCalls += 1;
    return json(route, statusPayload());
  });

  await page.goto('/checkout/return');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'This payment link is incomplete.',
  );
  await expect(page.getByRole('link', { name: 'Start a new check' })).toHaveAttribute(
    'href',
    '/vin-check',
  );

  await page.goto('/checkout/return?order=not-a-uuid');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'This payment link is incomplete.',
  );

  await page.goto('/checkout/return?order=11111111-1111-4111-8111-111111111111');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'This payment link is incomplete.',
  );

  await page.goto(`/checkout/mock?ref=${ORDER_REF}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'This payment link is incomplete.',
  );
  await capture(page, 'checkout-mock-incomplete-360');

  expect(statusCalls).toBe(0);
});

test('the simulated gateway only links back and never calls the order API', async ({ page }) => {
  let orderApiCalls = 0;
  await mockBuyerSession(page);
  await page.route(/\/api\/v1\/orders/, (route) => {
    orderApiCalls += 1;
    return apiError(route, 500, 'The simulated gateway must not call the order API.');
  });

  await page.goto(MOCK_CHECKOUT);
  await expect(page.getByRole('heading', { name: 'Review your payment' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pay now' })).toHaveAttribute(
    'href',
    `/checkout/return?order=${ORDER_ID}`,
  );
  await expect(page.getByRole('link', { name: 'Cancel payment' })).toHaveAttribute(
    'href',
    `/checkout/return?order=${ORDER_ID}&cancelled=1`,
  );
  await page.waitForTimeout(300);
  expect(orderApiCalls).toBe(0);
});

test('signed-out checkout sends the buyer to sign in and back to the open form', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const previewPath = `/preview/${PREVIEW_PUBLIC_ID}`;
  const returnPath = `${previewPath}#checkout`;
  await page.route(POST_LOOKUP, (route) => json(route, PREVIEW_PAYLOAD, 201));
  await page.route(GET_PREVIEW, (route) => json(route, PREVIEW_PAYLOAD));
  await page.route(LOGIN_NEXT, async (route) => {
    await page.context().addCookies([{ name: 'rcc_session', value: '1', url: BASE_URL }]);
    return json(route, {
      user: { ...ACCOUNT, isNew: false },
      accessExpiresAt: '2026-12-28T13:00:00.000Z',
      refreshExpiresAt: '2027-01-27T13:00:00.000Z',
    });
  });

  await page.goto(previewPath);
  await page.getByRole('button', { name: 'Get the detailed report' }).click();
  await expect(page).toHaveURL(signInUrl(returnPath));
  await expect(
    page.getByRole('heading', { name: 'Sign in to your account', level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open an account' })).toHaveAttribute(
    'href',
    `/register?next=${encodeURIComponent(returnPath)}`,
  );
  await capture(page, 'checkout-signin-360');

  await page.getByLabel('Email address').fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill('Secret123');
  await page.getByRole('button', { name: 'Sign in with password' }).click();

  await expect(page).toHaveURL(returnPath);
  await expect(page.getByRole('form', { name: 'Report checkout' })).toBeVisible();
  await expect(page.getByLabel('Email address', { exact: true })).toHaveValue(EMAIL);
});

test('guarded payment and workspace pages send signed-out visitors to sign in', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const returnPath = `/checkout/return?order=${ORDER_ID}`;

  await page.goto(returnPath);
  await expect(page).toHaveURL(signInUrl(returnPath));
  await expect(
    page.getByRole('heading', { name: 'Sign in to your account', level: 1 }),
  ).toBeVisible();
  await capture(page, 'checkout-return-signin-360');

  await page.goto(MOCK_CHECKOUT);
  await expect(page).toHaveURL(signInUrl(MOCK_CHECKOUT));

  await page.goto('/account');
  await expect(page).toHaveURL(signInUrl('/account'));

  await page.goto('/onboarding');
  await expect(page).toHaveURL(signInUrl('/onboarding'));
});

test('a session that ends at payment sends the buyer back to sign in', async ({ page }) => {
  await mockBuyerSession(page);
  await page.route(REFRESH, (route) =>
    apiError(route, 401, 'Your session has expired.', 'UNAUTHENTICATED'),
  );
  await openPreview(page);
  await page.route(POST_ORDERS, (route) =>
    apiError(route, 401, 'You need to sign in to continue.', 'UNAUTHENTICATED'),
  );

  await openCheckoutForm(page);
  await page.getByLabel('Phone number', { exact: true }).fill(PHONE);
  await page.getByLabel('Name on your mobile money wallet').fill('Ama Mensah');
  await page.getByRole('checkbox', { name: /I agree to be contacted/ }).check();
  await page.getByRole('button', { name: 'Pay GH₵149.00' }).click();

  await expect(page).toHaveURL(signInUrl(`/preview/${PREVIEW_PUBLIC_ID}#checkout`));
});
