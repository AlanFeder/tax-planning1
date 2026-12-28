import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Check,
  Download,
  Landmark,
  LayoutDashboard,
  Lock,
  Plus,
  RefreshCw,
  Settings,
  Wallet,
} from 'lucide-react';
import type {
  AccountDirectoryEntry,
  AppData,
  Bucket2Withdrawal,
  QuarterlyPaymentRecord,
  TaxYearPlan,
} from './types/tax';
import { calculateTaxPlan } from './engine/calculator';
import {
  createBlankPlan,
  createQuarterlySchedule,
  createSample2027Plan,
  createValidationYearCopy,
  getOfficialRulesForYear,
  rolloverToNextYear,
  stripUneditedLegacySampleDirectoryRows,
} from './engine/defaults';
import { exportTaxPlanToCsv } from './engine/narrative';
import {
  checkForUpdates,
  downloadAppUpdate,
  exportBackupFile,
  exportCsvFile,
  exportGuidePdf,
  getStorageStatus,
  getUpdateStatus,
  importBackupFile,
  installAppUpdate,
  loadAppData,
  saveAppData,
  subscribeUpdateStatus,
  type StorageStatus,
  type UpdateStatus,
} from './storage/persistence';
import { todayIsoDate } from './utils/format';
import { ConfirmDialog } from './components/ConfirmDialog';
import { OverviewView } from './components/OverviewView';
import { IncomeDeductionsView } from './components/IncomeDeductionsView';
import { IraPlannerView } from './components/IraPlannerView';
import { FamilyGuideView } from './components/FamilyGuideView';
import { SetupRulesView } from './components/SetupRulesView';

type ViewId = 'overview' | 'income' | 'ira' | 'guide' | 'setup';

export default function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [storageStatus, setStorageStatus] = useState<StorageStatus>({
    mode: 'browser',
    dataPath: 'Loading local storage...',
    backupCount: 0,
    offlineEnforced: true,
    appVersion: '1.3.1',
  });
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({
    state: 'idle',
    currentVersion: '1.3.1',
    canAutoUpdate: false,
    message: 'Ready to check for updates.',
  });
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [pendingAddYear, setPendingAddYear] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 4000);
  }, []);

  // Load saved local data & subscribe to read-only auto-updater events
  useEffect(() => {
    let mounted = true;
    void (async () => {
      const [loaded, status, upStatus] = await Promise.all([
        loadAppData(),
        getStorageStatus(),
        getUpdateStatus(),
      ]);
      if (!mounted) return;
      setData(loaded);
      setStorageStatus(status);
      setUpdateStatus(upStatus);
    })();
    const unsub = subscribeUpdateStatus((next) => {
      if (!mounted) return;
      setUpdateStatus(next);
      if (next.state === 'available' || next.state === 'downloaded') {
        setUpdateBannerDismissed(false);
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // Apply text scale class to body (respecting OS text scale meta tag on html/:root)
  useEffect(() => {
    if (!data) return;
    document.body.classList.toggle('text-scale-large', data.textScale === 'large');
  }, [data?.textScale]);

  // Schedule auto-save whenever data changes after initial load
  const skipFirstSaveRef = useRef(true);
  useEffect(() => {
    if (!data) return;
    if (skipFirstSaveRef.current) {
      skipFirstSaveRef.current = false;
      return;
    }
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void (async () => {
        const res = await saveAppData(data);
        setSaveState(res.ok ? 'saved' : 'error');
        if (res.ok) {
          const refreshed = await getStorageStatus();
          setStorageStatus(refreshed);
        }
      })();
    }, 350);
  }, [data]);

  const activePlan = useMemo<TaxYearPlan | null>(() => {
    if (!data) return null;
    return data.years[data.activeYear] ?? Object.values(data.years)[0] ?? null;
  }, [data]);

  const calc = useMemo(() => {
    if (!activePlan) return null;
    return calculateTaxPlan(activePlan);
  }, [activePlan]);

  const updateActivePlan = useCallback((updater: (prev: TaxYearPlan) => TaxYearPlan) => {
    setData((prev) => {
      if (!prev) return prev;
      const current = prev.years[prev.activeYear];
      if (!current) return prev;
      const updated: TaxYearPlan = {
        ...updater(current),
        lastUpdated: todayIsoDate(),
      };
      return {
        ...prev,
        years: {
          ...prev.years,
          [prev.activeYear]: updated,
        },
      };
    });
  }, []);

  const handleUpdateQuarter = useCallback(
    (quarter: 1 | 2 | 3 | 4, patch: Partial<QuarterlyPaymentRecord>) => {
      updateActivePlan((prev) => ({
        ...prev,
        quarterlyPayments: prev.quarterlyPayments.map((qp) =>
          qp.quarter === quarter ? { ...qp, ...patch } : qp
        ),
      }));
    },
    [updateActivePlan]
  );

  const handleBatchUpdateQuarters = useCallback(
    (updater: (prev: QuarterlyPaymentRecord[]) => QuarterlyPaymentRecord[]) => {
      updateActivePlan((prev) => ({
        ...prev,
        quarterlyPayments: updater(prev.quarterlyPayments),
      }));
    },
    [updateActivePlan]
  );

  const handleAddWithdrawal = useCallback(
    (entry: Bucket2Withdrawal) => {
      updateActivePlan((prev) => ({
        ...prev,
        bucket2Withdrawals: [...prev.bucket2Withdrawals, entry],
      }));
    },
    [updateActivePlan]
  );

  const handleAddValidationYear = useCallback(
    (year: number) => {
      if (!data) return;
      if (data.years[year]) {
        setData((prev) => (prev ? { ...prev, activeYear: year } : prev));
        setActiveView('overview');
        notify(`Switched to ${year} tax year.`);
        return;
      }
      if (activePlan && calc && calc.federalAgi > 0 && !activePlan.isSampleData) {
        setPendingAddYear(year);
        return;
      }
      const blank = createBlankPlan(year);
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          activeYear: year,
          years: {
            ...prev.years,
            [year]: blank,
          },
        };
      });
      setActiveView('overview');
      notify(`Created ${year} validation plan (official ${year} rules loaded).`);
    },
    [activePlan, calc, data, notify]
  );

  const handleCreateYearFromModal = useCallback(
    (mode: 'copy' | 'blank') => {
      if (pendingAddYear === null || !activePlan) {
        setPendingAddYear(null);
        return;
      }
      const targetYear = pendingAddYear;
      const newPlan =
        mode === 'copy'
          ? createValidationYearCopy(activePlan, targetYear)
          : createBlankPlan(targetYear);
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          activeYear: targetYear,
          years: {
            ...prev.years,
            [targetYear]: newPlan,
          },
        };
      });
      setPendingAddYear(null);
      setActiveView('overview');
      notify(
        mode === 'copy'
          ? `Copied your ${activePlan.year} entries to ${targetYear} under official ${targetYear} rules.`
          : `Created blank ${targetYear} validation plan (official ${targetYear} rules loaded).`
      );
    },
    [activePlan, notify, pendingAddYear]
  );

  const handleChangeDirectory = useCallback((next: AccountDirectoryEntry[]) => {
    setData((prev) => (prev ? { ...prev, accountDirectory: next } : prev));
  }, []);

  const handleRolloverYear = useCallback(() => {
    if (!activePlan || !calc) return;
    const nextPlan = rolloverToNextYear(
      activePlan,
      calc.fedTotalTax,
      calc.federalAgi,
      calc.nyTotalTax,
      calc.nyAgi,
      calc.capitalLossCarryforwardOut
    );
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        activeYear: nextPlan.year,
        years: {
          ...prev.years,
          [nextPlan.year]: nextPlan,
        },
      };
    });
    setActiveView('overview');
    notify(`Created ${nextPlan.year} tax plan with ${activePlan.year} Safe Harbor figures.`);
  }, [activePlan, calc, notify]);

  const handleResetBlank = useCallback(() => {
    if (!activePlan) return;
    const yearToReset = activePlan.year;
    setData((prev) => {
      if (!prev) return prev;
      const blank: TaxYearPlan = {
        ...createBlankPlan(prev.activeYear),
        lastUpdated: todayIsoDate(),
      };
      return {
        ...prev,
        years: {
          ...prev.years,
          [prev.activeYear]: blank,
        },
        accountDirectory: stripUneditedLegacySampleDirectoryRows(prev.accountDirectory),
      };
    });
    notify(`Cleared entries for ${yearToReset}. Ready for your real numbers.`);
  }, [activePlan, notify]);

  const handleLoadSample = useCallback(() => {
    if (!activePlan) return;
    const official = getOfficialRulesForYear(activePlan.year);
    const sample: TaxYearPlan = {
      ...createSample2027Plan(),
      year: activePlan.year,
      rules: official.rules,
      rulesTemplateYear: official.templateYear,
      rulesCustomized: false,
      quarterlyPayments: createQuarterlySchedule(activePlan.year),
    };
    updateActivePlan(() => sample);
    notify(`Loaded illustrative sample numbers for ${activePlan.year}.`);
  }, [activePlan, updateActivePlan, notify]);

  const handleExportBackup = useCallback(async () => {
    if (!data) return;
    const res = await exportBackupFile(data);
    if (!res.canceled && res.message) {
      notify(res.message);
    }
  }, [data, notify]);

  const handleImportBackup = useCallback(async () => {
    const res = await importBackupFile();
    if (!res.canceled) {
      if (res.ok && res.data) {
        setData(res.data);
        setActiveView('overview');
      }
      if (res.message) notify(res.message);
    }
  }, [notify]);

  const handleExportCsv = useCallback(async () => {
    if (!activePlan || !calc) return;
    const csv = exportTaxPlanToCsv(activePlan, calc);
    const res = await exportCsvFile(csv, `Family-Tax-Summary-${activePlan.year}.csv`);
    if (!res.canceled && res.message) {
      notify(res.message);
    }
  }, [activePlan, calc, notify]);

  const handleExportPdf = useCallback(async () => {
    if (!activePlan) return;
    const res = await exportGuidePdf(`Family-Tax-Guide-${activePlan.year}.pdf`);
    if (!res.canceled && res.message) {
      notify(res.message);
    }
  }, [activePlan, notify]);

  const handleCheckUpdates = useCallback(async () => {
    const next = await checkForUpdates();
    setUpdateStatus(next);
    if (next.state === 'available' || next.state === 'downloaded') {
      setUpdateBannerDismissed(false);
    } else if (next.message) {
      notify(next.message);
    }
  }, [notify]);

  const handleDownloadUpdate = useCallback(async () => {
    const next = await downloadAppUpdate();
    setUpdateStatus(next);
  }, []);

  const handleInstallUpdate = useCallback(async () => {
    if (data) {
      await saveAppData(data);
    }
    await installAppUpdate();
  }, [data]);

  if (!data || !activePlan || !calc) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--ink-secondary)' }}>
        Opening your local tax plan…
      </div>
    );
  }

  const availableYears = Object.keys(data.years)
    .map(Number)
    .sort((a, b) => b - a);

  const navItems: Array<{ id: ViewId; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview & Quarters', icon: LayoutDashboard },
    { id: 'income', label: 'Income & Deductions', icon: Wallet },
    { id: 'ira', label: 'IRA Withdrawal Calc', icon: Calculator },
    { id: 'guide', label: 'How It Works & Guide', icon: BookOpen },
    { id: 'setup', label: 'Setup & Tax Rules', icon: Settings },
  ];

  const showUpdateBanner =
    !updateBannerDismissed &&
    (updateStatus.state === 'available' ||
      updateStatus.state === 'downloading' ||
      updateStatus.state === 'downloaded');

  return (
    <div className="app-shell">
      <aside className="sidebar no-print" aria-label="Primary navigation">
        <div className="brand-block">
          <div className="brand-mark" aria-hidden="true">
            <Landmark size={20} />
          </div>
          <div>
            <div className="brand-title">Family Tax Planner</div>
            <div className="brand-sub">Federal · NYS · NYC</div>
          </div>
        </div>

        <div className="year-switcher">
          <label htmlFor="active-year-select">Tax Year</label>
          <select
            id="active-year-select"
            value={data.activeYear}
            onChange={(e) =>
              setData((prev) => (prev ? { ...prev, activeYear: Number(e.target.value) } : prev))
            }
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>

        {!availableYears.includes(2026) && (
          <button
            type="button"
            className="btn btn-secondary btn-sm sidebar-add-year-btn"
            onClick={() => handleAddValidationYear(2026)}
          >
            <Plus size={14} aria-hidden="true" />
            Add 2026 (Test Year)
          </button>
        )}

        <nav className="nav-list">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className="nav-item"
              aria-current={activeView === id ? 'page' : undefined}
              onClick={() => setActiveView(id)}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="offline-pill">
            <Lock size={14} aria-hidden="true" />
            <span>Data 100% Local · This PC Only</span>
          </div>

          <div className="text-scale-toggle">
            <span>Text Size</span>
            <div className="scale-btn-group" role="group" aria-label="Text size">
              <button
                type="button"
                className="scale-btn"
                aria-pressed={data.textScale === 'standard'}
                onClick={() => setData((prev) => (prev ? { ...prev, textScale: 'standard' } : prev))}
              >
                Normal
              </button>
              <button
                type="button"
                className="scale-btn"
                aria-pressed={data.textScale === 'large'}
                onClick={() => setData((prev) => (prev ? { ...prev, textScale: 'large' } : prev))}
              >
                Larger
              </button>
            </div>
          </div>

          <div className="save-status" role="status" aria-live="polite">
            <Check size={13} aria-hidden="true" />
            <span>
              {saveState === 'saving'
                ? 'Saving locally…'
                : saveState === 'error'
                  ? 'Save error — export backup'
                  : `Saved locally · v${storageStatus.appVersion}`}
            </span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        {showUpdateBanner && (
          <div
            className={`banner no-print ${
              updateStatus.state === 'downloaded' ? 'banner-green' : 'banner-info'
            }`}
            role="status"
          >
            <div className="banner-content">
              {updateStatus.state === 'downloading' ? (
                <RefreshCw size={18} aria-hidden="true" />
              ) : (
                <Download size={18} aria-hidden="true" />
              )}
              <div>
                {updateStatus.state === 'available' && (
                  <>
                    <strong>Update Available (v{updateStatus.availableVersion}):</strong> Click to
                    download and update safely. Your saved tax data stays completely untouched.
                  </>
                )}
                {updateStatus.state === 'downloading' && (
                  <>
                    <strong>Downloading update v{updateStatus.availableVersion}…</strong>{' '}
                    {updateStatus.progressPercent ?? 0}%
                  </>
                )}
                {updateStatus.state === 'downloaded' && (
                  <>
                    <strong>Version {updateStatus.availableVersion} is ready to install!</strong> A
                    safety backup of your tax plan will be created automatically before restarting.
                  </>
                )}
              </div>
            </div>
            <div className="flex-row" style={{ flexWrap: 'nowrap' }}>
              {updateStatus.state === 'available' && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => void handleDownloadUpdate()}
                  >
                    Download Update
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setUpdateBannerDismissed(true)}
                  >
                    Later
                  </button>
                </>
              )}
              {updateStatus.state === 'downloaded' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void handleInstallUpdate()}
                >
                  Restart &amp; Install Update
                </button>
              )}
            </div>
          </div>
        )}

        {activeView === 'overview' && (
          <OverviewView
            plan={activePlan}
            calc={calc}
            onUpdateQuarter={handleUpdateQuarter}
            onBatchUpdateQuarters={handleBatchUpdateQuarters}
            onNavigate={(view) => setActiveView(view)}
            onDismissSampleBanner={() =>
              updateActivePlan((prev) => ({ ...prev, isSampleData: false }))
            }
            onResetBlank={handleResetBlank}
          />
        )}

        {activeView === 'income' && (
          <IncomeDeductionsView
            plan={activePlan}
            calc={calc}
            onChangePlan={updateActivePlan}
            onNavigate={(view) => setActiveView(view)}
          />
        )}

        {activeView === 'ira' && (
          <IraPlannerView
            plan={activePlan}
            calc={calc}
            onAddWithdrawal={handleAddWithdrawal}
            onNavigate={(view) => setActiveView(view)}
            onNotify={notify}
          />
        )}

        {activeView === 'guide' && (
          <FamilyGuideView
            plan={activePlan}
            calc={calc}
            directory={data.accountDirectory}
            onChangeDirectory={handleChangeDirectory}
            onExportPdf={() => void handleExportPdf()}
            onNotify={notify}
          />
        )}

        {activeView === 'setup' && (
          <SetupRulesView
            plan={activePlan}
            calc={calc}
            storageStatus={storageStatus}
            updateStatus={updateStatus}
            availableYears={availableYears}
            onChangePlan={updateActivePlan}
            onAddYear={handleAddValidationYear}
            onRolloverYear={handleRolloverYear}
            onResetBlank={handleResetBlank}
            onLoadSample={handleLoadSample}
            onExportBackup={() => void handleExportBackup()}
            onImportBackup={() => void handleImportBackup()}
            onExportCsv={() => void handleExportCsv()}
            onCheckUpdates={() => void handleCheckUpdates()}
            onDownloadUpdate={() => void handleDownloadUpdate()}
            onInstallUpdate={() => void handleInstallUpdate()}
            onNotify={notify}
          />
        )}
      </main>

      <ConfirmDialog
        open={pendingAddYear !== null}
        title={`Add ${pendingAddYear ?? ''} Tax Year`}
        description={`You already have numbers entered in ${activePlan.year}. Copy those entries into ${pendingAddYear ?? ''} (with official ${pendingAddYear ?? ''} tax brackets & rules) so you don't have to re-type them, or start ${pendingAddYear ?? ''} blank at $0?`}
        confirmLabel={`Copy My Numbers to ${pendingAddYear ?? ''}`}
        secondaryLabel={`Start ${pendingAddYear ?? ''} Blank ($0)`}
        cancelLabel="Cancel"
        onConfirm={() => handleCreateYearFromModal('copy')}
        onSecondary={() => handleCreateYearFromModal('blank')}
        onCancel={() => setPendingAddYear(null)}
      />

      {toastMsg && (
        <div className="toast no-print" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
