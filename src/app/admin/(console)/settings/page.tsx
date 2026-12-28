import type { Metadata } from 'next';
import { AdminSettingsView } from './settings-view';

export const metadata: Metadata = {
  title: { absolute: 'Settings — Staff console — Real Chassis Check' },
  description: 'Manage buyer-facing settings and provider switches.',
  robots: { index: false, follow: false },
};

export default function AdminSettingsPage() {
  return <AdminSettingsView />;
}
