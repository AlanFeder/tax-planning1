import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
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
  onRemoveWithdrawal: (id: string) => void;
  onNotify: (msg: string) => void;
}

export function IraPlannerView({
  plan,
  calc,
  onAddWithdrawal,
  onRemoveWithdrawal,
  onNotify,
}: IraPlannerViewProps) {
  const [mode, setMode] = useState<'from_net' | 'from_gross'>('from_net');
  const [targetAmount, setTargetAmount] = useState<number>(120000);
  const [owner, setOwner] = useState<SpouseKey>('spouse1');
  const [useWholePctInModal, setUseWholePctInModal] = useState(true);

  // Modal state for recording a planned withdrawal
  const recordDialogRef = useRef<HTMLDialogElement>(null);
  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [recDate, setRecDate] = useState(todayIsoDate());
  const [recQuarter, setRecQuarter] = useState<QuarterNumber>(1);
  const [recAccount, setRecAccount] = useState('Traditional IRA');
  const [recFedWithheld, setRecFedWithheld] = useState(0);
  const [recNyWithheld, setRecNyWithheld] = useState(0);
  const [recNotes, setRecNotes] = useState('');

  const recommendation = useMemo(() => {
    if (mode === 'from_net') {
      return solveIraWithdrawalFromNetCash(plan, targetAmount, owner);
    }
    return evaluateIraWithdrawalFromGross(plan, targetAmount, owner);
  }, [plan, mode, targetAmount, owner]);

  useEffect(() => {
    const dialog = recordDialogRef.current;
    if (!dialog) return;
    if (isRecordOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isRecordOpen && dialog.open) {
      dialog.close();
    }
  }, [isRecordOpen]);

  const openRecordModal = (preferWhole: boolean) => {
    setUseWholePctInModal(preferWhole);
    setRecDate(todayIsoDate());
    setRecAccount(
      `Traditional IRA (${owner === 'spouse1' ? plan.profile.spouse1Name : plan.profile.spouse2Name})`
    );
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

  const handleConfirmRecord = (e: React.FormEvent) => {
    e.preventDefault();
    onAddWithdrawal({
      id: generateId('ira'),
      date: recDate || todayIsoDate(),
      quarter: recQuarter,
      owner,
      accountLabel: recAccount.trim() || 'Traditional IRA',
      grossAmount: Math.round(recommendation.grossWithdrawal),
      fedWithholding: Math.round(recFedWithheld),
      nyWithholding: Math.round(recNyWithheld),
      notes: recNotes.trim(),
    });
    setIsRecordOpen(false);
    onNotify(
      `Recorded ${formatCurrency(recommendation.grossWithdrawal)} IRA withdrawal for Q${recQuarter}.`
    );
  };

  const s1 = plan.profile.spouse1Name;
  const s2 = plan.profile.spouse2Name;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">IRA Withdrawal & Withholding Calculator</h1>
          <p className="page-subtitle">
            Before clicking withdraw at your brokerage, figure out exactly how much to pull and what Federal & NY
            withholding to enter — automatically accounting for tax bracket jumps
            {plan.options.enableSaltPhaseout ? ', SALT phaseouts,' : ''} and New York recapture.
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

            <div className="form-grid">
              <CurrencyInput
                id="ira-target-amount"
                label={
                  mode === 'from_net'
                    ? 'Net Cash Wanted After Taxes'
                    : 'Gross IRA Withdrawal Amount'
                }
                hint={
                  mode === 'from_net'
                    ? 'Example: Enter $120,000 to spend $120,000.'
                    : 'Example: Enter $165,000 to see net cash.'
                }
                value={targetAmount}
                onChange={setTargetAmount}
              />

              <div className="field">
                <label htmlFor="ira-owner">Which Spouse&apos;s IRA?</label>
                <span className="field-hint">
                  Checks unused room in NY&apos;s $20,000 exclusion.
                </span>
                <select
                  id="ira-owner"
                  className="select"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value as SpouseKey)}
                >
                  <option value="spouse1">{s1}&apos;s IRA</option>
                  <option value="spouse2">{s2}&apos;s IRA</option>
                </select>
              </div>
            </div>
          </section>

          {/* Plain-English Impact & Warnings */}
          {recommendation.grossWithdrawal > 0 && (
            <section className="card" aria-labelledby="ira-impact-heading">
              <h2 id="ira-impact-heading" className="card-title spacer-bottom">
                2. Tax Impact Breakdown
              </h2>

              {recommendation.warnings.length > 0 && (
                <div className="spacer-bottom" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {recommendation.warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className={`banner ${w.includes('exempt from NYS') ? 'banner-green' : 'banner-amber'}`}
                      style={{ marginBottom: 0 }}
                    >
                      <div className="banner-content">
                        {w.includes('exempt from NYS') ? (
                          <CheckCircle2 size={18} aria-hidden="true" />
                        ) : (
                          <AlertTriangle size={18} aria-hidden="true" />
                        )}
                        <span>{w}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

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
                          Includes any SALT phaseout or NIIT effects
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
                  Exact numbers to keep this withdrawal tax-neutral for {plan.year}.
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
                onClick={() => openRecordModal(true)}
              >
                <Plus size={16} aria-hidden="true" />
                Record This IRA Withdrawal
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={recommendation.grossWithdrawal <= 0}
                onClick={() => openRecordModal(false)}
              >
                Record with Exact $
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Recorded Bucket 2 Withdrawals Table */}
      <section className="card spacer-top" aria-labelledby="recorded-ira-heading">
        <div className="card-header">
          <div>
            <h2 id="recorded-ira-heading" className="card-title">
              Recorded Bucket 2 IRA Withdrawals ({plan.year})
            </h2>
            <p className="card-desc">
              Remember: IRS and NY treat IRA withholding as paid evenly across the entire year, which helps protect
              you from underpayment penalties even if taken later in the year.
            </p>
          </div>
          <span className="badge badge-neutral">
            {plan.bucket2Withdrawals.length} recorded
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Qtr</th>
                <th>Spouse / Account</th>
                <th className="num">Gross</th>
                <th className="num">Fed Withheld</th>
                <th className="num">NY Withheld</th>
                <th className="num">Net Cash</th>
                <th>Notes</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {plan.bucket2Withdrawals.map((w) => {
                const net = w.grossAmount - w.fedWithholding - w.nyWithholding;
                return (
                  <tr key={w.id}>
                    <td className="mono">{w.date}</td>
                    <td>Q{w.quarter}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{w.accountLabel}</div>
                      <div className="field-hint">{w.owner === 'spouse1' ? s1 : s2}</div>
                    </td>
                    <td className="num">{formatCurrency(w.grossAmount)}</td>
                    <td className="num">{formatCurrency(w.fedWithholding)}</td>
                    <td className="num">{formatCurrency(w.nyWithholding)}</td>
                    <td className="num" style={{ fontWeight: 600 }}>
                      {formatCurrency(net)}
                    </td>
                    <td className="field-hint">{w.notes || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label={`Delete withdrawal from ${w.date}`}
                        onClick={() => onRemoveWithdrawal(w.id)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {plan.bucket2Withdrawals.length === 0 && (
                <tr>
                  <td colSpan={9} className="muted">
                    No Bucket 2 IRA withdrawals recorded yet for {plan.year}. Use the calculator above whenever you
                    plan a withdrawal.
                  </td>
                </tr>
              )}
            </tbody>
            {plan.bucket2Withdrawals.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={3}>Total Recorded Withdrawals</td>
                  <td className="num">{formatCurrency(calc.bucket2IraGross)}</td>
                  <td className="num">{formatCurrency(calc.bucket2FedWithholding)}</td>
                  <td className="num">{formatCurrency(calc.bucket2NyWithholding)}</td>
                  <td className="num">
                    {formatCurrency(
                      calc.bucket2IraGross - calc.bucket2FedWithholding - calc.bucket2NyWithholding
                    )}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Native <dialog> for Recording an IRA Withdrawal */}
      <dialog
        ref={recordDialogRef}
        aria-labelledby="record-ira-title"
        onClose={() => setIsRecordOpen(false)}
      >
        <h1 id="record-ira-title" className="dialog-title">
          Record IRA Withdrawal
        </h1>
        <p className="dialog-body">
          Save this <strong>{formatCurrency(recommendation.grossWithdrawal)}</strong> withdrawal into your{' '}
          {plan.year} tax plan using {useWholePctInModal ? 'whole-percent' : 'exact dollar'} withholding. You can
          adjust any number to match your actual brokerage confirmation screen.
        </p>

        <form onSubmit={handleConfirmRecord} className="form-grid">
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
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="rec-account">Account Name</label>
            <input
              id="rec-account"
              type="text"
              className="input"
              value={recAccount}
              onChange={(e) => setRecAccount(e.target.value)}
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
            label="Actual NY State Withholding"
            value={recNyWithheld}
            onChange={setRecNyWithheld}
          />
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="rec-notes">Notes (Optional)</label>
            <input
              id="rec-notes"
              type="text"
              className="input"
              placeholder="e.g., Home repair funds"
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
              Save Withdrawal to {plan.year} Plan
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
