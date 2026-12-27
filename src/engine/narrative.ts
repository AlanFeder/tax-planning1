import type { TaxCalculationResult, TaxYearPlan } from '../types/tax';
import { formatCurrency, formatPercent } from '../utils/format';

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTaxPlanToCsv(plan: TaxYearPlan, calc: TaxCalculationResult): string {
  const s1 = plan.profile.spouse1Name.trim() || 'Spouse 1';
  const s2 = plan.profile.spouse2Name.trim() || 'Spouse 2';
  const rows: Array<Array<string | number>> = [
    ['Family Tax Planner Summary', `${plan.year}`],
    ['Generated (Local Offline)', new Date().toISOString().slice(0, 10)],
    ['Filing Status', 'Married Filing Jointly'],
    ['NYC Resident', plan.profile.nycResident ? 'Yes' : 'No'],
    ['Tax Mode', plan.options.advancedInvestmentMode ? 'Advanced Investment Rules' : 'Simple Ordinary Income'],
    [],
    ['INCOME SUMMARY', 'Amount'],
    ['Bucket 1 - Pensions (Gross)', calc.pensionGross],
    ['Bucket 1 - Social Security (Gross)', calc.socialSecurityGross],
    ['Bucket 1 - Social Security (Taxable Fed)', calc.socialSecurityTaxableFed],
    ['Bucket 1 - RMDs (Gross)', calc.rmdGross],
    ['Bucket 1 - Dividends & Interest (Gross)', calc.investmentGrossPlannedOrActual],
    ['Bucket 1 - Other / Deferred Income', calc.otherOrdinaryTotal],
    ['Bucket 1 - Net Capital Gain/Loss (On Return)', calc.capitalGainLossOnReturn],
    ['Capital Loss Carryforward to Next Year', calc.capitalLossCarryforwardOut],
    ['Bucket 2 - Elective IRA Withdrawals', calc.bucket2IraGross],
    ['Federal Adjusted Gross Income (AGI)', calc.federalAgi],
    [],
    ['NEW YORK STATE & CITY SUMMARY', 'Amount'],
    [`${s1} NY Pension Exclusion`, calc.nySpouse1PensionExcluded],
    [`${s2} NY Pension Exclusion`, calc.nySpouse2PensionExcluded],
    ['NY Government Exempt Pension Subtraction', calc.nyGovExemptPension],
    ['NY Social Security Exclusion', calc.nySocialSecurityExcluded],
    ['New York Adjusted Gross Income (NYAGI)', calc.nyAgi],
    ['New York Standard Deduction', calc.nyDeductionUsed],
    ['New York Taxable Income', calc.nyTaxableIncome],
    ['NYS Base Progressive Tax', calc.nysBaseProgressiveTax],
    ['NYS Tax Benefit Recapture', calc.nysRecaptureTax],
    ['NYS Credits Applied', calc.nyCreditsApplied],
    ['Total NYS Tax', calc.nysTax],
    ['Total NYC Tax', calc.nycTax],
    ['Combined NYS + NYC Tax', calc.nyTotalTax],
    [],
    ['FEDERAL SUMMARY', 'Amount'],
    ['Deduction Method Used', calc.deductionMethodUsed.toUpperCase()],
    ['SALT Eligible (State/City + Property)', calc.saltEligible],
    ['Effective SALT Cap', calc.effectiveSaltCap],
    ['SALT Deductible', calc.saltDeductible],
    ['Charitable Deductible', calc.charitableDeductible],
    ['Total Federal Deduction Used', calc.fedDeductionUsed],
    ['Federal Taxable Income', calc.fedTaxableIncome],
    ['Federal Ordinary Tax', calc.fedOrdinaryTax],
    ['Federal Preferential Tax (Qual Div/LTCG)', calc.fedPreferentialTax],
    ['3.8% NIIT Tax', calc.niitTax],
    ['Federal Tax Before Credits', calc.fedTaxBeforeCredits],
    ['Federal Scholarship Credit (SGO §25F)', -calc.fedSgoCreditApplied],
    ['Other Federal Credits', -calc.fedOtherCreditsApplied],
    ['Total Federal Tax', calc.fedTotalTax],
    ['Federal Effective Rate', formatPercent(calc.fedEffectiveRate, 2)],
    ['Combined Effective Rate (Fed + NYS + NYC)', formatPercent(calc.combinedEffectiveRate, 2)],
    ['TOTAL TAX (All Jurisdictions)', calc.totalTaxAllJurisdictions],
    [],
    ['WITHHOLDINGS & SAFE HARBOR', 'Federal', 'NYS + NYC'],
    ['Pension Withholding', calc.pensionFedWithholding, calc.pensionNyWithholding],
    ['IRA & Other Withholding', calc.nonPensionFedWithholding, calc.nonPensionNyWithholding],
    ['Total Withholding', calc.totalFedWithholding, calc.totalNyWithholding],
    ['Quarterly Payments Marked Paid', calc.fedQuarterlyPaidTotal, calc.nyQuarterlyCombinedPaidTotal],
    ['Total Paid & Withheld', calc.fedTotalPaidAndWithheld, calc.nyTotalPaidAndWithheld],
    ['Remaining Balance To Pay', calc.fedRemainingToPay, calc.nyCombinedRemainingToPay],
    ['Unpaid % (Goal < 10%)', formatPercent(calc.fedUnpaidPct, 1), formatPercent(calc.nyUnpaidPct, 1)],
    ['Safe Harbor Required Target', calc.fedSafeHarbor.requiredTarget, calc.nySafeHarbor.requiredTarget],
    ['Safe Harbor Status', calc.fedSafeHarbor.isProtected ? 'Protected' : 'Action Needed', calc.nySafeHarbor.isProtected ? 'Protected' : 'Action Needed'],
    [],
    ['QUARTERLY PAYMENT SCHEDULE', 'Due Date', 'Fed Rec.', 'Fed Paid?', 'Fed Actual', 'NYS Rec.', 'NYC Rec.', 'NY Total Rec.', 'NY Paid?', 'NYS Actual', 'NYC Actual'],
    ...calc.quarterlyPlan.map((q) => [
      `Q${q.quarter}`,
      q.dueDateLabel,
      q.fedRecommended,
      q.fedPaid ? 'Yes' : 'No',
      q.fedActual,
      q.nysRecommended,
      q.nycRecommended,
      q.nyCombinedRecommended,
      q.nyPaid ? 'Yes' : 'No',
      q.nyActualState,
      q.nyActualCity,
    ]),
    [],
    ['RECORDED IRA WITHDRAWALS (BUCKET 2)', 'Date', 'Quarter', 'Owner', 'Account', 'Gross', 'Fed Withheld', 'NY Withheld', 'Notes'],
    ...plan.bucket2Withdrawals.map((w) => [
      w.id,
      w.date,
      `Q${w.quarter}`,
      w.owner === 'spouse1' ? s1 : s2,
      w.accountLabel,
      w.grossAmount,
      w.fedWithholding,
      w.nyWithholding,
      w.notes,
    ]),
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function buildStrategySummaryLines(plan: TaxYearPlan, calc: TaxCalculationResult): string[] {
  const lines: string[] = [
    `In ${plan.year}, your combined projected taxes are ${formatCurrency(
      calc.totalTaxAllJurisdictions
    )} (${formatCurrency(calc.fedTotalTax)} Federal, ${formatCurrency(
      calc.nysTax
    )} New York State, and ${formatCurrency(calc.nycTax)} New York City) on ${formatCurrency(
      calc.federalAgi
    )} of Federal Adjusted Gross Income.`,
    `Your steady Bucket 1 income (pensions, dividends, CDs, bank interest, and small edge items) totals ${formatCurrency(
      calc.bucket1GrossFedIncome
    )}. Left on its own, Bucket 1 needs roughly ${formatCurrency(
      calc.fedBaselineQuarterly
    )} per quarter for Federal and ${formatCurrency(
      calc.nysBaselineQuarterly + calc.nycBaselineQuarterly
    )} per quarter combined for NY State & City (${formatCurrency(
      calc.nysBaselineQuarterly
    )} State + ${formatCurrency(calc.nycBaselineQuarterly)} City) after fixed pension withholdings.`,
  ];

  if (calc.bucket2IraGross > 0) {
    lines.push(
      `So far you have recorded ${formatCurrency(
        calc.bucket2IraGross
      )} of elective Bucket 2 IRA withdrawals, adding ${formatCurrency(
        calc.bucket2IncrementalFedTax + calc.bucket2IncrementalNysTax + calc.bucket2IncrementalNycTax
      )} in incremental taxes with ${formatCurrency(
        calc.bucket2FedWithholding + calc.bucket2NyWithholding
      )} withheld directly at withdrawal.`
    );
  } else {
    lines.push(
      `Whenever you take an elective Bucket 2 IRA withdrawal for expenses, enter the amount in the IRA Withdrawal Calculator. It figures out the exact withholding so the extra withdrawal pays its own taxes without disturbing your steady quarterly payments.`
    );
  }

  return lines;
}
