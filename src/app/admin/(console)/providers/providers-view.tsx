'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import {
  ADMIN_QUERY_KEYS,
  listAdminProviders,
  listAdminSwitches,
  providerStateTone,
} from '@/lib/admin';
import { formatUsd } from '@/lib/format';
import { staffCan } from '@/lib/staff';

/** Provider health and switch state; audited changes are available in Settings. */
export function AdminProvidersView() {
  const staff = useAdminStaff();
  const canRead = staffCan(staff, 'admin.read');

  const providers = useQuery({
    queryKey: ADMIN_QUERY_KEYS.providers(),
    queryFn: ({ signal }) => listAdminProviders(signal),
    enabled: canRead,
  });
  const switches = useQuery({
    queryKey: ADMIN_QUERY_KEYS.switches(),
    queryFn: ({ signal }) => listAdminSwitches(signal),
    enabled: canRead,
  });

  if (!canRead) return <NoAccess permission="admin.read" />;

  return (
    <>
      <AdminPageHead
        eyebrow="SYSTEM"
        title="Providers and switches"
        description="External provider health over the rolling window, and the feature switches currently stored in the database."
        actions={<Link href="/admin/settings" className="button small secondary-button">Manage settings</Link>}
      />

      <section className="content-card admin-card" aria-labelledby="providers-table-title">
        <div className="admin-card-head">
          <div>
            <h2 id="providers-table-title">Provider health</h2>
            <p>
              {providers.data
                ? `Calls observed over the last ${Math.round(providers.data.windowMinutes / 60)} hours.`
                : 'Latency, failures and average cost per provider.'}
            </p>
          </div>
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
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Provider</th>
                  <th scope="col">Purpose</th>
                  <th scope="col">State</th>
                  <th scope="col">Calls</th>
                  <th scope="col">Failures</th>
                  <th scope="col">Avg latency</th>
                  <th scope="col">Avg cost</th>
                </tr>
              </thead>
              <tbody>
                {providers.data.providers.map((provider) => (
                  <tr key={provider.key}>
                    <td>
                      <strong>{provider.name}</strong>
                      <span className="admin-cell-sub admin-mono">{provider.key}</span>
                    </td>
                    <td>{provider.purpose || '—'}</td>
                    <td>
                      <span className={`pill ${providerStateTone(provider.state)}`}>
                        {provider.state}
                      </span>
                    </td>
                    <td>{provider.calls}</td>
                    <td>{provider.failures}</td>
                    <td>{provider.latencyMs === null ? '—' : `${provider.latencyMs} ms`}</td>
                    <td>{formatUsd(provider.costUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="content-card admin-card" aria-labelledby="switches-table-title">
        <div className="admin-card-head">
          <div>
            <h2 id="switches-table-title">Feature switches</h2>
            <p>Provider changes are available in Settings with a reason and an audit entry. Other rollout flags remain read-only.</p>
          </div>
        </div>
        {switches.isError ? (
          <AdminError
            error={switches.error}
            fallback="We couldn’t load feature switches."
            onRetry={() => void switches.refetch()}
          />
        ) : switches.isPending ? (
          <AdminLoading label="Loading feature switches…" />
        ) : switches.data.switches.length === 0 ? (
          <p className="admin-empty">No feature switches stored yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Key</th>
                  <th scope="col">Description</th>
                  <th scope="col">Enabled</th>
                </tr>
              </thead>
              <tbody>
                {switches.data.switches.map((item) => (
                  <tr key={item.key}>
                    <td className="admin-mono">{item.key}</td>
                    <td>{item.description || '—'}</td>
                    <td>
                      <span className={`pill ${item.enabled ? 'ok' : 'neutral'}`}>
                        {item.enabled ? 'On' : 'Off'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
