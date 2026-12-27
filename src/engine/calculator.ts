import type {
  BracketSlice,
  NyRecaptureBand,
  QuarterlyRecommendation,
  SafeHarborResult,
  SpouseKey,
  TaxBracket,
  TaxCalculationResult,
  TaxYearPlan,
} from '../types/tax';

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function computeProgressiveTax(
  taxableIncome: number,
  brackets: TaxBracket[]
): { totalTax: number; slices: BracketSlice[]; marginalRate: number } {
  const income = Math.max(0, taxableIncome);
  let totalTax = 0;
  let prevCap = 0;
  const slices: BracketSlice[] = [];
  let marginalRate = brackets.length > 0 ? brackets[0].rate : 0;

  for (const bracket of brackets) {
    const cap = bracket.upTo;
    const width = cap === null ? Infinity : Math.max(0, cap - prevCap);
    const sliceAmount = Math.max(0, Math.min(income - prevCap, width));
    const sliceTax = sliceAmount * bracket.rate;

    if (sliceAmount > 0 || (income === 0 && prevCap === 0)) {
      slices.push({
        from: prevCap,
        to: cap,
        rate: bracket.rate,
        taxableAmount: round2(sliceAmount),
        taxAmount: round2(sliceTax),
      });
    }

    if (income > prevCap) {
      marginalRate = bracket.rate;
    }

    totalTax += sliceTax;
    if (cap === null) break;
    prevCap = cap;
  }

  return {
    totalTax: round2(totalTax),
    slices,
    marginalRate,
  };
}

/**
 * Computes Federal Qualified Dividends / LTCG tax using IRS Qualified Dividends
 * and Capital Gain Tax Worksheet stacking (preferential income stacks on top of ordinary taxable income).
 */
export function computeStackedPreferentialTax(
  ordinaryTaxable: number,
  preferentialIncome: number,
  ltcgBrackets: TaxBracket[]
): { totalTax: number; slices: BracketSlice[] } {
  if (preferentialIncome <= 0) {
    return { totalTax: 0, slices: [] };
  }

  const start = Math.max(0, ordinaryTaxable);
  const end = start + preferentialIncome;
  let prevCap = 0;
  let totalTax = 0;
  const slices: BracketSlice[] = [];

  for (const bracket of ltcgBrackets) {
    const cap = bracket.upTo === null ? Infinity : bracket.upTo;
    const overlapStart = Math.max(start, prevCap);
    const overlapEnd = Math.min(end, cap);
    const sliceAmount = Math.max(0, overlapEnd - overlapStart);

    if (sliceAmount > 0) {
      const sliceTax = sliceAmount * bracket.rate;
      slices.push({
        from: prevCap,
        to: bracket.upTo,
        rate: bracket.rate,
        taxableAmount: round2(sliceAmount),
        taxAmount: round2(sliceTax),
      });
      totalTax += sliceTax;
    }

    if (bracket.upTo === null) break;
    prevCap = bracket.upTo;
  }

  return { totalTax: round2(totalTax), slices };
}

/**
 * Exact IRS Pub. 915 taxable Social Security calculation for Married Filing Jointly.
 * Base thresholds: $32,000 (50% band) and $44,000 (85% band).
 */
export function computeTaxableSocialSecurityMfj(
  grossSs: number,
  otherProvisionalIncome: number
): number {
  if (grossSs <= 0) return 0;
  const provisional = otherProvisionalIncome + 0.5 * grossSs;
  const base1 = 32000;
  const base2 = 44000;

  if (provisional <= base1) return 0;

  const tier1Width = base2 - base1; // $12,000
  const maxTier1Taxable = Math.min(0.5 * grossSs, 0.5 * tier1Width); // max $6,000

  if (provisional <= base2) {
    return round2(Math.min(0.5 * grossSs, 0.5 * (provisional - base1)));
  }

  const tier2 = 0.85 * (provisional - base2) + maxTier1Taxable;
  return round2(Math.min(0.85 * grossSs, tier2));
}

function getBracketLowerBound(brackets: TaxBracket[], idx: number): number {
  if (idx <= 0) return 0;
  return brackets[idx - 1].upTo ?? 0;
}

/**
 * Exact NY Tax Law § 601(d-2) Tax Table Benefit Recapture derived dynamically
 * from the active bracket schedule so editing tax brackets keeps recapture consistent.
 * Strictly continuous and monotonically non-decreasing in both NYAGI and taxable income.
 */
export function computeNyTaxBenefitRecapture(
  nyAgi: number,
  nyTaxableIncome: number,
  progressiveTax: number,
  brackets: TaxBracket[],
  bands: NyRecaptureBand[]
): { recaptureAmount: number; activeLabel: string | null; effectiveMarginalRate: number } {
  if (nyTaxableIncome <= 0 || bands.length === 0 || brackets.length === 0) {
    return {
      recaptureAmount: 0,
      activeLabel: null,
      effectiveMarginalRate: brackets[0]?.rate ?? 0,
    };
  }

  const progResult = computeProgressiveTax(nyTaxableIncome, brackets);
  let activeMarginal = progResult.marginalRate;

  // Find the highest recapture band whose NYAGI threshold is exceeded
  let activeBandIndex = -1;
  for (let i = 0; i < bands.length; i++) {
    if (nyAgi > bands[i].agiThreshold) {
      activeBandIndex = i;
    }
  }

  if (activeBandIndex < 0) {
    return { recaptureAmount: 0, activeLabel: null, effectiveMarginalRate: activeMarginal };
  }

  // Clamp to the highest bracket applicable to nyTaxableIncome so lower taxable income never over-recaptures
  const computeFullGapAtBracket = (bracketIdx: number, t: number): number => {
    const safeIdx = Math.min(bracketIdx, brackets.length - 1);
    const rate = brackets[safeIdx].rate;
    const lowerBound = getBracketLowerBound(brackets, safeIdx);
    const evalT = Math.min(t, lowerBound);
    const taxAtEval = computeProgressiveTax(evalT, brackets).totalTax;
    return Math.max(0, rate * evalT - taxAtEval);
  };

  // Top flat recapture band (e.g. NYAGI > $25M -> flat 10.9% * T)
  const band = bands[activeBandIndex];
  const targetIdx = Math.min(band.targetBracketIndex, brackets.length - 1);
  const targetRate = brackets[targetIdx].rate;

  if (activeBandIndex === bands.length - 1 && band.phaseInWidth <= 1) {
    const flatTax = targetRate * nyTaxableIncome;
    return {
      recaptureAmount: round2(Math.max(0, flatTax - progressiveTax)),
      activeLabel: band.label,
      effectiveMarginalRate: targetRate,
    };
  }

  // Find taxable income's own bracket index
  let tBracketIdx = 0;
  for (let i = 0; i < brackets.length; i++) {
    if (brackets[i].upTo === null || nyTaxableIncome <= (brackets[i].upTo as number)) {
      tBracketIdx = i;
      break;
    }
  }

  // Effective recapture target index cannot exceed the bracket containing T
  const effectiveIdx = Math.min(targetIdx, tBracketIdx);
  if (effectiveIdx <= 0) {
    return { recaptureAmount: 0, activeLabel: null, effectiveMarginalRate: activeMarginal };
  }

  // Determine whether we are in the active phase-in of band matching effectiveIdx,
  // or fully phased in for a lower taxable-income bracket while NYAGI is higher
  const fullGap = computeFullGapAtBracket(effectiveIdx, nyTaxableIncome);

  if (effectiveIdx < targetIdx) {
    // NYAGI is past a higher bracket threshold while T is in a lower bracket -> fully recaptured at T's own bracket rate!
    return {
      recaptureAmount: round2(fullGap),
      activeLabel: band.label,
      effectiveMarginalRate: brackets[effectiveIdx].rate,
    };
  }

  // Base recapture from the immediately preceding recapture tier (if any)
  const prevGap = effectiveIdx > 1 ? computeFullGapAtBracket(effectiveIdx - 1, nyTaxableIncome) : 0;
  const baseRecapture = activeBandIndex > 0 ? prevGap : 0;
  const incrementalBenefit = Math.max(0, fullGap - baseRecapture);
  const rawFraction = (nyAgi - band.agiThreshold) / Math.max(1, band.phaseInWidth);
  const fraction = Math.round(Math.max(0, Math.min(1, rawFraction)) * 10000) / 10000;
  const recaptureAmount = round2(baseRecapture + incrementalBenefit * fraction);

  activeMarginal = Math.max(activeMarginal, targetRate);

  return {
    recaptureAmount,
    activeLabel: fraction >= 1 ? `${band.label} (Fully phased in)` : `${band.label} (${(fraction * 100).toFixed(1)}% phased in)`,
    effectiveMarginalRate: activeMarginal,
  };
}

function computeSafeHarbor(
  priorYearTax: number,
  priorYearAgi: number,
  currentYearTax: number,
  lowPct: number,
  highPct: number,
  highAgiThreshold: number,
  currentPct: number,
  minBalanceException: number,
  totalWithholdingOnly: number,
  totalQuarterlyPaid: number
): SafeHarborResult {
  const priorYearThresholdPct = priorYearAgi > highAgiThreshold ? highPct : lowPct;
  const priorYearTarget = priorYearTax > 0 ? round2(priorYearTax * priorYearThresholdPct) : 0;
  const currentYearTarget = round2(currentYearTax * currentPct);

  let requiredTarget: number;
  let targetBasis: 'prior_year' | 'current_year' | 'de_minimis';

  if (currentYearTax - totalWithholdingOnly < minBalanceException) {
    requiredTarget = Math.max(0, round2(currentYearTax - minBalanceException));
    targetBasis = 'de_minimis';
  } else if (priorYearTax > 0 && priorYearTarget <= currentYearTarget) {
    requiredTarget = priorYearTarget;
    targetBasis = 'prior_year';
  } else {
    requiredTarget = currentYearTarget;
    targetBasis = 'current_year';
  }

  const totalProjectedPayments = round2(totalWithholdingOnly + totalQuarterlyPaid);
  const balanceDueAfterWithholding = currentYearTax - totalWithholdingOnly;
  const deMinimisSafe = balanceDueAfterWithholding < minBalanceException;
  const isProtectedByWithholdingOnly = deMinimisSafe || totalWithholdingOnly >= requiredTarget;
  const isProtected = deMinimisSafe || totalProjectedPayments >= requiredTarget;
  const shortfallToSafeHarbor = isProtected ? 0 : round2(Math.max(0, requiredTarget - totalProjectedPayments));

  return {
    priorYearThresholdPct,
    priorYearTarget,
    currentYearTarget,
    requiredTarget,
    minBalanceException,
    totalProjectedPayments,
    totalWithholdingOnly: round2(totalWithholdingOnly),
    isProtectedByWithholdingOnly,
    isProtected,
    shortfallToSafeHarbor,
    targetBasis,
  };
}

interface CoreTaxRun {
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
  capitalGainLossOnReturn: number;
  capitalLossCarryforwardOut: number;
  bucket1GrossFedIncome: number;
  bucket2IraGross: number;
  federalAgi: number;
  magi: number;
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
  fedStandardDeductionBase: number;
  fedStandardDeductionTotal: number;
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
  headroomToSaltPhaseout: number | null;
}

function runCoreTax(plan: TaxYearPlan, includeBucket2: boolean): CoreTaxRun {
  const { rules, profile, options, bucket1, deductions } = plan;
  const activeWithdrawals = includeBucket2 ? plan.bucket2Withdrawals : [];

  // 1. Pensions, RMDs, Social Security
  let pensionGross = 0;
  let nyGovExemptPension = 0;
  const eligibleBySpouse: Record<SpouseKey, number> = { spouse1: 0, spouse2: 0 };

  for (const p of bucket1.pensions) {
    const amt = Math.max(0, p.annualGross || 0);
    pensionGross += amt;
    if (p.nyTreatment === 'gov_exempt') {
      nyGovExemptPension += amt;
    } else if (p.nyTreatment === 'private_20k') {
      eligibleBySpouse[p.owner] += amt;
    }
  }

  let rmdGross = 0;
  for (const r of bucket1.rmds) {
    const amt = Math.max(0, r.annualGross || 0);
    rmdGross += amt;
  }

  let bucket2IraGross = 0;
  for (const w of activeWithdrawals) {
    const amt = Math.max(0, w.grossAmount || 0);
    bucket2IraGross += amt;
  }

  let socialSecurityGross = 0;
  for (const s of bucket1.socialSecurity) {
    socialSecurityGross += Math.max(0, s.annualGross || 0);
  }

  // 2. Investments (brokerage dividends, bank interest, CDs)
  let investmentGrossPlannedOrActual = 0;
  let investmentTaxableFed = 0;
  let investmentQualifiedDivs = 0;
  let investmentUsTreasury = 0;
  let investmentMuniExempt = 0;

  for (const inv of bucket1.investmentAccounts) {
    const total = Math.max(0, inv.actualOverride !== null ? inv.actualOverride : inv.plannedAnnual || 0);
    investmentGrossPlannedOrActual += total;

    if (options.advancedInvestmentMode) {
      const muni = Math.min(total, Math.max(0, inv.muniExemptPortion || 0));
      const taxableFed = Math.max(0, total - muni);
      const qual = Math.min(taxableFed, Math.max(0, inv.qualifiedPortion || 0));
      const treasury = Math.min(taxableFed, Math.max(0, inv.usTreasuryPortion || 0));
      investmentMuniExempt += muni;
      investmentTaxableFed += taxableFed;
      investmentQualifiedDivs += qual;
      investmentUsTreasury += treasury;
    } else {
      // Simple mode: treat all dividends & interest as ordinary taxable income (matches spreadsheet!)
      investmentTaxableFed += total;
    }
  }

  // 3. Other / Edge Items & Capital Gains / Losses
  let otherOrdinaryTotal = 0;
  let netShortTermGainLoss = 0;
  let netLongTermGainLoss = 0;

  for (const item of bucket1.otherItems) {
    const amt = item.amount || 0;
    if (item.category === 'capital_gain_loss') {
      if (item.longTerm) netLongTermGainLoss += amt;
      else netShortTermGainLoss += amt;
    } else {
      otherOrdinaryTotal += amt;
    }
  }

  const netCapitalGainLossRaw = netShortTermGainLoss + netLongTermGainLoss;
  const carryforwardIn = Math.max(0, bucket1.capitalLossCarryforward || 0);
  const netCapitalGainLossAfterCarryforward = netCapitalGainLossRaw - carryforwardIn;
  const lossLimit = Math.abs(rules.capitalLossAnnualLimit);
  const capitalGainLossOnReturn =
    netCapitalGainLossAfterCarryforward < -lossLimit
      ? -lossLimit
      : netCapitalGainLossAfterCarryforward;
  const capitalLossCarryforwardOut =
    netCapitalGainLossAfterCarryforward < -lossLimit
      ? round2(Math.abs(netCapitalGainLossAfterCarryforward) - lossLimit)
      : 0;

  // Net LTCG portion eligible for preferential rates (apply ST losses & carryforward against LTCG per IRS Schedule D)
  let netPreferentialCapGain = 0;
  if (netCapitalGainLossAfterCarryforward > 0 && netLongTermGainLoss > 0) {
    const stAndCfOffset = Math.min(0, netShortTermGainLoss) - carryforwardIn;
    netPreferentialCapGain = Math.max(0, netLongTermGainLoss + stAndCfOffset);
  }

  // 4. Taxable Social Security & Federal AGI
  const nonSsFedIncome =
    pensionGross +
    rmdGross +
    investmentTaxableFed +
    otherOrdinaryTotal +
    capitalGainLossOnReturn +
    bucket2IraGross;
  const socialSecurityTaxableFed = computeTaxableSocialSecurityMfj(
    socialSecurityGross,
    Math.max(0, nonSsFedIncome)
  );

  const federalAgi = round2(Math.max(0, nonSsFedIncome + socialSecurityTaxableFed));
  const magi = federalAgi;
  const bucket1GrossFedIncome = round2(Math.max(0, federalAgi - bucket2IraGross));

  // 5. New York State & New York City (computed before Federal SALT deduction so zero circularity)
  const capPerSpouse = Math.max(0, rules.nyPensionExclusionPerSpouse);
  const nySpouse1PensionEligible = round2(eligibleBySpouse.spouse1);
  const nySpouse1PensionExcluded = round2(Math.min(capPerSpouse, eligibleBySpouse.spouse1));
  const nySpouse2PensionEligible = round2(eligibleBySpouse.spouse2);
  const nySpouse2PensionExcluded = round2(Math.min(capPerSpouse, eligibleBySpouse.spouse2));
  const nySocialSecurityExcluded = socialSecurityTaxableFed;
  const nyUsTreasuryExcluded = options.advancedInvestmentMode ? investmentUsTreasury : 0;

  const nyTotalSubtractions = round2(
    nyGovExemptPension +
      nySpouse1PensionExcluded +
      nySpouse2PensionExcluded +
      nySocialSecurityExcluded +
      nyUsTreasuryExcluded
  );
  const nyAgi = round2(Math.max(0, federalAgi - nyTotalSubtractions));
  const nyDeductionUsed = round2(Math.max(0, rules.nyStandardDeduction));
  const nyTaxableIncome = round2(Math.max(0, nyAgi - nyDeductionUsed));

  const nysProg = computeProgressiveTax(nyTaxableIncome, rules.nysBrackets);
  const nysBaseProgressiveTax = nysProg.totalTax;
  let nysRecaptureTax = 0;
  let nyRecaptureActiveLabel: string | null = null;
  let nysMarginalRate = nysProg.marginalRate;

  if (options.enableNyRecapture) {
    const rec = computeNyTaxBenefitRecapture(
      nyAgi,
      nyTaxableIncome,
      nysBaseProgressiveTax,
      rules.nysBrackets,
      rules.nysRecaptureBands
    );
    nysRecaptureTax = rec.recaptureAmount;
    nyRecaptureActiveLabel = rec.activeLabel;
    nysMarginalRate = rec.effectiveMarginalRate;
  }

  const nysTaxBeforeCredits = round2(nysBaseProgressiveTax + nysRecaptureTax);
  const nyCreditsApplied = round2(Math.min(nysTaxBeforeCredits, Math.max(0, deductions.nyCredits || 0)));
  const nysTax = round2(Math.max(0, nysTaxBeforeCredits - nyCreditsApplied));

  let nycTax = 0;
  let nycMarginalRate = 0;
  let nycBracketBreakdown: BracketSlice[] = [];
  if (profile.nycResident) {
    const nycProg = computeProgressiveTax(nyTaxableIncome, rules.nycBrackets);
    nycTax = nycProg.totalTax;
    nycMarginalRate = nycProg.marginalRate;
    nycBracketBreakdown = nycProg.slices;
  }
  const nyTotalTax = round2(nysTax + nycTax);

  // 6. Federal Deductions (Standard vs Itemized vs Fixed Override + OBBBA Senior Bonus)
  const seniorCount = (profile.spouse1Age65Plus ? 1 : 0) + (profile.spouse2Age65Plus ? 1 : 0);
  const fedStandardDeductionBase = rules.fedStandardDeduction;
  const fedStandardDeductionTotal = round2(
    rules.fedStandardDeduction + seniorCount * rules.fedSeniorAdditional
  );

  // Each qualifying spouse 65+ gets up to $6,000 bonus, phased out at 6% of MAGI over $150,000
  const bonusReductionPerSpouse =
    Math.max(0, magi - rules.fedSeniorBonusPhaseoutStart) * rules.fedSeniorBonusPhaseoutRate;
  const bonusPerSpouse = Math.max(0, rules.fedSeniorBonus - bonusReductionPerSpouse);
  const obbbaSeniorBonusDeduction = round2(seniorCount * bonusPerSpouse);

  const saltEligible = round2(
    (options.saltInputMode === 'auto_from_ny' ? nyTotalTax : Math.max(0, options.manualSaltPaid || 0)) +
      Math.max(0, deductions.propertyTaxes || 0)
  );

  let effectiveSaltCap = rules.saltCap;
  let saltPhaseoutReduction = 0;
  if (options.enableSaltPhaseout && magi > rules.saltPhaseoutStart) {
    saltPhaseoutReduction = (magi - rules.saltPhaseoutStart) * rules.saltPhaseoutRate;
    effectiveSaltCap = Math.max(rules.saltFloor, rules.saltCap - saltPhaseoutReduction);
    saltPhaseoutReduction = rules.saltCap - effectiveSaltCap;
  }
  effectiveSaltCap = round2(effectiveSaltCap);
  saltPhaseoutReduction = round2(saltPhaseoutReduction);

  const saltDeductible = round2(Math.min(saltEligible, effectiveSaltCap));
  const rawCharity = Math.max(0, deductions.charitableCash || 0);
  const charitableDeductible = round2(
    options.enableCharityFloor ? Math.max(0, rawCharity - rules.charityAgiFloorRate * federalAgi) : rawCharity
  );
  const fedItemizedTotal = round2(
    saltDeductible +
      charitableDeductible +
      Math.max(0, deductions.mortgageInterest || 0) +
      Math.max(0, deductions.otherItemized || 0)
  );

  let deductionMethodUsed: 'standard' | 'itemized' | 'fixed';
  let fedDeductionUsed: number;

  if (options.federalDeductionMode === 'fixed') {
    deductionMethodUsed = 'fixed';
    fedDeductionUsed = round2(Math.max(0, options.federalDeductionOverride || 0));
  } else if (fedItemizedTotal > fedStandardDeductionTotal) {
    deductionMethodUsed = 'itemized';
    fedDeductionUsed = round2(fedItemizedTotal + obbbaSeniorBonusDeduction);
  } else {
    deductionMethodUsed = 'standard';
    fedDeductionUsed = round2(fedStandardDeductionTotal + obbbaSeniorBonusDeduction);
  }

  const fedTaxableIncome = round2(Math.max(0, federalAgi - fedDeductionUsed));

  // 7. Federal Income Tax (Ordinary + Optional Preferential Stacking + Optional 3.8% NIIT)
  const rawPrefIncome = options.advancedInvestmentMode
    ? round2(investmentQualifiedDivs + netPreferentialCapGain)
    : 0;
  const fedPreferentialIncome = round2(Math.min(fedTaxableIncome, rawPrefIncome));
  const fedOrdinaryTaxableIncome = round2(Math.max(0, fedTaxableIncome - fedPreferentialIncome));

  const fedOrd = computeProgressiveTax(fedOrdinaryTaxableIncome, rules.fedOrdinaryBrackets);
  const fedPref = computeStackedPreferentialTax(
    fedOrdinaryTaxableIncome,
    fedPreferentialIncome,
    rules.fedLtcgBrackets
  );

  const fedOrdinaryTax = fedOrd.totalTax;
  const fedPreferentialTax = fedPref.totalTax;

  // Net Investment Income Tax (3.8% over $250,000 MAGI)
  let niitBase = 0;
  let niitTax = 0;
  if (options.advancedInvestmentMode && options.enableNiit && magi > rules.niitThreshold) {
    const netInvestmentIncome = Math.max(0, investmentTaxableFed + Math.max(0, capitalGainLossOnReturn));
    const excessMagi = Math.max(0, magi - rules.niitThreshold);
    niitBase = round2(Math.min(netInvestmentIncome, excessMagi));
    niitTax = round2(niitBase * rules.niitRate);
  }

  const fedTaxBeforeCredits = round2(fedOrdinaryTax + fedPreferentialTax + niitTax);
  const sgoEligible = Math.min(
    Math.max(0, rules.fedSgoCreditCap),
    Math.max(0, deductions.fedSgoCredit || 0)
  );
  // §25F is nonrefundable against regular Federal income tax (does not offset NIIT)
  const fedSgoCreditApplied = round2(Math.min(fedOrdinaryTax + fedPreferentialTax, sgoEligible));
  const fedOtherCreditsApplied = round2(
    Math.min(
      Math.max(0, fedTaxBeforeCredits - fedSgoCreditApplied),
      Math.max(0, deductions.fedOtherCredits || 0)
    )
  );
  const fedTotalCreditsApplied = round2(fedSgoCreditApplied + fedOtherCreditsApplied);
  const fedTotalTax = round2(Math.max(0, fedTaxBeforeCredits - fedTotalCreditsApplied));
  const totalTaxAllJurisdictions = round2(fedTotalTax + nyTotalTax);

  const fedEffectiveRate = federalAgi > 0 ? fedTotalTax / federalAgi : 0;
  const combinedEffectiveRate = federalAgi > 0 ? totalTaxAllJurisdictions / federalAgi : 0;

  // Headroom to next Federal ordinary bracket
  let fedHeadroomToNextBracket: number | null = null;
  let fedNextBracketRate: number | null = null;
  for (let i = 0; i < rules.fedOrdinaryBrackets.length; i++) {
    const b = rules.fedOrdinaryBrackets[i];
    if (b.upTo !== null && fedOrdinaryTaxableIncome <= b.upTo) {
      fedHeadroomToNextBracket = round2(b.upTo - fedOrdinaryTaxableIncome);
      fedNextBracketRate = rules.fedOrdinaryBrackets[i + 1]?.rate ?? null;
      break;
    }
  }

  const headroomToSaltPhaseout = options.enableSaltPhaseout
    ? round2(rules.saltPhaseoutStart - magi)
    : null;

  return {
    pensionGross: round2(pensionGross),
    socialSecurityGross: round2(socialSecurityGross),
    socialSecurityTaxableFed,
    rmdGross: round2(rmdGross),
    investmentGrossPlannedOrActual: round2(investmentGrossPlannedOrActual),
    investmentTaxableFed: round2(investmentTaxableFed),
    investmentQualifiedDivs: round2(investmentQualifiedDivs),
    investmentUsTreasury: round2(investmentUsTreasury),
    investmentMuniExempt: round2(investmentMuniExempt),
    otherOrdinaryTotal: round2(otherOrdinaryTotal),
    netCapitalGainLossRaw: round2(netCapitalGainLossRaw),
    netCapitalGainLossAfterCarryforward: round2(netCapitalGainLossAfterCarryforward),
    capitalGainLossOnReturn: round2(capitalGainLossOnReturn),
    capitalLossCarryforwardOut,
    bucket1GrossFedIncome,
    bucket2IraGross: round2(bucket2IraGross),
    federalAgi,
    magi,
    nySpouse1PensionEligible,
    nySpouse1PensionExcluded,
    nySpouse2PensionEligible,
    nySpouse2PensionExcluded,
    nyGovExemptPension: round2(nyGovExemptPension),
    nySocialSecurityExcluded,
    nyUsTreasuryExcluded,
    nyTotalSubtractions,
    nyAgi,
    nyDeductionUsed,
    nyTaxableIncome,
    nysBaseProgressiveTax,
    nysRecaptureTax,
    nysTaxBeforeCredits,
    nyCreditsApplied,
    nysTax,
    nycTax,
    nyTotalTax,
    nysMarginalRate,
    nycMarginalRate,
    nysBracketBreakdown: nysProg.slices,
    nycBracketBreakdown,
    nyRecaptureActiveLabel,
    fedStandardDeductionBase,
    fedStandardDeductionTotal,
    obbbaSeniorBonusDeduction,
    saltEligible,
    effectiveSaltCap,
    saltPhaseoutReduction,
    saltDeductible,
    charitableDeductible,
    fedItemizedTotal,
    deductionMethodUsed,
    fedDeductionUsed,
    fedTaxableIncome,
    fedOrdinaryTaxableIncome,
    fedPreferentialIncome,
    fedOrdinaryTax,
    fedPreferentialTax,
    niitBase,
    niitTax,
    fedTaxBeforeCredits,
    fedSgoCreditApplied,
    fedOtherCreditsApplied,
    fedTotalCreditsApplied,
    fedTotalTax,
    fedMarginalRate: fedOrd.marginalRate,
    fedEffectiveRate,
    combinedEffectiveRate,
    totalTaxAllJurisdictions,
    fedBracketBreakdown: fedOrd.slices,
    fedHeadroomToNextBracket,
    fedNextBracketRate,
    headroomToSaltPhaseout,
  };
}

export function calculateTaxPlan(plan: TaxYearPlan): TaxCalculationResult {
  const full = runCoreTax(plan, true);
  const b1Only = plan.bucket2Withdrawals.length > 0 ? runCoreTax(plan, false) : full;

  const bucket1FedTax = b1Only.fedTotalTax;
  const bucket1NysTax = b1Only.nysTax;
  const bucket1NycTax = b1Only.nycTax;

  const bucket2IncrementalFedTax = round2(full.fedTotalTax - bucket1FedTax);
  const bucket2IncrementalNysTax = round2(full.nysTax - bucket1NysTax);
  const bucket2IncrementalNycTax = round2(full.nycTax - bucket1NycTax);

  // Withholdings
  const bucket1FedWithholding = round2(
    plan.bucket1.pensions.reduce((s, p) => s + Math.max(0, p.fedWithholding || 0), 0) +
      plan.bucket1.socialSecurity.reduce((s, x) => s + Math.max(0, x.fedWithholding || 0), 0) +
      plan.bucket1.rmds.reduce((s, r) => s + Math.max(0, r.fedWithholding || 0), 0) +
      plan.bucket1.otherItems.reduce((s, o) => s + Math.max(0, o.fedWithholding || 0), 0)
  );
  const bucket1NyWithholding = round2(
    plan.bucket1.pensions.reduce((s, p) => s + Math.max(0, p.nyWithholding || 0), 0) +
      plan.bucket1.rmds.reduce((s, r) => s + Math.max(0, r.nyWithholding || 0), 0) +
      plan.bucket1.otherItems.reduce((s, o) => s + Math.max(0, o.nyWithholding || 0), 0)
  );

  const bucket2FedWithholding = round2(
    plan.bucket2Withdrawals.reduce((s, w) => s + Math.max(0, w.fedWithholding || 0), 0)
  );
  const bucket2NyWithholding = round2(
    plan.bucket2Withdrawals.reduce((s, w) => s + Math.max(0, w.nyWithholding || 0), 0)
  );

  const pensionFedWithholding = round2(
    plan.bucket1.pensions.reduce((s, p) => s + Math.max(0, p.fedWithholding || 0), 0)
  );
  const pensionNyWithholding = round2(
    plan.bucket1.pensions.reduce((s, p) => s + Math.max(0, p.nyWithholding || 0), 0)
  );

  const totalFedWithholding = round2(bucket1FedWithholding + bucket2FedWithholding);
  const totalNyWithholding = round2(bucket1NyWithholding + bucket2NyWithholding);
  const nonPensionFedWithholding = round2(totalFedWithholding - pensionFedWithholding);
  const nonPensionNyWithholding = round2(totalNyWithholding - pensionNyWithholding);

  // Quarterly paid actuals
  let fedQuarterlyPaidTotal = 0;
  let nyQuarterlyStatePaidTotal = 0;
  let nyQuarterlyCityPaidTotal = 0;

  for (const qp of plan.quarterlyPayments) {
    if (qp.fedPaid) fedQuarterlyPaidTotal += Math.max(0, qp.fedActualAmount || 0);
    if (qp.nyPaid) {
      nyQuarterlyStatePaidTotal += Math.max(0, qp.nyActualStateAmount || 0);
      nyQuarterlyCityPaidTotal += Math.max(0, qp.nyActualCityAmount || 0);
    }
  }
  fedQuarterlyPaidTotal = round2(fedQuarterlyPaidTotal);
  nyQuarterlyStatePaidTotal = round2(nyQuarterlyStatePaidTotal);
  nyQuarterlyCityPaidTotal = round2(nyQuarterlyCityPaidTotal);
  const nyQuarterlyCombinedPaidTotal = round2(nyQuarterlyStatePaidTotal + nyQuarterlyCityPaidTotal);

  const fedTotalPaidAndWithheld = round2(totalFedWithholding + fedQuarterlyPaidTotal);
  const nyTotalPaidAndWithheld = round2(totalNyWithholding + nyQuarterlyCombinedPaidTotal);
  const totalPaidAndWithheld = round2(fedTotalPaidAndWithheld + nyTotalPaidAndWithheld);

  // Remaining full-year balances
  const fedRemainingToPay = round2(Math.max(0, full.fedTotalTax - fedTotalPaidAndWithheld));

  // Allocate NY withholding proportionally across NYS and NYC based on tax share (for Form IT-2105 split)
  const nysShare = full.nyTotalTax > 0 ? full.nysTax / full.nyTotalTax : 1;
  const nycShare = full.nyTotalTax > 0 ? full.nycTax / full.nyTotalTax : 0;
  const totalNyRemainingRaw = Math.max(0, full.nyTotalTax - nyTotalPaidAndWithheld);
  const nysRemainingToPay = round2(
    Math.max(0, full.nysTax - totalNyWithholding * nysShare - nyQuarterlyStatePaidTotal)
  );
  const nycRemainingToPay = round2(
    Math.max(0, full.nycTax - totalNyWithholding * nycShare - nyQuarterlyCityPaidTotal)
  );
  // Keep NYS + NYC exact sum matching total NY remaining
  const splitSum = nysRemainingToPay + nycRemainingToPay;
  const adjNysRemaining =
    splitSum > 0 && Math.abs(splitSum - totalNyRemainingRaw) > 0.02
      ? round2(totalNyRemainingRaw * (nysRemainingToPay / splitSum))
      : nysRemainingToPay;
  const adjNycRemaining = round2(Math.max(0, totalNyRemainingRaw - adjNysRemaining));
  const nyCombinedRemainingToPay = round2(adjNysRemaining + adjNycRemaining);

  const totalRemainingToPay = round2(fedRemainingToPay + nyCombinedRemainingToPay);
  const fedPaidPct = full.fedTotalTax > 0 ? Math.min(1, fedTotalPaidAndWithheld / full.fedTotalTax) : 1;
  const nyPaidPct = full.nyTotalTax > 0 ? Math.min(1, nyTotalPaidAndWithheld / full.nyTotalTax) : 1;
  const fedUnpaidPct = full.fedTotalTax > 0 ? Math.max(0, fedRemainingToPay / full.fedTotalTax) : 0;
  const nyUnpaidPct = full.nyTotalTax > 0 ? Math.max(0, nyCombinedRemainingToPay / full.nyTotalTax) : 0;

  // Safe Harbor calculations
  const fedSafeHarbor = computeSafeHarbor(
    plan.profile.priorYearFedTax,
    plan.profile.priorYearFedAgi,
    full.fedTotalTax,
    plan.rules.fedSafeHarborPriorLowPct,
    plan.rules.fedSafeHarborPriorHighPct,
    plan.rules.fedSafeHarborHighAgiThreshold,
    plan.rules.fedSafeHarborCurrentPct,
    plan.rules.fedUnderpaymentMinBalance,
    totalFedWithholding,
    fedQuarterlyPaidTotal
  );
  const nySafeHarbor = computeSafeHarbor(
    plan.profile.priorYearNyTotalTax,
    plan.profile.priorYearNyAgi,
    full.nyTotalTax,
    plan.rules.nySafeHarborPriorLowPct,
    plan.rules.nySafeHarborPriorHighPct,
    plan.rules.nySafeHarborHighAgiThreshold,
    plan.rules.nySafeHarborCurrentPct,
    plan.rules.nyUnderpaymentMinBalance,
    totalNyWithholding,
    nyQuarterlyCombinedPaidTotal
  );

  // Bucket 1 flat quarterly baseline (before discretionary IRA withdrawals)
  const fedBaselineQuarterly = round2(Math.max(0, bucket1FedTax - bucket1FedWithholding) / 4);
  const b1NyTotal = bucket1NysTax + bucket1NycTax;
  const b1NysShare = b1NyTotal > 0 ? bucket1NysTax / b1NyTotal : 1;
  const b1NycShare = b1NyTotal > 0 ? bucket1NycTax / b1NyTotal : 0;
  const nysBaselineQuarterly = round2(Math.max(0, bucket1NysTax - bucket1NyWithholding * b1NysShare) / 4);
  const nycBaselineQuarterly = round2(Math.max(0, bucket1NycTax - bucket1NyWithholding * b1NycShare) / 4);

  // Distribute remaining payments across unpaid quarters:
  // - Custom planned overrides on unpaid quarters stay fixed (and do NOT count as actually paid)
  // - Remaining unpaid "Auto" quarters split whatever is left evenly (with rounding on the last)
  const nySplitRatio =
    nyCombinedRemainingToPay > 0 ? adjNysRemaining / nyCombinedRemainingToPay : nysShare;

  const fedCustomMap = new Map<number, number>();
  let fedCustomPlannedTotal = 0;
  for (const qp of plan.quarterlyPayments) {
    if (!qp.fedPaid && qp.fedPlannedOverride != null && Number.isFinite(qp.fedPlannedOverride)) {
      const amt = Math.round(Math.max(0, qp.fedPlannedOverride));
      fedCustomMap.set(qp.quarter, amt);
      fedCustomPlannedTotal += amt;
    }
  }
  fedCustomPlannedTotal = round2(fedCustomPlannedTotal);

  const fedAutoQuarters = plan.quarterlyPayments.filter(
    (q) => !q.fedPaid && !fedCustomMap.has(q.quarter)
  );
  const fedAutoRemaining = Math.max(0, fedRemainingToPay - fedCustomPlannedTotal);
  const perAutoFed =
    fedAutoQuarters.length > 0 ? Math.round(fedAutoRemaining / fedAutoQuarters.length) : 0;

  const nyCustomMap = new Map<number, { nys: number; nyc: number; combined: number }>();
  let sumCustomNys = 0;
  let sumCustomNyc = 0;
  for (const qp of plan.quarterlyPayments) {
    if (
      !qp.nyPaid &&
      qp.nyPlannedCombinedOverride != null &&
      Number.isFinite(qp.nyPlannedCombinedOverride)
    ) {
      const combined = Math.round(Math.max(0, qp.nyPlannedCombinedOverride));
      const nysCustom = plan.profile.nycResident ? Math.round(combined * nySplitRatio) : combined;
      const nycCustom = Math.max(0, combined - nysCustom);
      nyCustomMap.set(qp.quarter, { nys: nysCustom, nyc: nycCustom, combined: nysCustom + nycCustom });
      sumCustomNys += nysCustom;
      sumCustomNyc += nycCustom;
    }
  }
  const nyCustomPlannedTotal = round2(sumCustomNys + sumCustomNyc);

  const nyAutoQuarters = plan.quarterlyPayments.filter(
    (q) => !q.nyPaid && !nyCustomMap.has(q.quarter)
  );
  const autoNysRem = Math.max(0, adjNysRemaining - sumCustomNys);
  const autoNycRem = Math.max(0, adjNycRemaining - sumCustomNyc);
  const perAutoNys = nyAutoQuarters.length > 0 ? Math.round(autoNysRem / nyAutoQuarters.length) : 0;
  const perAutoNyc = nyAutoQuarters.length > 0 ? Math.round(autoNycRem / nyAutoQuarters.length) : 0;

  let fedAutoSeen = 0;
  let nyAutoSeen = 0;

  const quarterlyPlan: QuarterlyRecommendation[] = plan.quarterlyPayments.map((qp) => {
    const fedIsCustomPlanned = !qp.fedPaid && fedCustomMap.has(qp.quarter);
    let fedRec = 0;
    if (fedIsCustomPlanned) {
      fedRec = fedCustomMap.get(qp.quarter)!;
    } else if (!qp.fedPaid && fedAutoQuarters.length > 0) {
      fedAutoSeen++;
      fedRec =
        fedAutoSeen === fedAutoQuarters.length
          ? Math.max(0, Math.round(fedAutoRemaining - perAutoFed * (fedAutoQuarters.length - 1)))
          : perAutoFed;
    }

    const nyIsCustomPlanned = !qp.nyPaid && nyCustomMap.has(qp.quarter);
    let nysRec = 0;
    let nycRec = 0;
    if (nyIsCustomPlanned) {
      const custom = nyCustomMap.get(qp.quarter)!;
      nysRec = custom.nys;
      nycRec = custom.nyc;
    } else if (!qp.nyPaid && nyAutoQuarters.length > 0) {
      nyAutoSeen++;
      nysRec =
        nyAutoSeen === nyAutoQuarters.length
          ? Math.max(0, Math.round(autoNysRem - perAutoNys * (nyAutoQuarters.length - 1)))
          : perAutoNys;
      nycRec =
        nyAutoSeen === nyAutoQuarters.length
          ? Math.max(0, Math.round(autoNycRem - perAutoNyc * (nyAutoQuarters.length - 1)))
          : perAutoNyc;
    }

    return {
      quarter: qp.quarter,
      dueDateLabel: qp.dueDateLabel,
      fedPaid: qp.fedPaid,
      nyPaid: qp.nyPaid,
      fedIsCustomPlanned,
      nyIsCustomPlanned,
      fedRecommended: fedRec,
      fedActual: qp.fedPaid ? round2(qp.fedActualAmount) : 0,
      nysRecommended: nysRec,
      nycRecommended: nycRec,
      nyCombinedRecommended: nysRec + nycRec,
      nyActualState: qp.nyPaid ? round2(qp.nyActualStateAmount) : 0,
      nyActualCity: qp.nyPaid ? round2(qp.nyActualCityAmount) : 0,
      nyActualCombined: qp.nyPaid ? round2(qp.nyActualStateAmount + qp.nyActualCityAmount) : 0,
      fedBaselineBucket1: fedBaselineQuarterly,
      nysBaselineBucket1: nysBaselineQuarterly,
      nycBaselineBucket1: nycBaselineQuarterly,
    };
  });

  const fedQuarterlyScheduledTotal = round2(
    quarterlyPlan.reduce((s, q) => s + (q.fedPaid ? q.fedActual : q.fedRecommended), 0)
  );
  const nyQuarterlyScheduledTotal = round2(
    quarterlyPlan.reduce((s, q) => s + (q.nyPaid ? q.nyActualCombined : q.nyCombinedRecommended), 0)
  );
  const fedProjectedUnpaidAfterSchedule = round2(
    Math.max(0, full.fedTotalTax - totalFedWithholding - fedQuarterlyScheduledTotal)
  );
  const nyProjectedUnpaidAfterSchedule = round2(
    Math.max(0, full.nyTotalTax - totalNyWithholding - nyQuarterlyScheduledTotal)
  );
  const fedProjectedUnpaidPctAfterSchedule =
    full.fedTotalTax > 0 ? Math.max(0, fedProjectedUnpaidAfterSchedule / full.fedTotalTax) : 0;
  const nyProjectedUnpaidPctAfterSchedule =
    full.nyTotalTax > 0 ? Math.max(0, nyProjectedUnpaidAfterSchedule / full.nyTotalTax) : 0;

  const fedNeededFor90Pct = Math.max(
    0,
    Math.ceil(full.fedTotalTax * plan.rules.fedSafeHarborCurrentPct - fedTotalPaidAndWithheld)
  );
  const nyNeededFor90Pct = Math.max(
    0,
    Math.ceil(full.nyTotalTax * plan.rules.nySafeHarborCurrentPct - nyTotalPaidAndWithheld)
  );
  const fedNeededFor90PctAfterCustom = Math.max(
    0,
    Math.round(fedNeededFor90Pct - fedCustomPlannedTotal)
  );
  const nyNeededFor90PctAfterCustom = Math.max(
    0,
    Math.round(nyNeededFor90Pct - nyCustomPlannedTotal)
  );

  return {
    ...full,
    bucket1FedTax,
    bucket1NysTax,
    bucket1NycTax,
    bucket2IncrementalFedTax,
    bucket2IncrementalNysTax,
    bucket2IncrementalNycTax,
    bucket1FedWithholding,
    bucket1NyWithholding,
    bucket2FedWithholding,
    bucket2NyWithholding,
    pensionFedWithholding,
    pensionNyWithholding,
    nonPensionFedWithholding,
    nonPensionNyWithholding,
    totalFedWithholding,
    totalNyWithholding,
    fedQuarterlyPaidTotal,
    nyQuarterlyStatePaidTotal,
    nyQuarterlyCityPaidTotal,
    nyQuarterlyCombinedPaidTotal,
    fedTotalPaidAndWithheld,
    nyTotalPaidAndWithheld,
    fedPaidPct,
    nyPaidPct,
    fedUnpaidPct,
    nyUnpaidPct,
    totalPaidAndWithheld,
    fedRemainingToPay,
    nysRemainingToPay: adjNysRemaining,
    nycRemainingToPay: adjNycRemaining,
    nyCombinedRemainingToPay,
    totalRemainingToPay,
    fedSafeHarbor,
    nySafeHarbor,
    fedBaselineQuarterly,
    nysBaselineQuarterly,
    nycBaselineQuarterly,
    fedQuarterlyScheduledTotal,
    nyQuarterlyScheduledTotal,
    fedProjectedUnpaidAfterSchedule,
    nyProjectedUnpaidAfterSchedule,
    fedProjectedUnpaidPctAfterSchedule,
    nyProjectedUnpaidPctAfterSchedule,
    fedNeededFor90Pct,
    nyNeededFor90Pct,
    fedNeededFor90PctAfterCustom,
    nyNeededFor90PctAfterCustom,
    quarterlyPlan,
  };
}
