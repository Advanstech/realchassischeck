'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Check, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import { friendlyError } from '@/lib/api';
import {
  ADMIN_QUERY_KEYS,
  acknowledgeAdminAlert,
  alertSeverityTone,
  alertStatusTone,
  listAdminAlerts,
  resolveAdminAlert,
  type AdminAlert,
  type AdminMonitoring,
  type AlertFilter,
} from '@/lib/admin';
import { formatDateTime, humanizeToken } from '@/lib/format';
import { staffCan } from '@/lib/staff';

const FILTERS: ReadonlyArray<{ readonly value: AlertFilter; readonly label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' },
];

const STATUS_LABELS: Readonly<Record<AdminAlert['status'], string>> = {
  OPEN: 'Open',
  ACKNOWLEDGED: 'Acknowledged',
  RESOLVED: 'Resolved',
};

type AlertAction = 'acknowledge' | 'resolve';

function formatSeconds(seconds: number | null): string {
  if (seconds === null) return '—';
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${(minutes / 60).toFixed(1)} h`;
}

function AlertCard({
  alert,
  canManage,
  busy,
  onAction,
}: {
  readonly alert: AdminAlert;
  readonly canManage: boolean;
  readonly busy: boolean;
  readonly onAction: (alert: AdminAlert, action: AlertAction) => void;
}) {
  const open = alert.status !== 'RESOLVED';
  return (
    <article className="content-card alert-card">
      <div className="alert-card-head">
        <div>
          <h2>{alert.title}</h2>
          <p className="admin-cell-sub">
            {humanizeToken(alert.type)}
            {alert.orderPublicRef ? (
              <>
                {' · '}
                <Link href={`/admin/orders/${alert.orderPublicRef}`} className="admin-mono">
                  {alert.orderPublicRef}
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <div className="alert-card-pills">
          <span className={`pill ${alertSeverityTone(alert.severity)}`}>
            {humanizeToken(alert.severity)}
          </span>
          <span className={`pill ${alertStatusTone(alert.status)}`}>
            {STATUS_LABELS[alert.status]}
          </span>
        </div>
      </div>

      <p>{alert.detail}</p>

      <dl className="admin-facts">
        <div>
          <dt>First seen</dt>
          <dd>{formatDateTime(alert.firstSeenAt)}</dd>
        </div>
        <div>
          <dt>Last seen</dt>
          <dd>{formatDateTime(alert.lastSeenAt)}</dd>
        </div>
        <div>
          <dt>Occurrences</dt>
          <dd>{alert.occurrences}</dd>
        </div>
        <div>
          <dt>Staff emailed</dt>
          <dd>{alert.lastNotifiedAt ? formatDateTime(alert.lastNotifiedAt) : 'Not sent'}</dd>
        </div>
        {alert.acknowledgedBy ? (
          <div>
            <dt>Acknowledged</dt>
            <dd>
              {alert.acknowledgedBy}
              <span className="admin-cell-sub"> {formatDateTime(alert.acknowledgedAt)}</span>
            </dd>
          </div>
        ) : null}
        {alert.resolvedBy ? (
          <div>
            <dt>Resolved</dt>
            <dd>
              {alert.resolvedBy}
              <span className="admin-cell-sub"> {formatDateTime(alert.resolvedAt)}</span>
            </dd>
          </div>
        ) : null}
      </dl>

      {open ? (
        canManage ? (
          <div className="review-actions">
            {alert.status === 'OPEN' ? (
              <button
                type="button"
                className="button small secondary-button"
                onClick={() => onAction(alert, 'acknowledge')}
                disabled={busy}
              >
                <Check size={14} /> Acknowledge
              </button>
            ) : null}
            <button
              type="button"
              className="button small red"
              onClick={() => onAction(alert, 'resolve')}
              disabled={busy}
            >
              Resolve
            </button>
          </div>
        ) : (
          <p className="admin-cell-sub">
            Your role can read alerts but not acknowledge or resolve them.
          </p>
        )
      ) : null}
    </article>
  );
}

function MonitoringPanels({ monitoring }: { readonly monitoring: AdminMonitoring }) {
  return (
    <>
      <section className="content-card admin-card" aria-labelledby="monitoring-queues-title">
        <div className="admin-card-head">
          <div>
            <h2 id="monitoring-queues-title">Queues</h2>
            <p>Waiting and delayed jobs per queue. A job older than five minutes raises an alert.</p>
          </div>
        </div>
        {monitoring.queues === null ? (
          <p className="admin-empty">
            Queue metrics are not available in this environment because Redis is not configured.
          </p>
        ) : monitoring.queues.length === 0 ? (
          <p className="admin-empty">No queues are configured.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Queue</th>
                  <th scope="col">Waiting</th>
                  <th scope="col">Active</th>
                  <th scope="col">Delayed</th>
                  <th scope="col">Failed</th>
                  <th scope="col">Oldest waiting</th>
                </tr>
              </thead>
              <tbody>
                {monitoring.queues.map((queue) => (
                  <tr key={queue.name}>
                    <td className="admin-mono">{queue.name}</td>
                    <td>{queue.waiting}</td>
                    <td>{queue.active}</td>
                    <td>{queue.delayed}</td>
                    <td>{queue.failed}</td>
                    <td>{formatSeconds(queue.oldestWaitingSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="content-card admin-card" aria-labelledby="monitoring-failed-title">
        <div className="admin-card-head">
          <div>
            <h2 id="monitoring-failed-title">Failed jobs</h2>
            <p>The most recent jobs that ended in failure across every queue.</p>
          </div>
        </div>
        {monitoring.failedJobs.length === 0 ? (
          <p className="admin-empty">No failed jobs recorded.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Queue</th>
                  <th scope="col">Job</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Failed at</th>
                </tr>
              </thead>
              <tbody>
                {monitoring.failedJobs.map((job) => (
                  <tr key={`${job.queue}-${job.id ?? job.name}-${job.failedAt ?? ''}`}>
                    <td className="admin-mono">{job.queue}</td>
                    <td>
                      <strong>{job.name}</strong>
                      {job.id ? <span className="admin-cell-sub admin-mono">{job.id}</span> : null}
                    </td>
                    <td>{job.failedReason}</td>
                    <td>{formatDateTime(job.failedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="content-card admin-card" aria-labelledby="monitoring-webhooks-title">
        <div className="admin-card-head">
          <div>
            <h2 id="monitoring-webhooks-title">Payment webhook failures</h2>
            <p>Webhook deliveries that could not be processed in the last 24 hours.</p>
          </div>
        </div>
        {monitoring.webhookFailures.length === 0 ? (
          <p className="admin-empty">No failed webhook processing in the last 24 hours.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Gateway</th>
                  <th scope="col">Failures</th>
                  <th scope="col">Last failure</th>
                </tr>
              </thead>
              <tbody>
                {monitoring.webhookFailures.map((entry) => (
                  <tr key={entry.gateway}>
                    <td className="admin-mono">{entry.gateway}</td>
                    <td>{entry.failures}</td>
                    <td>{formatDateTime(entry.lastFailureAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="content-card admin-card" aria-labelledby="monitoring-providers-title">
        <div className="admin-card-head">
          <div>
            <h2 id="monitoring-providers-title">Provider calls</h2>
            <p>Calls and failures in the last hour, with the last successful call in the past week.</p>
          </div>
        </div>
        {monitoring.providers.length === 0 ? (
          <p className="admin-empty">No provider calls recorded in the last hour.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Provider</th>
                  <th scope="col">Calls (1 h)</th>
                  <th scope="col">Failures (1 h)</th>
                  <th scope="col">Last success</th>
                </tr>
              </thead>
              <tbody>
                {monitoring.providers.map((provider) => (
                  <tr key={provider.provider}>
                    <td className="admin-mono">{provider.provider}</td>
                    <td>{provider.callsLastHour}</td>
                    <td>{provider.failuresLastHour}</td>
                    <td>{formatDateTime(provider.lastSuccessAt)}</td>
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

/**
 * MSG-05 / ADM-08: operational alerts with acknowledge and resolve, beside the
 * monitoring snapshot (queue depth, failed jobs, webhook failures, provider
 * calls). Every role with `admin.read` can see the screen; only `alerts.manage`
 * can change an alert, and the API audits both actions.
 */
export function AdminAlertsView() {
  const staff = useAdminStaff();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<AlertFilter>('open');
  const [notice, setNotice] = useState<string | null>(null);

  const canRead = staffCan(staff, 'admin.read');
  const canManage = staffCan(staff, 'alerts.manage');

  const alerts = useQuery({
    queryKey: ADMIN_QUERY_KEYS.alerts(filter),
    queryFn: ({ signal }) => listAdminAlerts(filter, 50, signal),
    enabled: canRead,
    refetchInterval: 30_000,
  });

  const action = useMutation({
    mutationFn: ({ alert, kind }: { alert: AdminAlert; kind: AlertAction }) =>
      kind === 'acknowledge' ? acknowledgeAdminAlert(alert.id) : resolveAdminAlert(alert.id),
    onSuccess: (updated, variables) => {
      setNotice(
        variables.kind === 'acknowledge'
          ? `“${updated.title}” was acknowledged.`
          : `“${updated.title}” was resolved and recorded in the audit log.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['admin', 'alerts'] });
    },
  });

  if (!canRead) return <NoAccess permission="admin.read" />;

  const data = alerts.data;
  const openCount = data ? data.counts.open + data.counts.acknowledged : 0;

  function onAction(alert: AdminAlert, kind: AlertAction) {
    setNotice(null);
    action.mutate({ alert, kind });
  }

  return (
    <>
      <AdminPageHead
        eyebrow="OPERATIONS"
        title="Alerts and monitoring"
        description="Operational alerts from payments, fulfilment and the provider queues, with the monitoring snapshot from the API."
        actions={
          <button
            type="button"
            className="button small secondary-button"
            onClick={() => {
              setNotice(null);
              void alerts.refetch();
            }}
            disabled={alerts.isFetching}
          >
            <RefreshCw size={14} /> {alerts.isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
        }
      />

      <section className="content-card admin-card" aria-label="Alert filters">
        <div className="filter-chips" role="group" aria-label="Filter alerts">
          {FILTERS.map((entry) => (
            <button
              key={entry.value}
              type="button"
              className="filter-chip"
              aria-pressed={filter === entry.value}
              onClick={() => setFilter(entry.value)}
            >
              {entry.label}
              {entry.value === 'open' ? <span>{openCount}</span> : null}
            </button>
          ))}
        </div>
        {data ? (
          <p className="admin-cell-sub">
            Snapshot generated {formatDateTime(data.monitoring.generatedAt)} GMT ·{' '}
            {data.counts.open} open, {data.counts.acknowledged} acknowledged
          </p>
        ) : null}
      </section>

      {notice ? (
        <p role="status" className="inline-success">
          {notice}
        </p>
      ) : null}
      {action.error ? (
        <p role="alert" className="form-error">
          {friendlyError(action.error, 'We couldn’t update that alert.')}
        </p>
      ) : null}

      {alerts.isError ? (
        <AdminError
          error={alerts.error}
          fallback="We couldn’t load operational alerts."
          onRetry={() => void alerts.refetch()}
        />
      ) : alerts.isPending || !data ? (
        <AdminLoading label="Loading alerts and monitoring…" />
      ) : (
        <>
          {data.alerts.length === 0 ? (
            <section className="content-card admin-card">
              <BellRing size={22} aria-hidden="true" />
              <p className="admin-empty">
                {filter === 'open'
                  ? 'No alerts need attention. Everything is running normally.'
                  : filter === 'resolved'
                    ? 'No alerts have been resolved yet.'
                    : 'No alerts have been raised yet.'}
              </p>
            </section>
          ) : (
            <div className="alert-list" aria-label="Alerts">
              {data.alerts.map((alert) => (
                <AlertCard
                  key={alert.id}
                  alert={alert}
                  canManage={canManage}
                  busy={action.isPending}
                  onAction={onAction}
                />
              ))}
            </div>
          )}

          <div className="admin-section-title">
            <span className="eyebrow">MONITORING</span>
            <h2>System health</h2>
          </div>
          <MonitoringPanels monitoring={data.monitoring} />
        </>
      )}
    </>
  );
}
