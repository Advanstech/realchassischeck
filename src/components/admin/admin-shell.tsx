'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BadgeCheck,
  BellRing,
  ChartNoAxesCombined,
  ClipboardList,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  PlugZap,
  Settings2,
  ShieldCheck,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion, useScroll, useSpring } from 'motion/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { BrandLogo } from '@/components/site-shell';
import { ADMIN_QUERY_KEYS, adminNavFor, listAdminAlerts } from '@/lib/admin';
import { STAFF_ROLE_LABELS, type StaffUser } from '@/lib/staff';
import { useStaff } from '@/lib/use-staff';

const AdminStaffContext = createContext<StaffUser | null>(null);

const NAV_ICONS: Readonly<Record<string, LucideIcon>> = {
  '/admin': LayoutDashboard,
  '/admin/alerts': BellRing,
  '/admin/orders': ClipboardList,
  '/admin/kyc': BadgeCheck,
  '/admin/transactions': CreditCard,
  '/admin/providers': PlugZap,
  '/admin/analytics': ChartNoAxesCombined,
  '/admin/settings': Settings2,
  '/admin/activity': Activity,
  '/admin/staff': UsersRound,
};

/** The signed-in staff member, available on every console screen. */
export function useAdminStaff(): StaffUser {
  const staff = useContext(AdminStaffContext);
  if (!staff) throw new Error('useAdminStaff must be used inside AdminShell');
  return staff;
}

/** Role-aware, responsive staff workspace with an audited session on every route. */
export function AdminShell({ children, initialStaff }: { readonly children: ReactNode; readonly initialStaff?: StaffUser | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const { staff, isPending, isError, signOut, signOutAll, isSigningOut } = useStaff(initialStaff);
  const [navOpen, setNavOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 180, damping: 28, mass: 0.25 });
  const canReadAlerts = Boolean(staff?.permissions.includes('admin.read'));
  const alerts = useQuery({
    queryKey: ADMIN_QUERY_KEYS.alerts('open'),
    queryFn: ({ signal }) => listAdminAlerts('open', 50, signal),
    enabled: canReadAlerts,
    refetchInterval: 60_000,
  });
  const openAlerts = alerts.data?.counts.open ?? 0;

  useEffect(() => {
    // Only a clean "no session" answer redirects. A transport or API error keeps
    // the retry panel on screen instead of bouncing a signed-in member to sign-in.
    if (!isPending && !isError && !staff) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname || '/admin')}`);
    }
  }, [isPending, isError, staff, router, pathname]);

  useEffect(() => {
    if (!navOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNavOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [navOpen]);

  if (isPending || !staff) {
    return (
      <main className="container page-state" id="main" aria-live="polite">
        {isError ? (
          <>
            <ShieldCheck size={36} />
            <span className="eyebrow">STAFF CONSOLE</span>
            <h1>We couldn’t check your staff session.</h1>
            <p role="alert">Check your connection and try again.</p>
            <div className="state-actions"><Link href="/admin/login" className="button red">Go to staff sign-in</Link></div>
          </>
        ) : (
          <>
            <div className="loading-mark" />
            <h1>{staff ? 'Opening the console…' : 'Checking your staff session…'}</h1>
            <p>{staff ? '' : 'Redirecting to staff sign-in.'}</p>
          </>
        )}
      </main>
    );
  }

  const nav = adminNavFor(staff);
  const initials = (staff.name ?? staff.email).split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  async function leave(allDevices: boolean) {
    try {
      if (allDevices) await signOutAll();
      else await signOut();
    } finally {
      router.replace('/admin/login');
    }
  }

  return (
    <AdminStaffContext.Provider value={staff}>
      <LazyMotion features={domAnimation}>
        <div className="admin-shell">
          <m.div className="admin-scroll-progress" style={{ scaleX: progress }} aria-hidden="true" />
          <aside className={`admin-sidebar${navOpen ? ' open' : ''}`} aria-label="Staff workspace" aria-hidden={!navOpen ? undefined : false}>
            <div className="admin-sidebar-head">
              <Link href="/admin" className="admin-brand" aria-label="Staff console home">
                <BrandLogo />
                <span className="admin-badge">Staff console</span>
              </Link>
              <button type="button" className="admin-nav-close" aria-label="Close navigation" onClick={() => { setNavOpen(false); menuButton.current?.focus(); }}><X size={20} /></button>
            </div>
            <div className="admin-workspace-label"><span className="workspace-dot" /> Ghana operations <span>LIVE</span></div>
            <nav className="admin-nav" id="admin-navigation" aria-label="Console sections">
              <span className="admin-nav-section">Workspace</span>
              {nav.map((item) => {
                const active = pathname === item.href || (item.href !== '/admin' && Boolean(pathname?.startsWith(`${item.href}/`)));
                const Icon = NAV_ICONS[item.href] ?? LayoutDashboard;
                const badge = item.href === '/admin/alerts' && openAlerts > 0 ? openAlerts : null;
                return (
                  <Link key={item.href} href={item.href} className={active ? 'active' : undefined} aria-current={active ? 'page' : undefined} aria-label={badge ? `${item.label}, ${badge} open` : undefined} onClick={() => setNavOpen(false)}>
                    <Icon size={17} strokeWidth={1.8} aria-hidden="true" /><span>{item.label}</span>
                    {badge ? <span className="admin-nav-badge" aria-hidden="true">{badge > 99 ? '99+' : badge}</span> : null}
                    {active ? <m.span layoutId="admin-active-nav" className="admin-active-mark" aria-hidden="true" /> : null}
                  </Link>
                );
              })}
            </nav>
            <div className="admin-sidebar-bottom">
              <div className="admin-who">
                <span className="admin-avatar" aria-hidden="true">{initials}</span>
                <div><strong>{staff.name ?? staff.email}</strong><span>{STAFF_ROLE_LABELS[staff.role]}</span></div>
              </div>
              <button type="button" className="admin-sidebar-signout" onClick={() => void leave(false)} disabled={isSigningOut}><LogOut size={15} /> {isSigningOut ? 'Signing out…' : 'Sign out'}</button>
            </div>
          </aside>
          {navOpen ? <button type="button" className="admin-nav-scrim" aria-label="Close navigation" onClick={() => setNavOpen(false)} /> : null}

          <div className="admin-workspace">
            <header className="admin-header">
              <div className="admin-header-inner">
                <button ref={menuButton} type="button" className="admin-menu-button" aria-label="Open navigation" aria-controls="admin-navigation" aria-expanded={navOpen} onClick={() => setNavOpen(true)}><Menu size={20} /></button>
                <div className="admin-header-context"><span>Real Chassis Check</span><strong>Operations workspace</strong></div>
                <div className="admin-header-actions">
                  <span className="admin-system-status"><i /> Systems operational</span>
                  <Link href="/" className="admin-site-link">Buyer site <ExternalLink size={13} /></Link>
                  <span className="admin-avatar admin-header-avatar" aria-hidden="true">{initials}</span>
                </div>
              </div>
            </header>
            <AnimatePresence mode="wait" initial={false}>
              <m.main
                className="admin-main"
                id="main"
                key={pathname}
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              >
                {children}
              </m.main>
            </AnimatePresence>
            <footer className="admin-footer">
              <span><ShieldCheck size={14} /> Staff actions are role-based and recorded in the audit log.</span>
              <button type="button" className="text-button" onClick={() => void leave(true)} disabled={isSigningOut}>{isSigningOut ? 'Signing out everywhere…' : 'Sign out of all console devices'}</button>
            </footer>
          </div>
        </div>
      </LazyMotion>
    </AdminStaffContext.Provider>
  );
}
