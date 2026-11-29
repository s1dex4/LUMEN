const { app, BrowserWindow, ipcMain, safeStorage, dialog, shell, globalShortcut, Tray, Menu, nativeImage, Notification } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
const { pathToFileURL } = require("node:url");
const { autoUpdater } = require("electron-updater");

const isDev = !app.isPackaged;
const tokenPath = () => path.join(app.getPath("userData"), "auth.bin");

function isTrustedRenderer(event) {
  return Boolean(
    mainWindow &&
    !mainWindow.isDestroyed() &&
    event.sender === mainWindow.webContents &&
    event.senderFrame === mainWindow.webContents.mainFrame
  );
}
let mainWindow;
let miniPlayerWindow;
let miniPlayerState = { title: "LUMEN", artist: "", cover: "", playing: false, currentTime: 0, duration: 0 };
let tray;
let isQuitting = false;
let closeToTray = true;
let trackNotificationsEnabled = true;
let launchAtLoginEnabled = false;
let trayPlayerState = { title: "LUMEN", artist: "Музыка готова к воспроизведению", playing: false };

function sendPlayerCommand(command) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("player:media-command", command);
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) createWindow();
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
}

function taskbarIconSvg(symbol) {
  const paths = {
    previous: '<path d="M7 5v14M19 6l-9 6 9 6z"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    pause: '<path d="M7 5h4v14H7zM15 5h4v14h-4z"/>',
    next: '<path d="M17 5v14M5 6l9 6-9 6z"/>'
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><g fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[symbol]}</g></svg>`;
  return nativeImage.createFromDataURL("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
}

function updateTaskbarButtons() {
  if (process.platform !== "win32" || !mainWindow || mainWindow.isDestroyed()) return;
  const state = trayPlayerState;
  mainWindow.setThumbarButtons([
    { tooltip: "Предыдущий трек", icon: taskbarIconSvg("previous"), click: () => sendPlayerCommand("previous") },
    { tooltip: state.playing ? "Пауза" : "Продолжить", icon: taskbarIconSvg(state.playing ? "pause" : "play"), click: () => sendPlayerCommand("toggle") },
    { tooltip: "Следующий трек", icon: taskbarIconSvg("next"), click: () => sendPlayerCommand("next") }
  ]);
}

function updateTrayMenu() {
  if (!tray) return;
  const state = trayPlayerState;
  const label = state.title.length > 42 ? state.title.slice(0, 39) + "…" : state.title;
  tray.setToolTip(`LUMEN — ${state.title}${state.artist ? " · " + state.artist : ""}`);
  updateTaskbarButtons();
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "LUMEN", enabled: false },
    { label: label, enabled: false },
    { label: state.artist || "Музыка", enabled: false },
    { type: "separator" },
    { label: "Предыдущий трек", click: () => sendPlayerCommand("previous") },
    { label: state.playing ? "Пауза" : "Продолжить", click: () => sendPlayerCommand("toggle") },
    { label: "Следующий трек", click: () => sendPlayerCommand("next") },
    { type: "separator" },
    { label: "Открыть LUMEN", click: showMainWindow },
    { label: "Выход", click: () => { isQuitting = true; app.quit(); } }
  ]));
}

function createTray() {
  if (tray) return;
  const iconPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAkklEQVR4nO2XYQrAIAiFX7I71P1Pl6fYfozBtqwgSgfz/cvA95WBCRgrtDZjjPssI2YWvcTgTOMeCGmaS/mptakBQVJQE6IogbYC0D99zvmxTilNAzC/AQdwAAdwAAdwgG1V4nsHbXXPoXY8ohqEeQn+AdB9A4D+pxQ4Z4TvlKA2Oq3S5UdSUMu8ANCAeOc3n44PApE0C7AGN2oAAAAASUVORK5CYII=";
  tray = new Tray(nativeImage.createFromDataURL(iconPng));
  tray.on("click", showMainWindow);
  updateTrayMenu();
}

async function yandexRequest(token, endpoint) {
  const response = await fetch(`https://api.music.yandex.net${endpoint}`, {
    headers: { Authorization: `OAuth ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    const error = new Error(`Yandex API returned HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function normalizeYandexTrack(track) {
  const artists = Array.isArray(track.artists) ? track.artists.map((artist) => artist.name).filter(Boolean) : [];
  const album = Array.isArray(track.albums) && track.albums[0] ? track.albums[0].title : "";
  const coverUri = track.coverUri || track.ogImage || "";
  const cover = coverUri
    ? (coverUri.startsWith("http") ? coverUri : `https://${coverUri}`).replace("%%", "300x300")
    : "";
  const durationMs = Number(track.durationMs || 0);
  return {
    id: String(track.id ?? track.realId ?? ""),
    title: track.title || "Без названия",
    artist: artists.join(", ") || "Неизвестный исполнитель",
    album,
    albumId: Array.isArray(track.albums) && track.albums[0] ? String(track.albums[0].id || "") : "",
    artistId: Array.isArray(track.artists) && track.artists[0] ? String(track.artists[0].id || "") : "",
    time: durationMs ? `${Math.floor(durationMs / 60000)}:${String(Math.floor(durationMs / 1000) % 60).padStart(2, "0")}` : "--:--",
    durationMs,
    cover,
    available: track.available !== false
  };
}

async function validateYandexToken(token) {
  const response = await fetch("https://api.music.yandex.net/account/status", {
    headers: { Authorization: `OAuth ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      return { ok: false, error: "Яндекс не принял токен. Проверь его или получи новый." };
    }
    return { ok: false, error: `Яндекс вернул ошибку HTTP ${response.status}.` };
  }
  const payload = await response.json();
  const account = payload?.result?.account;
  if (!account) return { ok: false, error: "Ответ Яндекса не содержит данных аккаунта." };
  return {
    ok: true,
    account: {
      login: account.login || account.display_name || "Аккаунт Яндекса",
      uid: account.uid ?? null
    }
  };
}

function createMiniPlayer() {
  if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) {
    miniPlayerWindow.show();
    miniPlayerWindow.focus();
    return;
  }
  miniPlayerWindow = new BrowserWindow({
    width: 470, height: 116, minWidth: 380, maxWidth: 620, minHeight: 116, maxHeight: 116,
    show: false, frame: false, resizable: true, minimizable: true, maximizable: false,
    alwaysOnTop: true, skipTaskbar: true, transparent: false, backgroundColor: "#f4f4f5",
    title: "LUMEN MiniPlayer",
    webPreferences: {
      preload: path.join(__dirname, "mini-player-preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  miniPlayerWindow.setMenuBarVisibility(false);
  miniPlayerWindow.loadFile(path.join(__dirname, "mini-player.html"));
  miniPlayerWindow.once("ready-to-show", () => {
    if (!miniPlayerWindow || miniPlayerWindow.isDestroyed()) return;
    miniPlayerWindow.webContents.send("mini-player:state", miniPlayerState);
    miniPlayerWindow.show();
  });
  miniPlayerWindow.on("closed", () => { miniPlayerWindow = null; });
}
function openMiniPlayer() {
  createMiniPlayer();
}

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
  const appEntry = path.join(__dirname, "../dist/index.html");
  const trustedUrl = isDev ? "http://127.0.0.1:5173/" : pathToFileURL(appEntry).href;
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, navigationUrl) => {
    try {
      const target = new URL(navigationUrl);
      const trusted = new URL(trustedUrl);
      if (target.protocol !== trusted.protocol || target.host !== trusted.host || target.pathname !== trusted.pathname) {
        event.preventDefault();
      }
    } catch {
      event.preventDefault();
    }
  });
  if (isDev) mainWindow.loadURL(trustedUrl);
  else mainWindow.loadFile(appEntry);
  mainWindow.on("close", (event) => {
    if (!isQuitting && closeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.on("closed", () => { mainWindow = null; });
  mainWindow.once("ready-to-show", updateTaskbarButtons);
}

function registerMediaKeys() {
  if (process.platform !== "win32") return;
  const bindings = [
    ["MediaPlayPause", "toggle"],
    ["MediaNextTrack", "next"],
    ["MediaPreviousTrack", "previous"]
  ];
  for (const [accelerator, command] of bindings) {
    try {
      const registered = globalShortcut.register(accelerator, () => {
        sendPlayerCommand(command);
      });
      if (!registered) console.warn("[LUMEN media] Could not register", accelerator);
    } catch (error) {
      console.warn("[LUMEN media] Registration failed:", accelerator, error);
    }
  }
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

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) app.quit();
else app.on("second-instance", () => showMainWindow());
if (process.platform === "win32") app.setAppUserModelId("com.lumen.musicplayer");

app.whenReady().then(() => {
  if (!hasSingleInstanceLock) return;
  ipcMain.on("desktop:set-preferences", (event, preferences) => {
    if (!isTrustedRenderer(event) || !preferences || typeof preferences !== "object") return;
    if (typeof preferences.closeToTray === "boolean") closeToTray = preferences.closeToTray;
    if (typeof preferences.trackNotifications === "boolean") trackNotificationsEnabled = preferences.trackNotifications;
    if (typeof preferences.launchAtLogin === "boolean") {
      launchAtLoginEnabled = preferences.launchAtLogin;
      if (process.platform === "win32" && app.isPackaged) {
        app.setLoginItemSettings({ openAtLogin: launchAtLoginEnabled, openAsHidden: false });
      }
    }
  });
  ipcMain.on("desktop:notify-track", (event, track) => {
    if (!isTrustedRenderer(event) || !trackNotificationsEnabled || !Notification.isSupported()) return;
    if (mainWindow.isFocused() || !track || typeof track !== "object") return;
    const title = typeof track.title === "string" ? track.title.trim().slice(0, 120) : "";
    const artist = typeof track.artist === "string" ? track.artist.trim().slice(0, 160) : "";
    if (!title) return;
    const notification = new Notification({ title, body: artist || "LUMEN", silent: true });
    notification.on("click", showMainWindow);
    notification.show();
  });
  ipcMain.handle("mini-player:open", (event) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    openMiniPlayer();
    return { ok: true };
  });
  ipcMain.on("mini-player:update-state", (event, state) => {
    if (!isTrustedRenderer(event) || !state || typeof state !== "object") return;
    miniPlayerState = {
      title: typeof state.title === "string" ? state.title.slice(0, 120) : "LUMEN",
      artist: typeof state.artist === "string" ? state.artist.slice(0, 160) : "",
      cover: typeof state.cover === "string" && state.cover.startsWith("https://") ? state.cover.slice(0, 2048) : "",
      playing: state.playing === true,
      currentTime: Number.isFinite(state.currentTime) ? Math.max(0, Math.min(86400, state.currentTime)) : 0,
      duration: Number.isFinite(state.duration) ? Math.max(0, Math.min(86400, state.duration)) : 0
    };
    if (miniPlayerWindow && !miniPlayerWindow.isDestroyed()) miniPlayerWindow.webContents.send("mini-player:state", miniPlayerState);
  });
  ipcMain.on("mini-player:command", (event, command) => {
    if (!miniPlayerWindow || event.sender !== miniPlayerWindow.webContents) return;
    if (command === "close") { miniPlayerWindow.close(); return; }
    if (command === "expand") {
      miniPlayerWindow.hide();
      showMainWindow();
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("player:media-command", "open-now-playing");
      return;
    }
    if (["toggle", "next", "previous"].includes(command)) sendPlayerCommand(command);
  });
  ipcMain.on("player:update-tray-state", (event, state) => {
    if (!isTrustedRenderer(event) || !state || typeof state !== "object") return;
    trayPlayerState = {
      title: typeof state.title === "string" ? state.title.slice(0, 120) : "LUMEN",
      artist: typeof state.artist === "string" ? state.artist.slice(0, 120) : "",
      playing: state.playing === true
    };
    updateTrayMenu();
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setTitle(trayPlayerState.title === "LUMEN" ? "LUMEN" : `LUMEN — ${trayPlayerState.title}`);
  });
  ipcMain.handle("auth:save-token", async (event, token) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (typeof token !== "string" || token.trim().length < 10) {
      return { ok: false, error: "Проверь токен: значение выглядит слишком коротким." };
    }
    if (!safeStorage.isEncryptionAvailable()) {
      return { ok: false, error: "Защищённое хранилище Windows недоступно. Токен не сохранён." };
    }
    try {
      const validation = await validateYandexToken(token.trim());
      if (!validation.ok) return validation;
      fs.writeFileSync(tokenPath(), safeStorage.encryptString(token.trim()), { mode: 0o600 });
      return { ok: true, account: validation.account };
    } catch (error) {
      console.error("[LUMEN auth]", error);
      return { ok: false, error: "Не удалось связаться с Яндексом. Проверь интернет и попробуй ещё раз." };
    }
  });
  ipcMain.handle("auth:validate-token", async (event) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (!fs.existsSync(tokenPath())) return { ok: false, error: "Токен ещё не добавлен." };
    try {
      const token = safeStorage.decryptString(fs.readFileSync(tokenPath()));
      return await validateYandexToken(token);
    } catch (error) {
      console.error("[LUMEN auth]", error);
      return { ok: false, error: "Не удалось проверить сохранённый токен." };
    }
  });
  ipcMain.handle("library:get", async (event) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (!fs.existsSync(tokenPath())) return { ok: false, error: "Сначала подключи Яндекс Музыку." };
    try {
      const token = safeStorage.decryptString(fs.readFileSync(tokenPath()));
      const status = await yandexRequest(token, "/account/status");
      const account = status?.result?.account;
      if (!account?.uid) return { ok: false, error: "Не удалось определить аккаунт Яндекса." };

      const [playlistsResponse, likesResponse] = await Promise.all([
        yandexRequest(token, `/users/${account.uid}/playlists/list`),
        yandexRequest(token, `/users/${account.uid}/likes/tracks`)
      ]);

      const playlists = Array.isArray(playlistsResponse?.result) ? playlistsResponse.result.map((playlist) => ({
        id: String(playlist.kind),
        title: playlist.title || "Без названия",
        trackCount: Number(playlist.trackCount || 0),
        cover: playlist.cover?.uri ? `https://${playlist.cover.uri}`.replace("%%", "300x300") : ""
      })) : [];

      const likedEntries = likesResponse?.result?.library?.tracks || [];
      const trackIds = likedEntries.map((item) => item.id).filter(Boolean).map((id) =>
        typeof id === "string" ? id : `${id.id}:${id.albumId}`
      );
      const uniqueTrackIds = [...new Set(trackIds)];
      const trackBatches = [];
      for (let index = 0; index < uniqueTrackIds.length; index += 50) {
        trackBatches.push(uniqueTrackIds.slice(index, index + 50));
      }
      const trackResults = [];
      let failedBatches = 0;
      for (let index = 0; index < trackBatches.length; index += 4) {
        const batchResults = await Promise.allSettled(trackBatches.slice(index, index + 4).map((batch) =>
          yandexRequest(token, `/tracks?track-ids=${encodeURIComponent(batch.join(","))}`)
        ));
        for (const batchResult of batchResults) {
          if (batchResult.status === "fulfilled") {
            trackResults.push(...(batchResult.value?.result || []));
          } else {
            if (batchResult.reason?.status === 401 || batchResult.reason?.status === 403) throw batchResult.reason;
            failedBatches += 1;
            console.warn("[LUMEN library] A liked-tracks batch could not be loaded:", batchResult.reason);
          }
        }
      }
      const tracks = trackResults.map(normalizeYandexTrack);
      const warning = failedBatches
        ? `Часть избранного не загрузилась: не удалось получить ${failedBatches} пакет(а) треков. Нажми «Обновить», чтобы попробовать снова.`
        : "";
      return { ok: true, account: { login: account.login || account.display_name || "Яндекс Музыка" }, playlists, tracks, warning };
    } catch (error) {
      console.error("[LUMEN library]", error);
      if (error.status === 401 || error.status === 403) {
        return { ok: false, error: "Яндекс отклонил токен. Переподключи аккаунт." };
      }
      return { ok: false, error: "Не удалось загрузить медиатеку. Попробуй обновить её позже." };
    }
  });
  ipcMain.handle("catalog:get-entity", async (event, kind, id) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (!["playlist", "album", "artist"].includes(kind) || !/^\d+$/.test(String(id))) return { ok: false, error: "Некорректный запрос." };
    if (!fs.existsSync(tokenPath())) return { ok: false, error: "Сначала подключи Яндекс Музыку." };
    try {
      const token = safeStorage.decryptString(fs.readFileSync(tokenPath()));
      let response;
      let result;
      if (kind === "playlist") {
        const status = await yandexRequest(token, "/account/status");
        const uid = status?.result?.account?.uid;
        if (!uid) throw new Error("Missing account uid");
        response = await yandexRequest(token, `/users/${uid}/playlists/${id}`);
        result = response?.result || {};
      } else if (kind === "album") {
        response = await yandexRequest(token, `/albums/${id}/with-tracks`);
        result = response?.result || {};
      } else {
        const artistPages = [];
        let artistResult = {};
        for (let page = 0; page < 10; page += 1) {
          const pageResponse = await yandexRequest(token, `/artists/${id}/tracks?page=${page}&pageSize=50`);
          const pageResult = pageResponse?.result || {};
          if (page === 0) artistResult = pageResult;
          const pageTracks = Array.isArray(pageResult.tracks) ? pageResult.tracks : [];
          artistPages.push(...pageTracks);
          if (pageTracks.length < 50) break;
        }
        result = { ...artistResult, tracks: artistPages };
      }
      let rawTracks = [];
      if (kind === "playlist") rawTracks = (result.tracks || []).map(item => item.track || item).filter(Boolean);
      else if (kind === "album") rawTracks = (result.volumes || []).flat().map(item => item.track || item).filter(Boolean);
      else rawTracks = (result.tracks || []).map(item => item.track || item).filter(Boolean);
      const tracks = rawTracks.map(normalizeYandexTrack);
      const coverUri = result.coverUri || result.ogImage || result.cover?.uri || "";
      const cover = coverUri ? (coverUri.startsWith("http") ? coverUri : `https://${coverUri}`).replace("%%", "600x600") : "";
      const title = kind === "artist" ? (result.artist?.name || result.name || "Исполнитель") : (result.title || "Без названия");
      const subtitle = kind === "playlist" ? `${tracks.length} треков` : kind === "album" ? (result.artists || []).map(item => item.name).filter(Boolean).join(", ") : "Треки исполнителя";
      return { ok: true, kind, id: String(id), title, subtitle, cover, tracks };
    } catch (error) {
      console.error("[LUMEN catalog entity]", error);
      if (error.status === 401 || error.status === 403) return { ok: false, error: "Яндекс отклонил запрос. Переподключи аккаунт." };
      return { ok: false, error: "Не удалось открыть страницу. Попробуй ещё раз." };
    }
  });
  ipcMain.handle("catalog:search", async (event, query) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    const text = typeof query === "string" ? query.trim().slice(0, 100) : "";
    if (text.length < 2) return { ok: true, tracks: [] };
    if (!fs.existsSync(tokenPath())) return { ok: false, error: "Сначала подключи Яндекс Музыку." };
    try {
      const token = safeStorage.decryptString(fs.readFileSync(tokenPath()));
      const response = await yandexRequest(token, "/search?text=" + encodeURIComponent(text) + "&type=all&page=0");
      const result = response?.result || {};
      const tracks = (result.tracks?.results || []).slice(0, 30).map(normalizeYandexTrack);
      const artists = (result.artists?.results || []).slice(0, 8).map(item => ({ id: String(item.id), name: item.name || "Исполнитель", cover: item.cover?.uri ? ("https://" + item.cover.uri).replace("%%", "300x300") : "" }));
      const albums = (result.albums?.results || []).slice(0, 8).map(item => ({ id: String(item.id), title: item.title || "Альбом", artist: (item.artists || []).map(artist => artist.name).filter(Boolean).join(", "), cover: item.coverUri ? ("https://" + item.coverUri).replace("%%", "300x300") : "" }));
      return { ok: true, tracks, artists, albums };
    } catch (error) {
      console.error("[LUMEN search]", error);
      if (error.status === 401 || error.status === 403) return { ok: false, error: "Сессия Яндекса истекла. Переподключи аккаунт." };
      return { ok: false, error: "Не удалось выполнить поиск. Попробуй ещё раз." };
    }
  });
  ipcMain.handle("radio:get-my-wave", async (event, queueTrackId) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (!fs.existsSync(tokenPath())) return { ok: false, error: "Сначала подключи Яндекс Музыку." };
    try {
      const token = safeStorage.decryptString(fs.readFileSync(tokenPath()));
      const params = new URLSearchParams({ settings2: "true" });
      if (queueTrackId && /^\\d+$/.test(String(queueTrackId))) params.set("queue", String(queueTrackId));
      const response = await yandexRequest(token, `/rotor/station/user:onyourwave/tracks?${params.toString()}`);
      const result = response?.result || {};
      const tracks = (result.sequence || []).map(item => normalizeYandexTrack(item.track || item)).filter(track => track.id);
      return { ok: true, tracks, batchId: String(result.batchId || "") };
    } catch (error) {
      console.error("[LUMEN My Wave]", error);
      if (error.status === 401 || error.status === 403) return { ok: false, error: "Яндекс отклонил запрос. Переподключи аккаунт." };
      return { ok: false, error: "Не удалось получить Мою волну. Попробуй ещё раз." };
    }
  });
  ipcMain.handle("radio:feedback", async (event, feedback) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (!fs.existsSync(tokenPath())) return { ok: false };
    const allowed = ["radioStarted", "trackStarted", "trackFinished", "skip"];
    if (!feedback || !allowed.includes(feedback.event)) return { ok: false };
    try {
      const token = safeStorage.decryptString(fs.readFileSync(tokenPath()));
      const batch = typeof feedback.batchId === "string" ? feedback.batchId : "";
      const url = "https://api.music.yandex.net/rotor/station/user:onyourwave/feedback" + (batch ? "?batch-id=" + encodeURIComponent(batch) : "");
      const body = { event: feedback.event, timestamp: new Date().toISOString() };
      if (typeof feedback.trackId === "string" && /^\\d+$/.test(feedback.trackId)) body.trackId = feedback.trackId;
      if (Number.isFinite(feedback.totalPlayedSeconds)) body.totalPlayedSeconds = Math.max(0, feedback.totalPlayedSeconds);
      const response = await fetch(url, { method: "POST", headers: { Authorization: `OAuth ${token}`, Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
      return { ok: response.ok };
    } catch (error) {
      console.warn("[LUMEN radio feedback]", error);
      return { ok: false };
    }
  });
  ipcMain.handle("radio:set-my-wave-settings", async (event, settings) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (!fs.existsSync(tokenPath())) return { ok: false, error: "Сначала подключи Яндекс Музыку." };
    const allowed = { moodEnergy: ["all", "fun", "active", "calm", "sad"], diversity: ["default", "favorite", "popular", "discover"], language: ["any", "russian", "not-russian"] };
    const safe = {
      moodEnergy: allowed.moodEnergy.includes(settings?.moodEnergy) ? settings.moodEnergy : "all",
      diversity: allowed.diversity.includes(settings?.diversity) ? settings.diversity : "default",
      language: allowed.language.includes(settings?.language) ? settings.language : "any"
    };
    try {
      const token = safeStorage.decryptString(fs.readFileSync(tokenPath()));
      const response = await fetch("https://api.music.yandex.net/rotor/station/user:onyourwave/settings2", {
        method: "POST",
        headers: { Authorization: `OAuth ${token}`, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ moodEnergy: safe.moodEnergy, diversity: safe.diversity, language: safe.language, type: "rotor" }),
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error(`Yandex radio settings HTTP ${response.status}`);
      return { ok: true };
    } catch (error) {
      console.error("[LUMEN My Wave settings]", error);
      return { ok: false, error: "Яндекс не принял настройки волны. Попробуй ещё раз." };
    }
  });
  ipcMain.handle("player:get-lyrics", async (event, trackId) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (!fs.existsSync(tokenPath())) return { ok: false, error: "Сначала подключи Яндекс Музыку." };
    if (!trackId || !/^\\d+$/.test(String(trackId))) return { ok: false, error: "Некорректный ID трека." };
    try {
      const token = safeStorage.decryptString(fs.readFileSync(tokenPath()));
      let lastError = null;
      for (const format of ["LRC", "TEXT"]) {
        try {
          const timeStamp = Math.floor(Date.now() / 1000);
          const sign = crypto.createHmac("sha256", "p93jhgh689SBReK6ghtw62")
            .update(String(trackId) + String(timeStamp))
            .digest("base64");
          const query = new URLSearchParams({ format, timeStamp: String(timeStamp), sign });
          const response = await yandexRequest(token, "/tracks/" + encodeURIComponent(trackId) + "/lyrics?" + query.toString());
          const result = response?.result || {};
          let lyrics = typeof result.lyrics === "string" ? result.lyrics : "";
          const downloadUrl = typeof result.downloadUrl === "string" ? result.downloadUrl : result.downloadUrl?.url;
          if (!lyrics && typeof downloadUrl === "string") {
            const url = new URL(downloadUrl);
            const trustedLyricsHost = url.hostname === "yandex.net" || url.hostname.endsWith(".yandex.net") || url.hostname === "yandex.ru" || url.hostname.endsWith(".yandex.ru");
            if (url.protocol !== "https:" || !trustedLyricsHost) throw new Error("Unsafe lyrics URL");
            const downloaded = await fetch(url.toString(), { signal: AbortSignal.timeout(12000) });
            if (!downloaded.ok) {
              const error = new Error("Lyrics download HTTP " + downloaded.status);
              error.status = downloaded.status;
              throw error;
            }
            const contentLength = Number(downloaded.headers.get("content-length") || 0);
            if (contentLength > 100000) throw new Error("Lyrics response is too large");
            lyrics = await downloaded.text();
          }
          lyrics = lyrics.trim();
          if (lyrics) return { ok: true, lyrics: lyrics.slice(0, 100000), format };
        } catch (error) {
          if (error.status === 401 || error.status === 403) throw error;
          lastError = error;
          console.warn("[LUMEN lyrics] " + format + " request failed:", error);
        }
      }
      if (lastError?.status === 404) return { ok: false, error: "Для этой композиции Яндекс не предоставил текст." };
      return { ok: false, error: "Для этой композиции нет доступного текста в Яндекс Музыке." };
    } catch (error) {
      console.warn("[LUMEN lyrics]", error);
      if (error.status === 401 || error.status === 403) return { ok: false, error: "Яндекс отклонил запрос текста. Проверь подключение аккаунта." };
      return { ok: false, error: "Не удалось загрузить текст песни. Попробуй ещё раз." };
    }
  });
  ipcMain.handle("player:get-stream-url", async (event, trackId) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (!fs.existsSync(tokenPath())) return { ok: false, error: "Сначала подключи Яндекс Музыку." };
    if (!trackId || !/^\d+$/.test(String(trackId))) return { ok: false, error: "Некорректный ID трека." };
    try {
      const token = safeStorage.decryptString(fs.readFileSync(tokenPath()));
      const infoResponse = await yandexRequest(token, `/tracks/${encodeURIComponent(trackId)}/download-info?can_use_streaming=true`);
      const variants = Array.isArray(infoResponse?.result) ? infoResponse.result : [];
      const variant = variants.filter(item => item.codec === "mp3" && item.downloadInfoUrl)
        .sort((a, b) => Number(b.bitrateInKbps || 0) - Number(a.bitrateInKbps || 0))[0]
        || variants.find(item => item.downloadInfoUrl);
      if (!variant) return { ok: false, error: "Яндекс не предоставил поток для этого трека. Проверь подписку и доступность композиции." };

      const xmlResponse = await fetch(variant.downloadInfoUrl, { signal: AbortSignal.timeout(15000) });
      if (!xmlResponse.ok) throw new Error(`Download manifest HTTP ${xmlResponse.status}`);
      const xml = await xmlResponse.text();
      const readTag = (name) => {
        const match = xml.match(new RegExp(`<${name}>([^<]+)</${name}>`));
        return match?.[1]?.trim() || "";
      };
      const host = readTag("host");
      const pathValue = readTag("path");
      const timestamp = readTag("ts");
      const salt = readTag("s");
      if (!host || !pathValue || !timestamp || !salt) throw new Error("Invalid Yandex stream manifest");
      const signature = crypto.createHash("md5").update("XGRlBW9FXlekgbPrRHuSiA" + pathValue.replace(/^\//, "") + salt).digest("hex");
      return { ok: true, url: `https://${host}/get-mp3/${signature}/${timestamp}${pathValue}` };
    } catch (error) {
      console.error("[LUMEN player]", error);
      if (error.status === 401 || error.status === 403) return { ok: false, error: "Яндекс отклонил запрос. Переподключи аккаунт." };
      return { ok: false, error: "Не удалось получить аудиопоток. Возможно, трек недоступен или нужна подписка." };
    }
  });
  ipcMain.handle("auth:has-token", async (event) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    return fs.existsSync(tokenPath());
  });
  ipcMain.handle("auth:open-token-help", async (event) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    await shell.openExternal("https://ym-token.marshal.dev/");
    return { ok: true };
  });
  ipcMain.handle("auth:clear-token", async (event) => {
    if (!isTrustedRenderer(event)) throw new Error("Untrusted IPC sender.");
    if (fs.existsSync(tokenPath())) fs.unlinkSync(tokenPath());
    return { ok: true };
  });

  createWindow();
  createTray();
  registerMediaKeys();
  setupAutoUpdates();
  app.on("activate", () => showMainWindow());
});
app.on("before-quit", () => { isQuitting = true; });
app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});
app.on("window-all-closed", () => {
  if (!closeToTray && !isQuitting) app.quit();
});
