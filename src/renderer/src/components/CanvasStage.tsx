import { useEffect, useRef } from 'react'
import type { AppSettings, LibraryImage } from '@shared/types'

interface CanvasStageProps {
  images: LibraryImage[]
  settings: AppSettings
  playing: boolean
}

interface FloatingCard {
  id: string
  x: number
  y: number
  depth: number
  sizeSeed: number
  drift: number
  rotation: number
  phase: number
}

const randomBetween = (minimum: number, maximum: number) =>
  minimum + Math.random() * (maximum - minimum)

export default function CanvasStage({ images, settings, playing }: CanvasStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cardsRef = useRef<FloatingCard[]>([])
  const settingsRef = useRef(settings)
  const playingRef = useRef(playing)

  settingsRef.current = settings
  playingRef.current = playing

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !context) return

    let animationFrame = 0
    let lastFrame = 0
    let width = 0
    let height = 0
    let pixelRatio = 1
    const imageCache = new Map<string, HTMLImageElement>()
    const sourceMap = new Map(images.map((image) => [image.id, image]))

    const rebuildCards = () => {
      const current = settingsRef.current
      if (images.length === 0) {
        cardsRef.current = []
        return
      }

      cardsRef.current = Array.from({ length: current.density }, (_, index) => {
        const source = images[index % images.length]
        const depth = Math.random()
        return {
          id: source.id,
          x: randomBetween(-120, width + 120),
          y: randomBetween(-140, height + 140),
          depth,
          sizeSeed: Math.random(),
          drift: randomBetween(-8, 8),
          rotation: randomBetween(-0.055, 0.055),
          phase: randomBetween(0, Math.PI * 2)
        }
      })
    }

    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      width = Math.max(1, bounds.width)
      height = Math.max(1, bounds.height)
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      rebuildCards()
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    const getImage = (id: string): HTMLImageElement | undefined => {
      const source = sourceMap.get(id)
      if (!source) return undefined

      let image = imageCache.get(id)
      if (!image) {
        image = new Image()
        image.decoding = 'async'
        image.src = source.url
        imageCache.set(id, image)
      }

      return image
    }

    const paintBackground = (backdrop: AppSettings['backdrop']) => {
      const backgrounds: Record<AppSettings['backdrop'], [string, string, string]> = {
        midnight: ['#111319', '#1a1d28', 'rgba(94, 108, 190, 0.10)'],
        charcoal: ['#171719', '#252528', 'rgba(255, 255, 255, 0.045)'],
        warm: ['#24211f', '#302a26', 'rgba(194, 151, 111, 0.10)']
      }
      const palette = backgrounds[backdrop]
      context.fillStyle = palette[0]
      context.fillRect(0, 0, width, height)

      const glow = context.createRadialGradient(
        width * 0.52,
        height * 0.44,
        10,
        width * 0.52,
        height * 0.44,
        Math.max(width, height) * 0.82
      )
      glow.addColorStop(0, palette[2])
      glow.addColorStop(1, palette[1])
      context.fillStyle = glow
      context.fillRect(0, 0, width, height)
    }

    const drawCard = (card: FloatingCard, clock: number) => {
      const image = getImage(card.id)
      if (!image || !image.complete || image.naturalWidth === 0) return

      const current = settingsRef.current
      const depthAmount = current.depth / 100
      const nearScale = 1 + (card.depth - 0.5) * 0.82 * depthAmount
      const sizeVariation = 1 + ((card.sizeSeed - 0.5) * 1.3 * (current.variation / 100))
      const baseSize = current.imageSize * nearScale * sizeVariation
      const aspect = Math.max(0.55, Math.min(1.8, image.naturalWidth / image.naturalHeight))
      const cardWidth = baseSize * Math.sqrt(aspect)
      const cardHeight = baseSize / Math.sqrt(aspect)
      const float = Math.sin(clock * 0.32 + card.phase) * 3
      const rotation = current.randomRotation
        ? card.rotation + Math.sin(clock * 0.18 + card.phase) * 0.012
        : 0
      const opacity = 0.58 + card.depth * 0.42

      context.save()
      context.globalAlpha = opacity
      context.translate(card.x, card.y + float)
      context.rotate(rotation)
      context.shadowColor = 'rgba(0, 0, 0, ' + (0.20 + card.depth * 0.18) + ')'
      context.shadowBlur = 12 + card.depth * 22
      context.shadowOffsetY = 5 + card.depth * 9
      context.fillStyle = 'rgba(255, 255, 255, 0.10)'
      context.beginPath()
      context.roundRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 10)
      context.fill()
      context.clip()
      context.drawImage(image, -cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight)
      context.shadowColor = 'transparent'
      context.shadowBlur = 0
      context.shadowOffsetY = 0
      context.strokeStyle = 'rgba(255, 255, 255, ' + (0.08 + card.depth * 0.08) + ')'
      context.lineWidth = 1
      context.stroke()
      context.restore()
    }

    const animate = (timestamp: number) => {
      const delta = lastFrame === 0 ? 0 : Math.min((timestamp - lastFrame) / 1000, 0.05)
      lastFrame = timestamp
      const clock = timestamp / 1000
      const current = settingsRef.current

      paintBackground(current.backdrop)

      if (playingRef.current && images.length > 0) {
        const movement = current.speed * 0.56 * delta

        for (const card of cardsRef.current) {
          const depthSpeed = 0.86 + (card.depth - 0.5) * 0.76 * (current.depth / 100)
          const distance = movement * depthSpeed
          card.x += card.drift * delta * 0.28

          if (current.direction === 'up') {
            card.y -= distance
          } else if (current.direction === 'down') {
            card.y += distance
          } else {
            card.x += distance * 0.76
            card.y -= distance * 0.52
          }

          const approximateSize = current.imageSize * (0.6 + card.depth * 0.7) * 1.7

          if (current.direction === 'up' && card.y < -approximateSize - 80) {
            card.y = height + approximateSize + randomBetween(30, 180)
            card.x = randomBetween(0, width)
          } else if (current.direction === 'down' && card.y > height + approximateSize + 80) {
            card.y = -approximateSize - randomBetween(30, 180)
            card.x = randomBetween(0, width)
          } else if (
            current.direction === 'diagonal' &&
            (card.x > width + approximateSize + 60 || card.y < -approximateSize - 60)
          ) {
            card.x = -approximateSize - randomBetween(20, width * 0.35)
            card.y = height + approximateSize + randomBetween(0, height * 0.42)
          }
        }
      }

      for (const card of cardsRef.current) drawCard(card, clock)
      animationFrame = window.requestAnimationFrame(animate)
    }

    animationFrame = window.requestAnimationFrame(animate)

    return () => {
      window.cancelAnimationFrame(animationFrame)
      observer.disconnect()
      imageCache.clear()
    }
  }, [images, settings.density])

  return <canvas ref={canvasRef} className="canvas-stage" aria-label="Animated image preview" />
}
