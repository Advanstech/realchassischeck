import { expect, test, type Page } from '@playwright/test';
import type { ReportOrder, ReportReceipt, StandardReport } from '../src/lib/report';
import { ACCOUNT, apiError, capture, json } from './helpers';

const ORDER_ID = '0192f3a4-5b6c-7d8e-9f01-23456789abcd';
const REPORT_ID = 'RCC-7K3M9QXA';
const TOKEN = 'AbCdEfGhIjKlMnOpQrStUv';
const ORDER_REF = 'RCC-ORD-7K3M9QXA';
const VIN = '1HGCM82633A004352';
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

const ORDER_REPORT = new RegExp(`/api/v1/orders/${ORDER_ID}/report$`);
const ANY_ORDER_REPORT = /\/api\/v1\/orders\/[^/]+\/report$/;
const SHARED_REPORT = new RegExp(`/api/v1/reports/${REPORT_ID}$`);
const REFRESH_SESSION = /\/api\/v1\/auth\/refresh$/;

const ORDER: ReportOrder = {
  id: ORDER_ID,
  publicRef: ORDER_REF,
  lookupPublicId: 'RCC-TEST2345',
  vin: VIN,
  status: 'DELIVERED',
  amountPesewas: 14_900,
  currency: 'GHS',
  contactHint: '+233 •• ••• 4567',
  paymentMethod: 'MOBILE_MONEY',
  paidAt: '2026-12-25T12:01:00.000Z',
  expiresAt: '2026-12-25T12:15:00.000Z',
  createdAt: '2026-12-25T12:00:00.000Z',
  updatedAt: '2026-12-25T12:01:30.000Z',
};

const RECEIPT: ReportReceipt = {
  number: 'RC-2612-000001',
  orderRef: ORDER_REF,
  issuedAt: '2026-12-25T12:01:05.000Z',
  paidAt: '2026-12-25T12:01:00.000Z',
  method: 'MOBILE_MONEY',
  currency: 'GHS',
  items: [{ description: `Vehicle history report — VIN ${VIN}`, amountPesewas: 14_900 }],
  totalPesewas: 14_900,
  company: {
    name: 'Resbec Pro',
    product: 'Real Chassis Check',
    email: 'support@realchassischeck.com',
  },
};

const REPORT: StandardReport = {
  meta: {
    reportId: REPORT_ID,
    generatedAt: '2026-12-25T12:01:30.000Z',
    vin: VIN,
    providers: ['mock'],
    rulesVersion: 'gh-import-2026-11',
    currency: 'GHS',
    language: 'en',
  },
  verdict: {
    level: 'caution',
    summary: 'Some issues need checking before you decide.',
    reasons: [
      { code: 'accident_reported', text: 'An accident or damage record was reported for this vehicle.' },
      { code: 'age_near_limit', text: 'Model year 2012 is close to the 15-year import limit.' },
    ],
    rulesVersion: 'verdict-2026-11',
  },
  ghanaCheck: {
    ruleVersion: 'gh-import-2026-11',
    effectiveDate: '2026-11-01',
    items: [
      {
        key: 'age',
        label: 'Vehicle age',
        status: 'review',
        explanation: 'Model year 2012 is 14 years old, close to the 15-year import limit.',
      },
      {
        key: 'flood',
        label: 'Flood',
        status: 'ok',
        explanation: 'No flood title brand or flood damage record was found.',
      },
      {
        key: 'fire',
        label: 'Fire',
        status: 'ok',
        explanation: 'No fire title brand or fire damage record was found.',
      },
      {
        key: 'structuralDamage',
        label: 'Structural damage',
        status: 'ok',
        explanation: 'No structural damage record was found.',
      },
      {
        key: 'totalLoss',
        label: 'Total loss',
        status: 'ok',
        explanation: 'No salvage, junk or total loss record was found.',
      },
    ],
    gsaNotice: 'Ghana Standards Authority notice: confirm the current import requirements before shipping.',
    links: [
      { name: 'Ghana Revenue Authority — Customs', url: 'https://www.gra.gov.gh/customs/' },
      { name: 'DVLA Ghana', url: 'https://www.dvla.gov.gh/' },
      { name: 'NICB VIN check', url: 'https://www.nicb.org/vincheck' },
    ],
    advisory:
      'This check is guidance, not legal advice. Confirm the current requirements with Ghana Customs and the GSA before you ship.',
  },
  vehicle: {
    make: 'Honda',
    model: 'Accord',
    year: 2012,
    trim: 'EX',
    engine: '2.4L',
    transmission: null,
    body: 'Saloon',
    drive: null,
    fuel: null,
    plant: null,
    buildCountry: 'United States',
    decodeConfidence: 'high',
  },
  titleBrand: [
    { date: '2013-03-14', state: 'Georgia', brand: 'clean', source: 'NMVTIS title brands (mock)' },
  ],
  accidentDamage: [
    {
      date: '2014-07-08',
      type: 'collision',
      severity: 'moderate',
      area: 'Left side doors',
      source: 'National accident and damage feed (mock)',
    },
  ],
  odometer: {
    readings: [
      {
        date: '2012-06-01',
        value: 18_000,
        unit: 'mi',
        valueKm: 28_968,
        source: 'Auction house feed (mock)',
      },
      {
        date: '2014-09-15',
        value: 39_000,
        unit: 'mi',
        valueKm: 62_764,
        source: 'State title transfer (mock)',
      },
    ],
    summary: {
      latestValue: 39_000,
      latestUnit: 'mi',
      latestValueKm: 62_764,
      rollbackFlag: false,
      mileageGapYears: 2.3,
    },
  },
  auctionSales: [
    {
      date: '2014-06-10',
      house: 'Copart',
      location: 'Atlanta, GA',
      priceUsd: 6_200,
      conditionNotes: 'Run and drive, minor cosmetic wear',
      source: 'Auction house feed (mock)',
    },
  ],
  theft: [],
  recalls: [
    {
      campaign: 'MOCK-2012-48',
      date: '2013-11-20',
      remedyStatus: 'closed',
      source: 'Manufacturer recall feed (mock)',
    },
  ],
  ownership: [{ from: '2012-04-01', to: '2014-08-31', type: 'personal', region: 'Georgia, USA' }],
  coverage: {
    sourcesChecked: [
      'NMVTIS title brands (mock)',
      'National accident and damage feed (mock)',
      'Auction house feed (mock)',
      'Manufacturer recall feed (mock)',
    ],
    countriesCovered: ['United States'],
    notCovered: ['Canada', 'Europe', 'Japan', 'Korea'],
    displayRules:
      'NMVTIS disclosure: This report uses data from the National Motor Vehicle Title Information System (NMVTIS).\n\nA clean record does not prove the vehicle has never been damaged, stolen or repaired outside those sources.',
    disclaimer:
      'This report is issued by Real Chassis Check, a service of Resbec Pro. It is an informational snapshot and not a legal, mechanical or insurance assessment.',
  },
  cost: {
    providerCostUsd: 3.5,
    currency: 'USD',
    calls: [
      {
        provider: 'mock',
        purpose: 'report',
        costUsd: 3.5,
        durationMs: 120,
        status: 'ok',
        calledAt: '2026-12-25T12:01:30.000Z',
      },
    ],
  },
};

const SECTION_TITLES = [
  'Verdict',
  'Ghana import check',
  'Specification',
  'Title and brand history',
  'Accident and damage',
  'Odometer',
  'Auction and sale history',
  'Theft',
  'Recalls',
  'Ownership and registration',
  'Data sources and coverage',
  'Disclaimer',
  'Receipt RC-2612-000001',
];

function orderReport(report: StandardReport = REPORT) {
  return { order: ORDER, report, receipt: RECEIPT };
}

function sharedReport(report: StandardReport = REPORT) {
  return { report, receipt: RECEIPT };
}

async function stubPrint(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => {
      (window as unknown as { __printed: number }).__printed += 1;
    };
  });
}

async function printedCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __printed: number }).__printed);
}

test.describe('report on a desktop viewport', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('the buyer reads all 12 sections, the odometer in km and the receipt', async ({ page }) => {
    await page.route(ORDER_REPORT, (route) => json(route, orderReport()));

    await page.goto(`/report/${ORDER_ID}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('2012 Honda Accord');
    await expect(page.getByRole('link', { name: 'Back to my account' })).toHaveAttribute(
      'href',
      '/account',
    );
    await expect(page.locator('.report-section h2')).toHaveText(SECTION_TITLES);

    const hero = page.locator('.report-hero');
    await expect(hero.getByRole('img', { name: 'Real Chassis Check' })).toBeVisible();
    await expect(hero).toContainText('VEHICLE HISTORY DOSSIER');
    await expect(hero).toContainText('Vehicle history. Across borders.');
    const coverVerdict = hero.getByRole('complementary', { name: 'Report verdict' });
    await expect(coverVerdict).toContainText('Verdict');
    await expect(coverVerdict.locator('.report-verdict-badge')).toHaveText('Caution');
    await expect(coverVerdict.locator('.report-verdict-badge')).toHaveClass(/tone-warn/);
    await expect(coverVerdict).toContainText('Some issues need checking before you decide.');
    await expect(coverVerdict).toContainText(REPORT_ID);

    const toc = page.getByRole('navigation', { name: 'Report sections' });
    await expect(toc.getByRole('link', { name: '1. Verdict' })).toHaveAttribute('href', '#section-1');
    await expect(toc.getByRole('link', { name: 'Receipt' })).toHaveAttribute('href', '#receipt');

    const verdict = page.locator('#section-1');
    await expect(verdict).toContainText('Caution');
    await expect(verdict).toContainText('Some issues need checking before you decide.');
    await expect(verdict).toContainText('An accident or damage record was reported');
    await expect(verdict).toContainText('Model year 2012 is close to the 15-year import limit.');
    await expect(verdict).toContainText('verdict-2026-11');

    const ghana = page.locator('#section-2');
    await expect(ghana).toContainText('rule set gh-import-2026-11');
    await expect(ghana).toContainText('effective 1 Nov 2026');
    await expect(ghana).toContainText('Review needed');
    await expect(ghana).toContainText('No issue found');
    await expect(ghana).toContainText('Ghana Standards Authority notice');
    await expect(ghana).toContainText('This check is guidance, not legal advice.');
    const customs = ghana.getByRole('link', { name: 'Ghana Revenue Authority — Customs' });
    await expect(customs).toHaveAttribute('href', 'https://www.gra.gov.gh/customs/');
    await expect(customs).toHaveAttribute('rel', 'noopener noreferrer');

    const spec = page.locator('#section-3');
    for (const value of ['Honda', 'Accord', '2012', 'EX', '2.4L', 'Saloon', 'United States', 'High']) {
      await expect(spec).toContainText(value);
    }

    await expect(page.locator('#section-4')).toContainText('14 Mar 2013');
    await expect(page.locator('#section-4')).toContainText('Clean');

    const accidents = page.locator('#section-5');
    for (const value of ['8 Jul 2014', 'Collision', 'Moderate', 'Left side doors']) {
      await expect(accidents).toContainText(value);
    }

    const odometer = page.locator('#section-6');
    await expect(odometer).toContainText('28,968 km (18,000 mi)');
    await expect(odometer).toContainText('62,764 km (39,000 mi)');
    await expect(odometer).toContainText('2.3 years');
    await expect(odometer.locator('.odometer-row')).toHaveCount(2);
    await expect(odometer).not.toContainText('Odometer rollback suspected');

    const auction = page.locator('#section-7');
    for (const value of ['10 Jun 2014', 'Copart', 'Atlanta, GA', '$6,200.00', 'Run and drive']) {
      await expect(auction).toContainText(value);
    }

    await expect(page.locator('#section-8')).toContainText('No records found');
    const recalls = page.locator('#section-9');
    for (const value of ['MOCK-2012-48', '20 Nov 2013', 'Closed']) {
      await expect(recalls).toContainText(value);
    }
    const ownership = page.locator('#section-10');
    for (const value of ['1 Apr 2012', '31 Aug 2014', 'Personal', 'Georgia, USA']) {
      await expect(ownership).toContainText(value);
    }

    const coverage = page.locator('#section-11');
    await expect(coverage).toContainText('NMVTIS title brands (mock)');
    await expect(coverage).toContainText('United States');
    await expect(coverage).toContainText('Korea');
    await expect(coverage.locator('.report-verbatim p')).toHaveCount(2);
    await expect(coverage).toContainText(
      'This report uses data from the National Motor Vehicle Title Information System (NMVTIS).',
    );

    const disclaimer = page.locator('#section-12');
    await expect(disclaimer).toContainText('This report is issued by Real Chassis Check');
    await expect(disclaimer).toContainText('records may change after the date shown');

    const receipt = page.locator('#receipt');
    for (const value of [
      'RC-2612-000001',
      ORDER_REF,
      'Mobile money',
      `Vehicle history report — VIN ${VIN}`,
      'GH₵149.00',
      'Resbec Pro',
      'Real Chassis Check',
      'support@realchassischeck.com',
    ]) {
      await expect(receipt).toContainText(value);
    }

    const issuer = page.locator('.report-brand-block');
    await expect(issuer.getByRole('img', { name: 'Real Chassis Check' })).toBeVisible();
    await expect(issuer).toContainText('A service of Resbec Pro');
    await expect(issuer).toContainText(`${REPORT_ID} · VIN ${VIN}`);
    await expect(issuer.getByRole('link', { name: 'support@realchassischeck.com' })).toHaveAttribute(
      'href',
      'mailto:support@realchassischeck.com',
    );

    await stubPrint(page);
    await page.getByRole('button', { name: 'Print / save as PDF' }).click();
    expect(await printedCount(page)).toBe(1);
    await capture(page, 'report-desktop');
  });
});

test('the report reads on a 360 px phone and print media hides the site chrome', async ({ page }) => {
  await page.route(ORDER_REPORT, (route) => json(route, orderReport()));

  await page.goto(`/report/${ORDER_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2012 Honda Accord');
  await expect(page.locator('#section-4 td[data-label="Brand"]')).toHaveText('Clean');
  await expect(page.locator('#section-6')).toContainText('62,764 km (39,000 mi)');
  await expect(page.locator('.report-hero').getByRole('img', { name: 'Real Chassis Check' })).toBeVisible();
  await expect(page.locator('.report-brand-block')).toBeVisible();
  await capture(page, 'report-360');

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.site-header')).toBeHidden();
  await expect(page.locator('.footer')).toBeHidden();
  await expect(page.locator('.report-actions')).toBeHidden();
  await expect(page.locator('.report-toc')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.report-hero').getByRole('img', { name: 'Real Chassis Check' })).toBeVisible();
  await expect(page.locator('.report-cover-verdict')).toBeVisible();
  await expect(page.locator('.report-brand-block')).toBeVisible();
  await capture(page, 'report-print-360');

  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('.site-header')).toBeVisible();
});

test('shared links unlock a report with the access token and never call the order route', async ({
  page,
}) => {
  let sharedCalls = 0;
  let orderCalls = 0;
  let seenToken = '';
  await page.route(ANY_ORDER_REPORT, (route) => {
    orderCalls += 1;
    return apiError(route, 500, 'The signed link must not call the order report route.');
  });
  await page.route(SHARED_REPORT, (route) => {
    sharedCalls += 1;
    seenToken = route.request().headers()['x-rcc-report-token'] ?? '';
    if (seenToken !== TOKEN) {
      return apiError(route, 404, 'Report not found.', 'REPORT_NOT_FOUND');
    }
    return json(route, sharedReport());
  });

  await page.goto(`/report/${REPORT_ID}?t=${TOKEN}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2012 Honda Accord');
  await expect(page.getByRole('link', { name: 'Run your own check' })).toHaveAttribute(
    'href',
    '/vin-check',
  );
  await expect(page.locator('#receipt')).toContainText('RC-2612-000001');
  expect(sharedCalls).toBe(1);
  expect(seenToken).toBe(TOKEN);
  expect(orderCalls).toBe(0);
  await capture(page, 'report-shared-360');

  await page.goto(`/report/${REPORT_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'This report link is incomplete.',
  );
  await expect(page.getByText('missing the access token')).toBeVisible();
  expect(sharedCalls).toBe(1);

  await page.goto('/report/not-a-report');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'This report link is incomplete.',
  );
  await expect(page.getByText('missing a valid report reference')).toBeVisible();
  expect(sharedCalls).toBe(1);

  await page.goto(`/report/${REPORT_ID}?t=wrong-token`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'We couldn’t find this report.',
  );
  expect(seenToken).toBe('wrong-token');
  expect(orderCalls).toBe(0);
});

test('a report being prepared shows a waiting screen and appears on the next poll', async ({
  page,
}) => {
  let calls = 0;
  await page.route(ORDER_REPORT, (route) => {
    calls += 1;
    if (calls === 1) {
      return apiError(route, 409, 'The report is being prepared.', 'REPORT_NOT_READY');
    }
    return json(route, orderReport());
  });

  await page.goto(`/report/${ORDER_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Your report is being prepared.',
  );
  await expect(page.getByText('Checking again every 4 seconds.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Payment status' })).toHaveAttribute(
    'href',
    `/checkout/return?order=${ORDER_ID}`,
  );
  await capture(page, 'report-preparing-360');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2012 Honda Accord', {
    timeout: 12_000,
  });
  expect(calls).toBeGreaterThanOrEqual(2);
});

test('report states explain sign-in, missing and expired links', async ({ page }) => {
  let mode: 'auth' | 'missing' | 'broken' = 'auth';
  let brokenCalls = 0;
  await page.route(ORDER_REPORT, (route) => {
    if (mode === 'auth') {
      return apiError(route, 401, 'Sign in to open this report.', 'UNAUTHENTICATED');
    }
    if (mode === 'missing') {
      return apiError(route, 404, 'Report not found.', 'REPORT_NOT_FOUND');
    }
    brokenCalls += 1;
    return apiError(route, 500, 'The check service is unavailable. Please try again.');
  });
  await page.route(REFRESH_SESSION, (route) =>
    apiError(route, 401, 'Your session has expired.', 'UNAUTHENTICATED'),
  );

  await page.goto(`/report/${ORDER_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in to open this report.');
  await expect(page.getByRole('link', { name: 'Log in or create an account' })).toHaveAttribute(
    'href',
    '/login',
  );

  mode = 'missing';
  await page.goto(`/report/${ORDER_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'We couldn’t find this report.',
  );

  mode = 'broken';
  await page.goto(`/report/${ORDER_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'We couldn’t load this report.',
  );
  await expect(page.locator('.page-state p[role="alert"]')).toHaveText(
    'The check service is unavailable. Please try again.',
  );
  await expect.poll(() => brokenCalls).toBe(1);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => brokenCalls).toBe(2);

  await page.route(SHARED_REPORT, (route) =>
    apiError(route, 410, 'This share link has expired.', 'SHARE_LINK_EXPIRED'),
  );
  await page.goto(`/report/${REPORT_ID}?t=${TOKEN}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'This report link has expired.',
  );
});

test('sections the source cannot cover say so instead of claiming a clean history', async ({
  page,
}) => {
  const uncovered: StandardReport = {
    ...REPORT,
    verdict: {
      level: 'unknown',
      summary: 'We could not check enough to give a verdict.',
      reasons: [
        { code: 'thin_coverage', text: 'The checked sources did not cover this vehicle.' },
      ],
      rulesVersion: 'verdict-2026-11',
    },
    ghanaCheck: {
      ...REPORT.ghanaCheck,
      items: REPORT.ghanaCheck.items.map((item) =>
        item.key === 'age'
          ? {
              ...item,
              status: 'unknown' as const,
              explanation: 'The model year could not be decoded, so the age check could not be run.',
            }
          : item,
      ),
    },
    vehicle: {
      ...REPORT.vehicle,
      year: 0,
      buildCountry: 'Japan',
      decodeConfidence: 'low',
    },
    titleBrand: [],
    accidentDamage: [],
    odometer: {
      readings: [],
      summary: { latestValue: null, latestUnit: null, latestValueKm: null, rollbackFlag: false },
    },
    auctionSales: [],
    recalls: [],
    ownership: [],
    coverage: {
      ...REPORT.coverage,
      sourcesChecked: ['Manufacturer recall feed (mock)'],
      countriesCovered: [],
      notCovered: ['United States', 'Canada', 'Europe', 'Japan', 'Korea'],
    },
  };
  await page.route(ORDER_REPORT, (route) => json(route, orderReport(uncovered)));

  await page.goto(`/report/${ORDER_ID}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Honda Accord');
  await expect(page.locator('#section-1')).toContainText('Unknown');
  await expect(page.locator('#section-2')).toContainText('Could not check');
  for (const section of [4, 5, 6, 7, 8, 10]) {
    await expect(page.locator(`#section-${section}`)).toContainText(
      'Not covered by this source',
    );
  }
  await expect(page.locator('#section-9')).toContainText('No records found');
  await capture(page, 'report-uncovered-360');
});

test('the confirmed return page and account order list link to the report', async ({ page }) => {
  await page.route(new RegExp(`/api/v1/orders/${ORDER_ID}/status$`), (route) =>
    json(route, {
      order: { ...ORDER, status: 'PAID' },
      payment: null,
      reportReady: true,
    }),
  );
  await page.goto(`/checkout/return?order=${ORDER_ID}`);
  await expect(page.getByRole('link', { name: 'Open your report' })).toHaveAttribute(
    'href',
    `/report/${ORDER_ID}`,
  );
  await expect(page.getByRole('link', { name: 'View your orders' })).toHaveAttribute(
    'href',
    '/account',
  );

  await page.context().addCookies([
    { name: 'rcc_session', value: '1', url: BASE_URL },
  ]);
  await page.route(/\/api\/v1\/auth\/me$/, (route) =>
    json(route, {
      ...ACCOUNT,
      firstName: 'Ama',
      lastName: 'Mensah',
      name: 'Ama Mensah',
      email: 'ama@example.com',
      phone: '+233241234567',
      accountType: 'PERSONAL',
      kycStatus: 'NOT_STARTED',
      kycLevel: 0,
      intent: 'PERSONAL',
      hasPassword: true,
    }),
  );
  await page.route(/\/api\/v1\/auth\/refresh$/, (route) =>
    apiError(route, 401, 'Your session has expired.', 'UNAUTHENTICATED'),
  );
  await page.route(/\/api\/v1\/onboarding$/, (route) =>
    json(route, {
      accountType: 'PERSONAL',
      intent: 'PERSONAL',
      level: 'REGISTERED',
      kycStatus: 'NOT_STARTED',
      kycLevel: 0,
      kycNote: null,
      bio: {
        firstName: 'Ama',
        lastName: 'Mensah',
        email: 'ama@example.com',
        phone: '+233241234567',
      },
      kyc: {
        dateOfBirth: null,
        documentType: null,
        documentNumber: null,
        addressLine: null,
        city: null,
        region: null,
        occupation: null,
        businessName: null,
        businessRegistrationNumber: null,
        tin: null,
      },
      hasAccountType: true,
      hasBio: true,
      hasKyc: false,
      nextStep: 'KYC',
      complete: false,
      submittedAt: null,
      reviewedAt: null,
    }),
  );
  await page.route(/\/api\/v1\/orders(\?.*)?$/, (route) =>
    json(route, {
      orders: [
        ORDER,
        {
          ...ORDER,
          id: '99999999-9999-4999-8999-999999999999',
          publicRef: 'RCC-ORD-4M2N8QWR',
          lookupPublicId: null,
          vin: '2T1BURHE0JC012345',
          status: 'PAYMENT_PENDING',
          paidAt: null,
        },
      ],
    }),
  );

  await page.goto('/account');
  await expect(page.getByRole('heading', { name: 'Hello, Ama Mensah.', level: 1 })).toBeVisible();
  await expect(
    page.getByRole('link', { name: `View report for ${VIN}` }),
  ).toHaveAttribute('href', `/report/${ORDER_ID}`);
  await expect(page.getByRole('link', { name: /^View report for/ })).toHaveCount(1);
  await capture(page, 'account-reports-link-360');
});
