const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('visionMixElectron', {
  getDisplays: () => ipcRenderer.invoke('vision-mix:get-displays'),
  openOutputWindow: (displayId) => ipcRenderer.invoke('vision-mix:open-output', displayId),
  closeOutputWindow: () => ipcRenderer.invoke('vision-mix:close-output'),
  onDisplaysChanged: (callback) => {
    const listener = (_event, displays) => callback(displays);
    ipcRenderer.on('vision-mix:displays-changed', listener);
    return () => ipcRenderer.removeListener('vision-mix:displays-changed', listener);
  },
});
