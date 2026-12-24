import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import { DEFAULT_SETTINGS, type AppSettings, type LibraryImage } from '@shared/types'

function installBrowserPreviewBridge(): void {
  if (window.pinscape) return

  const settingsKey = 'pinscape.preview.settings.v1'
  const libraryKey = 'pinscape.preview.library.v1'
  const demoImages = ([
    ['sea-light', 'Sea light', 'photo-1518837695005-2083093ee35b'],
    ['wildflowers', 'Wildflowers', 'photo-1490750967868-88aa4486c946'],
    ['alpine-lake', 'Alpine lake', 'photo-1470770841072-f978cf4d019e'],
    ['morning-hills', 'Morning hills', 'photo-1470252649378-9c29740c9fa8'],
    ['night-mountains', 'Night mountains', 'photo-1519681393784-d120267933ba'],
    ['architecture', 'Quiet architecture', 'photo-1518005020951-eccb494ad742'],
    ['green-study', 'Green study', 'photo-1497250681960-ef046c08a56e'],
    ['open-landscape', 'Open landscape', 'photo-1500530855697-b586d89ba3ee'],
    ['still-life', 'A quiet still life', 'photo-1494438639946-1ebd1d20bf85'],
    ['portrait', 'Portrait study', 'photo-1524504388940-b1c1722653e1'],
    ['street-style', 'Street style', 'photo-1515886657613-9f3515b0c78f'],
    ['art-studio', 'Art studio', 'photo-1513364776144-60967b0f800f'],
    ['coastline', 'Coastline', 'photo-1500375592092-40eb2168fd21'],
    ['desert', 'Desert tones', 'photo-1509316785289-025f5b846b35'],
    ['forest', 'Forest walk', 'photo-1448375240586-882707db888b']
  ] as [string, string, string][]).map(([id, name, photo]) => ({
    id,
    name: name + '.jpg',
    fileName: id + '.jpg',
    url: 'https://images.unsplash.com/' + photo + '?auto=format&fit=crop&w=1000&q=82',
    size: 0,
    mimeType: 'image/jpeg',
    addedAt: new Date().toISOString()
  } satisfies LibraryImage))

  const readStored = <T,>(key: string, fallback: T): T => {
    try {
      const value = localStorage.getItem(key)
      return value ? JSON.parse(value) as T : fallback
    } catch {
      return fallback
    }
  }

  const storeLibrary = (images: LibraryImage[]) => {
    try {
      localStorage.setItem(libraryKey, JSON.stringify(images))
    } catch {
      // Browser preview images remain usable in the current session if storage fills up.
    }
  }

  const fileToDataUrl = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read image'))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image'))
    reader.readAsDataURL(file)
  })

  const currentLibrary = (): LibraryImage[] => readStored(libraryKey, demoImages)

  const importFiles = async (files: File[]): Promise<LibraryImage[]> => {
    const existing = currentLibrary()
    const imports = await Promise.all(files.filter(file => file.type.startsWith('image/')).map(async file => ({
      id: typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : String(Date.now()) + Math.random(),
      name: file.name,
      fileName: file.name,
      url: await fileToDataUrl(file),
      size: file.size,
      mimeType: file.type,
      addedAt: new Date().toISOString()
    })))
    const next = [...existing, ...imports]
    storeLibrary(next)
    return next
  }

  const bridge: Window['pinscape'] = {
    isPreview: true,
    getLibrary: async () => currentLibrary(),
    importImages: async () => new Promise<LibraryImage[]>(resolve => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = 'image/*'
      input.multiple = true
      input.onchange = () => {
        void importFiles(Array.from(input.files ?? [])).then(resolve)
      }
      input.oncancel = () => resolve(currentLibrary())
      input.click()
    }),
    importDroppedFiles: importFiles,
    removeImage: async (id) => {
      const next = currentLibrary().filter(image => image.id !== id)
      storeLibrary(next)
      return next
    },
    clearLibrary: async () => {
      storeLibrary([])
      return []
    },
    getSettings: async () => ({ ...DEFAULT_SETTINGS, ...readStored<Partial<AppSettings>>(settingsKey, {}) }),
    saveSettings: async (settings) => {
      localStorage.setItem(settingsKey, JSON.stringify(settings))
      return settings
    },
    setFullscreen: async (enabled) => {
      try {
        if (enabled && !document.fullscreenElement) await document.documentElement.requestFullscreen()
        if (!enabled && document.fullscreenElement) await document.exitFullscreen()
        return Boolean(document.fullscreenElement)
      } catch {
        return false
      }
    }
  }

  window.pinscape = bridge
}

installBrowserPreviewBridge()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
