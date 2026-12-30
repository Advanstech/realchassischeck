'use client';

import { ArrowLeft, Moon, Sun } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { BrandLogo } from '@/components/site-shell';
import { readTheme, saveTheme, subscribeTheme, type Theme } from '@/lib/theme';

const serverTheme = (): Theme => 'light';

/**
 * Standalone chrome for /login and /register: the brand logo, a way back to
 * the site and the theme toggle. The full site navigation stays on public
 * pages so the sign-in and registration forms keep the buyer's attention.
 */
export function AuthShell({ children }: { readonly children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, serverTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <Link href="/" aria-label="Real Chassis Check home" className="auth-brand-link">
          <BrandLogo priority />
        </Link>
        <div className="auth-topbar-actions">
          <Link href="/" className="auth-guest-link">
            <ArrowLeft size={15} aria-hidden="true" /> Back to website
          </Link>
          <button
            type="button"
            className="theme-toggle"
            onClick={() => saveTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label={theme === 'light' ? 'Switch to night theme' : 'Switch to day theme'}
            title={theme === 'light' ? 'Night theme' : 'Day theme'}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>
      </header>
      {children}
      <footer className="auth-footer">
        <span>© 2026 Real Chassis Check</span>
        <Link href="/help">Help & FAQs</Link>
        <Link href="/vin-check">Check a VIN</Link>
      </footer>
    </div>
  );
}
