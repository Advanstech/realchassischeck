/**
 * Client-side mirror of the buyer password policy (contracts/src/auth.ts):
 * 8–128 characters with at least one letter and one digit. The API is still the
 * authority; this only lets the form give live feedback while the buyer types so
 * they are not surprised by a server rejection on submit.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordRuleId = 'length' | 'letter' | 'number';

export interface PasswordRule {
  readonly id: PasswordRuleId;
  readonly label: string;
  readonly met: boolean;
}

const RULES: ReadonlyArray<{ id: PasswordRuleId; label: string; test: (value: string) => boolean }> = [
  { id: 'length', label: `At least ${PASSWORD_MIN_LENGTH} characters`, test: (v) => v.length >= PASSWORD_MIN_LENGTH },
  { id: 'letter', label: 'Includes a letter', test: (v) => /[A-Za-z]/.test(v) },
  { id: 'number', label: 'Includes a number', test: (v) => /\d/.test(v) },
];

export interface PasswordEvaluation {
  readonly rules: readonly PasswordRule[];
  readonly metCount: number;
  readonly valid: boolean;
}

export function evaluatePassword(value: string): PasswordEvaluation {
  const rules = RULES.map((rule) => ({ id: rule.id, label: rule.label, met: rule.test(value) }));
  const metCount = rules.filter((rule) => rule.met).length;
  const valid =
    metCount === RULES.length && value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH;
  return { rules, metCount, valid };
}

export type PasswordStrengthScore = 0 | 1 | 2 | 3;

export interface PasswordStrength {
  readonly score: PasswordStrengthScore;
  readonly label: 'Weak' | 'Fair' | 'Strong' | '';
}

export function passwordStrength(value: string): PasswordStrength {
  if (!value) return { score: 0, label: '' };
  const { metCount } = evaluatePassword(value);
  if (metCount <= 1) return { score: 1, label: 'Weak' };
  if (metCount === 2) return { score: 2, label: 'Fair' };
  return { score: 3, label: 'Strong' };
}
