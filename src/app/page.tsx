import type { Metadata } from 'next';
import { HomeView } from './home-view';

export const metadata: Metadata = {
  title: { absolute: 'Real Chassis Check — Know the history. Drive with confidence.' },
  description:
    'Run a live VIN check and explore vehicle history reports for individuals, dealers and import businesses.',
  openGraph: {
    title: 'Real Chassis Check — Every vehicle has a story.',
    description:
      'Know what is behind the wheel with VIN checks and detailed vehicle history dossiers.',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
};

export default function Page() {
  return <HomeView />;
}
