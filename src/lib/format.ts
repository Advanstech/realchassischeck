/** Display formatting shared by the buyer dashboard and the staff console. */

/** Pesewas are integers in the API; the UI always shows them with their currency. */
export function formatMoney(amountPesewas: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-GH', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(amountPesewas / 100);
  } catch {
    return `${currency} ${(amountPesewas / 100).toFixed(2)}`;
  }
}

/** Storage is UTC, APIs are ISO 8601, and Ghana is GMT all year. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Accra',
  }).format(value);
}

export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value);
}

export function formatAge(ageMinutes: number): string {
  if (ageMinutes < 1) return 'just now';
  if (ageMinutes < 60) return `${ageMinutes} min ago`;
  const hours = Math.round(ageMinutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

/** Turns API enum tokens such as `MOBILE_MONEY` or `PAYMENT_PENDING` into labels. */
export function humanizeToken(value: string): string {
  const words = value.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
