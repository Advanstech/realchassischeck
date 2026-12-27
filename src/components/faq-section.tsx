import { ChevronDown } from 'lucide-react';

const faqs = [
  {
    q: 'What is a VIN, and where do I find it?',
    a: 'A Vehicle Identification Number is a unique 17-character code. You can usually find it on the dashboard near the windscreen, on the driver’s door frame, or in registration documents.',
  },
  {
    q: 'What is included in a free VIN check?',
    a: 'The live free check validates your VIN and can return the vehicle’s make, model, year, build country and available record counts. Results depend on the connected provider and the records available for that vehicle.',
  },
  {
    q: 'Which countries and regions are covered?',
    a: 'Coverage currently depends on the vehicle and provider response. If a source is not covered, the preview explains the next step instead of presenting an empty report as a clean history.',
  },
  {
    q: 'Do I need an account to check a vehicle?',
    a: 'No. Guests can run a free check without an account. You can also sign in securely with a one-time code sent to your phone or email to manage your buyer profile.',
  },
  {
    q: 'Can I pay for a detailed report?',
    a: 'Yes. On a preview with records found, choose “Get the detailed report”, add the phone number and email for the payment prompt and receipt, then pay with mobile money or card on the payment gateway’s secure page. Your order is only confirmed after the gateway tells us the payment succeeded.',
  },
  {
    q: 'Is every vehicle’s complete history available?',
    a: 'No. Reports reflect records available from participating sources. Missing records do not mean a vehicle has no damage or other issues. Always combine a history report with an independent inspection.',
  },
];

export function FaqSection({
  id,
  className = '',
}: {
  readonly id: string;
  readonly className?: string;
}) {
  return (
    <section
      className={`faq-section container${className ? ` ${className}` : ''}`}
      id={id}
      aria-labelledby={`${id}-title`}
    >
      <div>
        <div className="eyebrow">A LITTLE MORE CLARITY</div>
        <h2 id={`${id}-title`}>
          Good questions.
          <br />{' '}
          Straight answers.
        </h2>
        <p>Everything you need to get started.</p>
      </div>
      <div className="faq-list">
        {faqs.map((item) => (
          <details key={item.q}>
            <summary>
              {item.q}
              <ChevronDown size={17} aria-hidden="true" />
            </summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
