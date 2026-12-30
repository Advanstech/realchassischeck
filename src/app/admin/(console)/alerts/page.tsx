import type { Metadata } from 'next';
import { AdminAlertsView } from './alerts-view';

export const metadata: Metadata = {
  title: { absolute: 'Alerts and monitoring — Staff console — Real Chassis Check' },
  description: 'Operational alerts, queue depth and provider health for Real Chassis Check.',
  robots: { index: false, follow: false },
};

export default function AdminAlertsPage() {
  return <AdminAlertsView />;
}
