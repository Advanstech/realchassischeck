'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleHelp,
  Clock3,
  ExternalLink,
  FileSearch,
  Printer,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { CountryName } from '@/components/country-name';
import { BrandLogo, SiteShell } from '@/components/site-shell';
import { ApiRequestError, friendlyError } from '@/lib/api';
import { formatDateTime, formatMoney, formatUsd, humanizeToken } from '@/lib/format';
import {
  GHANA_STATUS_LABELS,
  REPORT_POLL_INTERVAL_MS,
  REPORT_SECTIONS,
  VERDICT_LABELS,
  formatDistance,
  formatReportDate,
  ghanaStatusTone,
  loadReportForRoute,
  receiptMethodLabel,
  reportQueryKey,
  reportTitle,
  resolveReportRoute,
  sectionEmptyMessage,
  verdictTone,
  type LoadedReport,
  type ReportReceipt,
  type StandardReport,
  type Tone,
  type VerdictLevel,
} from '@/lib/report';
import { loginHref } from '@/lib/use-auth';

type SectionMeta = (typeof REPORT_SECTIONS)[number];

function pillClass(tone: Tone): string {
  return tone === 'neutral' ? 'pill' : `pill ${tone}`;
}

const VERDICT_ICONS: Readonly<Record<VerdictLevel, LucideIcon>> = {
  clear: CheckCircle2,
  caution: TriangleAlert,
  high_risk: ShieldAlert,
  unknown: CircleHelp,
};

function StateMain({
  eyebrow,
  title,
  live = false,
  children,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly live?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <main className="container page-state" id="main" aria-live={live ? 'polite' : undefined}>
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {children}
    </main>
  );
}

function ReportSection({
  section,
  children,
}: {
  readonly section: SectionMeta;
  readonly children: ReactNode;
}) {
  const id = `section-${section.number}`;
  return (
    <section className="content-card report-section" id={id} aria-labelledby={`${id}-title`}>
      <header className="report-section-head">
        <span className="report-section-number" aria-hidden="true">
          {String(section.number).padStart(2, '0')}
        </span>
        <h2 id={`${id}-title`}>{section.title}</h2>
      </header>
      {children}
    </section>
  );
}

function EmptyNote({ message }: { readonly message: string }) {
  return (
    <p className="report-empty">
      <FileSearch size={16} aria-hidden="true" /> {message}
    </p>
  );
}

interface TableColumn {
  readonly label: string;
  readonly numeric?: boolean;
}

function RecordTable({
  caption,
  columns,
  rows,
}: {
  readonly caption: string;
  readonly columns: ReadonlyArray<TableColumn>;
  readonly rows: ReadonlyArray<ReadonlyArray<ReactNode>>;
}) {
  return (
    <div className="report-table-wrap">
      <table className="report-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.label} scope="col" className={column.numeric ? 'numeric' : undefined}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, rowIndex) => (
            <tr key={rowIndex}>
              {cells.map((cell, cellIndex) => {
                const column = columns[cellIndex];
                return (
                  <td
                    key={column?.label ?? cellIndex}
                    data-label={column?.label}
                    className={column?.numeric ? 'numeric' : undefined}
                  >
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VerdictContent({ report }: { readonly report: StandardReport }) {
  const { verdict } = report;
  const tone = verdictTone(verdict.level);
  const Icon = VERDICT_ICONS[verdict.level];
  return (
    <>
      <div className={`report-verdict tone-${tone}`}>
        <Icon size={28} aria-hidden="true" />
        <div>
          <strong>{VERDICT_LABELS[verdict.level]}</strong>
          <p>{verdict.summary}</p>
        </div>
      </div>
      {verdict.reasons.length > 0 ? (
        <ul className="report-reasons">
          {verdict.reasons.map((reason) => (
            <li key={reason.code}>{reason.text}</li>
          ))}
        </ul>
      ) : null}
      <p className="report-rule-note">
        Verdict rules <span>{verdict.rulesVersion}</span>
      </p>
    </>
  );
}

function GhanaCheckContent({ report }: { readonly report: StandardReport }) {
  const { ghanaCheck } = report;
  return (
    <>
      <p className="section-copy report-rule-line">
        Advisory check against Ghana import guidance · rule set{' '}
        <strong>{ghanaCheck.ruleVersion}</strong> · effective{' '}
        {formatReportDate(ghanaCheck.effectiveDate)}
      </p>
      <ul className="ghana-items">
        {ghanaCheck.items.map((item) => (
          <li key={item.key}>
            <div className="ghana-item-head">
              <strong>{item.label}</strong>
              <span className={pillClass(ghanaStatusTone(item.status))}>
                {GHANA_STATUS_LABELS[item.status]}
              </span>
            </div>
            <p>{item.explanation}</p>
          </li>
        ))}
      </ul>
      {ghanaCheck.gsaNotice ? (
        <div className="warning-message report-notice">
          <TriangleAlert size={20} aria-hidden="true" />
          <div>
            <strong>GSA notice</strong>
            <p>{ghanaCheck.gsaNotice}</p>
          </div>
        </div>
      ) : null}
      {ghanaCheck.links.length > 0 ? (
        <>
          <h3 className="report-subhead">Official checks</h3>
          <ul className="tools-list">
            {ghanaCheck.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.name}
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="report-advisory">{ghanaCheck.advisory}</p>
    </>
  );
}

function SpecificationContent({ report }: { readonly report: StandardReport }) {
  const { vehicle } = report;
  const optional = [
    { label: 'Trim', value: vehicle.trim },
    { label: 'Engine', value: vehicle.engine },
    { label: 'Transmission', value: vehicle.transmission },
    { label: 'Body', value: vehicle.body },
    { label: 'Drive', value: vehicle.drive },
    { label: 'Fuel', value: vehicle.fuel },
    { label: 'Plant', value: vehicle.plant },
  ].filter((entry): entry is { label: string; value: string } => Boolean(entry.value));
  return (
    <dl className="details-grid report-details">
      <div>
        <dt>Make</dt>
        <dd>{vehicle.make}</dd>
      </div>
      <div>
        <dt>Model</dt>
        <dd>{vehicle.model}</dd>
      </div>
      <div>
        <dt>Model year</dt>
        <dd>{vehicle.year > 0 ? vehicle.year : 'Unknown'}</dd>
      </div>
      {optional.map((entry) => (
        <div key={entry.label}>
          <dt>{entry.label}</dt>
          <dd>{entry.value}</dd>
        </div>
      ))}
      <div>
        <dt>Build country</dt>
        <dd>
          <CountryName country={vehicle.buildCountry} />
        </dd>
      </div>
      <div>
        <dt>Decode confidence</dt>
        <dd>{humanizeToken(vehicle.decodeConfidence)}</dd>
      </div>
    </dl>
  );
}

function TitleBrandContent({ report }: { readonly report: StandardReport }) {
  const message = sectionEmptyMessage(report, 'titleBrand');
  if (message) return <EmptyNote message={message} />;
  return (
    <RecordTable
      caption="Title and brand records"
      columns={[{ label: 'Date' }, { label: 'State' }, { label: 'Brand' }, { label: 'Source' }]}
      rows={report.titleBrand.map((record) => [
        formatReportDate(record.date),
        record.state,
        humanizeToken(record.brand),
        record.source,
      ])}
    />
  );
}

function AccidentDamageContent({ report }: { readonly report: StandardReport }) {
  const message = sectionEmptyMessage(report, 'accidentDamage');
  if (message) return <EmptyNote message={message} />;
  return (
    <RecordTable
      caption="Accident and damage records"
      columns={[
        { label: 'Date' },
        { label: 'Type' },
        { label: 'Severity' },
        { label: 'Area' },
        { label: 'Source' },
      ]}
      rows={report.accidentDamage.map((record) => [
        formatReportDate(record.date),
        humanizeToken(record.type),
        humanizeToken(record.severity),
        record.area,
        record.source,
      ])}
    />
  );
}

function OdometerContent({ report }: { readonly report: StandardReport }) {
  const message = sectionEmptyMessage(report, 'odometer');
  if (message) return <EmptyNote message={message} />;
  const { readings, summary } = report.odometer;
  const maxKm = Math.max(...readings.map((reading) => reading.valueKm), 1);
  return (
    <>
      <dl className="details-grid report-details">
        <div>
          <dt>Latest reading</dt>
          <dd>{summary.latestValueKm !== null ? formatDistance(summary.latestValueKm) : '—'}</dd>
        </div>
        <div>
          <dt>Readings</dt>
          <dd>{readings.length}</dd>
        </div>
        {summary.mileageGapYears !== undefined ? (
          <div>
            <dt>Longest gap</dt>
            <dd>{summary.mileageGapYears} years</dd>
          </div>
        ) : null}
      </dl>
      {summary.rollbackFlag ? (
        <div className="warning-message report-notice">
          <TriangleAlert size={20} aria-hidden="true" />
          <div>
            <strong>Odometer rollback suspected</strong>
            <p>
              {summary.rollbackNote ??
                'A later reading is lower than an earlier reading by more than the allowed tolerance.'}
            </p>
          </div>
        </div>
      ) : null}
      {!summary.rollbackFlag && summary.mileageGapYears !== undefined ? (
        <p className="card-note">
          The longest gap between recorded readings is {summary.mileageGapYears} years. Ask for the
          service records that cover it.
        </p>
      ) : null}
      <h3 className="report-subhead">Readings by date</h3>
      <div className="odometer-chart" role="list" aria-label="Odometer readings by date">
        {readings.map((reading, index) => {
          const width = Math.max(3, Math.round((reading.valueKm / maxKm) * 100));
          return (
            <div className="odometer-row" role="listitem" key={`${reading.date}-${index}`}>
              <div className="odometer-row-head">
                <strong>{formatReportDate(reading.date)}</strong>
                <span>{formatDistance(reading.valueKm)}</span>
              </div>
              <div className="odometer-bar" aria-hidden="true">
                <span style={{ width: `${width}%` }} />
              </div>
              <small>{reading.source}</small>
            </div>
          );
        })}
      </div>
    </>
  );
}

function AuctionSalesContent({ report }: { readonly report: StandardReport }) {
  const message = sectionEmptyMessage(report, 'auctionSales');
  if (message) return <EmptyNote message={message} />;
  return (
    <RecordTable
      caption="Auction and sale records"
      columns={[
        { label: 'Date' },
        { label: 'Auction house' },
        { label: 'Location' },
        { label: 'Price', numeric: true },
        { label: 'Condition' },
        { label: 'Source' },
      ]}
      rows={report.auctionSales.map((record) => [
        formatReportDate(record.date),
        record.house,
        record.location,
        record.priceUsd !== null ? formatUsd(record.priceUsd) : '—',
        record.conditionNotes ?? '—',
        record.source,
      ])}
    />
  );
}

function TheftContent({ report }: { readonly report: StandardReport }) {
  const message = sectionEmptyMessage(report, 'theft');
  if (message) return <EmptyNote message={message} />;
  return (
    <RecordTable
      caption="Theft records"
      columns={[{ label: 'Date' }, { label: 'Status' }, { label: 'Source' }]}
      rows={report.theft.map((record) => [
        formatReportDate(record.date),
        humanizeToken(record.status),
        record.source,
      ])}
    />
  );
}

function RecallsContent({ report }: { readonly report: StandardReport }) {
  const message = sectionEmptyMessage(report, 'recalls');
  if (message) return <EmptyNote message={message} />;
  return (
    <RecordTable
      caption="Recall records"
      columns={[{ label: 'Campaign' }, { label: 'Date' }, { label: 'Remedy' }, { label: 'Source' }]}
      rows={report.recalls.map((record) => [
        record.campaign,
        formatReportDate(record.date),
        humanizeToken(record.remedyStatus),
        record.source,
      ])}
    />
  );
}

function OwnershipContent({ report }: { readonly report: StandardReport }) {
  const message = sectionEmptyMessage(report, 'ownership');
  if (message) return <EmptyNote message={message} />;
  return (
    <RecordTable
      caption="Ownership and registration records"
      columns={[{ label: 'From' }, { label: 'To' }, { label: 'Type' }, { label: 'Region' }]}
      rows={report.ownership.map((record) => [
        formatReportDate(record.from),
        record.to ? formatReportDate(record.to) : 'Present',
        humanizeToken(record.type),
        record.region,
      ])}
    />
  );
}

function CoverageContent({ report }: { readonly report: StandardReport }) {
  const { coverage } = report;
  const paragraphs = coverage.displayRules
    .split(/\n\s*\n/)
    .filter((paragraph) => paragraph.trim().length > 0);
  return (
    <>
      <h3 className="report-subhead">Sources checked</h3>
      {coverage.sourcesChecked.length > 0 ? (
        <ul className="report-bullets">
          {coverage.sourcesChecked.map((source) => (
            <li key={source}>{source}</li>
          ))}
        </ul>
      ) : (
        <p className="report-empty">No sources reported.</p>
      )}
      <h3 className="report-subhead">Countries covered</h3>
      {coverage.countriesCovered.length > 0 ? (
        <ul className="report-bullets">
          {coverage.countriesCovered.map((country) => (
            <li key={country}>
              <CountryName country={country} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="report-empty">No countries covered by this source.</p>
      )}
      <h3 className="report-subhead">Not covered by this source</h3>
      {coverage.notCovered.length > 0 ? (
        <ul className="report-bullets report-bullets-muted">
          {coverage.notCovered.map((area) => (
            <li key={area}>{area}</li>
          ))}
        </ul>
      ) : (
        <p className="report-empty">No coverage gaps reported.</p>
      )}
      <h3 className="report-subhead">Display rules</h3>
      <div className="report-verbatim">
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
    </>
  );
}

function DisclaimerContent({ report }: { readonly report: StandardReport }) {
  return (
    <>
      <p className="report-disclaimer">{report.coverage.disclaimer}</p>
      <p className="report-footnote">
        Snapshot generated {formatDateTime(report.meta.generatedAt)}. The report is not
        regenerated; records may change after the date shown.
      </p>
    </>
  );
}

function ReceiptCard({ receipt }: { readonly receipt: ReportReceipt }) {
  return (
    <section
      className="content-card report-section receipt-card"
      id="receipt"
      aria-labelledby="receipt-title"
    >
      <header className="report-section-head">
        <span className="report-section-number" aria-hidden="true">
          <ReceiptText size={18} />
        </span>
        <div>
          <span className="eyebrow">PAYMENT RECEIPT</span>
          <h2 id="receipt-title">Receipt {receipt.number}</h2>
        </div>
      </header>
      <dl className="details-grid report-details">
        <div>
          <dt>Order reference</dt>
          <dd>{receipt.orderRef}</dd>
        </div>
        <div>
          <dt>Issued</dt>
          <dd>{formatDateTime(receipt.issuedAt)}</dd>
        </div>
        <div>
          <dt>Paid</dt>
          <dd>{formatDateTime(receipt.paidAt)}</dd>
        </div>
        <div>
          <dt>Payment method</dt>
          <dd>{receiptMethodLabel(receipt.method)}</dd>
        </div>
      </dl>
      <RecordTable
        caption={`Receipt ${receipt.number} items`}
        columns={[{ label: 'Description' }, { label: 'Amount', numeric: true }]}
        rows={receipt.items.map((item) => [
          item.description,
          formatMoney(item.amountPesewas, receipt.currency),
        ])}
      />
      <p className="receipt-total">
        <span>Total paid</span>
        <strong>{formatMoney(receipt.totalPesewas, receipt.currency)}</strong>
      </p>
      <p className="receipt-company">
        Issued by <strong>{receipt.company.name}</strong> · {receipt.company.product} ·{' '}
        <a href={`mailto:${receipt.company.email}`}>{receipt.company.email}</a>
      </p>
    </section>
  );
}

function ReportDocument({ loaded }: { readonly loaded: LoadedReport }) {
  const { report, receipt } = loaded;
  return (
    <article
      className="report-document"
      aria-label={`Vehicle history report ${report.meta.reportId}`}
    >
      <ReportSection section={REPORT_SECTIONS[0]}>
        <VerdictContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[1]}>
        <GhanaCheckContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[2]}>
        <SpecificationContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[3]}>
        <TitleBrandContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[4]}>
        <AccidentDamageContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[5]}>
        <OdometerContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[6]}>
        <AuctionSalesContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[7]}>
        <TheftContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[8]}>
        <RecallsContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[9]}>
        <OwnershipContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[10]}>
        <CoverageContent report={report} />
      </ReportSection>
      <ReportSection section={REPORT_SECTIONS[11]}>
        <DisclaimerContent report={report} />
      </ReportSection>
      <ReceiptCard receipt={receipt} />
      <footer className="report-brand-block" aria-label="Report issuer">
        <span className="report-brand-plate">
          <BrandLogo className="brand-logo report-brand-logo" />
        </span>
        <div className="report-brand-details">
          <strong>Real Chassis Check</strong>
          <span>A service of Resbec Pro · Vehicle history. Across borders.</span>
          <span>
            {report.meta.reportId} · VIN {report.meta.vin} · generated{' '}
            {formatDateTime(report.meta.generatedAt)}
          </span>
          <span>
            Questions about this dossier?{' '}
            <a href={`mailto:${receipt.company.email}`}>{receipt.company.email}</a>
          </span>
        </div>
      </footer>
      <p className="report-footnote report-endnote">
        {report.meta.reportId} · generated {formatDateTime(report.meta.generatedAt)} · records may
        change after the date shown.
      </p>
    </article>
  );
}

/** Report screen (RPT-02, RPT-09, RPT-11, PAY-12): buyer session or signed link. */
export function ReportView({ reference }: { readonly reference: string }) {
  const searchParams = useSearchParams();
  const token = searchParams.get('t');
  const route = resolveReportRoute(reference, token);
  const router = useRouter();
  const orderId = route.kind === 'order' ? route.orderId : null;
  const incomplete = route.kind === 'invalid' || (route.kind === 'shared' && route.token === null);
  const query = useQuery({
    queryKey: reportQueryKey(route),
    queryFn: ({ signal }) => loadReportForRoute(route, signal),
    enabled: !incomplete,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // A paid report still being prepared is shown as waiting, not as an error.
    refetchInterval: (current) =>
      current.state.error instanceof ApiRequestError &&
      current.state.error.body.code === 'REPORT_NOT_READY'
        ? REPORT_POLL_INTERVAL_MS
        : false,
  });

  const signInRequired =
    route.kind === 'order' &&
    !query.isPending &&
    query.error instanceof ApiRequestError &&
    query.error.status === 401;
  const reportPath = `/report/${encodeURIComponent(reference)}${token ? `?t=${encodeURIComponent(token)}` : ''}`;

  // A buyer's order report needs a live session; send them to sign in and back here.
  useEffect(() => {
    if (signInRequired) router.replace(loginHref(reportPath));
  }, [signInRequired, reportPath, router]);

  if (route.kind === 'invalid') {
    return (
      <SiteShell>
        <StateMain eyebrow="REPORT LINK INCOMPLETE" title="This report link is incomplete.">
          <p>
            The link is missing a valid report reference. Open your account to see your reports, or
            start a new check.
          </p>
          <div className="state-actions">
            <Link href="/account" className="button red">
              Go to my account <ArrowRight size={16} />
            </Link>
            <Link href="/vin-check" className="button navy">
              Check a VIN
            </Link>
          </div>
        </StateMain>
      </SiteShell>
    );
  }

  if (route.kind === 'shared' && route.token === null) {
    return (
      <SiteShell>
        <StateMain eyebrow="REPORT LINK INCOMPLETE" title="This report link is incomplete.">
          <p>
            The link is missing the access token that opens this report. Open the complete link from
            your email or message, or sign in to your account.
          </p>
          <div className="state-actions">
            <Link href="/login" className="button red">
              Log in or create an account <ArrowRight size={16} />
            </Link>
            <Link href="/help" className="button navy">
              Get help
            </Link>
          </div>
        </StateMain>
      </SiteShell>
    );
  }

  if (query.isPending) {
    return (
      <SiteShell>
        <main className="container page-state" id="main" aria-live="polite">
          <div className="loading-mark" aria-hidden="true" />
          <h1>Opening your report…</h1>
          <p>Loading the vehicle history snapshot and receipt.</p>
        </main>
      </SiteShell>
    );
  }

  if (query.isError || !query.data) {
    const error = query.error;
    const status = error instanceof ApiRequestError ? error.status : 0;
    const code = error instanceof ApiRequestError ? error.body.code : '';

    if (status === 409 || code === 'REPORT_NOT_READY') {
      return (
        <SiteShell>
          <main className="container page-state" id="main" aria-live="polite">
            <Clock3 size={36} aria-hidden="true" />
            <span className="eyebrow">REPORT BEING PREPARED</span>
            <h1>Your report is being prepared.</h1>
            <p>
              The payment gateway confirmed your payment. We are pulling the vehicle history from
              our sources now — this page updates on its own the moment the report is ready.
            </p>
            <p className="report-poll-note">
              <RefreshCw size={13} aria-hidden="true" /> Checking again every{' '}
              {REPORT_POLL_INTERVAL_MS / 1000} seconds.
            </p>
            <div className="state-actions">
              <button type="button" className="button red" onClick={() => void query.refetch()}>
                <RefreshCw size={16} /> Check now
              </button>
              {orderId ? (
                <Link href={`/checkout/return?order=${orderId}`} className="button navy">
                  Payment status
                </Link>
              ) : null}
              <Link href="/help" className="button navy">
                Get help
              </Link>
            </div>
          </main>
        </SiteShell>
      );
    }

    if (status === 401) {
      if (route.kind === 'order') {
        return (
          <SiteShell>
            <main className="container page-state" id="main" aria-live="polite">
              <div className="loading-mark" aria-hidden="true" />
              <h1>Taking you to sign in…</h1>
              <p>
                Sign in to the buyer account that paid for this report, then we will bring you
                straight back here.
              </p>
            </main>
          </SiteShell>
        );
      }
      return (
        <SiteShell>
          <StateMain eyebrow="SIGN IN REQUIRED" title="Sign in to open this report.">
            <p>
              This report belongs to a buyer account. Sign in with the same phone or email you used
              to pay, or open the signed link we sent you.
            </p>
            <div className="state-actions">
              <Link href={loginHref(reportPath)} className="button red">
                Log in or create an account <ArrowRight size={16} />
              </Link>
              <Link href="/help" className="button navy">
                Get help
              </Link>
            </div>
          </StateMain>
        </SiteShell>
      );
    }

    if (status === 410 || code === 'SHARE_LINK_EXPIRED') {
      return (
        <SiteShell>
          <StateMain eyebrow="SHARE LINK EXPIRED" title="This report link has expired.">
            <p>
              Reports are kept for a limited period. Sign in to your account to open reports that are
              still available, or start a new check for this vehicle.
            </p>
            <div className="state-actions">
              <Link href="/login" className="button red">
                Log in or create an account <ArrowRight size={16} />
              </Link>
              <Link href="/vin-check" className="button navy">
                Check a VIN
              </Link>
            </div>
          </StateMain>
        </SiteShell>
      );
    }

    if (status === 404) {
      return (
        <SiteShell>
          <StateMain eyebrow="REPORT NOT FOUND" title="We couldn’t find this report.">
            <p>
              The link may be wrong, or the report belongs to another account. Open your account to
              see the reports you can access.
            </p>
            <div className="state-actions">
              <Link href="/account" className="button red">
                Go to my account <ArrowRight size={16} />
              </Link>
              <Link href="/help" className="button navy">
                Get help
              </Link>
            </div>
          </StateMain>
        </SiteShell>
      );
    }

    return (
      <SiteShell>
        <StateMain eyebrow="REPORT UNAVAILABLE" title="We couldn’t load this report.">
          <p role="alert">
            {friendlyError(
              error,
              'The report could not be loaded. Check your connection and try again — your report is safe.',
            )}
          </p>
          <div className="state-actions">
            <button type="button" className="button red" onClick={() => void query.refetch()}>
              <RefreshCw size={16} /> Try again
            </button>
            <Link href="/help" className="button navy">
              Get help
            </Link>
          </div>
        </StateMain>
      </SiteShell>
    );
  }

  const loaded = query.data;
  const { report } = loaded;
  const title = reportTitle(report);
  const VerdictIcon = VERDICT_ICONS[report.verdict.level];

  return (
    <SiteShell>
      <main className="inner-page report-page" id="main">
        <section className="page-hero report-hero">
          <div className="container">
            {orderId ? (
              <Link href="/account" className="back-link">
                <ArrowLeft size={16} /> Back to my account
              </Link>
            ) : (
              <Link href="/vin-check" className="back-link">
                <ArrowLeft size={16} /> Run your own check
              </Link>
            )}
            <div className="report-hero-grid">
              <div className="report-hero-main">
                <div className="report-brand-lockup">
                  <span className="report-brand-plate">
                    <BrandLogo className="brand-logo report-brand-logo" />
                  </span>
                  <span className="report-brand-copy">
                    <span className="eyebrow inverse">VEHICLE HISTORY DOSSIER</span>
                    <span className="report-brand-tagline">
                      Vehicle history. Across borders.
                    </span>
                  </span>
                </div>
                <h1>{title}</h1>
                <div className="report-hero-facts">
                  <span>
                    <small>VIN</small>
                    <strong>{report.meta.vin}</strong>
                  </span>
                  <span>
                    <small>Report ID</small>
                    <strong>{report.meta.reportId}</strong>
                  </span>
                  <span>
                    <small>Generated</small>
                    <strong>{formatDateTime(report.meta.generatedAt)}</strong>
                  </span>
                  {loaded.order ? (
                    <span>
                      <small>Order</small>
                      <strong>{loaded.order.publicRef}</strong>
                    </span>
                  ) : null}
                </div>
              </div>
              <aside className="report-cover-verdict" aria-label="Report verdict">
                <span className="report-cover-label">Verdict</span>
                <strong className={`report-verdict-badge tone-${verdictTone(report.verdict.level)}`}>
                  <VerdictIcon size={17} aria-hidden="true" />
                  {VERDICT_LABELS[report.verdict.level]}
                </strong>
                <p>{report.verdict.summary}</p>
                <span className="report-cover-meta">
                  {report.meta.reportId} · {formatReportDate(report.meta.generatedAt)}
                </span>
              </aside>
            </div>
            <div className="state-actions report-actions no-print">
              <button type="button" className="button red" onClick={() => window.print()}>
                <Printer size={16} /> Print / save as PDF
              </button>
              {loaded.order ? (
                <Link href="/account" className="button navy">
                  My account
                </Link>
              ) : (
                <Link href="/vin-check" className="button navy">
                  Check a VIN
                </Link>
              )}
            </div>
          </div>
        </section>
        <div className="container report-layout">
          <nav className="report-toc no-print" aria-label="Report sections">
            <strong>On this report</strong>
            <ol>
              {REPORT_SECTIONS.map((section) => (
                <li key={section.key}>
                  <a href={`#section-${section.number}`}>
                    {section.number}. {section.title}
                  </a>
                </li>
              ))}
              <li>
                <a href="#receipt">Receipt</a>
              </li>
            </ol>
          </nav>
          <ReportDocument loaded={loaded} />
        </div>
      </main>
    </SiteShell>
  );
}
