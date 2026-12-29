import type { Metadata } from 'next';
import { ArrowRight, MapPin, Navigation } from 'lucide-react';
import Link from 'next/link';
import { FaqSection } from '@/components/faq-section';
import { JsonLd } from '@/components/json-ld';
import { SiteShell } from '@/components/site-shell';
import { breadcrumbSchema, faqSchema, pageMetadata, schemaGraph } from '@/lib/seo';
import { FAQ_ENTRIES } from '@/lib/faq';

const MAP_QUERY = 'Caveman, East Legon, Accra';
const MAP_URL = `https://www.google.com/maps?q=${encodeURIComponent(MAP_QUERY)}&output=embed`;
const DIRECTIONS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY)}`;

export const metadata: Metadata = pageMetadata({
  title: 'VIN check help & FAQs — how to check a chassis number in Ghana | Real Chassis Check',
  description:
    'Answers on VIN and chassis number checks, report coverage and payments, plus how to reach Real Chassis Check at Caveman, East Legon, Accra.',
  path: '/help',
});

export default function HelpPage() {
  return (
    <SiteShell>
      <JsonLd
        data={schemaGraph([
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Help & FAQs', path: '/help' },
          ]),
          faqSchema(FAQ_ENTRIES),
        ])}
      />
      <main className="inner-page help-page" id="main">
        <section className="page-hero help-hero">
          <div className="container">
            <span className="eyebrow inverse">HELP & CONTACT</span>
            <h1>How can we help?</h1>
            <p>
              Find clear answers, start a free VIN check, or visit us at Caveman in East Legon,
              Accra.
            </p>
          </div>
        </section>

        <section className="container help-contact" aria-labelledby="help-contact-title">
          <div className="content-card help-contact-card">
            <span className="eyebrow">OUR ACCRA LOCATION</span>
            <h2 id="help-contact-title">Come and talk to us.</h2>
            <p>
              Need help with a vehicle check? Bring your VIN or report reference so we can guide
              you through the next step.
            </p>
            <address className="help-address">
              <MapPin size={24} aria-hidden="true" />
              <div>
                <strong>Caveman</strong>
                <span>East Legon, Accra</span>
                <span>Ghana</span>
              </div>
            </address>
            <a
              className="button navy"
              href={DIRECTIONS_URL}
              target="_blank"
              rel="noreferrer"
            >
              Get directions <Navigation size={16} aria-hidden="true" />
            </a>
            <Link className="help-check-link" href="/vin-check">
              Start with a free VIN check <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="help-map">
            <iframe
              title="Map showing Caveman, East Legon, Accra"
              src={MAP_URL}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </section>

        <FaqSection id="faqs" />

        <section className="bottom-cta">
          <div className="container">
            <div>
              <div className="eyebrow">READY WHEN YOU ARE</div>
              <h2>Start with the vehicle’s VIN.</h2>
            </div>
            <Link className="button red" href="/vin-check">
              Check a VIN for free <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
    </SiteShell>
  );
}
