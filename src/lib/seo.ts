import type { Metadata } from 'next';

/** Public pages that belong in the sitemap; private, checkout and report routes stay out. */
export const SITE_PATHS = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/vin-check', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/sample-report', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/company', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/help', priority: 0.5, changeFrequency: 'monthly' },
] as const;

export const SITE_NAME = 'Real Chassis Check';

export const OG_IMAGE = { url: '/og-image-1200x630.png', width: 1200, height: 630, alt: 'Real Chassis Check — Every vehicle has a story.' };

/**
 * The canonical origin of the deployed site. NEXT_PUBLIC_SITE_URL is the one
 * setting deployment owns; it feeds canonical URLs, Open Graph, the sitemap and
 * robots.txt. A production build without it refuses to produce wrong canonical
 * URLs, so the deploy fails loudly instead of indexing the wrong host.
 */
export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('NEXT_PUBLIC_SITE_URL must be set in production: it is the canonical origin used by the sitemap, robots.txt and page metadata');
  }
  return 'http://localhost:3000';
}

export function absoluteUrl(path: string): string {
  return new URL(path, `${siteUrl()}/`).toString();
}

export function pageMetadata(input: { title: string; description: string; path: string }): Metadata {
  const url = absoluteUrl(input.path);
  return {
    title: { absolute: input.title },
    description: input.description,
    alternates: { canonical: url },
    openGraph: {
      url,
      title: input.title,
      description: input.description,
      siteName: 'Real Chassis Check',
      images: [{ url: OG_IMAGE.url, width: OG_IMAGE.width, height: OG_IMAGE.height, alt: OG_IMAGE.alt }],
    },
    twitter: {
      card: 'summary_large_image',
      title: input.title,
      description: input.description,
      images: [{ url: OG_IMAGE.url, alt: OG_IMAGE.alt }],
    },
  };
}

export function breadcrumbSchema(items: readonly { name: string; path: string }[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Combines several schema.org nodes (each with its own @context) into one @graph document. */
export function schemaGraph(entries: Record<string, unknown>[]): Record<string, unknown> {
  return { '@context': 'https://schema.org', '@graph': entries };
}

export function faqSchema(entries: readonly { q: string; a: string }[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map((entry) => ({
      '@type': 'Question',
      name: entry.q,
      acceptedAnswer: { '@type': 'Answer', text: entry.a },
    })),
  };
}

export function webSiteSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Real Chassis Check',
    url: `${siteUrl()}/`,
  };
}

export function organisationSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Real Chassis Check',
    url: `${siteUrl()}/`,
    logo: absoluteUrl('/icon-512.png'),
    address: { '@type': 'PostalAddress', addressLocality: 'Accra', addressCountry: 'GH' },
  };
}
