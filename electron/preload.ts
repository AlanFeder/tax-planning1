import { contextBridge, ipcRenderer } from 'electron';

export interface StorageInfo {
  dataPath: string;
  backupCount: number;
  isPackaged: boolean;
  offlineEnforced: boolean;
  platform: string;
  appVersion: string;
}

export interface SaveResult {
  ok: boolean;
  savedAt?: string;
  error?: string;
}

export interface FileActionResult<T = unknown> {
  ok: boolean;
  canceled: boolean;
  filePath?: string;
  data?: T;
  error?: string;
}

export type UpdateState =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'unsupported'
  | 'error';

export interface UpdateStatus {
  state: UpdateState;
  currentVersion: string;
  availableVersion?: string;
  progressPercent?: number;
  message: string;
  canAutoUpdate: boolean;
}

contextBridge.exposeInMainWorld('taxApp', {
  loadData: (): Promise<unknown | null> => ipcRenderer.invoke('storage:load'),
  saveData: (payload: unknown): Promise<SaveResult> => ipcRenderer.invoke('storage:save', payload),
  getStorageInfo: (): Promise<StorageInfo> => ipcRenderer.invoke('storage:info'),
  exportBackup: (payload: unknown): Promise<FileActionResult> =>
    ipcRenderer.invoke('file:exportBackup', payload),
  importBackup: (): Promise<FileActionResult> => ipcRenderer.invoke('file:importBackup'),
  exportCsv: (csvContent: string, defaultName: string): Promise<FileActionResult> =>
    ipcRenderer.invoke('file:exportCsv', csvContent, defaultName),
  exportPdf: (defaultName: string): Promise<FileActionResult> =>
    ipcRenderer.invoke('file:exportPdf', defaultName),
  getUpdateStatus: (): Promise<UpdateStatus> => ipcRenderer.invoke('updater:getStatus'),
  checkForUpdates: (): Promise<UpdateStatus> => ipcRenderer.invoke('updater:check'),
  downloadUpdate: (): Promise<UpdateStatus> => ipcRenderer.invoke('updater:download'),
  installUpdateNow: (): Promise<{ ok: boolean }> => ipcRenderer.invoke('updater:install'),
  onUpdateStatus: (callback: (status: UpdateStatus) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: UpdateStatus) => {
      callback(status);
    };
    ipcRenderer.on('updater:status', listener);
    return () => {
      ipcRenderer.removeListener('updater:status', listener);
    };
  },
});
