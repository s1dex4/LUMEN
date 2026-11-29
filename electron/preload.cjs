const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("lumen", {
  saveToken: (token) => ipcRenderer.invoke("auth:save-token", token),
  validateToken: () => ipcRenderer.invoke("auth:validate-token"),
  getLibrary: () => ipcRenderer.invoke("library:get"),
  searchMusic: (query) => ipcRenderer.invoke("catalog:search", query),
  getCatalogEntity: (kind, id) => ipcRenderer.invoke("catalog:get-entity", kind, id),
  getStreamUrl: (trackId) => ipcRenderer.invoke("player:get-stream-url", trackId),
  getLyrics: (trackId) => ipcRenderer.invoke("player:get-lyrics", trackId),
  getMyWave: (queueTrackId) => ipcRenderer.invoke("radio:get-my-wave", queueTrackId),
  radioFeedback: (feedback) => ipcRenderer.invoke("radio:feedback", feedback),
  setMyWaveSettings: (settings) => ipcRenderer.invoke("radio:set-my-wave-settings", settings),
  openTokenHelp: () => ipcRenderer.invoke("auth:open-token-help"),
  hasToken: () => ipcRenderer.invoke("auth:has-token"),
  clearToken: () => ipcRenderer.invoke("auth:clear-token"),
  updateTrayState: (state) => ipcRenderer.send("player:update-tray-state", state),
  openMiniPlayer: () => ipcRenderer.invoke("mini-player:open"),
  updateMiniPlayerState: (state) => ipcRenderer.send("mini-player:update-state", state),
  setDesktopPreferences: (preferences) => ipcRenderer.send("desktop:set-preferences", preferences),
  notifyTrack: (track) => ipcRenderer.send("desktop:notify-track", track),
  onMediaCommand: (callback) => {
    const listener = (_event, command) => callback(command);
    ipcRenderer.on("player:media-command", listener);
    return () => ipcRenderer.removeListener("player:media-command", listener);
  }
});