import type { Metadata } from 'next';
import { PreviewClient } from './preview-client';
import { getServerPreview } from '@/lib/server-preview';

export const metadata: Metadata = {
  title: { absolute: 'Free vehicle preview — Real Chassis Check' },
  description:
    'Review the live vehicle identity, source coverage and available record counts for your VIN.',
  robots: { index: false, follow: false },
};

export default async function PreviewPage({
  params,
}: {
  readonly params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  const initialData = await getServerPreview(publicId);
  return <PreviewClient publicId={publicId} initialData={initialData} />;
}
