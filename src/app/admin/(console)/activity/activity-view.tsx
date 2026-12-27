'use client';

import { useQuery } from '@tanstack/react-query';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import { ADMIN_QUERY_KEYS, listAdminActivity } from '@/lib/admin';
import { formatDateTime } from '@/lib/format';
import { staffCan } from '@/lib/staff';

/** Latest staff actions from the audit log (ADM-1, ACC-06). */
export function AdminActivityView() {
  const staff = useAdminStaff();
  const canRead = staffCan(staff, 'admin.read');

  const activity = useQuery({
    queryKey: ADMIN_QUERY_KEYS.activity(100),
    queryFn: ({ signal }) => listAdminActivity(100, signal),
    enabled: canRead,
  });

  if (!canRead) return <NoAccess permission="admin.read" />;

  return (
    <>
      <AdminPageHead
        eyebrow="AUDIT"
        title="Staff activity"
        description="The newest staff actions recorded in the audit log, including KYC decisions, order reconciliation and staff account changes."
      />

      {activity.isError ? (
        <AdminError
          error={activity.error}
          fallback="We couldn’t load staff activity."
          onRetry={() => void activity.refetch()}
        />
      ) : activity.isPending ? (
        <AdminLoading label="Loading staff activity…" />
      ) : activity.data.activity.length === 0 ? (
        <section className="content-card admin-card">
          <p className="admin-empty">No staff activity recorded yet.</p>
        </section>
      ) : (
        <section className="content-card admin-card" aria-labelledby="activity-table-title">
          <div className="admin-card-head">
            <div>
              <h2 id="activity-table-title">Audit log</h2>
              <p>
                Showing the {activity.data.activity.length} most recent entr
                {activity.data.activity.length === 1 ? 'y' : 'ies'}.
              </p>
            </div>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Action</th>
                  <th scope="col">Entity</th>
                  <th scope="col">Entity ID</th>
                </tr>
              </thead>
              <tbody>
                {activity.data.activity.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateTime(entry.createdAt)}</td>
                    <td>
                      {entry.actorName ?? entry.actorEmail ?? entry.actorType}
                      {entry.actorEmail && entry.actorName ? (
                        <span className="admin-cell-sub">{entry.actorEmail}</span>
                      ) : null}
                    </td>
                    <td>
                      <strong>{entry.action}</strong>
                    </td>
                    <td>{entry.entity}</td>
                    <td className="admin-mono">
                      {entry.entityId ? entry.entityId.slice(0, 12) : '—'}
                    </td>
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
