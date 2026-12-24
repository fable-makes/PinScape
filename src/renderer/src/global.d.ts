import type { AppSettings, LibraryImage } from '@shared/types'

declare global {
  interface Window {
    pinscape: {
      getLibrary: () => Promise<LibraryImage[]>
      importImages: () => Promise<LibraryImage[]>
      importDroppedFiles: (files: File[]) => Promise<LibraryImage[]>
      removeImage: (id: string) => Promise<LibraryImage[]>
      clearLibrary: () => Promise<LibraryImage[]>
      getSettings: () => Promise<AppSettings>
      saveSettings: (settings: AppSettings) => Promise<AppSettings>
      setFullscreen: (enabled: boolean) => Promise<boolean>
      isPreview?: boolean
    }
  }
}

export {}
