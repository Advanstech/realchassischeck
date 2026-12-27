import type { Metadata } from 'next';
import { AdminOverviewView } from './overview-view';

export const metadata: Metadata = {
  title: { absolute: 'Staff console — Real Chassis Check' },
  description: 'Operations overview for the Real Chassis Check staff console.',
  robots: { index: false, follow: false },
};

export default function AdminOverviewPage() {
  return <AdminOverviewView />;
}
