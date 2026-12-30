import { ArrowLeft, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { friendlyError } from '@/lib/api';
import type { StaffPermission } from '@/lib/staff';

const PERMISSION_LABELS: Readonly<Record<StaffPermission, string>> = {
  'admin.read': 'console read',
  'orders.read': 'orders read',
  'orders.write': 'orders write',
  'refunds.write': 'refunds',
  'settings.write': 'settings',
  'staff.manage': 'staff management',
  'kyc.read': 'KYC read',
  'kyc.review': 'KYC review',
  'accounts.remove': 'account removal',
  'alerts.manage': 'alert handling',
};

/** Shown when the signed-in role lacks the permission a screen needs. */
export function NoAccess({ permission }: { readonly permission: StaffPermission }) {
  return (
    <section className="content-card admin-message-card">
      <ShieldAlert size={28} />
      <h1>You don’t have access to this screen</h1>
      <p>
        It needs the <strong>{PERMISSION_LABELS[permission]}</strong> permission. If you think your
        role should include it, ask a super admin to update your staff account.
      </p>
      <Link href="/admin" className="button navy">
        <ArrowLeft size={15} /> Back to overview
      </Link>
    </section>
  );
}

/** Console-level error card with a retry action. */
export function AdminError({
  error,
  fallback,
  onRetry,
}: {
  readonly error: unknown;
  readonly fallback: string;
  readonly onRetry?: () => void;
}) {
  return (
    <section className="content-card admin-message-card" role="alert">
      <ShieldAlert size={28} />
      <h2>Something went wrong</h2>
      <p>{friendlyError(error, fallback)}</p>
      {onRetry ? (
        <button type="button" className="button navy" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </section>
  );
}

/** Simple loading card used while a console query is in flight. */
export function AdminLoading({ label }: { readonly label: string }) {
  return (
    <section className="content-card admin-message-card" aria-live="polite">
      <div className="loading-mark" />
      <p>{label}</p>
    </section>
  );
}

/** Page heading block shared by console screens. */
export function AdminPageHead({
  eyebrow,
  title,
  description,
  actions,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly description?: string;
  readonly actions?: ReactNode;
}) {
  return (
    <div className="admin-page-head">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="admin-page-actions">{actions}</div> : null}
    </div>
  );
}
