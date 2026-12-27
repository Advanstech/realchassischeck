'use client';

import { useMutation } from '@tanstack/react-query';
import { ArrowRight, CreditCard, LockKeyhole, Smartphone, type LucideIcon } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { friendlyError } from '@/lib/api';
import {
  newIdempotencyKey,
  createOrder,
  payOrder,
  type OrderSummary,
  type PaymentMethod,
} from '@/lib/checkout';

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

/**
 * Checkout on the preview price card (PAY-02…PAY-05). The first tap creates the
 * order with one idempotency key, so double taps and retries never create two
 * orders; a retry after a gateway error only asks the API to start the payment
 * again. The browser then follows the checkout URL the API returns — the
 * gateway's hosted page, or our own return page, which polls until the API has
 * confirmed the payment server-to-server.
 */
export function CheckoutPanel({
  lookupPublicId,
  priceLabel,
}: {
  readonly lookupPublicId: string;
  readonly priceLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('MOBILE_MONEY');
  const [payerName, setPayerName] = useState('');
  const [consent, setConsent] = useState(false);
  const attempt = useRef<{ key: string; order: OrderSummary | null; signature: string }>({
    key: newIdempotencyKey(),
    order: null,
    signature: '',
  });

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
  });

  function submit(event: FormEvent) {
    event.preventDefault();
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

  if (!open) {
    return (
      <div className="checkout-panel">
        <button type="button" className="button red" onClick={() => setOpen(true)}>
          Get the detailed report <ArrowRight size={16} />
        </button>
        <p className="checkout-note">
          Secure checkout with mobile money or card. No payment is confirmed until the gateway
          approves it.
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
            setPhone(event.target.value);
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
            setEmail(event.target.value);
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
              setPayerName(event.target.value);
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
          {friendlyError(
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
