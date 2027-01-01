'use client';

import {
  AnimatePresence,
  domAnimation,
  LazyMotion,
  m,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  Car,
  Check,
  CheckCircle2,
  CircleAlert,
  Database,
  FileCheck2,
  FileSearch,
  FileText,
  Fingerprint,
  Gauge,
  Globe2,
  LoaderCircle,
  MapPin,
  Route,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { LookupCard } from '@/components/lookup-card';
import { FaqSection } from '@/components/faq-section';
import type { PreviewPayload, PreviewStatus } from '@/lib/api';
import { describeVerificationRoute } from '@/lib/routing';
import { useHydrated } from '@/lib/use-hydrated';

const chapters = [
  {
    icon: Fingerprint,
    number: '01',
    title: 'Identity, decoded.',
    text: 'The VIN becomes vehicle details you can recognise: year, make, model and build origin when available.',
    note: 'Start by confirming this is the vehicle in front of you.',
  },
  {
    icon: Database,
    number: '02',
    title: 'Records, with a source trail.',
    text: 'See record counts, which sources answered and which were not covered. No vague claims and no invented certainty.',
    note: 'Coverage is shown exactly as the connected sources return it.',
  },
  {
    icon: FileCheck2,
    number: '03',
    title: 'A preview before a decision.',
    text: 'Explore the free result first. If detailed records are available, you decide whether the full report is worth it.',
    note: 'No account is needed for the check. Payment never comes first.',
  },
] as const;

const vinLocations = [
  {
    icon: ScanLine,
    title: 'At the windscreen',
    text: 'Look through the lower corner of the windscreen on the driver’s side.',
  },
  {
    icon: Car,
    title: 'Inside the driver’s door',
    text: 'Check the identification label or plate around the door frame.',
  },
  {
    icon: FileText,
    title: 'On the paperwork',
    text: 'Find it on registration, insurance or import documents for the same vehicle.',
  },
] as const;

const statusLabels: Record<PreviewStatus, string> = {
  records_found: 'Records available',
  no_records: 'No records in checked sources',
  europe_referral: 'European source required',
  japan_not_covered: 'Source not covered',
  provider_unavailable: 'Provider unavailable',
  provider_error: 'Check incomplete',
};

type LookupPhase = 'idle' | 'checking' | 'success' | 'error';

function responseCopy(preview: PreviewPayload): string {
  if (preview.status === 'records_found') {
    return `${preview.totalRecords} available ${preview.totalRecords === 1 ? 'record' : 'records'}`;
  }
  return statusLabels[preview.status];
}

function VehicleResponse({
  phase,
  preview,
  onOpenPreview,
}: {
  readonly phase: LookupPhase;
  readonly preview: PreviewPayload | null;
  readonly onOpenPreview: () => void;
}) {
  const reduceMotion = useReducedMotion();
  // Motion renders animate targets as inline styles on the server; attach them after hydration instead.
  const hydrated = useHydrated();
  const route = preview ? describeVerificationRoute(preview) : null;
  const vehicleName = preview?.decode
    ? `${preview.decode.year} ${preview.decode.make} ${preview.decode.model}`
    : 'Your free preview is ready';

  return (
    <div className="vin-response" aria-live="polite" aria-atomic="true">
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'checking' ? (
          <m.div
            key="checking"
            className="vin-response-content"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <span className="vin-response-icon is-working">
              <LoaderCircle size={19} aria-hidden="true" />
            </span>
            <div>
              <span className="vin-response-kicker">LIVE CHECK IN MOTION</span>
              <strong>Following this VIN’s trail…</strong>
              <span className="vin-response-steps">
                Decode <i /> Available sources <i /> Free preview
              </span>
            </div>
          </m.div>
        ) : null}

        {phase === 'success' && preview ? (
          <m.div
            key={`success-${preview.publicId}`}
            className="vin-response-content is-success"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          >
            <span className="vin-response-icon is-complete">
              <Check size={20} aria-hidden="true" />
            </span>
            <div className="vin-response-result">
              <span className="vin-response-kicker">YOUR VEHICLE RESPONDED</span>
              <strong>{vehicleName}</strong>
              <span>
                {responseCopy(preview)}
                {route ? ` · ${route.checkedLabel}` : ''}
              </span>
            </div>
            <button type="button" className="vin-response-action" onClick={onOpenPreview}>
              Open preview <ArrowRight size={15} aria-hidden="true" />
            </button>
          </m.div>
        ) : null}

        {phase === 'error' ? (
          <m.div
            key="error"
            className="vin-response-content"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <span className="vin-response-icon is-error">
              <CircleAlert size={19} aria-hidden="true" />
            </span>
            <div>
              <span className="vin-response-kicker">CHECK PAUSED</span>
              <strong>The trail stopped here.</strong>
              <span>Review the message by the VIN field and try again. Nothing was charged.</span>
            </div>
          </m.div>
        ) : null}

        {phase === 'idle' ? (
          <m.div
            key="idle"
            className="vin-response-content"
            initial={false}
            animate={hydrated ? { opacity: 1, y: 0 } : undefined}
            exit={{ opacity: 0 }}
          >
            <span className="vin-response-icon">
              <Route size={19} aria-hidden="true" />
            </span>
            <div>
              <span className="vin-response-kicker">READY FOR YOUR VIN</span>
              <strong>Your result will appear here.</strong>
              <span>Identity · source coverage · record counts</span>
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function VehicleStage({
  phase,
  preview,
  onOpenPreview,
}: {
  readonly phase: LookupPhase;
  readonly preview: PreviewPayload | null;
  readonly onOpenPreview: () => void;
}) {
  const reduceMotion = useReducedMotion();
  // Attach transforms only after hydration: SSR inline style attributes are blocked by the nonce-only CSP.
  const hydrated = useHydrated();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [6, -6]), {
    stiffness: 160,
    damping: 24,
  });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-7, 7]), {
    stiffness: 160,
    damping: 24,
  });

  function tilt(event: ReactPointerEvent<HTMLDivElement>) {
    if (reduceMotion || event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - bounds.left) / bounds.width - 0.5);
    pointerY.set((event.clientY - bounds.top) / bounds.height - 0.5);
  }

  function resetTilt() {
    pointerX.set(0);
    pointerY.set(0);
  }

  return (
    <div
      className="vin-stage-wrap"
      onPointerMove={tilt}
      onPointerLeave={resetTilt}
      aria-label="Live VIN verification scene"
    >
      <div className="vin-stage-orbit orbit-one" aria-hidden="true" />
      <div className="vin-stage-orbit orbit-two" aria-hidden="true" />
      <m.div
        className={`vin-stage is-${phase}`}
        style={hydrated ? { rotateX, rotateY, transformPerspective: 1200 } : undefined}
        data-vin-motion
      >
        <div className="vin-stage-topbar">
          <span>
            <Globe2 size={14} aria-hidden="true" /> LIVE VERIFICATION ROUTE
          </span>
          <span className="vin-stage-live">
            <i /> {phase === 'checking' ? 'SEARCHING' : phase === 'success' ? 'READY' : 'ONLINE'}
          </span>
        </div>
        <div className="vin-vehicle-frame">
          {/* eslint-disable-next-line @next/next/no-img-element -- the local studio image is a layered decorative scene */}
          <img
            src="/vehicle-dark-studio.webp"
            alt=""
            width={1536}
            height={1024}
            loading="lazy"
            decoding="async"
            aria-hidden="true"
          />
          <div className="vin-vehicle-shade" aria-hidden="true" />
          <svg className="vin-route-map" viewBox="0 0 620 350" aria-hidden="true">
            <path className="vin-route-base" d="M54 258 C158 80 342 76 560 184" />
            <m.path
              className="vin-route-active"
              d="M54 258 C158 80 342 76 560 184"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduceMotion ? 0 : 1.4, ease: 'easeOut' }}
            />
          </svg>
          <span className="vin-route-node node-vin">
            <Fingerprint size={13} aria-hidden="true" /> VIN
          </span>
          <span className="vin-route-node node-source">
            <Database size={13} aria-hidden="true" /> SOURCES
          </span>
          <span className="vin-route-node node-preview">
            <FileSearch size={13} aria-hidden="true" /> PREVIEW
          </span>
          {phase === 'checking' ? <span className="vin-scan-beam" aria-hidden="true" /> : null}
          {phase === 'success' ? (
            <span className="vin-stage-found">
              <CheckCircle2 size={14} aria-hidden="true" /> RESPONSE RECEIVED
            </span>
          ) : null}
        </div>
        <VehicleResponse phase={phase} preview={preview} onOpenPreview={onOpenPreview} />
      </m.div>
      <span className="vin-stage-caption">
        <ShieldCheck size={14} aria-hidden="true" /> Real lookup. Real source coverage.
      </span>
    </div>
  );
}

export function VinCheckExperience() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  // The stylesheet carries the pre-hydration pose; Motion takes over through the CSSOM afterwards.
  const hydrated = useHydrated();
  const storyRef = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<LookupPhase>('idle');
  const [preview, setPreview] = useState<PreviewPayload | null>(null);
  const [routing, setRouting] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const { scrollYProgress } = useScroll({
    target: storyRef,
    offset: ['start center', 'end center'],
  });
  const storyProgress = useSpring(scrollYProgress, { stiffness: 90, damping: 25, mass: 0.5 });
  const reportRotateX = useTransform(storyProgress, [0, 0.5, 1], [7, 0, -7]);
  const reportRotateY = useTransform(storyProgress, [0, 0.5, 1], [-5, 0, 5]);
  const reportY = useTransform(storyProgress, [0, 1], [28, -28]);

  useMotionValueEvent(storyProgress, 'change', (latest) => {
    const next = latest < 0.34 ? 0 : latest < 0.68 ? 1 : 2;
    setActiveChapter((current) => (current === next ? current : next));
  });

  const startLookup = useCallback(() => {
    setPreview(null);
    setRouting(false);
    setPhase('checking');
  }, []);

  const completeLookup = useCallback(
    (result: PreviewPayload) => {
      setPreview(result);
      setPhase('success');
      router.prefetch(`/preview/${result.publicId}`);
    },
    [router],
  );

  const openPreview = useCallback(() => {
    if (preview) setRouting(true);
  }, [preview]);

  useEffect(() => {
    if (phase !== 'success' || !preview || routing) return;
    const timer = window.setTimeout(() => setRouting(true), reduceMotion ? 500 : 2400);
    return () => window.clearTimeout(timer);
  }, [phase, preview, reduceMotion, routing]);

  useEffect(() => {
    if (!routing || !preview) return;
    const timer = window.setTimeout(
      () => router.push(`/preview/${preview.publicId}`),
      reduceMotion ? 0 : 240,
    );
    return () => window.clearTimeout(timer);
  }, [preview, reduceMotion, router, routing]);

  return (
    <LazyMotion features={domAnimation}>
      <main
        className={`inner-page vin-check-page${routing ? ' is-routing' : ''}`}
        id="main"
      >
      <section className="vin-check-hero" aria-labelledby="vin-check-title">
        <div className="vin-hero-gridlines" aria-hidden="true" />
        <div className="vin-hero-glow" aria-hidden="true" />
        <div className="container vin-check-hero-grid">
          <div className="vin-check-hero-copy">
            <nav className="eyebrow inverse" aria-label="Breadcrumb">
              <Link href="/">Home</Link> <span aria-hidden="true">/</span> VIN check
            </nav>
            <span className="eyebrow inverse">
              <span className="vin-live-dot" /> FREE VIN &amp; CHASSIS NUMBER CHECK · GHANA · NO ACCOUNT NEEDED
            </span>
            <h1 id="vin-check-title">
              The VIN is small.
              <br />
              <span>The story isn’t.</span>
              <span className="sr-only">Check any VIN or chassis number with Real Chassis Check, Ghana’s vehicle history report.</span>
            </h1>
            <p>
              Every VIN or chassis number tells a story. Start with the 17 characters and follow
              the real trail to vehicle identity, available records and source coverage — free,
              before you buy.
            </p>
            <LookupCard
              variant="immersive"
              navigateOnSuccess={false}
              onLookupStart={startLookup}
              onLookupSuccess={completeLookup}
              onLookupError={() => setPhase('error')}
            />
            <ul className="vin-check-promises" aria-label="VIN check benefits">
              <li>
                <ShieldCheck size={16} aria-hidden="true" /> Free vehicle details
              </li>
              <li>
                <Globe2 size={16} aria-hidden="true" /> Cross-border routing
              </li>
              <li>
                <FileSearch size={16} aria-hidden="true" /> Preview before payment
              </li>
            </ul>
          </div>
          <VehicleStage phase={phase} preview={preview} onOpenPreview={openPreview} />
        </div>
        <a className="vin-scroll-cue" href="#vin-journey">
          <span>See what your VIN unlocks</span>
          <ArrowDown size={16} aria-hidden="true" />
        </a>
      </section>

      <section
        className="vin-story"
        id="vin-journey"
        ref={storyRef}
        aria-labelledby="vin-journey-title"
      >
        <div className="container vin-story-heading">
          <span className="eyebrow inverse">FROM NUMBER TO NEXT STEP</span>
          <h2 id="vin-journey-title">One VIN. Three revealing moves.</h2>
          <p>Scroll through the journey from a string of characters to a decision you can defend.</p>
        </div>
        <div className="container vin-story-grid">
          <div className="vin-story-sticky">
            <m.div
              className="vin-report-scene"
              style={
                hydrated
                  ? { rotateX: reportRotateX, rotateY: reportRotateY, y: reportY }
                  : undefined
              }
              data-vin-motion
            >
              <div className="vin-report-sheet sheet-back" aria-hidden="true" />
              <div className="vin-report-sheet sheet-middle" aria-hidden="true" />
              <div className="vin-report-sheet sheet-front">
                <div className="vin-report-head">
                  <span>
                    <ShieldCheck size={17} aria-hidden="true" /> RCC / VEHICLE STORY
                  </span>
                  <span>FLOW PREVIEW</span>
                </div>
                <div className="vin-report-vin">
                  <span>YOUR STARTING POINT</span>
                  <strong>1HG·CM826·33A·004352</strong>
                </div>
                <div className="vin-report-progress" aria-hidden="true">
                  <m.span style={hydrated ? { scaleY: storyProgress } : undefined} />
                </div>
                <ol className="vin-report-rows">
                  {chapters.map(({ icon: Icon, number, title }, index) => (
                    <li className={index === activeChapter ? 'is-active' : ''} key={title}>
                      <span className="vin-report-row-icon">
                        <Icon size={20} aria-hidden="true" />
                      </span>
                      <div>
                        <span>{number}</span>
                        <strong>{title}</strong>
                      </div>
                      {index <= activeChapter ? (
                        <Check size={16} aria-hidden="true" />
                      ) : (
                        <ArrowRight size={16} aria-hidden="true" />
                      )}
                    </li>
                  ))}
                </ol>
                <AnimatePresence mode="wait" initial={false}>
                  <m.p
                    className="vin-report-note"
                    key={activeChapter}
                    initial={hydrated && !reduceMotion ? { opacity: 0, y: 6 } : false}
                    animate={hydrated ? { opacity: 1, y: 0 } : undefined}
                    exit={{ opacity: 0 }}
                  >
                    {chapters[activeChapter]?.note}
                  </m.p>
                </AnimatePresence>
                <div className="vin-report-foot">
                  <Gauge size={15} aria-hidden="true" /> Actual results always come from the live
                  lookup.
                </div>
              </div>
            </m.div>
          </div>
          <ol className="vin-story-chapters">
            {chapters.map(({ icon: Icon, number, title, text }, index) => (
              <li className={index === activeChapter ? 'is-active' : ''} key={title}>
                <span className="vin-chapter-number">{number}</span>
                <span className="vin-chapter-icon">
                  <Icon size={24} aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
                <span className="vin-chapter-status">
                  {index === activeChapter ? 'YOU ARE HERE' : 'KEEP SCROLLING'}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="vin-location-section" aria-labelledby="vin-location-title">
        <div className="container vin-location-heading">
          <div>
            <span className="eyebrow">
              <MapPin size={14} aria-hidden="true" /> WHERE TO LOOK
            </span>
            <h2 id="vin-location-title">Your VIN is closer than you think.</h2>
          </div>
          <p>
            Use all 17 letters and numbers. VINs never contain I, O or Q. Match the number across
            the vehicle and its paperwork before submitting it.
          </p>
        </div>
        <ol className="container vin-location-list">
          {vinLocations.map(({ icon: Icon, title, text }, index) => (
            <li key={title}>
              <span className="vin-location-number">0{index + 1}</span>
              <span className="vin-location-icon">
                <Icon size={23} aria-hidden="true" />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <aside className="container vin-check-note" aria-label="Vehicle history guidance">
          <ShieldCheck size={24} aria-hidden="true" />
          <p>
            <strong>A report helps. An inspection completes the picture.</strong> Missing records do
            not prove a clean history. Combine available records with an independent inspection and
            the relevant official checks.
          </p>
          <Link href="/sample-report">
            Explore a sample <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </aside>
      </section>

      <FaqSection id="vin-faqs" />
      </main>
    </LazyMotion>
  );
}
