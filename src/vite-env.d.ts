/// <reference types="vite/client" />

import type {
  FileActionResult,
  SaveResult,
  StorageInfo,
  UpdateStatus,
} from '../../electron/preload';

declare global {
  interface Window {
    taxApp?: {
      loadData: () => Promise<unknown | null>;
      saveData: (payload: unknown) => Promise<SaveResult>;
      getStorageInfo: () => Promise<StorageInfo>;
      exportBackup: (payload: unknown) => Promise<FileActionResult>;
      importBackup: () => Promise<FileActionResult>;
      exportCsv: (csvContent: string, defaultName: string) => Promise<FileActionResult>;
      exportPdf: (defaultName: string) => Promise<FileActionResult>;
      getUpdateStatus: () => Promise<UpdateStatus>;
      checkForUpdates: () => Promise<UpdateStatus>;
      downloadUpdate: () => Promise<UpdateStatus>;
      installUpdateNow: () => Promise<{ ok: boolean }>;
      onUpdateStatus: (callback: (status: UpdateStatus) => void) => () => void;
    };
  }
}

export {};
