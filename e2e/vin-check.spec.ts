import { expect, test } from '@playwright/test';
import {
  EVIDENCE_DIR,
  PREVIEW_PAYLOAD,
  PREVIEW_PUBLIC_ID,
  capture,
  expectNoOverflow,
  json,
} from './helpers';

const US_VIN = '1HGCM82633A004352';
const POST_LOOKUP = /\/api\/v1\/lookups$/;
const GET_PREVIEW = new RegExp(`/api/v1/lookups/${PREVIEW_PUBLIC_ID}$`);

test('main navigation opens the dedicated VIN check with the shared lookup', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');

  const heroInput = page.getByLabel('Vehicle identification number');
  await expect(heroInput).toBeVisible();
  await expect(heroInput).toBeEditable();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', {
    name: 'Check a VIN',
    exact: true,
  }).click();

  await expect(page).toHaveURL(/\/vin-check$/);
  await expect(page).toHaveTitle('Free VIN & chassis number check in Ghana — vehicle history report | Real Chassis Check');
  await expect(
    page.getByRole('heading', { name: 'The VIN is small. The story isn’t.', level: 1 }),
  ).toBeVisible();
  const vinInput = page.getByLabel('Vehicle identification number');
  await expect(vinInput).toBeEditable();
  await expect(page.getByRole('button', { name: 'Check VIN' })).toBeEnabled();
  await expect(page.getByText('Start with a free VIN check', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /View a sample/ })).toBeVisible();
  await expect(page.locator('.vin-card-immersive')).toBeVisible();
  await expect(page.getByText('Your result will appear here.', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'One VIN. Three revealing moves.' })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'vin-check-desktop', false);
});

test('landing calls to action use the dedicated page without replacing the hero lookup', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.hero').getByLabel('Vehicle identification number')).toBeVisible();

  await page.getByRole('link', { name: 'Check a VIN for free', exact: true }).click();
  await expect(page).toHaveURL(/\/vin-check$/);
  await expect(page.locator('.vin-check-hero').getByLabel('Vehicle identification number')).toBeVisible();

  await page.goto('/');
  await expect(page.locator('.hero').getByLabel('Vehicle identification number')).toBeVisible();
  await page.getByRole('link', { name: 'Start your free VIN check', exact: true }).click();
  await expect(page).toHaveURL(/\/vin-check$/);
});

test('mobile VIN page validates before lookup and submits the same clean VIN as the hero', async ({
  page,
}) => {
  let lookups = 0;
  let sentIdentifier = '';
  let releaseLookup: (() => void) | undefined;
  const responseGate = new Promise<void>((resolve) => {
    releaseLookup = resolve;
  });
  await page.route(POST_LOOKUP, async (route) => {
    lookups += 1;
    sentIdentifier = (route.request().postDataJSON() as { identifier?: string }).identifier ?? '';
    await responseGate;
    return json(route, PREVIEW_PAYLOAD, 201);
  });
  await page.route(GET_PREVIEW, (route) => json(route, PREVIEW_PAYLOAD));

  await page.goto('/vin-check');
  const field = page.getByLabel('Vehicle identification number');
  await field.fill('12345');
  await page.getByRole('button', { name: 'Check VIN' }).click();
  await expect(page.locator('#vin-error')).toHaveText(
    'Enter a 17-character VIN. VINs do not contain I, O or Q.',
  );
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#vin-error')).toHaveCSS('opacity', '1');
  await expect(page).toHaveURL(/\/vin-check$/);
  expect(lookups).toBe(0);

  await field.fill(US_VIN.toLowerCase());
  await expect(field).toHaveValue('1HG-CM8263-3A-004352');
  await expect(page.locator('#vin-counter')).toHaveText('17/17');
  await capture(page, 'vin-check-hero-360', false);
  await capture(page, 'vin-check-360');
  await page.getByRole('button', { name: 'Check VIN' }).click();
  await expect(page.getByText('Following this VIN’s trail…', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Checking…' })).toBeDisabled();
  await expect(page.locator('.vin-scan-beam')).toBeVisible();
  releaseLookup?.();

  await expect(page.getByText('2003 Honda Accord', { exact: true })).toBeVisible();
  await expect(page.getByText('7 available records', { exact: false })).toBeVisible();
  await expect(page.getByText('USA verification system', { exact: false })).toBeVisible();
  await page.locator('.vin-stage').screenshot({
    path: `${EVIDENCE_DIR}/vin-check-response-360.png`,
  });
  await page.getByRole('button', { name: 'Open preview' }).click();

  await expect(page).toHaveURL(new RegExp(`/preview/${PREVIEW_PUBLIC_ID}$`));
  expect(lookups).toBe(1);
  expect(sentIdentifier).toBe(US_VIN);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'We found available vehicle records.',
  );
});

test('VIN location cards align with the container and reflow on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/vin-check');

  const heading = page.locator('.vin-location-heading');
  const list = page.locator('.vin-location-list');
  const cards = list.locator('> li');
  const section = page.locator('.vin-location-section');
  await expect(cards).toHaveCount(3);
  await list.scrollIntoViewIfNeeded();

  const readLayout = () => list.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return {
      left: bounds.left,
      right: bounds.right,
      cards: Array.from(element.children).map((card) => {
        const rect = card.getBoundingClientRect();
        return { left: rect.left, right: rect.right, width: rect.width };
      }),
    };
  });

  const desktop = await readLayout();
  const headingBox = await heading.boundingBox();
  expect(headingBox).not.toBeNull();
  expect(desktop.left).toBeCloseTo(headingBox?.x ?? -1, 1);
  expect(desktop.right).toBeCloseTo((headingBox?.x ?? -1) + (headingBox?.width ?? 0), 1);
  expect(new Set(desktop.cards.map((card) => Math.round(card.width))).size).toBe(1);
  expect(desktop.cards[0]?.left).toBeCloseTo(desktop.left, 1);
  expect(desktop.cards[2]?.right).toBeCloseTo(desktop.right, 1);
  await expectNoOverflow(page);
  await section.screenshot({ path: `${EVIDENCE_DIR}/vin-location-cards-desktop.png` });

  await page.setViewportSize({ width: 360, height: 800 });
  const mobile = await readLayout();
  for (const card of mobile.cards) {
    expect(card.left).toBeCloseTo(mobile.left, 1);
    expect(card.right).toBeCloseTo(mobile.right, 1);
  }
  expect(await cards.evaluateAll((elements) =>
    elements.every((element) => element.scrollWidth <= element.clientWidth),
  )).toBe(true);
  await expectNoOverflow(page);
  await section.screenshot({ path: `${EVIDENCE_DIR}/vin-location-cards-360.png` });
});

test('mobile navigation opens and closes at the VIN check destination', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', {
    name: 'Check a VIN',
    exact: true,
  }).click();

  await expect(page).toHaveURL(/\/vin-check$/);
  await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await expect(
    page.getByRole('heading', { name: 'The VIN is small. The story isn’t.' }),
  ).toBeVisible();
  await expectNoOverflow(page);
});

test('scroll chapters stay readable and reduced motion removes 3D movement', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/vin-check');
  const secondChapter = page.locator('.vin-story-chapters > li').nth(1);
  await secondChapter.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  await expect(secondChapter).toHaveClass(/is-active/);
  await expect(page.locator('.vin-report-rows > li').nth(1)).toHaveClass(/is-active/);
  await expect(page.locator('.vin-story-sticky')).toHaveCSS('position', 'sticky');
  await capture(page, 'vin-check-journey-desktop', false, false);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const transforms = await page.locator('[data-vin-motion]').evaluateAll((elements) =>
    elements.map((element) => getComputedStyle(element).transform),
  );
  expect(transforms).toEqual(['none', 'none']);
  await expect(page.getByRole('heading', { name: 'Records, with a source trail.' })).toBeVisible();
  await expectNoOverflow(page);
});
