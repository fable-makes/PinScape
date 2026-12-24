import { useEffect, useRef } from 'react'
import type { AppSettings, LibraryImage } from '@shared/types'

interface CanvasStageProps {
  images: LibraryImage[]
  settings: AppSettings
  playing: boolean
}

interface GridCandidate {
  along: number
  cross: number
  lane: number
  x: number
  y: number
}

interface FloatingCard {
  id: string
  along: number
  cross: number
  lane: number
  cellAlong: number
  cellCross: number
  depth: number
  sizeSeed: number
  rotation: number
  phase: number
}

interface FlowGeometry {
  ux: number
  uy: number
  vx: number
  vy: number
  minAlong: number
  maxAlong: number
  minCross: number
  maxCross: number
  cellAlong: number
  cellCross: number
}

const randomBetween = (minimum: number, maximum: number) =>
  minimum + Math.random() * (maximum - minimum)

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value))

export default function CanvasStage({ images, settings, playing }: CanvasStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cardsRef = useRef<FloatingCard[]>([])
  const settingsRef = useRef(settings)
  const playingRef = useRef(playing)

  settingsRef.current = settings
  playingRef.current = playing

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { alpha: true })
    if (!canvas || !context) return

    let animationFrame = 0
    let lastFrame = 0
    let width = 0
    let height = 0
    let pixelRatio = 1
    const imageCache = new Map<string, HTMLImageElement>()
    const sourceMap = new Map(images.map((image) => [image.id, image]))

    let geometry: FlowGeometry = {
      ux: 0,
      uy: -1,
      vx: 1,
      vy: 0,
      minAlong: -height / 2,
      maxAlong: height / 2,
      minCross: -width / 2,
      maxCross: width / 2,
      cellAlong: 180,
      cellCross: 180
    }

    const buildCandidates = (
      cellSize: number,
      minAlong: number,
      maxAlong: number,
      minCross: number,
      maxCross: number,
      ux: number,
      uy: number,
      vx: number,
      vy: number
    ): { candidates: GridCandidate[]; cellAlong: number; cellCross: number } => {
      const alongCount = Math.max(1, Math.ceil((maxAlong - minAlong) / cellSize))
      const crossCount = Math.max(1, Math.ceil((maxCross - minCross) / cellSize))
      const cellAlong = (maxAlong - minAlong) / alongCount
      const cellCross = (maxCross - minCross) / crossCount
      const candidates: GridCandidate[] = []

      for (let row = 0; row < alongCount; row += 1) {
        for (let column = 0; column < crossCount; column += 1) {
          const along = minAlong + (row + 0.5) * cellAlong
          const cross = minCross + (column + 0.5) * cellCross
          const x = width / 2 + along * ux + cross * vx
          const y = height / 2 + along * uy + cross * vy

          if (x >= 0 && x <= width && y >= 0 && y <= height) {
            candidates.push({ along, cross, lane: column, x, y })
          }
        }
      }

      return { candidates, cellAlong, cellCross }
    }

    const spreadCandidates = (candidates: GridCandidate[], count: number): GridCandidate[] => {
      if (candidates.length <= count) return candidates

      const selected: GridCandidate[] = []
      const selectedIndexes = new Set<number>()
      const centerIndex = candidates.reduce((bestIndex, candidate, index) => {
        const best = candidates[bestIndex]
        const candidateDistance = (candidate.x - width / 2) ** 2 + (candidate.y - height / 2) ** 2
        const bestDistance = (best.x - width / 2) ** 2 + (best.y - height / 2) ** 2
        return candidateDistance < bestDistance ? index : bestIndex
      }, 0)

      selectedIndexes.add(centerIndex)
      selected.push(candidates[centerIndex])

      const minimumDistances = candidates.map((candidate) =>
        (candidate.x - candidates[centerIndex].x) ** 2 + (candidate.y - candidates[centerIndex].y) ** 2
      )

      while (selected.length < count) {
        let bestIndex = -1
        let bestDistance = -1

        for (let index = 0; index < candidates.length; index += 1) {
          if (selectedIndexes.has(index)) continue
          if (minimumDistances[index] > bestDistance) {
            bestDistance = minimumDistances[index]
            bestIndex = index
          }
        }

        if (bestIndex < 0) break
        selectedIndexes.add(bestIndex)
        selected.push(candidates[bestIndex])

        const next = candidates[bestIndex]
        for (let index = 0; index < candidates.length; index += 1) {
          if (selectedIndexes.has(index)) continue
          const candidate = candidates[index]
          const distance = (candidate.x - next.x) ** 2 + (candidate.y - next.y) ** 2
          minimumDistances[index] = Math.min(minimumDistances[index], distance)
        }
      }

      return selected
    }

    const rebuildCards = () => {
      const current = settingsRef.current
      if (images.length === 0 || width <= 0 || height <= 0) {
        cardsRef.current = []
        return
      }

      const angle = (current.travelAngle + (current.direction === 'down' ? 180 : 0)) % 360
      const radians = angle * Math.PI / 180 - Math.PI / 2
      const ux = Math.cos(radians)
      const uy = Math.sin(radians)
      const vx = -uy
      const vy = ux

      const corners: [number, number][] = [
        [-width / 2, -height / 2],
        [width / 2, -height / 2],
        [width / 2, height / 2],
        [-width / 2, height / 2]
      ]
      const alongValues = corners.map(([x, y]) => x * ux + y * uy)
      const crossValues = corners.map(([x, y]) => x * vx + y * vy)
      const minAlong = Math.min(...alongValues)
      const maxAlong = Math.max(...alongValues)
      const minCross = Math.min(...crossValues)
      const maxCross = Math.max(...crossValues)

      let cellSize = clamp(
        Math.min(Math.sqrt((width * height) / Math.max(1, current.density)) * 1.02, current.imageSize * 1.8),
        92,
        380
      )
      let layout = buildCandidates(cellSize, minAlong, maxAlong, minCross, maxCross, ux, uy, vx, vy)
      let attempts = 0

      while (layout.candidates.length < current.density && cellSize > 72 && attempts < 8) {
        cellSize *= 0.84
        layout = buildCandidates(cellSize, minAlong, maxAlong, minCross, maxCross, ux, uy, vx, vy)
        attempts += 1
      }

      const selected = spreadCandidates(layout.candidates, current.density)
      geometry = {
        ux,
        uy,
        vx,
        vy,
        minAlong,
        maxAlong,
        minCross,
        maxCross,
        cellAlong: layout.cellAlong,
        cellCross: layout.cellCross
      }

      cardsRef.current = selected.map((candidate, index) => {
        const source = images[index % images.length]
        return {
          id: source.id,
          along: candidate.along,
          cross: candidate.cross,
          lane: candidate.lane,
          cellAlong: layout.cellAlong,
          cellCross: layout.cellCross,
          depth: Math.random(),
          sizeSeed: Math.random(),
          rotation: randomBetween(-0.035, 0.035),
          phase: randomBetween(0, Math.PI * 2)
        }
      }).sort((a, b) => a.depth - b.depth)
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

    const paintBackground = (color: string, opacityPercent: number) => {
      context.clearRect(0, 0, width, height)
      const opacity = clamp(opacityPercent, 0, 100) / 100
      if (opacity <= 0) return

      context.save()
      context.globalAlpha = opacity
      context.fillStyle = color
      context.fillRect(0, 0, width, height)

      const glow = context.createRadialGradient(
        width * 0.52,
        height * 0.42,
        0,
        width * 0.52,
        height * 0.42,
        Math.max(width, height) * 0.82
      )
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.045)')
      glow.addColorStop(1, 'rgba(0, 0, 0, 0.16)')
      context.fillStyle = glow
      context.fillRect(0, 0, width, height)
      context.restore()
    }

    const drawCard = (card: FloatingCard, clock: number) => {
      const image = getImage(card.id)
      if (!image || !image.complete || image.naturalWidth === 0) return

      const current = settingsRef.current
      const depthAmount = current.depth / 100
      const nearScale = 1 + (card.depth - 0.5) * 0.82 * depthAmount
      const sizeVariation = 1 + ((card.sizeSeed - 0.5) * 1.3 * (current.variation / 100))
      const requestedSize = current.imageSize * nearScale * sizeVariation
      const aspect = clamp(image.naturalWidth / image.naturalHeight, 0.55, 1.8)
      const widthUnit = Math.sqrt(aspect)
      const heightUnit = 1 / Math.sqrt(aspect)
      const alongUnit = Math.abs(geometry.ux) * widthUnit + Math.abs(geometry.uy) * heightUnit
      const crossUnit = Math.abs(geometry.vx) * widthUnit + Math.abs(geometry.vy) * heightUnit
      const fitScale = Math.min(
        1,
        (card.cellAlong * 0.80) / (requestedSize * alongUnit * 1.08),
        (card.cellCross * 0.80) / (requestedSize * crossUnit * 1.08)
      )
      const baseSize = Math.max(30, requestedSize * fitScale)
      const cardWidth = baseSize * widthUnit
      const cardHeight = baseSize * heightUnit
      const float = Math.sin(clock * 0.3 + card.phase) * 1.4
      const rotation = current.randomRotation
        ? card.rotation + Math.sin(clock * 0.16 + card.phase) * 0.004
        : 0
      const x = width / 2 + card.along * geometry.ux + card.cross * geometry.vx
      const y = height / 2 + card.along * geometry.uy + card.cross * geometry.vy + float
      const opacity = 0.66 + card.depth * 0.34

      context.save()
      context.globalAlpha = opacity
      context.translate(x, y)
      context.rotate(rotation)
      context.shadowColor = 'rgba(0, 0, 0, ' + (0.18 + card.depth * 0.16) + ')'
      context.shadowBlur = 10 + card.depth * 16
      context.shadowOffsetY = 4 + card.depth * 6
      context.fillStyle = 'rgba(255, 255, 255, 0.10)'
      context.beginPath()
      context.roundRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 9)
      context.fill()
      context.clip()
      context.drawImage(image, -cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight)
      context.shadowColor = 'transparent'
      context.shadowBlur = 0
      context.shadowOffsetY = 0
      context.strokeStyle = 'rgba(255, 255, 255, ' + (0.08 + card.depth * 0.08) + ')'
      context.lineWidth = 1
      context.stroke()

      if (current.beveledEdges) {
        const inset = 2
        context.lineWidth = 1.1
        context.lineCap = 'round'
        context.lineJoin = 'round'

        context.beginPath()
        context.moveTo(-cardWidth / 2 + inset, cardHeight / 2 - inset)
        context.lineTo(-cardWidth / 2 + inset, -cardHeight / 2 + 8)
        context.quadraticCurveTo(-cardWidth / 2 + inset, -cardHeight / 2 + inset, -cardWidth / 2 + 8, -cardHeight / 2 + inset)
        context.lineTo(cardWidth / 2 - inset, -cardHeight / 2 + inset)
        context.strokeStyle = 'rgba(255, 255, 255, 0.42)'
        context.stroke()

        context.beginPath()
        context.moveTo(-cardWidth / 2 + inset, cardHeight / 2 - inset)
        context.lineTo(cardWidth / 2 - 8, cardHeight / 2 - inset)
        context.quadraticCurveTo(cardWidth / 2 - inset, cardHeight / 2 - inset, cardWidth / 2 - inset, cardHeight / 2 - 8)
        context.lineTo(cardWidth / 2 - inset, -cardHeight / 2 + 8)
        context.strokeStyle = 'rgba(0, 0, 0, 0.42)'
        context.stroke()
      }

      context.restore()
    }

    const animate = (timestamp: number) => {
      const delta = lastFrame === 0 ? 0 : Math.min((timestamp - lastFrame) / 1000, 0.05)
      lastFrame = timestamp
      const clock = timestamp / 1000
      const current = settingsRef.current

      paintBackground(current.backgroundColor, current.backgroundOpacity)

      if (playingRef.current && images.length > 0) {
        const movement = current.speed * 0.56 * delta
        const laneGroups = new Map<number, FloatingCard[]>()

        for (const card of cardsRef.current) {
          const depthSpeed = 1 + (card.depth - 0.5) * 0.14 * (current.depth / 100)
          card.along += movement * depthSpeed
          const group = laneGroups.get(card.lane) ?? []
          group.push(card)
          laneGroups.set(card.lane, group)
        }

        for (const group of laneGroups.values()) {
          group.sort((a, b) => a.along - b.along)

          for (const card of group) {
            if (card.along > geometry.maxAlong + card.cellAlong / 2) {
              const otherCards = group.filter((other) => other !== card)
              const rearMost = otherCards.length > 0
                ? Math.min(...otherCards.map((other) => other.along))
                : geometry.minAlong
              card.along = rearMost - card.cellAlong
            }
          }

          group.sort((a, b) => a.along - b.along)
          for (let index = 1; index < group.length; index += 1) {
            const previous = group[index - 1]
            const currentCard = group[index]
            const minimumGap = Math.min(previous.cellAlong, currentCard.cellAlong) * 0.88
            if (currentCard.along - previous.along < minimumGap) {
              currentCard.along = previous.along + minimumGap
            }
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
  }, [images, settings.density, settings.imageSize, settings.direction, settings.travelAngle])

  return <canvas ref={canvasRef} className="canvas-stage" aria-label="Animated image preview" />
}
