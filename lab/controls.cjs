const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("labApproval", {
  set: (approved) => ipcRenderer.invoke("originwarrant:approval", approved),
  onChange: (listener) => {
    ipcRenderer.on("originwarrant:approval-status", (_event, approved) => listener(approved));
  },
});
