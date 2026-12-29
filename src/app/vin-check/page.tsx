import type { Metadata } from 'next';
import { JsonLd } from '@/components/json-ld';
import { SiteShell } from '@/components/site-shell';
import { VinCheckExperience } from '@/components/vin-check-experience';
import { breadcrumbSchema, faqSchema, pageMetadata, schemaGraph } from '@/lib/seo';
import { FAQ_ENTRIES } from '@/lib/faq';

export const metadata: Metadata = pageMetadata({
  title: 'Free VIN & chassis number check in Ghana — vehicle history report | Real Chassis Check',
  description: 'Check a VIN or chassis number for free and see the vehicle’s identity and available history records before you buy a car in Ghana. Detailed reports from Real Chassis Check.',
  path: '/vin-check',
});

export default function VinCheckPage() {
  return (
    <SiteShell>
      <JsonLd
        data={schemaGraph([
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'VIN check', path: '/vin-check' },
          ]),
          faqSchema(FAQ_ENTRIES),
        ])}
      />
      <VinCheckExperience />
    </SiteShell>
  );
}
