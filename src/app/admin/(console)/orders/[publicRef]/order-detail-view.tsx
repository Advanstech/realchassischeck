'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import { friendlyError } from '@/lib/api';
import {
  ADMIN_ORDER_STATE_LABELS,
  ADMIN_QUERY_KEYS,
  adminOrderStateTone,
  getAdminOrder,
  paymentStatusTone,
  reconcileOrders,
} from '@/lib/admin';
import { formatDateTime, formatMoney, formatUsd, humanizeToken } from '@/lib/format';
import { staffCan } from '@/lib/staff';

/**
 * One order in full (ADM-1): facts, payment attempts and the event timeline.
 * Reconciling pending orders needs `orders.write`; the button is hidden for
 * read-only roles and the API rejects it regardless.
 */
export function AdminOrderDetailView({ publicRef }: { readonly publicRef: string }) {
  const staff = useAdminStaff();
  const queryClient = useQueryClient();
  const [reconciled, setReconciled] = useState<string | null>(null);

  const canRead = staffCan(staff, 'orders.read');
  const canWrite = staffCan(staff, 'orders.write');

  const order = useQuery({
    queryKey: ADMIN_QUERY_KEYS.order(publicRef),
    queryFn: ({ signal }) => getAdminOrder(publicRef, signal),
    enabled: canRead,
  });

  const reconcile = useMutation({
    mutationFn: reconcileOrders,
    onSuccess: (result) => {
      setReconciled(
        `Checked ${result.checked} pending order${result.checked === 1 ? '' : 's'}: ${result.updated} updated, ${result.expired} expired.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });

  if (!canRead) return <NoAccess permission="orders.read" />;

  const backLink = (
    <Link href="/admin/orders" className="button small secondary-button">
      <ArrowLeft size={14} /> All orders
    </Link>
  );

  if (order.isError) {
    return (
      <>
        <AdminPageHead eyebrow="ORDER" title={publicRef} actions={backLink} />
        <AdminError
          error={order.error}
          fallback="We couldn’t load this order."
          onRetry={() => void order.refetch()}
        />
      </>
    );
  }

  if (order.isPending) {
    return (
      <>
        <AdminPageHead eyebrow="ORDER" title={publicRef} actions={backLink} />
        <AdminLoading label="Loading order…" />
      </>
    );
  }

  const detail = order.data;

  return (
    <>
      <AdminPageHead
        eyebrow="ORDER"
        title={detail.publicRef}
        description={[detail.vehicle, detail.vin].filter(Boolean).join(' · ') || 'Vehicle details pending'}
        actions={
          <>
            {backLink}
            {canWrite ? (
              <button
                type="button"
                className="button small red"
                onClick={() => reconcile.mutate()}
                disabled={reconcile.isPending}
              >
                <RefreshCw size={14} />{' '}
                {reconcile.isPending ? 'Reconciling…' : 'Reconcile pending orders'}
              </button>
            ) : null}
          </>
        }
      />

      {reconciled ? (
        <p role="status" className="inline-success">
          {reconciled}
        </p>
      ) : null}
      {reconcile.error ? (
        <p role="alert" className="form-error">
          {friendlyError(reconcile.error, 'We couldn’t reconcile pending orders.')}
        </p>
      ) : null}

      {detail.issue ? <p className="admin-callout">{detail.issue}</p> : null}

      <div className="admin-columns">
        <div className="admin-column-main">
          <section className="content-card admin-card" aria-labelledby="order-facts-title">
            <div className="admin-card-head">
              <div>
                <h2 id="order-facts-title">Order facts</h2>
                <p>Payment, buyer and fulfilment details for this check.</p>
              </div>
              <span className={`pill ${adminOrderStateTone(detail.state)}`}>
                {ADMIN_ORDER_STATE_LABELS[detail.state]}
              </span>
            </div>
            <dl className="admin-facts">
              <div>
                <dt>Amount</dt>
                <dd>{formatMoney(detail.amountPesewas, detail.currency)}</dd>
              </div>
              <div>
                <dt>Method</dt>
                <dd>{detail.method || '—'}</dd>
              </div>
              <div>
                <dt>Payment status</dt>
                <dd>
                  {detail.paymentStatus ? (
                    <span className={`pill ${paymentStatusTone(detail.paymentStatus)}`}>
                      {humanizeToken(detail.paymentStatus)}
                    </span>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt>Provider cost</dt>
                <dd>{formatUsd(detail.providerCostUsd)}</dd>
              </div>
              <div>
                <dt>Buyer</dt>
                <dd>{detail.buyerName ?? 'Guest checkout'}</dd>
              </div>
              <div>
                <dt>Contact</dt>
                <dd>{detail.contact || '—'}</dd>
              </div>
              <div>
                <dt>Gateway</dt>
                <dd>{detail.gateway || '—'}</dd>
              </div>
              <div>
                <dt>Gateway reference</dt>
                <dd className="admin-mono">{detail.gatewayReference || '—'}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatDateTime(detail.createdAt)}</dd>
              </div>
              <div>
                <dt>Paid</dt>
                <dd>{formatDateTime(detail.paidAt)}</dd>
              </div>
              <div>
                <dt>Delivered</dt>
                <dd>{formatDateTime(detail.deliveredAt)}</dd>
              </div>
              <div>
                <dt>VIN</dt>
                <dd className="admin-mono">{detail.vin || '—'}</dd>
              </div>
            </dl>
          </section>

          <section className="content-card admin-card" aria-labelledby="order-transactions-title">
            <div className="admin-card-head">
              <div>
                <h2 id="order-transactions-title">Payment attempts</h2>
                <p>Every attempt on this order, including retries and method switches.</p>
              </div>
            </div>
            {detail.transactions.length === 0 ? (
              <p className="admin-empty">No payment attempts recorded for this order yet.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Created</th>
                      <th scope="col">Method</th>
                      <th scope="col">Gateway</th>
                      <th scope="col">Reference</th>
                      <th scope="col">Status</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.transactions.map((transaction) => (
                      <tr key={transaction.id}>
                        <td>{formatDateTime(transaction.createdAt)}</td>
                        <td>{humanizeToken(transaction.method)}</td>
                        <td>{transaction.gateway}</td>
                        <td className="admin-mono">{transaction.gatewayReference ?? '—'}</td>
                        <td>
                          <span className={`pill ${paymentStatusTone(transaction.status)}`}>
                            {humanizeToken(transaction.status)}
                          </span>
                        </td>
                        <td>{formatMoney(transaction.amountPesewas, transaction.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="admin-column-side">
          <section className="content-card admin-card" aria-labelledby="order-timeline-title">
            <div className="admin-card-head">
              <div>
                <h2 id="order-timeline-title">Timeline</h2>
                <p>Status changes recorded for this order.</p>
              </div>
            </div>
            <ol className="timeline">
              {detail.timeline.map((entry, index) => (
                <li key={`${entry.at}-${index}`} data-tone={entry.tone ?? 'neutral'}>
                  <span className="timeline-dot" aria-hidden="true" />
                  <div>
                    <strong>{entry.label}</strong>
                    {entry.detail ? <p>{entry.detail}</p> : null}
                    <span className="admin-cell-sub">
                      {formatDateTime(entry.at)}
                      {entry.actor ? ` · ${entry.actor}` : ''}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </>
  );
}
