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
 * Canonical origin of the public site. The apex realchassischeck.com 308-redirects
 * to www, so www is the origin every canonical, Open Graph URL, sitemap entry and
 * robots.txt host must use. NEXT_PUBLIC_SITE_URL overrides this only for special
 * deployments; canonicals deliberately stay on the live origin in dev and previews
 * so copies never compete with production in search.
 */
const DEFAULT_SITE_URL = 'https://www.realchassischeck.com';

export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return (configured || DEFAULT_SITE_URL).replace(/\/+$/, '');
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
