export type MotionDirection = 'up' | 'down' | 'diagonal'
export type BackdropStyle = 'midnight' | 'charcoal' | 'warm'

export interface AppSettings {
  direction: MotionDirection
  speed: number
  depth: number
  imageSize: number
  variation: number
  density: number
  backdrop: BackdropStyle
  randomRotation: boolean
}

export interface LibraryImage {
  id: string
  name: string
  fileName: string
  url: string
  size: number
  mimeType: string
  addedAt: string
}

export const DEFAULT_SETTINGS: AppSettings = {
  direction: 'diagonal',
  speed: 32,
  depth: 72,
  imageSize: 190,
  variation: 48,
  density: 15,
  backdrop: 'midnight',
  randomRotation: true
}
