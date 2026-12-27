import { useState } from 'react';
import { Copy, FileDown, Plus, Printer, ShieldAlert, Trash2 } from 'lucide-react';
import type {
  AccountDirectoryEntry,
  TaxCalculationResult,
  TaxYearPlan,
} from '../types/tax';
import { buildStrategySummaryLines } from '../engine/narrative';
import { formatCurrency, formatPercent, generateId } from '../utils/format';

interface FamilyGuideViewProps {
  plan: TaxYearPlan;
  calc: TaxCalculationResult;
  directory: AccountDirectoryEntry[];
  onChangeDirectory: (next: AccountDirectoryEntry[]) => void;
  onExportPdf: () => void;
  onNotify: (msg: string) => void;
}

type GuideTab = 'strategy' | 'math' | 'checklist' | 'directory';

export function FamilyGuideView({
  plan,
  calc,
  directory,
  onChangeDirectory,
  onExportPdf,
  onNotify,
}: FamilyGuideViewProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>('strategy');
  const summaryLines = buildStrategySummaryLines(plan, calc);
  const s1 = plan.profile.spouse1Name.trim() || 'Spouse 1';
  const s2 = plan.profile.spouse2Name.trim() || 'Spouse 2';

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Copied ${label} to clipboard.`);
    } catch {
      onNotify(`Copy manually: ${text}`);
    }
  };

  const updateRow = (id: string, patch: Partial<AccountDirectoryEntry>) => {
    onChangeDirectory(directory.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    onChangeDirectory([
      ...directory,
      {
        id: generateId('dir'),
        institution: '',
        accountName: '',
        owner: '',
        bucket: 'Bucket 1',
        frequency: '',
        notes: '',
      },
    ]);
  };

  const removeRow = (id: string) => {
    onChangeDirectory(directory.filter((r) => r.id !== id));
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">How It Works & Family Continuity Guide</h1>
          <p className="page-subtitle">
            A plain-English record explaining our {plan.year} tax strategy, exact line-by-line math, quarterly steps,
            and accounts — written so anyone in the family can pick this up anytime.
          </p>
        </div>
        <div className="header-actions no-print">
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            Print
          </button>
          <button type="button" className="btn btn-primary" onClick={onExportPdf}>
            <FileDown size={16} aria-hidden="true" />
            Save Printable Guide (PDF)
          </button>
        </div>
      </header>

      <div className="print-only" style={{ marginBottom: '1rem', fontSize: '0.85rem', color: '#444' }}>
        Generated locally from Family Tax Planner · Tax Year {plan.year} · Last updated {plan.lastUpdated} ·
        Offline desktop document (no passwords or SSNs stored).
      </div>

      {/* Accessible Underline Tablist */}
      <div className="tablist no-print" role="tablist" aria-label="Family Guide sections">
        {(
          [
            ['strategy', 'Two-Bucket Strategy'],
            ['math', 'Step-by-Step Math Audit'],
            ['checklist', 'Quarterly Action Checklist'],
            ['directory', 'Account Directory'],
          ] as Array<[GuideTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            id={`guide-tab-${id}`}
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Panel 1: Strategy */}
      <div
        role="tabpanel"
        aria-labelledby="guide-tab-strategy"
        hidden={activeTab !== 'strategy'}
      >
        <section className="card">
          <div className="guide-section">
            <h2>1. Our Live {plan.year} Summary</h2>
            <div className="guide-prose">
              {summaryLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          </div>

          <div className="guide-section">
            <h2>2. Why We Think in Two Buckets</h2>
            <div className="split-2">
              <div className="card-subtle">
                <h3 className="card-title">Bucket 1 · Predictable / Automatic Income</h3>
                <p className="field-hint spacer-top" style={{ fontSize: '0.9rem' }}>
                  Includes monthly pensions, bank interest, CD interest, brokerage dividends (earned whether or not
                  cash is withdrawn), future Social Security, and future RMDs.
                </p>
                <p className="field-hint spacer-top" style={{ fontSize: '0.9rem' }}>
                  We estimate Bucket 1 at the start of the year and pay its taxes smoothly across four quarterly
                  estimated payments to IRS Direct Pay and NY Online Services — minus the small fixed federal
                  withholding already coming off the pensions.
                </p>
              </div>
              <div className="card-subtle">
                <h3 className="card-title">Bucket 2 · Elective IRA Withdrawals</h3>
                <p className="field-hint spacer-top" style={{ fontSize: '0.9rem' }}>
                  Extra money pulled out of Traditional IRAs only when needed to cover expenses above Bucket 1.
                  Because we don&apos;t know the total at the start of the year, each withdrawal can{' '}
                  <strong>pay its own taxes</strong> via withholding right on the brokerage screen.
                </p>
                <p className="field-hint spacer-top" style={{ fontSize: '0.9rem' }}>
                  If you intentionally withhold less (for example, planning to cover the rest out of December
                  dividends with your January Q4 payment), just enter your actual gross and withholding under{' '}
                  <strong>Bucket 2 on Income &amp; Deductions</strong> — the remaining balance automatically flows into
                  your upcoming quarters. Bonus: IRS and NY treat IRA withholding as paid evenly across all four
                  quarters!
                </p>
              </div>
            </div>
          </div>

          <div className="guide-section">
            <h2>3. Key Rules Built Into This Plan</h2>
            <ul className="step-list">
              <li>
                <strong>New York $20,000 Pension Exclusion:</strong> Each spouse excludes up to{' '}
                {formatCurrency(plan.rules.nyPensionExclusionPerSpouse)} of qualifying private pension income from New
                York State &amp; City taxes. (Federal still taxes 100%, and IRA withdrawals are taxed separately.)
              </li>
              <li>
                <strong>One Combined NY/NYC Payment Form:</strong> State and City are filed together on Form IT-2105
                (and reconciled on Form IT-201), but NY Online Services asks you to split the payment into the State
                box and City box — this app always shows both exact figures.
              </li>
              <li>
                <strong>Avoiding Underpayment Penalties (Safe Harbor):</strong> To avoid penalties, total withholding
                plus timely quarterly payments only need to reach the smaller of{' '}
                <strong>90% of {plan.year} tax</strong> or{' '}
                <strong>
                  {formatPercent(calc.fedSafeHarbor.priorYearThresholdPct, 0)} of {plan.year - 1} tax
                </strong>{' '}
                (110% if prior-year AGI exceeded $150,000).
              </li>
              <li>
                <strong>Small One-Off Items & Capital Losses:</strong> Any occasional deferred payouts, life
                insurance gains, or stock sales/losses are entered in Bucket 1C as actuals so year-end matches the
                real tax return closely.
              </li>
              <li>
                <strong>2027 Federal Scholarship Tax Credit (SGO, § 25F):</strong> Dollar-for-dollar Federal credit
                up to <strong>$1,700 per spouse</strong> ({formatCurrency(plan.rules.fedSgoCreditCap)} joint) for cash
                gifts to an approved Scholarship Granting Organization (NY&apos;s approved list is scheduled for
                publication on or before Feb 15, 2027). Make <strong>two separate designated gifts (one per
                spouse)</strong>, save each SGO&apos;s unique donor number for <strong>Form 8525</strong>, and do{' '}
                <strong>not</strong> also count that gift under Charitable Donations.
              </li>
            </ul>
          </div>
        </section>
      </div>

      {/* Panel 2: Math Audit */}
      <div
        role="tabpanel"
        aria-labelledby="guide-tab-math"
        hidden={activeTab !== 'math'}
      >
        <section className="card">
          <div className="guide-section">
            <h2>Step-by-Step Math Audit ({plan.year})</h2>
            <p className="field-hint spacer-bottom">
              Exact line-by-line calculation using the live numbers currently saved in this app.
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Calculation Line</th>
                    <th>Rule / Explanation</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Pensions (Gross)</td>
                    <td className="field-hint">Bucket 1A</td>
                    <td className="num">{formatCurrency(calc.pensionGross)}</td>
                  </tr>
                  <tr>
                    <td>Social Security (Taxable Federal)</td>
                    <td className="field-hint">Gross {formatCurrency(calc.socialSecurityGross)} (IRS Pub. 915)</td>
                    <td className="num">{formatCurrency(calc.socialSecurityTaxableFed)}</td>
                  </tr>
                  <tr>
                    <td>RMDs (Gross)</td>
                    <td className="field-hint">Bucket 1A future required withdrawals</td>
                    <td className="num">{formatCurrency(calc.rmdGross)}</td>
                  </tr>
                  <tr>
                    <td>Dividends, CDs & Bank Interest</td>
                    <td className="field-hint">
                      {plan.options.advancedInvestmentMode
                        ? `Taxable Fed (excl. ${formatCurrency(calc.investmentMuniExempt)} muni)`
                        : 'Simple mode: treated as ordinary income'}
                    </td>
                    <td className="num">{formatCurrency(calc.investmentTaxableFed)}</td>
                  </tr>
                  <tr>
                    <td>Other / Deferred Comp + Capital Gains/Loss</td>
                    <td className="field-hint">
                      Other {formatCurrency(calc.otherOrdinaryTotal)} · Cap G/L {formatCurrency(calc.capitalGainLossOnReturn)}
                      {calc.capitalLossCarryforwardOut > 0 ? ` (${formatCurrency(calc.capitalLossCarryforwardOut)} carryforward)` : ''}
                    </td>
                    <td className="num">
                      {formatCurrency(calc.otherOrdinaryTotal + calc.capitalGainLossOnReturn)}
                    </td>
                  </tr>
                  <tr>
                    <td>Elective IRA Withdrawals</td>
                    <td className="field-hint">Bucket 2 recorded withdrawals</td>
                    <td className="num">{formatCurrency(calc.bucket2IraGross)}</td>
                  </tr>
                  <tr style={{ fontWeight: 700, background: 'var(--bg-subtle)' }}>
                    <td>= Federal Adjusted Gross Income (AGI)</td>
                    <td className="field-hint">Starting point for Fed & NY</td>
                    <td className="num">{formatCurrency(calc.federalAgi)}</td>
                  </tr>
                  <tr>
                    <td>− NY Subtractions (Pension Excl., SS, Treasury)</td>
                    <td className="field-hint">
                      {s1}: {formatCurrency(calc.nySpouse1PensionExcluded)} ·{' '}
                      {s2}: {formatCurrency(calc.nySpouse2PensionExcluded)}
                    </td>
                    <td className="num">−{formatCurrency(calc.nyTotalSubtractions)}</td>
                  </tr>
                  <tr>
                    <td>− NY Standard Deduction</td>
                    <td className="field-hint">Married Filing Jointly</td>
                    <td className="num">−{formatCurrency(calc.nyDeductionUsed)}</td>
                  </tr>
                  <tr style={{ fontWeight: 700 }}>
                    <td>= New York Taxable Income</td>
                    <td className="field-hint">NYAGI: {formatCurrency(calc.nyAgi)}</td>
                    <td className="num">{formatCurrency(calc.nyTaxableIncome)}</td>
                  </tr>
                  <tr>
                    <td>NYS Tax (Progressive + Recapture − Credits)</td>
                    <td className="field-hint">
                      Base {formatCurrency(calc.nysBaseProgressiveTax)} + Recapture{' '}
                      {formatCurrency(calc.nysRecaptureTax)} − Credits {formatCurrency(calc.nyCreditsApplied)}
                    </td>
                    <td className="num">{formatCurrency(calc.nysTax)}</td>
                  </tr>
                  {plan.profile.nycResident && (
                    <tr>
                      <td>NYC Resident Tax</td>
                      <td className="field-hint">3.078% to 3.876% brackets</td>
                      <td className="num">{formatCurrency(calc.nycTax)}</td>
                    </tr>
                  )}
                  <tr>
                    <td>− Federal Deduction ({calc.deductionMethodUsed.toUpperCase()})</td>
                    <td className="field-hint">
                      SALT used: {formatCurrency(calc.saltDeductible)} (cap {formatCurrency(calc.effectiveSaltCap)}) ·
                      Charity: {formatCurrency(calc.charitableDeductible)}
                      {calc.obbbaSeniorBonusDeduction > 0 ? ` · Senior bonus: ${formatCurrency(calc.obbbaSeniorBonusDeduction)}` : ''}
                    </td>
                    <td className="num">−{formatCurrency(calc.fedDeductionUsed)}</td>
                  </tr>
                  <tr style={{ fontWeight: 700 }}>
                    <td>= Federal Taxable Income</td>
                    <td className="field-hint">
                      Ord: {formatCurrency(calc.fedOrdinaryTaxableIncome)} · Pref: {formatCurrency(calc.fedPreferentialIncome)}
                    </td>
                    <td className="num">{formatCurrency(calc.fedTaxableIncome)}</td>
                  </tr>
                  <tr>
                    <td>Federal Tax Before Credits</td>
                    <td className="field-hint">
                      Ord {formatCurrency(calc.fedOrdinaryTax)} + Pref {formatCurrency(calc.fedPreferentialTax)} + NIIT{' '}
                      {formatCurrency(calc.niitTax)}
                    </td>
                    <td className="num">{formatCurrency(calc.fedTaxBeforeCredits)}</td>
                  </tr>
                  <tr>
                    <td>− Federal Tax Credits (SGO §25F + Other)</td>
                    <td className="field-hint">
                      SGO {formatCurrency(calc.fedSgoCreditApplied)} · Other {formatCurrency(calc.fedOtherCreditsApplied)}
                    </td>
                    <td className="num">−{formatCurrency(calc.fedTotalCreditsApplied)}</td>
                  </tr>
                  <tr style={{ fontWeight: 700 }}>
                    <td>= Total Federal Tax</td>
                    <td className="field-hint">Net Federal liability after nonrefundable credits</td>
                    <td className="num">{formatCurrency(calc.fedTotalTax)}</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2}>GRAND TOTAL TAX ({plan.year} Federal + NYS{plan.profile.nycResident ? ' + NYC' : ''})</td>
                    <td className="num">{formatCurrency(calc.totalTaxAllJurisdictions)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div className="split-2">
            <div>
              <h3 className="card-title spacer-bottom">Federal Ordinary Bracket Slices</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Rate</th>
                    <th className="num">Income in Slice</th>
                    <th className="num">Tax</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.fedBracketBreakdown.map((s) => (
                    <tr key={s.rate}>
                      <td>{formatPercent(s.rate, 0)}</td>
                      <td className="num">{formatCurrency(s.taxableAmount)}</td>
                      <td className="num">{formatCurrency(s.taxAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h3 className="card-title spacer-bottom">NYS Progressive Bracket Slices</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Rate</th>
                    <th className="num">Income in Slice</th>
                    <th className="num">Tax</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.nysBracketBreakdown.map((s) => (
                    <tr key={s.rate}>
                      <td>{formatPercent(s.rate, 2)}</td>
                      <td className="num">{formatCurrency(s.taxableAmount)}</td>
                      <td className="num">{formatCurrency(s.taxAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {calc.nyRecaptureActiveLabel && (
                <p className="field-hint spacer-top">
                  Active NYS Recapture: {calc.nyRecaptureActiveLabel} (+{formatCurrency(calc.nysRecaptureTax)})
                </p>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Panel 3: Quarterly Action Checklist */}
      <div
        role="tabpanel"
        aria-labelledby="guide-tab-checklist"
        hidden={activeTab !== 'checklist'}
      >
        <section className="card">
          <div className="guide-section">
            <h2>Every Quarter (Due April 15, June 15, September 15, and January 15)</h2>
            <p className="field-hint">
              This app never connects to the internet. When it&apos;s time to pay, copy the official website address
              below into your web browser yourself.
            </p>
          </div>

          <div className="guide-section">
            <h3>Step A · Pay Federal Estimated Tax (IRS Direct Pay)</h3>
            <div className="flex-row spacer-top spacer-bottom">
              <span className="mono card-subtle" style={{ padding: '0.35rem 0.65rem' }}>
                https://www.irs.gov/payments/direct-pay
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm no-print"
                onClick={() => void copyText('https://www.irs.gov/payments/direct-pay', 'IRS Direct Pay URL')}
              >
                <Copy size={14} aria-hidden="true" />
                Copy Address
              </button>
            </div>
            <ol className="step-list">
              <li>Click <strong>Make a Payment</strong> → Reason: <strong>Estimated Tax</strong>.</li>
              <li>Apply payment to: <strong>1040ES</strong> · Tax Period: <strong>{plan.year}</strong>.</li>
              <li>Enter the primary spouse&apos;s name/info listed first on Form 1040.</li>
              <li>Enter the recommended Federal amount from the <strong>Overview</strong> tab and submit.</li>
              <li>Check &quot;Mark Federal payment as paid&quot; in this app, save the confirmation number, and save the PDF receipt in your tax folder.</li>
            </ol>
          </div>

          <div className="guide-section">
            <h3>Step B · Pay NY State & City Estimated Tax (Combined Form IT-2105)</h3>
            <div className="flex-row spacer-top spacer-bottom">
              <span className="mono card-subtle" style={{ padding: '0.35rem 0.65rem' }}>
                https://www.tax.ny.gov/pay/ind/pay_estimated_tax.htm
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm no-print"
                onClick={() =>
                  void copyText('https://www.tax.ny.gov/pay/ind/pay_estimated_tax.htm', 'NY Tax URL')
                }
              >
                <Copy size={14} aria-hidden="true" />
                Copy Address
              </button>
            </div>
            <ol className="step-list">
              <li>Log into your NY.gov Online Services account and choose <strong>Estimated Tax (IT-2105)</strong>.</li>
              <li>Select tax year <strong>{plan.year}</strong>.</li>
              <li>
                Enter the <strong>NYS Box</strong> amount and the <strong>NYC Box</strong> amount separately, using
                the split shown on each Quarter card on the Overview tab.
              </li>
              <li>Submit the combined payment, record the amounts &amp; confirmation number in this app, and save the PDF receipt in your tax folder.</li>
            </ol>
          </div>

          <div className="guide-section">
            <h3>Step C · Whenever Taking an Elective IRA Withdrawal</h3>
            <ol className="step-list">
              <li>Open the <strong>IRA Withdrawal Calculator</strong> tab in this app.</li>
              <li>Enter the net cash amount you want deposited into your bank (e.g., $120,000).</li>
              <li>Check the <strong>Brokerage Withdrawal Order Ticket</strong> on the right (including the whole-percent shortcut).</li>
              <li>Enter that Gross Withdrawal, Federal Withholding, and NY State + City Withholding on your brokerage&apos;s withdrawal screen.</li>
              <li>
                Record the actual gross withdrawal and actual Federal &amp; NY withholdings you chose under{' '}
                <strong>Bucket 2 on the Income &amp; Deductions tab</strong> (or click &quot;Copy to Income &amp;
                Deductions&quot; from the calculator and adjust any field).
              </li>
            </ol>
          </div>
        </section>
      </div>

      {/* Panel 4: Account Directory */}
      <div
        role="tabpanel"
        aria-labelledby="guide-tab-directory"
        hidden={activeTab !== 'directory'}
      >
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Family Account Directory & Notes</h2>
              <p className="card-desc">
                A high-level map of where each income stream and tax payment lives, for easy family reference.
              </p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm no-print" onClick={addRow}>
              <Plus size={14} aria-hidden="true" />
              Add Row
            </button>
          </div>

          <div className="banner banner-amber">
            <div className="banner-content">
              <ShieldAlert size={18} aria-hidden="true" />
              <span>
                <strong>Privacy Reminder:</strong> Never enter passwords, PINs, full account numbers, or Social
                Security numbers in this table. Keep only general labels and notes.
              </span>
            </div>
          </div>

          <div className="ledger-list">
            {directory.map((row) => (
              <div key={row.id} className="ledger-row-card">
                <div className="ledger-row-top">
                  <div className="ledger-row-fields">
                    <div className="field span-2">
                      <label htmlFor={`dir-inst-${row.id}`}>Institution</label>
                      <input
                        id={`dir-inst-${row.id}`}
                        type="text"
                        className="input"
                        placeholder="Sample: Bank or Brokerage Name"
                        value={row.institution}
                        onChange={(e) => updateRow(row.id, { institution: e.target.value })}
                      />
                    </div>
                    <div className="field span-2">
                      <label htmlFor={`dir-acct-${row.id}`}>Account / Purpose</label>
                      <input
                        id={`dir-acct-${row.id}`}
                        type="text"
                        className="input"
                        placeholder="Sample: Checking & Savings or IRA"
                        value={row.accountName}
                        onChange={(e) => updateRow(row.id, { accountName: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`dir-owner-${row.id}`}>Owner</label>
                      <input
                        id={`dir-owner-${row.id}`}
                        type="text"
                        className="input"
                        placeholder="Sample: Joint"
                        value={row.owner}
                        onChange={(e) => updateRow(row.id, { owner: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`dir-bucket-${row.id}`}>Bucket</label>
                      <select
                        id={`dir-bucket-${row.id}`}
                        className="select"
                        value={row.bucket}
                        onChange={(e) =>
                          updateRow(row.id, {
                            bucket: e.target.value as AccountDirectoryEntry['bucket'],
                          })
                        }
                      >
                        <option value="Bucket 1">Bucket 1</option>
                        <option value="Bucket 2">Bucket 2</option>
                        <option value="Tax Payments">Tax Payments</option>
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor={`dir-freq-${row.id}`}>Frequency</label>
                      <input
                        id={`dir-freq-${row.id}`}
                        type="text"
                        className="input"
                        placeholder="Sample: Monthly / Quarterly"
                        value={row.frequency}
                        onChange={(e) => updateRow(row.id, { frequency: e.target.value })}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm no-print"
                    aria-label={`Remove ${row.accountName || 'directory row'}`}
                    onClick={() => removeRow(row.id)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Remove
                  </button>
                </div>
                <div className="field">
                  <label htmlFor={`dir-notes-${row.id}`}>Notes</label>
                  <input
                    id={`dir-notes-${row.id}`}
                    type="text"
                    className="input"
                    placeholder="Sample: High-level note (no passwords or account numbers)"
                    value={row.notes}
                    onChange={(e) => updateRow(row.id, { notes: e.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
