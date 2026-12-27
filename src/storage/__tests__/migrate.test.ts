import { describe, expect, it } from 'vitest';
import { migrateAppData } from '../migrate';
import { APP_DATA_VERSION } from '../../engine/defaults';

describe('Schema Migration (migrateAppData)', () => {
  it('merges partial legacy save data onto current defaults without losing user entries', () => {
    const legacyPayload = {
      version: 0,
      activeYear: 2027,
      years: {
        2027: {
          year: 2027,
          profile: {
            spouse1Name: 'Alex',
            priorYearFedTax: 61234,
          },
          options: {
            advancedInvestmentMode: true,
            // missing enableNiit, enableCharityFloor, saltInputMode, etc.
          },
          rules: {
            // missing newer constants, custom edited standard deduction should persist
            fedStandardDeduction: 34000,
          },
          bucket1: {
            pensions: [
              {
                id: 'p-1',
                owner: 'spouse1',
                label: 'Company Pension',
                annualGross: 30000,
              },
            ],
            investmentAccounts: [
              {
                id: 'i-1',
                institution: 'My Bank',
                label: 'CD Ladder',
                plannedAnnual: 12000,
                // missing qualifiedPortion, usTreasuryPortion, muniExemptPortion
              },
            ],
          },
          deductions: {
            charitableCash: 8000,
          },
          quarterlyPayments: [
            {
              quarter: 1,
              fedPaid: true,
              fedActualAmount: 9500,
              fedConfirmation: 'IRS-123',
            },
          ],
        },
      },
    };

    const migrated = migrateAppData(legacyPayload);
    expect(migrated).not.toBeNull();
    expect(migrated!.version).toBe(APP_DATA_VERSION);
    expect(migrated!.activeYear).toBe(2027);
    expect(migrated!.textScale).toBe('standard');

    const plan = migrated!.years[2027];
    // Existing values preserved
    expect(plan.profile.spouse1Name).toBe('Alex');
    expect(plan.profile.priorYearFedTax).toBe(61234);
    expect(plan.options.advancedInvestmentMode).toBe(true);
    expect(plan.rules.fedStandardDeduction).toBe(34000);
    expect(plan.bucket1.pensions[0].annualGross).toBe(30000);
    expect(plan.deductions.charitableCash).toBe(8000);
    expect(plan.quarterlyPayments[0].fedPaid).toBe(true);
    expect(plan.quarterlyPayments[0].fedActualAmount).toBe(9500);
    expect(plan.quarterlyPayments[0].fedConfirmation).toBe('IRS-123');

    // Missing fields filled cleanly from current defaults
    expect(plan.profile.spouse2Name).toBe('Spouse 2');
    expect(plan.options.enableSaltPhaseout).toBe(true);
    expect(plan.options.saltInputMode).toBe('auto_from_ny');
    expect(plan.rules.saltCap).toBe(40804);
    expect(plan.rules.nyStandardDeduction).toBe(16050);
    expect(plan.bucket1.investmentAccounts[0].actualOverride).toBeNull();
    expect(plan.bucket1.investmentAccounts[0].usTreasuryPortion).toBe(0);
    expect(plan.quarterlyPayments).toHaveLength(4);
    expect(migrated!.accountDirectory.length).toBeGreaterThan(0);
  });

  it('falls back to existing year when activeYear is missing or invalid', () => {
    const payload = {
      version: 1,
      activeYear: 2099,
      years: {
        2027: { year: 2027 },
      },
    };
    const migrated = migrateAppData(payload);
    expect(migrated).not.toBeNull();
    expect(migrated!.activeYear).toBe(2027);
  });

  it('returns null for invalid or corrupted payloads', () => {
    expect(migrateAppData(null)).toBeNull();
    expect(migrateAppData('bad')).toBeNull();
    expect(migrateAppData({ version: 1, activeYear: 2027, years: {} })).toBeNull();
  });
});
