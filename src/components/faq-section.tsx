import { ChevronDown } from 'lucide-react';
import { FAQ_ENTRIES } from '@/lib/faq';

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
        {FAQ_ENTRIES.map((item) => (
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
