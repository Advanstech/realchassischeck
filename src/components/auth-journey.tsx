import { FileCheck2, FileSearch, ScanLine } from 'lucide-react';

const steps = [
  {
    icon: ScanLine,
    title: 'Check a VIN free',
    text: 'Enter the 17-character VIN and get the decoded identity and source coverage back before anything is charged.',
  },
  {
    icon: FileSearch,
    title: 'Decide with the preview',
    text: 'See how many records answered and which sources were checked. No account or payment is needed for the preview.',
  },
  {
    icon: FileCheck2,
    title: 'Keep the full report',
    text: 'A paid report stays in this workspace with its receipt, ready to open, share or print again.',
  },
] as const;

/**
 * The scrolling half of the auth scroll-and-stick scene: while the assurance
 * panel stays pinned, this column moves through what the account is for.
 * The same three facts apply to sign-in and registration, so both pages share it.
 */
export function AuthJourney() {
  return (
    <section className="auth-journey" aria-labelledby="auth-journey-title">
      <span className="eyebrow">FROM SIGN-IN TO A REPORT</span>
      <h2 id="auth-journey-title">Your checks stay in one place.</h2>
      <ol>
        {steps.map(({ icon: Icon, title, text }, index) => (
          <li key={title}>
            <span className="auth-journey-icon">
              <Icon size={19} aria-hidden="true" />
            </span>
            <div>
              <span className="auth-journey-step">0{index + 1}</span>
              <strong>{title}</strong>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
