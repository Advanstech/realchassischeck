import { describe, expect, it } from 'vitest';
import { evaluatePassword, passwordStrength } from './password';

describe('evaluatePassword', () => {
  it('reports every rule unmet for an empty value', () => {
    const result = evaluatePassword('');
    expect(result.metCount).toBe(0);
    expect(result.valid).toBe(false);
    expect(result.rules.every((rule) => !rule.met)).toBe(true);
  });

  it('requires length, a letter and a number together', () => {
    expect(evaluatePassword('abcdefg').rules.find((r) => r.id === 'length')?.met).toBe(false); // 7 chars
    expect(evaluatePassword('abcdefghijkl').rules.find((r) => r.id === 'number')?.met).toBe(false);
    expect(evaluatePassword('12345678').rules.find((r) => r.id === 'letter')?.met).toBe(false);
    expect(evaluatePassword('secret123').valid).toBe(true);
  });

  it('rejects passwords longer than the maximum', () => {
    const tooLong = `a1${'x'.repeat(130)}`;
    expect(evaluatePassword(tooLong).valid).toBe(false);
  });
});

describe('passwordStrength', () => {
  it('is empty when nothing is typed', () => {
    expect(passwordStrength('')).toEqual({ score: 0, label: '' });
  });

  it('maps met rules to weak, fair and strong', () => {
    expect(passwordStrength('aaaaaaaa').label).toBe('Fair'); // length + letter, no number
    expect(passwordStrength('abc').label).toBe('Weak'); // letter only
    expect(passwordStrength('secret123').label).toBe('Strong');
  });
});
