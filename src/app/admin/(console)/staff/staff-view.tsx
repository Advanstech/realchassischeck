'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import { friendlyError } from '@/lib/api';
import {
  ADMIN_QUERY_KEYS,
  createStaffUser,
  listStaffUsers,
  updateStaffUser,
  type UpdateStaffInput,
} from '@/lib/admin';
import {
  STAFF_ROLES,
  STAFF_ROLE_LABELS,
  staffCan,
  type StaffRole,
  type StaffUser,
} from '@/lib/staff';

type StaffStatus = StaffUser['status'];

const STAFF_STATUSES: readonly StaffStatus[] = ['ACTIVE', 'SUSPENDED'];

const STAFF_STATUS_LABELS: Readonly<Record<StaffStatus, string>> = {
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
};

function StaffRow({
  user,
  isSelf,
  onNotice,
}: {
  readonly user: StaffUser;
  readonly isSelf: boolean;
  readonly onNotice: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<StaffRole>(user.role);
  const [status, setStatus] = useState<StaffStatus>(user.status);
  const [feedback, setFeedback] = useState<string | null>(null);

  const update = useMutation({
    mutationFn: (input: UpdateStaffInput) => updateStaffUser(user.id, input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.staff() });
      setFeedback(`Saved ${updated.email}.`);
      onNotice(`${updated.name ?? updated.email} is now ${STAFF_ROLE_LABELS[updated.role]}.`);
    },
  });

  const dirty = role !== user.role || status !== user.status;

  function save() {
    if (!dirty) return;
    setFeedback(null);
    const input: UpdateStaffInput = {};
    if (role !== user.role) input.role = role;
    if (status !== user.status) input.status = status;
    update.mutate(input);
  }

  return (
    <tr>
      <td>
        <strong>{user.name ?? '—'}</strong>
        <span className="admin-cell-sub">{user.email}</span>
      </td>
      <td>
        <label htmlFor={`staff-role-${user.id}`} className="sr-only">
          Role for {user.email}
        </label>
        <select
          id={`staff-role-${user.id}`}
          className="field-input field-input-compact"
          value={role}
          onChange={(event) => {
            setRole(event.target.value as StaffRole);
            setFeedback(null);
            update.reset();
          }}
          disabled={update.isPending}
        >
          {STAFF_ROLES.map((item) => (
            <option key={item} value={item}>
              {STAFF_ROLE_LABELS[item]}
            </option>
          ))}
        </select>
      </td>
      <td>
        <label htmlFor={`staff-status-${user.id}`} className="sr-only">
          Status for {user.email}
        </label>
        <select
          id={`staff-status-${user.id}`}
          className="field-input field-input-compact"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as StaffStatus);
            setFeedback(null);
            update.reset();
          }}
          disabled={update.isPending || isSelf}
        >
          {STAFF_STATUSES.map((item) => (
            <option key={item} value={item}>
              {STAFF_STATUS_LABELS[item]}
            </option>
          ))}
        </select>
        {isSelf ? <span className="admin-cell-sub">You cannot suspend yourself.</span> : null}
      </td>
      <td>
        <span className="admin-cell-sub">{user.permissions.join(', ')}</span>
      </td>
      <td>
        <button
          type="button"
          className="button small navy"
          onClick={save}
          disabled={!dirty || update.isPending}
        >
          {update.isPending ? 'Saving…' : 'Save'}
        </button>
        {feedback ? (
          <span role="status" className="admin-cell-sub">
            {feedback}
          </span>
        ) : null}
        {update.error ? (
          <span role="alert" className="form-error">
            {friendlyError(update.error, 'We couldn’t update this account.')}
          </span>
        ) : null}
      </td>
    </tr>
  );
}

/**
 * Staff management (ACC-06). Only a super admin holds `staff.manage`; the API
 * enforces that on every route, so the console hides the screen for other roles.
 * New accounts start with a generated password chosen here (12 characters min).
 */
export function AdminStaffView() {
  const staff = useAdminStaff();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('SUPPORT');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const canManage = staffCan(staff, 'staff.manage');

  const directory = useQuery({
    queryKey: ADMIN_QUERY_KEYS.staff(),
    queryFn: ({ signal }) => listStaffUsers(signal),
    enabled: canManage,
  });

  const create = useMutation({
    mutationFn: () =>
      createStaffUser({ name: name.trim(), email: email.trim(), role, password }),
    onSuccess: (created) => {
      setNotice(`Staff account created for ${created.email} (${STAFF_ROLE_LABELS[created.role]}).`);
      setName('');
      setEmail('');
      setRole('SUPPORT');
      setPassword('');
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.staff() });
    },
  });

  if (!canManage) return <NoAccess permission="staff.manage" />;

  function submit(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    create.mutate();
  }

  return (
    <>
      <AdminPageHead
        eyebrow="TEAM"
        title="Staff accounts"
        description="Provision console accounts and adjust roles. Changes take effect on the next request because permissions are read from the account."
      />

      {notice ? (
        <p role="status" className="inline-success">
          {notice}
        </p>
      ) : null}

      <div className="admin-columns">
        <div className="admin-column-main">
          <section className="content-card admin-card" aria-labelledby="staff-directory-title">
            <div className="admin-card-head">
              <div>
                <h2 id="staff-directory-title">Staff directory</h2>
                <p>
                  {directory.data
                    ? `${directory.data.length} staff account${directory.data.length === 1 ? '' : 's'}.`
                    : 'Every account that can sign in to the console.'}
                </p>
              </div>
            </div>
            {directory.isError ? (
              <AdminError
                error={directory.error}
                fallback="We couldn’t load staff accounts."
                onRetry={() => void directory.refetch()}
              />
            ) : directory.isPending ? (
              <AdminLoading label="Loading staff accounts…" />
            ) : directory.data.length === 0 ? (
              <p className="admin-empty">No staff accounts yet.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Staff member</th>
                      <th scope="col">Role</th>
                      <th scope="col">Status</th>
                      <th scope="col">Permissions</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {directory.data.map((user) => (
                      <StaffRow
                        key={`${user.id}-${user.role}-${user.status}`}
                        user={user}
                        isSelf={user.id === staff.id}
                        onNotice={setNotice}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="admin-column-side">
          <section className="content-card admin-card" aria-labelledby="staff-create-title">
            <div className="admin-card-head">
              <div>
                <h2 id="staff-create-title">Add a staff account</h2>
                <p>Share the password over a secure channel; it is never shown again.</p>
              </div>
            </div>
            <form className="stack-form" onSubmit={submit}>
              <div className="field-group">
                <label htmlFor="staff-new-name">Full name</label>
                <input
                  id="staff-new-name"
                  className="field-input"
                  type="text"
                  autoComplete="off"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    create.reset();
                  }}
                  minLength={2}
                  maxLength={80}
                  required
                  disabled={create.isPending}
                />
              </div>
              <div className="field-group">
                <label htmlFor="staff-new-email">Work email</label>
                <input
                  id="staff-new-email"
                  className="field-input"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  placeholder="name@realchassischeck.com"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    create.reset();
                  }}
                  maxLength={254}
                  required
                  disabled={create.isPending}
                />
              </div>
              <div className="field-group">
                <label htmlFor="staff-new-role">Role</label>
                <select
                  id="staff-new-role"
                  className="field-input"
                  value={role}
                  onChange={(event) => {
                    setRole(event.target.value as StaffRole);
                    create.reset();
                  }}
                  disabled={create.isPending}
                >
                  {STAFF_ROLES.map((item) => (
                    <option key={item} value={item}>
                      {STAFF_ROLE_LABELS[item]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="staff-new-password">Initial password</label>
                <input
                  id="staff-new-password"
                  className="field-input"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    create.reset();
                  }}
                  minLength={12}
                  maxLength={256}
                  required
                  disabled={create.isPending}
                />
                <span className="field-hint">At least 12 characters.</span>
              </div>
              {create.error ? (
                <p role="alert" className="form-error">
                  {friendlyError(create.error, 'We couldn’t create that staff account.')}
                </p>
              ) : null}
              <button
                type="submit"
                className="button red auth-submit"
                disabled={create.isPending}
              >
                {create.isPending ? 'Creating…' : 'Create staff account'}{' '}
                {create.isPending ? null : <UserPlus size={16} />}
              </button>
              <p className="auth-terms">
                <ShieldCheck size={13} /> Roles grant fixed permissions; the API checks them on
                every request.
              </p>
            </form>
          </section>
        </aside>
      </div>
    </>
  );
}
