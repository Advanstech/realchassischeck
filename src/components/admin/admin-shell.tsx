'use client';

import { LogOut, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { BrandLogo } from '@/components/site-shell';
import { adminNavFor } from '@/lib/admin';
import { STAFF_ROLE_LABELS, type StaffUser } from '@/lib/staff';
import { useStaff } from '@/lib/use-staff';

const AdminStaffContext = createContext<StaffUser | null>(null);

/** The signed-in staff member, available on every console screen. */
export function useAdminStaff(): StaffUser {
  const staff = useContext(AdminStaffContext);
  if (!staff) throw new Error('useAdminStaff must be used inside AdminShell');
  return staff;
}

/**
 * Staff console shell (ACC-06). Every screen sits behind the staff session; the
 * navigation is filtered by the role's permissions, while the API stays the
 * authority on what each role may actually read or change.
 */
export function AdminShell({ children }: { readonly children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { staff, isPending, isError, signOut, signOutAll, isSigningOut } = useStaff();

  useEffect(() => {
    if (!isPending && !staff) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname || '/admin')}`);
    }
  }, [isPending, staff, router, pathname]);

  if (isPending || !staff) {
    return (
      <main className="container page-state" id="main" aria-live="polite">
        {isError ? (
          <>
            <ShieldCheck size={36} />
            <span className="eyebrow">STAFF CONSOLE</span>
            <h1>We couldn’t check your staff session.</h1>
            <p role="alert">Check your connection and try again.</p>
            <div className="state-actions">
              <Link href="/admin/login" className="button red">
                Go to staff sign-in
              </Link>
            </div>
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
      <div className="admin-shell">
        <header className="admin-header">
          <div className="container admin-header-inner">
            <Link href="/admin" className="admin-brand" aria-label="Staff console home">
              <BrandLogo />
              <span className="admin-badge">Staff console</span>
            </Link>
            <div className="admin-header-actions">
              <Link href="/" className="admin-site-link">
                Buyer site
              </Link>
              <div className="admin-who">
                <strong>{staff.name ?? staff.email}</strong>
                <span className="pill neutral">{STAFF_ROLE_LABELS[staff.role]}</span>
              </div>
              <button
                type="button"
                className="button small secondary-button"
                onClick={() => void leave(false)}
                disabled={isSigningOut}
              >
                <LogOut size={14} /> {isSigningOut ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          </div>
          <nav className="container admin-nav" aria-label="Console sections">
            {nav.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== '/admin' && Boolean(pathname?.startsWith(`${item.href}/`)));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={active ? 'active' : undefined}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>
        <main className="container admin-main" id="main">
          {children}
        </main>
        <footer className="container admin-footer">
          <span>
            <ShieldCheck size={14} /> Staff actions are role-based and recorded in the audit log.
          </span>
          <button
            type="button"
            className="text-button"
            onClick={() => void leave(true)}
            disabled={isSigningOut}
          >
            {isSigningOut ? 'Signing out everywhere…' : 'Sign out of all console devices'}
          </button>
        </footer>
      </div>
    </AdminStaffContext.Provider>
  );
}
