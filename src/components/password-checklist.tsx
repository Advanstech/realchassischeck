'use client';

import { Check, X } from 'lucide-react';
import { evaluatePassword, passwordStrength } from '@/lib/password';

/**
 * Real-time password feedback for the buyer forms. It updates as the buyer types,
 * showing which rules are met and a plain-language strength label. The reveal
 * toggle lives on the field itself; this only reports the state so the buyer
 * knows the password will be accepted before they submit.
 */
export function PasswordChecklist({ value }: { readonly value: string }) {
  const { rules, metCount, valid } = evaluatePassword(value);
  const strength = passwordStrength(value);
  const percent = (strength.score / 3) * 100;

  return (
    <div className="password-check" data-strength={strength.label.toLowerCase() || 'empty'}>
      <div className="password-check-meter">
        <span className="password-check-track" aria-hidden="true">
          <span className="password-check-fill" style={{ width: `${percent}%` }} />
        </span>
        <span className="password-check-label">{strength.label}</span>
      </div>
      <ul className="password-check-rules" aria-hidden="true">
        {rules.map((rule) => (
          <li key={rule.id} data-met={rule.met}>
            {rule.met ? <Check size={14} /> : <X size={14} />}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
      <p className="password-check-status" role="status">
        {value
          ? valid
            ? 'Password looks good.'
            : `${metCount} of ${rules.length} requirements met.`
          : 'Choose a password to see how it measures up.'}
      </p>
    </div>
  );
}
