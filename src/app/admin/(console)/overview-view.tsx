'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, RefreshCw, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead } from '@/components/admin/states';
import {
  ADMIN_ORDER_STATE_LABELS,
  ADMIN_QUERY_KEYS,
  adminOrderStateTone,
  listAdminActivity,
  listAdminOrders,
  listAdminProviders,
  listKycApplicants,
  providerStateTone,
  type AdminOrderSummary,
} from '@/lib/admin';
import { formatAge, formatDateTime, formatMoney } from '@/lib/format';
import { staffCan } from '@/lib/staff';

function StatCard({
  label,
  value,
  hint,
}: {
  readonly label: string;
  readonly value: number;
  readonly hint: string;
}) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-hint">{hint}</span>
    </div>
  );
}

function RecentOrders({ orders }: { readonly orders: ReadonlyArray<AdminOrderSummary> }) {
  if (orders.length === 0) {
    return (
      <p className="admin-empty">
        No orders yet. They appear here as soon as a buyer starts a check.
      </p>
    );
  }
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th scope="col">Reference</th>
            <th scope="col">Vehicle</th>
            <th scope="col">Buyer</th>
            <th scope="col">Amount</th>
            <th scope="col">State</th>
            <th scope="col">Age</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.publicRef}>
              <td>
                <Link href={`/admin/orders/${order.publicRef}`} className="admin-ref">
                  {order.publicRef}
                </Link>
              </td>
              <td>
                <strong>{order.vehicle || 'Vehicle pending'}</strong>
                <span className="admin-cell-sub">{order.vin || 'VIN withheld'}</span>
              </td>
              <td>
                {order.buyerName ?? (order.contact || 'Guest')}
                {order.buyerName && order.contact ? (
                  <span className="admin-cell-sub">{order.contact}</span>
                ) : null}
              </td>
              <td>{formatMoney(order.amountPesewas, order.currency)}</td>
              <td>
                <span className={`pill ${adminOrderStateTone(order.state)}`}>
                  {ADMIN_ORDER_STATE_LABELS[order.state]}
                </span>
              </td>
              <td>{formatAge(order.ageMinutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Console overview (ADM-1): the order pipeline at a glance, what is waiting on
 * a KYC decision, provider health and the latest staff activity. Each block
 * degrades on its own so one slow endpoint does not blank the screen.
 */
export function AdminOverviewView() {
  const staff = useAdminStaff();
  const queryClient = useQueryClient();
  const canOrders = staffCan(staff, 'orders.read');
  const canKyc = staffCan(staff, 'kyc.read');

  const orders = useQuery({
    queryKey: ADMIN_QUERY_KEYS.orders({ limit: 6 }),
    queryFn: ({ signal }) => listAdminOrders({ limit: 6 }, signal),
    enabled: canOrders,
  });
  const kyc = useQuery({
    queryKey: ADMIN_QUERY_KEYS.kyc(),
    queryFn: ({ signal }) => listKycApplicants(undefined, signal),
    enabled: canKyc,
  });
  const providers = useQuery({
    queryKey: ADMIN_QUERY_KEYS.providers(),
    queryFn: ({ signal }) => listAdminProviders(signal),
  });
  const activity = useQuery({
    queryKey: ADMIN_QUERY_KEYS.activity(6),
    queryFn: ({ signal }) => listAdminActivity(6, signal),
  });

  const counts = orders.data?.counts;
  const held = counts?.held ?? 0;
  const failed = counts?.failed ?? 0;
  const pendingKyc = kyc.data?.counts.PENDING_REVIEW ?? 0;

  function refreshAll() {
    void queryClient.invalidateQueries({ queryKey: ['admin'] });
  }

  return (
    <>
      <AdminPageHead
        eyebrow="OVERVIEW"
        title="Operations overview"
        description="Orders, identity checks and provider health across Real Chassis Check."
        actions={
          <button type="button" className="button small secondary-button" onClick={refreshAll}>
            <RefreshCw size={14} /> Refresh
          </button>
        }
      />

      {canOrders ? (
        <section className="admin-command-stage" aria-label="Live operations summary">
          <div className="admin-command-copy">
            <span className="admin-live-label"><i /> LIVE OPERATIONS</span>
            <h2>Every check, one clear picture.</h2>
            <p>{orders.data ? `${orders.data.total} orders are being tracked across payment, review and delivery.` : 'Tracking payment, review and delivery in real time.'}</p>
            <div className="admin-command-links"><Link href="/admin/analytics">View performance <ArrowRight size={14} /></Link><Link href="/admin/activity">Audit trail <ArrowRight size={14} /></Link></div>
          </div>
          <div className="admin-orbit" aria-hidden="true"><span className="orbit-ring one" /><span className="orbit-ring two" /><span className="orbit-core"><ShieldCheck size={28} /><strong>{orders.data?.total ?? '—'}</strong><small>tracked orders</small></span><i className="orbit-node one" /><i className="orbit-node two" /><i className="orbit-node three" /></div>
        </section>
      ) : null}

      {canOrders ? (
        orders.isError ? (
          <AdminError
            error={orders.error}
            fallback="We couldn’t load the order pipeline."
            onRetry={() => void orders.refetch()}
          />
        ) : orders.isPending ? (
          <AdminLoading label="Loading the order pipeline…" />
        ) : (
          <section className="stat-grid" aria-label="Order pipeline">
            <StatCard
              label="Pending payment"
              value={counts?.pending ?? 0}
              hint="Awaiting a confirmed payment"
            />
            <StatCard
              label="Paid / fulfilling"
              value={counts?.paid ?? 0}
              hint="Payment confirmed, report in progress"
            />
            <StatCard
              label="Delivered"
              value={counts?.delivered ?? 0}
              hint="Reports handed to buyers"
            />
            <StatCard
              label="Held or failed"
              value={held + failed}
              hint={held > 0 ? `${held} held by a failed check` : 'Nothing stuck right now'}
            />
            <StatCard
              label="Refunded"
              value={counts?.refunded ?? 0}
              hint="Refunded or credited orders"
            />
          </section>
        )
      ) : null}

      <div className="admin-columns">
        <div className="admin-column-main">
          <section className="content-card admin-card" aria-labelledby="recent-orders-title">
            <div className="admin-card-head">
              <div>
                <h2 id="recent-orders-title">Recent orders</h2>
                <p>
                  {orders.data
                    ? `Newest ${orders.data.orders.length} of ${orders.data.total} orders.`
                    : 'The latest orders across every channel.'}
                </p>
              </div>
              <Link href="/admin/orders" className="button small secondary-button">
                All orders <ArrowRight size={14} />
              </Link>
            </div>
            {!canOrders ? (
              <p className="admin-empty">Your role cannot read orders.</p>
            ) : orders.isError ? (
              <AdminError
                error={orders.error}
                fallback="We couldn’t load recent orders."
                onRetry={() => void orders.refetch()}
              />
            ) : orders.isPending ? (
              <AdminLoading label="Loading recent orders…" />
            ) : (
              <RecentOrders orders={orders.data.orders} />
            )}
          </section>

          <section className="content-card admin-card" aria-labelledby="provider-health-title">
            <div className="admin-card-head">
              <div>
                <h2 id="provider-health-title">Provider health</h2>
                <p>
                  {providers.data
                    ? `Calls observed over the last ${Math.round(providers.data.windowMinutes / 60)} hours.`
                    : 'External providers over the rolling window.'}
                </p>
              </div>
              <Link href="/admin/providers" className="button small secondary-button">
                Details <ArrowRight size={14} />
              </Link>
            </div>
            {providers.isError ? (
              <AdminError
                error={providers.error}
                fallback="We couldn’t load provider health."
                onRetry={() => void providers.refetch()}
              />
            ) : providers.isPending ? (
              <AdminLoading label="Loading provider health…" />
            ) : providers.data.providers.length === 0 ? (
              <p className="admin-empty">No provider calls recorded in this window yet.</p>
            ) : (
              <ul className="provider-list">
                {providers.data.providers.map((provider) => (
                  <li key={provider.key}>
                    <div>
                      <strong>{provider.name}</strong>
                      <span className="admin-cell-sub">{provider.purpose || provider.key}</span>
                    </div>
                    <div className="provider-metric">
                      <span className="admin-cell-sub">
                        {provider.calls} calls · {provider.latencyMs === null ? '—' : `${provider.latencyMs} ms`}
                      </span>
                      <span className={`pill ${providerStateTone(provider.state)}`}>
                        {provider.state}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="admin-column-side">
          {canKyc ? (
            <section className="content-card admin-card" aria-labelledby="kyc-queue-title">
              <div className="admin-card-head">
                <div>
                  <h2 id="kyc-queue-title">KYC queue</h2>
                  <p>Applications waiting on a review decision.</p>
                </div>
              </div>
              {kyc.isError ? (
                <AdminError
                  error={kyc.error}
                  fallback="We couldn’t load the KYC queue."
                  onRetry={() => void kyc.refetch()}
                />
              ) : kyc.isPending ? (
                <AdminLoading label="Loading the KYC queue…" />
              ) : (
                <>
                  <p className="kyc-queue-count">
                    <strong>{pendingKyc}</strong>
                    <span>pending review</span>
                  </p>
                  <p className="admin-cell-sub">
                    {kyc.data.total} applicant{kyc.data.total === 1 ? '' : 's'} across all statuses.
                  </p>
                  <Link href="/admin/kyc" className="button small red">
                    Open KYC review <ArrowRight size={14} />
                  </Link>
                </>
              )}
            </section>
          ) : null}

          <section className="content-card admin-card" aria-labelledby="recent-activity-title">
            <div className="admin-card-head">
              <div>
                <h2 id="recent-activity-title">Latest activity</h2>
                <p>Staff actions recorded in the audit log.</p>
              </div>
            </div>
            {activity.isError ? (
              <AdminError
                error={activity.error}
                fallback="We couldn’t load recent activity."
                onRetry={() => void activity.refetch()}
              />
            ) : activity.isPending ? (
              <AdminLoading label="Loading recent activity…" />
            ) : activity.data.activity.length === 0 ? (
              <p className="admin-empty">No staff activity recorded yet.</p>
            ) : (
              <>
                <ul className="activity-list">
                  {activity.data.activity.map((entry) => (
                    <li key={entry.id}>
                      <strong>{entry.action}</strong>
                      <span className="admin-cell-sub">
                        {entry.actorName ?? entry.actorEmail ?? entry.actorType} · {entry.entity}
                        {entry.entityId ? ` · ${entry.entityId.slice(0, 8)}` : ''}
                      </span>
                      <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
                    </li>
                  ))}
                </ul>
                <Link href="/admin/activity" className="text-button">
                  View all activity <ArrowRight size={14} />
                </Link>
              </>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
