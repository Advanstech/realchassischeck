import { WifiOff } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export const metadata: Metadata = {
  title: 'Offline',
  robots: { index: false, follow: false },
};

export default async function OfflinePage() {
  const t = await getTranslations('offline');

  return (
    <main id="main" className="container page-state">
      <WifiOff size={36} aria-hidden="true" />
      <span className="eyebrow">{t('eyebrow')}</span>
      <h1>{t('title')}</h1>
      <p>{t('body')}</p>
      <div className="state-actions">
        <Link href="/" className="button red">
          {t('retry')}
        </Link>
      </div>
    </main>
  );
}
