import type {
  AccountDirectoryEntry,
  AppData,
  QuarterlyPaymentRecord,
  TaxYearPlan,
  TaxYearRules,
} from '../types/tax';
import { todayIsoDate } from '../utils/format';

export const APP_DATA_VERSION = 1;

/**
 * Official 2027 Married Filing Jointly rules:
 * - Federal: IRS Rev. Proc. 2026-35 (Nov 2026) + OBBBA (P.L. 119-21)
 * - New York State: NY Tax Law § 601(a) (2027 enacted 0.1% lower-bracket cut)
 * - New York City: NY Tax Law § 1304 / § 1304-B resident rates
 */
export function create2027Rules(): TaxYearRules {
  return {
    fedStandardDeduction: 33200,
    fedSeniorAdditional: 1700,
    fedSeniorBonus: 6000,
    fedSeniorBonusPhaseoutStart: 150000,
    fedSeniorBonusPhaseoutRate: 0.06,
    fedOrdinaryBrackets: [
      { upTo: 25600, rate: 0.1 },
      { upTo: 104050, rate: 0.12 },
      { upTo: 218250, rate: 0.22 },
      { upTo: 416650, rate: 0.24 },
      { upTo: 529100, rate: 0.32 },
      { upTo: 793650, rate: 0.35 },
      { upTo: null, rate: 0.37 },
    ],
    fedLtcgBrackets: [
      { upTo: 102100, rate: 0.0 },
      { upTo: 633600, rate: 0.15 },
      { upTo: null, rate: 0.2 },
    ],
    niitRate: 0.038,
    niitThreshold: 250000,
    saltCap: 40804,
    saltPhaseoutStart: 510050,
    saltPhaseoutRate: 0.3,
    saltFloor: 10000,
    charityAgiFloorRate: 0.005,
    capitalLossAnnualLimit: 3000,
    fedSgoCreditCap: 3400,
    fedSafeHarborPriorLowPct: 1.0,
    fedSafeHarborPriorHighPct: 1.1,
    fedSafeHarborHighAgiThreshold: 150000,
    fedSafeHarborCurrentPct: 0.9,
    fedUnderpaymentMinBalance: 1000,
    nyStandardDeduction: 16050,
    nyPensionExclusionPerSpouse: 20000,
    nysBrackets: [
      { upTo: 17150, rate: 0.038 },
      { upTo: 23600, rate: 0.043 },
      { upTo: 27900, rate: 0.0505 },
      { upTo: 161550, rate: 0.053 },
      { upTo: 323200, rate: 0.058 },
      { upTo: 2155350, rate: 0.0685 },
      { upTo: 5000000, rate: 0.0965 },
      { upTo: 25000000, rate: 0.103 },
      { upTo: null, rate: 0.109 },
    ],
    nysRecaptureBands: [
      {
        label: '5.3% Bracket Recapture (NYAGI $107,650–$157,650)',
        agiThreshold: 107650,
        phaseInWidth: 50000,
        targetBracketIndex: 3,
        useBracketLowerBoundAsTThreshold: false,
      },
      {
        label: '5.8% Bracket Recapture (NYAGI $161,550–$211,550)',
        agiThreshold: 161550,
        phaseInWidth: 50000,
        targetBracketIndex: 4,
        useBracketLowerBoundAsTThreshold: true,
      },
      {
        label: '6.85% Bracket Recapture (NYAGI $323,200–$373,200)',
        agiThreshold: 323200,
        phaseInWidth: 50000,
        targetBracketIndex: 5,
        useBracketLowerBoundAsTThreshold: true,
      },
      {
        label: '9.65% Bracket Recapture (NYAGI $2,155,350–$2,205,350)',
        agiThreshold: 2155350,
        phaseInWidth: 50000,
        targetBracketIndex: 6,
        useBracketLowerBoundAsTThreshold: true,
      },
      {
        label: '10.3% Bracket Recapture (NYAGI $5,000,000–$5,050,000)',
        agiThreshold: 5000000,
        phaseInWidth: 50000,
        targetBracketIndex: 7,
        useBracketLowerBoundAsTThreshold: true,
      },
      {
        label: '10.9% Flat Top-Rate Recapture (NYAGI over $25,000,000)',
        agiThreshold: 25000000,
        phaseInWidth: 1,
        targetBracketIndex: 8,
        useBracketLowerBoundAsTThreshold: false,
      },
    ],
    nycBrackets: [
      { upTo: 21600, rate: 0.03078 },
      { upTo: 45000, rate: 0.03762 },
      { upTo: 90000, rate: 0.03819 },
      { upTo: null, rate: 0.03876 },
    ],
    nySafeHarborPriorLowPct: 1.0,
    nySafeHarborPriorHighPct: 1.1,
    nySafeHarborHighAgiThreshold: 150000,
    nySafeHarborCurrentPct: 0.9,
    nyUnderpaymentMinBalance: 300,
  };
}

/**
 * Official 2026 Married Filing Jointly rules:
 * - Federal: IRS Rev. Proc. 2025-32 (Oct 2025) + OBBBA (P.L. 119-21)
 * - New York State: NY Tax Law § 601(a) (2026 enacted rates)
 * - New York City: NY Tax Law § 1304 / § 1304-B resident rates
 */
export function create2026Rules(): TaxYearRules {
  return {
    fedStandardDeduction: 32200,
    fedSeniorAdditional: 1650,
    fedSeniorBonus: 6000,
    fedSeniorBonusPhaseoutStart: 150000,
    fedSeniorBonusPhaseoutRate: 0.06,
    fedOrdinaryBrackets: [
      { upTo: 24800, rate: 0.1 },
      { upTo: 100800, rate: 0.12 },
      { upTo: 211400, rate: 0.22 },
      { upTo: 403550, rate: 0.24 },
      { upTo: 512450, rate: 0.32 },
      { upTo: 768700, rate: 0.35 },
      { upTo: null, rate: 0.37 },
    ],
    fedLtcgBrackets: [
      { upTo: 98900, rate: 0.0 },
      { upTo: 613700, rate: 0.15 },
      { upTo: null, rate: 0.2 },
    ],
    niitRate: 0.038,
    niitThreshold: 250000,
    saltCap: 40400,
    saltPhaseoutStart: 505000,
    saltPhaseoutRate: 0.3,
    saltFloor: 10000,
    charityAgiFloorRate: 0.005,
    capitalLossAnnualLimit: 3000,
    fedSgoCreditCap: 0, // IRC §25F SGO credit begins in tax year 2027
    fedSafeHarborPriorLowPct: 1.0,
    fedSafeHarborPriorHighPct: 1.1,
    fedSafeHarborHighAgiThreshold: 150000,
    fedSafeHarborCurrentPct: 0.9,
    fedUnderpaymentMinBalance: 1000,
    nyStandardDeduction: 16050,
    nyPensionExclusionPerSpouse: 20000,
    nysBrackets: [
      { upTo: 17150, rate: 0.039 },
      { upTo: 23600, rate: 0.044 },
      { upTo: 27900, rate: 0.0515 },
      { upTo: 161550, rate: 0.054 },
      { upTo: 323200, rate: 0.059 },
      { upTo: 2155350, rate: 0.0685 },
      { upTo: 5000000, rate: 0.0965 },
      { upTo: 25000000, rate: 0.103 },
      { upTo: null, rate: 0.109 },
    ],
    nysRecaptureBands: [
      {
        label: '5.4% Bracket Recapture (NYAGI $107,650–$157,650)',
        agiThreshold: 107650,
        phaseInWidth: 50000,
        targetBracketIndex: 3,
        useBracketLowerBoundAsTThreshold: false,
      },
      {
        label: '5.9% Bracket Recapture (NYAGI $161,550–$211,550)',
        agiThreshold: 161550,
        phaseInWidth: 50000,
        targetBracketIndex: 4,
        useBracketLowerBoundAsTThreshold: true,
      },
      {
        label: '6.85% Bracket Recapture (NYAGI $323,200–$373,200)',
        agiThreshold: 323200,
        phaseInWidth: 50000,
        targetBracketIndex: 5,
        useBracketLowerBoundAsTThreshold: true,
      },
      {
        label: '9.65% Bracket Recapture (NYAGI $2,155,350–$2,205,350)',
        agiThreshold: 2155350,
        phaseInWidth: 50000,
        targetBracketIndex: 6,
        useBracketLowerBoundAsTThreshold: true,
      },
      {
        label: '10.3% Bracket Recapture (NYAGI $5,000,000–$5,050,000)',
        agiThreshold: 5000000,
        phaseInWidth: 50000,
        targetBracketIndex: 7,
        useBracketLowerBoundAsTThreshold: true,
      },
      {
        label: '10.9% Flat Top-Rate Recapture (NYAGI over $25,000,000)',
        agiThreshold: 25000000,
        phaseInWidth: 1,
        targetBracketIndex: 8,
        useBracketLowerBoundAsTThreshold: false,
      },
    ],
    nycBrackets: [
      { upTo: 21600, rate: 0.03078 },
      { upTo: 45000, rate: 0.03762 },
      { upTo: 90000, rate: 0.03819 },
      { upTo: null, rate: 0.03876 },
    ],
    nySafeHarborPriorLowPct: 1.0,
    nySafeHarborPriorHighPct: 1.1,
    nySafeHarborHighAgiThreshold: 150000,
    nySafeHarborCurrentPct: 0.9,
    nyUnderpaymentMinBalance: 300,
  };
}

export const RULES_BY_YEAR: Record<number, () => TaxYearRules> = {
  2026: create2026Rules,
  2027: create2027Rules,
};

export const OFFICIAL_RULE_YEARS = [2026, 2027] as const;

export function getOfficialRulesForYear(year: number): {
  rules: TaxYearRules;
  templateYear: number;
  isOfficialExact: boolean;
} {
  const exactFactory = RULES_BY_YEAR[year];
  if (exactFactory) {
    return {
      rules: exactFactory(),
      templateYear: year,
      isOfficialExact: true,
    };
  }
  const candidates = OFFICIAL_RULE_YEARS.filter((y) => y <= year);
  const fallbackYear = candidates.length > 0 ? candidates[candidates.length - 1] : OFFICIAL_RULE_YEARS[0];
  return {
    rules: RULES_BY_YEAR[fallbackYear](),
    templateYear: fallbackYear,
    isOfficialExact: false,
  };
}

export function createQuarterlySchedule(year: number): QuarterlyPaymentRecord[] {
  return [
    {
      quarter: 1,
      dueDateLabel: `April 15, ${year}`,
      fedPaid: false,
      fedActualAmount: 0,
      fedPlannedOverride: null,
      fedPaidDate: '',
      fedConfirmation: '',
      nyPaid: false,
      nyActualStateAmount: 0,
      nyActualCityAmount: 0,
      nyPlannedCombinedOverride: null,
      nyPaidDate: '',
      nyConfirmation: '',
    },
    {
      quarter: 2,
      dueDateLabel: `June 15, ${year}`,
      fedPaid: false,
      fedActualAmount: 0,
      fedPlannedOverride: null,
      fedPaidDate: '',
      fedConfirmation: '',
      nyPaid: false,
      nyActualStateAmount: 0,
      nyActualCityAmount: 0,
      nyPlannedCombinedOverride: null,
      nyPaidDate: '',
      nyConfirmation: '',
    },
    {
      quarter: 3,
      dueDateLabel: `September 15, ${year}`,
      fedPaid: false,
      fedActualAmount: 0,
      fedPlannedOverride: null,
      fedPaidDate: '',
      fedConfirmation: '',
      nyPaid: false,
      nyActualStateAmount: 0,
      nyActualCityAmount: 0,
      nyPlannedCombinedOverride: null,
      nyPaidDate: '',
      nyConfirmation: '',
    },
    {
      quarter: 4,
      dueDateLabel: `January 15, ${year + 1}`,
      fedPaid: false,
      fedActualAmount: 0,
      fedPlannedOverride: null,
      fedPaidDate: '',
      fedConfirmation: '',
      nyPaid: false,
      nyActualStateAmount: 0,
      nyActualCityAmount: 0,
      nyPlannedCombinedOverride: null,
      nyPaidDate: '',
      nyConfirmation: '',
    },
  ];
}

export function createDefaultAccountDirectory(): AccountDirectoryEntry[] {
  return [
    {
      id: 'dir-irs',
      institution: 'IRS Direct Pay (irs.gov)',
      accountName: 'Form 1040-ES Estimated Tax',
      owner: 'Joint (Primary SSN)',
      bucket: 'Tax Payments',
      frequency: 'Quarterly (Apr/Jun/Sep/Jan)',
      notes: 'Always pay under the primary taxpayer listed first on Form 1040.',
    },
    {
      id: 'dir-ny-tax',
      institution: 'NY Online Services (tax.ny.gov)',
      accountName: 'Form IT-2105 Estimated Tax',
      owner: 'Joint',
      bucket: 'Tax Payments',
      frequency: 'Quarterly (Apr/Jun/Sep/Jan)',
      notes: 'Single online payment form where you enter New York State and New York City amounts separately.',
    },
  ];
}

/**
 * Sample illustrative 2027 plan using generic placeholder institutions and round numbers.
 * All numbers are clearly marked as sample data (`isSampleData: true`) for validation & onboarding.
 */
export function createSample2027Plan(): TaxYearPlan {
  return {
    year: 2027,
    isSampleData: true,
    lastUpdated: todayIsoDate(),
    rulesTemplateYear: 2027,
    rulesCustomized: false,
    profile: {
      spouse1Name: 'Spouse 1',
      spouse2Name: 'Spouse 2',
      spouse1Age65Plus: false,
      spouse2Age65Plus: false,
      nycResident: true,
      priorYearFedTax: 70000,
      priorYearFedAgi: 400000,
      priorYearNyTotalTax: 35000,
      priorYearNyAgi: 360000,
    },
    options: {
      advancedInvestmentMode: false,
      enableNiit: false,
      enableSaltPhaseout: true,
      enableCharityFloor: false,
      enableNyRecapture: true,
      federalDeductionMode: 'auto',
      federalDeductionOverride: 56000,
      saltInputMode: 'auto_from_ny',
      manualSaltPaid: 40000,
    },
    rules: create2027Rules(),
    bucket1: {
      pensions: [
        {
          id: 'pen-1',
          owner: 'spouse1',
          label: 'Pension 1 (Sample)',
          annualGross: 50000,
          nyTreatment: 'private_20k',
          fedWithholding: 2000,
          nyWithholding: 0,
        },
        {
          id: 'pen-2',
          owner: 'spouse2',
          label: 'Pension 2 (Sample)',
          annualGross: 50000,
          nyTreatment: 'private_20k',
          fedWithholding: 2000,
          nyWithholding: 0,
        },
      ],
      socialSecurity: [],
      rmds: [],
      investmentAccounts: [
        {
          id: 'inv-brok-div',
          institution: 'Primary Brokerage',
          label: 'Brokerage Dividends (Sample)',
          category: 'brokerage',
          plannedAnnual: 160000,
          actualOverride: null,
          qualifiedPortion: 90000,
          usTreasuryPortion: 0,
          muniExemptPortion: 0,
        },
        {
          id: 'inv-brok-cd',
          institution: 'Primary Brokerage',
          label: 'Brokerage CDs Interest (Sample)',
          category: 'cd',
          plannedAnnual: 35000,
          actualOverride: null,
          qualifiedPortion: 0,
          usTreasuryPortion: 0,
          muniExemptPortion: 0,
        },
        {
          id: 'inv-bank-a',
          institution: 'Bank A',
          label: 'Checking & Savings Interest (Sample)',
          category: 'bank',
          plannedAnnual: 10000,
          actualOverride: null,
          qualifiedPortion: 0,
          usTreasuryPortion: 0,
          muniExemptPortion: 0,
        },
        {
          id: 'inv-bank-b',
          institution: 'Bank B',
          label: 'CD & Bank Interest (Sample)',
          category: 'cd',
          plannedAnnual: 20000,
          actualOverride: null,
          qualifiedPortion: 0,
          usTreasuryPortion: 0,
          muniExemptPortion: 0,
        },
      ],
      otherItems: [
        {
          id: 'oth-1',
          label: 'One-Off Payout (Sample)',
          category: 'deferred_comp',
          isEstimate: false,
          amount: 1000,
          longTerm: false,
          fedWithholding: 150,
          nyWithholding: 100,
          quarter: 1,
          notes: 'Small one-off item added when received.',
        },
      ],
      capitalLossCarryforward: 0,
    },
    deductions: {
      charitableCash: 15000,
      propertyTaxes: 0,
      mortgageInterest: 0,
      otherItemized: 0,
      fedSgoCredit: 0,
      fedOtherCredits: 0,
      nyCredits: 0,
    },
    bucket2Withdrawals: [],
    quarterlyPayments: createQuarterlySchedule(2027),
  };
}

export function createBlankPlan(year: number): TaxYearPlan {
  const official = getOfficialRulesForYear(year);
  return {
    year,
    isSampleData: false,
    lastUpdated: todayIsoDate(),
    rulesTemplateYear: official.templateYear,
    rulesCustomized: false,
    profile: {
      spouse1Name: '',
      spouse2Name: '',
      spouse1Age65Plus: false,
      spouse2Age65Plus: false,
      nycResident: true,
      priorYearFedTax: 0,
      priorYearFedAgi: 0,
      priorYearNyTotalTax: 0,
      priorYearNyAgi: 0,
    },
    options: {
      advancedInvestmentMode: false,
      enableNiit: false,
      enableSaltPhaseout: true,
      enableCharityFloor: false,
      enableNyRecapture: true,
      federalDeductionMode: 'auto',
      federalDeductionOverride: 0,
      saltInputMode: 'auto_from_ny',
      manualSaltPaid: 0,
    },
    rules: official.rules,
    bucket1: {
      pensions: [
        {
          id: 'pen-1',
          owner: 'spouse1',
          label: '',
          annualGross: 0,
          nyTreatment: 'private_20k',
          fedWithholding: 0,
          nyWithholding: 0,
        },
        {
          id: 'pen-2',
          owner: 'spouse2',
          label: '',
          annualGross: 0,
          nyTreatment: 'private_20k',
          fedWithholding: 0,
          nyWithholding: 0,
        },
      ],
      socialSecurity: [],
      rmds: [],
      investmentAccounts: [
        {
          id: 'inv-brok',
          institution: '',
          label: '',
          category: 'brokerage',
          plannedAnnual: 0,
          actualOverride: null,
          qualifiedPortion: 0,
          usTreasuryPortion: 0,
          muniExemptPortion: 0,
        },
        {
          id: 'inv-bank-a',
          institution: '',
          label: '',
          category: 'bank',
          plannedAnnual: 0,
          actualOverride: null,
          qualifiedPortion: 0,
          usTreasuryPortion: 0,
          muniExemptPortion: 0,
        },
        {
          id: 'inv-bank-b',
          institution: '',
          label: '',
          category: 'cd',
          plannedAnnual: 0,
          actualOverride: null,
          qualifiedPortion: 0,
          usTreasuryPortion: 0,
          muniExemptPortion: 0,
        },
      ],
      otherItems: [],
      capitalLossCarryforward: 0,
    },
    deductions: {
      charitableCash: 0,
      propertyTaxes: 0,
      mortgageInterest: 0,
      otherItemized: 0,
      fedSgoCredit: 0,
      fedOtherCredits: 0,
      nyCredits: 0,
    },
    bucket2Withdrawals: [],
    quarterlyPayments: createQuarterlySchedule(year),
  };
}

export function rolloverToNextYear(
  currentPlan: TaxYearPlan,
  priorYearFedTax: number,
  priorYearFedAgi: number,
  priorYearNyTotalTax: number,
  priorYearNyAgi: number,
  capitalLossCarryforwardOut: number
): TaxYearPlan {
  const nextYear = currentPlan.year + 1;
  const official = getOfficialRulesForYear(nextYear);
  const useOfficial = official.isOfficialExact || !currentPlan.rulesCustomized;
  return {
    ...structuredClone(currentPlan),
    year: nextYear,
    isSampleData: false,
    lastUpdated: todayIsoDate(),
    rules: useOfficial ? official.rules : structuredClone(currentPlan.rules),
    rulesTemplateYear: official.isOfficialExact
      ? nextYear
      : currentPlan.rulesCustomized
        ? currentPlan.rulesTemplateYear ?? official.templateYear
        : official.templateYear,
    rulesCustomized: official.isOfficialExact ? false : Boolean(currentPlan.rulesCustomized),
    profile: {
      ...currentPlan.profile,
      priorYearFedTax: Math.round(priorYearFedTax),
      priorYearFedAgi: Math.round(priorYearFedAgi),
      priorYearNyTotalTax: Math.round(priorYearNyTotalTax),
      priorYearNyAgi: Math.round(priorYearNyAgi),
    },
    bucket1: {
      ...structuredClone(currentPlan.bucket1),
      // Keep steady Bucket 1 pensions, SS, RMDs, and planned brokerage estimates; clear actual overrides and one-off edge items
      investmentAccounts: currentPlan.bucket1.investmentAccounts.map((acc) => ({
        ...acc,
        actualOverride: null,
      })),
      otherItems: [],
      capitalLossCarryforward: Math.round(capitalLossCarryforwardOut),
    },
    bucket2Withdrawals: [],
    quarterlyPayments: createQuarterlySchedule(nextYear),
  };
}

/**
 * Clones an existing year's user entries (income, deductions, IRA withdrawals, and
 * quarterly payment records) into a validation year using that target year's official
 * tax brackets/rules and updated quarterly due date labels.
 */
export function createValidationYearCopy(
  sourcePlan: TaxYearPlan,
  targetYear: number
): TaxYearPlan {
  const cloned = structuredClone(sourcePlan);
  const official = getOfficialRulesForYear(targetYear);
  const targetSchedule = createQuarterlySchedule(targetYear);

  return {
    ...cloned,
    year: targetYear,
    isSampleData: false,
    lastUpdated: todayIsoDate(),
    rules: official.rules,
    rulesTemplateYear: official.templateYear,
    rulesCustomized: false,
    quarterlyPayments: targetSchedule.map((defaultQ) => {
      const existing = cloned.quarterlyPayments.find((q) => q.quarter === defaultQ.quarter);
      if (!existing) return defaultQ;
      return {
        ...defaultQ,
        ...existing,
        quarter: defaultQ.quarter,
        dueDateLabel: defaultQ.dueDateLabel,
      };
    }),
  };
}

const LEGACY_SAMPLE_DIRECTORY_INSTITUTIONS: Record<string, string> = {
  'dir-pension-1': 'Pension Administrator 1',
  'dir-pension-2': 'Pension Administrator 2',
  'dir-brok': 'Primary Brokerage',
  'dir-bank-a': 'Bank A',
  'dir-bank-b': 'Bank B',
  'dir-ira': 'Primary Brokerage',
};

/**
 * Removes untouched v1.0.0 placeholder rows from the Account Directory while preserving
 * universal tax portals (dir-irs, dir-ny-tax), custom user rows, and any row whose
 * institution the user already edited.
 */
export function stripUneditedLegacySampleDirectoryRows(
  rows: AccountDirectoryEntry[]
): AccountDirectoryEntry[] {
  return rows.filter((entry) => LEGACY_SAMPLE_DIRECTORY_INSTITUTIONS[entry.id] !== entry.institution);
}

export function createInitialAppData(): AppData {
  return {
    version: APP_DATA_VERSION,
    activeYear: 2027,
    textScale: 'standard',
    years: {
      2027: createBlankPlan(2027),
    },
    accountDirectory: createDefaultAccountDirectory(),
  };
}
