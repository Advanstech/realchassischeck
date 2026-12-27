import type { Metadata } from 'next';
import { AdminTransactionsView } from './transactions-view';

export const metadata: Metadata = {
  title: { absolute: 'Transactions — Staff console — Real Chassis Check' },
  description: 'Payment attempts across Real Chassis Check orders.',
  robots: { index: false, follow: false },
};

export default function AdminTransactionsPage() {
  return <AdminTransactionsView />;
}
