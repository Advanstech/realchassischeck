'use client';

import { ArrowUpRight, Globe2, Menu, Moon, Sun, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { CountryFlag } from '@/components/country-name';
import { readTheme, saveTheme, subscribeTheme, type Theme } from '@/lib/theme';
import { useAuth } from '@/lib/use-auth';

const serverTheme = (): Theme => 'light';

export function BrandLogo({
  className = 'brand-logo',
  priority = false,
}: {
  readonly className?: string;
  readonly priority?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- next/image adds an inline style attribute that the nonce-only CSP blocks
    <img
      className={className}
      src="/logo-primary-900.png"
      srcSet="/logo-primary-185.png 185w, /logo-primary-450.png 450w, /logo-primary-900.png 900w"
      alt="Real Chassis Check"
      width={900}
      height={267}
      sizes="(max-width: 480px) 175px, (max-width: 768px) 185px, 225px"
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : undefined}
    />
  );
}

function SiteHeader() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, serverTheme);
  const [menu, setMenu] = useState(false);
  const { account } = useAuth();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  function toggleTheme() {
    saveTheme(theme === 'light' ? 'dark' : 'light');
  }

  // Signed-in buyers land on their workspace from either action; guests go to
  // the page that matches the button: "Log in" signs in, "Get started" registers.
  const loginHref = account ? '/account' : '/login';
  const startHref = account ? '/account' : '/register';
  const closeMenu = () => setMenu(false);

  return (
    <>
      <div className="announcement">
        <Globe2 size={13} aria-hidden="true" />
        <span>Vehicle history. Across borders.</span>
        <span className="announcement-regions">
          USA <i /> Europe <i /> Asia
        </span>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Link href="/" aria-label="Real Chassis Check home" onClick={closeMenu}>
            <BrandLogo priority />
          </Link>
          <nav className={menu ? 'nav-links is-open' : 'nav-links'} aria-label="Main navigation">
            <Link href="/vin-check" onClick={closeMenu}>
              Check a VIN
            </Link>
            <Link href="/#how-it-works" onClick={closeMenu}>
              How it works
            </Link>
            <Link href="/#report" onClick={closeMenu}>
              What’s in a report
            </Link>
            <Link href="/#business" onClick={closeMenu}>
              For businesses
            </Link>
            <Link href="/company" onClick={closeMenu}>
              Company
            </Link>
            <Link href="/help" onClick={closeMenu}>
              Help
            </Link>
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to night theme' : 'Switch to day theme'}
              title={theme === 'light' ? 'Night theme' : 'Day theme'}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <Link className="login" href={loginHref}>
              {account ? 'My account' : 'Log in'}
            </Link>
            <Link className="button small navy" href={startHref}>
              {account ? 'Workspace' : 'Get started'} <ArrowUpRight size={15} />
            </Link>
            <button
              type="button"
              className="menu-toggle"
              aria-label={menu ? 'Close navigation' : 'Open navigation'}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}

function SiteFooter() {
  return (
    <>
      <footer className="container footer">
        <Link href="/" aria-label="Real Chassis Check home">
          <BrandLogo />
        </Link>
        <p>VIN lookup. Vehicle history. Peace of mind.</p>
        <span className="footer-origin">
          <CountryFlag country="Ghana" />
          <span>Proudly Ghanaian</span>
        </span>
        <span className="footer-copyright">© {new Date().getFullYear()} Real Chassis Check</span>
        <Link href="/help">
          Help & FAQs <ArrowUpRight size={13} />
        </Link>
        <Link href="/sample-report">
          Sample vehicle history report <ArrowUpRight size={13} />
        </Link>
        <Link href="/company">
          About Real Chassis Check <ArrowUpRight size={13} />
        </Link>
      </footer>
      <div className="demo-notice">
        Live free VIN checks and secure sign-in · Full-report checkout now starts from the
        vehicle preview.
      </div>
    </>
  );
}

export function SiteShell({ children }: { readonly children: ReactNode }) {
  return (
    <div>
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}
