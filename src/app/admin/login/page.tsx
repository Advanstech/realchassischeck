import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StaffLoginView } from './staff-login-view';

export const metadata: Metadata = {
  title: { absolute: 'Staff sign-in — Real Chassis Check' },
  description: 'Sign in to the Real Chassis Check staff console.',
  robots: { index: false, follow: false },
};

export default function StaffLoginPage() {
  return (
    <Suspense fallback={null}>
      <StaffLoginView />
    </Suspense>
  );
}
