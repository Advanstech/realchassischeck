'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  RefreshCw,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SiteShell } from '@/components/site-shell';
import { ApiRequestError, friendlyError } from '@/lib/api';
import {
  MOBILE_MONEY_PROMPT_SECONDS,
  ORDER_POLL_INTERVAL_MS,
  PAYMENT_METHOD_LABELS,
  checkoutOutcome,
  getOrderStatus,
  isOrderId,
  shouldPollOrderStatus,
  type CheckoutOutcome,
  type OrderStatusResponse,
} from '@/lib/checkout';
import { formatDateTime, formatMoney } from '@/lib/format';
import { ORDER_STATUS_LABELS, ORDERS_QUERY_KEY } from '@/lib/orders';
import { AUTH_QUERY_KEY, useRequiredBuyer } from '@/lib/use-auth';

interface OutcomeCopy {
  readonly eyebrow: string;
  readonly title: string;
  readonly body: string;
}

const OUTCOME_COPY: Readonly<Record<CheckoutOutcome, OutcomeCopy>> = {
  confirmed: {
    eyebrow: 'PAYMENT CONFIRMED',
    title: 'Payment confirmed.',
    body: 'The payment gateway confirmed your payment. Your detailed report is being prepared and will appear in your account.',
  },
  pending: {
    eyebrow: 'WAITING FOR THE GATEWAY',
    title: 'Waiting for your payment…',
    body: 'We are checking with the payment gateway. Keep this page open — it updates on its own as soon as the payment is confirmed. Do not pay a second time.',
  },
  held: {
    eyebrow: 'PAYMENT HELD',
    title: 'Payment received — held for review.',
    body: 'The gateway confirmed a payment, but the amount did not match this order, so no report has been started yet. Our team checks held payments and will contact you using the details on the order.',
  },
  failed: {
    eyebrow: 'PAYMENT NOT COMPLETED',
    title: 'Payment failed.',
    body: 'The gateway did not complete the payment, so no report was ordered and no money was taken. If your statement shows a debit, contact your provider or our support with your order reference.',
  },
  expired: {
    eyebrow: 'ORDER EXPIRED',
    title: 'This order expired.',
    body: 'The payment window closed before the gateway confirmed a payment, so no money has been taken. Start a new check to get a fresh order and price.',
  },
  cancelled: {
    eyebrow: 'ORDER CANCELLED',
    title: 'This order was cancelled.',
    body: 'No payment has been taken for this order. Start again from the vehicle preview whenever you are ready.',
  },
  refunded: {
    eyebrow: 'PAYMENT REFUNDED',
    title: 'Payment refunded.',
    body: 'The payment for this order was returned to the original payment method. Your provider may take a few days to show it.',
  },
};

const OUTCOME_TONE: Readonly<Record<CheckoutOutcome, string>> = {
  confirmed: 'ok',
  pending: 'warn',
  held: 'warn',
  failed: 'bad',
  expired: 'bad',
  cancelled: 'bad',
  refunded: 'neutral',
};

/** SRS PAY-05: a 120 s prompt countdown, then help steps instead of a silent wait. */
function PromptCountdown({ retryHref }: { readonly retryHref: string }) {
  const [remaining, setRemaining] = useState(MOBILE_MONEY_PROMPT_SECONDS);

  useEffect(() => {
    const timer = window.setInterval(
      () => setRemaining((value) => (value > 0 ? value - 1 : 0)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, []);

  if (remaining === 0) {
    return (
      <div className="checkout-help">
        <strong>Didn’t get a prompt?</strong>
        <ul>
          <li>Check the phone has network signal and the SIM for this number is inserted.</li>
          <li>Make sure the wallet has enough balance for the full amount.</li>
          <li>Only one prompt can be open at a time; approve or dismiss the last one first.</li>
        </ul>
        <p>
          <Link href={retryHref}>Start the payment again</Link> to request a new prompt.
        </p>
      </div>
    );
  }

  const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  return (
    <p className="checkout-countdown">
      <Clock3 size={15} aria-hidden="true" /> Approve the prompt within <strong>{clock}</strong>
    </p>
  );
}

function OutcomeActions({
  outcome,
  retryHref,
  orderId,
}: {
  readonly outcome: CheckoutOutcome;
  readonly retryHref: string;
  readonly orderId: string;
}) {
  if (outcome === 'confirmed') {
    return (
      <div className="state-actions">
        <Link href={`/report/${orderId}`} className="button red">
          Open your report <ArrowRight size={16} />
        </Link>
        <Link href="/account" className="button navy">
          View your orders
        </Link>
        <Link href="/" className="button navy">
          <ArrowLeft size={16} /> Home
        </Link>
      </div>
    );
  }
  if (outcome === 'pending' || outcome === 'failed' || outcome === 'cancelled') {
    return (
      <div className="state-actions">
        <Link href={retryHref} className="button red">
          Try payment again <ArrowRight size={16} />
        </Link>
        <Link href="/help" className="button navy">
          Get help
        </Link>
      </div>
    );
  }
  if (outcome === 'held' || outcome === 'refunded') {
    return (
      <div className="state-actions">
        <Link href="/account" className="button red">
          Go to my account <ArrowRight size={16} />
        </Link>
        <Link href="/help" className="button navy">
          Get help
        </Link>
      </div>
    );
  }
  return (
    <div className="state-actions">
      <Link href="/vin-check" className="button red">
        Start a new check <ArrowRight size={16} />
      </Link>
      <Link href="/help" className="button navy">
        Get help
      </Link>
    </div>
  );
}

function OrderStatusView({
  orderId,
  cancelled,
}: {
  readonly orderId: string;
  readonly cancelled: boolean;
}) {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: ['order-status', orderId],
    queryFn: ({ signal }) => getOrderStatus(orderId, signal),
    retry: false,
    staleTime: 0,
    // SRS PAY-05: poll every 3 s while the gateway result is open; stop on settled or error.
    refetchInterval: (query) =>
      query.state.error
        ? false
        : shouldPollOrderStatus(query.state.data)
          ? ORDER_POLL_INTERVAL_MS
          : false,
  });

  const data: OrderStatusResponse | undefined = status.data;
  const outcome = data ? checkoutOutcome(data) : null;
  const sessionEnded = status.error instanceof ApiRequestError && status.error.status === 401;

  // A confirmed payment changes the buyer's order history; drop the cached list.
  useEffect(() => {
    if (outcome === 'confirmed') {
      void queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
    }
  }, [outcome, queryClient]);

  // The refresh token is gone: drop the cached account so the gate sends the buyer to sign in.
  useEffect(() => {
    if (sessionEnded) queryClient.setQueryData(AUTH_QUERY_KEY, null);
  }, [sessionEnded, queryClient]);

  if (status.isPending) {
    return (
      <main className="container page-state" id="main" aria-live="polite">
        <div className="loading-mark" aria-hidden="true" />
        <h1>Checking your payment…</h1>
        <p>Waiting for the payment gateway to confirm your payment.</p>
      </main>
    );
  }

  if (sessionEnded) {
    return (
      <main className="container page-state" id="main" aria-live="polite">
        <div className="loading-mark" aria-hidden="true" />
        <h1>Taking you to sign in…</h1>
        <p>Sign in to the buyer account that placed this order, then we will bring you back here.</p>
      </main>
    );
  }

  if (status.isError || !data || !outcome) {
    return (
      <main className="container page-state" id="main">
        <span className="eyebrow">PAYMENT STATUS UNAVAILABLE</span>
        <h1>We couldn’t check this payment.</h1>
        <p role="alert">
          {friendlyError(
            status.error,
            'The payment status could not be loaded. The service may be offline — your payment, if any, is safe to check again.',
          )}
        </p>
        <div className="state-actions">
          <button type="button" className="button navy" onClick={() => void status.refetch()}>
            <RefreshCw size={16} /> Check again
          </button>
          <Link href="/help" className="button red">
            Get help
          </Link>
        </div>
      </main>
    );
  }

  const order = data.order;
  const copy = OUTCOME_COPY[outcome];
  const retryHref = order.lookupPublicId ? `/preview/${order.lookupPublicId}` : '/';
  const amount = formatMoney(order.amountPesewas, order.currency);
  const cancelledNotice = outcome === 'pending' && cancelled;
  const promptVisible =
    outcome === 'pending' && !cancelled && order.paymentMethod === 'MOBILE_MONEY';
  const confirmedBody =
    outcome === 'confirmed' && data.reportReady
      ? 'The payment gateway confirmed your payment and your detailed report is ready in your account.'
      : copy.body;

  return (
    <main className="container page-state checkout-return" id="main" aria-live="polite">
      <span className="eyebrow">{copy.eyebrow}</span>
      <h1>{copy.title}</h1>
      <p>{confirmedBody}</p>

      {cancelledNotice ? (
        <div className="warning-message">
          <ShieldAlert size={20} aria-hidden="true" />
          <div>
            <strong>You cancelled on the payment page</strong>
            <p>
              No payment has been confirmed yet. If you already approved a prompt, confirmation
              can still arrive — this page keeps checking with the gateway.
            </p>
          </div>
        </div>
      ) : null}

      {promptVisible ? (
        <div className="checkout-prompt">
          <Smartphone size={20} aria-hidden="true" />
          <div>
            <strong>Approve the payment prompt on your phone.</strong>
            <p>
              We asked your mobile money provider to send a prompt to {order.contactHint}. Enter
              your mobile money PIN on your phone to approve {amount}.
            </p>
            <PromptCountdown retryHref={retryHref} />
          </div>
        </div>
      ) : null}

      <ul className="onboarding-summary checkout-facts" aria-label="Order summary">
        <li>
          <span>Order reference</span>
          <strong>{order.publicRef}</strong>
        </li>
        <li>
          <span>Amount</span>
          <strong>{amount}</strong>
        </li>
        {order.vin ? (
          <li>
            <span>VIN</span>
            <strong>{order.vin}</strong>
          </li>
        ) : null}
        <li>
          <span>Payment method</span>
          <strong>
            {order.paymentMethod ? PAYMENT_METHOD_LABELS[order.paymentMethod] : 'Not chosen yet'}
          </strong>
        </li>
        <li>
          <span>Status</span>
          <strong>
            <span
              className={
                OUTCOME_TONE[outcome] === 'neutral'
                  ? 'pill'
                  : `pill ${OUTCOME_TONE[outcome]}`
              }
            >
              {ORDER_STATUS_LABELS[order.status]}
            </span>
          </strong>
        </li>
        {order.paidAt ? (
          <li>
            <span>Paid</span>
            <strong>{formatDateTime(order.paidAt)}</strong>
          </li>
        ) : null}
      </ul>

      {outcome === 'pending' ? (
        <p className="checkout-poll-note">
          <RefreshCw size={13} aria-hidden="true" /> This page asks the gateway every 3 seconds.
          Unpaid orders expire at {formatDateTime(order.expiresAt)}.
        </p>
      ) : null}

      <OutcomeActions outcome={outcome} retryHref={retryHref} orderId={order.id} />
    </main>
  );
}

/** Gateway return page (PAY-06): confirmation always comes from the API, never the redirect. */
export function CheckoutReturnView() {
  const params = useSearchParams();
  const rawOrder = params.get('order');
  const cancelled = params.get('cancelled') === '1';
  const gate = useRequiredBuyer();

  return (
    <SiteShell>
      {gate.isPending || gate.isLocating ? (
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" aria-hidden="true" />
          <h1>Checking your secure session…</h1>
          <p>Confirming you are signed in before we check this payment.</p>
        </main>
      ) : gate.isRedirecting ? (
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" aria-hidden="true" />
          <h1>Taking you to sign in…</h1>
          <p>
            Sign in to the buyer account that placed this order, then we will bring you straight
            back here.
          </p>
        </main>
      ) : !gate.account ? (
        <main className="container page-state" id="main">
          <RefreshCw size={36} aria-hidden="true" />
          <span className="eyebrow">PAYMENT STATUS</span>
          <h1>We couldn’t check your session.</h1>
          <p role="alert">{friendlyError(gate.error, 'Check your connection and try again.')}</p>
          <div className="state-actions">
            <button type="button" className="button navy" onClick={() => void gate.refetch()}>
              <RefreshCw size={16} /> Try again
            </button>
          </div>
        </main>
      ) : isOrderId(rawOrder) ? (
        <OrderStatusView orderId={rawOrder} cancelled={cancelled} />
      ) : (
        <main className="container page-state" id="main">
          <span className="eyebrow">PAYMENT LINK INCOMPLETE</span>
          <h1>This payment link is incomplete.</h1>
          <p>
            The link is missing a valid order reference, so there is nothing to check. Start from
            the vehicle preview or open your account to see your orders.
          </p>
          <div className="state-actions">
            <Link href="/vin-check" className="button red">
              Start a new check <ArrowRight size={16} />
            </Link>
            <Link href="/account" className="button navy">
              Go to my account
            </Link>
          </div>
        </main>
      )}
    </SiteShell>
  );
}
