import { expect, test, type Page } from '@playwright/test';
import { ACCOUNT, apiError, capture, expectNoOverflow, json } from './helpers';

const STAFF_ME = /\/api\/v1\/staff\/auth\/me$/;
const STAFF_REFRESH = /\/api\/v1\/staff\/auth\/refresh$/;
const STAFF_LOGIN = /\/api\/v1\/staff\/auth\/login$/;
const STAFF_LOGOUT = /\/api\/v1\/staff\/auth\/logout$/;
const STAFF_LOGOUT_ALL = /\/api\/v1\/staff\/auth\/logout-all$/;
const STAFF_USERS = /\/api\/v1\/staff\/users$/;
const STAFF_USER = /\/api\/v1\/staff\/users\/[0-9a-f-]+$/;
const ADMIN_RECONCILE = /\/api\/v1\/admin\/orders\/reconcile$/;
const ADMIN_ORDERS = /\/api\/v1\/admin\/orders(\?.*)?$/;
const ADMIN_ORDER = /\/api\/v1\/admin\/orders\/[A-Z0-9-]+$/;
const ADMIN_KYC = /\/api\/v1\/admin\/kyc(\?.*)?$/;
const ADMIN_KYC_ONE = /\/api\/v1\/admin\/kyc\/[0-9a-f-]+$/;
const ADMIN_ACCOUNT_REMOVE = /\/api\/v1\/admin\/accounts\/[0-9a-f-]+\/remove$/;
const ADMIN_PROVIDERS = /\/api\/v1\/admin\/providers$/;
const ADMIN_TRANSACTIONS = /\/api\/v1\/admin\/transactions(\?.*)?$/;
const ADMIN_SWITCHES = /\/api\/v1\/admin\/switches$/;
const ADMIN_SWITCH = /\/api\/v1\/admin\/switches\/[a-z0-9._-]+$/i;
const ADMIN_ANALYTICS = /\/api\/v1\/admin\/analytics(\?.*)?$/;
const ADMIN_SETTINGS = /\/api\/v1\/admin\/settings$/;
const ADMIN_ACTIVITY = /\/api\/v1\/admin\/activity(\?.*)?$/;
const ADMIN_ALERTS = /\/api\/v1\/admin\/alerts(\?.*)?$/;
const ADMIN_ALERT_ACK = /\/api\/v1\/admin\/alerts\/[0-9a-f-]+\/acknowledge$/;
const ADMIN_ALERT_RESOLVE = /\/api\/v1\/admin\/alerts\/[0-9a-f-]+\/resolve$/;

type Permission =
  | 'admin.read'
  | 'orders.read'
  | 'orders.write'
  | 'refunds.write'
  | 'settings.write'
  | 'staff.manage'
  | 'kyc.read'
  | 'kyc.review'
  | 'accounts.remove'
  | 'alerts.manage';

interface StaffFixture {
  id: string;
  email: string;
  name: string;
  role: string;
  status: 'ACTIVE' | 'SUSPENDED';
  permissions: Permission[];
}

interface AlertFixture {
  id: string;
  type: string;
  severity: string;
  title: string;
  detail: string;
  orderPublicRef: string | null;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  occurrences: number;
  firstSeenAt: string;
  lastSeenAt: string;
  lastNotifiedAt: string | null;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
}

const ALL_PERMISSIONS: Permission[] = [
  'admin.read',
  'orders.read',
  'orders.write',
  'refunds.write',
  'settings.write',
  'staff.manage',
  'kyc.read',
  'kyc.review',
  'accounts.remove',
  'alerts.manage',
];

const PERMISSIONS_BY_ROLE: Readonly<Record<string, Permission[]>> = {
  SUPER_ADMIN: ALL_PERMISSIONS,
  OPERATIONS: ['admin.read', 'orders.read', 'orders.write', 'kyc.read', 'kyc.review', 'alerts.manage'],
  FINANCE: ['admin.read', 'orders.read', 'refunds.write', 'kyc.read'],
  SUPPORT: ['admin.read', 'orders.read', 'kyc.read'],
};

const SUPER_ADMIN: StaffFixture = {
  id: '33333333-3333-4333-8333-333333333333',
  email: 'admin@realchassischeck.com',
  name: 'Hanson Peprah',
  role: 'SUPER_ADMIN',
  status: 'ACTIVE',
  permissions: ALL_PERMISSIONS,
};

const SUPPORT_USER: StaffFixture = {
  id: '44444444-4444-4444-8444-444444444444',
  email: 'support@realchassischeck.com',
  name: 'Efua Owusu',
  role: 'SUPPORT',
  status: 'ACTIVE',
  permissions: PERMISSIONS_BY_ROLE.SUPPORT ?? [],
};

const ORDER_REF = 'RCC-ORD-7K3M9QXA';
const PENDING_REF = 'RCC-ORD-4M2N8QWR';
const APPLICANT_ID = '66666666-6666-4666-8666-666666666666';
const MISMATCH_ALERT_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const BACKLOG_ALERT_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const ORDER_COUNTS = { pending: 2, paid: 1, delivered: 3, held: 1, refunded: 0, failed: 1 };
const ORDER_TOTAL = 8;

function staffSession(user: StaffFixture) {
  return {
    user,
    accessExpiresAt: '2026-12-25T11:00:00.000Z',
    refreshExpiresAt: '2026-12-25T20:00:00.000Z',
  };
}

function order(overrides: Record<string, unknown> = {}) {
  return {
    publicRef: ORDER_REF,
    vehicle: 'Honda Accord EX',
    vin: '1HGCM82633A004352',
    contact: '+233 •• ••• 4567',
    buyerId: ACCOUNT.id,
    buyerName: 'Ama Mensah',
    method: 'MOBILE_MONEY',
    amountPesewas: 14_900,
    currency: 'GHS',
    state: 'paid',
    ageMinutes: 12,
    providerCostUsd: 3.5,
    createdAt: '2026-12-25T09:00:00.000Z',
    ...overrides,
  };
}

function orderDetail(ref: string) {
  if (ref === PENDING_REF) {
    return {
      ...order({
        publicRef: PENDING_REF,
        state: 'pending',
        vehicle: 'Toyota Corolla',
        vin: '2T1BURHE0JC012345',
        method: '',
        ageMinutes: 4,
        issue: 'Waiting on the gateway confirmation.',
        providerCostUsd: 0,
      }),
      paidAt: null,
      deliveredAt: null,
      gateway: null,
      gatewayReference: null,
      paymentStatus: null,
      transactions: [],
      timeline: [
        {
          at: '2026-12-25T09:30:00.000Z',
          label: 'Order created',
          detail: 'Checkout started for Toyota Corolla.',
          tone: 'neutral',
        },
      ],
    };
  }
  return {
    ...order(),
    paidAt: '2026-12-25T09:01:00.000Z',
    deliveredAt: null,
    gateway: 'ngenius',
    gatewayReference: 'GW-90011223',
    paymentStatus: 'APPROVED',
    transactions: [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        publicRef: ORDER_REF,
        vin: '1HGCM82633A004352',
        buyerId: ACCOUNT.id,
        buyerName: 'Ama Mensah',
        contact: '+233 •• ••• 4567',
        method: 'MOBILE_MONEY',
        gateway: 'ngenius',
        gatewayReference: 'GW-90011223',
        gatewayOrderReference: 'ORD-778899',
        status: 'APPROVED',
        amountPesewas: 14_900,
        currency: 'GHS',
        createdAt: '2026-12-25T09:00:30.000Z',
        updatedAt: '2026-12-25T09:01:00.000Z',
      },
    ],
    timeline: [
      {
        at: '2026-12-25T09:00:00.000Z',
        label: 'Order created',
        detail: 'Checkout started for Honda Accord EX.',
        tone: 'neutral',
      },
      {
        at: '2026-12-25T09:01:00.000Z',
        label: 'Payment confirmed',
        detail: 'Approved by the gateway (server-to-server).',
        actor: 'webhook',
        tone: 'ok',
      },
      { at: '2026-12-25T09:02:00.000Z', label: 'Report queued', actor: 'system', tone: 'warn' },
    ],
  };
}

/**
 * Mocks the staff auth + console surface behind the API contract. `signedIn`
 * starts false for the sign-in redirect test and flips when the login endpoint
 * accepts the credentials.
 */
async function installConsole(
  page: Page,
  options: { readonly staff?: StaffFixture; readonly signedIn?: boolean } = {},
) {
  const staff = options.staff ?? SUPER_ADMIN;
  let signedIn = options.signedIn ?? true;
  let staffList: StaffFixture[] = [SUPER_ADMIN, SUPPORT_USER];
  let settings = {
    supportEmail: 'support@realchassischeck.com',
    gsaNotice: 'Ghana import rules: confirm the age limit and inspection status before you buy. The GSA inspection guidance is reviewed by Resbec Pro.',
    reportPrice: { amountPesewas: 14_900, currency: 'GHS' },
  };
  let switches = [
    { key: 'live_payments', enabled: true, description: 'Send real charges to the payment gateway.' },
    { key: 'provider.vinaudit', enabled: true, description: 'VinAudit vehicle records.' },
    { key: 'growth_referrals', enabled: false, description: null },
  ];
  const orders = [
    order(),
    order({
      publicRef: PENDING_REF,
      state: 'pending',
      vehicle: 'Toyota Corolla',
      vin: '2T1BURHE0JC012345',
      method: '',
      ageMinutes: 4,
      issue: 'Waiting on the gateway confirmation.',
      providerCostUsd: 0,
    }),
  ];
  const kycApplicants: Record<string, unknown>[] = [
    {
      id: APPLICANT_ID,
      firstName: 'Ama',
      lastName: 'Mensah',
      name: 'Ama Mensah',
      email: 'a***@example.com',
      phone: '+233 •• ••• 4567',
      accountType: 'BUSINESS',
      category: 'DEALER',
      intent: 'BUSINESS',
      level: 'REGISTERED',
      kycStatus: 'PENDING_REVIEW',
      kycLevel: 2,
      kycNote: null,
      businessName: 'Mensah Motors',
      businessRegistrationNumber: 'CS-123456789',
      tin: null,
      documentType: 'GHANA_CARD',
      city: 'Kumasi',
      region: 'ashanti',
      submittedAt: '2026-12-25T10:00:00.000Z',
      reviewedAt: null,
      createdAt: '2026-12-24T08:00:00.000Z',
    },
  ];
  const alerts: AlertFixture[] = [
    {
      id: MISMATCH_ALERT_ID,
      type: 'AMOUNT_MISMATCH',
      severity: 'CRITICAL',
      title: `Payment amount mismatch on ${ORDER_REF}`,
      detail:
        'Expected GHS 149.00, gateway reported GHS 100.00. Order is HELD for staff review and the report is not released.',
      orderPublicRef: ORDER_REF,
      status: 'OPEN',
      occurrences: 1,
      firstSeenAt: '2026-12-30T09:00:00.000Z',
      lastSeenAt: '2026-12-30T09:05:00.000Z',
      lastNotifiedAt: '2026-12-30T09:05:00.000Z',
      acknowledgedBy: null,
      acknowledgedAt: null,
      resolvedBy: null,
      resolvedAt: null,
    },
    {
      id: BACKLOG_ALERT_ID,
      type: 'QUEUE_BACKLOG',
      severity: 'WARNING',
      title: 'Queue backlog on fulfilment',
      detail: '30 jobs are waiting or delayed on the fulfilment queue.',
      orderPublicRef: null,
      status: 'OPEN',
      occurrences: 1,
      firstSeenAt: '2026-12-30T09:02:00.000Z',
      lastSeenAt: '2026-12-30T09:02:00.000Z',
      lastNotifiedAt: null,
      acknowledgedBy: null,
      acknowledgedAt: null,
      resolvedBy: null,
      resolvedAt: null,
    },
  ];

  await page.route(STAFF_ME, (route) =>
    signedIn
      ? json(route, staff)
      : apiError(route, 401, 'Staff sign-in required.', 'UNAUTHENTICATED'),
  );
  await page.route(STAFF_REFRESH, (route) =>
    signedIn
      ? json(route, staffSession(staff))
      : apiError(route, 401, 'Your staff session has expired.', 'UNAUTHENTICATED'),
  );
  await page.route(STAFF_LOGIN, (route) => {
    const body = route.request().postDataJSON() as { email: string; password: string };
    if (
      body.email !== 'admin@realchassischeck.com' ||
      body.password !== 'CorrectHorseBattery1'
    ) {
      return apiError(
        route,
        401,
        'That email and password do not match.',
        'STAFF_INVALID_CREDENTIALS',
      );
    }
    signedIn = true;
    return json(route, staffSession(staff));
  });
  await page.route(STAFF_LOGOUT, (route) => route.fulfill({ status: 204, body: '' }));
  await page.route(STAFF_LOGOUT_ALL, (route) => route.fulfill({ status: 204, body: '' }));

  await page.route(STAFF_USERS, (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as {
        name: string;
        email: string;
        role: string;
        password: string;
      };
      const created: StaffFixture = {
        id: '77777777-7777-4777-8777-777777777777',
        email: body.email,
        name: body.name,
        role: body.role,
        status: 'ACTIVE',
        permissions: PERMISSIONS_BY_ROLE[body.role] ?? [],
      };
      staffList = [...staffList, created];
      return json(route, created, 201);
    }
    return json(route, staffList);
  });
  await page.route(STAFF_USER, (route) => {
    const id = route.request().url().split('/').pop();
    const target = staffList.find((item) => item.id === id);
    if (!target) return apiError(route, 404, 'Staff account not found.', 'NOT_FOUND');
    const body = route.request().postDataJSON() as {
      role?: string;
      status?: 'ACTIVE' | 'SUSPENDED';
    };
    const updated: StaffFixture = {
      ...target,
      ...(body.role
        ? { role: body.role, permissions: PERMISSIONS_BY_ROLE[body.role] ?? target.permissions }
        : {}),
      ...(body.status ? { status: body.status } : {}),
    };
    staffList = staffList.map((item) => (item.id === id ? updated : item));
    return json(route, updated);
  });

  await page.route(ADMIN_RECONCILE, (route) => json(route, { checked: 2, updated: 1, expired: 1 }));
  await page.route(ADMIN_ORDER, (route) => {
    const ref = route.request().url().split('/').pop() ?? '';
    return json(route, orderDetail(ref));
  });
  await page.route(ADMIN_ORDERS, (route) => {
    const url = new URL(route.request().url());
    const state = url.searchParams.get('state');
    const q = url.searchParams.get('q')?.toLowerCase() ?? '';
    const filtered = orders.filter((item) => {
      const matchesState = !state || item.state === state;
      const matchesQuery =
        !q ||
        [item.publicRef, item.vin, item.vehicle].some((value) =>
          String(value).toLowerCase().includes(q),
        );
      return matchesState && matchesQuery;
    });
    return json(route, { orders: filtered, counts: ORDER_COUNTS, total: ORDER_TOTAL });
  });

  await page.route(ADMIN_KYC_ONE, (route) => {
    const id = route.request().url().split('/').pop();
    const index = kycApplicants.findIndex((item) => item.id === id);
    if (index < 0) return apiError(route, 404, 'KYC applicant not found.', 'NOT_FOUND');
    const body = route.request().postDataJSON() as {
      decision: 'APPROVE' | 'REJECT';
      level?: number;
      note?: string;
    };
    const approved = body.decision === 'APPROVE';
    const updated = {
      ...kycApplicants[index],
      kycStatus: approved ? 'VERIFIED' : 'REJECTED',
      kycLevel: approved ? (body.level ?? 3) : 1,
      kycNote: body.note ?? null,
      reviewedAt: '2026-12-25T10:30:00.000Z',
    };
    kycApplicants[index] = updated;
    return json(route, updated);
  });
  await page.route(ADMIN_KYC, (route) => {
    const counts: Record<string, number> = {};
    for (const applicant of kycApplicants) {
      const status = String(applicant.kycStatus);
      counts[status] = (counts[status] ?? 0) + 1;
    }
    return json(route, { applicants: kycApplicants, counts, total: kycApplicants.length });
  });
  await page.route(ADMIN_ACCOUNT_REMOVE, (route) => {
    const id = route.request().url().split('/').slice(-2, -1)[0];
    const index = kycApplicants.findIndex((item) => item.id === id);
    if (index < 0) return apiError(route, 404, 'Buyer account not found.', 'NOT_FOUND');
    const body = route.request().postDataJSON() as { reason?: string };
    if (!body.reason || body.reason.trim().length < 3) {
      return apiError(route, 400, 'Invalid request.', 'VALIDATION_FAILED');
    }
    kycApplicants.splice(index, 1);
    return json(route, { id, removedAt: '2026-12-30T13:15:00.000Z' });
  });

  await page.route(ADMIN_TRANSACTIONS, (route) =>
    json(route, { transactions: orderDetail(ORDER_REF).transactions, total: 1 }),
  );
  await page.route(ADMIN_PROVIDERS, (route) =>
    json(route, {
      providers: [
        {
          key: 'dvla',
          name: 'DVLA Ghana',
          purpose: 'Vehicle registration lookup',
          state: 'healthy',
          latencyMs: 412,
          failures: 0,
          costUsd: 0.41,
          calls: 134,
        },
      ],
      windowMinutes: 1440,
    }),
  );
  await page.route(ADMIN_SWITCH, async (route) => {
    const key = decodeURIComponent(route.request().url().split('/').pop() ?? '');
    const current = switches.find((item) => item.key === key);
    if (!current) return apiError(route, 404, 'Switch not found.', 'NOT_FOUND');
    const body = route.request().postDataJSON() as { enabled: boolean; reason: string };
    const updated = { ...current, enabled: body.enabled };
    switches = switches.map((item) => item.key === key ? updated : item);
    return json(route, updated);
  });
  await page.route(ADMIN_SWITCHES, (route) => json(route, { switches }));
  await page.route(ADMIN_ANALYTICS, (route) => {
    const days = Number(new URL(route.request().url()).searchParams.get('days') ?? 14);
    const daily = Array.from({ length: days }, (_, index) => ({
      date: `2026-12-${String(index + 1).padStart(2, '0')}`,
      orders: index % 4 === 0 ? 4 : 2,
      paid: index % 4 === 0 ? 3 : 1,
      delivered: index % 4 === 0 ? 2 : 1,
      revenuePesewas: index % 4 === 0 ? 44_700 : 14_900,
    }));
    const orders = daily.reduce((sum, day) => sum + day.orders, 0);
    const paid = daily.reduce((sum, day) => sum + day.paid, 0);
    const delivered = daily.reduce((sum, day) => sum + day.delivered, 0);
    const revenuePesewas = daily.reduce((sum, day) => sum + day.revenuePesewas, 0);
    return json(route, {
      windowDays: days, currency: 'GHS', generatedAt: '2026-12-28T12:00:00.000Z', daily,
      totals: { orders, paid, delivered, revenuePesewas, providerCostUsd: paid * 3.5, conversionRate: paid / orders, averageRevenuePesewas: Math.round(revenuePesewas / paid) },
    });
  });
  await page.route(ADMIN_SETTINGS, (route) => {
    if (route.request().method() === 'PATCH') {
      const body = route.request().postDataJSON() as { supportEmail?: string; gsaNotice?: string };
      settings = { ...settings, ...body };
    }
    return json(route, settings);
  });
  await page.route(ADMIN_ACTIVITY, (route) =>
    json(route, {
      activity: [
        {
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          actorId: SUPER_ADMIN.id,
          actorType: 'STAFF',
          actorName: 'Hanson Peprah',
          actorEmail: 'admin@realchassischeck.com',
          action: 'kyc.approved',
          entity: 'user',
          entityId: APPLICANT_ID,
          createdAt: '2026-12-25T09:10:00.000Z',
        },
      ],
    }),
  );
  await page.route(ADMIN_ALERTS, (route) => {
    const status = new URL(route.request().url()).searchParams.get('status') ?? 'open';
    const visible = alerts.filter((alert) =>
      status === 'open'
        ? alert.status !== 'RESOLVED'
        : status === 'resolved'
          ? alert.status === 'RESOLVED'
          : true,
    );
    return json(route, {
      alerts: visible,
      counts: {
        open: alerts.filter((alert) => alert.status === 'OPEN').length,
        acknowledged: alerts.filter((alert) => alert.status === 'ACKNOWLEDGED').length,
      },
      monitoring: {
        generatedAt: '2026-12-30T09:30:00.000Z',
        queues: [
          { name: 'fulfilment', waiting: 30, active: 1, delayed: 0, failed: 0, oldestWaitingSeconds: 420 },
          { name: 'reconcile', waiting: 0, active: 0, delayed: 0, failed: 1, oldestWaitingSeconds: null },
        ],
        failedJobs: [
          {
            queue: 'reconcile',
            id: 'job-7',
            name: 'reconcile-orders',
            failedReason: 'Gateway timeout',
            failedAt: '2026-12-30T09:10:00.000Z',
          },
        ],
        webhookFailures: [
          { gateway: 'ngenius', failures: 2, lastFailureAt: '2026-12-30T09:12:00.000Z' },
        ],
        providers: [
          {
            provider: 'vinaudit',
            lastSuccessAt: '2026-12-30T09:20:00.000Z',
            callsLastHour: 12,
            failuresLastHour: 1,
          },
        ],
      },
    });
  });
  await page.route(ADMIN_ALERT_ACK, (route) => {
    if (!staff.permissions.includes('alerts.manage')) {
      return apiError(route, 403, 'Your staff role cannot perform that action.', 'FORBIDDEN');
    }
    const id = route.request().url().split('/').slice(-2, -1)[0];
    const index = alerts.findIndex((alert) => alert.id === id);
    if (index < 0) return apiError(route, 404, 'Alert not found.', 'NOT_FOUND');
    const current = alerts[index]!;
    const updated =
      current.status === 'OPEN'
        ? {
            ...current,
            status: 'ACKNOWLEDGED' as const,
            acknowledgedBy: staff.email,
            acknowledgedAt: '2026-12-30T09:31:00.000Z',
          }
        : current;
    alerts[index] = updated;
    return json(route, updated);
  });
  await page.route(ADMIN_ALERT_RESOLVE, (route) => {
    if (!staff.permissions.includes('alerts.manage')) {
      return apiError(route, 403, 'Your staff role cannot perform that action.', 'FORBIDDEN');
    }
    const id = route.request().url().split('/').slice(-2, -1)[0];
    const index = alerts.findIndex((alert) => alert.id === id);
    if (index < 0) return apiError(route, 404, 'Alert not found.', 'NOT_FOUND');
    const updated: AlertFixture = {
      ...alerts[index]!,
      status: 'RESOLVED',
      resolvedBy: staff.email,
      resolvedAt: '2026-12-30T09:32:00.000Z',
    };
    alerts[index] = updated;
    return json(route, updated);
  });
}

test('staff sign-in redirects to the requested screen and the console reads orders', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installConsole(page, { signedIn: false });

  await page.goto('/admin/orders');
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Forders$/);
  await expect(page.getByRole('heading', { name: 'Sign in to the console', level: 1 })).toBeVisible();
  await capture(page, 'admin-login-desktop');

  await page.getByLabel('Work email').fill('admin@realchassischeck.com');
  await page.getByLabel('Password').fill('CorrectHorseBattery1');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();

  await expect(page).toHaveURL(/\/admin\/orders$/);
  await expect(page.getByRole('heading', { name: 'Orders', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: ORDER_REF })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Console sections' })).toBeVisible();
  await capture(page, 'admin-orders-desktop');

  await page.getByRole('button', { name: 'Pending 2' }).click();
  await expect(page.getByRole('heading', { name: 'Matching orders' })).toBeVisible();
  await expect(page.getByRole('link', { name: PENDING_REF })).toBeVisible();
  await expect(page.getByRole('link', { name: ORDER_REF })).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByRole('heading', { name: 'All orders' })).toBeVisible();
  await page.getByRole('link', { name: ORDER_REF }).click();

  await expect(page).toHaveURL(new RegExp(`/admin/orders/${ORDER_REF}$`));
  await expect(page.getByRole('heading', { name: ORDER_REF, level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Order facts' })).toBeVisible();
  await expect(page.getByText('GW-90011223').first()).toBeVisible();
  await expect(page.getByText('Payment confirmed')).toBeVisible();
  await expect(page.locator('.timeline li')).toHaveCount(3);
  await capture(page, 'admin-order-detail-desktop');

  await page.getByRole('button', { name: 'Reconcile pending orders' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Checked 2 pending orders: 1 updated, 1 expired.',
  );
  await capture(page, 'admin-order-reconciled-desktop');

  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByRole('heading', { name: 'Operations overview', level: 1 })).toBeVisible();
  await expect(
    page.locator('.stat-card', { hasText: 'Held or failed' }).locator('.stat-value'),
  ).toHaveText('2');
  await expect(
    page.locator('.stat-card', { hasText: 'Delivered' }).locator('.stat-value'),
  ).toHaveText('3');
  await expect(page.getByText('DVLA Ghana')).toBeVisible();
  await expect(page.getByText('Newest 2 of 8 orders.')).toBeVisible();
  await expect(page.locator('.admin-command-stage')).toHaveCSS('background-image', /gradient/);
  await capture(page, 'admin-overview-desktop');
});

test('KYC review approves an applicant and staff management creates an account', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installConsole(page);

  await page.goto('/admin/kyc');
  await expect(page.getByRole('heading', { name: 'KYC review', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ama Mensah', level: 3 })).toBeVisible();
  await expect(page.getByText('Kumasi, Ashanti')).toBeVisible();
  await capture(page, 'admin-kyc-desktop');

  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(page.locator('p.form-error')).toContainText(
    'Add a reason before rejecting this application.',
  );

  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('status')).toContainText('Ama Mensah was approved at KYC level 3.');
  await expect(page.getByText('No applications are waiting on review.')).toBeVisible();

  await page.getByRole('link', { name: 'Staff', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/staff$/);
  await expect(page.getByRole('heading', { name: 'Staff accounts', level: 1 })).toBeVisible();
  await expect(page.getByText('support@realchassischeck.com').first()).toBeVisible();
  await expect(
    page.getByLabel('Status for admin@realchassischeck.com', { exact: true }),
  ).toBeDisabled();
  await page.waitForLoadState('networkidle');

  await page.getByLabel('Full name', { exact: true }).fill('Kofi Adjei');
  await page.getByLabel('Work email', { exact: true }).fill('kofi@realchassischeck.com');
  await page.getByLabel('Role', { exact: true }).selectOption('OPERATIONS');
  await page.getByLabel('Initial password', { exact: true }).fill('LongEnoughPass123');
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('Kofi Adjei');
  await expect(page.getByLabel('Role', { exact: true })).toHaveValue('OPERATIONS');
  const createdResponse = page.waitForResponse(
    (response) => response.url().endsWith('/api/v1/staff/users') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Create staff account' }).click();
  await createdResponse;
  await expect(page.getByRole('status')).toContainText(
    'Staff account created for kofi@realchassischeck.com (Operations).',
  );
  await expect(page.getByText('kofi@realchassischeck.com').first()).toBeVisible();
  await capture(page, 'admin-staff-desktop');
});

test('a super admin removes a buyer account from the KYC card with a reason', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installConsole(page);

  await page.goto('/admin/kyc');
  await expect(page.getByRole('heading', { name: 'Ama Mensah', level: 3 })).toBeVisible();

  await page.getByRole('button', { name: 'Remove buyer account' }).click();
  await page.getByRole('button', { name: 'Remove account' }).click();
  await expect(page.locator('p.form-error')).toContainText(
    'Add a short reason before removing this account.',
  );
  await capture(page, 'admin-kyc-remove-confirm-desktop');

  await page.getByLabel('Reason for removal').fill('Duplicate account created in error');
  const removedResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/v1/admin/accounts/${APPLICANT_ID}/remove`) &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Remove account' }).click();
  const response = await removedResponse;
  expect(response.request().postDataJSON()).toEqual({ reason: 'Duplicate account created in error' });
  expect(response.status()).toBe(200);
  await expect(page.getByRole('status')).toContainText(
    'Ama Mensah was removed. Their phone and email are free to use on another account.',
  );
  await expect(page.getByText('No applications are waiting on review.')).toBeVisible();
  await capture(page, 'admin-kyc-removed-desktop');
});

test('a super admin acknowledges and resolves an alert and reads the monitoring snapshot', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installConsole(page);

  await page.goto('/admin/alerts');
  await expect(page.getByRole('heading', { name: 'Alerts and monitoring', level: 1 })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Console sections' });
  await expect(nav.getByRole('link', { name: 'Alerts, 2 open' })).toBeVisible();

  const mismatch = page.locator('.alert-card', {
    hasText: `Payment amount mismatch on ${ORDER_REF}`,
  });
  await expect(mismatch).toBeVisible();
  await expect(mismatch.getByRole('link', { name: ORDER_REF })).toBeVisible();
  await expect(page.locator('.alert-card', { hasText: 'Queue backlog on fulfilment' })).toBeVisible();

  await expect(page.getByRole('heading', { name: 'System health' })).toBeVisible();
  await expect(page.locator('.admin-table', { hasText: 'fulfilment' }).first()).toContainText('7 min');
  await expect(page.getByText('Gateway timeout')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Payment webhook failures' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Provider calls' })).toBeVisible();
  await capture(page, 'admin-alerts-desktop');

  await mismatch.getByRole('button', { name: 'Acknowledge' }).click();
  await expect(page.getByRole('status')).toContainText('was acknowledged.');
  await expect(mismatch.locator('.pill', { hasText: 'Acknowledged' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Alerts, 1 open' })).toBeVisible();
  await capture(page, 'admin-alerts-acknowledged-desktop');

  await mismatch.getByRole('button', { name: 'Resolve' }).click();
  await expect(page.getByRole('status')).toContainText('resolved and recorded in the audit log.');
  await expect(mismatch).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Alerts, 1 open' })).toBeVisible();

  await page.getByRole('button', { name: 'Resolved', exact: true }).click();
  const resolvedCard = page.locator('.alert-card', {
    hasText: `Payment amount mismatch on ${ORDER_REF}`,
  });
  await expect(resolvedCard).toBeVisible();
  await expect(resolvedCard.locator('.pill', { hasText: 'Resolved' })).toBeVisible();
  await expect(resolvedCard.getByRole('link', { name: ORDER_REF })).toBeVisible();
  await capture(page, 'admin-alerts-resolved-desktop');

  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/admin/alerts');
  await expect(page.getByRole('heading', { name: 'Alerts and monitoring', level: 1 })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'admin-alerts-open-360');
});

test('a support role only sees permitted sections and gets a clear refusal on staff management', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installConsole(page, { staff: SUPPORT_USER });

  await page.goto('/admin/staff');
  await expect(
    page.getByRole('heading', { name: 'You don’t have access to this screen', level: 1 }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const nav = page.getByRole('navigation', { name: 'Console sections' });
  await expect(nav.getByRole('link', { name: 'Orders', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(nav.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Orders', exact: true })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'admin-support-noaccess-360');

  await nav.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Operations overview', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'KYC queue' })).toBeVisible();
  await expectNoOverflow(page);
  await capture(page, 'admin-overview-360');

  await page.goto('/admin/kyc');
  await expect(page.getByRole('heading', { name: 'Ama Mensah', level: 3 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove buyer account' })).toHaveCount(0);

  await page.goto('/admin/alerts');
  await expect(page.getByRole('heading', { name: 'Alerts and monitoring', level: 1 })).toBeVisible();
  await expect(page.locator('.alert-card', { hasText: 'Queue backlog on fulfilment' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Acknowledge' })).toHaveCount(0);
  await expect(
    page.getByText('Your role can read alerts but not acknowledge or resolve them.').first(),
  ).toBeVisible();
});

test('analytics and audited settings work on desktop and 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installConsole(page);
  await page.goto('/admin/analytics');
  await expect(page.getByRole('heading', { name: 'Business analytics', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Daily performance' })).toBeVisible();
  await expect(page.getByText('Net order revenue')).toBeVisible();
  await capture(page, 'admin-analytics-desktop');
  await page.getByRole('button', { name: 'Last 7 days' }).click();
  await expect(page.locator('.admin-chart-day')).toHaveCount(7);
  await page.goto('/admin/settings');
  await expect(page.getByRole('heading', { name: 'Settings and controls', level: 1 })).toBeVisible();
  await capture(page, 'admin-settings-desktop');

  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/admin/analytics');
  await expect(page.locator('.admin-chart-day')).toHaveCount(14);
  await expectNoOverflow(page);
  await capture(page, 'admin-analytics-360');

  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('navigation', { name: 'Console sections' }).getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings and controls', level: 1 })).toBeVisible();
  await page.getByLabel('Support email').fill('help@realchassischeck.com');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status')).toContainText('Settings saved and added to the audit log.');
  await page.getByRole('button', { name: 'Turn off', exact: true }).click();
  await page.getByLabel('Reason for change').fill('Scheduled provider incident test');
  await page.getByRole('button', { name: 'Confirm change' }).click();
  await expect(page.locator('.settings-switch-list li', { hasText: 'provider.vinaudit' })).toContainText('Disabled');
  await expectNoOverflow(page);
  await capture(page, 'admin-settings-360');
});

test('every admin workspace stays responsive at 360 px', async ({ page }) => {
  await installConsole(page);
  const routes = [
    { path: '/admin/alerts', heading: 'Alerts and monitoring', name: 'admin-alerts', desktop: true },
    { path: '/admin/orders', heading: 'Orders', name: 'admin-orders', desktop: false },
    { path: `/admin/orders/${ORDER_REF}`, heading: ORDER_REF, name: 'admin-order-detail', desktop: false },
    { path: '/admin/kyc', heading: 'KYC review', name: 'admin-kyc', desktop: false },
    { path: '/admin/transactions', heading: 'Transactions', name: 'admin-transactions', desktop: true },
    { path: '/admin/providers', heading: 'Providers and switches', name: 'admin-providers', desktop: true },
    { path: '/admin/activity', heading: 'Staff activity', name: 'admin-activity', desktop: true },
    { path: '/admin/staff', heading: 'Staff accounts', name: 'admin-staff', desktop: false },
  ];

  for (const route of routes) {
    if (route.desktop) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(route.path);
      await expect(page.getByRole('heading', { name: route.heading, level: 1 })).toBeVisible();
      await expect(page.locator('.admin-sidebar')).toHaveCSS('position', 'fixed');
      await expect(page.locator('.admin-header')).toHaveCSS('position', 'sticky');
      await capture(page, `${route.name}-desktop`);
    }

    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(route.path);
    await expect(page.getByRole('heading', { name: route.heading, level: 1 })).toBeVisible();
    await capture(page, `${route.name}-360`);
  }
});

test('staff sign-in fits 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installConsole(page, { signedIn: false });

  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin$/);
  await expect(page.getByRole('heading', { name: 'Sign in to the console', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await capture(page, 'admin-login-360');
});

test('an expired access token rotates once and opens the console without signing in again', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installConsole(page);
  let refreshed = false;
  let refreshCalls = 0;
  let expiredProbes = 0;
  await page.route(STAFF_ME, (route) => {
    if (refreshed) return json(route, SUPER_ADMIN);
    expiredProbes += 1;
    return apiError(route, 401, 'Your staff session has expired.', 'UNAUTHENTICATED');
  });
  await page.route(STAFF_REFRESH, (route) => {
    refreshCalls += 1;
    refreshed = true;
    return json(route, staffSession(SUPER_ADMIN));
  });

  await page.goto('/admin/orders');
  await expect(page.getByRole('heading', { name: 'Orders', level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/orders$/);
  // Concurrent probes share one rotation; the console opens on the rotated session.
  expect(refreshCalls).toBe(1);
  expect(expiredProbes).toBeLessThanOrEqual(2);
});

test('a failed session check keeps the retry panel instead of bouncing to sign-in', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installConsole(page);
  await page.route(STAFF_ME, (route) => apiError(route, 500, 'Internal error.', 'INTERNAL'));
  await page.route(STAFF_REFRESH, (route) => apiError(route, 500, 'Internal error.', 'INTERNAL'));

  await page.goto('/admin/orders');
  await expect(
    page.getByRole('heading', { name: 'We couldn’t check your staff session.' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/orders$/);
});
