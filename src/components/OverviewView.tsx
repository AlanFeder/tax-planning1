import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Info,
  ShieldCheck,
} from 'lucide-react';
import type {
  QuarterlyPaymentRecord,
  TaxCalculationResult,
  TaxYearPlan,
} from '../types/tax';
import { formatCurrency, formatPercent, todayIsoDate } from '../utils/format';
import { CurrencyInput } from './CurrencyInput';

interface OverviewViewProps {
  plan: TaxYearPlan;
  calc: TaxCalculationResult;
  onUpdateQuarter: (quarter: 1 | 2 | 3 | 4, patch: Partial<QuarterlyPaymentRecord>) => void;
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

export function OverviewView({
  plan,
  calc,
  onUpdateQuarter,
  onNavigate,
  onDismissSampleBanner,
  onResetBlank,
}: OverviewViewProps) {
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

  const toggleFedPaid = (
    qp: QuarterlyPaymentRecord,
    recommended: number,
    checked: boolean
  ) => {
    onUpdateQuarter(qp.quarter, {
      fedPaid: checked,
      fedActualAmount: checked && qp.fedActualAmount === 0 ? recommended : qp.fedActualAmount,
      fedPaidDate: checked && !qp.fedPaidDate ? todayIsoDate() : qp.fedPaidDate,
    });
  };

  const toggleNyPaid = (
    qp: QuarterlyPaymentRecord,
    nysRec: number,
    nycRec: number,
    checked: boolean
  ) => {
    onUpdateQuarter(qp.quarter, {
      nyPaid: checked,
      nyActualStateAmount:
        checked && qp.nyActualStateAmount === 0 ? nysRec : qp.nyActualStateAmount,
      nyActualCityAmount:
        checked && qp.nyActualCityAmount === 0 ? nycRec : qp.nyActualCityAmount,
      nyPaidDate: checked && !qp.nyPaidDate ? todayIsoDate() : qp.nyPaidDate,
    });
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">{plan.year} Tax Overview & Quarterly Plan</h1>
          <p className="page-subtitle">
            Married Filing Jointly · Federal{plan.profile.nycResident ? ' + New York State + New York City' : ' + New York State'} ·{' '}
            {plan.options.advancedInvestmentMode ? 'Advanced investment rules' : 'Simple ordinary-income mode'}
          </p>
        </div>
        <div className="header-actions no-print">
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('ira')}>
            IRA Withdrawal Calculator
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('income')}>
            Edit Income & Deductions
          </button>
        </div>
      </header>

      {plan.isSampleData && (
        <div className="banner banner-amber" role="status">
          <div className="banner-content">
            <Info size={18} aria-hidden="true" />
            <div>
              <strong>Sample 2027 Numbers Loaded:</strong> We pre-filled illustrative numbers. Replace them with your
              real figures on <strong>Income &amp; Deductions</strong>, or clear everything to start clean at $0.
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
              <strong>Placeholder Tax Brackets:</strong> Using {plan.rulesTemplateYear} tax brackets as a
              placeholder until official {plan.year} rules are published. You can update them anytime in{' '}
              <strong>Setup &amp; Tax Rules</strong> or via an app update.
            </div>
          </div>
        </div>
      )}

      {/* Top 4-metric Summary Strip */}
      <section className="kpi-grid" aria-label="Annual tax summary">
        <div className="kpi-card">
          <span className="kpi-label">Projected Total Tax</span>
          <span className="kpi-value">{formatCurrency(calc.totalTaxAllJurisdictions)}</span>
          <span className="kpi-note">
            Fed {formatCurrency(calc.fedTotalTax)} · NYS {formatCurrency(calc.nysTax)}
            {plan.profile.nycResident ? ` · NYC ${formatCurrency(calc.nycTax)}` : ''}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Already Paid & Withheld</span>
          <span className="kpi-value forest">{formatCurrency(calc.totalPaidAndWithheld)}</span>
          <span className="kpi-note">
            Withheld {formatCurrency(calc.totalFedWithholding + calc.totalNyWithholding)} · Paid{' '}
            {formatCurrency(calc.fedQuarterlyPaidTotal + calc.nyQuarterlyCombinedPaidTotal)}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Remaining Balance Needed</span>
          <span className="kpi-value amber">{formatCurrency(calc.totalRemainingToPay)}</span>
          <span className="kpi-note">
            Fed {formatCurrency(calc.fedRemainingToPay)} · NY {formatCurrency(calc.nyCombinedRemainingToPay)}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Safe Harbor Status</span>
          <span className={`kpi-value ${allSafeHarborProtected ? 'forest' : 'amber'}`}>
            {allSafeHarborProtected ? 'Protected' : 'Action Needed'}
          </span>
          <span className="kpi-note">
            {allSafeHarborProtected
              ? 'No underpayment penalty projected.'
              : `Short by ${formatCurrency(
                  calc.fedSafeHarbor.shortfallToSafeHarbor + calc.nySafeHarbor.shortfallToSafeHarbor
                )} toward safe harbor.`}
          </span>
        </div>
      </section>

      {/* At-a-Glance Tax Scorecard (matches classic spreadsheet rows + Unpaid % goal) */}
      <section className="card" aria-labelledby="scorecard-heading">
        <div className="card-header">
          <div>
            <h2 id="scorecard-heading" className="card-title">
              At-a-Glance Tax Scorecard ({plan.year})
            </h2>
            <p className="card-desc">
              Shows how much of your projected tax is already covered by withholding and quarterly payments — aiming to
              keep <strong>Unpaid % under 10%</strong> (90%+ paid).
            </p>
          </div>
          <span
            className={`badge ${
              calc.fedUnpaidPct <= 0.10001 && calc.nyUnpaidPct <= 0.10001 ? 'badge-green' : 'badge-amber'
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
                <th className="num">Remaining</th>
                <th className="num">Unpaid % (Goal &lt;10%)</th>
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
                <td className="num">
                  <span className={`badge ${calc.fedUnpaidPct <= 0.10001 ? 'badge-green' : 'badge-amber'}`}>
                    {formatPercent(calc.fedUnpaidPct, 1)} unpaid
                  </span>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>{plan.profile.nycResident ? 'NY State & City' : 'NY State'}</strong>
                </td>
                <td className="num">{formatCurrency(calc.nyTotalTax)}</td>
                <td className="num">{formatCurrency(calc.pensionNyWithholding)}</td>
                <td className="num">{formatCurrency(calc.nonPensionNyWithholding)}</td>
                <td className="num">{formatCurrency(calc.nyQuarterlyCombinedPaidTotal)}</td>
                <td className="num" style={{ fontWeight: 600 }}>
                  {formatCurrency(calc.nyTotalPaidAndWithheld)}
                </td>
                <td className="num">{formatCurrency(calc.nyCombinedRemainingToPay)}</td>
                <td className="num">
                  <span className={`badge ${calc.nyUnpaidPct <= 0.10001 ? 'badge-green' : 'badge-amber'}`}>
                    {formatPercent(calc.nyUnpaidPct, 1)} unpaid
                  </span>
                </td>
              </tr>
            </tbody>
            <tfoot>
              {(() => {
                const totalUnpaidPct =
                  calc.totalTaxAllJurisdictions > 0
                    ? Math.max(0, calc.totalRemainingToPay / calc.totalTaxAllJurisdictions)
                    : 0;
                return (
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
                    <td className="num">{formatPercent(totalUnpaidPct, 1)} unpaid</td>
                  </tr>
                );
              })()}
            </tfoot>
          </table>
        </div>
      </section>

      {/* Safe Harbor Detail Bar */}
      <section className="card" aria-labelledby="safe-harbor-heading">
        <div className="card-header">
          <div>
            <h2 id="safe-harbor-heading" className="card-title flex-row">
              <ShieldCheck size={20} aria-hidden="true" />
              Underpayment Penalty Protection (Safe Harbor)
            </h2>
            <p className="card-desc">
              Paying either <strong>90%</strong> of {plan.year} tax OR <strong>100% / 110%</strong> of last year&apos;s
              tax (110% when prior-year AGI exceeds $150,000) protects you from IRS and NY underpayment penalties.
            </p>
          </div>
          <span className={`badge ${allSafeHarborProtected ? 'badge-green' : 'badge-amber'}`}>
            {allSafeHarborProtected ? 'On Track' : 'Payments Still Needed'}
          </span>
        </div>

        <div className="split-2">
          <div className="card-subtle">
            <div className="flex-between spacer-bottom">
              <strong>Federal (IRS) Safe Harbor</strong>
              <span className={`badge ${calc.fedSafeHarbor.isProtected ? 'badge-green' : 'badge-amber'}`}>
                {calc.fedSafeHarbor.isProtected ? 'Protected' : `Need ${formatCurrency(calc.fedSafeHarbor.shortfallToSafeHarbor)}`}
              </span>
            </div>
            <div className="field-hint">
              Prior-year ({formatPercent(calc.fedSafeHarbor.priorYearThresholdPct, 0)}) target:{' '}
              <strong className="tabular">{calc.fedSafeHarbor.priorYearTarget > 0 ? formatCurrency(calc.fedSafeHarbor.priorYearTarget) : 'Not entered'}</strong>
              {' · '}90% of {plan.year}: <strong className="tabular">{formatCurrency(calc.fedSafeHarbor.currentYearTarget)}</strong>
            </div>
            <div className="field-hint spacer-top">
              Counted so far (withholding + paid quarters):{' '}
              <strong className="tabular">{formatCurrency(calc.fedSafeHarbor.totalProjectedPayments)}</strong> of{' '}
              <strong className="tabular">{formatCurrency(calc.fedSafeHarbor.requiredTarget)}</strong> required.
            </div>
          </div>

          <div className="card-subtle">
            <div className="flex-between spacer-bottom">
              <strong>New York State + City Safe Harbor</strong>
              <span className={`badge ${calc.nySafeHarbor.isProtected ? 'badge-green' : 'badge-amber'}`}>
                {calc.nySafeHarbor.isProtected ? 'Protected' : `Need ${formatCurrency(calc.nySafeHarbor.shortfallToSafeHarbor)}`}
              </span>
            </div>
            <div className="field-hint">
              Prior-year ({formatPercent(calc.nySafeHarbor.priorYearThresholdPct, 0)}) target:{' '}
              <strong className="tabular">{calc.nySafeHarbor.priorYearTarget > 0 ? formatCurrency(calc.nySafeHarbor.priorYearTarget) : 'Not entered'}</strong>
              {' · '}90% of {plan.year}: <strong className="tabular">{formatCurrency(calc.nySafeHarbor.currentYearTarget)}</strong>
            </div>
            <div className="field-hint spacer-top">
              Counted so far (withholding + paid quarters):{' '}
              <strong className="tabular">{formatCurrency(calc.nySafeHarbor.totalProjectedPayments)}</strong> of{' '}
              <strong className="tabular">{formatCurrency(calc.nySafeHarbor.requiredTarget)}</strong> required.
            </div>
          </div>
        </div>
      </section>

      {/* Quarterly Estimated Tax Plan */}
      <section className="card" aria-labelledby="quarterly-heading">
        <div className="card-header">
          <div>
            <h2 id="quarterly-heading" className="card-title">
              Quarterly Estimated Tax Payments ({plan.year})
            </h2>
            <p className="card-desc">
              Steady Bucket 1 baseline (before elective IRA withdrawals):{' '}
              <strong className="tabular">{formatCurrency(calc.fedBaselineQuarterly)}/qtr Federal</strong> and{' '}
              <strong className="tabular">
                {formatCurrency(calc.nysBaselineQuarterly + calc.nycBaselineQuarterly)}/qtr NY
              </strong>{' '}
              ({formatCurrency(calc.nysBaselineQuarterly)} State
              {plan.profile.nycResident ? ` + ${formatCurrency(calc.nycBaselineQuarterly)} City` : ''}).
              Check off payments once submitted to recalculate remaining quarters automatically.
            </p>
          </div>
        </div>

        <div className="quarter-grid">
          {calc.quarterlyPlan.map((qRec) => {
            const qp = plan.quarterlyPayments.find((x) => x.quarter === qRec.quarter)!;
            const bothPaid = qRec.fedPaid && qRec.nyPaid;
            const nysRatio = calc.nyTotalTax > 0 ? calc.nysTax / calc.nyTotalTax : 0.65;
            return (
              <article key={qRec.quarter} className="quarter-card" aria-label={`Quarter ${qRec.quarter}`}>
                <div className="quarter-head">
                  <div>
                    <div className="quarter-title">Quarter {qRec.quarter}</div>
                    <div className="quarter-due">Due {qRec.dueDateLabel}</div>
                  </div>
                  <span className={`badge ${bothPaid ? 'badge-green' : 'badge-neutral'}`}>
                    {bothPaid ? (
                      <>
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Both Paid
                      </>
                    ) : (
                      <>
                        <Circle size={12} aria-hidden="true" />
                        Open
                      </>
                    )}
                  </span>
                </div>

                {/* Federal Box */}
                <div className={`jurisdiction-box ${qRec.fedPaid ? 'paid' : ''}`}>
                  <div className="jurisdiction-top">
                    <span className="jurisdiction-name">IRS Direct Pay · Form 1040-ES</span>
                    <span className="jurisdiction-amount">
                      {qRec.fedPaid
                        ? formatCurrency(qRec.fedActual)
                        : formatCurrency(qRec.fedRecommended)}
                    </span>
                  </div>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={qp.fedPaid}
                      onChange={(e) => toggleFedPaid(qp, qRec.fedRecommended, e.target.checked)}
                    />
                    <span>{qp.fedPaid ? 'Marked as paid' : 'Mark Federal payment as paid'}</span>
                  </label>
                  {qp.fedPaid && (
                    <div className="paid-details-grid">
                      <CurrencyInput
                        id={`q${qp.quarter}-fed-amt`}
                        label="Actual Paid"
                        value={qp.fedActualAmount}
                        onChange={(v) => onUpdateQuarter(qp.quarter, { fedActualAmount: v })}
                      />
                      <div className="field">
                        <label htmlFor={`q${qp.quarter}-fed-date`}>Date Paid</label>
                        <input
                          id={`q${qp.quarter}-fed-date`}
                          type="date"
                          className="input"
                          value={qp.fedPaidDate}
                          onChange={(e) =>
                            onUpdateQuarter(qp.quarter, { fedPaidDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`q${qp.quarter}-fed-conf`}>Confirmation #</label>
                        <input
                          id={`q${qp.quarter}-fed-conf`}
                          type="text"
                          className="input"
                          placeholder="Optional"
                          value={qp.fedConfirmation}
                          onChange={(e) =>
                            onUpdateQuarter(qp.quarter, { fedConfirmation: e.target.value })
                          }
                        />
                        <span className="field-hint">Save PDF receipt in your tax folder.</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* NY State + City Combined Box */}
                <div className={`jurisdiction-box ${qRec.nyPaid ? 'paid' : ''}`}>
                  <div className="jurisdiction-top">
                    <span className="jurisdiction-name">NY Online Services · Form IT-2105</span>
                    <span className="jurisdiction-amount">
                      {qRec.nyPaid
                        ? formatCurrency(qRec.nyActualCombined)
                        : formatCurrency(qRec.nyCombinedRecommended)}
                    </span>
                  </div>
                  <div className="ny-split-row">
                    <span>
                      NYS Box:{' '}
                      <strong className="tabular">
                        {formatCurrency(qRec.nyPaid ? qRec.nyActualState : qRec.nysRecommended)}
                      </strong>
                    </span>
                    {plan.profile.nycResident && (
                      <span>
                        NYC Box:{' '}
                        <strong className="tabular">
                          {formatCurrency(qRec.nyPaid ? qRec.nyActualCity : qRec.nycRecommended)}
                        </strong>
                      </span>
                    )}
                  </div>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={qp.nyPaid}
                      onChange={(e) =>
                        toggleNyPaid(qp, qRec.nysRecommended, qRec.nycRecommended, e.target.checked)
                      }
                    />
                    <span>{qp.nyPaid ? 'Marked as paid' : 'Mark NY combined payment as paid'}</span>
                  </label>
                  {qp.nyPaid && (
                    <div className="paid-details-grid">
                      {plan.profile.nycResident && (
                        <div style={{ gridColumn: '1 / -1' }}>
                          <CurrencyInput
                            id={`q${qp.quarter}-ny-combined`}
                            label="Combined NY Paid (Auto-Splits)"
                            hint="Enter one combined NY total to split automatically, or adjust State/City below."
                            value={qp.nyActualStateAmount + qp.nyActualCityAmount}
                            onChange={(v) => {
                              const rounded = Math.max(0, Math.round(v));
                              const stateAmt = Math.round(rounded * nysRatio);
                              const cityAmt = Math.max(0, rounded - stateAmt);
                              onUpdateQuarter(qp.quarter, {
                                nyActualStateAmount: stateAmt,
                                nyActualCityAmount: cityAmt,
                              });
                            }}
                          />
                        </div>
                      )}
                      <CurrencyInput
                        id={`q${qp.quarter}-nys-amt`}
                        label="NYS Paid"
                        value={qp.nyActualStateAmount}
                        onChange={(v) => onUpdateQuarter(qp.quarter, { nyActualStateAmount: v })}
                      />
                      {plan.profile.nycResident && (
                        <CurrencyInput
                          id={`q${qp.quarter}-nyc-amt`}
                          label="NYC Paid"
                          value={qp.nyActualCityAmount}
                          onChange={(v) => onUpdateQuarter(qp.quarter, { nyActualCityAmount: v })}
                        />
                      )}
                      <div className="field">
                        <label htmlFor={`q${qp.quarter}-ny-date`}>Date Paid</label>
                        <input
                          id={`q${qp.quarter}-ny-date`}
                          type="date"
                          className="input"
                          value={qp.nyPaidDate}
                          onChange={(e) =>
                            onUpdateQuarter(qp.quarter, { nyPaidDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`q${qp.quarter}-ny-conf`}>Confirmation #</label>
                        <input
                          id={`q${qp.quarter}-ny-conf`}
                          type="text"
                          className="input"
                          placeholder="Optional"
                          value={qp.nyConfirmation}
                          onChange={(e) =>
                            onUpdateQuarter(qp.quarter, { nyConfirmation: e.target.value })
                          }
                        />
                        <span className="field-hint">Save PDF receipt in your tax folder.</span>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Federal Bracket & SALT Phaseout Meter */}
      <section className="card" aria-labelledby="bracket-heading">
        <div className="card-header">
          <div>
            <h2 id="bracket-heading" className="card-title">
              Where You Sit in the {plan.year} Federal Brackets
            </h2>
            <p className="card-desc">
              Ordinary taxable income is{' '}
              <strong className="tabular">{formatCurrency(calc.fedOrdinaryTaxableIncome)}</strong> (after{' '}
              <strong className="tabular">{formatCurrency(calc.fedDeductionUsed)}</strong>{' '}
              {calc.deductionMethodUsed} deduction). Current top marginal rate is{' '}
              <strong>{formatPercent(calc.fedMarginalRate, 0)}</strong>; combined effective rate is{' '}
              <strong>{formatPercent(calc.combinedEffectiveRate, 1)}</strong>.
            </p>
          </div>
          <span className="badge badge-neutral">
            Marginal Fed: {formatPercent(calc.fedMarginalRate, 0)}
          </span>
        </div>

        <div className="meter-bar" role="img" aria-label={`Federal taxable income ${formatCurrency(calc.fedOrdinaryTaxableIncome)} in the ${formatPercent(calc.fedMarginalRate, 0)} bracket`}>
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
      </section>
    </div>
  );
}
