// Safely connects the toolbar page to main.js
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('vortex', {
  setAdBlock: (on) => ipcRenderer.invoke('set-adblock', on),
  getMemory: () => ipcRenderer.invoke('get-memory'),
  freeMemory: () => ipcRenderer.invoke('free-memory'),
  aiChat: (opts) => ipcRenderer.invoke('ai-chat', opts),
  onAdsBlocked: (cb) => ipcRenderer.on('ads-blocked', (_e, n) => cb(n)),
  onKeyPress: (cb) => ipcRenderer.on('key-press', (_e, key) => cb(key)),
  auth: {
    signup: (email, password, confirm) => ipcRenderer.invoke('auth-signup', { email, password, confirm }),
    login: (email, password) => ipcRenderer.invoke('auth-login', { email, password }),
    logout: () => ipcRenderer.invoke('auth-logout'),
    current: () => ipcRenderer.invoke('auth-current')
  }
})
