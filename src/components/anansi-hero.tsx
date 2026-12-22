'use client';

import { Pause, Play } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';

const STORY_INTERVAL_MS = 4500;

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

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setStoryIndex((current) => (current + 1) % anansiStories.length);
      }
    }, STORY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  const story = anansiStories[storyIndex] ?? anansiStories[0];

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative brand illustration with CSS positioning */}
      <img
        className="anansi-peek"
        src="/anansi-storyteller.svg"
        alt=""
        aria-hidden="true"
        width={260}
        height={310}
      />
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
              onClick={() => setStoryIndex(index)}
            />
          ))}
        </div>
      </aside>
    </>
  );
}
