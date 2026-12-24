export type MotionDirection = 'up' | 'down'

export interface AppSettings {
  direction: MotionDirection
  travelAngle: number
  speed: number
  depth: number
  imageSize: number
  variation: number
  density: number
  backgroundColor: string
  backgroundOpacity: number
  randomRotation: boolean
  beveledEdges: boolean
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
  direction: 'up',
  travelAngle: 0,
  speed: 32,
  depth: 72,
  imageSize: 190,
  variation: 48,
  density: 15,
  backgroundColor: '#252A47',
  backgroundOpacity: 100,
  randomRotation: false,
  beveledEdges: false
}
