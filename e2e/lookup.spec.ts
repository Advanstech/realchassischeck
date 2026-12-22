import { expect, test } from '@playwright/test';
import {
  PREVIEW_PAYLOAD,
  PREVIEW_PUBLIC_ID,
  apiError,
  capture,
  expectNoOverflow,
  json,
  previewVariant,
} from './helpers';

const US_VIN = '1HGCM82633A004352';
const POST_LOOKUP = /\/api\/v1\/lookups$/;
const GET_PREVIEW = new RegExp(`/api/v1/lookups/${PREVIEW_PUBLIC_ID}$`);
const POST_LEAD = /\/api\/v1\/leads$/;

async function enterVinAndCheck(page: import('@playwright/test').Page, identifier: string) {
  await page.goto('/');
  await page.getByLabel('Vehicle identification number').fill(identifier);
  await page.getByRole('button', { name: 'Check VIN' }).click();
  await expect(page).toHaveURL(new RegExp(`/preview/${PREVIEW_PUBLIC_ID}`));
}

test('records preview shows identity, price, coverage and replays after reload', async ({ page }) => {
  let sentIdentifier = '';
  await page.route(POST_LOOKUP, (route) => {
    sentIdentifier = (route.request().postDataJSON() as { identifier?: string }).identifier ?? '';
    return json(route, PREVIEW_PAYLOAD, 201);
  });
  await page.route(GET_PREVIEW, (route) => json(route, PREVIEW_PAYLOAD));

  await enterVinAndCheck(page, US_VIN.toLowerCase());
  expect(sentIdentifier).toBe(US_VIN);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'We found available vehicle records.',
  );
  await expect(page.getByRole('heading', { name: '2003 Honda Accord' })).toBeVisible();
  await expect(page.getByText('GH₵149.00', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Checkout not yet available' })).toBeDisabled();
  await expect(page.getByText('This preview link expires 23 Dec 2026 at 12:00 PM GMT.')).toBeVisible();
  await expect(page.getByText('NMVTIS').first()).toBeVisible();
  await expect(page.getByText('Checked · 7')).toBeVisible();
  await capture(page, 'preview-records-360');

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'We found available vehicle records.',
  );
  await expect(page.getByRole('heading', { name: '2003 Honda Accord' })).toBeVisible();
});

test('invalid VINs fail before any network call and explain the rule', async ({ page }) => {
  let lookups = 0;
  await page.route(POST_LOOKUP, (route) => {
    lookups += 1;
    return json(route, PREVIEW_PAYLOAD, 201);
  });

  await page.goto('/');
  const field = page.getByLabel('Vehicle identification number');
  await field.fill('12345');
  await page.getByRole('button', { name: 'Check VIN' }).click();
  await expect(page.locator('#vin-error')).toHaveText(
    'Enter a 17-character VIN. VINs do not contain I, O or Q.',
  );
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL('/');

  await field.fill(US_VIN.slice(0, 16));
  await page.getByRole('button', { name: 'Check VIN' }).click();
  await expect(page.locator('#vin-error')).toContainText('17-character VIN');
  expect(lookups).toBe(0);
  await capture(page, 'home-invalid-360');
});

test('no-record result offers official tools and never checkout', async ({ page }) => {
  const payload = previewVariant({
    status: 'no_records',
    counts: {},
    totalRecords: 0,
    coverage: [{ name: 'US records source', country: 'United States', status: 'not_covered' }],
    freeTools: [
      {
        name: 'NHTSA VIN decoder',
        url: 'https://vpic.nhtsa.dot.gov/',
        note: 'Official US vehicle specification look-up.',
      },
    ],
  });
  await page.route(POST_LOOKUP, (route) => json(route, payload, 201));
  await page.route(GET_PREVIEW, (route) => json(route, payload));

  await enterVinAndCheck(page, '1M8GDM9AXKP042788');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'No records were found in the checked sources.',
  );
  await expect(page.getByRole('heading', { name: 'Free official tools' })).toBeVisible();
  await expect(page.getByRole('link', { name: /NHTSA VIN decoder/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Checkout not yet available' })).toHaveCount(0);
  await capture(page, 'preview-no-records-360');
});

test('European referral captures interest with an idempotency key', async ({ page }) => {
  const payload = previewVariant({
    status: 'europe_referral',
    counts: {},
    totalRecords: 0,
    coverage: [{ name: 'EU records source', country: 'Germany', status: 'not_covered' }],
  });
  let idempotencyKey = '';
  await page.route(POST_LOOKUP, (route) => json(route, payload, 201));
  await page.route(GET_PREVIEW, (route) => json(route, payload));
  await page.route(POST_LEAD, (route) => {
    idempotencyKey = route.request().headers()['idempotency-key'] ?? '';
    return json(route, { received: true, sourceWanted: 'europe' }, 201);
  });

  await enterVinAndCheck(page, 'WVWZZZ1JZBW123456');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'This vehicle needs a European source.',
  );
  await expect(page.getByRole('button', { name: 'Checkout not yet available' })).toHaveCount(0);
  await page.getByLabel('Email address or phone number').fill('buyer@example.com');
  await page.getByRole('button', { name: 'Notify me about this source' }).click();
  await expect(page.getByRole('status')).toContainText('Thanks — your interest is registered.');
  expect(idempotencyKey.length).toBeGreaterThanOrEqual(16);
  await capture(page, 'preview-europe-lead-360');
});

test('provider outage outcomes explain themselves and never offer checkout', async ({ page }) => {
  let status: 'provider_unavailable' | 'provider_error' = 'provider_unavailable';
  await page.route(GET_PREVIEW, (route) =>
    json(route, previewVariant({ status, counts: {}, totalRecords: 0, coverage: [] })),
  );

  await page.goto(`/preview/${PREVIEW_PUBLIC_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'The vehicle data provider is temporarily unavailable.',
  );
  await expect(page.getByRole('button', { name: 'Checkout not yet available' })).toHaveCount(0);
  await capture(page, 'preview-provider-unavailable-360');

  status = 'provider_error';
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'The provider could not complete this check.',
  );
  await capture(page, 'preview-provider-error-360');
});

test('a failed check shows the API message and leaves the form ready', async ({ page }) => {
  await page.route(POST_LOOKUP, (route) =>
    apiError(route, 503, 'The check service is unavailable. Please try again.', 'SERVICE_UNAVAILABLE'),
  );

  await page.goto('/');
  await page.getByLabel('Vehicle identification number').fill(US_VIN);
  await page.getByRole('button', { name: 'Check VIN' }).click();
  await expect(page.locator('#vin-error')).toHaveText(
    'The check service is unavailable. Please try again.',
  );
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Check VIN' })).toBeEnabled();
  await expectNoOverflow(page);
  await capture(page, 'lookup-unavailable-360');
});
