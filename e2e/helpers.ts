import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, type Page, type Route } from '@playwright/test';

export const EVIDENCE_DIR = path.join(process.cwd(), '..', 'docs', 'evidence', 'm1');

export const PREVIEW_PUBLIC_ID = 'RCC-TEST2345';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const AUTH_ME = /\/api\/v1\/auth\/me$/;
const STAFF_ME = /\/api\/v1\/staff\/auth\/me$/;
const STAFF_REFRESH = /\/api\/v1\/staff\/auth\/refresh$/;

export const ACCOUNT = {
  id: '11111111-1111-4111-8111-111111111111',
  role: 'BUYER',
  level: 'REGISTERED',
  phone: null,
  email: 'ama@example.com',
  name: 'Ama',
  language: 'en',
  intent: 'PERSONAL',
  category: null,
} as const;

export const PREVIEW_PAYLOAD = {
  publicId: PREVIEW_PUBLIC_ID,
  kind: 'vin',
  identifier: '1HGCM82633A004352',
  displayIdentifier: '1HGCM82633A004352',
  checkDigit: 'valid',
  status: 'records_found',
  decode: {
    make: 'Honda',
    model: 'Accord',
    year: 2003,
    trim: 'EX',
    engine: '3.0L V6',
    body: 'Sedan',
    buildCountry: 'United States',
  },
  origin: {
    wmi: '1HG',
    manufacturer: 'Honda',
    buildCountry: 'United States',
    region: 'north_america',
  },
  originOverridden: false,
  verificationRoute: {
    country: 'United States',
    region: 'north_america',
    system: 'usa',
    connected: true,
    checkedSystem: 'usa',
  },
  counts: { accidents: 1, theft: 0, title_brands: 0, sales: 2, recalls: 1, service: 3 },
  totalRecords: 7,
  coverage: [{ name: 'NMVTIS', country: 'United States', status: 'checked', records: 7 }],
  price: { amount: 14_900, currency: 'GHS' },
  reportIncludes: ['Accident & damage records', 'Ownership & title history'],
  freeTools: [],
  expiresAt: '2026-12-23T12:00:00.000Z',
  createdAt: '2026-12-22T12:00:00.000Z',
} as const;

export function previewVariant(overrides: Record<string, unknown>) {
  return { ...PREVIEW_PAYLOAD, ...overrides };
}

export async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  if (overflow !== 0) {
    const offenders = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('body *')]
        .filter(
          (element) => element.getBoundingClientRect().right > document.documentElement.clientWidth + 1,
        )
        .slice(0, 8)
        .map((element) => ({
          tag: element.tagName,
          className: element.className,
          right: Math.round(element.getBoundingClientRect().right),
        })),
    );
    console.log('Horizontal overflow offenders:', offenders);
  }
  expect(overflow).toBe(0);
}

export async function capture(page: Page, name: string, fullPage = true, resetScroll = true) {
  await mkdir(EVIDENCE_DIR, { recursive: true });
  const adminMain = page.locator('main.admin-main');
  if (await adminMain.count()) await expect(adminMain).toHaveCSS('opacity', '1');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  await expectNoOverflow(page);
  if (resetScroll) {
    // Full-page evidence should start at the document origin, not a sticky header's
    // position after a form control or step transition scrolled the page.
    await page.evaluate(() => {
      const root = document.documentElement;
      const previousBehavior = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, 0);
      root.style.scrollBehavior = previousBehavior;
    });
  }
  await page.screenshot({ path: path.join(EVIDENCE_DIR, `${name}.png`), fullPage });
}

export function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'x-correlation-id': 'e2e' },
    body: JSON.stringify(body),
  });
}

export function apiError(route: Route, status: number, message: string, code = 'REQUEST_FAILED') {
  return json(route, { code, message, correlationId: 'e2e' }, status);
}

/**
 * The account page probes the separate staff session before offering the admin
 * console entry. A buyer has none: both the probe and its single refresh return 401.
 */
export async function mockNoStaffSession(page: Page) {
  await page.route(STAFF_ME, (route) =>
    apiError(route, 401, 'Not signed in to the staff console.', 'UNAUTHENTICATED'),
  );
  await page.route(STAFF_REFRESH, (route) =>
    apiError(route, 401, 'No staff session.', 'UNAUTHENTICATED'),
  );
}

/** A signed-in staff identity, so the account page offers the admin console entry. */
export async function mockStaffSession(page: Page) {
  await page.route(STAFF_ME, (route) =>
    json(route, {
      id: '33333333-3333-4333-8333-333333333333',
      email: 'admin@realchassischeck.com',
      name: 'Hanson Peprah',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      permissions: ['admin.read'],
    }),
  );
}

/**
 * Seeds a signed-in buyer for a mocked test: the readable `rcc_session=1` hint
 * cookie the real API sets alongside the HttpOnly session cookies, plus the
 * `/auth/me` profile the buyer gates read. Buyers never hold a staff session.
 */
export async function mockBuyerSession(
  page: Page,
  account: Record<string, unknown> = ACCOUNT,
): Promise<Record<string, unknown>> {
  await page.context().addCookies([{ name: 'rcc_session', value: '1', url: BASE_URL }]);
  await page.route(AUTH_ME, (route) => json(route, account));
  await mockNoStaffSession(page);
  return account;
}
