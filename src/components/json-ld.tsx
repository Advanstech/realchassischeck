import { headers } from 'next/headers';

/**
 * Structured data for search engines. The site runs a strict CSP, so the
 * script carries the per-request nonce the proxy sets (same pattern as the
 * theme boot script in the root layout).
 */
export async function JsonLd({ data }: { readonly data: Record<string, unknown> }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      // Static, trusted schema data; `<` is escaped so no value can close the tag early.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
