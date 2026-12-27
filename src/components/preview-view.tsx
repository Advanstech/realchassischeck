'use client';

import { useMutation } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  Route,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { AnansiCompanion } from '@/components/anansi-companion';
import { CheckoutPanel } from '@/components/checkout-panel';
import { CountryName } from '@/components/country-name';
import { createLead, friendlyError, type PreviewPayload, type PreviewStatus } from '@/lib/api';
import { formatMoney, formatPreviewExpiry } from '@/lib/lookup-utils';
import { describeVerificationRoute } from '@/lib/routing';

const statusCopy: Record<PreviewStatus, { title: string; body: string; chip: string }> = {
  records_found: {
    title: 'We found available vehicle records.',
    body: 'Review the decoded identity, source coverage and record counts below. Counts are not a substitute for reading the detailed records.',
    chip: 'Records available',
  },
  no_records: {
    title: 'No records were found in the checked sources.',
    body: 'This does not prove that the vehicle has a clean history. Review the free official tools and consider an independent inspection.',
    chip: 'No records found',
  },
  europe_referral: {
    title: 'This vehicle needs a European source.',
    body: 'The connected provider does not cover this source yet. Register your interest and we can follow up when coverage is available.',
    chip: 'European source required',
  },
  japan_not_covered: {
    title: 'Japanese history coverage is not connected yet.',
    body: 'We cannot provide a complete history for this source. Register your interest without paying for an unavailable report.',
    chip: 'Source not covered',
  },
  provider_unavailable: {
    title: 'The vehicle data provider is temporarily unavailable.',
    body: 'No payment has been taken. Try a new check later or return when the provider is available.',
    chip: 'Provider unavailable',
  },
  provider_error: {
    title: 'The provider could not complete this check.',
    body: 'No payment has been taken. You can return to the VIN check and try again.',
    chip: 'Check incomplete',
  },
};

const recordLabels = [
  ['accidents', 'Accident & damage'],
  ['theft', 'Theft records'],
  ['title_brands', 'Title brands'],
  ['sales', 'Sales listings'],
  ['recalls', 'Recalls'],
  ['service', 'Service records'],
] as const;

function LeadForm({ sourceWanted, vin }: { readonly sourceWanted: string; readonly vin: string }) {
  const [contact, setContact] = useState('');
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const lead = useMutation({
    mutationFn: () => createLead({ contact, sourceWanted, vin }, idempotencyKey),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    lead.mutate();
  }

  if (lead.isSuccess) {
    return (
      <div className="success-message" role="status">
        <strong>Thanks — your interest is registered.</strong>
        <p>We’ll use your contact only to follow up on this source.</p>
      </div>
    );
  }

  return (
    <form className="stack-form" onSubmit={submit}>
      <label htmlFor={`lead-${sourceWanted}`}>Email address or phone number</label>
      <input
        id={`lead-${sourceWanted}`}
        className="field-input"
        value={contact}
        onChange={(event) => setContact(event.target.value)}
        minLength={5}
        maxLength={160}
        required
        disabled={lead.isPending}
        autoComplete="off"
      />
      {lead.error ? (
        <p role="alert" className="form-error">
          {friendlyError(
            lead.error,
            'We could not save your request. Check your connection and try again.',
          )}
        </p>
      ) : null}
      <button type="submit" className="button navy" disabled={lead.isPending}>
        {lead.isPending ? 'Registering…' : 'Notify me about this source'}
      </button>
    </form>
  );
}

export function PreviewView({ preview }: { readonly preview: PreviewPayload }) {
  const copy = statusCopy[preview.status];
  const recordsFound = preview.status === 'records_found';
  // ORG-03, D-52: build country → region → verification system → source that answered.
  const verificationRoute = describeVerificationRoute(preview);
  const showLead = preview.status === 'europe_referral' || preview.status === 'japan_not_covered';
  const sourceWanted = preview.status === 'europe_referral' ? 'europe' : 'japan';
  const StatusIcon =
    preview.status === 'provider_error' ? AlertTriangle : recordsFound ? CheckCircle2 : FileSearch;
  const anansiNote = preview.decode
    ? `${preview.decode.year} ${preview.decode.make} ${preview.decode.model}. Build country: ${preview.decode.buildCountry}. ${
        recordsFound
          ? `${preview.totalRecords} ${preview.totalRecords === 1 ? 'record' : 'records'} returned by the checked sources.`
          : `${copy.chip}.`
      }`
    : `${copy.chip}. Review the source coverage below.`;

  return (
    <main className="inner-page" id="main">
      <section className="page-hero">
        <div className="container">
          <Link href="/vin-check" className="back-link">
            <ArrowLeft size={16} /> Start another check
          </Link>
          <div className="page-hero-grid">
            <div>
              <div className="eyebrow inverse">LIVE FREE VEHICLE PREVIEW</div>
              <h1>{copy.title}</h1>
              <p>{copy.body}</p>
              <span className={`status-chip status-${preview.status}`}>
                <StatusIcon size={15} />
                {copy.chip}
              </span>
            </div>
            <div className="checked-vehicle">
              <span>YOU CHECKED</span>
              <strong className="vin-value">{preview.displayIdentifier.replace(/\s+/g, '')}</strong>
              {preview.decode ? (
                <h2>
                  {preview.decode.year} {preview.decode.make} {preview.decode.model}
                </h2>
              ) : null}
              {preview.decode ? (
                <p>
                  <CountryName country={preview.decode.buildCountry} />
                  {preview.decode.body ? ` · ${preview.decode.body}` : ''}
                </p>
              ) : null}
            </div>
          </div>
          <AnansiCompanion note={anansiNote} />
        </div>
      </section>

      <div
        className={recordsFound ? 'container preview-layout' : 'container preview-layout single'}
      >
        <div className="preview-main">
          {preview.hint ? (
            <div className="warning-message">
              <AlertTriangle size={20} />
              <div>
                <strong>Check the VIN</strong>
                <p>{preview.hint}</p>
              </div>
            </div>
          ) : null}

          {preview.decode || preview.origin ? (
            <section className="content-card" aria-labelledby="vehicle-details">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">VEHICLE IDENTITY</span>
                  <h2 id="vehicle-details">Free vehicle details</h2>
                </div>
                <ShieldCheck size={25} />
              </div>
              <dl className="details-grid">
                {preview.decode ? (
                  <>
                    <div>
                      <dt>Make</dt>
                      <dd>{preview.decode.make}</dd>
                    </div>
                    <div>
                      <dt>Model</dt>
                      <dd>{preview.decode.model}</dd>
                    </div>
                    <div>
                      <dt>Model year</dt>
                      <dd>{preview.decode.year}</dd>
                    </div>
                    <div>
                      <dt>Build country</dt>
                      <dd>
                        <CountryName country={preview.decode.buildCountry} />
                      </dd>
                    </div>
                  </>
                ) : null}
                {preview.decode?.trim ? (
                  <div>
                    <dt>Trim</dt>
                    <dd>{preview.decode.trim}</dd>
                  </div>
                ) : null}
                {preview.decode?.body ? (
                  <div>
                    <dt>Body</dt>
                    <dd>{preview.decode.body}</dd>
                  </div>
                ) : null}
                {preview.decode?.engine ? (
                  <div>
                    <dt>Engine</dt>
                    <dd>{preview.decode.engine}</dd>
                  </div>
                ) : null}
                {preview.origin ? (
                  <div>
                    <dt>Manufacturer</dt>
                    <dd>{preview.origin.manufacturer}</dd>
                  </div>
                ) : null}
              </dl>
              {preview.originOverridden ? (
                <p className="card-note">
                  The origin was resolved using the shipping information you supplied.
                </p>
              ) : null}
            </section>
          ) : null}

          {verificationRoute ? (
            <section className="content-card route-card" aria-labelledby="verification-route">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">REGIONAL ROUTING</span>
                  <h2 id="verification-route">Verification route</h2>
                </div>
                <Route size={25} aria-hidden="true" />
              </div>
              <ol className="route-steps">
                <li>
                  <span>Build country</span>
                  <strong>
                    <CountryName country={verificationRoute.country} />
                  </strong>
                </li>
                <li>
                  <span>Region</span>
                  <strong>{verificationRoute.regionLabel}</strong>
                </li>
                <li>
                  <span>Verification system</span>
                  <strong>{verificationRoute.systemLabel}</strong>
                </li>
                <li>
                  <span>Checked by</span>
                  <strong>{verificationRoute.checkedLabel}</strong>
                </li>
              </ol>
              <p className="route-note">
                <span className={`route-chip ${verificationRoute.status}`}>
                  {verificationRoute.statusLabel}
                </span>
                {verificationRoute.note}
              </p>
            </section>
          ) : null}

          {recordsFound ? (
            <section className="content-card" aria-labelledby="record-summary">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">AVAILABLE RECORDS</span>
                  <h2 id="record-summary">
                    {preview.totalRecords} records across the checked sources
                  </h2>
                </div>
              </div>
              <div className="record-grid">
                {recordLabels.map(([key, label]) => (
                  <div key={key}>
                    <strong>{preview.counts[key] ?? 0}</strong>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {preview.status === 'no_records' && preview.freeTools.length > 0 ? (
            <section className="content-card" aria-labelledby="free-tools">
              <span className="eyebrow">KEEP INVESTIGATING</span>
              <h2 id="free-tools">Free official tools</h2>
              <ul className="tools-list">
                {preview.freeTools.map((tool) => (
                  <li key={tool.url}>
                    <a href={tool.url} target="_blank" rel="noopener noreferrer">
                      {tool.name}
                      <ExternalLink size={15} />
                    </a>
                    <p>{tool.note}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {showLead ? (
            <section className="content-card" aria-labelledby="source-interest">
              <span className="eyebrow">HELP US CLOSE THE GAP</span>
              <h2 id="source-interest">Register interest in this source</h2>
              <p className="section-copy">
                No payment is required. We’ll only follow up about this coverage request.
              </p>
              <LeadForm sourceWanted={sourceWanted} vin={preview.identifier} />
            </section>
          ) : null}

          <section className="content-card" aria-labelledby="coverage-title">
            <span className="eyebrow">SOURCE COVERAGE</span>
            <h2 id="coverage-title">What we checked</h2>
            <div className="coverage-list">
              {preview.coverage.map((source) => (
                <div key={`${source.name}-${source.country}`}>
                  <span>
                    <strong>{source.name}</strong>
                    <small>
                      <CountryName country={source.country} />
                    </small>
                  </span>
                  <span className={`coverage-status ${source.status}`}>
                    {source.status.replaceAll('_', ' ')}
                    {source.records !== undefined ? ` · ${source.records}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {preview.gsaNotice ? (
            <div className="warning-message">
              <AlertTriangle size={20} />
              <div>
                <strong>Import information</strong>
                <p>{preview.gsaNotice}</p>
              </div>
            </div>
          ) : null}
          <p className="expiry-note">
            <ShieldCheck size={15} /> This preview link expires{' '}
            {formatPreviewExpiry(preview.expiresAt)}.
          </p>
        </div>

        {recordsFound ? (
          <aside className="price-card">
            <span className="eyebrow">DETAILED VEHICLE REPORT</span>
            <strong className="price">
              {formatMoney(preview.price.amount, preview.price.currency)}
            </strong>
            <p>See the records behind the summary before making your decision.</p>
            <ul>
              {preview.reportIncludes.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={16} />
                  {item}
                </li>
              ))}
            </ul>
            <CheckoutPanel
              lookupPublicId={preview.publicId}
              priceLabel={formatMoney(preview.price.amount, preview.price.currency)}
            />
          </aside>
        ) : (
          <Link href="/vin-check" className="button navy preview-retry">
            Try another VIN <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </main>
  );
}
