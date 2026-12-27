import type { Metadata } from 'next';
import { AdminKycView } from './kyc-view';

export const metadata: Metadata = {
  title: { absolute: 'KYC review — Staff console — Real Chassis Check' },
  description: 'Review buyer identity submissions for Real Chassis Check.',
  robots: { index: false, follow: false },
};

export default function AdminKycPage() {
  return <AdminKycView />;
}
