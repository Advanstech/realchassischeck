import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CheckoutReturnView } from './return-view';

export const metadata: Metadata = {
  title: { absolute: 'Payment status — Real Chassis Check' },
  description: 'Check whether the payment gateway has confirmed your report payment.',
  robots: { index: false, follow: false },
};

export default function CheckoutReturnPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutReturnView />
    </Suspense>
  );
}
