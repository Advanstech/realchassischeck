'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { SiteShell } from '@/components/site-shell';
import { PreviewView } from '@/components/preview-view';
import { friendlyError, getPreview, type PreviewPayload } from '@/lib/api';

export function PreviewClient({
  publicId,
  initialData,
}: {
  readonly publicId: string;
  readonly initialData?: PreviewPayload;
}) {
  const preview = useQuery({
    queryKey: ['lookup', publicId],
    queryFn: ({ signal }) => getPreview(publicId, signal),
    ...(initialData ? { initialData } : {}),
    retry: false,
    staleTime: 60_000,
  });

  return (
    <SiteShell>
      {preview.isPending ? (
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" aria-hidden="true" />
          <h1>Loading your vehicle preview…</h1>
          <p>Retrieving the saved result from the check service.</p>
        </main>
      ) : preview.isError ? (
        <main className="container page-state" id="main">
          <span className="eyebrow">PREVIEW UNAVAILABLE</span>
          <h1>We couldn’t open this vehicle preview.</h1>
          <p role="alert">
            {friendlyError(
              preview.error,
              'The preview could not be loaded. It may have expired or the service may be offline.',
            )}
          </p>
          <div className="state-actions">
            <button type="button" className="button navy" onClick={() => void preview.refetch()}>
              <RefreshCw size={16} /> Try again
            </button>
            <Link href="/" className="button red">
              <ArrowLeft size={16} /> Start a new check
            </Link>
          </div>
        </main>
      ) : (
        <PreviewView preview={preview.data} />
      )}
    </SiteShell>
  );
}
