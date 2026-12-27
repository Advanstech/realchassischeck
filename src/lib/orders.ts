import createClient from 'openapi-fetch';
import { requestError } from './api';
import { withSessionRefresh } from './auth';
import type { components, paths } from './generated/api';

/** Buyer order history for the dashboard (ACC-02). The API attaches orders by session. */
const client = createClient<paths>();

export type BuyerOrder = components['schemas']['OrderListDto']['orders'][number];
export type OrderStatus = BuyerOrder['status'];

export const ORDERS_QUERY_KEY = ['buyer', 'orders'] as const;

export function listMyOrders(limit = 50, signal?: AbortSignal): Promise<BuyerOrder[]> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/orders', {
      params: { query: { limit } },
      headers: { 'x-correlation-id': crypto.randomUUID() },
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data.orders;
  });
}

export const ORDER_STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
  CREATED: 'Created',
  PAYMENT_PENDING: 'Payment pending',
  PAYMENT_FAILED: 'Payment failed',
  EXPIRED: 'Expired',
  PAID: 'Paid',
  HELD: 'Held for review',
  FULFILLING: 'Preparing report',
  DELIVERED: 'Report ready',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
  CREDITED: 'Credited',
  CANCELLED: 'Cancelled',
};

export function orderStatusTone(status: OrderStatus): 'neutral' | 'ok' | 'warn' | 'bad' {
  if (status === 'PAID' || status === 'DELIVERED' || status === 'FULFILLING') return 'ok';
  if (status === 'CREATED' || status === 'PAYMENT_PENDING' || status === 'HELD') return 'warn';
  if (status === 'PAYMENT_FAILED' || status === 'FAILED' || status === 'EXPIRED' || status === 'CANCELLED') {
    return 'bad';
  }
  return 'neutral';
}
