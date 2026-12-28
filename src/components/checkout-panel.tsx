'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CreditCard, LockKeyhole, Smartphone, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { ApiRequestError, friendlyError } from '@/lib/api';
import {
  newIdempotencyKey,
  createOrder,
  payOrder,
  type OrderSummary,
  type PaymentMethod,
} from '@/lib/checkout';
import { AUTH_QUERY_KEY, currentPath, loginHref, useAuth } from '@/lib/use-auth';

const METHODS: ReadonlyArray<{
  readonly value: PaymentMethod;
  readonly title: string;
  readonly summary: string;
  readonly icon: LucideIcon;
}> = [
  {
    value: 'MOBILE_MONEY',
    title: 'Mobile money',
    summary: 'MTN MoMo, Telecel Cash or AT Money. Approve the prompt on your phone.',
    icon: Smartphone,
  },
  {
    value: 'CARD',
    title: 'Card',
    summary: 'Visa or Mastercard on the payment gateway’s secure page.',
    icon: CreditCard,
  },
];

interface PayAttempt {
  readonly signature: string;
  readonly phone: string;
  readonly email: string;
  readonly name: string;
}

function noopSubscribe() {
  return () => {};
}

function hashIsCheckout(): boolean {
  return window.location.hash === '#checkout';
}

function serverHashIsCheckout(): boolean {
  return false;
}

/**
 * Checkout on the preview price card (PAY-02…PAY-05). Payment belongs to a
 * signed-in buyer: signed-out visitors are sent to sign in and brought back to
 * `#checkout` with the form already open. The first tap creates the order with
 * one idempotency key, so double taps and retries never create two orders; a
 * retry after a gateway error only asks the API to start the payment again. The
 * browser then follows the checkout URL the API returns — the gateway's hosted
 * page, or our own return page, which polls until the API has confirmed the
 * payment server-to-server.
 */
export function CheckoutPanel({
  lookupPublicId,
  priceLabel,
}: {
  readonly lookupPublicId: string;
  readonly priceLabel: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  const [phoneInput, setPhoneInput] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('MOBILE_MONEY');
  const [payerNameInput, setPayerNameInput] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const redirecting = useRef(false);
  // Coming back from sign-in lands on `#checkout`: open the form for the buyer.
  const hashCheckout = useSyncExternalStore(noopSubscribe, hashIsCheckout, serverHashIsCheckout);
  // Reuse the contact details the buyer already gave us when registering until they edit them.
  const phone = phoneInput ?? auth.account?.phone ?? '';
  const email = emailInput ?? auth.account?.email ?? '';
  const payerName = payerNameInput ?? auth.account?.name ?? '';
  const attempt = useRef<{ key: string; order: OrderSummary | null; signature: string }>({
    key: newIdempotencyKey(),
    order: null,
    signature: '',
  });

  useEffect(() => {
    if (auth.isPending || auth.account || redirecting.current) return;
    if (!requested && !hashCheckout) return;
    redirecting.current = true;
    router.replace(loginHref(`${currentPath()}#checkout`));
  }, [auth.isPending, auth.account, requested, hashCheckout, router]);

  const pay = useMutation({
    mutationFn: async (input: PayAttempt) => {
      let order = attempt.current.order;
      if (!order) {
        order = await createOrder(
          {
            lookupPublicId,
            contactPhone: input.phone,
            contactEmail: input.email,
            consent: true,
          },
          attempt.current.key,
        );
        attempt.current = { ...attempt.current, order, signature: input.signature };
      }
      const paid = await payOrder(
        order.id,
        method === 'MOBILE_MONEY' && input.name
          ? { method, payerName: input.name }
          : { method },
      );
      window.location.assign(paid.checkoutUrl ?? `/checkout/return?order=${order.id}`);
      return paid;
    },
    onError: (error) => {
      if (error instanceof ApiRequestError && error.status === 401) {
        queryClient.setQueryData(AUTH_QUERY_KEY, null);
        router.push(loginHref(`${currentPath()}#checkout`));
      }
    },
  });

  function startCheckout() {
    if (auth.account) {
      setOpen(true);
      return;
    }
    if (auth.isPending) {
      setRequested(true);
      return;
    }
    router.push(loginHref(`${currentPath()}#checkout`));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!auth.account) {
      router.push(loginHref(`${currentPath()}#checkout`));
      return;
    }
    const signature = JSON.stringify([phone.trim(), email.trim()]);
    // A different phone or email is a different order; the old one simply expires.
    if (attempt.current.order && attempt.current.signature !== signature) {
      attempt.current = { key: newIdempotencyKey(), order: null, signature: '' };
    }
    pay.mutate({
      signature,
      phone: phone.trim(),
      email: email.trim(),
      name: payerName.trim(),
    });
  }

  const showForm = Boolean(auth.account) && (open || requested || hashCheckout);

  if (!showForm) {
    return (
      <div className="checkout-panel">
        <button type="button" className="button red" onClick={startCheckout}>
          Get the detailed report <ArrowRight size={16} />
        </button>
        <p className="checkout-note">
          Secure checkout with mobile money or card. You sign in first so the report and receipt
          stay in your account. No payment is confirmed until the gateway approves it.
        </p>
      </div>
    );
  }

  const pending = pay.isPending;

  return (
    <form className="stack-form checkout-form" onSubmit={submit} aria-label="Report checkout">
      <p className="checkout-intro">
        Tell us where to send the payment prompt and your receipt.
      </p>
      <div className="field-group">
        <label htmlFor="checkout-phone">Phone number</label>
        <input
          id="checkout-phone"
          className="field-input"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="024 123 4567"
          value={phone}
          onChange={(event) => {
            setPhoneInput(event.target.value);
            pay.reset();
          }}
          minLength={7}
          maxLength={24}
          required
          disabled={pending}
        />
        <p className="field-hint">Used for the mobile money prompt and delivery updates.</p>
      </div>
      <div className="field-group">
        <label htmlFor="checkout-email">Email address</label>
        <input
          id="checkout-email"
          className="field-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmailInput(event.target.value);
            pay.reset();
          }}
          maxLength={254}
          required
          disabled={pending}
        />
        <p className="field-hint">Your receipt and payment updates go here.</p>
      </div>
      <fieldset className="checkout-methods">
        <legend>Payment method</legend>
        {METHODS.map((option) => {
          const Icon = option.icon;
          const selected = method === option.value;
          return (
            <label
              key={option.value}
              className={selected ? 'checkout-method selected' : 'checkout-method'}
            >
              <input
                type="radio"
                name="checkout-method"
                value={option.value}
                checked={selected}
                onChange={() => {
                  setMethod(option.value);
                  pay.reset();
                }}
                disabled={pending}
                className="sr-only"
              />
              <span className="checkout-method-head">
                <Icon size={17} aria-hidden="true" />
                <strong>{option.title}</strong>
              </span>
              <span>{option.summary}</span>
            </label>
          );
        })}
      </fieldset>
      {method === 'MOBILE_MONEY' ? (
        <div className="field-group">
          <label htmlFor="checkout-payer-name">Name on your mobile money wallet</label>
          <input
            id="checkout-payer-name"
            className="field-input"
            type="text"
            autoComplete="name"
            value={payerName}
            onChange={(event) => {
              setPayerNameInput(event.target.value);
              pay.reset();
            }}
            minLength={2}
            maxLength={120}
            required
            disabled={pending}
          />
          <p className="field-hint">The wallet must be registered in this name.</p>
        </div>
      ) : null}
      <label className="checkout-consent" htmlFor="checkout-consent">
        <input
          id="checkout-consent"
          type="checkbox"
          checked={consent}
          onChange={(event) => {
            setConsent(event.target.checked);
            pay.reset();
          }}
          required
          disabled={pending}
        />
        <span>I agree to be contacted about this order and accept the sale terms and privacy notice.</span>
      </label>
      {pay.error ? (
        <p role="alert" className="form-error">
          {pay.error instanceof ApiRequestError && pay.error.status === 401
            ? 'Your session ended. Taking you to sign in…'
            : friendlyError(
                pay.error,
                'We could not start the payment. Check your details and try again.',
              )}
        </p>
      ) : null}
      <button type="submit" className="button red" disabled={pending}>
        {pending ? (
          'Starting secure checkout…'
        ) : (
          <>
            Pay {priceLabel} <LockKeyhole size={16} />
          </>
        )}
      </button>
      <p className="checkout-note">
        You’ll pay with the payment gateway. Your order is only paid once the gateway confirms
        the payment.
      </p>
    </form>
  );
}
