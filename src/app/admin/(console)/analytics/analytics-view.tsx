'use client';

import { useQuery } from '@tanstack/react-query';
import { Download, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import { useAdminStaff } from '@/components/admin/admin-shell';
import {
  ADMIN_QUERY_KEYS,
  downloadAdminCsv,
  getAdminAnalytics,
} from '@/lib/admin';
import { formatMoney, formatUsd } from '@/lib/format';
import { staffCan } from '@/lib/staff';

const WINDOWS = [7, 14, 30] as const;

export function AdminAnalyticsView() {
  const staff = useAdminStaff();
  const [days, setDays] = useState<number>(14);
  const canRead = staffCan(staff, 'admin.read');
  const analytics = useQuery({
    queryKey: ADMIN_QUERY_KEYS.analytics(days),
    queryFn: ({ signal }) => getAdminAnalytics(days, signal),
    enabled: canRead,
  });

  if (!canRead) return <NoAccess permission="admin.read" />;

  const data = analytics.data;
  const maximum = Math.max(1, ...(data?.daily.map((day) => day.orders) ?? [1]));

  function exportCsv() {
    if (!data) return;
    downloadAdminCsv(`rcc-analytics-${days}d.csv`, [
      ['Date (UTC)', 'Orders', 'Paid', 'Delivered', 'Revenue (pesewas)', 'Currency'],
      ...data.daily.map((day) => [day.date, day.orders, day.paid, day.delivered, day.revenuePesewas, data.currency]),
    ]);
  }

  return (
    <>
      <AdminPageHead
        eyebrow="INSIGHTS"
        title="Business analytics"
        description="A clear view of demand, successful payments and fulfilled reports. Revenue is stored in pesewas and grouped by UTC day."
        actions={
          <button type="button" className="button small secondary-button" onClick={exportCsv} disabled={!data}>
            <Download size={14} /> Export CSV
          </button>
        }
      />

      <div className="admin-toolbar" aria-label="Analytics window">
        <div className="filter-chips" role="group" aria-label="Reporting period">
          {WINDOWS.map((window) => (
            <button
              key={window}
              type="button"
              className="filter-chip"
              aria-pressed={days === window}
              onClick={() => setDays(window)}
            >
              Last {window} days
            </button>
          ))}
        </div>
        {data ? <span className="admin-cell-sub">Updated {new Date(data.generatedAt).toLocaleString('en-GB', { timeZone: 'Africa/Accra' })} GMT</span> : null}
      </div>

      {analytics.isError ? (
        <AdminError error={analytics.error} fallback="We couldn’t load analytics." onRetry={() => void analytics.refetch()} />
      ) : analytics.isPending || !data ? (
        <AdminLoading label="Preparing your analytics…" />
      ) : (
        <>
          <section className="stat-grid analytics-stats" aria-label="Analytics summary">
            <div className="stat-card"><span className="stat-label">Orders started</span><strong className="stat-value">{data.totals.orders}</strong><span className="stat-hint">Across the selected window</span></div>
            <div className="stat-card"><span className="stat-label">Paid conversion</span><strong className="stat-value">{(data.totals.conversionRate * 100).toFixed(1)}%</strong><span className="stat-hint">{data.totals.paid} paid orders</span></div>
            <div className="stat-card"><span className="stat-label">Net order revenue</span><strong className="stat-value stat-money">{formatMoney(data.totals.revenuePesewas, data.currency)}</strong><span className="stat-hint">Excludes refunded and credited orders</span></div>
            <div className="stat-card"><span className="stat-label">Reports delivered</span><strong className="stat-value">{data.totals.delivered}</strong><span className="stat-hint">{data.totals.orders ? `${((data.totals.delivered / data.totals.orders) * 100).toFixed(1)}% of orders started` : 'No orders in this window'}</span></div>
          </section>

          <div className="admin-columns analytics-layout">
            <section className="content-card admin-card" aria-labelledby="daily-performance-title">
              <div className="admin-card-head">
                <div><h2 id="daily-performance-title">Daily performance</h2><p>Orders started and reports delivered. Hover or focus a day for exact figures.</p></div>
                <TrendingUp size={22} aria-hidden="true" />
              </div>
              <div className="admin-chart" role="img" aria-label={`Daily order and delivery chart for the last ${days} days`}>
                {data.daily.map((day) => (
                  <div className="admin-chart-day" key={day.date} tabIndex={0} aria-label={`${day.date}: ${day.orders} orders, ${day.paid} paid, ${day.delivered} delivered`}>
                    <div className="admin-chart-bars" aria-hidden="true">
                      <span className="chart-bar orders" style={{ height: `${Math.max(day.orders ? 8 : 2, (day.orders / maximum) * 100)}%` }} />
                      <span className="chart-bar delivered" style={{ height: `${Math.max(day.delivered ? 8 : 2, (day.delivered / maximum) * 100)}%` }} />
                    </div>
                    <span className="admin-chart-label">{new Date(`${day.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</span>
                    <span className="chart-tooltip" role="tooltip"><strong>{day.orders} orders</strong><span>{day.paid} paid · {day.delivered} delivered</span><span>{formatMoney(day.revenuePesewas, data.currency)}</span></span>
                  </div>
                ))}
              </div>
              <div className="chart-legend"><span><i className="orders" /> Orders</span><span><i className="delivered" /> Delivered</span></div>
              <details className="analytics-data">
                <summary>View chart as a table</summary>
                <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Orders</th><th>Paid</th><th>Delivered</th><th>Revenue</th></tr></thead><tbody>{data.daily.map((day) => <tr key={day.date}><td>{day.date}</td><td>{day.orders}</td><td>{day.paid}</td><td>{day.delivered}</td><td>{formatMoney(day.revenuePesewas, data.currency)}</td></tr>)}</tbody></table></div>
              </details>
            </section>

            <aside className="admin-column-side">
              <section className="content-card admin-card analytics-margin-card">
                <span className="eyebrow">UNIT ECONOMICS</span>
                <h2>Average paid order</h2>
                <strong className="analytics-big-number">{formatMoney(data.totals.averageRevenuePesewas, data.currency)}</strong>
                <p>Average net revenue per paid order in this window.</p>
                <dl className="admin-facts"><div><dt>Recorded provider cost</dt><dd>{formatUsd(data.totals.providerCostUsd)}</dd></div><div><dt>Currency</dt><dd>{data.currency}</dd></div><div><dt>Reporting window</dt><dd>{data.windowDays} days</dd></div></dl>
              </section>
            </aside>
          </div>
        </>
      )}
    </>
  );
}
