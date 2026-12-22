export const SAMPLE_VIN = '1HGCM82633A004352';

export const VIN_ERROR = 'Enter a 17-character VIN. VINs do not contain I, O or Q.';

const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;
const DISPLAY_GROUP_STARTS = new Set([3, 9, 11]);

/** Uppercases, strips characters a VIN can never contain and caps the input at 17. */
export function formatVinInput(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-HJ-NPR-Z0-9]/g, '')
    .slice(0, 17);
}

/** Groups the clean VIN for display: WMI, descriptor, year/plant, then serial. */
export function formatVinDisplay(value: string): string {
  return formatVinInput(value)
    .split('')
    .map((character, index) =>
      DISPLAY_GROUP_STARTS.has(index) ? `-${character}` : character,
    )
    .join('');
}

/** Converts a caret position counted in clean VIN characters to the formatted field. */
export function caretFromRawPosition(rawPosition: number, display: string): number {
  const target = Math.max(0, rawPosition);
  let rawSeen = 0;

  for (let index = 0; index < display.length; index += 1) {
    if (display[index] !== '-' && rawSeen === target) {
      return index;
    }
    if (display[index] !== '-') {
      rawSeen += 1;
    }
  }

  return display.length;
}

export function normaliseVin(value: string): string {
  return value.replace(/[\s-]+/g, '').toUpperCase();
}

/** Returns a plain-language error message, or null when the VIN is valid. */
export function validateVin(value: string): string | null {
  return VIN_PATTERN.test(normaliseVin(value)) ? null : VIN_ERROR;
}
