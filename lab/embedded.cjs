const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("labCounter", {
  increment: () => ipcRenderer.invoke("originwarrant:increment"),
});
