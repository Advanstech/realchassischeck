import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MockCheckoutView } from './mock-checkout-view';

export const metadata: Metadata = {
  title: { absolute: 'Simulated payment gateway — Real Chassis Check' },
  description: 'Test-mode stand-in for the hosted payment gateway.',
  robots: { index: false, follow: false },
};

export default function CheckoutMockPage() {
  return (
    <Suspense fallback={null}>
      <MockCheckoutView />
    </Suspense>
  );
}
