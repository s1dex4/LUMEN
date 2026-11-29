const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("lumenMini", {
  onState: (callback) => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on("mini-player:state", listener);
    return () => ipcRenderer.removeListener("mini-player:state", listener);
  },
  command: (command) => ipcRenderer.send("mini-player:command", command)
});
