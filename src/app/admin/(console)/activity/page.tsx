import type { Metadata } from 'next';
import { AdminActivityView } from './activity-view';

export const metadata: Metadata = {
  title: { absolute: 'Activity — Staff console — Real Chassis Check' },
  description: 'Staff audit log for Real Chassis Check.',
  robots: { index: false, follow: false },
};

export default function AdminActivityPage() {
  return <AdminActivityView />;
}
