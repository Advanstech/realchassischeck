import { describe, expect, it } from 'vitest';
import {
  checkoutOutcome,
  isOrderId,
  isPendingOrderStatus,
  newIdempotencyKey,
  shouldPollOrderStatus,
  type OrderStatus,
  type OrderStatusResponse,
} from './checkout';

const ORDER_ID = '0192f3a4-5b6c-7d8e-9f01-23456789abcd';

function statusResponse(
  status: OrderStatus,
  overrides: Partial<OrderStatusResponse> = {},
): OrderStatusResponse {
  return {
    order: {
      id: ORDER_ID,
      publicRef: 'RCC-ORD-7K3M9QXA',
      lookupPublicId: 'RCC-TEST2345',
      vin: '1HGCM82633A004352',
      status,
      amountPesewas: 14_900,
      currency: 'GHS',
      contactHint: '+233 •• ••• 4567',
      paymentMethod: 'MOBILE_MONEY',
      paidAt: null,
      expiresAt: '2026-12-25T12:15:00.000Z',
      createdAt: '2026-12-25T12:00:00.000Z',
      updatedAt: '2026-12-25T12:00:00.000Z',
    },
    payment: null,
    reportReady: false,
    ...overrides,
  };
}

describe('checkout order ids', () => {
  it('accepts the uuid v7 ids the API issues', () => {
    expect(isOrderId(ORDER_ID)).toBe(true);
    expect(isOrderId(ORDER_ID.toUpperCase())).toBe(true);
  });

  it('rejects anything that is not a uuid v7 before it reaches the network', () => {
    expect(isOrderId(null)).toBe(false);
    expect(isOrderId(undefined)).toBe(false);
    expect(isOrderId('')).toBe(false);
    expect(isOrderId('not-a-uuid')).toBe(false);
    expect(isOrderId('11111111-1111-4111-8111-111111111111')).toBe(false);
    expect(isOrderId('0192f3a4-5b6c-7d8e-0f01-23456789abcd')).toBe(false);
  });
});

describe('idempotency keys', () => {
  it('generates a key the API accepts (8–120 safe characters, unique per attempt)', () => {
    const first = newIdempotencyKey();
    const second = newIdempotencyKey();
    expect(first).toMatch(/^[A-Za-z0-9._~-]{8,120}$/);
    expect(second).toMatch(/^[A-Za-z0-9._~-]{8,120}$/);
    expect(first).not.toBe(second);
  });
});

describe('order status polling', () => {
  it('polls only while the order is open', () => {
    expect(isPendingOrderStatus('CREATED')).toBe(true);
    expect(isPendingOrderStatus('PAYMENT_PENDING')).toBe(true);
    expect(isPendingOrderStatus('PAID')).toBe(false);
    expect(isPendingOrderStatus('HELD')).toBe(false);
  });

  it('keeps polling until the first status arrives', () => {
    expect(shouldPollOrderStatus(undefined)).toBe(true);
  });

  it('continues for pending orders and stops once the outcome is settled', () => {
    expect(shouldPollOrderStatus(statusResponse('PAYMENT_PENDING'))).toBe(true);
    expect(shouldPollOrderStatus(statusResponse('CREATED'))).toBe(true);
    expect(
      shouldPollOrderStatus(statusResponse('PAID', { reportReady: true })),
    ).toBe(false);
    expect(shouldPollOrderStatus(statusResponse('HELD'))).toBe(false);
    expect(shouldPollOrderStatus(statusResponse('PAYMENT_FAILED'))).toBe(false);
    expect(shouldPollOrderStatus(statusResponse('EXPIRED'))).toBe(false);
    expect(shouldPollOrderStatus(statusResponse('CANCELLED'))).toBe(false);
  });
});

describe('checkout outcomes', () => {
  it('treats only the server-confirmed paid states as confirmed', () => {
    expect(checkoutOutcome(statusResponse('PAID', { reportReady: true }))).toBe('confirmed');
    expect(checkoutOutcome(statusResponse('FULFILLING', { reportReady: true }))).toBe('confirmed');
    expect(checkoutOutcome(statusResponse('DELIVERED', { reportReady: true }))).toBe('confirmed');
  });

  it('maps every closed status to its explanation', () => {
    expect(checkoutOutcome(statusResponse('CREATED'))).toBe('pending');
    expect(checkoutOutcome(statusResponse('PAYMENT_PENDING'))).toBe('pending');
    expect(checkoutOutcome(statusResponse('HELD'))).toBe('held');
    expect(checkoutOutcome(statusResponse('PAYMENT_FAILED'))).toBe('failed');
    expect(checkoutOutcome(statusResponse('FAILED'))).toBe('failed');
    expect(checkoutOutcome(statusResponse('EXPIRED'))).toBe('expired');
    expect(checkoutOutcome(statusResponse('CANCELLED'))).toBe('cancelled');
    expect(checkoutOutcome(statusResponse('REFUNDED'))).toBe('refunded');
    expect(checkoutOutcome(statusResponse('CREDITED'))).toBe('refunded');
  });

  it('never confirms from the order status alone when the API says the report is not ready', () => {
    expect(checkoutOutcome(statusResponse('PAID'))).toBe('confirmed');
    expect(checkoutOutcome(statusResponse('HELD', { reportReady: false }))).toBe('held');
  });
});
