import type { AppData } from '../types/tax';
import type { UpdateStatus } from '../../electron/preload';
import { createInitialAppData } from '../engine/defaults';
import { migrateAppData } from './migrate';

export type { UpdateStatus };

const BROWSER_STORAGE_KEY = 'family-tax-planner-offline-v1';

export interface StorageStatus {
  mode: 'electron' | 'browser';
  dataPath: string;
  backupCount: number;
  offlineEnforced: boolean;
  appVersion: string;
}

export function isElectronEnvironment(): boolean {
  return typeof window !== 'undefined' && Boolean(window.taxApp);
}

export async function loadAppData(): Promise<AppData> {
  if (window.taxApp) {
    const loaded = await window.taxApp.loadData();
    const migrated = migrateAppData(loaded);
    if (migrated) {
      return migrated;
    }
    const fresh = createInitialAppData();
    await window.taxApp.saveData(fresh);
    return fresh;
  }

  try {
    const raw = window.localStorage.getItem(BROWSER_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      const migrated = migrateAppData(parsed);
      if (migrated) {
        return migrated;
      }
    }
  } catch {
    // Fall back to fresh initial data
  }
  return createInitialAppData();
}

export async function saveAppData(data: AppData): Promise<{ ok: boolean; error?: string }> {
  if (window.taxApp) {
    return window.taxApp.saveData(data);
  }
  try {
    window.localStorage.setItem(BROWSER_STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unable to save locally.' };
  }
}

export async function getStorageStatus(): Promise<StorageStatus> {
  if (window.taxApp) {
    const info = await window.taxApp.getStorageInfo();
    return {
      mode: 'electron',
      dataPath: info.dataPath,
      backupCount: info.backupCount,
      offlineEnforced: info.offlineEnforced,
      appVersion: info.appVersion,
    };
  }
  return {
    mode: 'browser',
    dataPath: 'Local browser storage (preview mode)',
    backupCount: 0,
    offlineEnforced: true,
    appVersion: '1.1.0',
  };
}

export async function getUpdateStatus(): Promise<UpdateStatus> {
  if (window.taxApp) {
    return window.taxApp.getUpdateStatus();
  }
  return {
    state: 'unsupported',
    currentVersion: '1.1.0',
    canAutoUpdate: false,
    message: 'Auto-updates are active inside the installed Windows desktop app.',
  };
}

export async function checkForUpdates(): Promise<UpdateStatus> {
  if (window.taxApp) {
    return window.taxApp.checkForUpdates();
  }
  return getUpdateStatus();
}

export async function downloadAppUpdate(): Promise<UpdateStatus> {
  if (window.taxApp) {
    return window.taxApp.downloadUpdate();
  }
  return getUpdateStatus();
}

export async function installAppUpdate(): Promise<{ ok: boolean }> {
  if (window.taxApp) {
    return window.taxApp.installUpdateNow();
  }
  return { ok: false };
}

export function subscribeUpdateStatus(callback: (status: UpdateStatus) => void): () => void {
  if (window.taxApp) {
    return window.taxApp.onUpdateStatus(callback);
  }
  return () => {};
}

export async function exportBackupFile(
  data: AppData
): Promise<{ ok: boolean; canceled?: boolean; message?: string }> {
  if (window.taxApp) {
    const res = await window.taxApp.exportBackup(data);
    if (res.canceled) return { ok: false, canceled: true };
    if (!res.ok) return { ok: false, message: res.error || 'Backup export failed.' };
    return { ok: true, message: `Backup saved to ${res.filePath}` };
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Family-Tax-Plan-Backup-${stamp}.taxbackup`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return { ok: true, message: `Backup downloaded as Family-Tax-Plan-Backup-${stamp}.taxbackup` };
}

export async function importBackupFile(): Promise<{
  ok: boolean;
  canceled?: boolean;
  data?: AppData;
  message?: string;
}> {
  if (window.taxApp) {
    const res = await window.taxApp.importBackup();
    if (res.canceled) return { ok: false, canceled: true };
    const migrated = res.ok ? migrateAppData(res.data) : null;
    if (!migrated) {
      return { ok: false, message: res.error || 'Invalid backup file.' };
    }
    return { ok: true, data: migrated, message: `Restored from ${res.filePath}` };
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.taxbackup,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve({ ok: false, canceled: true });
        return;
      }
      try {
        const text = await file.text();
        const parsed: unknown = JSON.parse(text);
        const migrated = migrateAppData(parsed);
        if (!migrated) {
          resolve({ ok: false, message: 'That file does not look like a Family Tax Planner backup.' });
          return;
        }
        resolve({ ok: true, data: migrated, message: `Restored from ${file.name}` });
      } catch {
        resolve({ ok: false, message: 'Could not read that backup file.' });
      }
    };
    input.click();
  });
}

export async function exportCsvFile(
  csvContent: string,
  defaultName: string
): Promise<{ ok: boolean; canceled?: boolean; message?: string }> {
  if (window.taxApp) {
    const res = await window.taxApp.exportCsv(csvContent, defaultName);
    if (res.canceled) return { ok: false, canceled: true };
    if (!res.ok) return { ok: false, message: res.error || 'CSV export failed.' };
    return { ok: true, message: `Summary exported to ${res.filePath}` };
  }

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = defaultName.endsWith('.csv') ? defaultName : `${defaultName}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return { ok: true, message: `Summary downloaded as ${link.download}` };
}

export async function exportGuidePdf(
  defaultName: string
): Promise<{ ok: boolean; canceled?: boolean; message?: string }> {
  if (window.taxApp) {
    const res = await window.taxApp.exportPdf(defaultName);
    if (res.canceled) return { ok: false, canceled: true };
    if (!res.ok) return { ok: false, message: res.error || 'PDF export failed.' };
    return { ok: true, message: `Family Guide PDF saved to ${res.filePath}` };
  }
  window.print();
  return { ok: true, message: 'Opened Print / Save as PDF dialog.' };
}
