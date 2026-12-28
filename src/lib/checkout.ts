import createClient from 'openapi-fetch';
import { requestError } from './api';
import { withSessionRefresh } from './auth';
import type { components, paths } from './generated/api';

/**
 * Buyer checkout client (PAY-02…PAY-10). Creating an order is idempotent on the
 * client-generated key, paying returns the gateway page to send the buyer to, and
 * an order only becomes PAID after the API confirms the payment server-to-server
 * with the gateway — the return page polls `/status` instead of trusting the
 * redirect. Every call runs on the signed-in buyer's session: a 401 rotates the
 * refresh token once, and if the session is gone the screen sends the buyer to
 * sign in and back to checkout.
 */
const client = createClient<paths>();

export type OrderSummary = components['schemas']['OrderSummaryDto'];
export type OrderPayResponse = components['schemas']['OrderPayResponseDto'];
export type OrderStatusResponse = components['schemas']['OrderStatusResponseDto'];
export type OrderStatus = OrderSummary['status'];
export type PaymentMethod = NonNullable<components['schemas']['PayOrderDto']['method']>;
export type CreateOrderInput = components['schemas']['CreateOrderDto'];
export type PayOrderInput = components['schemas']['PayOrderDto'];

/** SRS PAY-05: poll every 3 s while the outcome is open; prompt countdown is 120 s. */
export const ORDER_POLL_INTERVAL_MS = 3000;
export const MOBILE_MONEY_PROMPT_SECONDS = 120;

/** 8–120 letters, numbers, dots, underscores, tildes or hyphens; a UUID fits. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

const ORDER_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Order ids are UUID v7 from the API; anything else never reaches the network. */
export function isOrderId(value: string | null | undefined): value is string {
  return typeof value === 'string' && ORDER_UUID.test(value);
}

export function createOrder(
  input: CreateOrderInput,
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<OrderSummary> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/orders', {
      params: { header: { 'Idempotency-Key': idempotencyKey } },
      body: input,
      headers: { 'x-correlation-id': crypto.randomUUID() },
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

/** Starts a hosted payment; the checkout URL may be the gateway page or our return page. */
export function payOrder(
  orderId: string,
  input: PayOrderInput,
  signal?: AbortSignal,
): Promise<OrderPayResponse> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.POST('/api/v1/orders/{id}/pay', {
      params: { path: { id: orderId } },
      body: input,
      headers: { 'x-correlation-id': crypto.randomUUID() },
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export function getOrderStatus(
  orderId: string,
  signal?: AbortSignal,
): Promise<OrderStatusResponse> {
  return withSessionRefresh(async () => {
    const { data, error, response } = await client.GET('/api/v1/orders/{id}/status', {
      params: { path: { id: orderId } },
      headers: { 'x-correlation-id': crypto.randomUUID() },
      signal,
    });
    if (error !== undefined || !data) throw requestError(response, error);
    return data;
  });
}

export const PAYMENT_METHOD_LABELS: Readonly<Record<PaymentMethod, string>> = {
  MOBILE_MONEY: 'Mobile money',
  CARD: 'Card',
};

const PENDING_STATUSES: readonly OrderStatus[] = ['CREATED', 'PAYMENT_PENDING'];

export function isPendingOrderStatus(status: OrderStatus): boolean {
  return PENDING_STATUSES.includes(status);
}

/** Poll only while the outcome is still open; confirmed, held and closed states stop it. */
export function shouldPollOrderStatus(data: OrderStatusResponse | undefined): boolean {
  if (!data) return true;
  return !data.reportReady && isPendingOrderStatus(data.order.status);
}

export type CheckoutOutcome =
  | 'confirmed'
  | 'pending'
  | 'held'
  | 'failed'
  | 'expired'
  | 'cancelled'
  | 'refunded';

const OUTCOMES: Readonly<Record<OrderStatus, CheckoutOutcome>> = {
  CREATED: 'pending',
  PAYMENT_PENDING: 'pending',
  PAYMENT_FAILED: 'failed',
  EXPIRED: 'expired',
  PAID: 'confirmed',
  HELD: 'held',
  FULFILLING: 'confirmed',
  DELIVERED: 'confirmed',
  FAILED: 'failed',
  REFUNDED: 'refunded',
  CREDITED: 'refunded',
  CANCELLED: 'cancelled',
};

/** `reportReady` is the API's word on PAID; the order status picks the explanation. */
export function checkoutOutcome(status: OrderStatusResponse): CheckoutOutcome {
  if (status.reportReady) return 'confirmed';
  return OUTCOMES[status.order.status];
}
