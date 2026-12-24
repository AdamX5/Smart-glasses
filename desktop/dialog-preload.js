'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dialogs', {
  onDevices: f => ipcRenderer.on('devices', (_, list) => f(list)),
  pick: id => ipcRenderer.send('pick', id),
  saveKey: key => ipcRenderer.invoke('save-key', key),
});
