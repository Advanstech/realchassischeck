import { describe, expect, it } from 'vitest';
import {
  SAMPLE_VIN,
  VIN_ERROR,
  caretFromRawPosition,
  formatVinDisplay,
  formatVinInput,
  normaliseVin,
  validateVin,
} from './vin';

describe('VIN input', () => {
  it('accepts a 17-character VIN', () => expect(validateVin(SAMPLE_VIN)).toBeNull());

  it('rejects incorrect length', () => {
    expect(validateVin('12345')).toBe(VIN_ERROR);
    expect(validateVin(SAMPLE_VIN.slice(0, 16))).toBe(VIN_ERROR);
  });

  it('rejects I, O and Q', () => {
    for (const letter of ['I', 'O', 'Q']) {
      expect(validateVin(letter + SAMPLE_VIN.slice(1))).toBe(VIN_ERROR);
    }
  });

  it('normalises lowercase and surrounding spaces', () => {
    expect(normaliseVin(` ${SAMPLE_VIN.toLowerCase()} `)).toBe(SAMPLE_VIN);
  });

  it('formats pasted VINs with spaces and hyphens', () => {
    expect(formatVinInput(' 1hgcm-82633 a004352 ')).toBe(SAMPLE_VIN);
  });

  it('removes punctuation and letters never used in VINs', () => {
    expect(formatVinInput('IOQ!1HGCM82633A004352')).toBe(SAMPLE_VIN);
  });

  it('limits input to 17 valid characters', () => {
    expect(formatVinInput(`${SAMPLE_VIN}XYZ99`)).toBe(SAMPLE_VIN);
  });

  it('adds display hyphens only after each VIN group', () => {
    expect(formatVinDisplay('')).toBe('');
    expect(formatVinDisplay('1HG')).toBe('1HG');
    expect(formatVinDisplay('1HGC')).toBe('1HG-C');
    expect(formatVinDisplay('1HGCM8263')).toBe('1HG-CM8263');
    expect(formatVinDisplay('1HGCM82633')).toBe('1HG-CM8263-3');
    expect(formatVinDisplay('1HGCM82633A')).toBe('1HG-CM8263-3A');
    expect(formatVinDisplay('1HGCM82633A0')).toBe('1HG-CM8263-3A-0');
    expect(formatVinDisplay(SAMPLE_VIN)).toBe('1HG-CM8263-3A-004352');
  });

  it('normalises pasted and formatted VINs to 17 clean characters', () => {
    expect(normaliseVin(formatVinDisplay(SAMPLE_VIN))).toBe(SAMPLE_VIN);
    expect(normaliseVin(' 1hgcm-82633 a004352 ')).toBe(SAMPLE_VIN);
  });

  it('gives both VIN entry points the same valid lookup payload', () => {
    for (const input of [SAMPLE_VIN.toLowerCase(), formatVinDisplay(SAMPLE_VIN)]) {
      const cleaned = formatVinInput(input);
      expect(validateVin(cleaned)).toBeNull();
      expect(normaliseVin(cleaned)).toBe(SAMPLE_VIN);
    }
  });

  it('maps clean caret positions onto the formatted display', () => {
    const display = '1HG-CM8263-3A-004352';
    expect(caretFromRawPosition(0, display)).toBe(0);
    expect(caretFromRawPosition(2, display)).toBe(2);
    expect(caretFromRawPosition(3, display)).toBe(4);
    expect(caretFromRawPosition(4, display)).toBe(5);
    expect(caretFromRawPosition(9, display)).toBe(11);
    expect(caretFromRawPosition(17, display)).toBe(20);
  });
});
