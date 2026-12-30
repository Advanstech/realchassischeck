'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, UserMinus, X } from 'lucide-react';
import { useState } from 'react';
import { useAdminStaff } from '@/components/admin/admin-shell';
import { AdminError, AdminLoading, AdminPageHead, NoAccess } from '@/components/admin/states';
import { friendlyError } from '@/lib/api';
import {
  ADMIN_QUERY_KEYS,
  KYC_STATUSES,
  KYC_STATUS_LABELS,
  kycStatusTone,
  listKycApplicants,
  removeBuyerAccount,
  reviewKycApplicant,
  type AdminKycApplicant,
  type BuyerRemovalInput,
  type KycReviewInput,
  type KycStatus,
} from '@/lib/admin';
import { formatDateTime } from '@/lib/format';
import {
  ACCOUNT_TYPE_LABELS,
  CATEGORY_DEFINITIONS,
  DOCUMENT_TYPE_LABELS,
  INTENT_LABELS,
  REGION_LABELS,
  categoryLabel,
} from '@/lib/onboarding';
import { staffCan } from '@/lib/staff';

type ReviewLevel = 1 | 2 | 3;

function applicantName(applicant: AdminKycApplicant): string {
  if (applicant.name) return applicant.name;
  const full = [applicant.firstName, applicant.lastName].filter(Boolean).join(' ');
  return full || 'Unnamed applicant';
}

function regionLabel(region: string | null): string | null {
  if (!region) return null;
  return region in REGION_LABELS ? REGION_LABELS[region as keyof typeof REGION_LABELS] : region;
}

function KycApplicantCard({
  applicant,
  canReview,
  canRemove,
  onReviewed,
  onRemoved,
}: {
  readonly applicant: AdminKycApplicant;
  readonly canReview: boolean;
  readonly canRemove: boolean;
  readonly onReviewed: (applicant: AdminKycApplicant, review: KycReviewInput) => void;
  readonly onRemoved: (applicant: AdminKycApplicant) => void;
}) {
  const queryClient = useQueryClient();
  const [level, setLevel] = useState<ReviewLevel>(3);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeReason, setRemoveReason] = useState('');
  const [removeError, setRemoveError] = useState<string | null>(null);

  const review = useMutation({
    mutationFn: (input: KycReviewInput) => reviewKycApplicant(applicant.id, input),
    onSuccess: (_updated, input) => {
      onReviewed(applicant, input);
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.kyc() });
    },
  });

  const removal = useMutation({
    mutationFn: (input: BuyerRemovalInput) => removeBuyerAccount(applicant.id, input),
    onSuccess: () => {
      onRemoved(applicant);
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.kyc() });
    },
  });

  const pending = applicant.kycStatus === 'PENDING_REVIEW';

  function approve() {
    setNoteError(null);
    review.mutate({ decision: 'APPROVE', level, note: note.trim() || undefined });
  }

  function reject() {
    const reason = note.trim();
    if (!reason) {
      setNoteError('Add a reason before rejecting this application.');
      return;
    }
    setNoteError(null);
    review.mutate({ decision: 'REJECT', note: reason });
  }

  function confirmRemove() {
    const reason = removeReason.trim();
    if (reason.length < 3) {
      setRemoveError('Add a short reason before removing this account.');
      return;
    }
    setRemoveError(null);
    removal.mutate({ reason });
  }

  return (
    <article className="content-card kyc-card">
      <div className="kyc-card-head">
        <div>
          <h3>{applicantName(applicant)}</h3>
          <p className="admin-cell-sub">
            {applicant.email ?? 'No email on file'} · {applicant.phone ?? 'No phone on file'}
          </p>
        </div>
        <div className="kyc-card-pills">
          <span className={`pill ${kycStatusTone(applicant.kycStatus)}`}>
            {KYC_STATUS_LABELS[applicant.kycStatus]}
          </span>
          <span className="pill neutral">
            {categoryLabel(applicant.category) ?? ACCOUNT_TYPE_LABELS[applicant.accountType].label}
          </span>
          {applicant.kycLevel > 0 ? (
            <span className="pill neutral">KYC level {applicant.kycLevel}</span>
          ) : null}
        </div>
      </div>

      <dl className="admin-facts">
        <div>
          <dt>Category</dt>
          <dd>{categoryLabel(applicant.category) ?? '—'}</dd>
        </div>
        <div>
          <dt>Intent</dt>
          <dd>{applicant.intent ? INTENT_LABELS[applicant.intent] : '—'}</dd>
        </div>
        <div>
          <dt>Account level</dt>
          <dd>{applicant.level}</dd>
        </div>
        <div>
          <dt>Document</dt>
          <dd>{applicant.documentType ? DOCUMENT_TYPE_LABELS[applicant.documentType] : '—'}</dd>
        </div>
        <div>
          <dt>City / region</dt>
          <dd>
            {[applicant.city, regionLabel(applicant.region)].filter(Boolean).join(', ') || '—'}
          </dd>
        </div>
        {applicant.businessName ? (
          <div>
            <dt>Business name</dt>
            <dd>{applicant.businessName}</dd>
          </div>
        ) : null}
        {applicant.businessRegistrationNumber ? (
          <div>
            <dt>Registration no.</dt>
            <dd className="admin-mono">{applicant.businessRegistrationNumber}</dd>
          </div>
        ) : null}
        {applicant.tin ? (
          <div>
            <dt>TIN</dt>
            <dd className="admin-mono">{applicant.tin}</dd>
          </div>
        ) : null}
        <div>
          <dt>Submitted</dt>
          <dd>{formatDateTime(applicant.submittedAt)}</dd>
        </div>
        <div>
          <dt>Reviewed</dt>
          <dd>{formatDateTime(applicant.reviewedAt)}</dd>
        </div>
      </dl>

      {applicant.kycNote ? <p className="admin-callout">Reviewer note: {applicant.kycNote}</p> : null}

      {applicant.category ? (
        <div className="documents-panel">
          <div className="documents-panel-head">
            <span>
              <strong>
                Documents expected for {CATEGORY_DEFINITIONS[applicant.category].label} applicants
              </strong>
              <span>Check the submitted details against this checklist before approving.</span>
            </span>
          </div>
          <ul className="document-list">
            {CATEGORY_DEFINITIONS[applicant.category].documents.map((document) => (
              <li key={document}>{document}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {pending && canReview ? (
        <div className="review-form">
          <div className="form-row">
            <div className="field-group">
              <label htmlFor={`kyc-level-${applicant.id}`}>Approve at level</label>
              <select
                id={`kyc-level-${applicant.id}`}
                className="field-input"
                value={level}
                onChange={(event) => setLevel(Number(event.target.value) as ReviewLevel)}
                disabled={review.isPending}
              >
                <option value={1}>Level 1 — basic</option>
                <option value={2}>Level 2 — standard</option>
                <option value={3}>Level 3 — full</option>
              </select>
            </div>
            <div className="field-group">
              <label htmlFor={`kyc-note-${applicant.id}`}>Review note</label>
              <textarea
                id={`kyc-note-${applicant.id}`}
                className="field-input"
                rows={2}
                maxLength={500}
                placeholder="Required to reject. The buyer sees this note if rejected."
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteError(null);
                  review.reset();
                }}
                disabled={review.isPending}
              />
            </div>
          </div>
          {noteError ? (
            <p role="alert" className="form-error">
              {noteError}
            </p>
          ) : null}
          {review.error ? (
            <p role="alert" className="form-error">
              {friendlyError(review.error, 'We couldn’t save that decision.')}
            </p>
          ) : null}
          <div className="review-actions">
            <button
              type="button"
              className="button small red"
              onClick={approve}
              disabled={review.isPending}
            >
              <Check size={14} /> {review.isPending ? 'Saving…' : 'Approve'}
            </button>
            <button
              type="button"
              className="button small secondary-button"
              onClick={reject}
              disabled={review.isPending}
            >
              <X size={14} /> Reject
            </button>
          </div>
        </div>
      ) : pending && !canReview ? (
        <p className="admin-cell-sub">Your role can read KYC applications but not review them.</p>
      ) : null}

      {canRemove ? (
        <div className="review-form">
          {removeOpen ? (
            <>
              <div className="field-group">
                <label htmlFor={`kyc-remove-${applicant.id}`}>Reason for removal</label>
                <textarea
                  id={`kyc-remove-${applicant.id}`}
                  className="field-input"
                  rows={2}
                  maxLength={300}
                  placeholder="Kept in the audit trail. Removing the account signs the buyer out and frees their phone and email; orders stay intact."
                  value={removeReason}
                  onChange={(event) => {
                    setRemoveReason(event.target.value);
                    setRemoveError(null);
                    removal.reset();
                  }}
                  disabled={removal.isPending}
                />
              </div>
              {removeError ? (
                <p role="alert" className="form-error">
                  {removeError}
                </p>
              ) : null}
              {removal.error ? (
                <p role="alert" className="form-error">
                  {friendlyError(removal.error, 'We couldn’t remove that account.')}
                </p>
              ) : null}
              <div className="review-actions">
                <button
                  type="button"
                  className="button small red"
                  onClick={confirmRemove}
                  disabled={removal.isPending}
                >
                  <UserMinus size={14} /> {removal.isPending ? 'Removing…' : 'Remove account'}
                </button>
                <button
                  type="button"
                  className="button small secondary-button"
                  onClick={() => {
                    setRemoveOpen(false);
                    setRemoveReason('');
                    setRemoveError(null);
                    removal.reset();
                  }}
                  disabled={removal.isPending}
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <div className="review-actions">
              <button
                type="button"
                className="button small secondary-button"
                onClick={() => setRemoveOpen(true)}
              >
                <UserMinus size={14} /> Remove buyer account
              </button>
            </div>
          )}
        </div>
      ) : null}
    </article>
  );
}

/**
 * KYC review (ACC-07): applicants waiting on a decision, oldest first as the
 * API returns them. Applications are fetched once and filtered locally so the
 * status counts always describe every applicant, not just the current filter.
 */
export function AdminKycView() {
  const staff = useAdminStaff();
  const [filter, setFilter] = useState<KycStatus | 'ALL'>('PENDING_REVIEW');
  const [feedback, setFeedback] = useState<string | null>(null);

  const canRead = staffCan(staff, 'kyc.read');
  const canReview = staffCan(staff, 'kyc.review');
  const canRemove = staffCan(staff, 'accounts.remove');

  const kyc = useQuery({
    queryKey: ADMIN_QUERY_KEYS.kyc(),
    queryFn: ({ signal }) => listKycApplicants(undefined, signal),
    enabled: canRead,
  });

  if (!canRead) return <NoAccess permission="kyc.read" />;

  const counts = kyc.data?.counts ?? {};
  const total = kyc.data?.total ?? 0;
  const applicants = (kyc.data?.applicants ?? []).filter(
    (applicant) => filter === 'ALL' || applicant.kycStatus === filter,
  );

  function onReviewed(applicant: AdminKycApplicant, review: KycReviewInput) {
    const name = applicantName(applicant);
    setFeedback(
      review.decision === 'APPROVE'
        ? `${name} was approved at KYC level ${review.level ?? 3}.`
        : `${name} was rejected and can resubmit with the note shown.`,
    );
  }

  function onRemoved(applicant: AdminKycApplicant) {
    setFeedback(
      `${applicantName(applicant)} was removed. Their phone and email are free to use on another account.`,
    );
  }

  return (
    <>
      <AdminPageHead
        eyebrow="IDENTITY"
        title="KYC review"
        description="Review identity submissions and decide the KYC level. Rejections need a reason the buyer will see."
      />

      <section className="content-card admin-card" aria-label="KYC filters">
        <div className="filter-chips" role="group" aria-label="Filter by KYC status">
          <button
            type="button"
            className="filter-chip"
            aria-pressed={filter === 'ALL'}
            onClick={() => setFilter('ALL')}
          >
            All <span>{total}</span>
          </button>
          {KYC_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              className="filter-chip"
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
            >
              {KYC_STATUS_LABELS[status]} <span>{counts[status] ?? 0}</span>
            </button>
          ))}
        </div>
      </section>

      {feedback ? (
        <p role="status" className="inline-success">
          {feedback}
        </p>
      ) : null}

      {kyc.isError ? (
        <AdminError
          error={kyc.error}
          fallback="We couldn’t load KYC applications."
          onRetry={() => void kyc.refetch()}
        />
      ) : kyc.isPending ? (
        <AdminLoading label="Loading KYC applications…" />
      ) : applicants.length === 0 ? (
        <section className="content-card admin-card">
          <p className="admin-empty">
            {filter === 'PENDING_REVIEW'
              ? 'No applications are waiting on review.'
              : filter === 'ALL'
                ? 'No KYC applications have been submitted yet.'
                : `No applicants with status “${KYC_STATUS_LABELS[filter]}”.`}
          </p>
        </section>
      ) : (
        <div className="kyc-list">
          {applicants.map((applicant) => (
            <KycApplicantCard
              key={applicant.id}
              applicant={applicant}
              canReview={canReview}
              canRemove={canRemove}
              onReviewed={onReviewed}
              onRemoved={onRemoved}
            />
          ))}
        </div>
      )}
    </>
  );
}
