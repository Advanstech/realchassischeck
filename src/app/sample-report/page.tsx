import type { Metadata } from 'next';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  CheckCircle2,
  Gauge,
  History,
  ShieldCheck,
  TriangleAlert,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { AnansiCompanion } from '@/components/anansi-companion';
import { CountryName } from '@/components/country-name';
import { SiteShell } from '@/components/site-shell';
import { SAMPLE_VIN } from '@/lib/vin';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Sample vehicle history report — see what a VIN check reveals | Real Chassis Check',
  description:
    'See an illustrative Real Chassis Check report: vehicle identity, accident and damage, mileage, ownership, title and recall sections built from a VIN or chassis number.',
  path: '/sample-report',
});

const sections = [
  {
    icon: TriangleAlert,
    title: 'Accident & damage',
    text: 'A detailed report can include reported collisions, structural damage, salvage and flood records when available.',
  },
  {
    icon: Gauge,
    title: 'Mileage history',
    text: 'Recorded mileage entries can be compared over time to identify gaps or possible odometer inconsistencies.',
  },
  {
    icon: History,
    title: 'Ownership & title',
    text: 'Available ownership events, title brands and vehicle-use records help explain how the vehicle changed hands.',
  },
  {
    icon: Wrench,
    title: 'Service & recalls',
    text: 'Available maintenance entries and open safety recalls are organised alongside the rest of the vehicle story.',
  },
];

export default function SampleReportPage() {
  return (
    <SiteShell>
      <main className="inner-page" id="main">
        <section className="page-hero sample-hero">
          <div className="container">
            <Link href="/" className="back-link">
              <ArrowLeft size={16} /> Back to the live VIN check
            </Link>
            <span className="sample-label">ILLUSTRATIVE SAMPLE · NOT A LIVE LOOKUP</span>
            <h1>See how a vehicle story comes together.</h1>
            <p>
              This sample explains the report experience using fictional example data. It does not
              describe a real vehicle’s history.
            </p>
            <AnansiCompanion note="2003 Honda Accord EX · Sedan · 3.0L V6 · Built in the United States." />
          </div>
        </section>
        <div className="container sample-layout">
          <section className="content-card sample-identity" aria-labelledby="sample-vehicle">
            <div className="card-heading">
              <div>
                <span className="eyebrow">SAMPLE VEHICLE</span>
                <h2 id="sample-vehicle">2003 Honda Accord</h2>
              </div>
              <Car size={32} />
            </div>
            <p>EX · Sedan · 3.0L V6 · United States</p>
            <div className="sample-vin">
              VIN <strong>{SAMPLE_VIN}</strong>
            </div>
            <dl className="details-grid">
              <div>
                <dt>Make</dt>
                <dd>Honda</dd>
              </div>
              <div>
                <dt>Model year</dt>
                <dd>2003</dd>
              </div>
              <div>
                <dt>Body type</dt>
                <dd>Sedan</dd>
              </div>
              <div>
                <dt>Origin</dt>
                <dd>
                  <CountryName country="United States" />
                </dd>
              </div>
            </dl>
          </section>
          <section className="sample-sections" aria-label="Sample detailed report sections">
            {sections.map(({ icon: Icon, title, text }) => (
              <article className="content-card" key={title}>
                <div className="sample-section-icon">
                  <Icon size={23} />
                </div>
                <div>
                  <h2>{title}</h2>
                  <p>{text}</p>
                  <span>
                    <CheckCircle2 size={14} /> Example section
                  </span>
                </div>
              </article>
            ))}
          </section>
          <aside className="price-card sample-note">
            <ShieldCheck size={28} />
            <h2>A sample, clearly labelled.</h2>
            <p>
              A live preview only shows data returned by the connected provider. Missing records
              never appear as a guaranteed clean history.
            </p>
            <Link href="/vin-check" className="button red">
              Check your VIN <ArrowRight size={16} />
            </Link>
          </aside>
        </div>
      </main>
    </SiteShell>
  );
}
