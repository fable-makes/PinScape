import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { AppSettings, LibraryImage } from '../shared/types'

const api = {
  getLibrary: (): Promise<LibraryImage[]> => ipcRenderer.invoke('library:get'),
  importImages: (): Promise<LibraryImage[]> => ipcRenderer.invoke('library:import-dialog'),
  importDroppedFiles: (files: File[]): Promise<LibraryImage[]> => {
    const paths = files
      .map((file) => webUtils.getPathForFile(file))
      .filter((filePath) => filePath.length > 0)

    return ipcRenderer.invoke('library:import-paths', paths)
  },
  removeImage: (id: string): Promise<LibraryImage[]> => ipcRenderer.invoke('library:remove', id),
  clearLibrary: (): Promise<LibraryImage[]> => ipcRenderer.invoke('library:clear'),
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings: AppSettings): Promise<AppSettings> => ipcRenderer.invoke('settings:save', settings),
  setFullscreen: (enabled: boolean): Promise<boolean> => ipcRenderer.invoke('window:set-fullscreen', enabled)
}

contextBridge.exposeInMainWorld('pinscape', api)
