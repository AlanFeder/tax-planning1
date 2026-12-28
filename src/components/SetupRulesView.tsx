import { useState } from 'react';
import {
  CalendarPlus,
  Download,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { TaxBracket, TaxCalculationResult, TaxYearPlan } from '../types/tax';
import type { StorageStatus, UpdateStatus } from '../storage/persistence';
import { getOfficialRulesForYear } from '../engine/defaults';
import { CurrencyInput } from './CurrencyInput';
import { ConfirmDialog } from './ConfirmDialog';

interface SetupRulesViewProps {
  plan: TaxYearPlan;
  calc: TaxCalculationResult;
  storageStatus: StorageStatus;
  updateStatus: UpdateStatus;
  availableYears: number[];
  onChangePlan: (updater: (prev: TaxYearPlan) => TaxYearPlan) => void;
  onAddYear: (year: number) => void;
  onRolloverYear: () => void;
  onResetBlank: () => void;
  onLoadSample: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
  onExportCsv: () => void;
  onCheckUpdates: () => void;
  onDownloadUpdate: () => void;
  onInstallUpdate: () => void;
  onNotify: (msg: string) => void;
}

function BracketEditorTable({
  title,
  brackets,
  onChange,
}: {
  title: string;
  brackets: TaxBracket[];
  onChange: (next: TaxBracket[]) => void;
}) {
  const updateBracket = (index: number, patch: Partial<TaxBracket>) => {
    onChange(brackets.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  };

  return (
    <div className="spacer-bottom">
      <h3 className="card-title spacer-bottom">{title}</h3>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Bracket</th>
              <th className="num">Taxable Income Up To</th>
              <th className="num">Rate (%)</th>
            </tr>
          </thead>
          <tbody>
            {brackets.map((b, idx) => (
              <tr key={idx}>
                <td>Tier {idx + 1}</td>
                <td className="num" style={{ maxWidth: '12rem' }}>
                  {b.upTo === null ? (
                    <span className="muted">No upper limit</span>
                  ) : (
                    <CurrencyInput
                      id={`br-${title.replace(/\s+/g, '-')}-${idx}`}
                      ariaLabel={`${title} tier ${idx + 1} upper threshold`}
                      value={b.upTo}
                      onChange={(v) => updateBracket(idx, { upTo: v })}
                    />
                  )}
                </td>
                <td className="num" style={{ maxWidth: '7rem' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="input numeric"
                    aria-label={`${title} tier ${idx + 1} rate percent`}
                    value={String(Math.round(b.rate * 100000) / 1000)}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      if (Number.isFinite(num) && num >= 0 && num <= 100) {
                        updateBracket(idx, { rate: num / 100 });
                      }
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SetupRulesView({
  plan,
  calc,
  storageStatus,
  updateStatus,
  availableYears,
  onChangePlan,
  onAddYear,
  onRolloverYear,
  onResetBlank,
  onLoadSample,
  onExportBackup,
  onImportBackup,
  onExportCsv,
  onCheckUpdates,
  onDownloadUpdate,
  onInstallUpdate,
  onNotify,
}: SetupRulesViewProps) {
  const [confirmState, setConfirmState] = useState<
    null | 'reset_rules' | 'rollover' | 'blank' | 'sample'
  >(null);

  const officialForYear = getOfficialRulesForYear(plan.year);
  const effectiveTemplateYear = plan.rulesTemplateYear ?? officialForYear.templateYear;
  const rulesLabel = plan.rulesCustomized
    ? 'Custom Edited Rules'
    : officialForYear.isOfficialExact && effectiveTemplateYear === plan.year
      ? `Official ${plan.year} Rules`
      : `Placeholder (${effectiveTemplateYear} Rules)`;
  const rulesBadgeClass = plan.rulesCustomized
    ? 'badge-amber'
    : officialForYear.isOfficialExact && effectiveTemplateYear === plan.year
      ? 'badge-green'
      : 'badge-neutral';

  const updateRule = <K extends keyof TaxYearPlan['rules']>(
    key: K,
    val: TaxYearPlan['rules'][K]
  ) => {
    onChangePlan((prev) => ({
      ...prev,
      rulesCustomized: true,
      rules: { ...prev.rules, [key]: val },
    }));
  };

  const handleConfirm = () => {
    if (confirmState === 'reset_rules') {
      const targetYearLabel = officialForYear.isOfficialExact
        ? `${plan.year}`
        : `${officialForYear.templateYear} baseline for ${plan.year}`;
      onChangePlan((prev) => ({
        ...prev,
        rules: officialForYear.rules,
        rulesTemplateYear: officialForYear.templateYear,
        rulesCustomized: false,
      }));
      onNotify(`Reset tax brackets and deductions to official ${targetYearLabel} defaults.`);
    } else if (confirmState === 'rollover') {
      onRolloverYear();
    } else if (confirmState === 'blank') {
      onResetBlank();
    } else if (confirmState === 'sample') {
      onLoadSample();
    }
    setConfirmState(null);
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Setup, Tax Rules & Backups</h1>
          <p className="page-subtitle">
            One-time setup for household details, spreadsheet-matching options, editable tax tables (no code or JSON
            files needed), and offline backup tools.
          </p>
        </div>
      </header>

      {/* Household Profile */}
      <section className="card" aria-labelledby="profile-heading">
        <h2 id="profile-heading" className="card-title spacer-bottom">
          Household Profile ({plan.year} · Married Filing Jointly)
        </h2>
        <div className="form-grid spacer-bottom">
          <div className="field">
            <label htmlFor="sp1-name">Spouse 1 Display Name</label>
            <input
              id="sp1-name"
              type="text"
              className="input"
              placeholder="Sample: Spouse 1"
              value={plan.profile.spouse1Name}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, spouse1Name: e.target.value },
                }))
              }
            />
          </div>
          <div className="field">
            <label htmlFor="sp2-name">Spouse 2 Display Name</label>
            <input
              id="sp2-name"
              type="text"
              className="input"
              placeholder="Sample: Spouse 2"
              value={plan.profile.spouse2Name}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, spouse2Name: e.target.value },
                }))
              }
            />
          </div>
        </div>

        <div className="flex-row" style={{ gap: '1.5rem' }}>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={plan.profile.spouse1Age65Plus}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, spouse1Age65Plus: e.target.checked },
                }))
              }
            />
            <span>{plan.profile.spouse1Name.trim() || 'Spouse 1'} is 65 or older in {plan.year}</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={plan.profile.spouse2Age65Plus}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, spouse2Age65Plus: e.target.checked },
                }))
              }
            />
            <span>{plan.profile.spouse2Name.trim() || 'Spouse 2'} is 65 or older in {plan.year}</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={plan.profile.nycResident}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, nycResident: e.target.checked },
                }))
              }
            />
            <span>New York City Resident (include NYC tax)</span>
          </label>
        </div>
      </section>

      {/* Engine Accuracy Mode & Spreadsheet-Matching Toggles */}
      <section className="card" aria-labelledby="engine-toggles-heading">
        <div className="card-header">
          <div>
            <h2 id="engine-toggles-heading" className="card-title">
              Calculation Depth & Spreadsheet-Matching Options
            </h2>
            <p className="card-desc">
              By default, daily entry stays simple (treating dividends & interest as ordinary income). Toggle any rule
              below to match your spreadsheet or turn on full investment precision.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={plan.options.advancedInvestmentMode}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  options: { ...prev.options, advancedInvestmentMode: e.target.checked },
                }))
              }
            />
            <span>
              <strong>Advanced Investment Mode:</strong> Split Qualified Dividends (0%/15%/20%), US Treasury interest
              (NY exempt), and municipal bond interest (Fed exempt).
            </span>
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              disabled={!plan.options.advancedInvestmentMode}
              checked={plan.options.advancedInvestmentMode && plan.options.enableNiit}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  options: { ...prev.options, enableNiit: e.target.checked },
                }))
              }
            />
            <span className={!plan.options.advancedInvestmentMode ? 'muted' : ''}>
              <strong>3.8% Net Investment Income Tax (NIIT):</strong> Applies over $250,000 MAGI (requires Advanced
              Investment Mode).
            </span>
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={plan.options.enableSaltPhaseout}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  options: { ...prev.options, enableSaltPhaseout: e.target.checked },
                }))
              }
            />
            <span>
              <strong>{plan.year} OBBBA SALT Cap Phaseout:</strong> Phase down the{' '}
              {formatCurrencySimple(plan.rules.saltCap)} state/local tax cap by{' '}
              {Math.round(plan.rules.saltPhaseoutRate * 100)}% of MAGI over{' '}
              {formatCurrencySimple(plan.rules.saltPhaseoutStart)} (floor{' '}
              {formatCurrencySimple(plan.rules.saltFloor)}).
            </span>
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={plan.options.enableCharityFloor}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  options: { ...prev.options, enableCharityFloor: e.target.checked },
                }))
              }
            />
            <span>
              <strong>0.5% AGI Charitable Deduction Floor:</strong> Only charitable donations exceeding 0.5% of Federal
              AGI count toward itemizing.
            </span>
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={plan.options.enableNyRecapture}
              onChange={(e) =>
                onChangePlan((prev) => ({
                  ...prev,
                  options: { ...prev.options, enableNyRecapture: e.target.checked },
                }))
              }
            />
            <span>
              <strong>New York Tax Benefit Recapture (Form IT-201):</strong> Include NY&apos;s supplemental recapture
              for higher incomes (e.g., flat 6.85% above $373,200 NYAGI).
            </span>
          </label>

          <div className="form-grid card-subtle spacer-top">
            <div className="field">
              <label htmlFor="fed-ded-mode">Federal Deduction Calculation</label>
              <select
                id="fed-ded-mode"
                className="select"
                value={plan.options.federalDeductionMode}
                onChange={(e) =>
                  onChangePlan((prev) => ({
                    ...prev,
                    options: {
                      ...prev.options,
                      federalDeductionMode: e.target.value as 'auto' | 'fixed',
                    },
                  }))
                }
              >
                <option value="auto">Automatic (higher of Standard or Itemized)</option>
                <option value="fixed">Fixed manual override (match spreadsheet)</option>
              </select>
            </div>
            {plan.options.federalDeductionMode === 'fixed' && (
              <CurrencyInput
                id="fed-ded-override"
                label="Manual Federal Deduction Amount"
                value={plan.options.federalDeductionOverride}
                onChange={(v) =>
                  onChangePlan((prev) => ({
                    ...prev,
                    options: { ...prev.options, federalDeductionOverride: v },
                  }))
                }
              />
            )}

            <div className="field">
              <label htmlFor="salt-mode">State/City Tax Used for Federal SALT</label>
              <select
                id="salt-mode"
                className="select"
                value={plan.options.saltInputMode}
                onChange={(e) =>
                  onChangePlan((prev) => ({
                    ...prev,
                    options: {
                      ...prev.options,
                      saltInputMode: e.target.value as 'auto_from_ny' | 'manual',
                    },
                  }))
                }
              >
                <option value="auto_from_ny">Auto-use calculated {plan.year} NY + NYC tax</option>
                <option value="manual">Manual state/city tax paid figure</option>
              </select>
            </div>
            {plan.options.saltInputMode === 'manual' && (
              <CurrencyInput
                id="salt-manual"
                label="Manual State & City Tax Paid"
                value={plan.options.manualSaltPaid}
                onChange={(v) =>
                  onChangePlan((prev) => ({
                    ...prev,
                    options: { ...prev.options, manualSaltPaid: v },
                  }))
                }
              />
            )}
          </div>
        </div>
      </section>

      {/* Editable Tax Year Tables */}
      <details className="clean-details">
        <summary>
          Edit {plan.year} Tax Brackets &amp; Statutory Constants (Advanced / Future Years){' '}
          <span className={`badge ${rulesBadgeClass}`} style={{ marginInlineStart: '0.5rem' }}>
            {rulesLabel}
          </span>
        </summary>

        <div className="flex-between spacer-bottom">
          <p className="field-hint" style={{ maxWidth: '46rem' }}>
            Pre-loaded with official <strong>2026</strong> (IRS Rev. Proc. 2025-32) and <strong>2027</strong> (IRS
            Rev. Proc. 2026-35, OBBBA, NYS Tax Law § 601, NYC) rates. Future years (2028+) start from the latest
            official brackets and automatically upgrade when you install a newer app version — unless you customize
            them manually here.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setConfirmState('reset_rules')}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Reset to Official {officialForYear.isOfficialExact ? plan.year : officialForYear.templateYear} Defaults
          </button>
        </div>

        <div className="form-grid spacer-bottom">
          <CurrencyInput
            id="rule-fed-std"
            label="Federal Standard Deduction"
            value={plan.rules.fedStandardDeduction}
            onChange={(v) => updateRule('fedStandardDeduction', v)}
          />
          <CurrencyInput
            id="rule-fed-sr"
            label="Federal Age 65+ Addition (Each)"
            value={plan.rules.fedSeniorAdditional}
            onChange={(v) => updateRule('fedSeniorAdditional', v)}
          />
          <CurrencyInput
            id="rule-salt-cap"
            label="Federal SALT Cap"
            value={plan.rules.saltCap}
            onChange={(v) => updateRule('saltCap', v)}
          />
          <CurrencyInput
            id="rule-salt-start"
            label="SALT Phaseout Start MAGI"
            value={plan.rules.saltPhaseoutStart}
            onChange={(v) => updateRule('saltPhaseoutStart', v)}
          />
          <CurrencyInput
            id="rule-ny-std"
            label="NY Standard Deduction"
            value={plan.rules.nyStandardDeduction}
            onChange={(v) => updateRule('nyStandardDeduction', v)}
          />
          <CurrencyInput
            id="rule-ny-pen"
            label="NY Pension Exclusion (Per Spouse)"
            value={plan.rules.nyPensionExclusionPerSpouse}
            onChange={(v) => updateRule('nyPensionExclusionPerSpouse', v)}
          />
          <CurrencyInput
            id="rule-sgo-cap"
            label="Federal SGO Credit Cap (MFJ)"
            value={plan.rules.fedSgoCreditCap}
            onChange={(v) => updateRule('fedSgoCreditCap', v)}
          />
        </div>

        <div className="split-2">
          <BracketEditorTable
            title="Federal Ordinary Brackets (MFJ)"
            brackets={plan.rules.fedOrdinaryBrackets}
            onChange={(next) => updateRule('fedOrdinaryBrackets', next)}
          />
          <div>
            <BracketEditorTable
              title="New York State Brackets (MFJ)"
              brackets={plan.rules.nysBrackets}
              onChange={(next) => updateRule('nysBrackets', next)}
            />
            <BracketEditorTable
              title="New York City Brackets (MFJ)"
              brackets={plan.rules.nycBrackets}
              onChange={(next) => updateRule('nycBrackets', next)}
            />
          </div>
        </div>
      </details>

      {/* App Version & Read-Only Software Updates */}
      <section className="card" aria-labelledby="updates-heading">
        <div className="card-header">
          <div>
            <h2 id="updates-heading" className="card-title flex-row">
              <RefreshCw size={18} aria-hidden="true" />
              App Version &amp; Software Updates
            </h2>
            <p className="card-desc">
              Read-only updates download directly from GitHub Releases (GET/HEAD only). Your tax numbers are never
              transmitted and stay intact when upgrading.
            </p>
          </div>
          <span className="badge badge-green">v{updateStatus.currentVersion}</span>
        </div>

        <div className="card-subtle spacer-bottom">
          <div className="field-hint">
            <strong>Status:</strong> {updateStatus.message}
          </div>
        </div>

        <div className="flex-row">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={updateStatus.state === 'checking' || updateStatus.state === 'downloading'}
            onClick={onCheckUpdates}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {updateStatus.state === 'checking' ? 'Checking…' : 'Check for Updates'}
          </button>
          {updateStatus.state === 'available' && (
            <button type="button" className="btn btn-primary" onClick={onDownloadUpdate}>
              <Download size={15} aria-hidden="true" />
              Download v{updateStatus.availableVersion}
            </button>
          )}
          {updateStatus.state === 'downloaded' && (
            <button type="button" className="btn btn-primary" onClick={onInstallUpdate}>
              Restart &amp; Install v{updateStatus.availableVersion}
            </button>
          )}
        </div>
      </section>

      {/* Local Data, Backups, CSV, & Year Rollover */}
      <section className="card" aria-labelledby="data-heading">
        <div className="card-header">
          <div>
            <h2 id="data-heading" className="card-title flex-row">
              <ShieldCheck size={20} aria-hidden="true" />
              Local Tax Data, Backups &amp; Year Rollover
            </h2>
            <p className="card-desc">
              Your tax data lives solely on this computer — zero cloud accounts, zero telemetry, zero raw JSON files to
              edit.
            </p>
          </div>
          <span className="badge badge-green">Tax Data: 100% Local · Updates: Read-Only</span>
        </div>

        <div className="card-subtle spacer-bottom">
          <div className="field-hint">
            <strong>Auto-Save Location:</strong> <span className="mono">{storageStatus.dataPath}</span>
          </div>
          <div className="field-hint spacer-top">
            <strong>Automatic Daily Snapshots:</strong>{' '}
            {storageStatus.mode === 'electron'
              ? `${storageStatus.backupCount} local backup file(s) kept automatically (rolling 20 days + pre-update safety snapshots).`
              : 'Active inside packaged Windows desktop app.'}
          </div>
        </div>

        <div className="flex-row spacer-bottom">
          <button type="button" className="btn btn-primary" onClick={onExportBackup}>
            <Download size={16} aria-hidden="true" />
            Save Backup File (.taxbackup)
          </button>
          <button type="button" className="btn btn-secondary" onClick={onImportBackup}>
            <Upload size={16} aria-hidden="true" />
            Restore from Backup
          </button>
          <button type="button" className="btn btn-secondary" onClick={onExportCsv}>
            <FileSpreadsheet size={16} aria-hidden="true" />
            Export Summary CSV
          </button>
        </div>

        <div
          className="flex-row"
          style={{ paddingTop: '0.85rem', borderTop: '1px solid var(--border-stone)' }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setConfirmState('rollover')}
          >
            <CalendarPlus size={16} aria-hidden="true" />
            Start {plan.year + 1} Tax Year (Rollover)
          </button>
          {!availableYears.includes(2026) && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onAddYear(2026)}
            >
              <CalendarPlus size={16} aria-hidden="true" />
              Add 2026 Validation Year
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setConfirmState('sample')}
          >
            Load Sample {plan.year} Numbers
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setConfirmState('blank')}
          >
            Start Blank for {plan.year}
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmState !== null}
        title={
          confirmState === 'reset_rules'
            ? `Reset tax rules to official ${officialForYear.isOfficialExact ? plan.year : officialForYear.templateYear} defaults?`
            : confirmState === 'rollover'
              ? `Create ${plan.year + 1} tax plan?`
              : confirmState === 'sample'
                ? `Load illustrative sample ${plan.year} numbers?`
                : `Clear ${plan.year} entries and start blank?`
        }
        description={
          confirmState === 'reset_rules'
            ? `Your entered income and payments stay untouched. Only the tax bracket tables and statutory deductions reset to ${officialForYear.isOfficialExact ? plan.year : officialForYear.templateYear} defaults.`
            : confirmState === 'rollover'
              ? `Your ${plan.year} plan stays saved in the year selector. We will copy steady pensions, accounts, and carry over ${plan.year}'s projected tax (${formatCurrencySimple(calc.fedTotalTax)} Fed / ${formatCurrencySimple(calc.nyTotalTax)} NY) as Safe Harbor baselines for ${plan.year + 1}.`
              : confirmState === 'sample'
                ? 'This replaces the current year with illustrative example numbers matching the discussion. Save a backup first if you have real figures entered.'
                : 'This clears all income, deductions, IRA withdrawals, and payment checkmarks for the current year so you can enter your real figures from scratch.'
        }
        confirmLabel={
          confirmState === 'reset_rules'
            ? 'Reset Rules'
            : confirmState === 'rollover'
              ? `Create ${plan.year + 1} Plan`
              : confirmState === 'sample'
                ? 'Load Sample'
                : 'Clear & Start Blank'
        }
        destructive={confirmState === 'blank' || confirmState === 'sample'}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

function formatCurrencySimple(v: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(v);
}
