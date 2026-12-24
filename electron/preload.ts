import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("studyApp", {
  readDb: () => ipcRenderer.invoke("db:read"),
  writeDb: (raw: string, day: string) => ipcRenderer.invoke("db:write", raw, day),
  saveInk: (id: string, dataUrl: string) => ipcRenderer.invoke("ink:save", id, dataUrl),
  readInk: (id: string) => ipcRenderer.invoke("ink:read", id),
  getVersion: () => ipcRenderer.invoke("app:version"),
  checkForUpdates: () => ipcRenderer.invoke("updater:check"),
  installUpdate: () => ipcRenderer.invoke("updater:install"),
  onUpdateStatus: (cb: (p: unknown) => void) => { const h = (_e: unknown, p: unknown) => cb(p); ipcRenderer.on("update-status", h); return () => ipcRenderer.removeListener("update-status", h); }
});
