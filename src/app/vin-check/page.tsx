import type { Metadata } from 'next';
import { SiteShell } from '@/components/site-shell';
import { VinCheckExperience } from '@/components/vin-check-experience';

const description =
  'Run a free VIN check with Real Chassis Check. Review available vehicle details, record counts and source coverage before choosing a full report.';

export const metadata: Metadata = {
  title: { absolute: 'Free VIN check | Real Chassis Check' },
  description,
  openGraph: {
    title: 'The VIN is small. The story isn’t.',
    description,
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
};

export default function VinCheckPage() {
  return (
    <SiteShell>
      <VinCheckExperience />
    </SiteShell>
  );
}
