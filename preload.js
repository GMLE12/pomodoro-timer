// preload.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // 窗口控制
  togglePin: () => ipcRenderer.send('window:toggle-pin'),
  toggleMode: (isCompact) => ipcRenderer.send('window:toggle-mode', isCompact),
  closeWindow: () => ipcRenderer.send('window:close'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),

  // 设置
  saveSettings: (settings) => ipcRenderer.send('settings:save', settings),
  onSettingsLoaded: (callback) => ipcRenderer.on('settings:loaded', (event, settings) => callback(settings)),

  // 通知
  showNotification: (title, body) => ipcRenderer.send('notification:show', { title, body }),

  // 状态变化监听
  onPinChanged: (callback) => ipcRenderer.on('pin:changed', (event, isPinned) => callback(isPinned)),
  onModeChanged: (callback) => ipcRenderer.on('mode:changed', (event, isCompact) => callback(isCompact))
});
