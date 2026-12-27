import createClient from 'openapi-fetch';
import { requestError } from './api';
import { withSessionRefresh } from './auth';
import { PAYMENT_METHOD_LABELS, isOrderId } from './checkout';
import type { components, paths } from './generated/api';

/**
 * Buyer report access (RPT-02, RPT-09, RPT-10, PAY-12). The API owns the snapshot;
 * this client only fetches it through the buyer's session or a signed public link
 * and formats dates, money and distances the way the SRS requires.
 */
const client = createClient<paths>();

export type ReportResponse = components['schemas']['ReportResponseDto'];
export type SharedReportResponse = components['schemas']['SharedReportResponseDto'];
export type StandardReport = ReportResponse['report'];
export type ReportReceipt = ReportResponse['receipt'];
export type ReportOrder = ReportResponse['order'];
export type VerdictLevel = StandardReport['verdict']['level'];
export type GhanaCheckItem = StandardReport['ghanaCheck']['items'][number];
export type GhanaCheckStatus = GhanaCheckItem['status'];
export type ReportRecordSection =
  | 'titleBrand'
  | 'accidentDamage'
  | 'odometer'
  | 'auctionSales'
  | 'theft'
  | 'recalls'
  | 'ownership';

/** Fixed header carrying the signed-link access token (128-bit, base64url). */
export const REPORT_TOKEN_HEADER = 'x-rcc-report-token';

/** Poll while the paid report is still being prepared (SSE fallback, SRS 4.x). */
export const REPORT_POLL_INTERVAL_MS = 4000;

/** RPT-02: the 12 sections in the order the report must render them. */
export const REPORT_SECTIONS = [
  { number: 1, key: 'verdict', title: 'Verdict' },
  { number: 2, key: 'ghanaCheck', title: 'Ghana import check' },
  { number: 3, key: 'vehicle', title: 'Specification' },
  { number: 4, key: 'titleBrand', title: 'Title and brand history' },
  { number: 5, key: 'accidentDamage', title: 'Accident and damage' },
  { number: 6, key: 'odometer', title: 'Odometer' },
  { number: 7, key: 'auctionSales', title: 'Auction and sale history' },
  { number: 8, key: 'theft', title: 'Theft' },
  { number: 9, key: 'recalls', title: 'Recalls' },
  { number: 10, key: 'ownership', title: 'Ownership and registration' },
  { number: 11, key: 'coverage', title: 'Data sources and coverage' },
  { number: 12, key: 'disclaimer', title: 'Disclaimer' },
] as const;

/** SRS 7.2: RCC- plus 8 characters from Crockford base32 (no I, L, O or U). */
const REPORT_PUBLIC_ID = /^RCC-[0-9A-HJKMNP-TV-Z]{8}$/;

export function isReportPublicId(value: string | null | undefined): value is string {
  return typeof value === 'string' && REPORT_PUBLIC_ID.test(value);
}

export type ReportRoute =
  | { readonly kind: 'order'; readonly orderId: string }
  | { readonly kind: 'shared'; readonly publicId: string; readonly token: string | null }
  | { readonly kind: 'invalid' };

/**
 * `/report/[ref]` serves two kinds of reference: a buyer's order id (session
 * report) and a public report id with `?t=` access token (signed link, RPT-09).
 */
export function resolveReportRoute(
  reference: string | null | undefined,
  token: string | null | undefined,
): ReportRoute {
  if (isOrderId(reference)) return { kind: 'order', orderId: reference };
  if (isReportPublicId(reference)) {
    const cleaned = token?.trim() ?? '';
    return { kind: 'shared', publicId: reference, token: cleaned.length > 0 ? cleaned : null };
  }
  return { kind: 'invalid' };
}

export function reportQueryKey(route: ReportRoute): readonly unknown[] {
  if (route.kind === 'order') return ['report', 'order', route.orderId];
  if (route.kind === 'shared') return ['report', 'shared', route.publicId, route.token ?? ''];
  return ['report', 'invalid'];
}

export interface LoadedReport {
  readonly report: StandardReport;
  readonly receipt: ReportReceipt;
  readonly order: ReportOrder | null;
}

/** `GET /orders/:id/report` — the buyer's own report, session cookie required. */
export function getOrderReport(orderId: string, signal?: AbortSignal): Promise<ReportResponse> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/orders/{id}/report', {
      params: { path: { id: orderId } },
      headers: { 'x-correlation-id': crypto.randomUUID() },
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

/** `GET /reports/:publicId` — the signed link; the access token travels in a header. */
export async function getSharedReport(
  publicId: string,
  token: string,
  signal?: AbortSignal,
): Promise<SharedReportResponse> {
  const { data, error, response } = await client.GET('/api/v1/reports/{publicId}', {
    params: { path: { publicId }, header: { 'x-rcc-report-token': token } },
    headers: { 'x-correlation-id': crypto.randomUUID() },
    signal,
  });
  if (error !== undefined || !data) throw requestError(response, error);
  return data;
}

export async function loadReportForRoute(
  route: ReportRoute,
  signal?: AbortSignal,
): Promise<LoadedReport> {
  if (route.kind === 'order') {
    const data = await getOrderReport(route.orderId, signal);
    return { report: data.report, receipt: data.receipt, order: data.order };
  }
  if (route.kind === 'shared' && route.token) {
    const data = await getSharedReport(route.publicId, route.token, signal);
    return { report: data.report, receipt: data.receipt, order: null };
  }
  throw new Error('This report link is incomplete.');
}

export const VERDICT_LABELS: Readonly<Record<VerdictLevel, string>> = {
  clear: 'Clear',
  caution: 'Caution',
  high_risk: 'High risk',
  unknown: 'Unknown',
};

export type Tone = 'ok' | 'warn' | 'bad' | 'neutral';

/** Colour is never the only signal (Appendix D): the label word carries the verdict. */
export function verdictTone(level: VerdictLevel): Tone {
  if (level === 'clear') return 'ok';
  if (level === 'caution') return 'warn';
  if (level === 'high_risk') return 'bad';
  return 'neutral';
}

export const GHANA_STATUS_LABELS: Readonly<Record<GhanaCheckStatus, string>> = {
  ok: 'No issue found',
  review: 'Review needed',
  likely_refused: 'Likely refused',
  unknown: 'Could not check',
};

export function ghanaStatusTone(status: GhanaCheckStatus): Tone {
  if (status === 'ok') return 'ok';
  if (status === 'review') return 'warn';
  if (status === 'likely_refused') return 'bad';
  return 'neutral';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** RPT-10: dates display as `17 Nov 2026`. ISO datetimes use their date part. */
export function formatReportDate(value: string | null | undefined): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  const label = MONTHS[Number(month) - 1];
  if (!label) return value;
  return `${Number(day)} ${label} ${year}`;
}

const MILES_TO_KM = 1.609344;

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-GB').format(Math.round(value));
}

/** RPT-10: distance in km with miles in brackets, e.g. `115,872 km (72,000 mi)`. */
export function formatDistance(valueKm: number): string {
  const km = Math.round(valueKm);
  const miles = Math.round(km / MILES_TO_KM);
  return `${formatNumber(km)} km (${formatNumber(miles)} mi)`;
}

/** `2024 Honda Accord EX` for the report heading; never invents a missing model year. */
export function reportTitle(report: StandardReport): string {
  const vehicle = report.vehicle;
  const parts = [
    vehicle.year > 0 ? String(vehicle.year) : null,
    vehicle.make && vehicle.make !== 'Unknown' ? vehicle.make : null,
    vehicle.model && vehicle.model !== 'Unknown' ? vehicle.model : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' ') : 'Vehicle history report';
}

function sectionRecordCount(report: StandardReport, section: ReportRecordSection): number {
  switch (section) {
    case 'titleBrand':
      return report.titleBrand.length;
    case 'accidentDamage':
      return report.accidentDamage.length;
    case 'odometer':
      return report.odometer.readings.length;
    case 'auctionSales':
      return report.auctionSales.length;
    case 'theft':
      return report.theft.length;
    case 'recalls':
      return report.recalls.length;
    case 'ownership':
      return report.ownership.length;
  }
}

/**
 * RPT-02 empty-state wording. A covered section with no records says
 * `No records found`; a section the checked sources cannot cover says
 * `Not covered by this source` instead of implying a clean history.
 */
export function sectionEmptyMessage(
  report: StandardReport,
  section: ReportRecordSection,
): string | null {
  if (sectionRecordCount(report, section) > 0) return null;
  const covered =
    section === 'recalls'
      ? report.coverage.sourcesChecked.length > 0
      : report.coverage.countriesCovered.length > 0;
  return covered ? 'No records found' : 'Not covered by this source';
}

/** Plain-language label for the receipt payment method. */
export function receiptMethodLabel(method: 'MOBILE_MONEY' | 'CARD' | null): string {
  return method ? PAYMENT_METHOD_LABELS[method] : '—';
}
