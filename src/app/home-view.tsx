'use client';

import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Car,
  Check,
  ChevronDown,
  CircleCheck,
  FileSearch,
  FileText,
  Gauge,
  Globe2,
  History,
  Info,
  Search,
  ShieldCheck,
  Ship,
  TriangleAlert,
  Users,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AnansiHero } from '@/components/anansi-hero';
import { FaqSection } from '@/components/faq-section';
import { LookupCard } from '@/components/lookup-card';
import { SiteShell } from '@/components/site-shell';
import { VehicleParallax } from '@/components/vehicle-parallax';

const SHOW_ANANSI_HERO = true;
// Set false to restore the original static strip with inline icons.
const SHOW_AUDIENCE_SCROLL_REVEAL = true;

const audiences = [
  { icon: Users, label: 'Individuals' },
  { icon: Car, label: 'Auto dealers' },
  { icon: Ship, label: 'Ports & importers' },
  { icon: Building2, label: 'Businesses' },
];

const checks = [
  {
    icon: TriangleAlert,
    title: 'Accident & damage history',
    text: 'Uncover reported accidents, structural damage, and flood or salvage records.',
  },
  {
    icon: Gauge,
    title: 'Mileage & odometer',
    text: 'Compare recorded mileage and spot potential odometer inconsistencies.',
  },
  {
    icon: Users,
    title: 'Ownership & title records',
    text: 'Understand previous ownership, title status, and how a vehicle was used.',
  },
  {
    icon: Wrench,
    title: 'Service & recall history',
    text: 'Explore available maintenance records and outstanding safety recalls.',
  },
];

const steps = [
  {
    icon: Search,
    title: 'Enter the VIN',
    text: 'Find the 17-character VIN on the vehicle or its registration documents.',
  },
  {
    icon: FileSearch,
    title: 'See the free details',
    text: 'Start with the basics: vehicle identity, specifications, and country of origin.',
  },
  {
    icon: FileText,
    title: 'Explore the available history',
    text: 'Review record counts and coverage before deciding whether to unlock a detailed report.',
  },
];

const businessJourney = [
  {
    title: 'Vehicle checks across the USA, Europe, and Asia',
    text: 'Bring cross-border vehicle verification into one clear, everyday workflow.',
  },
  {
    title: 'History dossiers, all in one place',
    text: 'Keep organised vehicle records and report dossiers together as your work moves forward.',
  },
  {
    title: 'A dedicated experience for your organisation',
    text: 'Support team-ready workflows with a workspace shaped around your organisation.',
  },
];

function subscribeHydration() {
  return () => {};
}

const serverHydration = () => false;
const clientHydration = () => true;

export function HomeView() {
  const ready = useSyncExternalStore(subscribeHydration, clientHydration, serverHydration);
  const [activeBusinessStep, setActiveBusinessStep] = useState(0);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));
    const businessObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveBusinessStep(Number((entry.target as HTMLElement).dataset['businessStep']));
          }
        });
      },
      { rootMargin: '-40% 0px -50%', threshold: 0 },
    );
    document
      .querySelectorAll('[data-business-step]')
      .forEach((element) => businessObserver.observe(element));
    return () => {
      observer.disconnect();
      businessObserver.disconnect();
    };
  }, []);

  return (
    <SiteShell>
      <main id="main">
        <section className="hero" id="check">
          <div className="container hero-grid">
            <div className="hero-copy">
              <div className="eyebrow">
                <span className="status-dot" /> KNOW BEFORE YOU COMMIT
              </div>
              <h1>
                Every vehicle
                <br />
                has a story.
                <br />
                <span>Know yours.</span>
                <span className="sr-only">Check a VIN or chassis number with Real Chassis Check, Ghana’s vehicle history report.</span>
              </h1>
              <p className="hero-description">
                Look beyond the bodywork. Verify a VIN and uncover the history that matters — before
                you buy, import, or make your next move.
              </p>
              <LookupCard />
              <div className="hero-confidence">
                <ShieldCheck size={16} />
                <span>Make informed decisions</span>
                <span className="separator" />
                <span>One VIN. A clearer picture.</span>
              </div>
            </div>
            <div className="hero-visual">
              <div className="visual-orbit" />
              {SHOW_ANANSI_HERO ? <AnansiHero /> : null}
              <div className="report-float">
                <div className="float-head">
                  <div className="mini-brand">
                    <ShieldCheck size={17} /> VEHICLE HISTORY
                  </div>
                  <span className="demo-pill">SAMPLE</span>
                </div>
                <div className="float-title">
                  A clearer picture.
                  <br />
                  <strong>A confident decision.</strong>
                </div>
                <div className="float-row">
                  <span>
                    <CircleCheck /> Vehicle identity
                  </span>
                  <span>Verified</span>
                </div>
                <div className="float-row">
                  <span>
                    <History /> Ownership records
                  </span>
                  <ChevronDown size={13} />
                </div>
                <div className="float-row">
                  <span>
                    <Gauge /> Mileage history
                  </span>
                  <ChevronDown size={13} />
                </div>
                <div className="float-row">
                  <span>
                    <ShieldCheck /> Title & damage
                  </span>
                  <ChevronDown size={13} />
                </div>
                <div className="barcode">▎▌▏▎▍▌▏▍▎▍▏▌▎▌▏▍▌▎▏▍▎▌▏▍▎</div>
                <span className="barcode-caption">THE DETAILS MAKE THE DIFFERENCE</span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- brand illustration positioned by the hero CSS */}
              <img
                className="hero-car hero-car-vector"
                src="/vehicle-illustration.svg"
                alt="Silver SUV illustration"
                fetchPriority="high"
              />
              {/* eslint-disable-next-line @next/next/no-img-element -- night theme studio car, hidden in day theme */}
              <img
                className="hero-car hero-car-studio"
                src="/vehicle-dark-studio.webp"
                alt=""
                aria-hidden="true"
                width={1536}
                height={1024}
                loading="lazy"
                decoding="async"
              />
              <div className="verified-float">
                <span className="verified-icon">
                  <BadgeCheck size={26} />
                </span>
                <div>
                  <strong>Peace of mind starts here.</strong>
                  <span>Your next decision, backed by history.</span>
                </div>
              </div>
              <span className="visual-caption">ILLUSTRATIVE VEHICLE & SAMPLE REPORT</span>
            </div>
          </div>
        </section>

        <section
          className={
            SHOW_AUDIENCE_SCROLL_REVEAL
              ? 'audience-bar audience-reveal reveal'
              : 'audience-bar'
          }
          aria-label="Built for better decisions"
        >
          <div className="container">
            <span>BUILT FOR BETTER DECISIONS</span>
            {audiences.map(({ icon: Icon, label }, index) => (
              <div key={label} data-audience={index}>
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="section container reveal" id="report">
          <div className="section-heading">
            <div>
              <div className="eyebrow">THE FULL PICTURE, NOT JUST THE VIN</div>
              <h2>What’s behind the wheel?</h2>
            </div>
            <p>
              A good-looking vehicle can hide a complicated past.
              <br />
              A detailed report helps you see what matters.
            </p>
          </div>
          <div className="checks-grid">
            {checks.map(({ icon: Icon, title, text }, index) => (
              <article className="check-card" key={title}>
                <div className="check-icon">
                  <Icon size={25} />
                </div>
                <span className="card-number">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
                <span className="card-detail">
                  <Check size={13} /> Included in detailed reports
                </span>
              </article>
            ))}
          </div>
          <div className="coverage-note">
            <Info size={14} />
            <span>
              Record availability varies by vehicle, region, and data source. No report can
              guarantee a complete history.
            </span>
            <Link href="/sample-report">
              Explore a sample report <ArrowRight size={15} />
            </Link>
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <VehicleParallax />
          <div className="container reveal how-content">
            <div className="center-heading">
              <div className="eyebrow">FROM VIN TO PEACE OF MIND</div>
              <h2>A little check. A big difference.</h2>
              <p>Get to know a vehicle in three simple steps.</p>
            </div>
            <div className="steps">
              {steps.map(({ icon: Icon, title, text }, index) => (
                <div className="step" key={title}>
                  <div className="step-symbol">
                    <Icon size={28} />
                    <span>{index + 1}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
            <Link className="button navy" href="/vin-check">
              Check a VIN for free <ArrowRight size={17} />
            </Link>
          </div>
        </section>

        <section className="section container business-section reveal" id="business">
          <div className="business-art">
            <div className="business-top">
              <Globe2 size={22} />
              <span>ONE WORKSPACE. MORE CLARITY.</span>
            </div>
            <div className="business-progress" aria-hidden="true">
              <span style={{ transform: `translateX(${activeBusinessStep * 100}%)` }} />
            </div>
            <h3>
              Built for the way
              <br />
              your business moves.
            </h3>
            <div className="workspace-preview" data-step={activeBusinessStep}>
              <div className="workspace-title">
                <span>
                  <Building2 size={16} /> Your vehicle workspace
                </span>
                <span className="demo-pill">PREVIEW</span>
              </div>
              {['Vehicle verification', 'Organised report dossiers', 'Team-ready workflows'].map(
                (text, index) => (
                  <div
                    className="workspace-row"
                    data-active={activeBusinessStep === index || undefined}
                    key={text}
                  >
                    <span className="workspace-mark">0{index + 1}</span>
                    <span>{text}</span>
                    <CircleCheck size={16} />
                  </div>
                ),
              )}
            </div>
            <div className="business-regions">
              USA <span>↗</span> EUROPE <span>↗</span> ASIA
            </div>
          </div>
          <div className="business-copy">
            <div className="eyebrow">FOR DEALERS, PORTS & COMPANIES</div>
            <h2>
              Cross-border vehicles.
              <br />
              Clearer decisions.
            </h2>
            <p>
              Whether you’re checking one vehicle or managing an import operation, bring vehicle
              verification into your everyday workflow.
            </p>
            <div className="business-journey" aria-label="Business benefits">
              {businessJourney.map((item, index) => (
                <article
                  className="business-step reveal"
                  data-business-step={index}
                  data-active={activeBusinessStep === index || undefined}
                  key={item.title}
                >
                  <span className="business-step-number">0{index + 1}</span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                </article>
              ))}
            </div>
            <Link className="button navy" href="/login">
              Create your buyer account <ArrowUpRight size={17} />
            </Link>
            <span className="business-small">
              For dealerships, Ghana ports, importers, and growing teams.
            </span>
          </div>
        </section>

        <FaqSection id="faq" className="reveal" />

        <section className="bottom-cta">
          <div className="container">
            <div>
              <div className="eyebrow">DON’T LEAVE IT TO CHANCE</div>
              <h2>
                Know the history.
                <br />
                Move forward with confidence.
              </h2>
            </div>
            <Link className="button red" href="/vin-check">
              Start your free VIN check <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      </main>
      {ready ? (
        <span className="sr-only" data-testid="app-ready">
          Ready to check
        </span>
      ) : null}
    </SiteShell>
  );
}
