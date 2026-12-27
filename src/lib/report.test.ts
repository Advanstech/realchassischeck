import { describe, expect, it } from 'vitest';
import {
  GHANA_STATUS_LABELS,
  REPORT_SECTIONS,
  VERDICT_LABELS,
  formatDistance,
  formatReportDate,
  ghanaStatusTone,
  isReportPublicId,
  receiptMethodLabel,
  reportQueryKey,
  reportTitle,
  resolveReportRoute,
  sectionEmptyMessage,
  verdictTone,
  type StandardReport,
} from './report';

const ORDER_ID = '0192f3a4-5b6c-7d8e-9f01-23456789abcd';
const REPORT_ID = 'RCC-7K3M9QXA';

function standardReport(overrides: Partial<StandardReport> = {}): StandardReport {
  return {
    meta: {
      reportId: REPORT_ID,
      generatedAt: '2026-12-25T12:01:30.000Z',
      vin: '1HGCM82633A004352',
      providers: ['mock'],
      rulesVersion: 'gh-import-2026-11',
      currency: 'GHS',
      language: 'en',
    },
    verdict: {
      level: 'clear',
      summary: 'No serious problems found in the records we checked.',
      reasons: [],
      rulesVersion: 'verdict-2026-11',
    },
    ghanaCheck: {
      ruleVersion: 'gh-import-2026-11',
      effectiveDate: '2026-11-01',
      items: [
        { key: 'age', label: 'Vehicle age', status: 'ok', explanation: 'Within the limit.' },
        { key: 'flood', label: 'Flood', status: 'ok', explanation: 'No flood record.' },
        { key: 'fire', label: 'Fire', status: 'ok', explanation: 'No fire record.' },
        {
          key: 'structuralDamage',
          label: 'Structural damage',
          status: 'ok',
          explanation: 'No structural damage record.',
        },
        { key: 'totalLoss', label: 'Total loss', status: 'ok', explanation: 'No total loss record.' },
      ],
      gsaNotice: 'GSA notice text.',
      links: [{ name: 'DVLA Ghana', url: 'https://www.dvla.gov.gh/' }],
      advisory: 'Advisory text.',
    },
    vehicle: {
      make: 'Honda',
      model: 'Accord',
      year: 2024,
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
      {
        date: '2025-03-14',
        state: 'Georgia',
        brand: 'clean',
        source: 'NMVTIS title brands (mock)',
      },
    ],
    accidentDamage: [],
    odometer: {
      readings: [
        {
          date: '2024-06-01',
          value: 18_000,
          unit: 'mi',
          valueKm: 28_968,
          source: 'Auction house feed (mock)',
        },
      ],
      summary: {
        latestValue: 18_000,
        latestUnit: 'mi',
        latestValueKm: 28_968,
        rollbackFlag: false,
      },
    },
    auctionSales: [],
    theft: [],
    recalls: [],
    ownership: [],
    coverage: {
      sourcesChecked: ['NMVTIS title brands (mock)'],
      countriesCovered: ['United States'],
      notCovered: ['Europe'],
      displayRules: 'NMVTIS disclosure.',
      disclaimer: 'This report is issued by Real Chassis Check.',
    },
    cost: { providerCostUsd: 3.5, currency: 'USD', calls: [] },
    ...overrides,
  };
}

describe('report references', () => {
  it('accepts only RCC- followed by 8 Crockford base32 characters', () => {
    expect(isReportPublicId(REPORT_ID)).toBe(true);
    expect(isReportPublicId('RCC-01234567')).toBe(true);
    expect(isReportPublicId('rcc-7k3m9qxa')).toBe(false);
    expect(isReportPublicId('RCC-7K3M9QX')).toBe(false);
    expect(isReportPublicId('RCC-7K3M9QXA1')).toBe(false);
    expect(isReportPublicId('RCC-7K3M9QXI')).toBe(false);
    expect(isReportPublicId('RCC-7K3M9QXL')).toBe(false);
    expect(isReportPublicId('RCC-7K3M9QXO')).toBe(false);
    expect(isReportPublicId('RCC-7K3M9QXU')).toBe(false);
    expect(isReportPublicId(ORDER_ID)).toBe(false);
    expect(isReportPublicId(null)).toBe(false);
  });

  it('routes order ids to the buyer report and public ids to the signed link', () => {
    expect(resolveReportRoute(ORDER_ID, null)).toEqual({ kind: 'order', orderId: ORDER_ID });
    expect(resolveReportRoute(REPORT_ID, ' token-123 ')).toEqual({
      kind: 'shared',
      publicId: REPORT_ID,
      token: 'token-123',
    });
    expect(resolveReportRoute(REPORT_ID, null)).toEqual({
      kind: 'shared',
      publicId: REPORT_ID,
      token: null,
    });
    expect(resolveReportRoute(REPORT_ID, '')).toEqual({
      kind: 'shared',
      publicId: REPORT_ID,
      token: null,
    });
    expect(resolveReportRoute('not-a-report', 'token')).toEqual({ kind: 'invalid' });
    expect(resolveReportRoute(undefined, 'token')).toEqual({ kind: 'invalid' });
  });

  it('builds stable query keys for the three route kinds', () => {
    expect(reportQueryKey({ kind: 'order', orderId: ORDER_ID })).toEqual([
      'report',
      'order',
      ORDER_ID,
    ]);
    expect(reportQueryKey({ kind: 'shared', publicId: REPORT_ID, token: 'abc' })).toEqual([
      'report',
      'shared',
      REPORT_ID,
      'abc',
    ]);
    expect(reportQueryKey({ kind: 'shared', publicId: REPORT_ID, token: null })).toEqual([
      'report',
      'shared',
      REPORT_ID,
      '',
    ]);
    expect(reportQueryKey({ kind: 'invalid' })).toEqual(['report', 'invalid']);
  });
});

describe('report formatting (RPT-10)', () => {
  it('formats dates as 17 Nov 2026 and ISO timestamps by their date part', () => {
    expect(formatReportDate('2026-11-17')).toBe('17 Nov 2026');
    expect(formatReportDate('2024-01-05T10:00:00.000Z')).toBe('5 Jan 2024');
    expect(formatReportDate('2026-13-01')).toBe('2026-13-01');
    expect(formatReportDate('not a date')).toBe('not a date');
    expect(formatReportDate(null)).toBe('—');
    expect(formatReportDate(undefined)).toBe('—');
  });

  it('shows distances in km with miles in brackets', () => {
    expect(formatDistance(115_872)).toBe('115,872 km (72,000 mi)');
    expect(formatDistance(28_968)).toBe('28,968 km (18,000 mi)');
    expect(formatDistance(100)).toBe('100 km (62 mi)');
    expect(formatDistance(0)).toBe('0 km (0 mi)');
  });

  it('builds the report heading without inventing missing details', () => {
    expect(reportTitle(standardReport())).toBe('2024 Honda Accord');
    expect(
      reportTitle(
        standardReport({
          vehicle: {
            ...standardReport().vehicle,
            year: 0,
            make: 'Unknown',
            model: 'Unknown',
          },
        }),
      ),
    ).toBe('Vehicle history report');
    expect(
      reportTitle(standardReport({ vehicle: { ...standardReport().vehicle, year: 0 } })),
    ).toBe('Honda Accord');
  });
});

describe('report labels and tones', () => {
  it('never relies on colour alone: every verdict and Ghana status has a word', () => {
    expect(Object.keys(VERDICT_LABELS)).toEqual(['clear', 'caution', 'high_risk', 'unknown']);
    expect(Object.keys(GHANA_STATUS_LABELS)).toEqual([
      'ok',
      'review',
      'likely_refused',
      'unknown',
    ]);
    expect(verdictTone('clear')).toBe('ok');
    expect(verdictTone('caution')).toBe('warn');
    expect(verdictTone('high_risk')).toBe('bad');
    expect(verdictTone('unknown')).toBe('neutral');
    expect(ghanaStatusTone('ok')).toBe('ok');
    expect(ghanaStatusTone('review')).toBe('warn');
    expect(ghanaStatusTone('likely_refused')).toBe('bad');
    expect(ghanaStatusTone('unknown')).toBe('neutral');
  });

  it('lists the 12 sections in the order RPT-02 requires', () => {
    expect(REPORT_SECTIONS.map((section) => `${section.number} ${section.title}`)).toEqual([
      '1 Verdict',
      '2 Ghana import check',
      '3 Specification',
      '4 Title and brand history',
      '5 Accident and damage',
      '6 Odometer',
      '7 Auction and sale history',
      '8 Theft',
      '9 Recalls',
      '10 Ownership and registration',
      '11 Data sources and coverage',
      '12 Disclaimer',
    ]);
  });

  it('labels receipt payment methods', () => {
    expect(receiptMethodLabel('MOBILE_MONEY')).toBe('Mobile money');
    expect(receiptMethodLabel('CARD')).toBe('Card');
    expect(receiptMethodLabel(null)).toBe('—');
  });
});

describe('empty report sections (RPT-02)', () => {
  it('says "No records found" when the source was checked but nothing was returned', () => {
    const report = standardReport();
    expect(sectionEmptyMessage(report, 'accidentDamage')).toBe('No records found');
    expect(sectionEmptyMessage(report, 'theft')).toBe('No records found');
    expect(sectionEmptyMessage(report, 'auctionSales')).toBe('No records found');
    expect(sectionEmptyMessage(report, 'ownership')).toBe('No records found');
    expect(sectionEmptyMessage(report, 'recalls')).toBe('No records found');
  });

  it('returns null when the section has records', () => {
    const report = standardReport();
    expect(sectionEmptyMessage(report, 'titleBrand')).toBeNull();
    expect(sectionEmptyMessage(report, 'odometer')).toBeNull();
  });

  it('says "Not covered by this source" when no country was covered', () => {
    const report = standardReport({
      titleBrand: [],
      odometer: {
        readings: [],
        summary: { latestValue: null, latestUnit: null, latestValueKm: null, rollbackFlag: false },
      },
      coverage: {
        ...standardReport().coverage,
        countriesCovered: [],
        sourcesChecked: [],
      },
    });
    expect(sectionEmptyMessage(report, 'titleBrand')).toBe('Not covered by this source');
    expect(sectionEmptyMessage(report, 'accidentDamage')).toBe('Not covered by this source');
    expect(sectionEmptyMessage(report, 'odometer')).toBe('Not covered by this source');
    expect(sectionEmptyMessage(report, 'recalls')).toBe('Not covered by this source');
  });

  it('keeps recall coverage independent of regional coverage', () => {
    const report = standardReport({
      recalls: [],
      coverage: {
        ...standardReport().coverage,
        countriesCovered: [],
        sourcesChecked: ['Manufacturer recall feed (mock)'],
      },
    });
    expect(sectionEmptyMessage(report, 'recalls')).toBe('No records found');
    expect(sectionEmptyMessage(report, 'accidentDamage')).toBe('Not covered by this source');
  });
});
