const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("fridayDesktop", {
  runtime: {
    isElectron: true,
    ollamaBaseUrl: "http://127.0.0.1:11434",
    preferredModel: "qwen3:latest",
  },
  minimize: () => ipcRenderer.send("friday:minimize"),
  toggleMaximize: () => ipcRenderer.send("friday:toggle-maximize"),
  close: () => ipcRenderer.send("friday:close"),
  executeAction: (action) => ipcRenderer.invoke("friday:execute-action", action),
  getStartupChecks: () => ipcRenderer.invoke("friday:get-startup-checks"),
  getUpdateSettings: () => ipcRenderer.invoke("friday:update-get-settings"),
  setUpdateSettings: (settings) => ipcRenderer.invoke("friday:update-set-settings", settings),
  checkForUpdates: () => ipcRenderer.invoke("friday:update-check"),
  downloadUpdate: () => ipcRenderer.invoke("friday:update-download"),
  installUpdate: () => ipcRenderer.invoke("friday:update-install"),
  postponeUpdate: () => ipcRenderer.invoke("friday:update-later"),
  onUpdateEvent: (callback) => {
    const listener = (_event, payload) => callback(payload);

    ipcRenderer.on("friday:update-event", listener);

    return () => ipcRenderer.removeListener("friday:update-event", listener);
  },
});
