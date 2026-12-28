import { describe, expect, it } from 'vitest';
import {
  calculateTaxPlan,
  computeNyTaxBenefitRecapture,
  computeProgressiveTax,
  computeTaxableSocialSecurityMfj,
} from '../calculator';
import { create2026Rules, createBlankPlan, create2027Rules, getOfficialRulesForYear } from '../defaults';

describe('2027 Tax Engine - Federal, NYS, and NYC', () => {
  it('computes 2027 Federal MFJ ordinary brackets accurately', () => {
    const rules = create2027Rules();
    // $25,600 * 10% = $2,560
    expect(computeProgressiveTax(25600, rules.fedOrdinaryBrackets).totalTax).toBe(2560);
    // $25,600 * 0.10 + ($104,050 - $25,600) * 0.12 = 2560 + 9414 = 11,974
    expect(computeProgressiveTax(104050, rules.fedOrdinaryBrackets).totalTax).toBe(11974);
    // $11,974 + ($218,250 - $104,050) * 0.22 = 11974 + 25124 = 37,098
    expect(computeProgressiveTax(218250, rules.fedOrdinaryBrackets).totalTax).toBe(37098);
    // $37,098 + ($416,650 - $218,250) * 0.24 = 37098 + 47616 = 84,714
    expect(computeProgressiveTax(416650, rules.fedOrdinaryBrackets).totalTax).toBe(84714);
  });

  it('computes exact IRS Pub. 915 taxable Social Security (0% / 50% / 85%)', () => {
    // Provisional <= $32,000 => 0%
    expect(computeTaxableSocialSecurityMfj(20000, 15000)).toBe(0);
    // Provisional = $38,000 (between $32k and $44k) => 50% of ($38k - $32k) = $3,000
    expect(computeTaxableSocialSecurityMfj(20000, 28000)).toBe(3000);
    // High income => capped at 85%
    expect(computeTaxableSocialSecurityMfj(40000, 200000)).toBe(34000);
  });

  it('applies per-spouse $20,000 NY pension exclusion strictly to pensions (not IRA withdrawals)', () => {
    const plan = createBlankPlan(2027);
    plan.bucket1.pensions = [
      {
        id: 'p1',
        owner: 'spouse1',
        label: 'S1 Pension',
        annualGross: 40000,
        nyTreatment: 'private_20k',
        fedWithholding: 0,
        nyWithholding: 0,
      },
      {
        id: 'p2',
        owner: 'spouse2',
        label: 'S2 Pension',
        annualGross: 12000,
        nyTreatment: 'private_20k',
        fedWithholding: 0,
        nyWithholding: 0,
      },
    ];
    plan.bucket2Withdrawals = [
      {
        id: 'w1',
        date: '2027-06-01',
        quarter: 2,
        owner: 'spouse2',
        accountLabel: 'S2 IRA',
        grossAmount: 15000,
        fedWithholding: 0,
        nyWithholding: 0,
        notes: '',
      },
    ];
    plan.bucket1.socialSecurity = [
      { id: 'ss1', owner: 'spouse1', label: 'SS', annualGross: 30000, fedWithholding: 0 },
    ];

    const calc = calculateTaxPlan(plan);
    expect(calc.nySpouse1PensionExcluded).toBe(20000);
    // Spouse 2 pension is $12k -> only $12k excluded; IRA withdrawal does NOT claim unused room
    expect(calc.nySpouse2PensionExcluded).toBe(12000);
    // NY exempts 100% of federally taxable Social Security
    expect(calc.nySocialSecurityExcluded).toBe(calc.socialSecurityTaxableFed);
    expect(calc.nyAgi).toBe(40000 + 12000 + 15000 - 32000);
  });

  it('computes 2027 NYS tax benefit recapture matching exact flat 6.85% when fully phased in', () => {
    const rules = create2027Rules();
    // Above $373,200 NYAGI and $323,200 taxable income -> fully phased in flat 6.85%
    const t = 400000;
    const nyAgi = 416050;
    const prog = computeProgressiveTax(t, rules.nysBrackets).totalTax;
    const rec = computeNyTaxBenefitRecapture(
      nyAgi,
      t,
      prog,
      rules.nysBrackets,
      rules.nysRecaptureBands
    );
    expect(prog + rec.recaptureAmount).toBeCloseTo(t * 0.0685, 2);

    // Exactly halfway through the $323,200 - $373,200 phase-in ($348,200)
    const midAgi = 348200;
    const midT = 332150;
    const midProg = computeProgressiveTax(midT, rules.nysBrackets).totalTax;
    const midRec = computeNyTaxBenefitRecapture(
      midAgi,
      midT,
      midProg,
      rules.nysBrackets,
      rules.nysRecaptureBands
    );
    expect(midRec.recaptureAmount).toBeGreaterThan(0);
    expect(midProg + midRec.recaptureAmount).toBeLessThan(midT * 0.0685);
    expect(midProg + midRec.recaptureAmount).toBeGreaterThan(midProg);
  });

  it('computes OBBBA SALT cap ($40,804), 30% MAGI phaseout above $510,050, and $10,000 floor', () => {
    const plan = createBlankPlan(2027);
    plan.options.saltInputMode = 'manual';
    plan.options.manualSaltPaid = 50000;
    plan.options.enableSaltPhaseout = true;
    plan.bucket1.investmentAccounts[0].plannedAnnual = 560050; // $50,000 over $510,050

    const calc = calculateTaxPlan(plan);
    // $40,804 - 0.30 * $50,000 = $40,804 - $15,000 = $25,804
    expect(calc.effectiveSaltCap).toBe(25804);
    expect(calc.saltDeductible).toBe(25804);
    expect(calc.saltPhaseoutReduction).toBe(15000);

    // Above $612,730 -> hits $10,000 floor
    plan.bucket1.investmentAccounts[0].plannedAnnual = 700000;
    const calcFloor = calculateTaxPlan(plan);
    expect(calcFloor.effectiveSaltCap).toBe(10000);
    expect(calcFloor.saltDeductible).toBe(10000);
  });

  it('handles OBBBA senior bonus deduction (65+) and 0.5% charitable AGI floor', () => {
    const plan = createBlankPlan(2027);
    plan.profile.spouse1Age65Plus = true;
    plan.profile.spouse2Age65Plus = true;
    plan.bucket1.investmentAccounts[0].plannedAnnual = 100000;
    plan.deductions.charitableCash = 5000;
    plan.options.enableCharityFloor = true;

    const calc = calculateTaxPlan(plan);
    // $33,200 + 2*$1,700 = $36,600 standard; OBBBA senior bonus = 2*$6,000 = $12,000 (below $150k phaseout)
    expect(calc.fedStandardDeductionTotal).toBe(36600);
    expect(calc.obbbaSeniorBonusDeduction).toBe(12000);
    expect(calc.fedDeductionUsed).toBe(48600);
    // Charitable floor = 0.5% * $100,000 = $500 => $4,500 deductible
    expect(calc.charitableDeductible).toBe(4500);

    // Phaseout at $200,000 MAGI -> $50k excess * 6% = $3,000 reduction per spouse -> $3,000 each = $6,000 total
    plan.bucket1.investmentAccounts[0].plannedAnnual = 200000;
    const calcMid = calculateTaxPlan(plan);
    expect(calcMid.obbbaSeniorBonusDeduction).toBe(6000);
  });

  it('supports Advanced mode qualified dividend stacking, 3.8% NIIT, and $3,000 capital loss cap', () => {
    const plan = createBlankPlan(2027);
    plan.options.advancedInvestmentMode = true;
    plan.options.enableNiit = true;
    plan.options.federalDeductionMode = 'fixed';
    plan.options.federalDeductionOverride = 33200;
    plan.bucket1.pensions = [];
    plan.bucket1.investmentAccounts = [
      {
        id: 'i1',
        institution: 'Primary Brokerage',
        label: 'Brok',
        category: 'brokerage',
        plannedAnnual: 300000,
        actualOverride: null,
        qualifiedPortion: 100000,
        usTreasuryPortion: 50000,
        muniExemptPortion: 10000,
      },
    ];
    plan.bucket1.otherItems = [
      {
        id: 'loss1',
        label: 'Stock Sale Loss',
        category: 'capital_gain_loss',
        amount: -10000,
        longTerm: true,
        fedWithholding: 0,
        nyWithholding: 0,
        quarter: 3,
        notes: '',
      },
    ];
    plan.bucket1.capitalLossCarryforward = 2000;

    const calc = calculateTaxPlan(plan);
    // $300k - $10k muni = $290k taxable investment; -$3k capped loss => $287k AGI
    expect(calc.investmentMuniExempt).toBe(10000);
    expect(calc.capitalGainLossOnReturn).toBe(-3000);
    expect(calc.capitalLossCarryforwardOut).toBe(9000); // $12k total loss - $3k used
    expect(calc.federalAgi).toBe(287000);
    // US Treasury $50k subtracted from NY AGI
    expect(calc.nyUsTreasuryExcluded).toBe(50000);
    // NIIT applies on min(NII=290k, MAGI - 250k = 37k) * 3.8% = $1,406
    expect(calc.niitTax).toBeCloseTo(37000 * 0.038, 2);
    // Qualified dividends ($100k) sit on top of ordinary taxable ($287k - $33.2k - $100k = $153.8k) -> 15% bracket
    expect(calc.fedPreferentialIncome).toBe(100000);
    expect(calc.fedPreferentialTax).toBe(15000);
  });

  it('computes Safe Harbor (110% over $150k AGI) and splits unpaid quarterly recommendations with NYS/NYC separation', () => {
    const plan = createBlankPlan(2027);
    plan.profile.priorYearFedTax = 50000;
    plan.profile.priorYearFedAgi = 250000; // > $150k -> 110% = $55,000
    plan.profile.priorYearNyTotalTax = 20000;
    plan.profile.priorYearNyAgi = 250000; // > $150k -> 110% = $22,000
    plan.bucket1.investmentAccounts[0].plannedAnnual = 350000;
    plan.quarterlyPayments[0].fedPaid = true;
    plan.quarterlyPayments[0].fedActualAmount = 10000;
    plan.quarterlyPayments[0].nyPaid = true;
    plan.quarterlyPayments[0].nyActualStateAmount = 4000;
    plan.quarterlyPayments[0].nyActualCityAmount = 2000;

    const calc = calculateTaxPlan(plan);
    expect(calc.fedSafeHarbor.priorYearThresholdPct).toBe(1.1);
    expect(calc.fedSafeHarbor.priorYearTarget).toBe(55000);
    expect(calc.nySafeHarbor.priorYearTarget).toBe(22000);

    // Q1 paid -> Q1 recommendation is 0; Q2-Q4 sum matches remaining balance exactly
    expect(calc.quarterlyPlan[0].fedRecommended).toBe(0);
    const remainingFedRec = calc.quarterlyPlan.reduce((s, q) => s + q.fedRecommended, 0);
    expect(Math.abs(remainingFedRec - calc.fedRemainingToPay)).toBeLessThanOrEqual(1);
    const remainingNysRec = calc.quarterlyPlan.reduce((s, q) => s + q.nysRecommended, 0);
    const remainingNycRec = calc.quarterlyPlan.reduce((s, q) => s + q.nycRecommended, 0);
    expect(Math.abs(remainingNysRec + remainingNycRec - calc.nyCombinedRemainingToPay)).toBeLessThanOrEqual(2);
  });

  it('applies Federal SGO (§25F) and other Federal credits dollar-for-dollar without altering AGI or NY tax', () => {
    const basePlan = createBlankPlan(2027);
    basePlan.bucket1.investmentAccounts[0].plannedAnnual = 250000;
    const base = calculateTaxPlan(basePlan);

    const creditPlan = createBlankPlan(2027);
    creditPlan.bucket1.investmentAccounts[0].plannedAnnual = 250000;
    creditPlan.deductions.fedSgoCredit = 3400;
    creditPlan.deductions.fedOtherCredits = 250;
    const withCredits = calculateTaxPlan(creditPlan);

    expect(withCredits.fedTaxBeforeCredits).toBe(base.fedTaxBeforeCredits);
    expect(withCredits.fedSgoCreditApplied).toBe(3400);
    expect(withCredits.fedOtherCreditsApplied).toBe(250);
    expect(withCredits.fedTotalCreditsApplied).toBe(3650);
    expect(withCredits.fedTotalTax).toBeCloseTo(base.fedTotalTax - 3650, 2);
    expect(withCredits.federalAgi).toBe(base.federalAgi);
    expect(withCredits.nyTotalTax).toBe(base.nyTotalTax);

    // Quarterly IRS recommendations drop by $3,650 / 4 = $912.50 (so $3,400 SGO alone = $850/qtr)
    const sgoOnlyPlan = createBlankPlan(2027);
    sgoOnlyPlan.bucket1.investmentAccounts[0].plannedAnnual = 250000;
    sgoOnlyPlan.deductions.fedSgoCredit = 3400;
    const sgoOnly = calculateTaxPlan(sgoOnlyPlan);
    for (let i = 0; i < 4; i++) {
      expect(base.quarterlyPlan[i].fedRecommended - sgoOnly.quarterlyPlan[i].fedRecommended).toBeCloseTo(850, 2);
    }
  });

  it('caps Federal SGO (§25F) credit at the MFJ statutory limit ($3,400)', () => {
    const plan = createBlankPlan(2027);
    plan.bucket1.investmentAccounts[0].plannedAnnual = 250000;
    plan.deductions.fedSgoCredit = 5000;
    const calc = calculateTaxPlan(plan);

    expect(calc.fedSgoCreditApplied).toBe(3400);
    expect(calc.fedTotalCreditsApplied).toBe(3400);
    expect(calc.fedTotalTax).toBeCloseTo(calc.fedTaxBeforeCredits - 3400, 2);
  });

  it('floors nonrefundable Federal credits at $0 and prevents SGO (§25F) from offsetting NIIT', () => {
    const lowIncomePlan = createBlankPlan(2027);
    lowIncomePlan.bucket1.investmentAccounts[0].plannedAnnual = 50000;
    lowIncomePlan.deductions.fedSgoCredit = 3400;
    lowIncomePlan.deductions.fedOtherCredits = 500;
    const lowCalc = calculateTaxPlan(lowIncomePlan);

    // Taxable = $50,000 - $33,200 = $16,800 -> $1,680 regular Federal tax
    expect(lowCalc.fedOrdinaryTax).toBe(1680);
    expect(lowCalc.fedSgoCreditApplied).toBe(1680);
    expect(lowCalc.fedOtherCreditsApplied).toBe(0);
    expect(lowCalc.fedTotalTax).toBe(0);

    // High MAGI with large fixed deduction so regular tax < $3,400 while NIIT > $0
    const niitPlan = createBlankPlan(2027);
    niitPlan.options.advancedInvestmentMode = true;
    niitPlan.options.enableNiit = true;
    niitPlan.options.federalDeductionMode = 'fixed';
    niitPlan.options.federalDeductionOverride = 260000;
    niitPlan.bucket1.investmentAccounts[0].plannedAnnual = 280000;
    niitPlan.deductions.fedSgoCredit = 3400;
    const niitCalc = calculateTaxPlan(niitPlan);

    expect(niitCalc.fedOrdinaryTax).toBe(2000);
    expect(niitCalc.niitTax).toBeCloseTo(30000 * 0.038, 2);
    expect(niitCalc.fedSgoCreditApplied).toBe(2000);
    expect(niitCalc.fedTotalTax).toBeCloseTo(1140, 2);
  });

  it('computes scorecard withholding breakdown, paid %, and unpaid % accurately', () => {
    const plan = createBlankPlan(2027);
    plan.bucket1.pensions = [
      {
        id: 'p1',
        owner: 'spouse1',
        label: 'Sample Pension',
        annualGross: 50000,
        nyTreatment: 'private_20k',
        fedWithholding: 3000,
        nyWithholding: 500,
      },
    ];
    plan.bucket1.investmentAccounts[0].plannedAnnual = 150000;
    plan.bucket2Withdrawals = [
      {
        id: 'w1',
        date: '2027-04-01',
        quarter: 1,
        owner: 'spouse1',
        accountLabel: 'IRA',
        grossAmount: 40000,
        fedWithholding: 9000,
        nyWithholding: 4000,
        notes: '',
      },
    ];
    plan.quarterlyPayments[0].fedPaid = true;
    plan.quarterlyPayments[0].fedActualAmount = 5000;
    plan.quarterlyPayments[0].nyPaid = true;
    plan.quarterlyPayments[0].nyActualStateAmount = 2000;
    plan.quarterlyPayments[0].nyActualCityAmount = 1000;

    const calc = calculateTaxPlan(plan);
    expect(calc.pensionFedWithholding).toBe(3000);
    expect(calc.pensionNyWithholding).toBe(500);
    expect(calc.nonPensionFedWithholding).toBe(9000);
    expect(calc.nonPensionNyWithholding).toBe(4000);
    expect(calc.fedTotalPaidAndWithheld).toBe(17000);
    expect(calc.nyTotalPaidAndWithheld).toBe(7500);
    expect(calc.fedPaidPct + calc.fedUnpaidPct).toBeCloseTo(1, 6);
    expect(calc.nyPaidPct + calc.nyUnpaidPct).toBeCloseTo(1, 6);
  });

  it('treats life_insurance_gain as taxable ordinary income', () => {
    const plan = createBlankPlan(2027);
    plan.bucket1.investmentAccounts[0].plannedAnnual = 100000;
    const base = calculateTaxPlan(plan);

    plan.bucket1.otherItems = [
      {
        id: 'li-1',
        label: 'Life Insurance Taxable Gain',
        category: 'life_insurance_gain',
        isEstimate: false,
        amount: 20000,
        longTerm: false,
        fedWithholding: 0,
        nyWithholding: 0,
        quarter: 2,
        notes: '',
      },
    ];
    const withGain = calculateTaxPlan(plan);
    expect(withGain.otherOrdinaryTotal).toBe(20000);
    expect(withGain.federalAgi).toBe(base.federalAgi + 20000);
  });

  it('provides official 2026 rules and falls back cleanly for unannounced future years', () => {
    const r2026 = create2026Rules();
    expect(r2026.fedStandardDeduction).toBe(32200);
    expect(r2026.fedSeniorAdditional).toBe(1650);
    expect(r2026.saltCap).toBe(40400);
    expect(r2026.saltPhaseoutStart).toBe(505000);
    expect(r2026.fedSgoCreditCap).toBe(0);
    expect(r2026.nysBrackets[0].rate).toBe(0.039);
    expect(r2026.nysBrackets[3].rate).toBe(0.054);
    expect(r2026.nysBrackets[4].rate).toBe(0.059);

    const exact2026 = getOfficialRulesForYear(2026);
    expect(exact2026.isOfficialExact).toBe(true);
    expect(exact2026.templateYear).toBe(2026);

    const future2028 = getOfficialRulesForYear(2028);
    expect(future2028.isOfficialExact).toBe(false);
    expect(future2028.templateYear).toBe(2027);
    expect(future2028.rules.fedStandardDeduction).toBe(33200);
  });

  it('computes exact Q4 catch-up and 90% goal after uneven Q1–Q3 paid amounts', () => {
    const plan = createBlankPlan(2027);
    plan.bucket1.investmentAccounts[0].plannedAnnual = 350000;
    const paidFed = [7500, 14000, 7500];
    const paidNys = [2600, 7100, 2600];
    const paidNyc = [1400, 3900, 1400];

    for (let i = 0; i < 3; i++) {
      plan.quarterlyPayments[i].fedPaid = true;
      plan.quarterlyPayments[i].fedActualAmount = paidFed[i];
      plan.quarterlyPayments[i].nyPaid = true;
      plan.quarterlyPayments[i].nyActualStateAmount = paidNys[i];
      plan.quarterlyPayments[i].nyActualCityAmount = paidNyc[i];
    }

    const calc = calculateTaxPlan(plan);
    const totalFedPaid = 7500 + 14000 + 7500;
    const totalNyPaid = 4000 + 11000 + 4000;
    expect(calc.fedQuarterlyPaidTotal).toBe(totalFedPaid);
    expect(calc.nyQuarterlyCombinedPaidTotal).toBe(totalNyPaid);
    expect(Math.abs(calc.quarterlyPlan[3].fedRecommended - calc.fedRemainingToPay)).toBeLessThanOrEqual(1);
    expect(
      Math.abs(calc.quarterlyPlan[3].nyCombinedRecommended - calc.nyCombinedRemainingToPay)
    ).toBeLessThanOrEqual(1);
    expect(calc.fedNeededFor90Pct).toBe(
      Math.max(0, Math.ceil(calc.fedTotalTax * 0.9 - totalFedPaid))
    );
    expect(calc.nyNeededFor90Pct).toBe(
      Math.max(0, Math.ceil(calc.nyTotalTax * 0.9 - totalNyPaid))
    );
    expect(calc.fedNeededFor90PctAfterCustom).toBe(calc.fedNeededFor90Pct);
    expect(calc.nyNeededFor90PctAfterCustom).toBe(calc.nyNeededFor90Pct);
  });

  it('auto-balances unpaid quarters around custom planned overrides without counting them as paid', () => {
    const plan = createBlankPlan(2027);
    plan.bucket1.investmentAccounts[0].plannedAnnual = 350000;
    plan.quarterlyPayments[0].fedPlannedOverride = 6000;
    plan.quarterlyPayments[1].fedPlannedOverride = 10000;
    plan.quarterlyPayments[2].fedPlannedOverride = 6000;
    plan.quarterlyPayments[0].nyPlannedCombinedOverride = 2500;
    plan.quarterlyPayments[1].nyPlannedCombinedOverride = 4500;
    plan.quarterlyPayments[2].nyPlannedCombinedOverride = 2500;

    const calc = calculateTaxPlan(plan);
    expect(calc.fedQuarterlyPaidTotal).toBe(0);
    expect(calc.nyQuarterlyCombinedPaidTotal).toBe(0);
    expect(calc.quarterlyPlan[0].fedIsCustomPlanned).toBe(true);
    expect(calc.quarterlyPlan[3].fedIsCustomPlanned).toBe(false);
    expect(calc.quarterlyPlan[0].fedRecommended).toBe(6000);
    expect(calc.quarterlyPlan[3].fedRecommended).toBe(
      Math.max(0, Math.round(calc.fedRemainingToPay - 22000))
    );
    expect(Math.abs(calc.fedQuarterlyScheduledTotal - calc.fedRemainingToPay)).toBeLessThanOrEqual(1);
    expect(Math.abs(calc.nyQuarterlyScheduledTotal - calc.nyCombinedRemainingToPay)).toBeLessThanOrEqual(2);
    expect(calc.fedProjectedUnpaidAfterSchedule).toBeLessThanOrEqual(1);

    // When all 4 quarters have custom planned amounts below total tax, projected filing balance matches
    plan.quarterlyPayments[3].fedPlannedOverride = 10000;
    plan.quarterlyPayments[3].nyPlannedCombinedOverride = 4000;
    const partial = calculateTaxPlan(plan);
    expect(partial.fedQuarterlyScheduledTotal).toBe(32000);
    expect(partial.nyQuarterlyScheduledTotal).toBe(13500);
    expect(partial.fedProjectedUnpaidAfterSchedule).toBeCloseTo(
      Math.max(0, partial.fedTotalTax - 32000),
      2
    );
    expect(partial.fedProjectedUnpaidPctAfterSchedule).toBeCloseTo(
      partial.fedProjectedUnpaidAfterSchedule / partial.fedTotalTax,
      6
    );
  });

  it('applies exact 2026 vs 2027 OBBBA SALT caps, MAGI phaseouts, and $10,000 floor thresholds', () => {
    // At MAGI $550,000 with state/property tax exceeding cap:
    // 2026: 40,400 - 30% * (550,000 - 505,000) = 40,400 - 13,500 = 26,900
    // 2027: 40,804 - 30% * (550,000 - 510,050) = 40,804 - 11,985 = 28,819
    const p2026Mid = createBlankPlan(2026);
    p2026Mid.bucket1.investmentAccounts[0].plannedAnnual = 550000;
    p2026Mid.deductions.propertyTaxes = 15000;
    const c2026Mid = calculateTaxPlan(p2026Mid);
    expect(p2026Mid.rules.saltCap).toBe(40400);
    expect(p2026Mid.rules.saltPhaseoutStart).toBe(505000);
    expect(c2026Mid.saltPhaseoutReduction).toBe(13500);
    expect(c2026Mid.effectiveSaltCap).toBe(26900);
    expect(c2026Mid.saltDeductible).toBe(26900);

    const p2027Mid = createBlankPlan(2027);
    p2027Mid.bucket1.investmentAccounts[0].plannedAnnual = 550000;
    p2027Mid.deductions.propertyTaxes = 15000;
    const c2027Mid = calculateTaxPlan(p2027Mid);
    expect(p2027Mid.rules.saltCap).toBe(40804);
    expect(p2027Mid.rules.saltPhaseoutStart).toBe(510050);
    expect(c2027Mid.saltPhaseoutReduction).toBe(11985);
    expect(c2027Mid.effectiveSaltCap).toBe(28819);
    expect(c2027Mid.saltDeductible).toBe(28819);

    // At MAGI $610,000 (above 2026 floor ~$606,333.33, below 2027 floor ~$612,730):
    // 2026 hits $10,000 floor; 2027 is 40,804 - 30% * (610,000 - 510,050) = 10,819
    const p2026Floor = createBlankPlan(2026);
    p2026Floor.bucket1.investmentAccounts[0].plannedAnnual = 610000;
    const c2026Floor = calculateTaxPlan(p2026Floor);
    expect(c2026Floor.effectiveSaltCap).toBe(10000);
    expect(c2026Floor.saltDeductible).toBe(10000);

    const p2027Floor = createBlankPlan(2027);
    p2027Floor.bucket1.investmentAccounts[0].plannedAnnual = 610000;
    const c2027Floor = calculateTaxPlan(p2027Floor);
    expect(c2027Floor.effectiveSaltCap).toBe(10819);
    expect(c2027Floor.saltDeductible).toBe(10819);
  });
});
