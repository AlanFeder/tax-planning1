import type {
  AccountDirectoryEntry,
  AppData,
  Bucket2Withdrawal,
  InvestmentAccountEntry,
  OtherIncomeItem,
  PensionEntry,
  QuarterlyPaymentRecord,
  RmdEntry,
  SocialSecurityEntry,
  TaxYearPlan,
} from '../types/tax';
import {
  APP_DATA_VERSION,
  createBlankPlan,
  createDefaultAccountDirectory,
  getOfficialRulesForYear,
} from '../engine/defaults';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function mergeArray<T extends object>(items: unknown, fallbackFactory: (raw: Record<string, unknown>) => T): T[] {
  if (!Array.isArray(items)) return [];
  return items.filter(isRecord).map((raw) => fallbackFactory(raw));
}

function migrateYearPlan(year: number, rawPlan: Record<string, unknown>): TaxYearPlan {
  const base = createBlankPlan(year);
  const rawProfile = isRecord(rawPlan.profile) ? rawPlan.profile : {};
  const rawOptions = isRecord(rawPlan.options) ? rawPlan.options : {};
  const rawRules = isRecord(rawPlan.rules) ? rawPlan.rules : {};
  const rawBucket1 = isRecord(rawPlan.bucket1) ? rawPlan.bucket1 : {};
  const rawDeductions = isRecord(rawPlan.deductions) ? rawPlan.deductions : {};

  const pensions = Array.isArray(rawBucket1.pensions)
    ? mergeArray<PensionEntry>(rawBucket1.pensions, (r) => ({
        id: typeof r.id === 'string' ? r.id : `pen-${Math.random().toString(36).slice(2, 7)}`,
        owner: r.owner === 'spouse2' ? 'spouse2' : 'spouse1',
        label: typeof r.label === 'string' ? r.label : 'Pension',
        annualGross: typeof r.annualGross === 'number' ? r.annualGross : 0,
        nyTreatment:
          r.nyTreatment === 'gov_exempt' || r.nyTreatment === 'fully_taxable'
            ? r.nyTreatment
            : 'private_20k',
        fedWithholding: typeof r.fedWithholding === 'number' ? r.fedWithholding : 0,
        nyWithholding: typeof r.nyWithholding === 'number' ? r.nyWithholding : 0,
      }))
    : base.bucket1.pensions;

  const socialSecurity = mergeArray<SocialSecurityEntry>(rawBucket1.socialSecurity, (r) => ({
    id: typeof r.id === 'string' ? r.id : `ss-${Math.random().toString(36).slice(2, 7)}`,
    owner: r.owner === 'spouse2' ? 'spouse2' : 'spouse1',
    label: typeof r.label === 'string' ? r.label : 'Social Security',
    annualGross: typeof r.annualGross === 'number' ? r.annualGross : 0,
    fedWithholding: typeof r.fedWithholding === 'number' ? r.fedWithholding : 0,
  }));

  const rmds = mergeArray<RmdEntry>(rawBucket1.rmds, (r) => ({
    id: typeof r.id === 'string' ? r.id : `rmd-${Math.random().toString(36).slice(2, 7)}`,
    owner: r.owner === 'spouse2' ? 'spouse2' : 'spouse1',
    label: typeof r.label === 'string' ? r.label : 'RMD',
    annualGross: typeof r.annualGross === 'number' ? r.annualGross : 0,
    fedWithholding: typeof r.fedWithholding === 'number' ? r.fedWithholding : 0,
    nyWithholding: typeof r.nyWithholding === 'number' ? r.nyWithholding : 0,
  }));

  const investmentAccounts = Array.isArray(rawBucket1.investmentAccounts)
    ? mergeArray<InvestmentAccountEntry>(rawBucket1.investmentAccounts, (r) => ({
        id: typeof r.id === 'string' ? r.id : `inv-${Math.random().toString(36).slice(2, 7)}`,
        institution: typeof r.institution === 'string' ? r.institution : '',
        label: typeof r.label === 'string' ? r.label : 'Account',
        category:
          r.category === 'brokerage' || r.category === 'cd' || r.category === 'bank'
            ? r.category
            : 'bank',
        plannedAnnual: typeof r.plannedAnnual === 'number' ? r.plannedAnnual : 0,
        actualOverride: typeof r.actualOverride === 'number' ? r.actualOverride : null,
        qualifiedPortion: typeof r.qualifiedPortion === 'number' ? r.qualifiedPortion : 0,
        usTreasuryPortion: typeof r.usTreasuryPortion === 'number' ? r.usTreasuryPortion : 0,
        muniExemptPortion: typeof r.muniExemptPortion === 'number' ? r.muniExemptPortion : 0,
      }))
    : base.bucket1.investmentAccounts;

  const otherItems = mergeArray<OtherIncomeItem>(rawBucket1.otherItems, (r) => ({
    id: typeof r.id === 'string' ? r.id : `oth-${Math.random().toString(36).slice(2, 7)}`,
    label: typeof r.label === 'string' ? r.label : 'Item',
    category:
      r.category === 'capital_gain_loss' ||
      r.category === 'deferred_comp' ||
      r.category === 'life_insurance_gain'
        ? r.category
        : 'other_ordinary',
    isEstimate: typeof r.isEstimate === 'boolean' ? r.isEstimate : false,
    amount: typeof r.amount === 'number' ? r.amount : 0,
    longTerm: typeof r.longTerm === 'boolean' ? r.longTerm : true,
    fedWithholding: typeof r.fedWithholding === 'number' ? r.fedWithholding : 0,
    nyWithholding: typeof r.nyWithholding === 'number' ? r.nyWithholding : 0,
    quarter: r.quarter === 2 || r.quarter === 3 || r.quarter === 4 ? r.quarter : 1,
    notes: typeof r.notes === 'string' ? r.notes : '',
  }));

  const bucket2Withdrawals = mergeArray<Bucket2Withdrawal>(rawPlan.bucket2Withdrawals, (r) => ({
    id: typeof r.id === 'string' ? r.id : `ira-${Math.random().toString(36).slice(2, 7)}`,
    date: typeof r.date === 'string' ? r.date : '',
    quarter: r.quarter === 2 || r.quarter === 3 || r.quarter === 4 ? r.quarter : 1,
    owner: r.owner === 'spouse2' ? 'spouse2' : 'spouse1',
    accountLabel: typeof r.accountLabel === 'string' ? r.accountLabel : 'Traditional IRA',
    grossAmount: typeof r.grossAmount === 'number' ? r.grossAmount : 0,
    fedWithholding: typeof r.fedWithholding === 'number' ? r.fedWithholding : 0,
    nyWithholding: typeof r.nyWithholding === 'number' ? r.nyWithholding : 0,
    notes: typeof r.notes === 'string' ? r.notes : '',
  }));

  const rawQuarters = Array.isArray(rawPlan.quarterlyPayments)
    ? rawPlan.quarterlyPayments.filter(isRecord)
    : [];
  const quarterlyPayments: QuarterlyPaymentRecord[] = base.quarterlyPayments.map((defaultQ) => {
    const match = rawQuarters.find((q) => q.quarter === defaultQ.quarter);
    if (!match) return defaultQ;
    return {
      ...defaultQ,
      ...match,
      quarter: defaultQ.quarter,
      fedPlannedOverride:
        typeof match.fedPlannedOverride === 'number' && Number.isFinite(match.fedPlannedOverride)
          ? Math.max(0, match.fedPlannedOverride)
          : null,
      nyPlannedCombinedOverride:
        typeof match.nyPlannedCombinedOverride === 'number' &&
        Number.isFinite(match.nyPlannedCombinedOverride)
          ? Math.max(0, match.nyPlannedCombinedOverride)
          : null,
    };
  });

  const official = getOfficialRulesForYear(year);
  const rawCustomized =
    typeof rawPlan.rulesCustomized === 'boolean' ? rawPlan.rulesCustomized : false;
  const rawTemplateYear =
    typeof rawPlan.rulesTemplateYear === 'number' ? rawPlan.rulesTemplateYear : undefined;
  const shouldAutoUpgradeRules =
    official.isOfficialExact &&
    !rawCustomized &&
    rawTemplateYear !== undefined &&
    rawTemplateYear !== year;

  const resolvedRules: TaxYearPlan['rules'] = shouldAutoUpgradeRules
    ? official.rules
    : {
        ...base.rules,
        ...rawRules,
        fedOrdinaryBrackets: Array.isArray(rawRules.fedOrdinaryBrackets)
          ? (rawRules.fedOrdinaryBrackets as TaxYearPlan['rules']['fedOrdinaryBrackets'])
          : base.rules.fedOrdinaryBrackets,
        fedLtcgBrackets: Array.isArray(rawRules.fedLtcgBrackets)
          ? (rawRules.fedLtcgBrackets as TaxYearPlan['rules']['fedLtcgBrackets'])
          : base.rules.fedLtcgBrackets,
        nysBrackets: Array.isArray(rawRules.nysBrackets)
          ? (rawRules.nysBrackets as TaxYearPlan['rules']['nysBrackets'])
          : base.rules.nysBrackets,
        nysRecaptureBands: Array.isArray(rawRules.nysRecaptureBands)
          ? (rawRules.nysRecaptureBands as TaxYearPlan['rules']['nysRecaptureBands'])
          : base.rules.nysRecaptureBands,
        nycBrackets: Array.isArray(rawRules.nycBrackets)
          ? (rawRules.nycBrackets as TaxYearPlan['rules']['nycBrackets'])
          : base.rules.nycBrackets,
      };

  return {
    ...base,
    year,
    isSampleData: typeof rawPlan.isSampleData === 'boolean' ? rawPlan.isSampleData : false,
    lastUpdated: typeof rawPlan.lastUpdated === 'string' ? rawPlan.lastUpdated : base.lastUpdated,
    rulesTemplateYear: shouldAutoUpgradeRules ? year : (rawTemplateYear ?? official.templateYear),
    rulesCustomized: shouldAutoUpgradeRules ? false : rawCustomized,
    profile: { ...base.profile, ...rawProfile } as TaxYearPlan['profile'],
    options: { ...base.options, ...rawOptions } as TaxYearPlan['options'],
    rules: resolvedRules,
    bucket1: {
      pensions,
      socialSecurity,
      rmds,
      investmentAccounts,
      otherItems,
      capitalLossCarryforward:
        typeof rawBucket1.capitalLossCarryforward === 'number'
          ? rawBucket1.capitalLossCarryforward
          : 0,
    },
    deductions: { ...base.deductions, ...rawDeductions } as TaxYearPlan['deductions'],
    bucket2Withdrawals,
    quarterlyPayments,
  };
}

/**
 * Forward-compatible migration for saved AppData files and .taxbackup restores.
 * Merges older/partial saves onto current defaults so future app upgrades preserve
 * 100% of existing user values while filling in any newly introduced fields.
 */
export function migrateAppData(raw: unknown): AppData | null {
  if (!isRecord(raw) || !isRecord(raw.years)) {
    return null;
  }

  const migratedYears: Record<number, TaxYearPlan> = {};
  for (const [key, value] of Object.entries(raw.years)) {
    const yearNum = Number(key);
    if (!Number.isInteger(yearNum) || yearNum < 2000 || yearNum > 2100 || !isRecord(value)) {
      continue;
    }
    migratedYears[yearNum] = migrateYearPlan(yearNum, value);
  }

  const yearKeys = Object.keys(migratedYears).map(Number).sort((a, b) => b - a);
  if (yearKeys.length === 0) {
    return null;
  }

  const requestedActive = typeof raw.activeYear === 'number' ? raw.activeYear : yearKeys[0];
  const activeYear = migratedYears[requestedActive] ? requestedActive : yearKeys[0];

  const accountDirectory: AccountDirectoryEntry[] = Array.isArray(raw.accountDirectory)
    ? mergeArray<AccountDirectoryEntry>(raw.accountDirectory, (r) => ({
        id: typeof r.id === 'string' ? r.id : `dir-${Math.random().toString(36).slice(2, 7)}`,
        institution: typeof r.institution === 'string' ? r.institution : '',
        accountName: typeof r.accountName === 'string' ? r.accountName : 'Account',
        owner: typeof r.owner === 'string' ? r.owner : 'Joint',
        bucket:
          r.bucket === 'Bucket 2' || r.bucket === 'Tax Payments' ? r.bucket : 'Bucket 1',
        frequency: typeof r.frequency === 'string' ? r.frequency : 'Annual',
        notes: typeof r.notes === 'string' ? r.notes : '',
      }))
    : createDefaultAccountDirectory();

  return {
    version: APP_DATA_VERSION,
    activeYear,
    textScale: raw.textScale === 'large' ? 'large' : 'standard',
    years: migratedYears,
    accountDirectory,
  };
}
