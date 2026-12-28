'use client';

import { useQuery } from '@tanstack/react-query';
import { Download, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import {
  ADMIN_QUERY_KEYS,
  PAYMENT_STATUSES,
  downloadAdminCsv,
  listAdminTransactions,
  paymentStatusTone,
  type PaymentStatus,
} from '@/lib/admin';
import { formatDateTime, formatMoney, humanizeToken } from '@/lib/format';
import { staffCan } from '@/lib/staff';

/**
 * Transactions (ADM-1): one row per payment attempt across every order, with
 * the gateway reference support needs when a buyer asks about a charge.
 */
export function AdminTransactionsView() {
  const staff = useAdminStaff();
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<PaymentStatus | undefined>(undefined);

  const canRead = staffCan(staff, 'orders.read');
  const transactions = useQuery({
    queryKey: ADMIN_QUERY_KEYS.transactions({ q, status }),
    queryFn: ({ signal }) =>
      listAdminTransactions({ q: q || undefined, status, limit: 50 }, signal),
    enabled: canRead,
  });

  if (!canRead) return <NoAccess permission="orders.read" />;

  const filtered = Boolean(q || status);

  function search(event: FormEvent) {
    event.preventDefault();
    setQ(draft.trim());
  }

  function clearFilters() {
    setDraft('');
    setQ('');
    setStatus(undefined);
  }

  function exportCsv() {
    if (!transactions.data) return;
    downloadAdminCsv('rcc-transactions-visible.csv', [
      ['Created at', 'Order', 'VIN', 'Buyer', 'Contact', 'Method', 'Gateway', 'Gateway reference', 'Status', 'Amount (pesewas)', 'Currency'],
      ...transactions.data.transactions.map((item) => [item.createdAt, item.publicRef, item.vin, item.buyerName, item.contact, item.method, item.gateway, item.gatewayReference, item.status, item.amountPesewas, item.currency]),
    ]);
  }

  return (
    <>
      <AdminPageHead
        eyebrow="PAYMENTS"
        title="Transactions"
        description="Every payment attempt, including retries and method switches. Search by order reference, VIN or gateway reference."
        actions={<button type="button" className="button small secondary-button" onClick={exportCsv} disabled={!transactions.data}><Download size={14} /> Export visible CSV</button>}
      />

      <section className="content-card admin-card" aria-label="Transaction filters">
        <form className="admin-filters" onSubmit={search} role="search">
          <label htmlFor="admin-transaction-search" className="sr-only">
            Search transactions
          </label>
          <div className="admin-search">
            <Search size={15} aria-hidden="true" />
            <input
              id="admin-transaction-search"
              className="field-input"
              type="search"
              placeholder="Reference, VIN or gateway reference"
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

        <div className="filter-chips" role="group" aria-label="Filter by payment status">
          <button
            type="button"
            className="filter-chip"
            aria-pressed={status === undefined}
            onClick={() => setStatus(undefined)}
          >
            All
          </button>
          {PAYMENT_STATUSES.map((item) => (
            <button
              key={item}
              type="button"
              className="filter-chip"
              aria-pressed={status === item}
              onClick={() => setStatus(item)}
            >
              {humanizeToken(item)}
            </button>
          ))}
        </div>
      </section>

      {transactions.isError ? (
        <AdminError
          error={transactions.error}
          fallback="We couldn’t load transactions."
          onRetry={() => void transactions.refetch()}
        />
      ) : transactions.isPending ? (
        <AdminLoading label="Loading transactions…" />
      ) : transactions.data.transactions.length === 0 ? (
        <section className="content-card admin-card">
          <p className="admin-empty">
            {filtered
              ? 'No transactions match these filters.'
              : 'No payment attempts recorded yet.'}
          </p>
        </section>
      ) : (
        <section className="content-card admin-card" aria-labelledby="transactions-table-title">
          <div className="admin-card-head">
            <div>
              <h2 id="transactions-table-title">Payment attempts</h2>
              <p>
                Showing {transactions.data.transactions.length} of {transactions.data.total}{' '}
                matching transaction{transactions.data.total === 1 ? '' : 's'}.
              </p>
            </div>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Created</th>
                  <th scope="col">Order</th>
                  <th scope="col">Buyer</th>
                  <th scope="col">Method</th>
                  <th scope="col">Gateway reference</th>
                  <th scope="col">Status</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.data.transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td>{formatDateTime(transaction.createdAt)}</td>
                    <td>
                      <Link
                        href={`/admin/orders/${transaction.publicRef}`}
                        className="admin-ref"
                      >
                        {transaction.publicRef}
                      </Link>
                      {transaction.vin ? (
                        <span className="admin-cell-sub">{transaction.vin}</span>
                      ) : null}
                    </td>
                    <td>
                      {transaction.buyerName ?? 'Guest'}
                      <span className="admin-cell-sub">{transaction.contact || 'No contact'}</span>
                    </td>
                    <td>
                      {humanizeToken(transaction.method)}
                      <span className="admin-cell-sub">{transaction.gateway}</span>
                    </td>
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
        </section>
      )}
    </>
  );
}
