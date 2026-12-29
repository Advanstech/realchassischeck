import { JsonLd } from '@/components/json-ld';
import { pageMetadata, webSiteSchema } from '@/lib/seo';
import { HomeView } from './home-view';

export const metadata = pageMetadata({
  title: 'VIN & chassis number check in Ghana | Real Chassis Check',
  description:
    'Check any vehicle’s VIN or chassis number with Real Chassis Check, Ghana’s vehicle history platform. Free identity preview, then a detailed history report before you buy.',
  path: '/',
});

export default function Page() {
  return (
    <>
      <JsonLd data={webSiteSchema()} />
      <HomeView />
    </>
  );
}
