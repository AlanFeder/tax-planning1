import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Info, Plus } from 'lucide-react';
import type {
  Bucket2Withdrawal,
  QuarterNumber,
  SpouseKey,
  TaxCalculationResult,
  TaxYearPlan,
} from '../types/tax';
import {
  evaluateIraWithdrawalFromGross,
  solveIraWithdrawalFromNetCash,
} from '../engine/withdrawalSolver';
import { formatCurrency, formatPercent, generateId, todayIsoDate } from '../utils/format';
import { CurrencyInput } from './CurrencyInput';

interface IraPlannerViewProps {
  plan: TaxYearPlan;
  calc: TaxCalculationResult;
  onAddWithdrawal: (entry: Bucket2Withdrawal) => void;
  onNavigate: (view: 'income') => void;
  onNotify: (msg: string) => void;
}

export function IraPlannerView({
  plan,
  calc,
  onAddWithdrawal,
  onNavigate,
  onNotify,
}: IraPlannerViewProps) {
  const [mode, setMode] = useState<'from_net' | 'from_gross'>('from_net');
  const [targetAmount, setTargetAmount] = useState<number>(0);

  // Optional convenience modal for copying a sized withdrawal into Income & Deductions
  const recordDialogRef = useRef<HTMLDialogElement>(null);
  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [useWholePctInModal, setUseWholePctInModal] = useState(true);

  const [recDate, setRecDate] = useState(todayIsoDate());
  const [recQuarter, setRecQuarter] = useState<QuarterNumber>(1);
  const [recOwner, setRecOwner] = useState<SpouseKey>('spouse1');
  const [recAccount, setRecAccount] = useState('');
  const [recGrossAmount, setRecGrossAmount] = useState(0);
  const [recFedWithheld, setRecFedWithheld] = useState(0);
  const [recNyWithheld, setRecNyWithheld] = useState(0);
  const [recNotes, setRecNotes] = useState('');

  const recommendation = useMemo(() => {
    if (mode === 'from_net') {
      return solveIraWithdrawalFromNetCash(plan, targetAmount);
    }
    return evaluateIraWithdrawalFromGross(plan, targetAmount);
  }, [plan, mode, targetAmount]);

  useEffect(() => {
    const dialog = recordDialogRef.current;
    if (!dialog) return;
    if (isRecordOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isRecordOpen && dialog.open) {
      dialog.close();
    }
  }, [isRecordOpen]);

  const openCopyModal = (preferWhole: boolean) => {
    setUseWholePctInModal(preferWhole);
    setRecDate(todayIsoDate());
    setRecQuarter(1);
    setRecOwner('spouse1');
    setRecAccount('');
    setRecGrossAmount(Math.round(recommendation.grossWithdrawal));
    setRecFedWithheld(
      preferWhole
        ? Math.round(recommendation.fedWithholdingWhole)
        : Math.round(recommendation.fedWithholdingExact)
    );
    setRecNyWithheld(
      preferWhole
        ? Math.round(recommendation.nyWithholdingWhole)
        : Math.round(recommendation.nyWithholdingExact)
    );
    setRecNotes(
      preferWhole
        ? `Target net ${formatCurrency(recommendation.targetNetCash)} using ${recommendation.fedPctWhole}% Fed / ${recommendation.nyPctWhole}% NY withholding.`
        : `Target net ${formatCurrency(recommendation.targetNetCash)} using exact dollar withholding.`
    );
    setIsRecordOpen(true);
  };

  const handleConfirmCopy = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      id: generateId('ira'),
      date: recDate || todayIsoDate(),
      quarter: recQuarter,
      owner: recOwner,
      accountLabel: recAccount.trim() || 'Traditional IRA',
      grossAmount: Math.round(Math.max(0, recGrossAmount)),
      fedWithholding: Math.round(Math.max(0, recFedWithheld)),
      nyWithholding: Math.round(Math.max(0, recNyWithheld)),
      notes: recNotes.trim(),
    };
    onAddWithdrawal(payload);
    setIsRecordOpen(false);
    onNotify(
      `Added ${formatCurrency(payload.grossAmount)} IRA withdrawal to Income & Deductions.`
    );
  };

  const s1 = plan.profile.spouse1Name.trim() || 'Spouse 1';
  const s2 = plan.profile.spouse2Name.trim() || 'Spouse 2';
  const nysRecaptureDelta = Math.max(
    0,
    recommendation.afterNysRecapture - recommendation.beforeNysRecapture
  );
  const fedTaxableAdded = Math.max(
    0,
    recommendation.afterFedTaxable - recommendation.beforeFedTaxable
  );

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">IRA Withdrawal &amp; Withholding Calculator</h1>
          <p className="page-subtitle">
            A <strong>what-if sizing calculator only</strong> — typing numbers here never changes your saved tax plan.
            See how much to withdraw and what withholding covers its taxes (including bracket jumps
            {plan.options.enableSaltPhaseout ? ', SALT cap rules,' : ''} and New York recapture), then record whatever
            actual amount you take on <strong>Income &amp; Deductions</strong>.
          </p>
        </div>
        <div className="badge badge-neutral">
          Current Baseline AGI: {formatCurrency(calc.federalAgi)}
        </div>
      </header>

      <div className="split-2">
        {/* Left: Inputs & Plain-English Breakdown */}
        <div>
          <section className="card" aria-labelledby="ira-inputs-heading">
            <h2 id="ira-inputs-heading" className="card-title spacer-bottom">
              1. Describe the Withdrawal You Need
            </h2>

            <fieldset className="fieldset-clean spacer-bottom">
              <legend>Calculation Mode</legend>
              <div className="radio-pills">
                <div className="radio-pill">
                  <input
                    id="mode-net"
                    type="radio"
                    name="ira-mode"
                    checked={mode === 'from_net'}
                    onChange={() => setMode('from_net')}
                  />
                  <label htmlFor="mode-net">I want a Net Cash amount in my bank</label>
                </div>
                <div className="radio-pill">
                  <input
                    id="mode-gross"
                    type="radio"
                    name="ira-mode"
                    checked={mode === 'from_gross'}
                    onChange={() => setMode('from_gross')}
                  />
                  <label htmlFor="mode-gross">I know my Gross Withdrawal amount</label>
                </div>
              </div>
            </fieldset>

            <div style={{ maxWidth: '24rem' }}>
              <CurrencyInput
                id="ira-target-amount"
                label={
                  mode === 'from_net'
                    ? 'Net Cash Wanted After Taxes'
                    : 'Gross IRA Withdrawal Amount'
                }
                hint={
                  mode === 'from_net'
                    ? 'Enter the dollar amount you want deposited in your bank.'
                    : 'Enter the gross withdrawal amount to see estimated taxes and net cash.'
                }
                placeholder="Sample: $120,000"
                value={targetAmount}
                onChange={setTargetAmount}
              />
            </div>
            <p className="field-hint spacer-top">
              New York&apos;s $20,000/spouse pension exclusion is already applied to your pensions, so this
              calculation works the same for either spouse&apos;s IRA. Actual withdrawals you take — even if a
              different amount or withholding — are entered under <strong>Bucket 2 on Income &amp; Deductions</strong>.
            </p>
          </section>

          {/* Plain-English Impact & Warnings */}
          {recommendation.grossWithdrawal <= 0 ? (
            <section className="card" aria-labelledby="ira-impact-heading">
              <h2 id="ira-impact-heading" className="card-title spacer-bottom">
                2. Tax Impact Breakdown
              </h2>
              <p className="muted">
                Enter a withdrawal amount above to see the bracket-by-bracket Federal &amp; NY tax impact.
              </p>
            </section>
          ) : (
            <section className="card" aria-labelledby="ira-impact-heading">
              <h2 id="ira-impact-heading" className="card-title spacer-bottom">
                2. Tax Impact Breakdown
              </h2>

              {recommendation.warnings.length > 0 && (
                <div className="spacer-bottom" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {recommendation.warnings.map((w, idx) => {
                    const isInfo = w.startsWith('Extra Federal SALT Deduction:');
                    return (
                      <div
                        key={idx}
                        className={`banner ${isInfo ? 'banner-info' : 'banner-amber'}`}
                        style={{ marginBottom: 0 }}
                      >
                        <div className="banner-content">
                          {isInfo ? (
                            <Info size={18} aria-hidden="true" />
                          ) : (
                            <AlertTriangle size={18} aria-hidden="true" />
                          )}
                          <span>{w}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Federal Deduction / SALT Transparency Bridge */}
              <div className="deduction-bridge" aria-label="Federal taxable income bridge">
                <div className="flex-between">
                  <span className="field-hint">Gross IRA Withdrawal</span>
                  <strong className="tabular">{formatCurrency(recommendation.grossWithdrawal)}</strong>
                </div>
                {Math.abs(recommendation.fedDeductionDelta) >= 1 && (
                  <div className="flex-between">
                    <span className="field-hint">
                      Change in Federal Deduction{' '}
                      <span className="muted">
                        ({recommendation.fedDeductionDelta > 0
                          ? 'extra NY withholding under SALT cap'
                          : 'SALT cap phaseout'})
                      </span>
                    </span>
                    <strong className="tabular">
                      {recommendation.fedDeductionDelta > 0 ? '−' : '+'}
                      {formatCurrency(Math.abs(recommendation.fedDeductionDelta))}
                    </strong>
                  </div>
                )}
                <div className="flex-between deduction-bridge-total">
                  <span>Federal Taxable Income Added</span>
                  <span className="tabular">{formatCurrency(fedTaxableAdded)}</span>
                </div>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ whiteSpace: 'normal' }}>Bracket</th>
                      <th className="num" style={{ whiteSpace: 'normal' }}>Amount Added</th>
                      <th className="num" style={{ whiteSpace: 'normal' }}>Fed Tax</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recommendation.fedBracketSlices.map((slice) => (
                      <tr key={slice.rate}>
                        <td>{formatPercent(slice.rate, 0)} Bracket</td>
                        <td className="num">{formatCurrency(slice.amount)}</td>
                        <td className="num">{formatCurrency(slice.tax)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={2}>
                        Total Federal Tax Added
                        <div className="field-hint" style={{ fontWeight: 400 }}>
                          Includes any SALT cap / phaseout or NIIT effects
                        </div>
                      </td>
                      <td className="num">{formatCurrency(recommendation.incrementalFedTax)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="card-subtle spacer-top">
                <div className="flex-between">
                  <span className="field-hint">Additional NY State Tax:</span>
                  <strong className="tabular">{formatCurrency(recommendation.incrementalNysTax)}</strong>
                </div>
                {nysRecaptureDelta > 1 && (
                  <div className="flex-between spacer-top">
                    <span className="field-hint muted" style={{ paddingInlineStart: '0.75rem' }}>
                      Includes NY Tax Benefit Recapture:
                    </span>
                    <span className="tabular field-hint">+{formatCurrency(nysRecaptureDelta)}</span>
                  </div>
                )}
                {plan.profile.nycResident && (
                  <div className="flex-between spacer-top">
                    <span className="field-hint">Additional NYC Tax:</span>
                    <strong className="tabular">{formatCurrency(recommendation.incrementalNycTax)}</strong>
                  </div>
                )}
                <div className="flex-between spacer-top">
                  <span className="field-hint">Effective combined tax rate on this withdrawal:</span>
                  <strong className="tabular">
                    {formatPercent(recommendation.effectiveTaxRateOnWithdrawal, 1)}
                  </strong>
                </div>
                <div className="flex-between spacer-top">
                  <span className="field-hint">Projected Federal AGI change:</span>
                  <strong className="tabular">
                    {formatCurrency(recommendation.beforeFedAgi)} → {formatCurrency(recommendation.afterFedAgi)}
                  </strong>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Right: Clear Brokerage Order Ticket */}
        <div>
          <section className="order-ticket" aria-labelledby="ticket-heading">
            <div className="flex-between spacer-bottom">
              <div>
                <h2 id="ticket-heading" className="serif-heading" style={{ fontSize: '1.45rem' }}>
                  Brokerage Withdrawal Order Ticket
                </h2>
                <p className="field-hint">
                  Recommended numbers to keep this withdrawal tax-neutral for {plan.year} (override freely at your
                  brokerage).
                </p>
              </div>
              <span className="badge badge-green">Live Exact Math</span>
            </div>

            <div className="ticket-row total">
              <span className="ticket-label">Gross Amount to Withdraw from IRA</span>
              <span className="ticket-value">{formatCurrency(recommendation.grossWithdrawal)}</span>
            </div>

            <div className="ticket-row">
              <span className="ticket-label">
                Federal Withholding ({formatPercent(recommendation.fedPctExact, 1)})
              </span>
              <span className="ticket-value">−{formatCurrency(recommendation.fedWithholdingExact)}</span>
            </div>

            <div className="ticket-row">
              <span className="ticket-label">
                NY State + City Withholding ({formatPercent(recommendation.nyPctExact, 1)})
              </span>
              <span className="ticket-value">−{formatCurrency(recommendation.nyWithholdingExact)}</span>
            </div>

            <div className="ticket-row">
              <span className="ticket-label">
                <strong>Net Cash Deposited to Your Bank</strong>
              </span>
              <span className="ticket-value" style={{ color: 'var(--accent-forest)' }}>
                {formatCurrency(recommendation.netCashAfterTax)}
              </span>
            </div>

            {/* Practical Whole-Percent Shortcut for Brokerage Screen */}
            <div className="card spacer-top" style={{ marginBottom: '0.85rem', padding: '1rem' }}>
              <div className="flex-between spacer-bottom">
                <strong style={{ fontSize: '0.9rem' }}>If your brokerage requires whole % numbers:</strong>
                <span className="badge badge-neutral">Easy Screen Entry</span>
              </div>
              <div className="form-grid" style={{ gap: '0.75rem' }}>
                <div className="card-subtle">
                  <div className="field-hint">Type Federal Withholding:</div>
                  <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    {recommendation.fedPctWhole}%
                  </div>
                  <div className="field-hint tabular">
                    = {formatCurrency(recommendation.fedWithholdingWhole)}
                  </div>
                </div>
                <div className="card-subtle">
                  <div className="field-hint">Type NY State + City Withholding:</div>
                  <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    {recommendation.nyPctWhole}%
                  </div>
                  <div className="field-hint tabular">
                    = {formatCurrency(recommendation.nyWithholdingWhole)}
                  </div>
                </div>
              </div>
              <p className="field-hint spacer-top">
                Your brokerage&apos;s NY withholding box covers both State &amp; City. Net cash deposited with whole percents:{' '}
                <strong className="tabular">{formatCurrency(recommendation.netCashWithWholePct)}</strong>{' '}
                (within {formatCurrency(Math.abs(recommendation.wholePctVarianceFromExact))}{' '}
                {recommendation.wholePctVarianceFromExact >= 0 ? 'above' : 'below'} exact target).
              </p>
            </div>

            <div className="flex-row">
              <button
                type="button"
                className="btn btn-primary"
                disabled={recommendation.grossWithdrawal <= 0}
                onClick={() => openCopyModal(true)}
              >
                <Plus size={16} aria-hidden="true" />
                Copy to Income &amp; Deductions (Editable)
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={recommendation.grossWithdrawal <= 0}
                onClick={() => openCopyModal(false)}
              >
                Copy Exact $ (Editable)
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Read-Only Link Card to Actual Withdrawals on Income & Deductions */}
      <section className="card spacer-top" aria-labelledby="baseline-ira-heading">
        <div className="flex-between">
          <div>
            <h2 id="baseline-ira-heading" className="card-title">
              IRA Withdrawals Already in Your Baseline ({plan.year})
            </h2>
            <p className="card-desc">
              {plan.bucket2Withdrawals.length === 0
                ? `No actual IRA withdrawals are currently entered on Income & Deductions for ${plan.year}.`
                : `${plan.bucket2Withdrawals.length} withdrawal${plan.bucket2Withdrawals.length === 1 ? '' : 's'} totaling ${formatCurrency(calc.bucket2IraGross)} gross (${formatCurrency(calc.bucket2FedWithholding)} Fed / ${formatCurrency(calc.bucket2NyWithholding)} NY withheld) are already included in the baseline above.`}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('income')}
          >
            View / Edit Actual Withdrawals on Income &amp; Deductions
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Native <dialog> for Optional Editable Copy to Income & Deductions */}
      <dialog
        ref={recordDialogRef}
        aria-labelledby="record-ira-title"
        onClose={() => setIsRecordOpen(false)}
      >
        <h1 id="record-ira-title" className="dialog-title">
          Copy Withdrawal to Income &amp; Deductions
        </h1>
        <p className="dialog-body">
          Pre-filled with {useWholePctInModal ? 'whole-percent' : 'exact dollar'} numbers from the Order Ticket.
          Adjust any amount to match what you actually took out before adding it to Bucket 2.
        </p>

        <form onSubmit={handleConfirmCopy} className="form-grid">
          <div className="field">
            <label htmlFor="rec-date">Withdrawal Date</label>
            <input
              id="rec-date"
              type="date"
              className="input"
              required
              autoFocus
              value={recDate}
              onChange={(e) => setRecDate(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rec-quarter">Quarter</label>
            <select
              id="rec-quarter"
              className="select"
              value={recQuarter}
              onChange={(e) => setRecQuarter(Number(e.target.value) as QuarterNumber)}
            >
              <option value={1}>Quarter 1</option>
              <option value={2}>Quarter 2</option>
              <option value={3}>Quarter 3</option>
              <option value={4}>Quarter 4</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="rec-owner">Spouse (for your records)</label>
            <select
              id="rec-owner"
              className="select"
              value={recOwner}
              onChange={(e) => setRecOwner(e.target.value as SpouseKey)}
            >
              <option value="spouse1">{s1}</option>
              <option value="spouse2">{s2}</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="rec-account">Account Name</label>
            <input
              id="rec-account"
              type="text"
              className="input"
              placeholder="Sample: Traditional IRA"
              value={recAccount}
              onChange={(e) => setRecAccount(e.target.value)}
            />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <CurrencyInput
              id="rec-gross"
              label="Gross Withdrawal Amount"
              value={recGrossAmount}
              onChange={setRecGrossAmount}
            />
          </div>
          <CurrencyInput
            id="rec-fed"
            label="Actual Federal Withholding"
            value={recFedWithheld}
            onChange={setRecFedWithheld}
          />
          <CurrencyInput
            id="rec-ny"
            label="Actual NY State + City Withholding"
            value={recNyWithheld}
            onChange={setRecNyWithheld}
          />
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="rec-notes">Notes (Optional)</label>
            <input
              id="rec-notes"
              type="text"
              className="input"
              placeholder="Sample: Home repair funds"
              value={recNotes}
              onChange={(e) => setRecNotes(e.target.value)}
            />
          </div>

          <div className="dialog-actions" style={{ gridColumn: '1 / -1', marginTop: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsRecordOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add to Income &amp; Deductions
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
