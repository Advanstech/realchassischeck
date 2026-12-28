'use client';

import { useQuery } from '@tanstack/react-query';
import { Download, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import {
  ADMIN_ORDER_STATES,
  ADMIN_ORDER_STATE_LABELS,
  ADMIN_QUERY_KEYS,
  adminOrderStateTone,
  downloadAdminCsv,
  listAdminOrders,
  type AdminOrderState,
} from '@/lib/admin';
import { formatAge, formatMoney } from '@/lib/format';
import { staffCan } from '@/lib/staff';

/**
 * Orders list (ADM-1): search by reference or VIN, filter by lifecycle state.
 * Counts come from the API and cover every order, so the chips stay useful
 * while a filter is active.
 */
export function AdminOrdersView() {
  const staff = useAdminStaff();
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [state, setState] = useState<AdminOrderState | undefined>(undefined);

  const canRead = staffCan(staff, 'orders.read');
  const orders = useQuery({
    queryKey: ADMIN_QUERY_KEYS.orders({ q, state }),
    queryFn: ({ signal }) => listAdminOrders({ q: q || undefined, state, limit: 50 }, signal),
    enabled: canRead,
  });

  if (!canRead) return <NoAccess permission="orders.read" />;

  const counts = orders.data?.counts ?? {};
  const total = orders.data?.total ?? 0;
  const filtered = Boolean(q || state);

  function search(event: FormEvent) {
    event.preventDefault();
    setQ(draft.trim());
  }

  function clearFilters() {
    setDraft('');
    setQ('');
    setState(undefined);
  }

  function exportCsv() {
    if (!orders.data) return;
    downloadAdminCsv('rcc-orders-visible.csv', [
      ['Reference', 'Vehicle', 'VIN', 'Buyer', 'Contact', 'Method', 'Amount (pesewas)', 'Currency', 'State', 'Created at'],
      ...orders.data.orders.map((order) => [order.publicRef, order.vehicle, order.vin, order.buyerName, order.contact, order.method, order.amountPesewas, order.currency, order.state, order.createdAt]),
    ]);
  }

  return (
    <>
      <AdminPageHead
        eyebrow="ORDERS"
        title="Orders"
        description="Every check started on Real Chassis Check, newest first. Open an order to see its payments and timeline."
        actions={<button type="button" className="button small secondary-button" onClick={exportCsv} disabled={!orders.data}><Download size={14} /> Export visible CSV</button>}
      />

      <section className="content-card admin-card" aria-label="Order filters">
        <form className="admin-filters" onSubmit={search} role="search">
          <label htmlFor="admin-order-search" className="sr-only">
            Search orders
          </label>
          <div className="admin-search">
            <Search size={15} aria-hidden="true" />
            <input
              id="admin-order-search"
              className="field-input"
              type="search"
              placeholder="Reference, VIN or chassis number"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={64}
            />
          </div>
          <button type="submit" className="button small navy">
            Search
          </button>
          {filtered ? (
            <button type="button" className="button small secondary-button" onClick={clearFilters}>
              <X size={14} /> Clear
            </button>
          ) : null}
        </form>

        <div className="filter-chips" role="group" aria-label="Filter by state">
          <button
            type="button"
            className="filter-chip"
            aria-pressed={state === undefined}
            onClick={() => setState(undefined)}
          >
            All <span>{total}</span>
          </button>
          {ADMIN_ORDER_STATES.map((item) => (
            <button
              key={item}
              type="button"
              className="filter-chip"
              aria-pressed={state === item}
              onClick={() => setState(item)}
            >
              {ADMIN_ORDER_STATE_LABELS[item]} <span>{counts[item] ?? 0}</span>
            </button>
          ))}
        </div>
      </section>

      {orders.isError ? (
        <AdminError
          error={orders.error}
          fallback="We couldn’t load orders."
          onRetry={() => void orders.refetch()}
        />
      ) : orders.isPending ? (
        <AdminLoading label="Loading orders…" />
      ) : orders.data.orders.length === 0 ? (
        <section className="content-card admin-card">
          <p className="admin-empty">
            {filtered
              ? 'No orders match these filters. Try a different reference, VIN or state.'
              : 'No orders yet. They appear here as soon as a buyer starts a check.'}
          </p>
        </section>
      ) : (
        <section className="content-card admin-card" aria-labelledby="orders-table-title">
          <div className="admin-card-head">
            <div>
              <h2 id="orders-table-title">
                {filtered ? 'Matching orders' : 'All orders'}
              </h2>
              <p>
                Showing {orders.data.orders.length} most recent
                {filtered ? ' matching' : ''} order{orders.data.orders.length === 1 ? '' : 's'}.
              </p>
            </div>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Vehicle</th>
                  <th scope="col">Buyer</th>
                  <th scope="col">Method</th>
                  <th scope="col">Amount</th>
                  <th scope="col">State</th>
                  <th scope="col">Age</th>
                </tr>
              </thead>
              <tbody>
                {orders.data.orders.map((order) => (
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
                      {order.buyerName ?? 'Guest'}
                      <span className="admin-cell-sub">{order.contact || 'No contact on file'}</span>
                    </td>
                    <td>{order.method || '—'}</td>
                    <td>{formatMoney(order.amountPesewas, order.currency)}</td>
                    <td>
                      <span className={`pill ${adminOrderStateTone(order.state)}`}>
                        {ADMIN_ORDER_STATE_LABELS[order.state]}
                      </span>
                      {order.issue ? <span className="admin-cell-sub">{order.issue}</span> : null}
                    </td>
                    <td>{formatAge(order.ageMinutes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
