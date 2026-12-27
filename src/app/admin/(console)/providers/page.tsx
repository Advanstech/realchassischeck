import type { Metadata } from 'next';
import { AdminProvidersView } from './providers-view';

export const metadata: Metadata = {
  title: { absolute: 'Providers — Staff console — Real Chassis Check' },
  description: 'Provider health and feature switches for Real Chassis Check.',
  robots: { index: false, follow: false },
};

export default function AdminProvidersPage() {
  return <AdminProvidersView />;
}
