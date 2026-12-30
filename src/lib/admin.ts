import createClient from 'openapi-fetch';
import { requestError } from './api';
import { withStaffRefresh, type StaffPermission, type StaffUser } from './staff';
import type { components, paths } from './generated/api';

/**
 * Staff console API (ADM-1, ACC-06, ACC-07). Every call uses the staff cookie pair
 * and retries once after a single refresh rotation. The API enforces permissions
 * on each route; the console only uses them to hide screens a role cannot use.
 */
const client = createClient<paths>();

export type AdminOrderList = components['schemas']['AdminOrderListDto'];
export type AdminOrderSummary = AdminOrderList['orders'][number];
export type AdminOrderDetail = components['schemas']['AdminOrderDetailDto'];
export type AdminOrderState = AdminOrderSummary['state'];
export type AdminTransactionList = components['schemas']['AdminTransactionListDto'];
export type AdminTransaction = AdminTransactionList['transactions'][number];
export type AdminActivityList = components['schemas']['AdminActivityListDto'];
export type AdminActivityEntry = AdminActivityList['activity'][number];
export type AdminProviderList = components['schemas']['AdminProviderListDto'];
export type AdminProvider = AdminProviderList['providers'][number];
export type AdminAlertList = components['schemas']['AdminAlertListDto'];
export type AdminAlert = AdminAlertList['alerts'][number];
export type AdminMonitoring = AdminAlertList['monitoring'];
export type AlertFilter = 'open' | 'resolved' | 'all';
export type AlertSeverity = AdminAlert['severity'];
export type AlertStatus = AdminAlert['status'];
export type AdminSwitchList = components['schemas']['AdminSwitchListDto'];
export type AdminSwitch = AdminSwitchList['switches'][number];
export type AdminAnalytics = components['schemas']['AdminAnalyticsDto'];
export type AdminSettings = components['schemas']['AdminSettingsDto'];
export type AdminSettingsUpdate = components['schemas']['AdminSettingsUpdateDto'];
export type AdminSwitchUpdate = components['schemas']['AdminSwitchUpdateDto'];
export type AdminKycList = components['schemas']['AdminKycListDto'];
export type AdminKycApplicant = AdminKycList['applicants'][number];
export type KycReviewInput = components['schemas']['KycReviewDto'];
export type BuyerRemovalInput = components['schemas']['BuyerRemovalDto'];
export type RemovedBuyer = components['schemas']['RemovedBuyerDto'];
export type KycStatus = AdminKycApplicant['kycStatus'];
export type CreateStaffInput = components['schemas']['CreateStaffDto'];
export type UpdateStaffInput = components['schemas']['UpdateStaffDto'];
export type ReconcileResult = components['schemas']['ReconcileOrdersResponseDto'];
export type StaffList = ReadonlyArray<StaffUser>;

export type PaymentStatus = AdminTransaction['status'];

export const ADMIN_ORDER_STATES: readonly AdminOrderState[] = [
  'pending',
  'paid',
  'delivered',
  'held',
  'refunded',
  'failed',
];

export const ADMIN_ORDER_STATE_LABELS: Readonly<Record<AdminOrderState, string>> = {
  pending: 'Pending',
  paid: 'Paid',
  delivered: 'Delivered',
  held: 'Held',
  refunded: 'Refunded',
  failed: 'Failed',
};

export const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  'INITIATED',
  'PENDING',
  'APPROVED',
  'DECLINED',
  'FAILED',
  'REFUNDED',
];

export const KYC_STATUSES: readonly KycStatus[] = [
  'NOT_STARTED',
  'IN_PROGRESS',
  'PENDING_REVIEW',
  'VERIFIED',
  'REJECTED',
];

export const KYC_STATUS_LABELS: Readonly<Record<KycStatus, string>> = {
  NOT_STARTED: 'Not started',
  IN_PROGRESS: 'In progress',
  PENDING_REVIEW: 'Pending review',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
};

/** Console navigation, in the order it appears; each entry names the permission that opens it. */
export interface AdminNavItem {
  readonly href: string;
  readonly label: string;
  readonly permission: StaffPermission;
}

export const ADMIN_NAV: readonly AdminNavItem[] = [
  { href: '/admin', label: 'Overview', permission: 'admin.read' },
  { href: '/admin/alerts', label: 'Alerts', permission: 'admin.read' },
  { href: '/admin/orders', label: 'Orders', permission: 'orders.read' },
  { href: '/admin/kyc', label: 'KYC review', permission: 'kyc.read' },
  { href: '/admin/transactions', label: 'Transactions', permission: 'orders.read' },
  { href: '/admin/providers', label: 'Providers', permission: 'admin.read' },
  { href: '/admin/analytics', label: 'Analytics', permission: 'admin.read' },
  { href: '/admin/settings', label: 'Settings', permission: 'admin.read' },
  { href: '/admin/activity', label: 'Activity', permission: 'admin.read' },
  { href: '/admin/staff', label: 'Staff', permission: 'staff.manage' },
];

export function adminNavFor(staff: StaffUser | null | undefined): readonly AdminNavItem[] {
  if (!staff) return [];
  return ADMIN_NAV.filter((item) => staff.permissions.includes(item.permission));
}

/** Semantic tone shared by the `pill` styles in the console. */
export type Tone = 'neutral' | 'ok' | 'warn' | 'bad';

export function adminOrderStateTone(state: AdminOrderState): Tone {
  if (state === 'paid' || state === 'delivered') return 'ok';
  if (state === 'pending' || state === 'held') return 'warn';
  if (state === 'refunded') return 'neutral';
  return 'bad';
}

export function paymentStatusTone(status: PaymentStatus | string): Tone {
  if (status === 'APPROVED') return 'ok';
  if (status === 'INITIATED' || status === 'PENDING') return 'warn';
  if (status === 'DECLINED' || status === 'FAILED') return 'bad';
  return 'neutral';
}

export function kycStatusTone(status: KycStatus): Tone {
  if (status === 'VERIFIED') return 'ok';
  if (status === 'PENDING_REVIEW') return 'warn';
  if (status === 'REJECTED') return 'bad';
  return 'neutral';
}

export function providerStateTone(state: AdminProvider['state']): Tone {
  if (state === 'healthy') return 'ok';
  if (state === 'degraded') return 'warn';
  return 'neutral';
}

export function alertSeverityTone(severity: AlertSeverity): Tone {
  if (severity === 'CRITICAL') return 'bad';
  if (severity === 'WARNING') return 'warn';
  return 'neutral';
}

export function alertStatusTone(status: AlertStatus): Tone {
  if (status === 'RESOLVED') return 'ok';
  if (status === 'ACKNOWLEDGED') return 'warn';
  return 'bad';
}

/** Query keys for the console; structured so filters and limits never collide. */
export const ADMIN_QUERY_KEYS = {
  orders: (filters: { readonly q?: string; readonly state?: AdminOrderState; readonly limit?: number } = {}) =>
    ['admin', 'orders', { q: filters.q ?? '', state: filters.state ?? 'all', limit: filters.limit ?? 50 }] as const,
  order: (publicRef: string) => ['admin', 'order', publicRef] as const,
  transactions: (filters: { readonly q?: string; readonly status?: PaymentStatus; readonly limit?: number } = {}) =>
    ['admin', 'transactions', { q: filters.q ?? '', status: filters.status ?? 'all', limit: filters.limit ?? 50 }] as const,
  activity: (limit?: number) => ['admin', 'activity', limit ?? 50] as const,
  alerts: (filter: AlertFilter = 'open', limit = 50) => ['admin', 'alerts', { filter, limit }] as const,
  providers: () => ['admin', 'providers'] as const,
  switches: () => ['admin', 'switches'] as const,
  analytics: (days = 14) => ['admin', 'analytics', days] as const,
  settings: () => ['admin', 'settings'] as const,
  kyc: () => ['admin', 'kyc'] as const,
  staff: () => ['admin', 'staff'] as const,
};

function correlation(): Record<string, string> {
  return { 'x-correlation-id': crypto.randomUUID() };
}

export function listAdminOrders(
  filters: { readonly q?: string; readonly state?: AdminOrderState; readonly limit?: number } = {},
  signal?: AbortSignal,
): Promise<AdminOrderList> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/orders', {
      params: { query: filters },
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function getAdminOrder(publicRef: string, signal?: AbortSignal): Promise<AdminOrderDetail> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/orders/{publicRef}', {
      params: { path: { publicRef } },
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function reconcileOrders(): Promise<ReconcileResult> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/admin/orders/reconcile', {
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function listAdminTransactions(
  filters: { readonly q?: string; readonly status?: PaymentStatus; readonly limit?: number } = {},
  signal?: AbortSignal,
): Promise<AdminTransactionList> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/transactions', {
      params: { query: filters },
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function listAdminActivity(limit?: number, signal?: AbortSignal): Promise<AdminActivityList> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/activity', {
      params: { query: limit === undefined ? {} : { limit } },
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function listAdminAlerts(
  filter: AlertFilter = 'open',
  limit = 50,
  signal?: AbortSignal,
): Promise<AdminAlertList> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/alerts', {
      params: { query: { status: filter, limit } },
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function acknowledgeAdminAlert(id: string): Promise<AdminAlert> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/admin/alerts/{id}/acknowledge', {
      params: { path: { id } },
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function resolveAdminAlert(id: string): Promise<AdminAlert> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/admin/alerts/{id}/resolve', {
      params: { path: { id } },
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function listAdminProviders(signal?: AbortSignal): Promise<AdminProviderList> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/providers', {
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function listAdminSwitches(signal?: AbortSignal): Promise<AdminSwitchList> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/switches', {
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function getAdminAnalytics(days = 14, signal?: AbortSignal): Promise<AdminAnalytics> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/analytics', {
      params: { query: { days } },
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function getAdminSettings(signal?: AbortSignal): Promise<AdminSettings> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/settings', {
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function updateAdminSettings(input: AdminSettingsUpdate): Promise<AdminSettings> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.PATCH('/api/v1/admin/settings', {
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function updateAdminSwitch(key: string, input: AdminSwitchUpdate): Promise<AdminSwitch> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.PATCH('/api/v1/admin/switches/{key}', {
      params: { path: { key } },
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

/** CSV is generated from the rows on screen; the action label makes that scope explicit. */
export function adminCsv(rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>): string {
  return rows.map((row) => row.map((value) => {
    const text = value === null || value === undefined ? '' : String(value);
    return `"${text.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
}

export function downloadAdminCsv(
  filename: string,
  rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
): void {
  const url = URL.createObjectURL(new Blob([adminCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function listKycApplicants(status?: KycStatus, signal?: AbortSignal): Promise<AdminKycList> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/admin/kyc', {
      params: { query: status ? { status } : {} },
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function reviewKycApplicant(
  id: string,
  review: KycReviewInput,
): Promise<AdminKycApplicant> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.PATCH('/api/v1/admin/kyc/{id}', {
      params: { path: { id } },
      body: review,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function removeBuyerAccount(
  id: string,
  removal: BuyerRemovalInput,
): Promise<RemovedBuyer> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/admin/accounts/{id}/remove', {
      params: { path: { id } },
      body: removal,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function listStaffUsers(signal?: AbortSignal): Promise<StaffList> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/staff/users', {
      headers: correlation(),
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function createStaffUser(input: CreateStaffInput): Promise<StaffUser> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/staff/users', {
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function updateStaffUser(id: string, input: UpdateStaffInput): Promise<StaffUser> {
  return withStaffRefresh(async () => {
    const { data, error, response } = await client.PATCH('/api/v1/staff/users/{id}', {
      params: { path: { id } },
      body: input,
      headers: correlation(),
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}
