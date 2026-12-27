export type SpouseKey = 'spouse1' | 'spouse2';
export type QuarterNumber = 1 | 2 | 3 | 4;

export interface TaxBracket {
  upTo: number | null; // null means no upper limit
  rate: number; // decimal, e.g. 0.24 for 24%
}

export interface NyRecaptureBand {
  label: string;
  agiThreshold: number;
  phaseInWidth: number;
  targetBracketIndex: number; // index into nyBrackets
  useBracketLowerBoundAsTThreshold: boolean;
}

export interface TaxYearRules {
  fedStandardDeduction: number;
  fedSeniorAdditional: number; // per qualifying spouse 65+
  fedSeniorBonus: number; // OBBBA extra senior deduction per spouse 65+ (2025-2028)
  fedSeniorBonusPhaseoutStart: number;
  fedSeniorBonusPhaseoutRate: number;
  fedOrdinaryBrackets: TaxBracket[];
  fedLtcgBrackets: TaxBracket[];
  niitRate: number;
  niitThreshold: number;
  saltCap: number;
  saltPhaseoutStart: number;
  saltPhaseoutRate: number;
  saltFloor: number;
  charityAgiFloorRate: number;
  capitalLossAnnualLimit: number;
  fedSgoCreditCap: number;
  fedSafeHarborPriorLowPct: number;
  fedSafeHarborPriorHighPct: number;
  fedSafeHarborHighAgiThreshold: number;
  fedSafeHarborCurrentPct: number;
  fedUnderpaymentMinBalance: number;
  nyStandardDeduction: number;
  nyPensionExclusionPerSpouse: number;
  nysBrackets: TaxBracket[];
  nysRecaptureBands: NyRecaptureBand[];
  nycBrackets: TaxBracket[];
  nySafeHarborPriorLowPct: number;
  nySafeHarborPriorHighPct: number;
  nySafeHarborHighAgiThreshold: number;
  nySafeHarborCurrentPct: number;
  nyUnderpaymentMinBalance: number;
}

export interface TaxpayerProfile {
  spouse1Name: string;
  spouse2Name: string;
  spouse1Age65Plus: boolean;
  spouse2Age65Plus: boolean;
  nycResident: boolean;
  priorYearFedTax: number;
  priorYearFedAgi: number;
  priorYearNyTotalTax: number;
  priorYearNyAgi: number;
}

export interface TaxEngineOptions {
  advancedInvestmentMode: boolean; // false = treat all dividends/gains as ordinary income (simple mode)
  enableNiit: boolean;
  enableSaltPhaseout: boolean;
  enableCharityFloor: boolean;
  enableNyRecapture: boolean;
  federalDeductionMode: 'auto' | 'fixed';
  federalDeductionOverride: number;
  saltInputMode: 'auto_from_ny' | 'manual';
  manualSaltPaid: number;
}

export type PensionNyTreatment = 'private_20k' | 'gov_exempt' | 'fully_taxable';

export interface PensionEntry {
  id: string;
  owner: SpouseKey;
  label: string;
  annualGross: number;
  nyTreatment: PensionNyTreatment;
  fedWithholding: number;
  nyWithholding: number;
}

export interface SocialSecurityEntry {
  id: string;
  owner: SpouseKey;
  label: string;
  annualGross: number;
  fedWithholding: number;
}

export interface RmdEntry {
  id: string;
  owner: SpouseKey;
  label: string;
  annualGross: number;
  fedWithholding: number;
  nyWithholding: number;
}

export type InvestmentCategory = 'brokerage' | 'bank' | 'cd';

export interface InvestmentAccountEntry {
  id: string;
  institution: string;
  label: string;
  category: InvestmentCategory;
  plannedAnnual: number;
  actualOverride: number | null;
  qualifiedPortion: number; // used only when advancedInvestmentMode is true
  usTreasuryPortion: number; // exempt from NYS/NYC
  muniExemptPortion: number; // exempt from Federal (and simplified NY note)
}

export type OtherItemCategory =
  | 'other_ordinary'
  | 'capital_gain_loss'
  | 'deferred_comp'
  | 'life_insurance_gain';

export interface OtherIncomeItem {
  id: string;
  label: string;
  category: OtherItemCategory;
  isEstimate?: boolean;
  amount: number; // may be negative for capital losses
  longTerm: boolean; // used for capital_gain_loss when advancedInvestmentMode is true
  fedWithholding: number;
  nyWithholding: number;
  quarter: QuarterNumber;
  notes: string;
}

export interface DeductionsData {
  charitableCash: number;
  propertyTaxes: number;
  mortgageInterest: number;
  otherItemized: number;
  fedSgoCredit: number;
  fedOtherCredits: number;
  nyCredits: number;
}

export interface Bucket2Withdrawal {
  id: string;
  date: string; // YYYY-MM-DD
  quarter: QuarterNumber;
  owner: SpouseKey;
  accountLabel: string;
  grossAmount: number;
  fedWithholding: number;
  nyWithholding: number;
  notes: string;
}

export interface QuarterlyPaymentRecord {
  quarter: QuarterNumber;
  dueDateLabel: string;
  fedPaid: boolean;
  fedActualAmount: number;
  fedPlannedOverride?: number | null;
  fedPaidDate: string;
  fedConfirmation: string;
  nyPaid: boolean;
  nyActualStateAmount: number;
  nyActualCityAmount: number;
  nyPlannedCombinedOverride?: number | null;
  nyPaidDate: string;
  nyConfirmation: string;
}

export interface AccountDirectoryEntry {
  id: string;
  institution: string;
  accountName: string;
  owner: string;
  bucket: 'Bucket 1' | 'Bucket 2' | 'Tax Payments';
  frequency: string;
  notes: string;
}

export interface TaxYearPlan {
  year: number;
  isSampleData: boolean;
  lastUpdated: string;
  rulesTemplateYear?: number;
  rulesCustomized?: boolean;
  profile: TaxpayerProfile;
  options: TaxEngineOptions;
  rules: TaxYearRules;
  bucket1: {
    pensions: PensionEntry[];
    socialSecurity: SocialSecurityEntry[];
    rmds: RmdEntry[];
    investmentAccounts: InvestmentAccountEntry[];
    otherItems: OtherIncomeItem[];
    capitalLossCarryforward: number; // positive number representing prior-year unused capital loss
  };
  deductions: DeductionsData;
  bucket2Withdrawals: Bucket2Withdrawal[];
  quarterlyPayments: QuarterlyPaymentRecord[];
}

export interface AppData {
  version: number;
  activeYear: number;
  textScale: 'standard' | 'large';
  years: Record<number, TaxYearPlan>;
  accountDirectory: AccountDirectoryEntry[];
}

export interface BracketSlice {
  from: number;
  to: number | null;
  rate: number;
  taxableAmount: number;
  taxAmount: number;
}

export interface SafeHarborResult {
  priorYearThresholdPct: number;
  priorYearTarget: number;
  currentYearTarget: number;
  requiredTarget: number; // lesser of prior-year target and 90% current-year target (when prior year tax > 0)
  minBalanceException: number;
  totalProjectedPayments: number; // withholding + actual paid quarterly
  totalWithholdingOnly: number;
  isProtectedByWithholdingOnly: boolean;
  isProtected: boolean;
  shortfallToSafeHarbor: number;
  targetBasis: 'prior_year' | 'current_year' | 'de_minimis';
}

export interface QuarterlyRecommendation {
  quarter: QuarterNumber;
  dueDateLabel: string;
  fedPaid: boolean;
  nyPaid: boolean;
  fedIsCustomPlanned: boolean;
  nyIsCustomPlanned: boolean;
  fedRecommended: number;
  fedActual: number;
  nysRecommended: number;
  nycRecommended: number;
  nyCombinedRecommended: number;
  nyActualState: number;
  nyActualCity: number;
  nyActualCombined: number;
  fedBaselineBucket1: number;
  nysBaselineBucket1: number;
  nycBaselineBucket1: number;
}

export interface TaxCalculationResult {
  // Income totals
  pensionGross: number;
  socialSecurityGross: number;
  socialSecurityTaxableFed: number;
  rmdGross: number;
  investmentGrossPlannedOrActual: number;
  investmentTaxableFed: number;
  investmentQualifiedDivs: number;
  investmentUsTreasury: number;
  investmentMuniExempt: number;
  otherOrdinaryTotal: number;
  netCapitalGainLossRaw: number;
  netCapitalGainLossAfterCarryforward: number;
  capitalGainLossOnReturn: number; // capped at -$3,000 loss
  capitalLossCarryforwardOut: number;
  bucket1GrossFedIncome: number;
  bucket2IraGross: number;
  federalAgi: number;
  magi: number;

  // NY additions / subtractions
  nySpouse1PensionEligible: number;
  nySpouse1PensionExcluded: number;
  nySpouse2PensionEligible: number;
  nySpouse2PensionExcluded: number;
  nyGovExemptPension: number;
  nySocialSecurityExcluded: number;
  nyUsTreasuryExcluded: number;
  nyTotalSubtractions: number;
  nyAgi: number;
  nyDeductionUsed: number;
  nyTaxableIncome: number;
  nysBaseProgressiveTax: number;
  nysRecaptureTax: number;
  nysTaxBeforeCredits: number;
  nyCreditsApplied: number;
  nysTax: number;
  nycTax: number;
  nyTotalTax: number;
  nysMarginalRate: number;
  nycMarginalRate: number;
  nysBracketBreakdown: BracketSlice[];
  nycBracketBreakdown: BracketSlice[];
  nyRecaptureActiveLabel: string | null;

  // Federal deductions & tax
  fedStandardDeductionBase: number;
  fedStandardDeductionTotal: number; // base + age 65+ traditional addition
  obbbaSeniorBonusDeduction: number;
  saltEligible: number;
  effectiveSaltCap: number;
  saltPhaseoutReduction: number;
  saltDeductible: number;
  charitableDeductible: number;
  fedItemizedTotal: number;
  deductionMethodUsed: 'standard' | 'itemized' | 'fixed';
  fedDeductionUsed: number;
  fedTaxableIncome: number;
  fedOrdinaryTaxableIncome: number;
  fedPreferentialIncome: number;
  fedOrdinaryTax: number;
  fedPreferentialTax: number;
  niitBase: number;
  niitTax: number;
  fedTaxBeforeCredits: number;
  fedSgoCreditApplied: number;
  fedOtherCreditsApplied: number;
  fedTotalCreditsApplied: number;
  fedTotalTax: number;
  fedMarginalRate: number;
  fedEffectiveRate: number;
  combinedEffectiveRate: number;
  totalTaxAllJurisdictions: number;
  fedBracketBreakdown: BracketSlice[];
  fedHeadroomToNextBracket: number | null;
  fedNextBracketRate: number | null;
  headroomToSaltPhaseout: number | null; // positive if below start, negative if inside/above

  // Bucket 1 vs Bucket 2 split
  bucket1FedTax: number;
  bucket1NysTax: number;
  bucket1NycTax: number;
  bucket2IncrementalFedTax: number;
  bucket2IncrementalNysTax: number;
  bucket2IncrementalNycTax: number;

  // Withholdings & Payments
  bucket1FedWithholding: number;
  bucket1NyWithholding: number;
  bucket2FedWithholding: number;
  bucket2NyWithholding: number;
  pensionFedWithholding: number;
  pensionNyWithholding: number;
  nonPensionFedWithholding: number;
  nonPensionNyWithholding: number;
  totalFedWithholding: number;
  totalNyWithholding: number;
  fedQuarterlyPaidTotal: number;
  nyQuarterlyStatePaidTotal: number;
  nyQuarterlyCityPaidTotal: number;
  nyQuarterlyCombinedPaidTotal: number;
  fedTotalPaidAndWithheld: number;
  nyTotalPaidAndWithheld: number;
  fedPaidPct: number;
  nyPaidPct: number;
  fedUnpaidPct: number;
  nyUnpaidPct: number;
  totalPaidAndWithheld: number;

  // Remaining Balances
  fedRemainingToPay: number;
  nysRemainingToPay: number;
  nycRemainingToPay: number;
  nyCombinedRemainingToPay: number;
  totalRemainingToPay: number;

  // Safe Harbor
  fedSafeHarbor: SafeHarborResult;
  nySafeHarbor: SafeHarborResult;

  // Quarterly schedule
  fedBaselineQuarterly: number;
  nysBaselineQuarterly: number;
  nycBaselineQuarterly: number;
  fedQuarterlyScheduledTotal: number;
  nyQuarterlyScheduledTotal: number;
  fedProjectedUnpaidAfterSchedule: number;
  nyProjectedUnpaidAfterSchedule: number;
  fedProjectedUnpaidPctAfterSchedule: number;
  nyProjectedUnpaidPctAfterSchedule: number;
  fedNeededFor90Pct: number;
  nyNeededFor90Pct: number;
  fedNeededFor90PctAfterCustom: number;
  nyNeededFor90PctAfterCustom: number;
  quarterlyPlan: QuarterlyRecommendation[];
}

export interface IraWithdrawalRecommendation {
  mode: 'from_net' | 'from_gross';
  owner: SpouseKey;
  grossWithdrawal: number;
  targetNetCash: number;
  netCashAfterTax: number;
  incrementalFedTax: number;
  incrementalNysTax: number;
  incrementalNycTax: number;
  incrementalNyTotalTax: number;
  totalIncrementalTax: number;
  fedWithholdingExact: number;
  nyWithholdingExact: number;
  fedPctExact: number;
  nyPctExact: number;
  // Practical whole-percent option for brokerage withdrawal screen
  fedPctWhole: number;
  nyPctWhole: number;
  fedWithholdingWhole: number;
  nyWithholdingWhole: number;
  netCashWithWholePct: number;
  wholePctVarianceFromExact: number;
  // Breakdown & insights
  effectiveTaxRateOnWithdrawal: number;
  nyPensionExclusionUsedByThisWithdrawal: number;
  fedBracketSlices: Array<{ rate: number; amount: number; tax: number }>;
  beforeFedAgi: number;
  afterFedAgi: number;
  beforeFedTaxable: number;
  afterFedTaxable: number;
  beforeFedMarginalRate: number;
  afterFedMarginalRate: number;
  beforeSaltCap: number;
  afterSaltCap: number;
  saltDeductionLost: number;
  beforeFedDeduction: number;
  afterFedDeduction: number;
  fedDeductionDelta: number;
  beforeSaltDeductible: number;
  afterSaltDeductible: number;
  saltDeductibleDelta: number;
  beforeNiitTax: number;
  afterNiitTax: number;
  beforeNysRecapture: number;
  afterNysRecapture: number;
  warnings: string[];
}
