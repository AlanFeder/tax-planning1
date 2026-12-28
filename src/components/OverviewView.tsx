import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Info,
  RotateCcw,
  ShieldCheck,
  Target,
} from 'lucide-react';
import type {
  QuarterNumber,
  QuarterlyPaymentRecord,
  TaxCalculationResult,
  TaxYearPlan,
} from '../types/tax';
import { formatCurrency, formatPercent, todayIsoDate } from '../utils/format';
import { CurrencyInput } from './CurrencyInput';

interface OverviewViewProps {
  plan: TaxYearPlan;
  calc: TaxCalculationResult;
  onUpdateQuarter: (quarter: QuarterNumber, patch: Partial<QuarterlyPaymentRecord>) => void;
  onBatchUpdateQuarters: (
    updater: (prev: QuarterlyPaymentRecord[]) => QuarterlyPaymentRecord[]
  ) => void;
  onNavigate: (view: 'income' | 'ira' | 'guide' | 'setup') => void;
  onDismissSampleBanner: () => void;
  onResetBlank: () => void;
}

const BRACKET_COLORS = [
  '#dce7e1',
  '#cfe0d7',
  '#bdd5c8',
  '#9ec2b0',
  '#f4dfb8',
  '#ebb988',
  '#e39b86',
];

function splitEvenly(total: number, count: number): number[] {
  if (count <= 0) return [];
  const safeTotal = Math.max(0, Math.round(total));
  const base = Math.round(safeTotal / count);
  return Array.from({ length: count }, (_, idx) =>
    idx === count - 1 ? Math.max(0, safeTotal - base * (count - 1)) : base
  );
}

export function OverviewView({
  plan,
  calc,
  onUpdateQuarter,
  onBatchUpdateQuarters,
  onNavigate,
  onDismissSampleBanner,
  onResetBlank,
}: OverviewViewProps) {
  const [expandedDetails, setExpandedDetails] = useState<Partial<Record<QuarterNumber, boolean>>>(
    {}
  );

  const toggleDetails = (q: QuarterNumber) => {
    setExpandedDetails((prev) => ({ ...prev, [q]: !prev[q] }));
  };

  const maxMeter = Math.max(
    650000,
    calc.fedOrdinaryTaxableIncome * 1.18,
    plan.rules.fedOrdinaryBrackets[4]?.upTo ?? 529100
  );

  const markerPct = Math.min(100, Math.max(0, (calc.fedOrdinaryTaxableIncome / maxMeter) * 100));

  const bracketSegments: Array<{ from: number; to: number; rate: number; color: string }> = [];
  let prev = 0;
  plan.rules.fedOrdinaryBrackets.forEach((b, i) => {
    const end = b.upTo === null ? maxMeter : Math.min(b.upTo, maxMeter);
    if (prev < maxMeter && end > prev) {
      bracketSegments.push({
        from: prev,
        to: end,
        rate: b.rate,
        color: BRACKET_COLORS[i % BRACKET_COLORS.length],
      });
    }
    prev = end;
  });

  const allSafeHarborProtected = calc.fedSafeHarbor.isProtected && calc.nySafeHarbor.isProtected;
  const nysShare = calc.nyTotalTax > 0 ? calc.nysTax / calc.nyTotalTax : 0.65;
  const nySplitRatio =
    calc.nyCombinedRemainingToPay > 0 ? calc.nysRemainingToPay / calc.nyCombinedRemainingToPay : nysShare;

  const hasAnyUnpaid = plan.quarterlyPayments.some((q) => !q.fedPaid || !q.nyPaid);
  const hasAnyCustomOverride = plan.quarterlyPayments.some(
    (q) =>
      (!q.fedPaid && q.fedPlannedOverride != null) ||
      (!q.nyPaid && q.nyPlannedCombinedOverride != null)
  );

  const openFedAuto = calc.quarterlyPlan.filter((q) => !q.fedPaid && !q.fedIsCustomPlanned);
  const openNyAuto = calc.quarterlyPlan.filter((q) => !q.nyPaid && !q.nyIsCustomPlanned);
  const openFedAutoSum = openFedAuto.reduce((s, q) => s + q.fedRecommended, 0);
  const openNyAutoSum = openNyAuto.reduce((s, q) => s + q.nyCombinedRecommended, 0);

  const openQuarterLabels = Array.from(
    new Set([
      ...calc.quarterlyPlan.filter((q) => !q.fedPaid).map((q) => `Q${q.quarter}`),
      ...calc.quarterlyPlan.filter((q) => !q.nyPaid).map((q) => `Q${q.quarter}`),
    ])
  );
  const openAutoLabels = Array.from(
    new Set([
      ...openFedAuto.map((q) => `Q${q.quarter}`),
      ...openNyAuto.map((q) => `Q${q.quarter}`),
    ])
  );

  const totalUnpaidPct =
    calc.totalTaxAllJurisdictions > 0
      ? Math.max(0, calc.totalRemainingToPay / calc.totalTaxAllJurisdictions)
      : 0;

  const toggleFedPaid = (
    qp: QuarterlyPaymentRecord,
    recommended: number,
    checked: boolean
  ) => {
    if (checked) {
      const amount = qp.fedPlannedOverride != null ? qp.fedPlannedOverride : recommended;
      onUpdateQuarter(qp.quarter, {
        fedPaid: true,
        fedActualAmount: amount,
        fedPlannedOverride: null,
        fedPaidDate: qp.fedPaidDate || todayIsoDate(),
      });
    } else {
      onUpdateQuarter(qp.quarter, {
        fedPaid: false,
        fedPlannedOverride: qp.fedActualAmount > 0 ? qp.fedActualAmount : null,
      });
    }
  };

  const toggleNyPaid = (
    qp: QuarterlyPaymentRecord,
    nysRec: number,
    nycRec: number,
    checked: boolean
  ) => {
    if (checked) {
      let stateAmt = nysRec;
      let cityAmt = nycRec;
      if (qp.nyPlannedCombinedOverride != null) {
        const rounded = Math.max(0, Math.round(qp.nyPlannedCombinedOverride));
        stateAmt = plan.profile.nycResident ? Math.round(rounded * nySplitRatio) : rounded;
        cityAmt = Math.max(0, rounded - stateAmt);
      }
      onUpdateQuarter(qp.quarter, {
        nyPaid: true,
        nyActualStateAmount: stateAmt,
        nyActualCityAmount: cityAmt,
        nyPlannedCombinedOverride: null,
        nyPaidDate: qp.nyPaidDate || todayIsoDate(),
      });
    } else {
      const combined = qp.nyActualStateAmount + qp.nyActualCityAmount;
      onUpdateQuarter(qp.quarter, {
        nyPaid: false,
        nyPlannedCombinedOverride: combined > 0 ? combined : null,
      });
    }
  };

  const handleSetOpenTo90Goal = () => {
    onBatchUpdateQuarters((prev) => {
      const unpaidFed = prev.filter((q) => !q.fedPaid);
      const autoFed = unpaidFed.filter((q) => q.fedPlannedOverride == null);
      const targetFedQs = autoFed.length > 0 ? autoFed : unpaidFed;
      const fedTotal =
        autoFed.length > 0 ? calc.fedNeededFor90PctAfterCustom : calc.fedNeededFor90Pct;
      const fedShares = splitEvenly(fedTotal, targetFedQs.length);
      const fedMap = new Map<number, number>();
      targetFedQs.forEach((q, idx) => fedMap.set(q.quarter, fedShares[idx]));

      const unpaidNy = prev.filter((q) => !q.nyPaid);
      const autoNy = unpaidNy.filter((q) => q.nyPlannedCombinedOverride == null);
      const targetNyQs = autoNy.length > 0 ? autoNy : unpaidNy;
      const nyTotal =
        autoNy.length > 0 ? calc.nyNeededFor90PctAfterCustom : calc.nyNeededFor90Pct;
      const nyShares = splitEvenly(nyTotal, targetNyQs.length);
      const nyMap = new Map<number, number>();
      targetNyQs.forEach((q, idx) => nyMap.set(q.quarter, nyShares[idx]));

      return prev.map((qp) => ({
        ...qp,
        fedPlannedOverride: fedMap.has(qp.quarter) ? fedMap.get(qp.quarter)! : qp.fedPlannedOverride,
        nyPlannedCombinedOverride: nyMap.has(qp.quarter)
          ? nyMap.get(qp.quarter)!
          : qp.nyPlannedCombinedOverride,
      }));
    });
  };

  const handleResetUnpaidToAuto = () => {
    onBatchUpdateQuarters((prev) =>
      prev.map((qp) => ({
        ...qp,
        fedPlannedOverride: qp.fedPaid ? qp.fedPlannedOverride : null,
        nyPlannedCombinedOverride: qp.nyPaid ? qp.nyPlannedCombinedOverride : null,
      }))
    );
  };

  const bucket1COtherNet = calc.otherOrdinaryTotal + calc.capitalGainLossOnReturn;
  const ssAndRmdTotal = calc.socialSecurityTaxableFed + calc.rmdGross;
  const showCreditsRow = calc.fedTotalCreditsApplied > 0 || calc.nyCreditsApplied > 0;
  const nyColLabel = plan.profile.nycResident ? 'NY State & City' : 'NY State';
  const bracketSummary =
    calc.fedHeadroomToNextBracket !== null && calc.fedNextBracketRate !== null
      ? `Currently in the ${formatPercent(calc.fedMarginalRate, 0)} bracket · Room before ${formatPercent(calc.fedNextBracketRate, 0)}: ${formatCurrency(calc.fedHeadroomToNextBracket)}`
      : `Currently in the top Federal bracket (${formatPercent(calc.fedMarginalRate, 0)})`;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">{plan.year} Tax Overview &amp; Quarterly Plan</h1>
          <p className="page-subtitle">
            Married Filing Jointly · Federal
            {plan.profile.nycResident ? ' + New York State + New York City' : ' + New York State'} ·{' '}
            {plan.options.advancedInvestmentMode
              ? 'Advanced investment rules'
              : 'Simple ordinary-income mode'}
          </p>
        </div>
        <div className="header-actions no-print">
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('ira')}>
            IRA Withdrawal Calculator
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('income')}>
            Edit Income &amp; Deductions
          </button>
        </div>
      </header>

      {plan.isSampleData && (
        <div className="banner banner-amber" role="status">
          <div className="banner-content">
            <Info size={18} aria-hidden="true" />
            <div>
              <strong>Sample {plan.year} Numbers Loaded:</strong> We pre-filled illustrative numbers.
              Replace them with your real figures on <strong>Income &amp; Deductions</strong>, or
              clear everything to start clean at $0.
            </div>
          </div>
          <div className="flex-row" style={{ flexWrap: 'nowrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onResetBlank}>
              Clear Sample Data (Start at $0)
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onDismissSampleBanner}>
              Dismiss note
            </button>
          </div>
        </div>
      )}

      {plan.rulesTemplateYear && plan.rulesTemplateYear !== plan.year && (
        <div className="banner banner-info" role="status">
          <div className="banner-content">
            <Info size={18} aria-hidden="true" />
            <div>
              <strong>Placeholder Tax Brackets:</strong> Using {plan.rulesTemplateYear} tax brackets
              as a placeholder until official {plan.year} rules are published. You can update them
              anytime in <strong>Setup &amp; Tax Rules</strong> or via an app update.
            </div>
          </div>
        </div>
      )}

      {/* Top 4 Headline KPI Cards */}
      <section className="kpi-grid" aria-label="Annual tax summary">
        <div className="kpi-card">
          <span className="kpi-label">Total Income (Fed AGI)</span>
          <span className="kpi-value">{formatCurrency(calc.federalAgi)}</span>
          <span className="kpi-note">
            NY AGI {formatCurrency(calc.nyAgi)}
            {calc.nyTotalSubtractions > 0
              ? ` (−${formatCurrency(calc.nyTotalSubtractions)} excl.)`
              : ''}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Total Projected Tax</span>
          <span className="kpi-value">{formatCurrency(calc.totalTaxAllJurisdictions)}</span>
          <span className="kpi-note">
            Fed {formatCurrency(calc.fedTotalTax)} · NYS {formatCurrency(calc.nysTax)}
            {plan.profile.nycResident ? ` · NYC ${formatCurrency(calc.nycTax)}` : ''}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Paid &amp; Withheld So Far</span>
          <span className="kpi-value forest">{formatCurrency(calc.totalPaidAndWithheld)}</span>
          <span className="kpi-note">
            Withheld {formatCurrency(calc.totalFedWithholding + calc.totalNyWithholding)} ·
            Quarterly {formatCurrency(calc.fedQuarterlyPaidTotal + calc.nyQuarterlyCombinedPaidTotal)}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Remaining Balance (100%)</span>
          <span className="kpi-value amber">{formatCurrency(calc.totalRemainingToPay)}</span>
          <span className="kpi-note">
            Fed {formatCurrency(calc.fedRemainingToPay)} · NY{' '}
            {formatCurrency(calc.nyCombinedRemainingToPay)}
          </span>
        </div>
      </section>

      {/* Section 1: Unified Income & Tax Summary */}
      <section className="card" aria-labelledby="income-tax-summary-heading">
        <div className="card-header">
          <div>
            <h2 id="income-tax-summary-heading" className="card-title">
              Income &amp; Tax Summary ({plan.year})
            </h2>
            <p className="card-desc">
              All income sources on the left flow directly into the Federal vs. New York tax
              calculation on the right.
            </p>
          </div>
          <div className="flex-row">
            <span className="badge badge-neutral">
              Combined Effective Rate: {formatPercent(calc.combinedEffectiveRate, 1)}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm no-print"
              onClick={() => onNavigate('income')}
            >
              Edit Income &amp; Deductions
            </button>
          </div>
        </div>

        <div className="summary-dual-grid">
          <div className="card-subtle">
            <h3 className="summary-subhead">Income Breakdown</h3>
            <div className="income-breakdown-list">
              <div className="income-breakdown-row">
                <span>Pensions (Bucket 1A)</span>
                <span className="tabular">{formatCurrency(calc.pensionGross)}</span>
              </div>
              <div className="income-breakdown-row">
                <span>Dividends, CDs &amp; Bank Interest (Bucket 1B)</span>
                <span className="tabular">{formatCurrency(calc.investmentTaxableFed)}</span>
              </div>
              <div className="income-breakdown-row">
                <div>
                  <span>Gains / Losses &amp; One-Off Items (Bucket 1C)</span>
                  {calc.capitalLossCarryforwardOut > 0 && (
                    <div className="field-hint">
                      Capped at −$3,000; {formatCurrency(calc.capitalLossCarryforwardOut)} carries
                      over to {plan.year + 1}.
                    </div>
                  )}
                </div>
                <span className="tabular">{formatCurrency(bucket1COtherNet)}</span>
              </div>
              {ssAndRmdTotal > 0 && (
                <div className="income-breakdown-row">
                  <span>Social Security (taxable) &amp; RMDs</span>
                  <span className="tabular">{formatCurrency(ssAndRmdTotal)}</span>
                </div>
              )}
              <div className="income-breakdown-row">
                <span>Elective IRA Withdrawals (Bucket 2)</span>
                <span className="tabular">{formatCurrency(calc.bucket2IraGross)}</span>
              </div>
              <div className="income-breakdown-row income-breakdown-total">
                <span>Total Income (Federal AGI)</span>
                <span className="tabular">{formatCurrency(calc.federalAgi)}</span>
              </div>
            </div>
          </div>

          <div className="card-subtle">
            <h3 className="summary-subhead">Federal vs. {nyColLabel} Tax</h3>
            <div className="table-wrap">
              <table className="data-table funnel-table">
                <thead>
                  <tr>
                    <th>Step</th>
                    <th className="num">Federal</th>
                    <th className="num">{nyColLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Adjusted Gross Income</td>
                    <td className="num">{formatCurrency(calc.federalAgi)}</td>
                    <td className="num">
                      {formatCurrency(calc.nyAgi)}
                      {calc.nyTotalSubtractions > 0 && (
                        <div className="cell-sub">
                          −{formatCurrency(calc.nyTotalSubtractions)} NY excl.
                        </div>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td>Deduction</td>
                    <td className="num">
                      −{formatCurrency(calc.fedDeductionUsed)}
                      <div className="cell-sub" style={{ textTransform: 'capitalize' }}>
                        {calc.deductionMethodUsed}
                      </div>
                    </td>
                    <td className="num">
                      −{formatCurrency(calc.nyDeductionUsed)}
                      <div className="cell-sub">Standard</div>
                    </td>
                  </tr>
                  <tr>
                    <td>Taxable Income</td>
                    <td className="num">{formatCurrency(calc.fedTaxableIncome)}</td>
                    <td className="num">{formatCurrency(calc.nyTaxableIncome)}</td>
                  </tr>
                  {showCreditsRow && (
                    <tr>
                      <td>Tax Credits</td>
                      <td className="num">−{formatCurrency(calc.fedTotalCreditsApplied)}</td>
                      <td className="num">−{formatCurrency(calc.nyCreditsApplied)}</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Projected Tax</td>
                    <td className="num">
                      {formatCurrency(calc.fedTotalTax)}
                      <div className="cell-sub">{formatPercent(calc.fedMarginalRate, 0)} top</div>
                    </td>
                    <td className="num">
                      {formatCurrency(calc.nyTotalTax)}
                      <div className="cell-sub">
                        NYS {formatCurrency(calc.nysTax)}
                        {plan.profile.nycResident ? ` + NYC ${formatCurrency(calc.nycTax)}` : ''}
                      </div>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

        {(calc.saltPhaseoutReduction > 0 || calc.nysRecaptureTax > 0) && (
          <div className="summary-callouts">
            {calc.saltPhaseoutReduction > 0 && (
              <div className="summary-callout-chip">
                <AlertTriangle size={14} aria-hidden="true" />
                <span>
                  SALT cap phased down by{' '}
                  <strong className="tabular">{formatCurrency(calc.saltPhaseoutReduction)}</strong>{' '}
                  to <strong className="tabular">{formatCurrency(calc.effectiveSaltCap)}</strong>{' '}
                  (MAGI over {formatCurrency(plan.rules.saltPhaseoutStart)}).
                </span>
              </div>
            )}
            {calc.nysRecaptureTax > 0 && (
              <div className="summary-callout-chip">
                <Info size={14} aria-hidden="true" />
                <span>
                  Includes <strong className="tabular">{formatCurrency(calc.nysRecaptureTax)}</strong>{' '}
                  NY Tax Benefit Recapture (Form IT-201).
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Unified Tax Payment Scorecard & Safe Harbor */}
      <section className="card" aria-labelledby="scorecard-heading">
        <div className="card-header">
          <div>
            <h2 id="scorecard-heading" className="card-title">
              Tax Payment Scorecard &amp; Penalty Protection ({plan.year})
            </h2>
            <p className="card-desc">
              Shows what is already covered by withholding and paid quarters — aiming to keep{' '}
              <strong>Unpaid % under 10%</strong> (90%+ paid).
            </p>
          </div>
          <span
            className={`badge ${
              calc.fedUnpaidPct <= 0.10001 && calc.nyUnpaidPct <= 0.10001
                ? 'badge-green'
                : 'badge-amber'
            }`}
          >
            {calc.fedUnpaidPct <= 0.10001 && calc.nyUnpaidPct <= 0.10001
              ? 'Both Under 10% Unpaid'
              : 'Above 10% Unpaid Target'}
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table scorecard-table">
            <thead>
              <tr>
                <th>Jurisdiction</th>
                <th className="num">Taxes Due</th>
                <th className="num">Pension W/H</th>
                <th className="num">IRA &amp; Other W/H</th>
                <th className="num">Quarterly Paid</th>
                <th className="num">Total Paid</th>
                <th className="num">Left (100%)</th>
                <th className="num">Left for 90%</th>
                <th className="num">Unpaid %</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Federal (IRS)</strong>
                </td>
                <td className="num">{formatCurrency(calc.fedTotalTax)}</td>
                <td className="num">{formatCurrency(calc.pensionFedWithholding)}</td>
                <td className="num">{formatCurrency(calc.nonPensionFedWithholding)}</td>
                <td className="num">{formatCurrency(calc.fedQuarterlyPaidTotal)}</td>
                <td className="num" style={{ fontWeight: 600 }}>
                  {formatCurrency(calc.fedTotalPaidAndWithheld)}
                </td>
                <td className="num">{formatCurrency(calc.fedRemainingToPay)}</td>
                <td className="num">{formatCurrency(calc.fedNeededFor90Pct)}</td>
                <td className="num">
                  <span
                    className={`badge ${calc.fedUnpaidPct <= 0.10001 ? 'badge-green' : 'badge-amber'}`}
                  >
                    {formatPercent(calc.fedUnpaidPct, 1)} unpaid
                  </span>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>{nyColLabel}</strong>
                </td>
                <td className="num">{formatCurrency(calc.nyTotalTax)}</td>
                <td className="num">{formatCurrency(calc.pensionNyWithholding)}</td>
                <td className="num">{formatCurrency(calc.nonPensionNyWithholding)}</td>
                <td className="num">{formatCurrency(calc.nyQuarterlyCombinedPaidTotal)}</td>
                <td className="num" style={{ fontWeight: 600 }}>
                  {formatCurrency(calc.nyTotalPaidAndWithheld)}
                </td>
                <td className="num">{formatCurrency(calc.nyCombinedRemainingToPay)}</td>
                <td className="num">{formatCurrency(calc.nyNeededFor90Pct)}</td>
                <td className="num">
                  <span
                    className={`badge ${calc.nyUnpaidPct <= 0.10001 ? 'badge-green' : 'badge-amber'}`}
                  >
                    {formatPercent(calc.nyUnpaidPct, 1)} unpaid
                  </span>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td>Total Combined</td>
                <td className="num">{formatCurrency(calc.totalTaxAllJurisdictions)}</td>
                <td className="num">
                  {formatCurrency(calc.pensionFedWithholding + calc.pensionNyWithholding)}
                </td>
                <td className="num">
                  {formatCurrency(calc.nonPensionFedWithholding + calc.nonPensionNyWithholding)}
                </td>
                <td className="num">
                  {formatCurrency(calc.fedQuarterlyPaidTotal + calc.nyQuarterlyCombinedPaidTotal)}
                </td>
                <td className="num">{formatCurrency(calc.totalPaidAndWithheld)}</td>
                <td className="num">{formatCurrency(calc.totalRemainingToPay)}</td>
                <td className="num">
                  {formatCurrency(calc.fedNeededFor90Pct + calc.nyNeededFor90Pct)}
                </td>
                <td className="num">{formatPercent(totalUnpaidPct, 1)} unpaid</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="safe-harbor-strip">
          <div className="safe-harbor-item">
            <div className="flex-between">
              <strong className="flex-row" style={{ gap: '0.4rem' }}>
                <ShieldCheck size={16} aria-hidden="true" />
                Federal Safe Harbor
              </strong>
              <span
                className={`badge ${calc.fedSafeHarbor.isProtected ? 'badge-green' : 'badge-amber'}`}
              >
                {calc.fedSafeHarbor.isProtected
                  ? 'Protected'
                  : `Need ${formatCurrency(calc.fedSafeHarbor.shortfallToSafeHarbor)}`}
              </span>
            </div>
            <div className="field-hint">
              Required <strong className="tabular">{formatCurrency(calc.fedSafeHarbor.requiredTarget)}</strong>{' '}
              (lesser of 90% current or {formatPercent(calc.fedSafeHarbor.priorYearThresholdPct, 0)}{' '}
              prior-year) · Counted{' '}
              <strong className="tabular">{formatCurrency(calc.fedSafeHarbor.totalProjectedPayments)}</strong>
            </div>
          </div>

          <div className="safe-harbor-item">
            <div className="flex-between">
              <strong className="flex-row" style={{ gap: '0.4rem' }}>
                <ShieldCheck size={16} aria-hidden="true" />
                NY State + City Safe Harbor
              </strong>
              <span
                className={`badge ${calc.nySafeHarbor.isProtected ? 'badge-green' : 'badge-amber'}`}
              >
                {calc.nySafeHarbor.isProtected
                  ? 'Protected'
                  : `Need ${formatCurrency(calc.nySafeHarbor.shortfallToSafeHarbor)}`}
              </span>
            </div>
            <div className="field-hint">
              Required <strong className="tabular">{formatCurrency(calc.nySafeHarbor.requiredTarget)}</strong>{' '}
              (lesser of 90% current or {formatPercent(calc.nySafeHarbor.priorYearThresholdPct, 0)}{' '}
              prior-year) · Counted{' '}
              <strong className="tabular">{formatCurrency(calc.nySafeHarbor.totalProjectedPayments)}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Flexible Quarterly Estimated Tax Schedule (Q1–Q4) */}
      <section className="card" aria-labelledby="quarterly-heading">
        <div className="card-header">
          <div>
            <h2 id="quarterly-heading" className="card-title">
              Quarterly Estimated Tax Schedule ({plan.year})
            </h2>
            <p className="card-desc">
              Type what you actually paid (and check <strong>Paid</strong>) OR type any uneven
              planned amount for future quarters. Any quarter left on <strong>Auto</strong>{' '}
              automatically adjusts to cover the remaining balance.
            </p>
          </div>
          <div className="flex-row no-print">
            {hasAnyUnpaid && calc.fedRemainingToPay + calc.nyCombinedRemainingToPay > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleSetOpenTo90Goal}
              >
                <Target size={15} aria-hidden="true" />
                Set Open to 90% Goal
              </button>
            )}
            {hasAnyCustomOverride && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleResetUnpaidToAuto}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reset Unpaid to Auto (100%)
              </button>
            )}
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table quarter-schedule-table">
            <thead>
              <tr>
                <th>Quarter</th>
                <th>Federal (IRS 1040-ES)</th>
                <th>{plan.profile.nycResident ? 'NY State + City (IT-2105)' : 'NY State (IT-2105)'}</th>
                <th className="no-print" style={{ textAlign: 'end' }}>
                  Details
                </th>
              </tr>
            </thead>
            <tbody>
              {calc.quarterlyPlan.map((qRec) => {
                const qp = plan.quarterlyPayments.find((x) => x.quarter === qRec.quarter)!;
                const isOpen = Boolean(expandedDetails[qRec.quarter]);
                const fedDisplayVal = qp.fedPaid
                  ? qp.fedActualAmount
                  : qp.fedPlannedOverride != null
                    ? qp.fedPlannedOverride
                    : qRec.fedRecommended;
                const nyDisplayVal = qp.nyPaid
                  ? qp.nyActualStateAmount + qp.nyActualCityAmount
                  : qp.nyPlannedCombinedOverride != null
                    ? qp.nyPlannedCombinedOverride
                    : qRec.nyCombinedRecommended;

                return (
                  <FragmentQuarterRows
                    key={qRec.quarter}
                    qp={qp}
                    qRec={qRec}
                    fedDisplayVal={fedDisplayVal}
                    nyDisplayVal={nyDisplayVal}
                    nycResident={plan.profile.nycResident}
                    nysShare={nySplitRatio}
                    isOpen={isOpen}
                    onToggleDetails={() => toggleDetails(qRec.quarter)}
                    onToggleFedPaid={(checked) => toggleFedPaid(qp, qRec.fedRecommended, checked)}
                    onToggleNyPaid={(checked) =>
                      toggleNyPaid(qp, qRec.nysRecommended, qRec.nycRecommended, checked)
                    }
                    onUpdateQuarter={onUpdateQuarter}
                  />
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td>Total Scheduled (Paid + Planned)</td>
                <td className="num">
                  <strong>{formatCurrency(calc.fedQuarterlyScheduledTotal)}</strong>
                  <div className="cell-sub">Paid: {formatCurrency(calc.fedQuarterlyPaidTotal)}</div>
                </td>
                <td className="num">
                  <strong>{formatCurrency(calc.nyQuarterlyScheduledTotal)}</strong>
                  <div className="cell-sub">
                    Paid: {formatCurrency(calc.nyQuarterlyCombinedPaidTotal)}
                  </div>
                </td>
                <td className="no-print" />
              </tr>
              <tr>
                <td>Projected Left at Filing (After Q1–Q4)</td>
                <td className="num">
                  <div className="q-foot-status">
                    <span>{formatCurrency(calc.fedProjectedUnpaidAfterSchedule)}</span>
                    <span
                      className={`badge ${
                        calc.fedProjectedUnpaidPctAfterSchedule <= 0.10001
                          ? 'badge-green'
                          : 'badge-amber'
                      }`}
                    >
                      {formatPercent(calc.fedProjectedUnpaidPctAfterSchedule, 1)} unpaid
                    </span>
                  </div>
                </td>
                <td className="num">
                  <div className="q-foot-status">
                    <span>{formatCurrency(calc.nyProjectedUnpaidAfterSchedule)}</span>
                    <span
                      className={`badge ${
                        calc.nyProjectedUnpaidPctAfterSchedule <= 0.10001
                          ? 'badge-green'
                          : 'badge-amber'
                      }`}
                    >
                      {formatPercent(calc.nyProjectedUnpaidPctAfterSchedule, 1)} unpaid
                    </span>
                  </div>
                </td>
                <td className="no-print" />
              </tr>
            </tfoot>
          </table>
        </div>

        {hasAnyUnpaid && (
          <div className="q-catchup-bar">
            {openAutoLabels.length > 0 ? (
              <span>
                <strong>Remaining for open Auto quarter(s) ({openAutoLabels.join(', ')}):</strong>{' '}
                To reach <strong>100% paid</strong>:{' '}
                <strong className="tabular">{formatCurrency(openFedAutoSum)}</strong> Fed ·{' '}
                <strong className="tabular">{formatCurrency(openNyAutoSum)}</strong> NY
                {' | '}
                To hit <strong>90% goal</strong> (&lt;10% unpaid):{' '}
                <strong className="tabular">{formatCurrency(calc.fedNeededFor90PctAfterCustom)}</strong>{' '}
                Fed ·{' '}
                <strong className="tabular">{formatCurrency(calc.nyNeededFor90PctAfterCustom)}</strong>{' '}
                NY.
              </span>
            ) : (
              <span>
                <strong>All open quarters ({openQuarterLabels.join(', ')}) use custom planned amounts.</strong>{' '}
                Still needed beyond paid quarters — <strong>100%</strong>:{' '}
                <strong className="tabular">{formatCurrency(calc.fedRemainingToPay)}</strong> Fed ·{' '}
                <strong className="tabular">{formatCurrency(calc.nyCombinedRemainingToPay)}</strong> NY
                {' | '}
                <strong>90% goal</strong>:{' '}
                <strong className="tabular">{formatCurrency(calc.fedNeededFor90Pct)}</strong> Fed ·{' '}
                <strong className="tabular">{formatCurrency(calc.nyNeededFor90Pct)}</strong> NY.
              </span>
            )}
          </div>
        )}
      </section>

      {/* Section 4: Compact Collapsible Federal Bracket & SALT Position */}
      <details className="clean-details">
        <summary>
          Federal Bracket Position ({plan.year}) —{' '}
          <span className="muted">{bracketSummary}</span>
        </summary>
        <div style={{ paddingTop: '0.75rem' }}>
          <p className="card-desc spacer-bottom">
            Ordinary taxable income is{' '}
            <strong className="tabular">{formatCurrency(calc.fedOrdinaryTaxableIncome)}</strong>{' '}
            (after <strong className="tabular">{formatCurrency(calc.fedDeductionUsed)}</strong>{' '}
            {calc.deductionMethodUsed} deduction). Current top marginal rate is{' '}
            <strong>{formatPercent(calc.fedMarginalRate, 0)}</strong>; combined effective rate is{' '}
            <strong>{formatPercent(calc.combinedEffectiveRate, 1)}</strong>.
          </p>

          <div
            className="meter-bar"
            role="img"
            aria-label={`Federal taxable income ${formatCurrency(calc.fedOrdinaryTaxableIncome)} in the ${formatPercent(calc.fedMarginalRate, 0)} bracket`}
          >
            {bracketSegments.map((seg) => {
              const widthPct = ((seg.to - seg.from) / maxMeter) * 100;
              return (
                <div
                  key={seg.rate}
                  className="meter-segment"
                  style={{ width: `${widthPct}%`, backgroundColor: seg.color }}
                  title={`${formatPercent(seg.rate, 0)}: ${formatCurrency(seg.from)} – ${formatCurrency(seg.to)}`}
                >
                  {widthPct >= 7 ? formatPercent(seg.rate, 0) : ''}
                </div>
              );
            })}
            <div className="meter-marker" style={{ left: `${markerPct}%` }} />
          </div>

          <div className="meter-stats">
            <span>
              {calc.fedHeadroomToNextBracket !== null && calc.fedNextBracketRate !== null ? (
                <>
                  Room left in {formatPercent(calc.fedMarginalRate, 0)} bracket before{' '}
                  {formatPercent(calc.fedNextBracketRate, 0)}:{' '}
                  <strong className="tabular">{formatCurrency(calc.fedHeadroomToNextBracket)}</strong>
                </>
              ) : (
                <>Currently in the top Federal bracket ({formatPercent(calc.fedMarginalRate, 0)}).</>
              )}
            </span>
            {plan.options.enableSaltPhaseout && calc.headroomToSaltPhaseout !== null && (
              <span>
                {calc.headroomToSaltPhaseout > 0 ? (
                  <>
                    AGI room before {formatCurrency(plan.rules.saltPhaseoutStart)} SALT phaseout:{' '}
                    <strong className="tabular">{formatCurrency(calc.headroomToSaltPhaseout)}</strong>
                  </>
                ) : (
                  <span className="badge badge-amber">
                    <AlertTriangle size={13} aria-hidden="true" />
                    Inside SALT phaseout (cap reduced by {formatCurrency(calc.saltPhaseoutReduction)})
                  </span>
                )}
              </span>
            )}
          </div>
        </div>
      </details>

      {/* Hidden note for screen-reader summary when all safe harbor targets met */}
      <span className="sr-only">
        {allSafeHarborProtected
          ? 'Both Federal and New York safe harbor targets are protected.'
          : 'Safe harbor payments are still needed.'}
      </span>
    </div>
  );
}

interface FragmentQuarterRowsProps {
  qp: QuarterlyPaymentRecord;
  qRec: TaxCalculationResult['quarterlyPlan'][number];
  fedDisplayVal: number;
  nyDisplayVal: number;
  nycResident: boolean;
  nysShare: number;
  isOpen: boolean;
  onToggleDetails: () => void;
  onToggleFedPaid: (checked: boolean) => void;
  onToggleNyPaid: (checked: boolean) => void;
  onUpdateQuarter: (quarter: QuarterNumber, patch: Partial<QuarterlyPaymentRecord>) => void;
}

function FragmentQuarterRows({
  qp,
  qRec,
  fedDisplayVal,
  nyDisplayVal,
  nycResident,
  nysShare,
  isOpen,
  onToggleDetails,
  onToggleFedPaid,
  onToggleNyPaid,
  onUpdateQuarter,
}: FragmentQuarterRowsProps) {
  return (
    <>
      <tr className={qp.fedPaid && qp.nyPaid ? 'q-row-paid' : ''}>
        <td className="q-label-cell">
          <div className="q-label-title">Q{qp.quarter}</div>
          <div className="q-label-due">{qRec.dueDateLabel}</div>
        </td>

        <td>
          <div className="q-cell-stack">
            <CurrencyInput
              id={`q${qp.quarter}-fed-input`}
              ariaLabel={`Quarter ${qp.quarter} Federal estimated payment`}
              value={fedDisplayVal}
              onChange={(v) => {
                if (qp.fedPaid) {
                  onUpdateQuarter(qp.quarter, { fedActualAmount: v });
                } else if (
                  qp.fedPlannedOverride != null ||
                  Math.round(v) !== Math.round(qRec.fedRecommended)
                ) {
                  onUpdateQuarter(qp.quarter, { fedPlannedOverride: Math.max(0, Math.round(v)) });
                }
              }}
            />
            <div className="q-cell-meta">
              <label className="checkbox-row q-paid-check">
                <input
                  type="checkbox"
                  checked={qp.fedPaid}
                  onChange={(e) => onToggleFedPaid(e.target.checked)}
                />
                <span>Paid</span>
              </label>
              {qp.fedPaid ? (
                <span className="badge badge-green q-tag">Paid</span>
              ) : qRec.fedIsCustomPlanned ? (
                <span className="flex-row" style={{ gap: '0.35rem' }}>
                  <span className="badge badge-neutral q-tag">Planned</span>
                  <button
                    type="button"
                    className="q-auto-reset no-print"
                    onClick={() => onUpdateQuarter(qp.quarter, { fedPlannedOverride: null })}
                  >
                    Auto
                  </button>
                </span>
              ) : (
                <span className="q-status-auto">Auto</span>
              )}
            </div>
          </div>
        </td>

        <td>
          <div className="q-cell-stack">
            <CurrencyInput
              id={`q${qp.quarter}-ny-input`}
              ariaLabel={`Quarter ${qp.quarter} NY combined estimated payment`}
              value={nyDisplayVal}
              onChange={(v) => {
                if (qp.nyPaid) {
                  const rounded = Math.max(0, Math.round(v));
                  const stateAmt = nycResident ? Math.round(rounded * nysShare) : rounded;
                  const cityAmt = Math.max(0, rounded - stateAmt);
                  onUpdateQuarter(qp.quarter, {
                    nyActualStateAmount: stateAmt,
                    nyActualCityAmount: cityAmt,
                  });
                } else if (
                  qp.nyPlannedCombinedOverride != null ||
                  Math.round(v) !== Math.round(qRec.nyCombinedRecommended)
                ) {
                  onUpdateQuarter(qp.quarter, {
                    nyPlannedCombinedOverride: Math.max(0, Math.round(v)),
                  });
                }
              }}
            />
            {nycResident && (
              <div className="q-ny-split">
                NYS {formatCurrency(qp.nyPaid ? qRec.nyActualState : qRec.nysRecommended)} · NYC{' '}
                {formatCurrency(qp.nyPaid ? qRec.nyActualCity : qRec.nycRecommended)}
              </div>
            )}
            <div className="q-cell-meta">
              <label className="checkbox-row q-paid-check">
                <input
                  type="checkbox"
                  checked={qp.nyPaid}
                  onChange={(e) => onToggleNyPaid(e.target.checked)}
                />
                <span>Paid</span>
              </label>
              {qp.nyPaid ? (
                <span className="badge badge-green q-tag">Paid</span>
              ) : qRec.nyIsCustomPlanned ? (
                <span className="flex-row" style={{ gap: '0.35rem' }}>
                  <span className="badge badge-neutral q-tag">Planned</span>
                  <button
                    type="button"
                    className="q-auto-reset no-print"
                    onClick={() => onUpdateQuarter(qp.quarter, { nyPlannedCombinedOverride: null })}
                  >
                    Auto
                  </button>
                </span>
              ) : (
                <span className="q-status-auto">Auto</span>
              )}
            </div>
          </div>
        </td>

        <td className="no-print" style={{ textAlign: 'end', verticalAlign: 'top' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-expanded={isOpen}
            onClick={onToggleDetails}
          >
            Details
            {isOpen ? (
              <ChevronUp size={15} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} aria-hidden="true" />
            )}
          </button>
        </td>
      </tr>

      {isOpen && (
        <tr className="q-details-row no-print">
          <td colSpan={4}>
            <div className="q-details-grid">
              <div className="field">
                <label htmlFor={`q${qp.quarter}-fed-date`}>Fed Date Paid</label>
                <input
                  id={`q${qp.quarter}-fed-date`}
                  type="date"
                  className="input"
                  value={qp.fedPaidDate}
                  onChange={(e) => onUpdateQuarter(qp.quarter, { fedPaidDate: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor={`q${qp.quarter}-fed-conf`}>Fed Confirmation #</label>
                <input
                  id={`q${qp.quarter}-fed-conf`}
                  type="text"
                  className="input"
                  placeholder="Optional"
                  value={qp.fedConfirmation}
                  onChange={(e) => onUpdateQuarter(qp.quarter, { fedConfirmation: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor={`q${qp.quarter}-ny-date`}>NY Date Paid</label>
                <input
                  id={`q${qp.quarter}-ny-date`}
                  type="date"
                  className="input"
                  value={qp.nyPaidDate}
                  onChange={(e) => onUpdateQuarter(qp.quarter, { nyPaidDate: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor={`q${qp.quarter}-ny-conf`}>NY Confirmation #</label>
                <input
                  id={`q${qp.quarter}-ny-conf`}
                  type="text"
                  className="input"
                  placeholder="Optional"
                  value={qp.nyConfirmation}
                  onChange={(e) => onUpdateQuarter(qp.quarter, { nyConfirmation: e.target.value })}
                />
              </div>
              {qp.nyPaid && nycResident && (
                <>
                  <CurrencyInput
                    id={`q${qp.quarter}-nys-amt`}
                    label="Manual NYS Paid"
                    value={qp.nyActualStateAmount}
                    onChange={(v) => onUpdateQuarter(qp.quarter, { nyActualStateAmount: v })}
                  />
                  <CurrencyInput
                    id={`q${qp.quarter}-nyc-amt`}
                    label="Manual NYC Paid"
                    value={qp.nyActualCityAmount}
                    onChange={(v) => onUpdateQuarter(qp.quarter, { nyActualCityAmount: v })}
                  />
                </>
              )}
            </div>
            <div className="field-hint spacer-top">Save PDF receipt in your tax folder.</div>
          </td>
        </tr>
      )}
    </>
  );
}
