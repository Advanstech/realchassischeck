import type { Metadata } from 'next';
import { AdminOrdersView } from './orders-view';

export const metadata: Metadata = {
  title: { absolute: 'Orders — Staff console — Real Chassis Check' },
  description: 'Search and filter checks across Real Chassis Check.',
  robots: { index: false, follow: false },
};

export default function AdminOrdersPage() {
  return <AdminOrdersView />;
}
