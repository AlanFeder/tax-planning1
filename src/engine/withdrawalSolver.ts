import type {
  IraWithdrawalRecommendation,
  SpouseKey,
  TaxYearPlan,
} from '../types/tax';
import { calculateTaxPlan } from './calculator';
import { formatCurrency, formatPercent, todayIsoDate } from '../utils/format';

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

function buildPlanWithSyntheticWithdrawal(
  plan: TaxYearPlan,
  grossAmount: number,
  owner: SpouseKey
): TaxYearPlan {
  return {
    ...plan,
    bucket2Withdrawals: [
      ...plan.bucket2Withdrawals,
      {
        id: '__synthetic__',
        date: todayIsoDate(),
        quarter: 1,
        owner,
        accountLabel: 'Planned Withdrawal',
        grossAmount,
        fedWithholding: 0,
        nyWithholding: 0,
        notes: '',
      },
    ],
  };
}

function buildRecommendation(
  plan: TaxYearPlan,
  mode: 'from_net' | 'from_gross',
  owner: SpouseKey,
  grossWithdrawal: number,
  targetNetCash: number
): IraWithdrawalRecommendation {
  const safeGross = round2(Math.max(0, grossWithdrawal));
  const before = calculateTaxPlan(plan);

  if (safeGross <= 0) {
    return {
      mode,
      owner,
      grossWithdrawal: 0,
      targetNetCash: round2(Math.max(0, targetNetCash)),
      netCashAfterTax: 0,
      incrementalFedTax: 0,
      incrementalNysTax: 0,
      incrementalNycTax: 0,
      incrementalNyTotalTax: 0,
      totalIncrementalTax: 0,
      fedWithholdingExact: 0,
      nyWithholdingExact: 0,
      fedPctExact: 0,
      nyPctExact: 0,
      fedPctWhole: 0,
      nyPctWhole: 0,
      fedWithholdingWhole: 0,
      nyWithholdingWhole: 0,
      netCashWithWholePct: 0,
      wholePctVarianceFromExact: 0,
      effectiveTaxRateOnWithdrawal: 0,
      nyPensionExclusionUsedByThisWithdrawal: 0,
      fedBracketSlices: [],
      beforeFedAgi: before.federalAgi,
      afterFedAgi: before.federalAgi,
      beforeFedTaxable: before.fedOrdinaryTaxableIncome,
      afterFedTaxable: before.fedOrdinaryTaxableIncome,
      beforeFedMarginalRate: before.fedMarginalRate,
      afterFedMarginalRate: before.fedMarginalRate,
      beforeSaltCap: before.effectiveSaltCap,
      afterSaltCap: before.effectiveSaltCap,
      saltDeductionLost: 0,
      beforeFedDeduction: before.fedDeductionUsed,
      afterFedDeduction: before.fedDeductionUsed,
      fedDeductionDelta: 0,
      beforeSaltDeductible: before.saltDeductible,
      afterSaltDeductible: before.saltDeductible,
      saltDeductibleDelta: 0,
      beforeNiitTax: before.niitTax,
      afterNiitTax: before.niitTax,
      beforeNysRecapture: before.nysRecaptureTax,
      afterNysRecapture: before.nysRecaptureTax,
      warnings: [],
    };
  }

  const after = calculateTaxPlan(buildPlanWithSyntheticWithdrawal(plan, safeGross, owner));

  const incrementalFedTax = round2(after.fedTotalTax - before.fedTotalTax);
  const incrementalNysTax = round2(after.nysTax - before.nysTax);
  const incrementalNycTax = round2(after.nycTax - before.nycTax);
  const incrementalNyTotalTax = round2(after.nyTotalTax - before.nyTotalTax);
  const totalIncrementalTax = round2(incrementalFedTax + incrementalNyTotalTax);
  const netCashAfterTax = round2(safeGross - totalIncrementalTax);

  const fedWithholdingExact = round2(Math.max(0, incrementalFedTax));
  const nyWithholdingExact = round2(Math.max(0, incrementalNyTotalTax));
  const fedPctExact = safeGross > 0 ? fedWithholdingExact / safeGross : 0;
  const nyPctExact = safeGross > 0 ? nyWithholdingExact / safeGross : 0;

  // Brokerage withdrawal screens typically accept whole-percentage withholding.
  // Round to nearest whole percent (preferring rounding up slightly if very close to avoid under-withholding).
  const fedPctWhole = Math.min(100, Math.max(0, Math.ceil(fedPctExact * 100 - 0.15)));
  const nyPctWhole = Math.min(100, Math.max(0, Math.ceil(nyPctExact * 100 - 0.15)));
  const fedWithholdingWhole = round2(safeGross * (fedPctWhole / 100));
  const nyWithholdingWhole = round2(safeGross * (nyPctWhole / 100));
  const netCashWithWholePct = round2(safeGross - fedWithholdingWhole - nyWithholdingWhole);
  const wholePctVarianceFromExact = round2(netCashWithWholePct - netCashAfterTax);

  // Compute exact slice-by-slice Federal ordinary bracket delta
  const beforeByRate = new Map<number, { amount: number; tax: number }>();
  for (const s of before.fedBracketBreakdown) {
    beforeByRate.set(s.rate, { amount: s.taxableAmount, tax: s.taxAmount });
  }
  const fedBracketSlices: Array<{ rate: number; amount: number; tax: number }> = [];
  for (const s of after.fedBracketBreakdown) {
    const prev = beforeByRate.get(s.rate) ?? { amount: 0, tax: 0 };
    const deltaAmt = round2(s.taxableAmount - prev.amount);
    const deltaTax = round2(s.taxAmount - prev.tax);
    if (deltaAmt > 0.01) {
      fedBracketSlices.push({ rate: s.rate, amount: deltaAmt, tax: deltaTax });
    }
  }

  const nyPensionExclusionUsedByThisWithdrawal = 0;

  const saltDeductionLost = round2(Math.max(0, before.effectiveSaltCap - after.effectiveSaltCap));
  const fedDeductionDelta = round2(after.fedDeductionUsed - before.fedDeductionUsed);
  const saltDeductibleDelta = round2(after.saltDeductible - before.saltDeductible);

  const warnings: string[] = [];

  if (fedBracketSlices.length > 1 || after.fedMarginalRate > before.fedMarginalRate) {
    warnings.push(
      `This withdrawal crosses a Federal tax bracket boundary — moving from ${formatPercent(
        before.fedMarginalRate,
        0
      )} into ${formatPercent(after.fedMarginalRate, 0)}. Only the portion above the threshold is taxed at the higher rate.`
    );
  }

  if (saltDeductibleDelta > 50) {
    warnings.push(
      `Extra Federal SALT Deduction: Because NY tax withheld on this withdrawal counts toward your ${plan.year} itemized SALT deduction (up to the cap), your Federal deduction rises by ${formatCurrency(
        fedDeductionDelta
      )}, reducing the federally taxable portion of this withdrawal to ${formatCurrency(
        after.fedTaxableIncome - before.fedTaxableIncome
      )}.`
    );
  }

  if (plan.options.enableSaltPhaseout && saltDeductionLost > 1) {
    warnings.push(
      `SALT Cap Phaseout Triggered: Because income crosses ${formatCurrency(
        plan.rules.saltPhaseoutStart
      )}, your deductible state/city tax cap drops by ${formatCurrency(
        saltDeductionLost
      )} (from ${formatCurrency(before.effectiveSaltCap)} to ${formatCurrency(
        after.effectiveSaltCap
      )}). This increases Federal tax inside the phaseout zone — our withholding calculation already accounts for it.`
    );
  }

  if (plan.options.enableNyRecapture && after.nysRecaptureTax - before.nysRecaptureTax > 100) {
    warnings.push(
      `NY Tax Benefit Recapture increases by ${formatCurrency(
        after.nysRecaptureTax - before.nysRecaptureTax
      )} as your NY income moves higher in the state recapture schedule. This extra tax is already included in your recommended NY withholding.`
    );
  }

  if (plan.options.advancedInvestmentMode && plan.options.enableNiit && after.niitTax > before.niitTax + 1) {
    warnings.push(
      `Extra 3.8% Net Investment Income Tax (NIIT) of ${formatCurrency(
        after.niitTax - before.niitTax
      )} is triggered because your MAGI rises over ${formatCurrency(plan.rules.niitThreshold)}.`
    );
  }

  return {
    mode,
    owner,
    grossWithdrawal: safeGross,
    targetNetCash: mode === 'from_net' ? round2(targetNetCash) : netCashAfterTax,
    netCashAfterTax,
    incrementalFedTax,
    incrementalNysTax,
    incrementalNycTax,
    incrementalNyTotalTax,
    totalIncrementalTax,
    fedWithholdingExact,
    nyWithholdingExact,
    fedPctExact,
    nyPctExact,
    fedPctWhole,
    nyPctWhole,
    fedWithholdingWhole,
    nyWithholdingWhole,
    netCashWithWholePct,
    wholePctVarianceFromExact,
    effectiveTaxRateOnWithdrawal: safeGross > 0 ? totalIncrementalTax / safeGross : 0,
    nyPensionExclusionUsedByThisWithdrawal,
    fedBracketSlices,
    beforeFedAgi: before.federalAgi,
    afterFedAgi: after.federalAgi,
    beforeFedTaxable: before.fedOrdinaryTaxableIncome,
    afterFedTaxable: after.fedOrdinaryTaxableIncome,
    beforeFedMarginalRate: before.fedMarginalRate,
    afterFedMarginalRate: after.fedMarginalRate,
    beforeSaltCap: before.effectiveSaltCap,
    afterSaltCap: after.effectiveSaltCap,
    saltDeductionLost,
    beforeFedDeduction: before.fedDeductionUsed,
    afterFedDeduction: after.fedDeductionUsed,
    fedDeductionDelta,
    beforeSaltDeductible: before.saltDeductible,
    afterSaltDeductible: after.saltDeductible,
    saltDeductibleDelta,
    beforeNiitTax: before.niitTax,
    afterNiitTax: after.niitTax,
    beforeNysRecapture: before.nysRecaptureTax,
    afterNysRecapture: after.nysRecaptureTax,
    warnings,
  };
}

/**
 * Solves for the exact Gross IRA withdrawal G such that:
 *   G - (incrementalFedTax + incrementalNysTax + incrementalNycTax) = targetNetCash
 * Uses binary search over the full exact tax engine (handles bracket jumps,
 * SALT cap 30% phaseout, NY recapture, OBBBA senior bonus phaseout, and NIIT).
 */
export function solveIraWithdrawalFromNetCash(
  plan: TaxYearPlan,
  targetNetCash: number,
  owner: SpouseKey = 'spouse1'
): IraWithdrawalRecommendation {
  const target = Math.max(0, targetNetCash);
  if (target <= 0) {
    return buildRecommendation(plan, 'from_net', owner, 0, 0);
  }

  const base = calculateTaxPlan(plan);
  const netForGross = (g: number): number => {
    const after = calculateTaxPlan(buildPlanWithSyntheticWithdrawal(plan, g, owner));
    const deltaTax = after.totalTaxAllJurisdictions - base.totalTaxAllJurisdictions;
    return g - deltaTax;
  };

  let lo = target;
  let hi = target * 3.5 + 1000;
  // Guarantee upper bound clears even extreme combined marginal rates (e.g. SALT phaseout + top brackets)
  while (netForGross(hi) < target && hi < target * 20 + 50000) {
    hi *= 1.5;
  }

  for (let i = 0; i < 65; i++) {
    const mid = (lo + hi) / 2;
    const net = netForGross(mid);
    if (Math.abs(net - target) < 0.005) {
      lo = mid;
      hi = mid;
      break;
    }
    if (net < target) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const solvedGross = round2((lo + hi) / 2);
  return buildRecommendation(plan, 'from_net', owner, solvedGross, target);
}

/**
 * Evaluates exact incremental tax & recommended withholding when the gross
 * IRA withdrawal amount is already chosen.
 */
export function evaluateIraWithdrawalFromGross(
  plan: TaxYearPlan,
  grossAmount: number,
  owner: SpouseKey = 'spouse1'
): IraWithdrawalRecommendation {
  return buildRecommendation(plan, 'from_gross', owner, Math.max(0, grossAmount), 0);
}
