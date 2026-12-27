import { describe, expect, it } from 'vitest';
import { createBlankPlan, createSample2027Plan } from '../defaults';
import { evaluateIraWithdrawalFromGross, solveIraWithdrawalFromNetCash } from '../withdrawalSolver';

describe('IRA Withdrawal Gross-Up & Withholding Solver', () => {
  it('solves $120,000 target net cash across Federal bracket jump (24% -> 32%) to penny accuracy', () => {
    const plan = createSample2027Plan();
    // Sample plan starts around $340k AGI (24% Fed bracket); taking $120k net pushes into 32% Fed bracket!
    const rec = solveIraWithdrawalFromNetCash(plan, 120000, 'spouse1');

    expect(rec.grossWithdrawal).toBeGreaterThan(120000);
    expect(Math.abs(rec.netCashAfterTax - 120000)).toBeLessThan(0.05);
    expect(rec.incrementalFedTax).toBeGreaterThan(0);
    expect(rec.incrementalNysTax).toBeGreaterThan(0);
    expect(rec.incrementalNycTax).toBeGreaterThan(0);
    expect(rec.fedBracketSlices.length).toBeGreaterThanOrEqual(2);
    expect(rec.afterFedMarginalRate).toBe(0.32);
    expect(rec.warnings.some((w) => w.includes('bracket boundary'))).toBe(true);
    // Whole percent brokerage recommendation sums safely
    expect(rec.fedWithholdingWhole + rec.nyWithholdingWhole + rec.netCashWithWholePct).toBeCloseTo(
      rec.grossWithdrawal,
      2
    );
  });

  it('solves accurately across the $510,050 OBBBA SALT cap phaseout cliff', () => {
    const plan = createBlankPlan(2027);
    plan.options.enableSaltPhaseout = true;
    plan.options.saltInputMode = 'auto_from_ny';
    plan.bucket1.investmentAccounts[0].plannedAnnual = 460000;
    // Start below $510,050, withdrawing enough to cross well into the 30% SALT phaseout zone!
    const rec = solveIraWithdrawalFromNetCash(plan, 120000, 'spouse1');

    expect(Math.abs(rec.netCashAfterTax - 120000)).toBeLessThan(0.05);
    expect(rec.beforeFedAgi).toBeLessThan(510050);
    expect(rec.afterFedAgi).toBeGreaterThan(510050);
    expect(rec.saltDeductionLost).toBeGreaterThan(0);
    expect(rec.warnings.some((w) => w.includes('SALT Cap Phaseout'))).toBe(true);
  });

  it('round-trips from gross to net and back to gross', () => {
    const plan = createSample2027Plan();
    const fromGross = evaluateIraWithdrawalFromGross(plan, 165000, 'spouse2');
    const solvedBack = solveIraWithdrawalFromNetCash(plan, fromGross.netCashAfterTax, 'spouse2');
    expect(Math.abs(solvedBack.grossWithdrawal - 165000)).toBeLessThan(0.05);
  });

  it('produces identical results for either spouse and exposes SALT deduction delta', () => {
    const plan = createSample2027Plan();
    const s1Rec = solveIraWithdrawalFromNetCash(plan, 120000, 'spouse1');
    const s2Rec = solveIraWithdrawalFromNetCash(plan, 120000, 'spouse2');
    expect(s1Rec.nyPensionExclusionUsedByThisWithdrawal).toBe(0);
    expect(s2Rec.nyPensionExclusionUsedByThisWithdrawal).toBe(0);
    expect(s1Rec.grossWithdrawal).toBe(s2Rec.grossWithdrawal);
    expect(s1Rec.fedWithholdingExact).toBe(s2Rec.fedWithholdingExact);
    expect(s1Rec.nyWithholdingExact).toBe(s2Rec.nyWithholdingExact);
    // Under auto_from_ny, extra NY withholding increases deductible SALT up to the cap
    expect(s1Rec.saltDeductibleDelta).toBeGreaterThan(0);
    expect(s1Rec.fedDeductionDelta).toBeCloseTo(s1Rec.saltDeductibleDelta, 2);
    expect(s1Rec.warnings.some((w) => w.startsWith('Extra Federal SALT Deduction:'))).toBe(true);
  });
});
