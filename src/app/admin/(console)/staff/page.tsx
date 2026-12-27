import type { Metadata } from 'next';
import { AdminStaffView } from './staff-view';

export const metadata: Metadata = {
  title: { absolute: 'Staff — Staff console — Real Chassis Check' },
  description: 'Manage staff accounts and roles for Real Chassis Check.',
  robots: { index: false, follow: false },
};

export default function AdminStaffPage() {
  return <AdminStaffView />;
}
