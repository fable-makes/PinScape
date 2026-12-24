import { app, BrowserWindow, dialog, ipcMain, net, protocol } from 'electron'
import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { AppSettings, LibraryImage } from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/types'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'pinscape-image',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
])

interface StoredImage {
  id: string
  name: string
  fileName: string
  size: number
  mimeType: string
  addedAt: string
}

const supportedTypes: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif'
}

const getLibraryDirectory = () => join(app.getPath('userData'), 'library')
const getLibraryFile = () => join(app.getPath('userData'), 'library.json')
const getSettingsFile = () => join(app.getPath('userData'), 'settings.json')

async function ensureStorage(): Promise<void> {
  await mkdir(getLibraryDirectory(), { recursive: true })
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await readFile(filePath, 'utf8')
    return JSON.parse(content) as T
  } catch {
    return fallback
  }
}

async function readStoredImages(): Promise<StoredImage[]> {
  return readJson<StoredImage[]>(getLibraryFile(), [])
}

function toPublicImage(image: StoredImage): LibraryImage {
  return {
    ...image,
    url: 'pinscape-image://library/' + encodeURIComponent(image.fileName)
  }
}

async function listImages(): Promise<LibraryImage[]> {
  const stored = await readStoredImages()
  return stored.map(toPublicImage)
}

async function importPaths(filePaths: string[]): Promise<LibraryImage[]> {
  const stored = await readStoredImages()
  const imported: StoredImage[] = []

  for (const sourcePath of filePaths) {
    if (typeof sourcePath !== 'string' || sourcePath.length === 0) continue

    const extension = extname(sourcePath).toLowerCase()
    const mimeType = supportedTypes[extension]
    if (!mimeType) continue

    try {
      const sourceStats = await stat(sourcePath)
      if (!sourceStats.isFile()) continue

      const id = randomUUID()
      const fileName = id + extension
      await copyFile(sourcePath, join(getLibraryDirectory(), fileName))

      imported.push({
        id,
        name: basename(sourcePath),
        fileName,
        size: sourceStats.size,
        mimeType,
        addedAt: new Date().toISOString()
      })
    } catch (error) {
      console.warn('Could not import image:', sourcePath, error)
    }
  }

  if (imported.length > 0) {
    await writeFile(getLibraryFile(), JSON.stringify([...stored, ...imported], null, 2))
  }

  return [...stored, ...imported].map(toPublicImage)
}

async function removeImage(id: string): Promise<LibraryImage[]> {
  const stored = await readStoredImages()
  const target = stored.find((image) => image.id === id)
  if (!target) return stored.map(toPublicImage)

  try {
    await unlink(join(getLibraryDirectory(), target.fileName))
  } catch {
    // The file may already have been removed outside the application.
  }

  const next = stored.filter((image) => image.id !== id)
  await writeFile(getLibraryFile(), JSON.stringify(next, null, 2))
  return next.map(toPublicImage)
}

async function clearLibrary(): Promise<LibraryImage[]> {
  const stored = await readStoredImages()

  await Promise.all(
    stored.map(async (image) => {
      try {
        await unlink(join(getLibraryDirectory(), image.fileName))
      } catch {
        // Keep clearing the rest of the library if one file is missing.
      }
    })
  )

  await writeFile(getLibraryFile(), '[]')
  return []
}

function clamp(value: unknown, minimum: number, maximum: number, fallback: number): number {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) return fallback
  return Math.min(maximum, Math.max(minimum, numberValue))
}

function normalizeSettings(value: Partial<AppSettings> | null | undefined): AppSettings {
  const input = value ?? {}
  const direction = input.direction === 'down' ? 'down' : 'up'
  const backgroundColor = typeof input.backgroundColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.backgroundColor)
    ? input.backgroundColor
    : DEFAULT_SETTINGS.backgroundColor

  return {
    direction,
    travelAngle: Math.round(clamp(input.travelAngle, 0, 359, DEFAULT_SETTINGS.travelAngle)),
    backgroundColor,
    backgroundOpacity: clamp(input.backgroundOpacity, 0, 100, DEFAULT_SETTINGS.backgroundOpacity),
    speed: clamp(input.speed, 5, 90, DEFAULT_SETTINGS.speed),
    depth: clamp(input.depth, 0, 100, DEFAULT_SETTINGS.depth),
    imageSize: clamp(input.imageSize, 90, 330, DEFAULT_SETTINGS.imageSize),
    variation: clamp(input.variation, 0, 100, DEFAULT_SETTINGS.variation),
    density: Math.round(clamp(input.density, 6, 32, DEFAULT_SETTINGS.density)),
    randomRotation: typeof input.travelAngle === 'number' && typeof input.randomRotation === 'boolean'
      ? input.randomRotation
      : DEFAULT_SETTINGS.randomRotation,
    beveledEdges: typeof input.beveledEdges === 'boolean'
      ? input.beveledEdges
      : DEFAULT_SETTINGS.beveledEdges
  }
}

async function getSettings(): Promise<AppSettings> {
  const saved = await readJson<Partial<AppSettings>>(getSettingsFile(), {})
  return normalizeSettings(saved)
}

async function saveSettings(value: Partial<AppSettings>): Promise<AppSettings> {
  const settings = normalizeSettings(value)
  await writeFile(getSettingsFile(), JSON.stringify(settings, null, 2))
  return settings
}

function registerIpcHandlers(): void {
  ipcMain.handle('library:get', () => listImages())

  ipcMain.handle('library:import-dialog', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Add images to PinScape',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Images',
          extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif']
        }
      ]
    })

    if (result.canceled || result.filePaths.length === 0) return listImages()
    return importPaths(result.filePaths)
  })

  ipcMain.handle('library:import-paths', (_event, filePaths: unknown) => {
    if (!Array.isArray(filePaths)) return listImages()
    const paths = filePaths.filter((value): value is string => typeof value === 'string')
    return importPaths(paths)
  })

  ipcMain.handle('library:remove', (_event, id: string) => removeImage(id))
  ipcMain.handle('library:clear', () => clearLibrary())
  ipcMain.handle('settings:get', () => getSettings())
  ipcMain.handle('settings:save', (_event, settings: Partial<AppSettings>) => saveSettings(settings))

  ipcMain.handle('window:set-fullscreen', (event, enabled: boolean) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    window?.setFullScreen(Boolean(enabled))
    return window?.isFullScreen() ?? false
  })
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 680,
    show: false,
    backgroundColor: '#111216',
    autoHideMenuBar: true,
    title: 'PinScape',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  window.once('ready-to-show', () => window.show())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  if (process.env.ELECTRON_RENDERER_URL) {
    window.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  await ensureStorage()

  protocol.handle('pinscape-image', async (request) => {
    try {
      const url = new URL(request.url)
      if (url.hostname !== 'library') return new Response(null, { status: 404 })

      const fileName = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
      if (!fileName || basename(fileName) !== fileName) {
        return new Response(null, { status: 404 })
      }

      const imagePath = join(getLibraryDirectory(), fileName)
      return await net.fetch(pathToFileURL(imagePath).toString())
    } catch {
      return new Response(null, { status: 404 })
    }
  })

  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
