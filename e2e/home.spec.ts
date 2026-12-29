import { expect, test } from '@playwright/test';
import { capture, expectNoOverflow } from './helpers';

test('desktop landing page tells the whole story and remembers the theme', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');

  await expect(page.getByTestId('app-ready')).toBeAttached();
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toContainText('Every vehicle');
  await expect(title).toContainText('has a story.');
  await expect(title).toContainText('Know yours.');
  await expect(page.getByLabel('Vehicle identification number')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check VIN' })).toBeVisible();

  for (const heading of [
    'What’s behind the wheel?',
    'A little check. A big difference.',
    'Cross-border vehicles. Clearer decisions.',
    'Good questions. Straight answers.',
    'Know the history. Move forward with confidence.',
  ]) {
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }

  await expect(page.getByText('VIN lookup. Vehicle history. Peace of mind.')).toBeVisible();
  await expect(
    page.getByText('Full-report checkout now starts from the vehicle preview.'),
  ).toBeVisible();
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.6;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    window.scrollTo(0, 0);
  });
  await expect(page.locator('.reveal:not(.revealed)')).toHaveCount(0);
  await expectNoOverflow(page);
  await capture(page, 'home-desktop');

  await page.getByRole('button', { name: 'Switch to night theme' }).click();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await expect(page.getByRole('button', { name: 'Switch to day theme' })).toBeVisible();
  await capture(page, 'home-desktop-dark');

  await page.reload();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await expect(page.getByRole('button', { name: 'Switch to day theme' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to day theme' }).click();
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
});

test('better decisions strip reveals with layered icons and honors reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto('/');

  const strip = page.locator('.audience-reveal');
  await strip.scrollIntoViewIfNeeded();
  await expect(strip).toHaveClass(/\brevealed\b/);
  await expect(strip.locator('.container > span')).toHaveCSS('opacity', '1');

  const items = strip.locator('.container > div');
  await expect(items).toHaveCount(4);
  await expect(items.first()).toHaveCSS('opacity', '1');
  const firstIcon = items.first().locator('svg');
  await expect(firstIcon).toHaveAttribute('aria-hidden', 'true');
  await expect(firstIcon).toHaveCSS('position', 'absolute');
  await expect(firstIcon).toHaveCSS('opacity', '0.12');
  await expect(items.nth(0)).toHaveCSS('animation-name', 'audience-cycle-0');
  await expect(items.nth(3)).toHaveCSS('animation-name', 'audience-cycle-3');
  await expect(items.nth(0)).toHaveCSS('animation-duration', '10s');
  await expect(items.nth(0)).toHaveCSS('animation-iteration-count', 'infinite');

  const order = await page.evaluate(() => {
    const itemsInStrip = [...document.querySelectorAll('.audience-reveal [data-audience]')];
    const animations = itemsInStrip.map((item) => {
      const animation = item
        .getAnimations()
        .find(
          (candidate) =>
            candidate instanceof CSSAnimation &&
            candidate.animationName.startsWith('audience-cycle-'),
        );
      if (!animation) throw new Error('Audience animation is missing');
      return animation;
    });
    const sample = (cycleTime: number): [number, number, number, number] => {
      animations.forEach((animation) => {
        animation.pause();
        animation.currentTime = 2600 + cycleTime;
      });
      return itemsInStrip.map((item) => Number(getComputedStyle(item).opacity)) as [
        number,
        number,
        number,
        number,
      ];
    };
    return {
      exit: sample(6200),
      hidden: sample(8000),
      enter: sample(8500),
      loopEnd: sample(10000),
    };
  });
  expect(order.exit[0]).toBeLessThan(0.01);
  expect(order.exit[1]).toBeGreaterThan(order.exit[0]);
  expect(order.exit[2]).toBeGreaterThan(order.exit[1]);
  expect(order.exit[3]).toBeGreaterThan(order.exit[2]);
  expect(Math.max(...order.hidden)).toBeLessThan(0.01);
  expect(order.enter[0]).toBeLessThan(0.01);
  expect(order.enter[1]).toBeLessThan(0.01);
  expect(order.enter[2]).toBeGreaterThan(order.enter[1]);
  expect(order.enter[3]).toBeGreaterThan(order.enter[2]);
  expect(Math.min(...order.loopEnd)).toBeGreaterThan(0.99);
  await expectNoOverflow(page);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const reducedItem = page.locator('.audience-reveal .container > div').first();
  await expect(reducedItem).toHaveCSS('opacity', '1');
  await expect(reducedItem).toHaveCSS('transform', 'none');
});

test('how it works has a varied vehicle parallax and a calm mobile fallback', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const section = page.locator('#how-it-works');
  const scene = page.getByTestId('vehicle-parallax');
  const cars = scene.locator('[data-vehicle]');
  await section.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute('aria-hidden', 'true');
  await expect(cars).toHaveCount(10);
  const kinds = await cars.evaluateAll((elements) => [
    ...new Set(elements.map((element) => element.getAttribute('data-vehicle'))),
  ]);
  expect(kinds).toHaveLength(8);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const firstCar = cars.first();
  const before = await firstCar.evaluate((element) => getComputedStyle(element).transform);
  await section.scrollIntoViewIfNeeded();
  await expect
    .poll(() => firstCar.evaluate((element) => getComputedStyle(element).transform))
    .not.toBe(before);
  await expect(section.locator('.how-content')).toHaveCSS('opacity', '1');
  await expectNoOverflow(page);
  await capture(page, 'home-how-it-works-desktop', false, false);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(firstCar).toHaveCSS('transform', 'none');
  await page.setViewportSize({ width: 360, height: 800 });
  await section.scrollIntoViewIfNeeded();
  await expect(scene.locator('[data-mobile="true"]:visible')).toHaveCount(6);
  await expect(cars.nth(9)).toBeHidden();
  await expectNoOverflow(page);
  await capture(page, 'home-how-it-works-360', false, false);
});

test('mobile home at 360 px: VIN entry, help dialog, menu and sample report', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  await expect(page.getByTestId('app-ready')).toBeAttached();
  await expectNoOverflow(page);
  await capture(page, 'home-360');

  const vin = page.getByLabel('Vehicle identification number');
  await vin.fill('1hgcm 82633-a004352');
  await expect(vin).toHaveValue('1HG-CM8263-3A-004352');
  await expect(page.locator('#vin-counter')).toHaveText('17/17');
  await expect(page.locator('#vin-counter')).toHaveAttribute('data-complete', 'true');

  await page.getByRole('button', { name: 'Where can I find my VIN?' }).click();
  const dialog = page.getByRole('dialog', { name: '17 characters. One unique story.' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Dashboard, near the bottom of the windscreen')).toBeVisible();
  await expect(dialog.getByText('Inside the driver’s door frame')).toBeVisible();
  await expect(dialog.getByText('Vehicle registration or insurance documents')).toBeVisible();
  await capture(page, 'vin-help-360');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('link', { name: 'How it works' })).toBeVisible();
  await page.getByRole('button', { name: 'Close navigation' }).click();
  await expect(page.getByRole('link', { name: 'How it works' })).toBeHidden();

  await page.getByRole('link', { name: /View a sample/ }).click();
  await expect(page).toHaveURL(/\/sample-report$/);
  await expect(
    page.getByRole('heading', { name: 'See how a vehicle story comes together.', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('1HGCM82633A004352')).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'sample-report-360');
});

test('VIN entry adds hyphens live and backspace skips generated separators', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  const vin = page.getByLabel('Vehicle identification number');

  await vin.click();
  await vin.pressSequentially('1hgcm 82633-a004352');
  await expect(vin).toHaveValue('1HG-CM8263-3A-004352');
  await expect(page.locator('#vin-counter')).toHaveText('17/17');
  await capture(page, 'vin-formatted-360', false);

  await vin.fill('1HGCM');
  await expect(vin).toHaveValue('1HG-CM');
  await vin.evaluate((input) => (input as HTMLInputElement).setSelectionRange(4, 4));
  await page.keyboard.press('Backspace');
  await expect(vin).toHaveValue('1HC-M');

  await vin.fill('1HGCM8');
  await expect(vin).toHaveValue('1HG-CM8');
  await vin.evaluate((input) => (input as HTMLInputElement).setSelectionRange(3, 3));
  await page.keyboard.press('Delete');
  await expect(vin).toHaveValue('1HG-M8');
});

test('focusing a clipped VIN card glides it into view and adapts to keyboard height', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 520 });
  await page.goto('/');
  await expect(page.getByTestId('app-ready')).toBeAttached();
  await page.evaluate(() =>
    document.querySelector<HTMLInputElement>('#vin')?.focus({ preventScroll: true }),
  );
  await page.waitForTimeout(800);

  const visibleCard = () =>
    page.evaluate(() => {
      const card = document.querySelector<HTMLElement>('.vin-card')?.getBoundingClientRect();
      if (!card) throw new Error('VIN card is missing');
      const visualViewport = window.visualViewport;
      const headerBottom =
        document.querySelector<HTMLElement>('.site-header')?.getBoundingClientRect().bottom ?? 0;
      return {
        scrollY: window.scrollY,
        top: card.top,
        bottom: card.bottom,
        headerBottom,
        viewTop: visualViewport?.offsetTop ?? 0,
        viewBottom:
          (visualViewport?.offsetTop ?? 0) + (visualViewport?.height ?? window.innerHeight),
      };
    });

  const first = await visibleCard();
  expect(first.scrollY).toBeGreaterThan(0);
  expect(first.top).toBeGreaterThanOrEqual(Math.max(first.viewTop, first.headerBottom) + 10);
  expect(first.bottom).toBeLessThanOrEqual(first.viewBottom - 10);

  await page.setViewportSize({ width: 360, height: 360 });
  await page.waitForTimeout(800);
  const shrunk = await visibleCard();
  expect(shrunk.scrollY).toBeGreaterThan(first.scrollY);
  expect(shrunk.top).toBeGreaterThanOrEqual(Math.max(shrunk.viewTop, shrunk.headerBottom) + 10);
  expect(shrunk.bottom).toBeLessThanOrEqual(shrunk.viewBottom - 10);
  await capture(page, 'vin-focus-360', false);
});

test('VIN focus does not move a fully visible desktop card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.getByTestId('app-ready')).toBeAttached();
  await page.evaluate(() =>
    document.querySelector<HTMLInputElement>('#vin')?.focus({ preventScroll: true }),
  );
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('company, offline and not-found pages render inside the shell', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/company');
  await expect(
    page.getByRole('heading', { name: 'Built for trust. Designed for Ghana.', level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Vehicle intelligence. Not a car marketplace.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'More clarity. Less uncertainty.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Global records. A locally relevant experience.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Different journeys. Shared peace of mind.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Trust starts with being clear.' }),
  ).toBeVisible();
  await expect(
    page.locator('.company-status').getByText(/full-report checkout\s+from the vehicle preview/),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explore a VIN check' })).toBeVisible();
  await expectNoOverflow(page);
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.65;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await expect(page.locator('.company-page [data-company-reveal]:not(.is-revealed)')).toHaveCount(0);
  await expect.poll(() => page.locator('.company-page [data-company-reveal]').evaluateAll(
    (elements) => elements.every((element) => getComputedStyle(element).opacity === '1'),
  )).toBe(true);
  await capture(page, 'company-360', false);

  await page.goto('/offline');
  await expect(page.getByRole('heading', { name: 'You’re offline.', level: 1 })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'offline-360');

  await page.goto('/this-route-does-not-exist');
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go home' })).toBeVisible();
  await expectNoOverflow(page);
});

test('company hero places its mission card beside the copy on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/company');

  const heroCopy = await page.locator('.company-hero-copy').boundingBox();
  const missionCard = await page.locator('.company-mission-card').boundingBox();
  expect(heroCopy).not.toBeNull();
  expect(missionCard).not.toBeNull();
  if (!heroCopy || !missionCard) throw new Error('Company hero content is not visible');
  expect(missionCard.x).toBeGreaterThan(heroCopy.x + heroCopy.width);
  await expect(page.locator('.company-vision-copy')).toHaveCSS('position', 'sticky');
  await expectNoOverflow(page);
});

test('Anansi story rotates inside the vehicle history card and returns to its summary', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
  await page.goto('/');

  const card = page.locator('.report-float');
  await expect(card).toContainText('A clearer picture.');
  await expect(card).toContainText('Vehicle identity');
  await expect(card).toContainText('Mileage history');
  await expect(page.locator('.anansi-story')).toHaveCount(0);
  await expect(page.locator('.anansi-peek')).toBeVisible();
  await capture(page, 'home-anansi-card-desktop');

  await page.clock.fastForward(4600);
  await expect(card).toContainText('2003 Honda Accord EX sedan');
  await capture(page, 'home-anansi-card-story-desktop');

  await page.clock.fastForward(4500);
  await expect(card).toContainText('Build origin');

  // After the last story the card resets to its own summary.
  await page.clock.runFor(4500 * 4);
  await expect(card).toContainText('A clearer picture.');
  await expect(card).toContainText('Mileage history');
  await expectNoOverflow(page);
});

test('vehicle history card keeps its summary under reduced motion at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const card = page.locator('.report-float');
  await expect(card).toContainText('A clearer picture.');
  await expect(card).toContainText('Mileage history');
  await expect(page.locator('.anansi-story')).toHaveCount(0);
  await expectNoOverflow(page);
  await capture(page, 'home-anansi-card-360');
});

test('home hydrates without console or page errors in production', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    // Known cosmetic noise: the CSP blocks inline style attributes (the Next Image
    // placeholder colour and Motion's initial transforms). Placement lives in the
    // stylesheet and Motion re-applies transforms through the CSSOM, so nothing breaks.
    if (text.includes('Content Security Policy directive') && text.includes('style-src')) return;
    errors.push(text);
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.getByLabel('Vehicle identification number')).toBeVisible();
  await page.waitForTimeout(2000);
  expect(errors).toEqual([]);
});
