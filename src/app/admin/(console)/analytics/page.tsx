import type { Metadata } from 'next';
import { AdminAnalyticsView } from './analytics-view';

export const metadata: Metadata = {
  title: { absolute: 'Analytics — Staff console — Real Chassis Check' },
  description: 'Order, payment, delivery and revenue analytics for Real Chassis Check.',
  robots: { index: false, follow: false },
};

export default function AdminAnalyticsPage() {
  return <AdminAnalyticsView />;
}
