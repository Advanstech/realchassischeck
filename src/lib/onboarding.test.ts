import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_TYPE_LABELS,
  BUYER_CATEGORIES,
  CATEGORY_DEFINITIONS,
  DOCUMENT_TYPE_LABELS,
  INTENT_LABELS,
  KYC_LEVEL_LABELS,
  KYC_STATUS_LABELS,
  REGION_LABELS,
  categoryLabel,
  splitFullName,
} from './onboarding';

describe('onboarding presenters', () => {
  it('covers every buyer category with a summary and anticipated documents', () => {
    expect(BUYER_CATEGORIES).toEqual(['INDIVIDUAL', 'DEALER', 'IMPORTER', 'PORT', 'OTHER']);
    for (const category of BUYER_CATEGORIES) {
      const definition = CATEGORY_DEFINITIONS[category];
      expect(definition.label.length).toBeGreaterThan(2);
      expect(definition.summary.length).toBeGreaterThan(10);
      expect(definition.documents.length).toBeGreaterThanOrEqual(3);
    }
    expect(categoryLabel('DEALER')).toBe('Dealer');
    expect(categoryLabel(null)).toBeNull();
  });

  it('only asks business categories for business details', () => {
    expect(CATEGORY_DEFINITIONS.INDIVIDUAL.needsBusinessName).toBe(false);
    expect(CATEGORY_DEFINITIONS.INDIVIDUAL.needsRegistrationNumber).toBe(false);
    expect(CATEGORY_DEFINITIONS.DEALER.needsBusinessName).toBe(true);
    expect(CATEGORY_DEFINITIONS.DEALER.needsRegistrationNumber).toBe(true);
    expect(CATEGORY_DEFINITIONS.PORT.needsRegistrationNumber).toBe(true);
    expect(CATEGORY_DEFINITIONS.IMPORTER.needsBusinessName).toBe(true);
    expect(CATEGORY_DEFINITIONS.IMPORTER.needsRegistrationNumber).toBe(false);
    expect(CATEGORY_DEFINITIONS.OTHER.needsBusinessName).toBe(true);
    expect(CATEGORY_DEFINITIONS.OTHER.needsRegistrationNumber).toBe(false);
  });

  it('covers all sixteen Ghana regions, KYC statuses and levels', () => {
    expect(Object.keys(REGION_LABELS)).toHaveLength(16);
    expect(REGION_LABELS.greater_accra).toBe('Greater Accra');
    expect(Object.keys(ACCOUNT_TYPE_LABELS)).toEqual(['REGISTERED', 'IMPORTER', 'BUSINESS']);
    expect(Object.keys(INTENT_LABELS)).toEqual(['PERSONAL', 'IMPORTER', 'BUSINESS']);
    expect(Object.keys(KYC_STATUS_LABELS)).toEqual([
      'NOT_STARTED',
      'IN_PROGRESS',
      'PENDING_REVIEW',
      'VERIFIED',
      'REJECTED',
    ]);
    expect(Object.keys(KYC_LEVEL_LABELS)).toEqual(['0', '1', '2', '3']);
    expect(DOCUMENT_TYPE_LABELS.GHANA_CARD).toBe('Ghana Card');
  });

  it('splits a legacy full name so the bio step can still prefill first and last name', () => {
    expect(splitFullName('Ama Mensah')).toEqual({ firstName: 'Ama', lastName: 'Mensah' });
    expect(splitFullName('  Kofi  Nii  Owusu ')).toEqual({
      firstName: 'Kofi',
      lastName: 'Nii Owusu',
    });
    expect(splitFullName('Ama')).toEqual({ firstName: 'Ama', lastName: '' });
    expect(splitFullName(null)).toEqual({ firstName: '', lastName: '' });
    expect(splitFullName('   ')).toEqual({ firstName: '', lastName: '' });
  });
});
