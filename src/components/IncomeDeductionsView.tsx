import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type {
  Bucket2Withdrawal,
  InvestmentAccountEntry,
  InvestmentCategory,
  OtherIncomeItem,
  OtherItemCategory,
  PensionEntry,
  PensionNyTreatment,
  QuarterNumber,
  RmdEntry,
  SocialSecurityEntry,
  SpouseKey,
  TaxCalculationResult,
  TaxYearPlan,
} from '../types/tax';
import { formatCurrency, generateId, todayIsoDate } from '../utils/format';
import { CurrencyInput } from './CurrencyInput';

interface IncomeDeductionsViewProps {
  plan: TaxYearPlan;
  calc: TaxCalculationResult;
  onChangePlan: (updater: (prev: TaxYearPlan) => TaxYearPlan) => void;
  onNavigate: (view: 'ira') => void;
}

export function IncomeDeductionsView({
  plan,
  calc,
  onChangePlan,
  onNavigate,
}: IncomeDeductionsViewProps) {
  const s1 = plan.profile.spouse1Name.trim() || 'Spouse 1';
  const s2 = plan.profile.spouse2Name.trim() || 'Spouse 2';
  const advanced = plan.options.advancedInvestmentMode;

  const updatePension = (id: string, patch: Partial<PensionEntry>) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        pensions: prev.bucket1.pensions.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      },
    }));
  };

  const addPension = () => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        pensions: [
          ...prev.bucket1.pensions,
          {
            id: generateId('pen'),
            owner: 'spouse1',
            label: '',
            annualGross: 0,
            nyTreatment: 'private_20k',
            fedWithholding: 0,
            nyWithholding: 0,
          },
        ],
      },
    }));
  };

  const removePension = (id: string) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        pensions: prev.bucket1.pensions.filter((p) => p.id !== id),
      },
    }));
  };

  const updateSs = (id: string, patch: Partial<SocialSecurityEntry>) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        socialSecurity: prev.bucket1.socialSecurity.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      },
    }));
  };

  const addSs = () => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        socialSecurity: [
          ...prev.bucket1.socialSecurity,
          {
            id: generateId('ss'),
            owner: 'spouse1',
            label: '',
            annualGross: 0,
            fedWithholding: 0,
          },
        ],
      },
    }));
  };

  const removeSs = (id: string) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        socialSecurity: prev.bucket1.socialSecurity.filter((s) => s.id !== id),
      },
    }));
  };

  const updateRmd = (id: string, patch: Partial<RmdEntry>) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        rmds: prev.bucket1.rmds.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      },
    }));
  };

  const addRmd = () => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        rmds: [
          ...prev.bucket1.rmds,
          {
            id: generateId('rmd'),
            owner: 'spouse1',
            label: '',
            annualGross: 0,
            fedWithholding: 0,
            nyWithholding: 0,
          },
        ],
      },
    }));
  };

  const removeRmd = (id: string) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        rmds: prev.bucket1.rmds.filter((r) => r.id !== id),
      },
    }));
  };

  const updateInv = (id: string, patch: Partial<InvestmentAccountEntry>) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        investmentAccounts: prev.bucket1.investmentAccounts.map((a) =>
          a.id === id ? { ...a, ...patch } : a
        ),
      },
    }));
  };

  const addInv = () => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        investmentAccounts: [
          ...prev.bucket1.investmentAccounts,
          {
            id: generateId('inv'),
            institution: '',
            label: '',
            category: 'bank',
            plannedAnnual: 0,
            actualOverride: null,
            qualifiedPortion: 0,
            usTreasuryPortion: 0,
            muniExemptPortion: 0,
          },
        ],
      },
    }));
  };

  const removeInv = (id: string) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        investmentAccounts: prev.bucket1.investmentAccounts.filter((a) => a.id !== id),
      },
    }));
  };

  const updateOther = (id: string, patch: Partial<OtherIncomeItem>) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        otherItems: prev.bucket1.otherItems.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      },
    }));
  };

  const addOther = (category: OtherItemCategory = 'other_ordinary') => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        otherItems: [
          ...prev.bucket1.otherItems,
          {
            id: generateId('oth'),
            label: '',
            category,
            isEstimate: false,
            amount: 0,
            longTerm: true,
            fedWithholding: 0,
            nyWithholding: 0,
            quarter: 1,
            notes: '',
          },
        ],
      },
    }));
  };

  const removeOther = (id: string) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket1: {
        ...prev.bucket1,
        otherItems: prev.bucket1.otherItems.filter((o) => o.id !== id),
      },
    }));
  };

  const addIraWithdrawal = () => {
    onChangePlan((prev) => ({
      ...prev,
      bucket2Withdrawals: [
        ...prev.bucket2Withdrawals,
        {
          id: generateId('ira'),
          date: todayIsoDate(),
          quarter: 1,
          owner: 'spouse1',
          accountLabel: '',
          grossAmount: 0,
          fedWithholding: 0,
          nyWithholding: 0,
          notes: '',
        },
      ],
    }));
  };

  const updateIraWithdrawal = (id: string, patch: Partial<Bucket2Withdrawal>) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket2Withdrawals: prev.bucket2Withdrawals.map((w) =>
        w.id === id ? { ...w, ...patch } : w
      ),
    }));
  };

  const removeIraWithdrawal = (id: string) => {
    onChangePlan((prev) => ({
      ...prev,
      bucket2Withdrawals: prev.bucket2Withdrawals.filter((w) => w.id !== id),
    }));
  };

  const totalPenFedWh = plan.bucket1.pensions.reduce((s, p) => s + (p.fedWithholding || 0), 0);
  const totalPenNyWh = plan.bucket1.pensions.reduce((s, p) => s + (p.nyWithholding || 0), 0);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Income &amp; Deductions ({plan.year})</h1>
          <p className="page-subtitle">
            Enter your steady <strong>Bucket 1</strong> income (pensions, dividends, CDs, bank interest, and small
            one-off items) plus any actual <strong>Bucket 2</strong> IRA withdrawals you take during the year. Changes
            save automatically to this computer.
          </p>
        </div>
        <div className="badge badge-neutral">
          Total Projected Income (AGI): {formatCurrency(calc.federalAgi)}
        </div>
      </header>

      {/* Bucket 1A: Pensions */}
      <section className="card" aria-labelledby="pensions-heading">
        <div className="card-header">
          <div>
            <h2 id="pensions-heading" className="card-title">
              Bucket 1A · Pensions
            </h2>
            <p className="card-desc">
              New York excludes up to{' '}
              <strong>{formatCurrency(plan.rules.nyPensionExclusionPerSpouse)} per spouse</strong> for eligible private
              pensions (NY excluded right now: {s1}{' '}
              <strong>{formatCurrency(calc.nySpouse1PensionExcluded)}</strong>, {s2}{' '}
              <strong>{formatCurrency(calc.nySpouse2PensionExcluded)}</strong>).
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={addPension}>
            <Plus size={15} aria-hidden="true" />
            Add Pension
          </button>
        </div>

        <div className="ledger-list">
          {plan.bucket1.pensions.map((p) => (
            <div key={p.id} className="ledger-row-card">
              <div className="ledger-row-top">
                <div className="ledger-row-fields">
                  <div className="field span-2">
                    <label htmlFor={`pen-lbl-${p.id}`}>Description</label>
                    <input
                      id={`pen-lbl-${p.id}`}
                      type="text"
                      className="input"
                      placeholder={
                        p.owner === 'spouse1' ? 'Sample: Spouse 1 Pension' : 'Sample: Spouse 2 Pension'
                      }
                      value={p.label}
                      onChange={(e) => updatePension(p.id, { label: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`pen-own-${p.id}`}>Spouse</label>
                    <select
                      id={`pen-own-${p.id}`}
                      className="select"
                      value={p.owner}
                      onChange={(e) => updatePension(p.id, { owner: e.target.value as SpouseKey })}
                    >
                      <option value="spouse1">{s1}</option>
                      <option value="spouse2">{s2}</option>
                    </select>
                  </div>
                  <div className="field span-2">
                    <label htmlFor={`pen-nyrule-${p.id}`}>NY Tax Rule</label>
                    <select
                      id={`pen-nyrule-${p.id}`}
                      className="select"
                      value={p.nyTreatment}
                      onChange={(e) =>
                        updatePension(p.id, { nyTreatment: e.target.value as PensionNyTreatment })
                      }
                    >
                      <option value="private_20k">Private ($20k NY exempt)</option>
                      <option value="gov_exempt">NY Gov / Military (100% exempt)</option>
                      <option value="fully_taxable">Fully taxable in NY</option>
                    </select>
                  </div>
                </div>
                <div className="row-status-group">
                  <span className="badge badge-green">Act</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Remove ${p.label || 'pension'}`}
                    onClick={() => removePension(p.id)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
              <div className="ledger-row-fields">
                <CurrencyInput
                  id={`pen-gross-${p.id}`}
                  label="Annual Gross"
                  value={p.annualGross}
                  onChange={(v) => updatePension(p.id, { annualGross: v })}
                />
                <CurrencyInput
                  id={`pen-fed-${p.id}`}
                  label="Federal Withheld"
                  value={p.fedWithholding}
                  onChange={(v) => updatePension(p.id, { fedWithholding: v })}
                />
                <CurrencyInput
                  id={`pen-ny-${p.id}`}
                  label="NY Withheld"
                  value={p.nyWithholding}
                  onChange={(v) => updatePension(p.id, { nyWithholding: v })}
                />
              </div>
            </div>
          ))}
          {plan.bucket1.pensions.length === 0 && (
            <p className="muted">No pensions entered yet.</p>
          )}
        </div>

        <div className="ledger-summary-bar">
          <span>Total Pensions</span>
          <div className="ledger-summary-stats">
            <span>Gross: {formatCurrency(calc.pensionGross)}</span>
            <span>Fed Withheld: {formatCurrency(totalPenFedWh)}</span>
            <span>NY Withheld: {formatCurrency(totalPenNyWh)}</span>
          </div>
        </div>
      </section>

      {/* Future Social Security & RMDs */}
      <details
        className="clean-details"
        open={plan.bucket1.socialSecurity.length > 0 || plan.bucket1.rmds.length > 0}
      >
        <summary>
          Future Social Security & Required Minimum Distributions (RMDs) —{' '}
          <span className="muted">
            {plan.bucket1.socialSecurity.length + plan.bucket1.rmds.length === 0
              ? 'Expand when ready in future years'
              : `SS: ${formatCurrency(calc.socialSecurityGross)} · RMDs: ${formatCurrency(calc.rmdGross)}`}
          </span>
        </summary>

        <div className="split-2">
          <div>
            <div className="flex-between spacer-bottom">
              <div>
                <h3 className="card-title">Social Security Benefits</h3>
                <p className="field-hint">
                  Federal taxes up to 85% automatically ({formatCurrency(calc.socialSecurityTaxableFed)} taxable Fed).
                  NY taxes 0%.
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addSs}>
                <Plus size={14} aria-hidden="true" />
                Add SS
              </button>
            </div>
            {plan.bucket1.socialSecurity.map((ss) => (
              <div key={ss.id} className="ledger-row-card spacer-bottom">
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor={`ss-label-${ss.id}`}>Label</label>
                    <input
                      id={`ss-label-${ss.id}`}
                      type="text"
                      className="input"
                      placeholder="Sample: Social Security"
                      value={ss.label}
                      onChange={(e) => updateSs(ss.id, { label: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`ss-owner-${ss.id}`}>Spouse</label>
                    <select
                      id={`ss-owner-${ss.id}`}
                      className="select"
                      value={ss.owner}
                      onChange={(e) => updateSs(ss.id, { owner: e.target.value as SpouseKey })}
                    >
                      <option value="spouse1">{s1}</option>
                      <option value="spouse2">{s2}</option>
                    </select>
                  </div>
                  <CurrencyInput
                    id={`ss-amt-${ss.id}`}
                    label="Annual Gross"
                    value={ss.annualGross}
                    onChange={(v) => updateSs(ss.id, { annualGross: v })}
                  />
                  <CurrencyInput
                    id={`ss-fed-${ss.id}`}
                    label="Fed Withheld"
                    value={ss.fedWithholding}
                    onChange={(v) => updateSs(ss.id, { fedWithholding: v })}
                  />
                </div>
                <div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Remove ${ss.label || 'Social Security entry'}`}
                    onClick={() => removeSs(ss.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div>
            <div className="flex-between spacer-bottom">
              <div>
                <h3 className="card-title">Required Minimum Distributions (RMDs)</h3>
                <p className="field-hint">
                  Taxable for Federal, NY State, and NYC (NY&apos;s $20,000 exclusion is already used by pensions).
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addRmd}>
                <Plus size={14} aria-hidden="true" />
                Add RMD
              </button>
            </div>
            {plan.bucket1.rmds.map((rmd) => (
              <div key={rmd.id} className="ledger-row-card spacer-bottom">
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor={`rmd-label-${rmd.id}`}>Account</label>
                    <input
                      id={`rmd-label-${rmd.id}`}
                      type="text"
                      className="input"
                      placeholder="Sample: Traditional IRA RMD"
                      value={rmd.label}
                      onChange={(e) => updateRmd(rmd.id, { label: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`rmd-owner-${rmd.id}`}>Spouse</label>
                    <select
                      id={`rmd-owner-${rmd.id}`}
                      className="select"
                      value={rmd.owner}
                      onChange={(e) => updateRmd(rmd.id, { owner: e.target.value as SpouseKey })}
                    >
                      <option value="spouse1">{s1}</option>
                      <option value="spouse2">{s2}</option>
                    </select>
                  </div>
                  <CurrencyInput
                    id={`rmd-amt-${rmd.id}`}
                    label="Annual Gross"
                    value={rmd.annualGross}
                    onChange={(v) => updateRmd(rmd.id, { annualGross: v })}
                  />
                  <CurrencyInput
                    id={`rmd-fed-${rmd.id}`}
                    label="Fed Withheld"
                    value={rmd.fedWithholding}
                    onChange={(v) => updateRmd(rmd.id, { fedWithholding: v })}
                  />
                  <CurrencyInput
                    id={`rmd-ny-${rmd.id}`}
                    label="NY Withheld"
                    value={rmd.nyWithholding}
                    onChange={(v) => updateRmd(rmd.id, { nyWithholding: v })}
                  />
                </div>
                <div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Remove ${rmd.label || 'RMD entry'}`}
                    onClick={() => removeRmd(rmd.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </details>

      {/* Bucket 1B: Brokerage Dividends, CDs, and Bank Interest */}
      <section className="card" aria-labelledby="investments-heading">
        <div className="card-header">
          <div>
            <h2 id="investments-heading" className="card-title">
              Bucket 1B · Brokerage Dividends, CDs & Bank Interest
            </h2>
            <p className="card-desc">
              Enter your beginning-of-year <strong>Planned Annual Estimate</strong>. Later in the year, type into{' '}
              <strong>Actual Override</strong> to replace the estimate automatically (leave blank to use Planned).
              {!advanced &&
                ' In simple mode, all dividends and interest are treated as ordinary income (enable Advanced Investment Mode in Setup to split qualified dividends, Treasury, or muni interest).'}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={addInv}>
            <Plus size={15} aria-hidden="true" />
            Add Account
          </button>
        </div>

        <div className="ledger-list">
          {plan.bucket1.investmentAccounts.map((acc) => (
            <div key={acc.id} className="ledger-row-card">
              <div className="ledger-row-top">
                <div className="ledger-row-fields">
                  <div className="field">
                    <label htmlFor={`inv-inst-${acc.id}`}>Institution</label>
                    <input
                      id={`inv-inst-${acc.id}`}
                      type="text"
                      className="input"
                      placeholder="Sample: Brokerage or Bank Name"
                      value={acc.institution}
                      onChange={(e) => updateInv(acc.id, { institution: e.target.value })}
                    />
                  </div>
                  <div className="field span-2">
                    <label htmlFor={`inv-lbl-${acc.id}`}>Account / Type</label>
                    <input
                      id={`inv-lbl-${acc.id}`}
                      type="text"
                      className="input"
                      placeholder={
                        acc.category === 'brokerage'
                          ? 'Sample: Taxable Dividends & CDs'
                          : acc.category === 'cd'
                            ? 'Sample: Bank CD Interest'
                            : 'Sample: Checking & Savings Interest'
                      }
                      value={acc.label}
                      onChange={(e) => updateInv(acc.id, { label: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`inv-cat-${acc.id}`}>Category</label>
                    <select
                      id={`inv-cat-${acc.id}`}
                      className="select"
                      value={acc.category}
                      onChange={(e) =>
                        updateInv(acc.id, { category: e.target.value as InvestmentCategory })
                      }
                    >
                      <option value="brokerage">Brokerage</option>
                      <option value="cd">CD</option>
                      <option value="bank">Bank Interest</option>
                    </select>
                  </div>
                </div>
                <div className="row-status-group">
                  <span
                    className={`badge ${acc.actualOverride !== null ? 'badge-green' : 'badge-amber'}`}
                  >
                    {acc.actualOverride !== null ? 'Act' : 'Est'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Remove ${acc.label || 'account'}`}
                    onClick={() => removeInv(acc.id)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>

              <div className="ledger-row-fields">
                <CurrencyInput
                  id={`inv-plan-${acc.id}`}
                  label="Planned Annual Estimate"
                  value={acc.plannedAnnual}
                  onChange={(v) => updateInv(acc.id, { plannedAnnual: v })}
                />
                <div className="field">
                  <label htmlFor={`inv-act-${acc.id}`}>Actual Override (Optional)</label>
                  <div className="flex-row" style={{ flexWrap: 'nowrap', gap: '0.35rem' }}>
                    <CurrencyInput
                      id={`inv-act-${acc.id}`}
                      ariaLabel={`${acc.label} actual override`}
                      value={acc.actualOverride ?? 0}
                      nullable
                      placeholder="Use plan"
                      onChange={(v) => updateInv(acc.id, { actualOverride: v > 0 ? v : null })}
                    />
                    {acc.actualOverride !== null && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        title="Clear override and return to planned estimate"
                        onClick={() => updateInv(acc.id, { actualOverride: null })}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                {advanced && (
                  <>
                    <CurrencyInput
                      id={`inv-qual-${acc.id}`}
                      label="Qualified Dividends"
                      value={acc.qualifiedPortion}
                      onChange={(v) => updateInv(acc.id, { qualifiedPortion: v })}
                    />
                    <CurrencyInput
                      id={`inv-ust-${acc.id}`}
                      label="US Treasury (NY Exempt)"
                      value={acc.usTreasuryPortion}
                      onChange={(v) => updateInv(acc.id, { usTreasuryPortion: v })}
                    />
                    <CurrencyInput
                      id={`inv-muni-${acc.id}`}
                      label="Muni Exempt (Fed)"
                      value={acc.muniExemptPortion}
                      onChange={(v) => updateInv(acc.id, { muniExemptPortion: v })}
                    />
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="ledger-summary-bar">
          <span>Total Active Dividends & Interest</span>
          <div className="ledger-summary-stats">
            <span>{formatCurrency(calc.investmentGrossPlannedOrActual)}</span>
            {advanced && (
              <>
                <span className="muted">Qual: {formatCurrency(calc.investmentQualifiedDivs)}</span>
                <span className="muted">US Treas: {formatCurrency(calc.investmentUsTreasury)}</span>
                <span className="muted">Muni: {formatCurrency(calc.investmentMuniExempt)}</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Bucket 1C: Edge Items, Deferred Comp & Realized Capital Gains / Losses */}
      <section className="card" aria-labelledby="edge-heading">
        <div className="card-header">
          <div>
            <h2 id="edge-heading" className="card-title">
              Bucket 1C · Realized Capital Gains / Losses & One-Off Items
            </h2>
            <p className="card-desc">
              Log small actuals as they happen (like deferred comp payouts with small withholdings, taxable life
              insurance gains, or stock sales). <strong>For brokerage sales or life insurance cash-outs, enter only
              the taxable gain or loss — not the full withdrawal amount.</strong> Net capital losses are automatically
              capped at <strong>-$3,000/year</strong> with excess carried forward.
            </p>
          </div>
          <div className="flex-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => addOther('other_ordinary')}
            >
              <Plus size={14} aria-hidden="true" />
              Add One-Off Item
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => addOther('capital_gain_loss')}
            >
              <Plus size={14} aria-hidden="true" />
              Add Gain / Loss
            </button>
          </div>
        </div>

        <div className="form-grid spacer-bottom" style={{ maxWidth: '30rem' }}>
          <CurrencyInput
            id="cap-loss-cf"
            label="Prior-Year Capital Loss Carryforward"
            hint="Enter as a positive number (e.g., $5,000)."
            value={plan.bucket1.capitalLossCarryforward}
            onChange={(v) =>
              onChangePlan((prev) => ({
                ...prev,
                bucket1: { ...prev.bucket1, capitalLossCarryforward: v },
              }))
            }
          />
          {calc.capitalLossCarryforwardOut > 0 && (
            <div className="card-subtle" style={{ alignSelf: 'end' }}>
              <div className="field-hint">Carries forward to {plan.year + 1}:</div>
              <strong className="tabular">{formatCurrency(calc.capitalLossCarryforwardOut)}</strong>
            </div>
          )}
        </div>

        <div className="ledger-list">
          {plan.bucket1.otherItems.map((item) => (
            <div key={item.id} className="ledger-row-card">
              <div className="ledger-row-top">
                <div className="ledger-row-fields">
                  <div className="field span-2">
                    <label htmlFor={`oth-lbl-${item.id}`}>Description</label>
                    <input
                      id={`oth-lbl-${item.id}`}
                      type="text"
                      className="input"
                      placeholder={
                        item.category === 'capital_gain_loss'
                          ? 'Sample: Stock Sale Gain or Loss'
                          : item.category === 'life_insurance_gain'
                            ? 'Sample: Life Insurance Taxable Gain'
                            : 'Sample: Deferred Comp Payout'
                      }
                      value={item.label}
                      onChange={(e) => updateOther(item.id, { label: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`oth-cat-${item.id}`}>Type</label>
                    <select
                      id={`oth-cat-${item.id}`}
                      className="select"
                      value={item.category}
                      onChange={(e) =>
                        updateOther(item.id, { category: e.target.value as OtherItemCategory })
                      }
                    >
                      <option value="deferred_comp">Deferred Comp</option>
                      <option value="life_insurance_gain">Life Insurance Gain (Taxable Portion)</option>
                      <option value="other_ordinary">Other Ordinary</option>
                      <option value="capital_gain_loss">Capital Gain / Loss</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`oth-status-${item.id}`}>Status</label>
                    <select
                      id={`oth-status-${item.id}`}
                      className="select"
                      value={item.isEstimate ? 'est' : 'act'}
                      onChange={(e) => updateOther(item.id, { isEstimate: e.target.value === 'est' })}
                    >
                      <option value="act">Actual</option>
                      <option value="est">Estimate</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`oth-qtr-${item.id}`}>Quarter</label>
                    <select
                      id={`oth-qtr-${item.id}`}
                      className="select"
                      value={item.quarter}
                      onChange={(e) =>
                        updateOther(item.id, { quarter: Number(e.target.value) as QuarterNumber })
                      }
                    >
                      <option value={1}>Q1</option>
                      <option value={2}>Q2</option>
                      <option value={3}>Q3</option>
                      <option value={4}>Q4</option>
                    </select>
                  </div>
                </div>
                <div className="row-status-group">
                  <span className={`badge ${item.isEstimate ? 'badge-amber' : 'badge-green'}`}>
                    {item.isEstimate ? 'Est' : 'Act'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Remove ${item.label || 'item'}`}
                    onClick={() => removeOther(item.id)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
              <div className="ledger-row-fields">
                <CurrencyInput
                  id={`oth-amt-${item.id}`}
                  label="Amount (use − for losses)"
                  allowNegative
                  value={item.amount}
                  onChange={(v) => updateOther(item.id, { amount: v })}
                />
                <CurrencyInput
                  id={`oth-fed-${item.id}`}
                  label="Federal Withheld"
                  value={item.fedWithholding}
                  onChange={(v) => updateOther(item.id, { fedWithholding: v })}
                />
                <CurrencyInput
                  id={`oth-ny-${item.id}`}
                  label="NY Withheld"
                  value={item.nyWithholding}
                  onChange={(v) => updateOther(item.id, { nyWithholding: v })}
                />
              </div>
            </div>
          ))}
          {plan.bucket1.otherItems.length === 0 && (
            <p className="muted">No one-off items or stock gains/losses recorded for {plan.year}.</p>
          )}
        </div>
      </section>

      {/* Bucket 2: Elective IRA Withdrawals Actually Taken */}
      <section className="card" aria-labelledby="bucket2-heading">
        <div className="card-header">
          <div>
            <h2 id="bucket2-heading" className="card-title">
              Bucket 2 · Elective IRA Withdrawals Taken ({plan.year})
            </h2>
            <p className="card-desc">
              Enter the actual IRA withdrawals you take during {plan.year} — using the real gross amount and actual
              Federal &amp; NY withholdings you chose (even if different from the calculator&apos;s recommendation).
              Any difference automatically flows into your Remaining balance and upcoming quarterly payments (such as
              January Q4).
            </p>
          </div>
          <div className="flex-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('ira')}
            >
              Size a Withdrawal (Calculator)
              <ArrowRight size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={addIraWithdrawal}
            >
              <Plus size={15} aria-hidden="true" />
              Add IRA Withdrawal
            </button>
          </div>
        </div>

        <div className="ledger-list">
          {plan.bucket2Withdrawals.map((w) => {
            const net = w.grossAmount - w.fedWithholding - w.nyWithholding;
            return (
              <div key={w.id} className="ledger-row-card">
                <div className="ledger-row-top">
                  <div className="ledger-row-fields">
                    <div className="field">
                      <label htmlFor={`ira-date-${w.id}`}>Date</label>
                      <input
                        id={`ira-date-${w.id}`}
                        type="date"
                        className="input"
                        value={w.date}
                        onChange={(e) => updateIraWithdrawal(w.id, { date: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`ira-qtr-${w.id}`}>Quarter</label>
                      <select
                        id={`ira-qtr-${w.id}`}
                        className="select"
                        value={w.quarter}
                        onChange={(e) =>
                          updateIraWithdrawal(w.id, { quarter: Number(e.target.value) as QuarterNumber })
                        }
                      >
                        <option value={1}>Q1</option>
                        <option value={2}>Q2</option>
                        <option value={3}>Q3</option>
                        <option value={4}>Q4</option>
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor={`ira-own-${w.id}`}>Spouse</label>
                      <select
                        id={`ira-own-${w.id}`}
                        className="select"
                        value={w.owner}
                        onChange={(e) => updateIraWithdrawal(w.id, { owner: e.target.value as SpouseKey })}
                      >
                        <option value="spouse1">{s1}</option>
                        <option value="spouse2">{s2}</option>
                      </select>
                    </div>
                    <div className="field span-2">
                      <label htmlFor={`ira-acct-${w.id}`}>Account</label>
                      <input
                        id={`ira-acct-${w.id}`}
                        type="text"
                        className="input"
                        placeholder="Sample: Traditional IRA"
                        value={w.accountLabel}
                        onChange={(e) => updateIraWithdrawal(w.id, { accountLabel: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="row-status-group">
                    <span className="badge badge-green">Act</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Remove withdrawal ${w.accountLabel || w.date || 'IRA'}`}
                      onClick={() => removeIraWithdrawal(w.id)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
                <div className="ledger-row-fields">
                  <CurrencyInput
                    id={`ira-gross-${w.id}`}
                    label="Gross Withdrawn"
                    value={w.grossAmount}
                    onChange={(v) => updateIraWithdrawal(w.id, { grossAmount: v })}
                  />
                  <CurrencyInput
                    id={`ira-fed-${w.id}`}
                    label="Federal Withheld"
                    value={w.fedWithholding}
                    onChange={(v) => updateIraWithdrawal(w.id, { fedWithholding: v })}
                  />
                  <CurrencyInput
                    id={`ira-ny-${w.id}`}
                    label="NY State + City Withheld"
                    value={w.nyWithholding}
                    onChange={(v) => updateIraWithdrawal(w.id, { nyWithholding: v })}
                  />
                  <div className="field">
                    <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                      Net Cash Deposited
                    </span>
                    <div
                      className="input tabular"
                      style={{
                        background: 'var(--accent-forest-soft)',
                        borderColor: 'var(--accent-forest-border)',
                        color: 'var(--accent-forest)',
                        fontWeight: 700,
                      }}
                    >
                      {formatCurrency(net)}
                    </div>
                  </div>
                  <div className="field span-2">
                    <label htmlFor={`ira-notes-${w.id}`}>Notes (Optional)</label>
                    <input
                      id={`ira-notes-${w.id}`}
                      type="text"
                      className="input"
                      placeholder="Sample: Optional note (e.g., cover balance in Q4)"
                      value={w.notes}
                      onChange={(e) => updateIraWithdrawal(w.id, { notes: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            );
          })}
          {plan.bucket2Withdrawals.length === 0 && (
            <p className="muted">
              No IRA withdrawals recorded yet for {plan.year}. Click &quot;Add IRA Withdrawal&quot; whenever you
              actually take one.
            </p>
          )}
        </div>

        {plan.bucket2Withdrawals.length > 0 && (
          <div className="ledger-summary-bar">
            <span>Total IRA Withdrawals (Bucket 2)</span>
            <div className="ledger-summary-stats">
              <span>Gross: {formatCurrency(calc.bucket2IraGross)}</span>
              <span>Fed Withheld: {formatCurrency(calc.bucket2FedWithholding)}</span>
              <span>NY Withheld: {formatCurrency(calc.bucket2NyWithholding)}</span>
              <span style={{ color: 'var(--accent-forest)' }}>
                Net Cash:{' '}
                {formatCurrency(
                  calc.bucket2IraGross - calc.bucket2FedWithholding - calc.bucket2NyWithholding
                )}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Full-Year Income & Taxable Income Summary (mirrors top-to-bottom spreadsheet flow) */}
      <section className="card" aria-labelledby="income-recap-heading">
        <div className="card-header">
          <div>
            <h2 id="income-recap-heading" className="card-title">
              Full-Year Income &amp; Taxable Income Summary ({plan.year})
            </h2>
            <p className="card-desc">
              Combines Bucket 1 income above plus recorded Bucket 2 IRA withdrawals, then subtracts your deductions
              and NY exclusions.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate('ira')}
          >
            Open IRA Calculator
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="summary-recap-grid">
          <div className="summary-recap-tile">
            <span className="kpi-label">Bucket 1 Income (Fed)</span>
            <span className="summary-recap-val">{formatCurrency(calc.bucket1GrossFedIncome)}</span>
            <span className="field-hint">Pensions, dividends, interest &amp; one-off items</span>
          </div>
          <div className="summary-recap-tile">
            <span className="kpi-label">+ Bucket 2 IRA Withdrawals</span>
            <span className="summary-recap-val">{formatCurrency(calc.bucket2IraGross)}</span>
            <span className="field-hint">
              {plan.bucket2Withdrawals.length} recorded withdrawal{plan.bucket2Withdrawals.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="summary-recap-tile highlight">
            <span className="kpi-label">= Total Income / Federal AGI</span>
            <span className="summary-recap-val">{formatCurrency(calc.federalAgi)}</span>
            <span className="field-hint">NY AGI: {formatCurrency(calc.nyAgi)}</span>
          </div>
          <div className="summary-recap-tile">
            <span className="kpi-label">Federal Taxable Income</span>
            <span className="summary-recap-val">{formatCurrency(calc.fedTaxableIncome)}</span>
            <span className="field-hint">
              After {formatCurrency(calc.fedDeductionUsed)} {calc.deductionMethodUsed} deduction
            </span>
          </div>
          <div className="summary-recap-tile">
            <span className="kpi-label">
              {plan.profile.nycResident ? 'NY State & City Taxable' : 'NY State Taxable'}
            </span>
            <span className="summary-recap-val">{formatCurrency(calc.nyTaxableIncome)}</span>
            <span className="field-hint">
              After {formatCurrency(calc.nyTotalSubtractions)} exclusions &amp; {formatCurrency(calc.nyDeductionUsed)} std ded.
            </span>
          </div>
        </div>
      </section>

      {/* Deductions & Prior Year Safe Harbor */}
      <div className="split-2">
        <section className="card" aria-labelledby="deductions-heading">
          <div className="card-header">
            <div>
              <h2 id="deductions-heading" className="card-title">
                Deductions & Credits
              </h2>
              <p className="card-desc">
                Federal automatically chooses the higher of Standard (
                {formatCurrency(calc.fedStandardDeductionTotal)}) or Itemized (
                {formatCurrency(calc.fedItemizedTotal)}), unless overridden in Setup.
              </p>
            </div>
            <span className="badge badge-green">
              Using: {calc.deductionMethodUsed.toUpperCase()} ({formatCurrency(calc.fedDeductionUsed)})
            </span>
          </div>

          <div className="form-grid">
            <CurrencyInput
              id="ded-charity"
              label="Charitable Donations (Cash)"
              hint={
                plan.options.enableCharityFloor
                  ? `0.5% AGI floor active (${formatCurrency(calc.charitableDeductible)} deductible).`
                  : '100% deductible in simple mode.'
              }
              value={plan.deductions.charitableCash}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  deductions: { ...prev.deductions, charitableCash: v },
                }))
              }
            />
            <CurrencyInput
              id="ded-prop"
              label="Property Taxes Paid (if any)"
              hint="Added to NY state/city taxes under the SALT cap."
              value={plan.deductions.propertyTaxes}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  deductions: { ...prev.deductions, propertyTaxes: v },
                }))
              }
            />
            <CurrencyInput
              id="ded-mort"
              label="Mortgage Interest (if any)"
              value={plan.deductions.mortgageInterest}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  deductions: { ...prev.deductions, mortgageInterest: v },
                }))
              }
            />
            <CurrencyInput
              id="ded-other"
              label="Other Federal Itemized"
              value={plan.deductions.otherItemized}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  deductions: { ...prev.deductions, otherItemized: v },
                }))
              }
            />
            <CurrencyInput
              id="ded-fed-sgo"
              label="Federal Scholarship Credit (SGO, §25F)"
              hint={
                plan.rules.fedSgoCreditCap <= 0
                  ? `Not available in ${plan.year} (IRC §25F begins in 2027).`
                  : plan.deductions.fedSgoCredit > plan.rules.fedSgoCreditCap
                    ? `Capped at ${formatCurrency(plan.rules.fedSgoCreditCap)}. Do not also enter in Charitable Donations.`
                    : `Up to $1,700 per spouse (${formatCurrency(plan.rules.fedSgoCreditCap)} joint via 2 separate gifts). Do not also enter in Charitable Donations.`
              }
              value={plan.deductions.fedSgoCredit}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  deductions: { ...prev.deductions, fedSgoCredit: v },
                }))
              }
            />
            <CurrencyInput
              id="ded-fed-other-credits"
              label="Other Federal Tax Credits (if any)"
              hint="e.g., Foreign Tax Credit from brokerage 1099-DIV."
              value={plan.deductions.fedOtherCredits}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  deductions: { ...prev.deductions, fedOtherCredits: v },
                }))
              }
            />
            <CurrencyInput
              id="ded-ny-credits"
              label="NY Tax Credits (if any)"
              hint="Applied directly against NYS tax."
              value={plan.deductions.nyCredits}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  deductions: { ...prev.deductions, nyCredits: v },
                }))
              }
            />
          </div>

          <div className="card-subtle spacer-top">
            <div className="field-hint">
              <strong>Live SALT Cap Calculation ({plan.year}):</strong> Eligible state/city + property tax is{' '}
              <strong className="tabular">{formatCurrency(calc.saltEligible)}</strong>; base {plan.year} cap is{' '}
              <strong className="tabular">{formatCurrency(plan.rules.saltCap)}</strong>
              {plan.options.enableSaltPhaseout
                ? ` (phases down above ${formatCurrency(plan.rules.saltPhaseoutStart)} MAGI)`
                : ''}
              ; active cap is <strong className="tabular">{formatCurrency(calc.effectiveSaltCap)}</strong>
              {calc.saltPhaseoutReduction > 0 &&
                ` (phased down by ${formatCurrency(calc.saltPhaseoutReduction)})`}
              ; deductible SALT = <strong className="tabular">{formatCurrency(calc.saltDeductible)}</strong>.
            </div>
            <div className="field-hint spacer-top">
              <strong>New York Standard Deduction:</strong>{' '}
              <strong className="tabular">{formatCurrency(calc.nyDeductionUsed)}</strong> (since state/city taxes
              aren&apos;t deductible on NY returns).
            </div>
          </div>
        </section>

        <section className="card" aria-labelledby="prior-heading">
          <div className="card-header">
            <div>
              <h2 id="prior-heading" className="card-title">
                Prior-Year ({plan.year - 1}) Figures for Safe Harbor
              </h2>
              <p className="card-desc">
                Copy these 4 totals from your {plan.year - 1} tax return so the app knows whether you&apos;ve met the
                penalty-free safe harbor.
              </p>
            </div>
          </div>

          <div className="form-grid">
            <CurrencyInput
              id="prior-fed-tax"
              label={`${plan.year - 1} Federal Total Tax`}
              hint="Form 1040 Line 24"
              value={plan.profile.priorYearFedTax}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, priorYearFedTax: v },
                }))
              }
            />
            <CurrencyInput
              id="prior-fed-agi"
              label={`${plan.year - 1} Federal AGI`}
              hint="Form 1040 Line 11 (> $150k = 110% rule)"
              value={plan.profile.priorYearFedAgi}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, priorYearFedAgi: v },
                }))
              }
            />
            <CurrencyInput
              id="prior-ny-tax"
              label={`${plan.year - 1} NY Total Tax (State + City)`}
              hint="Form IT-201 combined state & city tax"
              value={plan.profile.priorYearNyTotalTax}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, priorYearNyTotalTax: v },
                }))
              }
            />
            <CurrencyInput
              id="prior-ny-agi"
              label={`${plan.year - 1} NY AGI`}
              hint="Form IT-201 Line 33"
              value={plan.profile.priorYearNyAgi}
              onChange={(v) =>
                onChangePlan((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, priorYearNyAgi: v },
                }))
              }
            />
          </div>
        </section>
      </div>
    </div>
  );
}
