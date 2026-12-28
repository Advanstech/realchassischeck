'use client';

import { ArrowLeft, CircleCheck, RefreshCw, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SiteShell } from '@/components/site-shell';
import { friendlyError } from '@/lib/api';
import { isOrderId } from '@/lib/checkout';
import { useRequiredBuyer } from '@/lib/use-auth';

/**
 * Simulated gateway page for the API's mock payment driver. The mock driver points
 * `checkoutUrl` here with `order` (gateway order id), `ref` (order reference) and
 * `rccOrder` (our order id). This page must never call the status API: with the mock
 * driver the first status check is what marks the payment completed. "Pay now" simply
 * returns to our confirmation page, which asks the API — and the API asks the gateway.
 */
export function MockCheckoutView() {
  const params = useSearchParams();
  const rccOrder = params.get('rccOrder');
  const reference = params.get('ref');
  const gatewayOrder = params.get('order');
  const gate = useRequiredBuyer();

  if (gate.isPending || gate.isLocating) {
    return (
      <SiteShell>
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" aria-hidden="true" />
          <h1>Checking your secure session…</h1>
          <p>Confirming you are signed in before opening the payment page.</p>
        </main>
      </SiteShell>
    );
  }

  if (gate.isRedirecting) {
    return (
      <SiteShell>
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" aria-hidden="true" />
          <h1>Taking you to sign in…</h1>
          <p>
            Sign in to the buyer account that started this payment, then we will bring you straight
            back here.
          </p>
        </main>
      </SiteShell>
    );
  }

  if (!gate.account) {
    return (
      <SiteShell>
        <main className="container page-state" id="main">
          <RefreshCw size={36} aria-hidden="true" />
          <span className="eyebrow">SIMULATED GATEWAY</span>
          <h1>We couldn’t check your session.</h1>
          <p role="alert">{friendlyError(gate.error, 'Check your connection and try again.')}</p>
          <div className="state-actions">
            <button type="button" className="button navy" onClick={() => void gate.refetch()}>
              <RefreshCw size={16} /> Try again
            </button>
          </div>
        </main>
      </SiteShell>
    );
  }

  if (!isOrderId(rccOrder)) {
    return (
      <SiteShell>
        <main className="container page-state" id="main">
          <span className="eyebrow">SIMULATED GATEWAY</span>
          <h1>This payment link is incomplete.</h1>
          <p>
            The simulated gateway needs the order reference to continue. Start again from your
            vehicle preview.
          </p>
          <div className="state-actions">
            <Link href="/vin-check" className="button red">
              <ArrowLeft size={16} /> Start a new check
            </Link>
          </div>
        </main>
      </SiteShell>
    );
  }

  const returnHref = `/checkout/return?order=${encodeURIComponent(rccOrder)}`;
  const cancelHref = `${returnHref}&cancelled=1`;

  return (
    <SiteShell>
      <main className="container page-state checkout-mock" id="main">
        <span className="eyebrow">SIMULATED GATEWAY · TEST MODE</span>
        <h1>Review your payment</h1>
        <p>
          This page stands in for the hosted payment gateway while the live provider is switched
          off, so no real money moves. “Pay now” returns you to Real Chassis Check, which asks
          the gateway for the result — the simulated gateway reports the payment as completed.
        </p>
        <ul className="onboarding-summary checkout-facts" aria-label="Simulated payment">
          {reference ? (
            <li>
              <span>Order reference</span>
              <strong>{reference}</strong>
            </li>
          ) : null}
          {gatewayOrder ? (
            <li>
              <span>Gateway order</span>
              <strong>{gatewayOrder}</strong>
            </li>
          ) : null}
          <li>
            <span>Mode</span>
            <strong>Test — no money taken</strong>
          </li>
        </ul>
        <div className="state-actions">
          <Link href={returnHref} className="button red">
            <CircleCheck size={16} /> Pay now
          </Link>
          <Link href={cancelHref} className="button navy">
            <XCircle size={16} /> Cancel payment
          </Link>
        </div>
        <p className="checkout-note">
          Real Chassis Check never sees card numbers or wallet PINs. The gateway handles the
          payment and only confirms the result.
        </p>
      </main>
    </SiteShell>
  );
}
