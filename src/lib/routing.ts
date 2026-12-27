import type { PreviewPayload } from './api';

export type VerificationRoute = NonNullable<PreviewPayload['verificationRoute']>;
type VerificationSystem = NonNullable<VerificationRoute['system']>;

/** Copy matches the API contract labels (D-52) so both surfaces name systems the same. */
export const VERIFICATION_SYSTEM_LABELS: Readonly<Record<VerificationSystem, string>> = {
  usa: 'USA verification system',
  europe: 'Europe verification system',
  asia: 'Asia verification system',
};

export const ROUTE_REGION_LABELS: Readonly<Record<VerificationRoute['region'], string>> = {
  north_america: 'North America',
  europe: 'Europe',
  japan: 'Japan',
  korea: 'Korea',
  china: 'China',
  other: 'Other',
};

export type RouteStatus =
  | 'connected'
  | 'cross_region'
  | 'fallback'
  | 'unclassified'
  | 'not_checked';

export interface VerificationRouteView {
  /** Build country resolved from the VIN prefix and provider decode (ORG-02). */
  readonly country: string;
  readonly regionLabel: string;
  readonly systemLabel: string;
  readonly checkedLabel: string;
  readonly status: RouteStatus;
  readonly statusLabel: string;
  readonly note: string;
}

type RoutePreview = Pick<PreviewPayload, 'verificationRoute' | 'status' | 'kind'>;

/**
 * Turns the API's verification route into the four steps a buyer reads on the
 * preview (build country → region → verification system → source that answered).
 * Returns null for previews stored before routing existed, so old share links
 * simply omit the card. Nothing here claims a source is connected when it is not.
 */
export function describeVerificationRoute(preview: RoutePreview): VerificationRouteView | null {
  const route = preview.verificationRoute;
  if (!route) return null;

  const regionLabel = ROUTE_REGION_LABELS[route.region];
  const systemLabel = route.system ? VERIFICATION_SYSTEM_LABELS[route.system] : 'Not classified yet';
  const checkedLabel = route.checkedSystem
    ? VERIFICATION_SYSTEM_LABELS[route.checkedSystem]
    : 'No source answered yet';
  const base = { country: route.country, regionLabel, systemLabel, checkedLabel };

  if (preview.kind === 'chassis' || preview.status === 'japan_not_covered') {
    return {
      ...base,
      status: 'not_checked',
      statusLabel: 'Not checked',
      note: 'A Japanese chassis number has no VIN prefix, so it routes to the Asia verification system. Nothing was ordered or charged for this check.',
    };
  }
  if (route.checkedSystem === null) {
    return {
      ...base,
      status: 'not_checked',
      statusLabel: 'Not checked',
      note: 'No source returned a result for this check, so no payment has been taken. Try again later.',
    };
  }
  if (route.system === null) {
    return {
      ...base,
      status: 'unclassified',
      statusLabel: 'Not classified',
      note: 'This VIN does not carry a prefix we can place in a region yet, so the connected USA source ran the free check.',
    };
  }
  if (route.connected && route.checkedSystem === route.system) {
    return {
      ...base,
      status: 'connected',
      statusLabel: 'Connected',
      note: `The build prefix places this vehicle in ${regionLabel}, and the free check ran on the ${systemLabel}, which holds its home records.`,
    };
  }
  if (route.connected) {
    return {
      ...base,
      status: 'cross_region',
      statusLabel: 'Cross-region records',
      note: `The ${systemLabel} holds this vehicle’s home records, but the records found came from the ${checkedLabel}. We show the source that actually answered.`,
    };
  }
  return {
    ...base,
    status: 'fallback',
    statusLabel: 'USA fallback',
    note: `The ${systemLabel} is not connected yet, so our connected USA source ran the free check. Coverage is shown honestly and no payment is taken for unchecked sources.`,
  };
}
