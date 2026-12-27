import { describe, expect, it } from 'vitest';
import { migrateAppData } from '../migrate';
import {
  APP_DATA_VERSION,
  createBlankPlan,
  createInitialAppData,
  createValidationYearCopy,
  stripUneditedLegacySampleDirectoryRows,
} from '../../engine/defaults';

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
    expect(plan.profile.spouse2Name).toBe('');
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

  it('auto-upgrades uncustomized placeholder rules when official rules exist for that year', () => {
    const payload = {
      version: 1,
      activeYear: 2027,
      years: {
        2027: {
          year: 2027,
          rulesTemplateYear: 2026,
          rulesCustomized: false,
          rules: {
            fedStandardDeduction: 32200,
            saltCap: 40400,
            fedSgoCreditCap: 0,
          },
          bucket1: {
            pensions: [{ id: 'p1', owner: 'spouse1', label: 'My Pension', annualGross: 35000 }],
          },
        },
      },
    };

    const migrated = migrateAppData(payload)!;
    const plan = migrated.years[2027];
    expect(plan.rulesTemplateYear).toBe(2027);
    expect(plan.rulesCustomized).toBe(false);
    expect(plan.rules.fedStandardDeduction).toBe(33200);
    expect(plan.rules.saltCap).toBe(40804);
    expect(plan.rules.fedSgoCreditCap).toBe(3400);
    // User entries untouched
    expect(plan.bucket1.pensions[0].annualGross).toBe(35000);
  });

  it('preserves customized rules and migrates life_insurance_gain and isEstimate', () => {
    const payload = {
      version: 1,
      activeYear: 2027,
      years: {
        2027: {
          year: 2027,
          rulesTemplateYear: 2026,
          rulesCustomized: true,
          rules: {
            fedStandardDeduction: 35000,
          },
          bucket1: {
            otherItems: [
              {
                id: 'li-1',
                label: 'Policy Cash-In Gain',
                category: 'life_insurance_gain',
                isEstimate: true,
                amount: 12000,
              },
            ],
          },
        },
      },
    };

    const migrated = migrateAppData(payload)!;
    const plan = migrated.years[2027];
    expect(plan.rulesCustomized).toBe(true);
    expect(plan.rules.fedStandardDeduction).toBe(35000);
    expect(plan.bucket1.otherItems[0].category).toBe('life_insurance_gain');
    expect(plan.bucket1.otherItems[0].isEstimate).toBe(true);
  });

  it('starts fresh installs clean at $0 with empty text labels and only IRS/NY directory entries', () => {
    const initial = createInitialAppData();
    const plan = initial.years[2027];
    expect(initial.activeYear).toBe(2027);
    expect(plan.isSampleData).toBe(false);
    expect(plan.profile.spouse1Name).toBe('');
    expect(plan.profile.spouse2Name).toBe('');
    expect(plan.profile.priorYearFedTax).toBe(0);
    expect(plan.profile.priorYearNyTotalTax).toBe(0);

    for (const p of plan.bucket1.pensions) {
      expect(p.label).toBe('');
      expect(p.annualGross).toBe(0);
      expect(p.fedWithholding).toBe(0);
      expect(p.nyWithholding).toBe(0);
    }
    for (const inv of plan.bucket1.investmentAccounts) {
      expect(inv.institution).toBe('');
      expect(inv.label).toBe('');
      expect(inv.plannedAnnual).toBe(0);
      expect(inv.actualOverride).toBeNull();
    }
    expect(plan.bucket1.otherItems).toHaveLength(0);
    expect(plan.bucket2Withdrawals).toHaveLength(0);
    expect(plan.deductions.charitableCash).toBe(0);
    expect(plan.deductions.fedSgoCredit).toBe(0);

    expect(initial.accountDirectory).toHaveLength(2);
    expect(initial.accountDirectory.map((r) => r.id)).toEqual(['dir-irs', 'dir-ny-tax']);
  });

  it('strips untouched legacy sample directory rows while preserving portals, custom rows, and edited rows', () => {
    const cleaned = stripUneditedLegacySampleDirectoryRows([
      {
        id: 'dir-pension-1',
        institution: 'Pension Administrator 1',
        accountName: 'Monthly Pension (Spouse 1)',
        owner: 'Spouse 1',
        bucket: 'Bucket 1',
        frequency: 'Monthly',
        notes: '',
      },
      {
        id: 'dir-bank-a',
        institution: 'Local Credit Union',
        accountName: 'Checking & Savings',
        owner: 'Joint',
        bucket: 'Bucket 1',
        frequency: 'Monthly',
        notes: 'Edited by user',
      },
      {
        id: 'dir-custom-1',
        institution: 'My Custom Institution',
        accountName: 'Savings',
        owner: 'Joint',
        bucket: 'Bucket 1',
        frequency: 'Monthly',
        notes: '',
      },
      {
        id: 'dir-irs',
        institution: 'IRS Direct Pay (irs.gov)',
        accountName: 'Form 1040-ES Estimated Tax',
        owner: 'Joint (Primary SSN)',
        bucket: 'Tax Payments',
        frequency: 'Quarterly',
        notes: '',
      },
      {
        id: 'dir-ny-tax',
        institution: 'NY Online Services (tax.ny.gov)',
        accountName: 'Form IT-2105 Estimated Tax',
        owner: 'Joint',
        bucket: 'Tax Payments',
        frequency: 'Quarterly',
        notes: '',
      },
    ]);

    expect(cleaned.map((r) => r.id)).toEqual(['dir-bank-a', 'dir-custom-1', 'dir-irs', 'dir-ny-tax']);
  });

  it('migrates quarterly planned overrides safely including explicit 0 values', () => {
    const payload = {
      version: 1,
      activeYear: 2027,
      years: {
        2027: {
          year: 2027,
          quarterlyPayments: [
            { quarter: 1, fedPlannedOverride: 0, nyPlannedCombinedOverride: 2500 },
            { quarter: 2, fedPlannedOverride: -500, nyPlannedCombinedOverride: 'bad' },
          ],
        },
      },
    };
    const migrated = migrateAppData(payload)!;
    const qs = migrated.years[2027].quarterlyPayments;
    expect(qs[0].fedPlannedOverride).toBe(0);
    expect(qs[0].nyPlannedCombinedOverride).toBe(2500);
    expect(qs[1].fedPlannedOverride).toBe(0);
    expect(qs[1].nyPlannedCombinedOverride).toBeNull();
    expect(qs[2].fedPlannedOverride).toBeNull();
    expect(qs[3].nyPlannedCombinedOverride).toBeNull();
  });

  it('copies entries into a validation year under official target-year rules and due dates', () => {
    const plan2027 = createBlankPlan(2027);
    plan2027.profile.spouse1Name = 'Alex';
    plan2027.bucket1.investmentAccounts[0].plannedAnnual = 220000;
    plan2027.quarterlyPayments[0].fedPaid = true;
    plan2027.quarterlyPayments[0].fedActualAmount = 8000;
    plan2027.quarterlyPayments[1].fedPlannedOverride = 9000;
    plan2027.quarterlyPayments[1].nyPlannedCombinedOverride = 4000;

    const copy2026 = createValidationYearCopy(plan2027, 2026);
    expect(copy2026.year).toBe(2026);
    expect(copy2026.isSampleData).toBe(false);
    expect(copy2026.rulesTemplateYear).toBe(2026);
    expect(copy2026.rulesCustomized).toBe(false);
    expect(copy2026.rules.fedStandardDeduction).toBe(32200);
    expect(copy2026.rules.saltCap).toBe(40400);
    expect(copy2026.rules.fedSgoCreditCap).toBe(0);
    expect(copy2026.profile.spouse1Name).toBe('Alex');
    expect(copy2026.bucket1.investmentAccounts[0].plannedAnnual).toBe(220000);
    expect(copy2026.quarterlyPayments[0].dueDateLabel).toBe('April 15, 2026');
    expect(copy2026.quarterlyPayments[3].dueDateLabel).toBe('January 15, 2027');
    expect(copy2026.quarterlyPayments[0].fedPaid).toBe(true);
    expect(copy2026.quarterlyPayments[0].fedActualAmount).toBe(8000);
    expect(copy2026.quarterlyPayments[1].fedPlannedOverride).toBe(9000);
    expect(copy2026.quarterlyPayments[1].nyPlannedCombinedOverride).toBe(4000);
  });
});
