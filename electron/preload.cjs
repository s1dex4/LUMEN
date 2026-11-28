const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("lumen", {
  saveToken: (token) => ipcRenderer.invoke("auth:save-token", token),
  hasToken: () => ipcRenderer.invoke("auth:has-token"),
  clearToken: () => ipcRenderer.invoke("auth:clear-token")
});