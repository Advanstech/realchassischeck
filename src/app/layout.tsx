import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { DM_Sans } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { Providers } from '@/components/providers';
import { PwaLifecycle } from '@/components/pwa/pwa-lifecycle';
import { THEME_BOOT_SCRIPT } from '@/lib/theme';
import { OG_IMAGE, SITE_NAME, siteUrl } from '@/lib/seo';
import './globals.css';

// Variable DM Sans; weights 450–750 used by the design resolve from the same file.
const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('brand');
  return {
    metadataBase: new URL(`${siteUrl()}/`),
    title: { default: t('name'), template: `%s · ${t('name')}` },
    description: t('tagline'),
    applicationName: t('name'),
    manifest: '/manifest.webmanifest',
    appleWebApp: { capable: true, title: 'RCC', statusBarStyle: 'default' },
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      images: [{ url: OG_IMAGE.url, width: OG_IMAGE.width, height: OG_IMAGE.height, alt: OG_IMAGE.alt }],
    },
    twitter: { card: 'summary_large_image', images: [{ url: OG_IMAGE.url, alt: OG_IMAGE.alt }] },
    icons: {
      icon: [
        { url: '/favicon.ico' },
        { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
        { url: '/favicon-48.png', sizes: '48x48', type: 'image/png' },
      ],
      apple: '/apple-touch-icon.png',
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#081B35' },
    { media: '(prefers-color-scheme: dark)', color: '#050F20' },
  ],
};

export default async function RootLayout({ children }: { readonly children: ReactNode }) {
  const messages = await getMessages();
  const nav = await getTranslations('nav');
  // Set by src/proxy.ts; also forces dynamic rendering so the nonce reaches the HTML.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html
      lang="en"
      className={dmSans.variable}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
    >
      <body>
        {/* Resolves the stored appearance before first paint, so there is no flash. */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:font-semibold focus:text-foreground focus:shadow-[var(--soft-shadow)]"
        >
          {nav('skip')}
        </a>
        <NextIntlClientProvider messages={messages}>
          <Providers>{children}</Providers>
          <PwaLifecycle />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
