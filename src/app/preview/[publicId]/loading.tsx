import { SiteShell } from '@/components/site-shell';

export default function PreviewLoading() {
  return (
    <SiteShell>
      <main className="container page-state" aria-live="polite">
        <div className="loading-mark" aria-hidden="true" />
        <h1>Loading your vehicle preview…</h1>
        <p>Retrieving the saved result from the check service.</p>
      </main>
    </SiteShell>
  );
}
