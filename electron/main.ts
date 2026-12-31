import { app, BrowserWindow, dialog, ipcMain, session } from 'electron';
import { autoUpdater } from 'electron-updater';
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

const DATA_FILENAME = 'family-tax-planner.dat';
const BACKUP_DIRNAME = 'backups';
const UPDATER_LOG_FILENAME = 'updater.log';
const MAX_UPDATER_LOG_BYTES = 256 * 1024;
const MAX_DAILY_BACKUPS = 20;
const RENDERER_PARTITION = 'persist:tax-renderer';

function formatLogMessage(value: unknown): string {
  if (value instanceof Error) {
    return value.stack || value.message;
  }
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function appendUpdaterLog(level: 'INFO' | 'WARN' | 'ERROR', message: unknown): void {
  try {
    const userDataDir = app.getPath('userData');
    if (!existsSync(userDataDir)) {
      mkdirSync(userDataDir, { recursive: true });
    }
    const logPath = path.join(userDataDir, UPDATER_LOG_FILENAME);
    if (existsSync(logPath) && statSync(logPath).size > MAX_UPDATER_LOG_BYTES) {
      writeFileSync(logPath, '', 'utf8');
    }
    const line = `[${new Date().toISOString()}] [${level}] ${formatLogMessage(message)}\n`;
    appendFileSync(logPath, line, 'utf8');
  } catch {
    // Non-fatal: never block startup or updates on local log writes
  }
}

type UpdateState =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'unsupported'
  | 'error';

interface UpdateStatusPayload {
  state: UpdateState;
  currentVersion: string;
  availableVersion?: string;
  progressPercent?: number;
  message: string;
  canAutoUpdate: boolean;
}

const isPortable = Boolean(process.env.PORTABLE_EXECUTABLE_DIR);
const canAutoUpdate = app.isPackaged && !isPortable;

let mainWindow: BrowserWindow | null = null;
let updateStatus: UpdateStatusPayload = {
  state: canAutoUpdate ? 'idle' : 'unsupported',
  currentVersion: app.getVersion(),
  canAutoUpdate,
  message: canAutoUpdate
    ? 'Ready to check for read-only updates from GitHub Releases.'
    : isPortable
      ? 'Auto-updates require installing with Setup.exe (Portable mode cannot self-update).'
      : 'Auto-updates are active inside the installed Windows app.',
};

function setUpdateStatus(next: Partial<UpdateStatusPayload>): UpdateStatusPayload {
  updateStatus = {
    ...updateStatus,
    ...next,
    currentVersion: app.getVersion(),
    canAutoUpdate,
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', updateStatus);
  }
  return updateStatus;
}

function getDataPath(): string {
  return path.join(app.getPath('userData'), DATA_FILENAME);
}

function getBackupDir(): string {
  const dir = path.join(app.getPath('userData'), BACKUP_DIRNAME);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function isValidAppDataObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.version === 'number' &&
    typeof obj.activeYear === 'number' &&
    obj.years !== null &&
    typeof obj.years === 'object'
  );
}

function saveDailyBackup(serialized: string): void {
  try {
    const dir = getBackupDir();
    const stamp = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const backupFile = path.join(dir, `backup-${stamp}.taxbackup`);
    const tmp = `${backupFile}.tmp`;
    writeFileSync(tmp, serialized, 'utf8');
    renameSync(tmp, backupFile);

    const files = readdirSync(dir)
      .filter((f) => f.startsWith('backup-') && f.endsWith('.taxbackup'))
      .sort()
      .reverse();
    for (const stale of files.slice(MAX_DAILY_BACKUPS)) {
      try {
        unlinkSync(path.join(dir, stale));
      } catch {
        // Ignore cleanup failures on locked files
      }
    }
  } catch {
    // Non-fatal: primary save already succeeded
  }
}

function savePreUpdateSafetyBackup(): void {
  try {
    const dataPath = getDataPath();
    if (!existsSync(dataPath)) return;
    const dir = getBackupDir();
    const stamp = new Date().toISOString().slice(0, 10);
    const dest = path.join(dir, `pre-update-v${app.getVersion()}-${stamp}.taxbackup`);
    copyFileSync(dataPath, dest);
  } catch {
    // Non-fatal: proceed with upgrade
  }
}

function countBackups(): number {
  try {
    const dir = getBackupDir();
    return readdirSync(dir).filter((f) => f.endsWith('.taxbackup')).length;
  } catch {
    return 0;
  }
}

/**
 * Dual-Session Privacy Firewall:
 * 1. Renderer session (`persist:tax-renderer`): 100% network-blocked. Only local file://,
 *    devtools://, chrome-extension://, data:, and blob: URLs are permitted. Tax data entered
 *    in the UI can NEVER be transmitted over the internet.
 * 2. Default session (used by Electron's main-process autoUpdater): strictly read-only
 *    GET/HEAD requests to GitHub Releases for AlanFeder/tax-planning1 and GitHub's release
 *    asset CDNs. All POST/PUT/PATCH/DELETE methods and all other hosts are cancelled.
 */
function isAllowedUpdateRequest(rawUrl: string, method: string): boolean {
  const upperMethod = (method || '').toUpperCase();
  if (upperMethod !== 'GET' && upperMethod !== 'HEAD') {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.toLowerCase();

  if (host === 'github.com' && pathname.startsWith('/alanfeder/tax-planning1/')) {
    return true;
  }
  if (host === 'api.github.com' && pathname.startsWith('/repos/alanfeder/tax-planning1/')) {
    return true;
  }
  if (
    host === 'objects.githubusercontent.com' ||
    host === 'release-assets.githubusercontent.com' ||
    host === 'github-releases.githubusercontent.com'
  ) {
    return true;
  }
  return false;
}

function enforceDualSessionPrivacyFirewall(rendererSession: Electron.Session): void {
  // 1. Complete air-gap for the UI renderer session
  rendererSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url || '';
    const allowed =
      url.startsWith('file://') ||
      url.startsWith('devtools://') ||
      url.startsWith('chrome-extension://') ||
      url.startsWith('data:') ||
      url.startsWith('blob:');
    callback({ cancel: !allowed });
  });

  // 2. Read-only GitHub Releases allowlist for the main-process updater session
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url || '';
    if (
      url.startsWith('file://') ||
      url.startsWith('devtools://') ||
      url.startsWith('data:') ||
      url.startsWith('blob:')
    ) {
      callback({ cancel: false });
      return;
    }
    const allowed = isAllowedUpdateRequest(url, details.method);
    callback({ cancel: !allowed });
  });
}

function setupAutoUpdater(): void {
  autoUpdater.logger = {
    info: (msg?: unknown) => appendUpdaterLog('INFO', msg),
    warn: (msg?: unknown) => appendUpdaterLog('WARN', msg),
    error: (msg?: unknown) => appendUpdaterLog('ERROR', msg),
    debug: () => {
      // Keep local log concise
    },
  };
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('checking-for-update', () => {
    setUpdateStatus({
      state: 'checking',
      message: 'Checking GitHub Releases for a newer version…',
    });
  });

  autoUpdater.on('update-available', (info) => {
    setUpdateStatus({
      state: 'available',
      availableVersion: info.version,
      progressPercent: 0,
      message: `Update available: v${info.version}. Your saved tax data will remain untouched.`,
    });
  });

  autoUpdater.on('update-not-available', () => {
    setUpdateStatus({
      state: 'not-available',
      availableVersion: undefined,
      progressPercent: undefined,
      message: `You are up to date (v${app.getVersion()}).`,
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    const pct = Math.max(0, Math.min(100, Math.round(progress.percent || 0)));
    setUpdateStatus({
      state: 'downloading',
      progressPercent: pct,
      message: `Downloading update v${updateStatus.availableVersion ?? ''}… ${pct}%`,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    setUpdateStatus({
      state: 'downloaded',
      availableVersion: info.version,
      progressPercent: 100,
      message: `Version v${info.version} is ready to install. A safety backup will be saved automatically.`,
    });
  });

  autoUpdater.on('error', (err) => {
    setUpdateStatus({
      state: 'error',
      progressPercent: undefined,
      message: `Could not check for updates right now (${err?.message || 'offline or unavailable'}). Your app still works offline.`,
    });
  });
}

function createWindow(): void {
  const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
  const rendererSession = session.fromPartition(RENDERER_PARTITION);

  if (!isDev) {
    enforceDualSessionPrivacyFirewall(rendererSession);
  }

  mainWindow = new BrowserWindow({
    width: 1340,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    title: 'Family Tax Planner',
    backgroundColor: '#F8F7F4',
    autoHideMenuBar: true,
    webPreferences: {
      partition: RENDERER_PARTITION,
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  // Never open external URLs or popups from inside the app
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (
      isDev &&
      process.env.VITE_DEV_SERVER_URL &&
      targetUrl.startsWith(process.env.VITE_DEV_SERVER_URL)
    ) {
      return;
    }
    if (!targetUrl.startsWith('file://')) {
      event.preventDefault();
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (canAutoUpdate) {
      setTimeout(() => {
        autoUpdater.checkForUpdates().catch(() => {
          // Suppress silent startup errors when working offline
          setUpdateStatus({
            state: 'idle',
            message: 'Offline or update server unreachable. You can check manually anytime.',
          });
        });
      }, 4000);
    }
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('storage:load', () => {
    const filePath = getDataPath();
    if (!existsSync(filePath)) {
      return null;
    }
    try {
      const raw = readFileSync(filePath, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      return isValidAppDataObject(parsed) ? parsed : null;
    } catch {
      return null;
    }
  });

  ipcMain.handle('storage:save', (_event, payload: unknown) => {
    if (!isValidAppDataObject(payload)) {
      return { ok: false, error: 'Invalid tax data format.' };
    }
    try {
      const filePath = getDataPath();
      const parent = path.dirname(filePath);
      if (!existsSync(parent)) mkdirSync(parent, { recursive: true });
      const serialized = JSON.stringify(payload, null, 2);
      const tmpPath = `${filePath}.tmp`;
      writeFileSync(tmpPath, serialized, 'utf8');
      renameSync(tmpPath, filePath);
      saveDailyBackup(serialized);
      return { ok: true, savedAt: new Date().toISOString() };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to save data locally.',
      };
    }
  });

  ipcMain.handle('storage:info', () => ({
    dataPath: getDataPath(),
    backupCount: countBackups(),
    isPackaged: app.isPackaged,
    offlineEnforced: true,
    platform: process.platform,
    appVersion: app.getVersion(),
  }));

  ipcMain.handle('updater:getStatus', () => updateStatus);

  ipcMain.handle('updater:check', async () => {
    if (!canAutoUpdate) {
      return setUpdateStatus({
        state: 'unsupported',
        message: isPortable
          ? 'Auto-updates require installing with Setup.exe (Portable mode cannot self-update).'
          : 'Auto-updates are active in the installed Windows app.',
      });
    }
    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      setUpdateStatus({
        state: 'error',
        message: `Could not reach GitHub Releases (${err instanceof Error ? err.message : 'offline'}).`,
      });
    }
    return updateStatus;
  });

  ipcMain.handle('updater:download', async () => {
    if (!canAutoUpdate) return updateStatus;
    try {
      setUpdateStatus({
        state: 'downloading',
        progressPercent: 0,
        message: `Starting download of v${updateStatus.availableVersion ?? ''}…`,
      });
      await autoUpdater.downloadUpdate();
    } catch (err) {
      setUpdateStatus({
        state: 'error',
        message: `Download failed (${err instanceof Error ? err.message : 'network error'}). Try again anytime.`,
      });
    }
    return updateStatus;
  });

  ipcMain.handle('updater:install', () => {
    if (!canAutoUpdate) return { ok: false };
    savePreUpdateSafetyBackup();
    appendUpdaterLog('INFO', 'Triggering quitAndInstall(true, true)');
    setImmediate(() => {
      autoUpdater.quitAndInstall(true, true);
    });
    return { ok: true };
  });

  ipcMain.handle('file:exportBackup', async (_event, payload: unknown) => {
    if (!isValidAppDataObject(payload)) {
      return { ok: false, canceled: false, error: 'Nothing valid to export.' };
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const saveOpts = {
      title: 'Save Tax Plan Backup',
      defaultPath: `Family-Tax-Plan-Backup-${stamp}.taxbackup`,
      filters: [{ name: 'Tax Planner Backup', extensions: ['taxbackup'] }],
    };
    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, saveOpts)
      : await dialog.showSaveDialog(saveOpts);
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true };
    }
    try {
      const serialized = JSON.stringify(payload, null, 2);
      writeFileSync(result.filePath, serialized, 'utf8');
      return { ok: true, canceled: false, filePath: result.filePath };
    } catch (err) {
      return {
        ok: false,
        canceled: false,
        error: err instanceof Error ? err.message : 'Failed to write backup file.',
      };
    }
  });

  ipcMain.handle('file:importBackup', async () => {
    const openOpts: Electron.OpenDialogOptions = {
      title: 'Restore Tax Plan Backup',
      properties: ['openFile'],
      filters: [{ name: 'Tax Planner Backup', extensions: ['taxbackup', 'json'] }],
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, openOpts)
      : await dialog.showOpenDialog(openOpts);
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    try {
      const raw = readFileSync(result.filePaths[0], 'utf8');
      const parsed: unknown = JSON.parse(raw);
      if (!isValidAppDataObject(parsed)) {
        return {
          ok: false,
          canceled: false,
          error: 'That file does not look like a Family Tax Planner backup.',
        };
      }
      return { ok: true, canceled: false, data: parsed, filePath: result.filePaths[0] };
    } catch {
      return {
        ok: false,
        canceled: false,
        error: 'Could not read that backup file. Please choose a valid .taxbackup file.',
      };
    }
  });

  ipcMain.handle('file:exportCsv', async (_event, csvContent: string, defaultName: string) => {
    const safeName = defaultName.endsWith('.csv') ? defaultName : `${defaultName}.csv`;
    const csvOpts = {
      title: 'Export Tax Summary CSV',
      defaultPath: safeName,
      filters: [{ name: 'CSV Spreadsheet', extensions: ['csv'] }],
    };
    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, csvOpts)
      : await dialog.showSaveDialog(csvOpts);
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true };
    }
    try {
      writeFileSync(result.filePath, csvContent, 'utf8');
      return { ok: true, canceled: false, filePath: result.filePath };
    } catch (err) {
      return {
        ok: false,
        canceled: false,
        error: err instanceof Error ? err.message : 'Failed to save CSV file.',
      };
    }
  });

  ipcMain.handle('file:exportPdf', async (_event, defaultName: string) => {
    if (!mainWindow) {
      return { ok: false, canceled: false, error: 'Window not ready.' };
    }
    const safeName = defaultName.endsWith('.pdf') ? defaultName : `${defaultName}.pdf`;
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Printable Family Guide PDF',
      defaultPath: safeName,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true };
    }
    try {
      const pdfBuffer = await mainWindow.webContents.printToPDF({
        printBackground: true,
        pageSize: 'Letter',
      });
      writeFileSync(result.filePath, pdfBuffer);
      return { ok: true, canceled: false, filePath: result.filePath };
    } catch (err) {
      return {
        ok: false,
        canceled: false,
        error: err instanceof Error ? err.message : 'Failed to generate PDF.',
      };
    }
  });
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    setupAutoUpdater();
    registerIpcHandlers();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
