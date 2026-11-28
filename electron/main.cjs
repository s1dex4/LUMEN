const { app, BrowserWindow, ipcMain, safeStorage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const isDev = !app.isPackaged;
const tokenPath = () => path.join(app.getPath("userData"), "auth.bin");

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1050, minHeight: 680,
    backgroundColor: "#f5f5f7", title: "LUMEN",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  if (isDev) win.loadURL("http://127.0.0.1:5173");
  else win.loadFile(path.join(__dirname, "../dist/index.html"));
}

app.whenReady().then(() => {
  ipcMain.handle("auth:save-token", async (_event, token) => {
    if (typeof token !== "string" || token.trim().length < 10) {
      return { ok: false, error: "Проверьте токен: значение выглядит слишком коротким." };
    }
    if (!safeStorage.isEncryptionAvailable()) {
      return { ok: false, error: "Защищённое хранилище Windows недоступно. Токен не сохранён." };
    }
    const encrypted = safeStorage.encryptString(token.trim());
    fs.writeFileSync(tokenPath(), encrypted, { mode: 0o600 });
    return { ok: true };
  });
  ipcMain.handle("auth:has-token", async () => fs.existsSync(tokenPath()));
  ipcMain.handle("auth:clear-token", async () => {
    if (fs.existsSync(tokenPath())) fs.unlinkSync(tokenPath());
    return { ok: true };
  });
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });