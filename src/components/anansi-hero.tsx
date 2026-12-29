'use client';

import { ChevronDown, CircleCheck, Gauge, History, Pause, Play, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnansiFigure } from '@/components/anansi-figure';

const STORY_INTERVAL_MS = 4500;
const BLINK_DURATION_MS = 520;

type AnansiStory = {
  title: string;
  text: string;
};

const anansiStories: readonly [AnansiStory, ...AnansiStory[]] = [
  {
    title: 'Vehicle identity',
    text: 'The sample VIN decodes to a 2003 Honda Accord EX sedan with a 3.0L V6 engine.',
  },
  {
    title: 'Build origin',
    text: 'The sample vehicle’s build country is the United States.',
  },
  {
    title: 'History coverage',
    text: 'The report checks available accident, mileage, ownership and title records.',
  },
  {
    title: 'Service & recalls',
    text: 'Available maintenance entries and open safety recalls appear in the report.',
  },
  {
    title: 'Sample report only',
    text: 'No live lookup has run. Missing records would not prove a clean history.',
  },
];

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

const serverReducedMotion = () => false;

/** The card's own content, shown first and returned to after the story rotation. */
function ReportSummary() {
  return (
    <>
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
          <ShieldCheck /> Title &amp; damage
        </span>
        <ChevronDown size={13} />
      </div>
    </>
  );
}

/**
 * Anansi tells the sample VIN story inside the vehicle history card itself:
 * the card opens on its summary, rotates through the report sections, then
 * settles back on the summary. The separate story card is gone.
 */
export function AnansiHero() {
  // 0 is the summary; 1..anansiStories.length are the story sections.
  const [section, setSection] = useState(0);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    serverReducedMotion,
  );
  const [override, setOverride] = useState<boolean | null>(null);
  const paused = override ?? reducedMotion;
  const [blinking, setBlinking] = useState(false);
  const blinkTimer = useRef<number | null>(null);
  const sectionCount = anansiStories.length + 1;

  /* Every report rotation, automatic or manual, comes with a single blink. */
  const showSection = useCallback((next: (current: number) => number) => {
    setSection(next);
    setBlinking(true);
    if (blinkTimer.current !== null) window.clearTimeout(blinkTimer.current);
    blinkTimer.current = window.setTimeout(() => setBlinking(false), BLINK_DURATION_MS);
  }, []);

  useEffect(
    () => () => {
      if (blinkTimer.current !== null) window.clearTimeout(blinkTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        showSection((current) => (current + 1) % sectionCount);
      }
    }, STORY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, sectionCount, showSection]);

  const story = section === 0 ? null : anansiStories[section - 1];

  return (
    <>
      <AnansiFigure blinking={blinking} />
      <div className="report-float" aria-label="Sample vehicle history">
        <div className="float-head">
          <div className="mini-brand">
            <ShieldCheck size={17} /> VEHICLE HISTORY
          </div>
          <span className="float-head-actions">
            <span className="demo-pill">SAMPLE</span>
            <button
              type="button"
              className="anansi-story-toggle"
              aria-label={paused ? 'Play report rotation' : 'Pause report rotation'}
              onClick={() => setOverride(!paused)}
            >
              {paused ? (
                <Play size={10} fill="currentColor" />
              ) : (
                <Pause size={10} fill="currentColor" />
              )}
            </button>
          </span>
        </div>
        <div className="report-float-content" key={section}>
          {story ? (
            <>
              <div className="float-title">{story.title}</div>
              <p className="float-story-text">{story.text}</p>
            </>
          ) : (
            <ReportSummary />
          )}
        </div>
        <div className="barcode">▎▌▏▎▍▌▏▍▎▍▏▌▎▌▏▍▌▎▏▍▎▌▏▍▎</div>
        <span className="barcode-caption">THE DETAILS MAKE THE DIFFERENCE</span>
      </div>
    </>
  );
}
