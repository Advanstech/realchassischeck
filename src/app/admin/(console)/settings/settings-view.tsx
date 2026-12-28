'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Save, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import { friendlyError } from '@/lib/api';
import {
  ADMIN_QUERY_KEYS,
  getAdminSettings,
  listAdminSwitches,
  updateAdminSettings,
  updateAdminSwitch,
  type AdminSwitch,
} from '@/lib/admin';
import { formatMoney } from '@/lib/format';
import { staffCan } from '@/lib/staff';

export function AdminSettingsView() {
  const staff = useAdminStaff();
  const queryClient = useQueryClient();
  const canRead = staffCan(staff, 'admin.read');
  const canWrite = staffCan(staff, 'settings.write');
  const [noticeLength, setNoticeLength] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [switchTarget, setSwitchTarget] = useState<AdminSwitch | null>(null);
  const [reason, setReason] = useState('');

  const settings = useQuery({
    queryKey: ADMIN_QUERY_KEYS.settings(),
    queryFn: ({ signal }) => getAdminSettings(signal),
    enabled: canRead,
  });
  const switches = useQuery({
    queryKey: ADMIN_QUERY_KEYS.switches(),
    queryFn: ({ signal }) => listAdminSwitches(signal),
    enabled: canRead,
  });

  const save = useMutation({
    mutationFn: updateAdminSettings,
    onSuccess: (data) => {
      queryClient.setQueryData(ADMIN_QUERY_KEYS.settings(), data);
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.activity() });
      setSaved(true);
    },
  });
  const changeSwitch = useMutation({
    mutationFn: ({ key, enabled, changeReason }: { key: string; enabled: boolean; changeReason: string }) =>
      updateAdminSwitch(key, { enabled, reason: changeReason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.switches() });
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.activity() });
      setSwitchTarget(null);
      setReason('');
    },
  });

  if (!canRead) return <NoAccess permission="admin.read" />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const form = new FormData(event.currentTarget);
    save.mutate({
      supportEmail: String(form.get('supportEmail') ?? '').trim(),
      gsaNotice: String(form.get('gsaNotice') ?? '').trim(),
    });
  }

  function submitSwitch(event: FormEvent) {
    event.preventDefault();
    if (!switchTarget || reason.trim().length < 3) return;
    changeSwitch.mutate({ key: switchTarget.key, enabled: !switchTarget.enabled, changeReason: reason.trim() });
  }

  return (
    <>
      <AdminPageHead
        eyebrow="CONFIGURATION"
        title="Settings and controls"
        description="Manage the buyer-facing details and provider availability your team relies on. Every change is attributed and written to the audit log."
      />
      {!canWrite ? <div className="admin-callout"><ShieldCheck size={18} /><p>You can review settings, but only a super admin with the settings permission can make changes.</p></div> : null}

      {settings.isError ? (
        <AdminError error={settings.error} fallback="We couldn’t load settings." onRetry={() => void settings.refetch()} />
      ) : settings.isPending || !settings.data ? (
        <AdminLoading label="Loading settings…" />
      ) : (
        <div className="settings-grid">
          <form className="content-card admin-card settings-form" onSubmit={submit}>
            <div className="admin-card-head"><div><h2>Buyer support</h2><p>Used on receipts, report emails and support touchpoints.</p></div></div>
            <label className="field-label" htmlFor="settings-support-email">Support email</label>
            <input id="settings-support-email" name="supportEmail" className="field-input" type="email" required maxLength={254} defaultValue={settings.data.supportEmail} onChange={() => setSaved(false)} disabled={!canWrite || save.isPending} />
            <p className="field-help">Use an inbox monitored by the operations team.</p>

            <label className="field-label" htmlFor="settings-gsa-notice">Ghana import and GSA notice</label>
            <textarea id="settings-gsa-notice" name="gsaNotice" className="field-input settings-textarea" required minLength={20} maxLength={800} rows={7} defaultValue={settings.data.gsaNotice} onChange={(event) => { setNoticeLength(event.target.value.length); setSaved(false); }} disabled={!canWrite || save.isPending} />
            <div className="settings-field-meta"><span>Shown before a buyer pays.</span><span>{noticeLength ?? settings.data.gsaNotice.length}/800</span></div>

            <div className="settings-price"><span>Current report price</span><strong>{formatMoney(settings.data.reportPrice.amountPesewas, settings.data.reportPrice.currency)}</strong><small>Price changes remain deployment-reviewed to protect live payments.</small></div>
            {save.isError ? <p className="form-error" role="alert">{friendlyError(save.error, 'Settings could not be saved. Try again.')}</p> : null}
            {saved ? <p className="inline-success" role="status"><Check size={15} /> Settings saved and added to the audit log.</p> : null}
            {canWrite ? <button type="submit" className="button red settings-save" disabled={save.isPending}><Save size={15} /> {save.isPending ? 'Saving…' : 'Save settings'}</button> : null}
          </form>

          <aside className="content-card admin-card settings-guidance">
            <span className="eyebrow">SAFE OPERATIONS</span>
            <h2>Small changes. Clear accountability.</h2>
            <p>Support and notice updates apply immediately. Provider switches require a reason and are recorded with the staff member, before and after state.</p>
            <ul className="settings-checklist"><li><Check size={15} /> Review buyer-facing wording before saving</li><li><Check size={15} /> Confirm provider incidents with the operations lead</li><li><Check size={15} /> Use Activity to verify the recorded change</li></ul>
          </aside>
        </div>
      )}

      <section className="content-card admin-card settings-switches" aria-labelledby="settings-switches-title">
        <div className="admin-card-head"><div><h2 id="settings-switches-title">Operational switches</h2><p>Provider switches control availability. Other rollout flags remain read-only until their workflows are implemented.</p></div></div>
        {switches.isError ? <AdminError error={switches.error} fallback="We couldn’t load operational switches." onRetry={() => void switches.refetch()} /> : switches.isPending ? <AdminLoading label="Loading switches…" /> : switches.data.switches.length === 0 ? <p className="admin-empty">No switches are configured.</p> : (
          <ul className="settings-switch-list">
            {switches.data.switches.map((item) => {
              const editable = canWrite && item.key.startsWith('provider.');
              return <li key={item.key}><div><strong className="admin-mono">{item.key}</strong><p>{item.description || 'No description provided.'}</p></div><div className="settings-switch-action"><span className={`pill ${item.enabled ? 'ok' : 'neutral'}`}>{item.enabled ? 'Enabled' : 'Disabled'}</span>{editable ? <button type="button" className="button small secondary-button" onClick={() => { setSwitchTarget(item); setReason(''); changeSwitch.reset(); }}>{item.enabled ? 'Turn off' : 'Turn on'}</button> : <span className="admin-cell-sub">Read-only</span>}</div></li>;
            })}
          </ul>
        )}
        {switchTarget ? (
          <form className="switch-confirmation" onSubmit={submitSwitch}>
            <div><strong>{switchTarget.enabled ? 'Disable' : 'Enable'} {switchTarget.key}?</strong><p>Give the next operator enough context to understand this decision.</p></div>
            <label className="field-label" htmlFor="switch-reason">Reason for change</label>
            <input id="switch-reason" className="field-input" required minLength={3} maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="For example: provider incident confirmed" autoFocus />
            {changeSwitch.isError ? <p className="form-error" role="alert">{friendlyError(changeSwitch.error, 'The switch could not be changed.')}</p> : null}
            <div className="state-actions"><button type="submit" className={`button small ${switchTarget.enabled ? 'danger-button' : 'navy'}`} disabled={changeSwitch.isPending || reason.trim().length < 3}>{changeSwitch.isPending ? 'Applying…' : 'Confirm change'}</button><button type="button" className="button small secondary-button" onClick={() => setSwitchTarget(null)}>Cancel</button></div>
          </form>
        ) : null}
      </section>
    </>
  );
}
