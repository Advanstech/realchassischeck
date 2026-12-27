import { describe, expect, it } from 'vitest';
import { formatAge, formatDateTime, formatMoney, formatUsd, humanizeToken } from './format';

describe('display formatting shared by the dashboard and console', () => {
  it('shows integer pesewas with the currency code on every amount', () => {
    expect(formatMoney(14_900, 'GHS')).toBe('GH₵149.00');
    expect(formatMoney(0, 'GHS')).toBe('GH₵0.00');
    expect(formatMoney(135, 'GHS')).toBe('GH₵1.35');
  });

  it('falls back to a plain amount when the currency code is not valid', () => {
    expect(formatMoney(500, 'INVALID')).toBe('INVALID 5.00');
  });

  it('renders UTC timestamps in Accra (GMT) and dashes missing values', () => {
    expect(formatDateTime('2026-12-22T12:00:00.000Z')).toBe('22 Dec 2026, 12:00');
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime(undefined)).toBe('—');
    expect(formatDateTime('not-a-date')).toBe('—');
  });

  it('shows provider cost in USD with up to four decimals', () => {
    expect(formatUsd(3.5)).toBe('$3.50');
    expect(formatUsd(0.12345)).toBe('$0.1235');
    expect(formatUsd(null)).toBe('—');
    expect(formatUsd(undefined)).toBe('—');
  });

  it('describes order age in minutes, hours and days', () => {
    expect(formatAge(0)).toBe('just now');
    expect(formatAge(1)).toBe('1 min ago');
    expect(formatAge(45)).toBe('45 min ago');
    expect(formatAge(60)).toBe('1 h ago');
    expect(formatAge(47 * 60)).toBe('47 h ago');
    expect(formatAge(48 * 60)).toBe('2 d ago');
    expect(formatAge(3 * 24 * 60)).toBe('3 d ago');
  });

  it('humanises API enum tokens for labels', () => {
    expect(humanizeToken('PAYMENT_PENDING')).toBe('Payment pending');
    expect(humanizeToken('MOBILE_MONEY')).toBe('Mobile money');
    expect(humanizeToken('APPROVED')).toBe('Approved');
  });
});
