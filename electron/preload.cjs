const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sonarDesktop', {
  isDesktop: true,
  checkApoStatus: () => ipcRenderer.invoke('sonar:check-apo'),
  applyApoDirectly: (configText) => ipcRenderer.invoke('sonar:apply-apo', configText),
  restoreApoBackup: () => ipcRenderer.invoke('sonar:restore-apo'),
  openSoundSettings: () => ipcRenderer.invoke('sonar:open-sound-settings'),
  openAppVolume: () => ipcRenderer.invoke('sonar:open-app-volume'),
  openVolumeMixer: () => ipcRenderer.invoke('sonar:open-volume-mixer'),
  openApoConfigurator: () => ipcRenderer.invoke('sonar:open-apo-configurator'),
  openExternalUrl: (url) => ipcRenderer.invoke('sonar:open-external', url),
  elevateAudioPriority: () => ipcRenderer.invoke('sonar:elevate-priority'),
});
