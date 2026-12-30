import { describe, expect, it } from 'vitest';
import {
  ADMIN_NAV,
  ADMIN_ORDER_STATES,
  ADMIN_QUERY_KEYS,
  adminCsv,
  adminNavFor,
  adminOrderStateTone,
  alertSeverityTone,
  alertStatusTone,
  kycStatusTone,
  paymentStatusTone,
  providerStateTone,
} from './admin';
import type { StaffPermission, StaffRole, StaffUser } from './staff';

const ALL_PERMISSIONS: StaffPermission[] = [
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

function staffWith(role: StaffRole, permissions: StaffPermission[]): StaffUser {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'staff@realchassischeck.com',
    name: 'Console Tester',
    role,
    status: 'ACTIVE',
    permissions,
  };
}

describe('console navigation by permission', () => {
  it('returns nothing for a signed-out visitor', () => {
    expect(adminNavFor(null)).toEqual([]);
    expect(adminNavFor(undefined)).toEqual([]);
  });

  it('opens every section for a super admin', () => {
    const nav = adminNavFor(staffWith('SUPER_ADMIN', ALL_PERMISSIONS));
    expect(nav).toEqual(ADMIN_NAV);
    expect(nav.map((item) => item.label)).toEqual([
      'Overview',
      'Alerts',
      'Orders',
      'KYC review',
      'Transactions',
      'Providers',
      'Analytics',
      'Settings',
      'Activity',
      'Staff',
    ]);
  });

  it('hides staff management from roles without staff.manage', () => {
    const operations = adminNavFor(
      staffWith('OPERATIONS', ['admin.read', 'orders.read', 'orders.write', 'kyc.read', 'kyc.review']),
    );
    expect(operations.some((item) => item.href === '/admin/staff')).toBe(false);
    expect(operations.some((item) => item.href === '/admin/orders')).toBe(true);

    const support = adminNavFor(staffWith('SUPPORT', ['admin.read', 'orders.read', 'kyc.read']));
    expect(support.map((item) => item.label)).toEqual([
      'Overview',
      'Alerts',
      'Orders',
      'KYC review',
      'Transactions',
      'Providers',
      'Analytics',
      'Settings',
      'Activity',
    ]);

    const finance = adminNavFor(
      staffWith('FINANCE', ['admin.read', 'orders.read', 'refunds.write', 'kyc.read']),
    );
    expect(finance.some((item) => item.href === '/admin/staff')).toBe(false);
  });
});

describe('console status tones', () => {
  it('maps every order state to a pill tone', () => {
    expect(adminOrderStateTone('paid')).toBe('ok');
    expect(adminOrderStateTone('delivered')).toBe('ok');
    expect(adminOrderStateTone('pending')).toBe('warn');
    expect(adminOrderStateTone('held')).toBe('warn');
    expect(adminOrderStateTone('refunded')).toBe('neutral');
    expect(adminOrderStateTone('failed')).toBe('bad');
    for (const state of ADMIN_ORDER_STATES) {
      expect(['neutral', 'ok', 'warn', 'bad']).toContain(adminOrderStateTone(state));
    }
  });

  it('distinguishes approved, pending and declined payments', () => {
    expect(paymentStatusTone('APPROVED')).toBe('ok');
    expect(paymentStatusTone('INITIATED')).toBe('warn');
    expect(paymentStatusTone('PENDING')).toBe('warn');
    expect(paymentStatusTone('DECLINED')).toBe('bad');
    expect(paymentStatusTone('FAILED')).toBe('bad');
    expect(paymentStatusTone('REFUNDED')).toBe('neutral');
    expect(paymentStatusTone('SOMETHING_NEW')).toBe('neutral');
  });

  it('maps KYC statuses and provider states to tones', () => {
    expect(kycStatusTone('VERIFIED')).toBe('ok');
    expect(kycStatusTone('PENDING_REVIEW')).toBe('warn');
    expect(kycStatusTone('REJECTED')).toBe('bad');
    expect(kycStatusTone('NOT_STARTED')).toBe('neutral');
    expect(kycStatusTone('IN_PROGRESS')).toBe('neutral');

    expect(providerStateTone('healthy')).toBe('ok');
    expect(providerStateTone('degraded')).toBe('warn');
    expect(providerStateTone('off')).toBe('neutral');
  });

  it('maps alert severities and statuses to tones', () => {
    expect(alertSeverityTone('CRITICAL')).toBe('bad');
    expect(alertSeverityTone('WARNING')).toBe('warn');
    expect(alertSeverityTone('INFO')).toBe('neutral');
    expect(alertStatusTone('OPEN')).toBe('bad');
    expect(alertStatusTone('ACKNOWLEDGED')).toBe('warn');
    expect(alertStatusTone('RESOLVED')).toBe('ok');
  });
});

describe('console CSV exports', () => {
  it('quotes every cell and escapes commas, quotes and newlines', () => {
    expect(adminCsv([['Reference', 'Note'], ['RCC-1', 'Paid, "confirmed"\nNext line']])).toBe(
      '"Reference","Note"\r\n"RCC-1","Paid, ""confirmed""\nNext line"',
    );
  });
});

describe('console query keys', () => {
  it('keeps filters and limits apart so cached lists never collide', () => {
    expect(ADMIN_QUERY_KEYS.orders()).toEqual([
      'admin',
      'orders',
      { q: '', state: 'all', limit: 50 },
    ]);
    expect(ADMIN_QUERY_KEYS.orders({ q: 'RCC', state: 'paid', limit: 6 })).toEqual([
      'admin',
      'orders',
      { q: 'RCC', state: 'paid', limit: 6 },
    ]);
    expect(ADMIN_QUERY_KEYS.orders({ limit: 6 })).not.toEqual(ADMIN_QUERY_KEYS.orders());

    expect(ADMIN_QUERY_KEYS.order('RCC-ORD-7K3M9QXA')).toEqual([
      'admin',
      'order',
      'RCC-ORD-7K3M9QXA',
    ]);
    expect(ADMIN_QUERY_KEYS.transactions()).toEqual([
      'admin',
      'transactions',
      { q: '', status: 'all', limit: 50 },
    ]);
    expect(ADMIN_QUERY_KEYS.activity()).toEqual(['admin', 'activity', 50]);
    expect(ADMIN_QUERY_KEYS.alerts()).toEqual(['admin', 'alerts', { filter: 'open', limit: 50 }]);
    expect(ADMIN_QUERY_KEYS.alerts('resolved', 20)).toEqual([
      'admin',
      'alerts',
      { filter: 'resolved', limit: 20 },
    ]);
    expect(ADMIN_QUERY_KEYS.providers()).toEqual(['admin', 'providers']);
    expect(ADMIN_QUERY_KEYS.switches()).toEqual(['admin', 'switches']);
    expect(ADMIN_QUERY_KEYS.analytics(30)).toEqual(['admin', 'analytics', 30]);
    expect(ADMIN_QUERY_KEYS.settings()).toEqual(['admin', 'settings']);
    expect(ADMIN_QUERY_KEYS.kyc()).toEqual(['admin', 'kyc']);
    expect(ADMIN_QUERY_KEYS.staff()).toEqual(['admin', 'staff']);
  });
});
