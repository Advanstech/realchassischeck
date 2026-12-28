import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/admin-shell';
import type { StaffUser } from '@/lib/staff';

async function getInitialStaff(): Promise<StaffUser | undefined> {
  const jar = await cookies();
  if (!jar.get('rcc_staff_at')) return undefined;
  const apiOrigin = (process.env.API_ORIGIN ?? 'http://localhost:4000').replace(/\/$/, '');
  try {
    const response = await fetch(`${apiOrigin}/api/v1/staff/auth/me`, {
      headers: { Cookie: jar.toString(), 'x-correlation-id': randomUUID() },
      cache: 'no-store',
    });
    if (response.status === 401) return undefined;
    if (!response.ok) return undefined;
    return (await response.json()) as StaffUser;
  } catch {
    return undefined;
  }
}

export default async function AdminConsoleLayout({ children }: { readonly children: ReactNode }) {
  const initialStaff = await getInitialStaff();
  return <AdminShell initialStaff={initialStaff}>{children}</AdminShell>;
}
