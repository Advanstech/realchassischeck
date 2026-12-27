import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ReportView } from './report-view';

export const metadata: Metadata = {
  title: { absolute: 'Vehicle history report — Real Chassis Check' },
  description:
    'Your Real Chassis Check vehicle history report with the Ghana import check, data coverage and payment receipt.',
  robots: { index: false, follow: false },
};

export default async function ReportPage({
  params,
}: {
  readonly params: Promise<{ ref: string }>;
}) {
  const { ref } = await params;
  return (
    <Suspense fallback={null}>
      <ReportView reference={ref} />
    </Suspense>
  );
}
