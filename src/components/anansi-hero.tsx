'use client';

import { Pause, Play } from 'lucide-react';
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

export function AnansiHero() {
  const [storyIndex, setStoryIndex] = useState(0);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    serverReducedMotion,
  );
  const [override, setOverride] = useState<boolean | null>(null);
  const paused = override ?? reducedMotion;
  const [blinking, setBlinking] = useState(false);
  const blinkTimer = useRef<number | null>(null);

  /* Every report rotation, automatic or manual, comes with a single blink. */
  const showStory = useCallback((next: (current: number) => number) => {
    setStoryIndex(next);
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
        showStory((current) => (current + 1) % anansiStories.length);
      }
    }, STORY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, showStory]);

  const story = anansiStories[storyIndex] ?? anansiStories[0];

  return (
    <>
      <AnansiFigure blinking={blinking} />
      <aside className="anansi-story" aria-label="Anansi sample VIN report">
        <div className="anansi-story-top">
          <span>ANANSI VIN REPORT</span>
          <span className="anansi-story-count">
            {storyIndex + 1}/{anansiStories.length}
          </span>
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
        </div>
        <div className="anansi-story-copy" key={storyIndex}>
          <strong>{story.title}</strong>
          <p>{story.text}</p>
        </div>
        <div className="anansi-story-dots" aria-label="Choose an Anansi report section">
          {anansiStories.map((item, index) => (
            <button
              key={item.title}
              type="button"
              className={index === storyIndex ? 'is-active' : undefined}
              aria-label={`Read report section: ${item.title}`}
              aria-current={index === storyIndex ? 'true' : undefined}
              onClick={() => showStory(() => index)}
            />
          ))}
        </div>
      </aside>
    </>
  );
}
