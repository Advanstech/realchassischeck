'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

/**
 * Route-level failure fallback. Next's default is a white page, which looks like
 * the product broke; this keeps the brand and gives one clear action.
 */
export default function RouteError({
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  const t = useTranslations('errors');

  return (
    <main id="main" className="container page-state">
      <AlertTriangle size={36} aria-hidden="true" />
      <span className="eyebrow">SOMETHING WENT WRONG</span>
      <h1>{t('title')}</h1>
      <p role="alert">{t('body')}</p>
      <div className="state-actions">
        <button type="button" className="button navy" onClick={reset}>
          <RotateCcw size={16} /> {t('retry')}
        </button>
        <Link href="/" className="button red">
          {t('home')}
        </Link>
      </div>
    </main>
  );
}
