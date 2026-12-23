import { expect, test } from '@playwright/test';
import { capture, expectNoOverflow } from './helpers';

test('desktop Help menu opens the contact page with a large map and FAQs', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await page.getByRole('link', { name: 'Help', exact: true }).click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole('heading', { name: 'How can we help?', level: 1 })).toBeVisible();
  await expect(page.locator('address')).toContainText('Caveman');
  await expect(page.locator('address')).toContainText('East Legon, Accra');

  const map = page.getByTitle('Map showing Caveman, East Legon, Accra');
  await map.scrollIntoViewIfNeeded();
  await expect(map).toBeVisible();
  await expect(map).toHaveAttribute('src', /Caveman%2C%20East%20Legon%2C%20Accra/);
  const mapBox = await map.boundingBox();
  expect(mapBox?.height).toBeGreaterThanOrEqual(480);
  await expect(page.getByRole('link', { name: 'Get directions' })).toHaveAttribute(
    'href',
    /Caveman%2C%20East%20Legon%2C%20Accra/,
  );

  const firstFaq = page.locator('#faqs details').first();
  await firstFaq.locator('summary').click();
  await expect(firstFaq).toHaveAttribute('open', '');
  await expect(firstFaq.getByText(/unique 17-character code/)).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'help-desktop');
});

test('mobile menu opens Company and Help as pages and the map fits 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Company', exact: true }).click();
  await expect(page).toHaveURL(/\/company$/);
  await expect(
    page.getByRole('heading', { name: 'Built for trust. Designed for Ghana.', level: 1 }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Help', exact: true }).click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole('heading', { name: 'How can we help?', level: 1 })).toBeVisible();
  const map = page.getByTitle('Map showing Caveman, East Legon, Accra');
  await map.scrollIntoViewIfNeeded();
  const mapBox = await map.boundingBox();
  expect(mapBox?.height).toBeGreaterThanOrEqual(340);
  await expectNoOverflow(page);
  await capture(page, 'help-360');
});
