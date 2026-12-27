import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, type Page, type Route } from '@playwright/test';

export const EVIDENCE_DIR = path.join(process.cwd(), '..', 'docs', 'evidence', 'm1');

export const PREVIEW_PUBLIC_ID = 'RCC-TEST2345';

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
