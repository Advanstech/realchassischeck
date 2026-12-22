import Link from 'next/link';
import { SiteShell } from '@/components/site-shell';

export default function NotFound() {
  return (
    <SiteShell>
      <main className="container page-state" id="main">
        <span className="eyebrow">404</span>
        <h1>Page not found</h1>
        <p>The page you’re looking for doesn’t exist or has been moved.</p>
        <div className="state-actions">
          <Link href="/" className="button navy">
            Go home
          </Link>
        </div>
      </main>
    </SiteShell>
  );
}
