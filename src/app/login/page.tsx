import type { Metadata } from 'next';
import { LoginView } from './login-view';

export const metadata: Metadata = {
  title: { absolute: 'Log in or create an account — Real Chassis Check' },
  description:
    'Sign in securely to Real Chassis Check with a one-time code sent to your phone or email.',
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return <LoginView />;
}
