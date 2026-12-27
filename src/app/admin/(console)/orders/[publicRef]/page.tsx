import type { Metadata } from 'next';
import { AdminOrderDetailView } from './order-detail-view';

export const metadata: Metadata = {
  title: { absolute: 'Order — Staff console — Real Chassis Check' },
  description: 'Order detail for the Real Chassis Check staff console.',
  robots: { index: false, follow: false },
};

export default async function AdminOrderPage({
  params,
}: {
  readonly params: Promise<{ publicRef: string }>;
}) {
  const { publicRef } = await params;
  return <AdminOrderDetailView publicRef={publicRef} />;
}
