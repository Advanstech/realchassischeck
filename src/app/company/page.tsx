import type { Metadata } from 'next';
import {
  ArrowRight,
  Building2,
  Check,
  Globe2,
  HeartHandshake,
  ScanLine,
  ShieldCheck,
  Ship,
  Target,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { SiteShell } from '@/components/site-shell';
import { CompanyScrollEffects } from './company-scroll-effects';

const description =
  'Real Chassis Check is building a Ghana-focused vehicle history platform to help buyers and businesses make clearer, more informed decisions.';

export const metadata: Metadata = {
  title: { absolute: 'Our company & mission | Real Chassis Check' },
  description,
  openGraph: {
    title: 'Real Chassis Check — Built for trust. Designed for Ghana.',
    description:
      'Our mission is to make vehicle history easier to understand, more accessible and relevant to Ghanaian buyers and businesses.',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
};

const goals = [
  {
    icon: ShieldCheck,
    title: 'Fewer hidden surprises',
    text: 'Help buyers review available accident, title, mileage and ownership records before committing to a vehicle.',
  },
  {
    icon: Ship,
    title: 'Better import decisions',
    text: 'Bring advisory Ghana import information into the vehicle-history journey and point people to official checks.',
  },
  {
    icon: HeartHandshake,
    title: 'More accessible information',
    text: 'Work toward plain-language reports and familiar local payment options as the platform develops.',
  },
  {
    icon: Building2,
    title: 'Stronger business workflows',
    text: 'Explore clearer ways for vehicle businesses to organise checks and report dossiers in future phases.',
  },
];

const productVision = [
  {
    icon: Globe2,
    title: 'History across borders',
    text: 'The proposal describes a wider regional direction. The SRS defines US and Canada data for launch, a Europe-partner route in a later phase, and no Japan source for launch. Broader coverage depends on verified data sources.',
  },
  {
    icon: Ship,
    title: 'Ghana-aware import guidance',
    text: 'The product plan includes advisory import checks and links to official tools. Rules need confirmation, and a report cannot replace an official import decision or legal advice.',
  },
  {
    icon: HeartHandshake,
    title: 'A familiar way to pay and understand',
    text: 'The roadmap includes cedi pricing, mobile money and plain-language reports. Report checkout now starts from the vehicle preview with mobile money or card; additional language support is a future goal.',
  },
  {
    icon: ScanLine,
    title: 'Technology that makes checking simpler',
    text: 'Future phases propose AI-assisted VIN photo reading, with the buyer confirming the characters, alongside organised dossiers and further delivery options.',
  },
];

const audiences = [
  {
    icon: Users,
    title: 'Buyers and guests',
    text: 'Start with a free vehicle identity check and understand what information may be available before deciding what to do next.',
  },
  {
    icon: Building2,
    title: 'Dealers and vehicle businesses',
    text: 'Future business workflows aim to help dealerships, garages and rental operators organise vehicle checks and reports.',
  },
  {
    icon: Ship,
    title: 'Import professionals',
    text: 'Help importers, exporters and port professionals consider available records as part of cross-border decisions.',
  },
  {
    icon: ShieldCheck,
    title: 'Institutional teams',
    text: 'Explore potential ways to support organisations that need vehicle information, subject to scope and data access.',
  },
];

const principles = [
  {
    number: '01',
    title: 'Show what we know',
    text: 'Make the source and scope of available records understandable. Missing records are not proof that a vehicle has no issues.',
  },
  {
    number: '02',
    title: 'Keep people in control',
    text: 'Start with a free vehicle identity check and keep detailed history separate so people can make an informed choice.',
  },
  {
    number: '03',
    title: 'Build for real decisions',
    text: 'Complement, rather than replace, independent inspections and official checks with useful vehicle-history information.',
  },
];

export default function CompanyPage() {
  return (
    <SiteShell>
      <main className="company-page" id="main">
        <CompanyScrollEffects />
        <section className="company-hero">
          <div className="container company-hero-grid">
            <div className="company-hero-copy" data-company-reveal>
              <div className="eyebrow">
                <span className="status-dot" aria-hidden="true" /> ABOUT REAL CHASSIS CHECK
              </div>
              <h1>
                Built for trust.
                <br />
                Designed for <span>Ghana.</span>
              </h1>
              <p className="company-lead">
                A vehicle’s past shouldn’t be a mystery. We’re building a clearer way to understand
                it — for the people who buy, import and work with vehicles every day.
              </p>
              <Link href="/vin-check" className="button red">
                Explore a VIN check <ArrowRight size={17} />
              </Link>
            </div>
            <div className="company-mission-card" data-company-reveal>
              <div className="company-mission-icon">
                <Globe2 size={38} aria-hidden="true" />
              </div>
              <span className="eyebrow">LOCAL UNDERSTANDING. GLOBAL PERSPECTIVE.</span>
              <h2>
                One vehicle.
                <br />A world of history.
              </h2>
              <p>
                A Ghana-focused experience built around available records from supported sources.
              </p>
              <div className="company-region-list">
                <span>US &amp; Canada</span>
                <ArrowRight size={19} aria-hidden="true" />
                <strong>Ghana</strong>
              </div>
              <div className="company-card-note">
                Product direction · Coverage depends on available sources
              </div>
            </div>
          </div>
        </section>

        <section className="container section company-intro">
          <div data-company-reveal>
            <div className="eyebrow">WHO WE ARE</div>
            <h2>
              Vehicle intelligence.
              <br />
              Not a car marketplace.
            </h2>
          </div>
          <div data-company-reveal>
            <p>
              Real Chassis Check is a vehicle-history and VIN-verification platform being developed
              for Ghanaian buyers and the businesses that support them. Our focus is information:
              helping people look beyond a vehicle’s appearance and understand records returned by
              supported data sources.
            </p>
            <p>
              The vision brings international vehicle history together with local context. From
              someone checking a car to a business planning an import, we want the sources,
              limitations and next steps to be easier to understand.
            </p>
            <p className="company-principle">
              <Check size={18} aria-hidden="true" />
              We don’t sell cars. We help people make more informed vehicle decisions.
            </p>
          </div>
        </section>

        <section className="company-goals">
          <div className="container section">
            <div className="section-heading" data-company-reveal>
              <div>
                <div className="eyebrow">WHAT WE WANT TO ACHIEVE</div>
                <h2>More clarity. Less uncertainty.</h2>
              </div>
              <p>
                Our ambitions for a more informed
                <br />
                vehicle market in Ghana and beyond.
              </p>
            </div>
            <div className="checks-grid">
              {goals.map(({ icon: Icon, title, text }, index) => (
                <article className="check-card" data-company-reveal key={title}>
                  <div className="check-icon">
                    <Icon size={25} aria-hidden="true" />
                  </div>
                  <span className="card-number">0{index + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="container section company-vision">
          <div className="company-vision-copy" data-company-reveal>
            <div className="eyebrow">OUR PRODUCT VISION</div>
            <h2>
              Global records.
              <br />A locally relevant experience.
            </h2>
            <p className="company-lead">
              Our proposal sets out a platform that puts useful information first, then helps people
              take the next step with confidence.
            </p>
            <div className="company-status">
              <Target size={20} aria-hidden="true" />
              <div>
                <strong>A direction, not a promise of live features.</strong>
                <p>
                  This preview supports free VIN checks, secure sign-in and full-report checkout
                  from the vehicle preview. Live payments are switched on only after the
                  go/no-go. Capabilities below are product plans, not a guarantee that those
                  features are live.
                </p>
              </div>
            </div>
          </div>
          <div className="company-vision-list">
            {productVision.map(({ icon: Icon, title, text }) => (
              <article data-company-reveal key={title}>
                <Icon size={23} aria-hidden="true" />
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="company-audience">
          <div className="container section">
            <div className="center-heading" data-company-reveal>
              <div className="eyebrow">WHO WE ARE BUILDING FOR</div>
              <h2>Different journeys. Shared peace of mind.</h2>
              <p>From a single vehicle check to businesses working across borders.</p>
            </div>
            <div className="company-audience-grid">
              {audiences.map(({ icon: Icon, title, text }) => (
                <article data-company-reveal key={title}>
                  <Icon size={26} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="container section company-values">
          <div data-company-reveal>
            <div className="eyebrow">THE PRINCIPLES BEHIND OUR WORK</div>
            <h2>Trust starts with being clear.</h2>
          </div>
          <div className="company-values-grid">
            {principles.map(({ number, title, text }) => (
              <article data-company-reveal key={number}>
                <span>{number}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bottom-cta">
          <div className="container" data-company-reveal>
            <div>
              <div className="eyebrow">OUR MISSION, IN ONE LINE</div>
              <h2>
                Make vehicle history clearer.
                <br />
                Make the next decision better.
              </h2>
            </div>
            <Link className="button red" href="/vin-check">
              Explore the experience <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      </main>
    </SiteShell>
  );
}
