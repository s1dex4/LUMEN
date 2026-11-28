const { app, BrowserWindow, ipcMain, safeStorage, dialog } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { autoUpdater } = require("electron-updater");

const isDev = !app.isPackaged;
const tokenPath = () => path.join(app.getPath("userData"), "auth.bin");
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1050, minHeight: 680,
    backgroundColor: "#f5f5f7", title: "LUMEN",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  if (isDev) mainWindow.loadURL("http://127.0.0.1:5173");
  else mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  mainWindow.on("closed", () => { mainWindow = null; });
}

function setupAutoUpdates() {
  if (isDev || process.platform !== "win32") return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on("update-available", (info) => {
    console.log("[LUMEN updater] Update found:", info.version);
  });
  autoUpdater.on("update-not-available", () => {
    console.log("[LUMEN updater] Already up to date.");
  });
  autoUpdater.on("download-progress", (progress) => {
    console.log("[LUMEN updater] Download:", Math.round(progress.percent) + "%");
  });
  autoUpdater.on("update-downloaded", async (info) => {
    if (!mainWindow) return;
    const result = await dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "Обновление LUMEN готово",
      message: `Версия ${info.version} уже скачана.`,
      detail: "Перезапустите LUMEN, чтобы установить обновление. Настройки и локальные данные сохранятся.",
      buttons: ["Перезапустить", "Позже"],
      defaultId: 0,
      cancelId: 1
    });
    if (result.response === 0) autoUpdater.quitAndInstall(false, true);
  });
  autoUpdater.on("error", (error) => console.error("[LUMEN updater]", error));
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((error) => console.error("[LUMEN updater]", error));
  }, 10000);
  setInterval(() => {
    autoUpdater.checkForUpdates().catch((error) => console.error("[LUMEN updater]", error));
  }, 4 * 60 * 60 * 1000);
}

app.whenReady().then(() => {
  ipcMain.handle("auth:save-token", async (_event, token) => {
    if (typeof token !== "string" || token.trim().length < 10) {
      return { ok: false, error: "Проверьте токен: значение выглядит слишком коротким." };
    }
    if (!safeStorage.isEncryptionAvailable()) {
      return { ok: false, error: "Защищённое хранилище Windows недоступно. Токен не сохранён." };
    }
    fs.writeFileSync(tokenPath(), safeStorage.encryptString(token.trim()), { mode: 0o600 });
    return { ok: true };
  });
  ipcMain.handle("auth:has-token", async () => fs.existsSync(tokenPath()));
  ipcMain.handle("auth:clear-token", async () => {
    if (fs.existsSync(tokenPath())) fs.unlinkSync(tokenPath());
    return { ok: true };
  });

  createWindow();
  setupAutoUpdates();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
