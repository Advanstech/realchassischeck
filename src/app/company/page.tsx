import type { Metadata } from 'next';
import { ArrowRight, Building2 } from 'lucide-react';
import Link from 'next/link';
import { SiteShell } from '@/components/site-shell';

export const metadata: Metadata = {
  title: { absolute: 'Presbec Ghana Limited | Real Chassis Check' },
  description: 'Presbec Ghana Limited is the parent company of Real Chassis Check.',
};

export default function CompanyPage() {
  return (
    <SiteShell>
      <main className="inner-page" id="main">
        <section className="page-hero company-hero">
          <div className="container">
            <span className="eyebrow inverse">THE COMPANY BEHIND REAL CHASSIS CHECK</span>
            <h1>Presbec Ghana Limited</h1>
            <p>The parent company of Real Chassis Check.</p>
          </div>
        </section>
        <div className="container company-layout">
          <section className="content-card company-profile" aria-labelledby="company-profile-title">
            <span className="eyebrow">COMPANY PROFILE</span>
            <h2 id="company-profile-title">More about Presbec.</h2>
            <p>
              The detailed company profile will be added here when Presbec Ghana Limited provides
              its content.
            </p>
          </section>
          <aside className="content-card company-relation" aria-labelledby="company-relation-title">
            <Building2 size={32} aria-hidden="true" />
            <span className="eyebrow">OUR STRUCTURE</span>
            <h2 id="company-relation-title">Parent company</h2>
            <p>Real Chassis Check is part of Presbec Ghana Limited.</p>
            <Link href="/" className="button navy">
              Back to Real Chassis Check <ArrowRight size={16} />
            </Link>
          </aside>
        </div>
      </main>
    </SiteShell>
  );
}
