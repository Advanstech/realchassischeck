import { afterEach, describe, expect, it } from 'vitest';
import { FAQ_ENTRIES } from './faq';
import { absoluteUrl, breadcrumbSchema, faqSchema, pageMetadata, siteUrl } from './seo';

describe('seo helpers', () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  });

  it('builds absolute URLs from the configured site origin, ignoring trailing slashes', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://realchassischeck.example/';
    expect(siteUrl()).toBe('https://realchassischeck.example');
    expect(absoluteUrl('/vin-check')).toBe('https://realchassischeck.example/vin-check');
  });

  it('defaults the canonical origin to the live www site', () => {
    expect(siteUrl()).toBe('https://www.realchassischeck.com');
    expect(absoluteUrl('/vin-check')).toBe('https://www.realchassischeck.com/vin-check');
  });
  it('gives every public page a canonical URL and social preview image', () => {
    const metadata = pageMetadata({ title: 'Free VIN check', description: 'Check a VIN.', path: '/vin-check' });
    expect(metadata.alternates?.canonical).toBe('https://www.realchassischeck.com/vin-check');
    expect((metadata.openGraph?.images as { url: string }[])[0]?.url).toBe('/og-image-1200x630.png');
  });

  it('emits FAQ structured data for every rendered question', () => {
    const schema = faqSchema(FAQ_ENTRIES) as { mainEntity: { name: string }[] };
    expect(schema.mainEntity).toHaveLength(FAQ_ENTRIES.length);
    expect(schema.mainEntity[0]?.name).toBe(FAQ_ENTRIES[0].q);
  });

  it('numbers breadcrumb items from the home page', () => {
    const schema = breadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'VIN check', path: '/vin-check' },
    ]) as { itemListElement: { position: number }[] };
    expect(schema.itemListElement.map((item) => item.position)).toEqual([1, 2]);
  });
});
