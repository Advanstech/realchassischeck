import { describe, expect, it } from 'vitest';
import { describeVerificationRoute, VERIFICATION_SYSTEM_LABELS } from './routing';

const usRoute = {
  country: 'United States',
  region: 'north_america' as const,
  system: 'usa' as const,
  connected: true,
  checkedSystem: 'usa' as const,
};

describe('describeVerificationRoute', () => {
  it('returns null for previews stored before routing existed', () => {
    expect(describeVerificationRoute({ status: 'records_found', kind: 'vin' })).toBeNull();
  });

  it('reads a connected home system as connected', () => {
    const view = describeVerificationRoute({
      status: 'records_found',
      kind: 'vin',
      verificationRoute: usRoute,
    });
    expect(view).toMatchObject({
      country: 'United States',
      regionLabel: 'North America',
      systemLabel: 'USA verification system',
      checkedLabel: 'USA verification system',
      status: 'connected',
      statusLabel: 'Connected',
    });
    expect(view?.note).toContain('North America');
  });

  it('calls out the USA fallback when the home system is not connected', () => {
    const germany = describeVerificationRoute({
      status: 'europe_referral',
      kind: 'vin',
      verificationRoute: {
        country: 'Germany',
        region: 'europe',
        system: 'europe',
        connected: false,
        checkedSystem: 'usa',
      },
    });
    expect(germany).toMatchObject({
      country: 'Germany',
      regionLabel: 'Europe',
      systemLabel: 'Europe verification system',
      checkedLabel: 'USA verification system',
      status: 'fallback',
      statusLabel: 'USA fallback',
    });
    expect(germany?.note).toContain('not connected yet');

    const korea = describeVerificationRoute({
      status: 'no_records',
      kind: 'vin',
      verificationRoute: {
        country: 'Korea',
        region: 'korea',
        system: 'asia',
        connected: false,
        checkedSystem: 'usa',
      },
    });
    expect(korea).toMatchObject({ status: 'fallback', systemLabel: 'Asia verification system' });
  });

  it('names the system that answered when a connected home system returned cross-region records', () => {
    const view = describeVerificationRoute({
      status: 'records_found',
      kind: 'vin',
      verificationRoute: {
        country: 'Germany',
        region: 'europe',
        system: 'europe',
        connected: true,
        checkedSystem: 'usa',
      },
    });
    expect(view).toMatchObject({
      status: 'cross_region',
      statusLabel: 'Cross-region records',
      checkedLabel: 'USA verification system',
    });
    expect(view?.note).toContain('actually answered');
  });

  it('handles an unclassified prefix and a check where no source answered', () => {
    const unclassified = describeVerificationRoute({
      status: 'no_records',
      kind: 'vin',
      verificationRoute: {
        country: 'Unknown',
        region: 'other',
        system: null,
        connected: false,
        checkedSystem: 'usa',
      },
    });
    expect(unclassified).toMatchObject({
      status: 'unclassified',
      statusLabel: 'Not classified',
      regionLabel: 'Other',
      systemLabel: 'Not classified yet',
    });

    const outage = describeVerificationRoute({
      status: 'provider_unavailable',
      kind: 'vin',
      verificationRoute: { ...usRoute, checkedSystem: null },
    });
    expect(outage).toMatchObject({
      status: 'not_checked',
      statusLabel: 'Not checked',
      checkedLabel: 'No source answered yet',
    });
    expect(outage?.note).toContain('no payment has been taken');
  });

  it('shows a Japanese chassis as routed to Asia without a check', () => {
    const view = describeVerificationRoute({
      status: 'japan_not_covered',
      kind: 'chassis',
      verificationRoute: {
        country: 'Japan',
        region: 'japan',
        system: 'asia',
        connected: false,
        checkedSystem: null,
      },
    });
    expect(view).toMatchObject({
      status: 'not_checked',
      statusLabel: 'Not checked',
      systemLabel: VERIFICATION_SYSTEM_LABELS.asia,
    });
    expect(view?.note).toContain('chassis number');
  });
});
