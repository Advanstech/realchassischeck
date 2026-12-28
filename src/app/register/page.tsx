import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RegisterView } from './register-view';

export const metadata: Metadata = {
  title: { absolute: 'Create your account — Real Chassis Check' },
  description:
    'Create a Real Chassis Check buyer account with your name, email, phone number and a password.',
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterView />
    </Suspense>
  );
}
