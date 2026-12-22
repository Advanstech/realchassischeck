import type { Metadata } from 'next';
import { AccountView } from './account-view';

export const metadata: Metadata = {
  title: { absolute: 'My account — Real Chassis Check' },
  description: 'Manage your Real Chassis Check buyer profile and account security.',
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return <AccountView />;
}
