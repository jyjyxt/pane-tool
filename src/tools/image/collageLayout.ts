import { canvasToBlob, fetchDemoImageFile } from './imageUtils'
import type { LoadedImage } from './imageUtils'

export type LayoutMode =
  | 'vertical'
  | 'horizontal'
  | 'template'
  | 'grid'
  | 'masonry'
  | 'subtitle'

export type StitchSizeMode = 'max' | 'min' | 'custom' | 'original'
export type CrossAlign = 'start' | 'center' | 'end'
export type GridFit = 'cover' | 'contain'
export type BackgroundMode = 'solid' | 'gradient' | 'transparent'
export type BadgeMode = 'none' | 'numbers' | 'captions'
export type BadgePosition = 'top-left' | 'bottom-left' | 'bottom-center'

export type CanvasAspectKey =
  | '1:1'
  | '4:5'
  | '3:4'
  | '4:3'
  | '16:9'
  | '9:16'
  | '3:2'
  | '2:3'

export interface CollageItem {
  id: string
  image: LoadedImage
  panX: number // -1..1
  panY: number // -1..1
  zoom: number // 1..3
  rotation: 0 | 90 | 180 | 270
  flipH: boolean
  trimStartPct: number // 0..48 (top in vertical/subtitle, left in horizontal)
  trimEndPct: number // 0..48 (bottom in vertical/subtitle, right in horizontal)
  caption: string
}

export interface TemplateSlot {
  x: number // 0..1
  y: number // 0..1
  w: number // 0..1
  h: number // 0..1
}

export interface CollageTemplate {
  id: string
  slots: readonly TemplateSlot[]
  minCount: number
  maxCount: number
}

export interface GradientPreset {
  id: string
  from: string
  via?: string
  to: string
  angle: number
}

export interface PlacedCell {
  itemIndex: number
  itemId: string
  x: number
  y: number
  w: number
  h: number
  fit: GridFit
  trimStartPct: number
  trimEndPct: number
  trimAxis: 'vertical' | 'horizontal' | 'none'
  isSubtitleStrip: boolean
}

export interface CollageLayoutConfig {
  layout: LayoutMode
  stitchSizeMode: StitchSizeMode
  customAxisSize: number
  crossAlign: CrossAlign
  templateId: string
  canvasAspect: CanvasAspectKey
  outputWidth: number
  columns: number
  cellAspect: '1:1' | '4:3' | '3:4' | '16:9' | '9:16' | '3:2' | '2:3'
  fit: GridFit
  subtitleRatioPct: number
  gap: number
  padding: number
  radius: number
  borderWidth: number
  borderColor: string
  shadowStrength: number // 0..100
  bgMode: BackgroundMode
  bgColor: string
  gradientId: string
  badgeMode: BadgeMode
  badgePosition: BadgePosition
  opaqueExport: boolean
}

export interface ComputedLayout {
  logicalW: number
  logicalH: number
  finalW: number
  finalH: number
  scaleDown: number
  wasClamped: boolean
  cells: PlacedCell[]
}

export const CANVAS_ASPECT_MAP: Record<CanvasAspectKey, number> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '3:4': 3 / 4,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '3:2': 3 / 2,
  '2:3': 2 / 3,
}

export const SOLID_SWATCHES: readonly string[] = [
  '#ffffff',
  '#f7f4ec',
  '#f1f5f9',
  '#e2e8f0',
  '#18181b',
  '#09090b',
]

export const COLLAGE_GRADIENTS: readonly GradientPreset[] = [
  { id: 'paper', from: '#f8f4ec', to: '#e6dcc8', angle: 160 },
  { id: 'mist', from: '#eef2f7', via: '#dbeafe', to: '#e0e7ff', angle: 135 },
  { id: 'dawn', from: '#fff1f2', via: '#fed7aa', to: '#fef3c7', angle: 135 },
  { id: 'slate', from: '#0f172a', via: '#1e293b', to: '#334155', angle: 135 },
  { id: 'indigo', from: '#1e1b4b', via: '#3730a3', to: '#0ea5e9', angle: 135 },
  { id: 'forest', from: '#064e3b', via: '#0f766e', to: '#34d399', angle: 135 },
]

export const COLLAGE_TEMPLATES: readonly CollageTemplate[] = [
  // 2-slot templates
  {
    id: '2-split-v',
    minCount: 1,
    maxCount: 2,
    slots: [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.5, y: 0, w: 0.5, h: 1 },
    ],
  },
  {
    id: '2-split-h',
    minCount: 1,
    maxCount: 2,
    slots: [
      { x: 0, y: 0, w: 1, h: 0.5 },
      { x: 0, y: 0.5, w: 1, h: 0.5 },
    ],
  },
  {
    id: '2-hero-left',
    minCount: 1,
    maxCount: 2,
    slots: [
      { x: 0, y: 0, w: 0.64, h: 1 },
      { x: 0.64, y: 0, w: 0.36, h: 1 },
    ],
  },
  {
    id: '2-hero-top',
    minCount: 1,
    maxCount: 2,
    slots: [
      { x: 0, y: 0, w: 1, h: 0.64 },
      { x: 0, y: 0.64, w: 1, h: 0.36 },
    ],
  },

  // 3-slot templates
  {
    id: '3-hero-left',
    minCount: 3,
    maxCount: 3,
    slots: [
      { x: 0, y: 0, w: 0.56, h: 1 },
      { x: 0.56, y: 0, w: 0.44, h: 0.5 },
      { x: 0.56, y: 0.5, w: 0.44, h: 0.5 },
    ],
  },
  {
    id: '3-hero-right',
    minCount: 3,
    maxCount: 3,
    slots: [
      { x: 0, y: 0, w: 0.44, h: 0.5 },
      { x: 0, y: 0.5, w: 0.44, h: 0.5 },
      { x: 0.44, y: 0, w: 0.56, h: 1 },
    ],
  },
  {
    id: '3-hero-top',
    minCount: 3,
    maxCount: 3,
    slots: [
      { x: 0, y: 0, w: 1, h: 0.56 },
      { x: 0, y: 0.56, w: 0.5, h: 0.44 },
      { x: 0.5, y: 0.56, w: 0.5, h: 0.44 },
    ],
  },
  {
    id: '3-cols',
    minCount: 3,
    maxCount: 3,
    slots: [
      { x: 0, y: 0, w: 1 / 3, h: 1 },
      { x: 1 / 3, y: 0, w: 1 / 3, h: 1 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 1 },
    ],
  },
  {
    id: '3-rows',
    minCount: 3,
    maxCount: 3,
    slots: [
      { x: 0, y: 0, w: 1, h: 1 / 3 },
      { x: 0, y: 1 / 3, w: 1, h: 1 / 3 },
      { x: 0, y: 2 / 3, w: 1, h: 1 / 3 },
    ],
  },

  // 4-slot templates
  {
    id: '4-grid',
    minCount: 4,
    maxCount: 4,
    slots: [
      { x: 0, y: 0, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0, w: 0.5, h: 0.5 },
      { x: 0, y: 0.5, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
    ],
  },
  {
    id: '4-hero-left',
    minCount: 4,
    maxCount: 4,
    slots: [
      { x: 0, y: 0, w: 0.6, h: 1 },
      { x: 0.6, y: 0, w: 0.4, h: 1 / 3 },
      { x: 0.6, y: 1 / 3, w: 0.4, h: 1 / 3 },
      { x: 0.6, y: 2 / 3, w: 0.4, h: 1 / 3 },
    ],
  },
  {
    id: '4-hero-top',
    minCount: 4,
    maxCount: 4,
    slots: [
      { x: 0, y: 0, w: 1, h: 0.6 },
      { x: 0, y: 0.6, w: 1 / 3, h: 0.4 },
      { x: 1 / 3, y: 0.6, w: 1 / 3, h: 0.4 },
      { x: 2 / 3, y: 0.6, w: 1 / 3, h: 0.4 },
    ],
  },
  {
    id: '4-bento',
    minCount: 4,
    maxCount: 4,
    slots: [
      { x: 0, y: 0, w: 0.62, h: 0.54 },
      { x: 0.62, y: 0, w: 0.38, h: 0.54 },
      { x: 0, y: 0.54, w: 0.38, h: 0.46 },
      { x: 0.38, y: 0.54, w: 0.62, h: 0.46 },
    ],
  },

  // 5-slot templates
  {
    id: '5-2plus3',
    minCount: 5,
    maxCount: 5,
    slots: [
      { x: 0, y: 0, w: 0.5, h: 0.52 },
      { x: 0.5, y: 0, w: 0.5, h: 0.52 },
      { x: 0, y: 0.52, w: 1 / 3, h: 0.48 },
      { x: 1 / 3, y: 0.52, w: 1 / 3, h: 0.48 },
      { x: 2 / 3, y: 0.52, w: 1 / 3, h: 0.48 },
    ],
  },
  {
    id: '5-hero-left',
    minCount: 5,
    maxCount: 5,
    slots: [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.5, y: 0, w: 0.25, h: 0.5 },
      { x: 0.75, y: 0, w: 0.25, h: 0.5 },
      { x: 0.5, y: 0.5, w: 0.25, h: 0.5 },
      { x: 0.75, y: 0.5, w: 0.25, h: 0.5 },
    ],
  },
  {
    id: '5-magazine',
    minCount: 5,
    maxCount: 5,
    slots: [
      { x: 0, y: 0, w: 0.6, h: 0.6 },
      { x: 0.6, y: 0, w: 0.4, h: 0.3 },
      { x: 0.6, y: 0.3, w: 0.4, h: 0.3 },
      { x: 0, y: 0.6, w: 0.5, h: 0.4 },
      { x: 0.5, y: 0.6, w: 0.5, h: 0.4 },
    ],
  },

  // 6-slot templates
  {
    id: '6-grid-3x2',
    minCount: 6,
    maxCount: 8,
    slots: [
      { x: 0, y: 0, w: 1 / 3, h: 0.5 },
      { x: 1 / 3, y: 0, w: 1 / 3, h: 0.5 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 0.5 },
      { x: 0, y: 0.5, w: 1 / 3, h: 0.5 },
      { x: 1 / 3, y: 0.5, w: 1 / 3, h: 0.5 },
      { x: 2 / 3, y: 0.5, w: 1 / 3, h: 0.5 },
    ],
  },
  {
    id: '6-hero-corner',
    minCount: 6,
    maxCount: 8,
    slots: [
      { x: 0, y: 0, w: 2 / 3, h: 2 / 3 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 1 / 3 },
      { x: 2 / 3, y: 1 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 0, y: 2 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 1 / 3, y: 2 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 2 / 3, y: 2 / 3, w: 1 / 3, h: 1 / 3 },
    ],
  },

  // 9-slot templates
  {
    id: '9-grid-3x3',
    minCount: 7,
    maxCount: 99,
    slots: [
      { x: 0, y: 0, w: 1 / 3, h: 1 / 3 },
      { x: 1 / 3, y: 0, w: 1 / 3, h: 1 / 3 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 1 / 3 },
      { x: 0, y: 1 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 1 / 3, y: 1 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 2 / 3, y: 1 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 0, y: 2 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 1 / 3, y: 2 / 3, w: 1 / 3, h: 1 / 3 },
      { x: 2 / 3, y: 2 / 3, w: 1 / 3, h: 1 / 3 },
    ],
  },
]

export function pickRecommendedTemplateId(itemCount: number): string {
  if (itemCount <= 2) return '2-split-v'
  if (itemCount === 3) return '3-hero-left'
  if (itemCount === 4) return '4-bento'
  if (itemCount === 5) return '5-2plus3'
  if (itemCount <= 8) return '6-hero-corner'
  return '9-grid-3x3'
}

export function getOrientedDims(item: CollageItem): { w: number; h: number } {
  const rawW = Math.max(1, item.image.width)
  const rawH = Math.max(1, item.image.height)
  if (item.rotation === 90 || item.rotation === 270) {
    return { w: rawH, h: rawW }
  }
  return { w: rawW, h: rawH }
}

export function getTrimmedDims(
  item: CollageItem,
  axis: 'vertical' | 'horizontal' | 'none',
  trimStartPct: number,
  trimEndPct: number,
): { w: number; h: number; fracStart: number; fracEnd: number } {
  const { w, h } = getOrientedDims(item)
  if (axis === 'none') {
    return { w, h, fracStart: 0, fracEnd: 0 }
  }
  const start = Math.max(0, Math.min(0.9, trimStartPct / 100))
  const end = Math.max(0, Math.min(0.9 - start, trimEndPct / 100))
  const remain = Math.max(0.05, 1 - start - end)
  if (axis === 'vertical') {
    return { w, h: Math.max(1, h * remain), fracStart: start, fracEnd: end }
  }
  return { w: Math.max(1, w * remain), h, fracStart: start, fracEnd: end }
}

function clampCanvasBudget(logicalW: number, logicalH: number): {
  finalW: number
  finalH: number
  scaleDown: number
  wasClamped: boolean
} {
  const safeW = Math.max(1, logicalW)
  const safeH = Math.max(1, logicalH)
  const maxDim = 8192
  // Keep total pixel area <= 16M px so Safari/iOS Canvas never silently drops output
  const maxArea = 16_000_000
  let scaleDown = 1
  if (safeW > maxDim || safeH > maxDim) {
    scaleDown = Math.min(scaleDown, maxDim / Math.max(safeW, safeH))
  }
  const area = safeW * scaleDown * (safeH * scaleDown)
  if (area > maxArea) {
    scaleDown *= Math.sqrt(maxArea / area)
  }
  const finalW = Math.max(1, Math.round(safeW * scaleDown))
  const finalH = Math.max(1, Math.round(safeH * scaleDown))
  return {
    finalW,
    finalH,
    scaleDown,
    wasClamped: scaleDown < 0.999,
  }
}

export function computeCollageLayout(
  items: readonly CollageItem[],
  config: CollageLayoutConfig,
): ComputedLayout {
  if (items.length === 0) {
    return {
      logicalW: 0,
      logicalH: 0,
      finalW: 0,
      finalH: 0,
      scaleDown: 1,
      wasClamped: false,
      cells: [],
    }
  }

  const gap = Math.max(0, Math.min(120, Number.isFinite(config.gap) ? config.gap : 0))
  const padding = Math.max(
    0,
    Math.min(160, Number.isFinite(config.padding) ? config.padding : 0),
  )
  const customSize = Math.max(
    120,
    Math.min(4096, Math.round(Number.isFinite(config.customAxisSize) ? config.customAxisSize : 1200)),
  )
  const outputWidth = Math.max(
    240,
    Math.min(4096, Math.round(Number.isFinite(config.outputWidth) ? config.outputWidth : 1600)),
  )

  const cells: PlacedCell[] = []
  let logicalW = 0
  let logicalH = 0

  if (config.layout === 'vertical') {
    const dims = items.map((it) =>
      getTrimmedDims(it, 'vertical', it.trimStartPct, it.trimEndPct),
    )
    let maxW = 0
    let minW = Number.POSITIVE_INFINITY
    for (const d of dims) {
      if (d.w > maxW) maxW = d.w
      if (d.w < minW) minW = d.w
    }
    const targetW =
      config.stitchSizeMode === 'max'
        ? Math.min(3200, maxW)
        : config.stitchSizeMode === 'min'
          ? Math.max(64, Math.min(3200, minW))
          : config.stitchSizeMode === 'custom'
            ? customSize
            : Math.min(3200, maxW)

    let curY = padding
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      const d = dims[i]
      const drawW = config.stitchSizeMode === 'original' ? Math.min(targetW, d.w) : targetW
      const scale = drawW / Math.max(1, d.w)
      const drawH = Math.max(1, Math.round(d.h * scale))
      let drawX = padding
      if (config.stitchSizeMode === 'original' && drawW < targetW) {
        if (config.crossAlign === 'center') drawX = padding + (targetW - drawW) / 2
        else if (config.crossAlign === 'end') drawX = padding + (targetW - drawW)
      }
      cells.push({
        itemIndex: i,
        itemId: it.id,
        x: drawX,
        y: curY,
        w: drawW,
        h: drawH,
        fit: 'cover',
        trimStartPct: it.trimStartPct,
        trimEndPct: it.trimEndPct,
        trimAxis: 'vertical',
        isSubtitleStrip: false,
      })
      curY += drawH + gap
    }
    logicalW = targetW + padding * 2
    logicalH = Math.max(1, curY - gap + padding)
  } else if (config.layout === 'horizontal') {
    const dims = items.map((it) =>
      getTrimmedDims(it, 'horizontal', it.trimStartPct, it.trimEndPct),
    )
    let maxH = 0
    let minH = Number.POSITIVE_INFINITY
    for (const d of dims) {
      if (d.h > maxH) maxH = d.h
      if (d.h < minH) minH = d.h
    }
    const targetH =
      config.stitchSizeMode === 'max'
        ? Math.min(2400, maxH)
        : config.stitchSizeMode === 'min'
          ? Math.max(64, Math.min(2400, minH))
          : config.stitchSizeMode === 'custom'
            ? customSize
            : Math.min(2400, maxH)

    let curX = padding
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      const d = dims[i]
      const drawH = config.stitchSizeMode === 'original' ? Math.min(targetH, d.h) : targetH
      const scale = drawH / Math.max(1, d.h)
      const drawW = Math.max(1, Math.round(d.w * scale))
      let drawY = padding
      if (config.stitchSizeMode === 'original' && drawH < targetH) {
        if (config.crossAlign === 'center') drawY = padding + (targetH - drawH) / 2
        else if (config.crossAlign === 'end') drawY = padding + (targetH - drawH)
      }
      cells.push({
        itemIndex: i,
        itemId: it.id,
        x: curX,
        y: drawY,
        w: drawW,
        h: drawH,
        fit: 'cover',
        trimStartPct: it.trimStartPct,
        trimEndPct: it.trimEndPct,
        trimAxis: 'horizontal',
        isSubtitleStrip: false,
      })
      curX += drawW + gap
    }
    logicalW = Math.max(1, curX - gap + padding)
    logicalH = targetH + padding * 2
  } else if (config.layout === 'subtitle') {
    const firstDim = getTrimmedDims(items[0], 'vertical', items[0].trimStartPct, items[0].trimEndPct)
    const targetW =
      config.stitchSizeMode === 'custom' ? customSize : Math.min(2400, firstDim.w)
    const stripRatio = Math.max(
      8,
      Math.min(55, Number.isFinite(config.subtitleRatioPct) ? config.subtitleRatioPct : 22),
    )

    let curY = padding
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      const isStrip = i > 0
      const trimStart = isStrip
        ? Math.max(0, Math.min(92, 100 - stripRatio - it.trimEndPct + it.trimStartPct))
        : it.trimStartPct
      const trimEnd = it.trimEndPct
      const d = getTrimmedDims(it, 'vertical', trimStart, trimEnd)
      const scale = targetW / Math.max(1, d.w)
      const drawH = Math.max(1, Math.round(d.h * scale))
      cells.push({
        itemIndex: i,
        itemId: it.id,
        x: padding,
        y: curY,
        w: targetW,
        h: drawH,
        fit: 'cover',
        trimStartPct: trimStart,
        trimEndPct: trimEnd,
        trimAxis: 'vertical',
        isSubtitleStrip: isStrip,
      })
      curY += drawH + gap
    }
    logicalW = targetW + padding * 2
    logicalH = Math.max(1, curY - gap + padding)
  } else if (config.layout === 'template') {
    const tpl =
      COLLAGE_TEMPLATES.find((t) => t.id === config.templateId) ?? COLLAGE_TEMPLATES[0]
    const aspect = CANVAS_ASPECT_MAP[config.canvasAspect] ?? 1
    logicalW = outputWidth
    logicalH = Math.max(160, Math.round(outputWidth / aspect))

    const innerW = Math.max(40, logicalW - padding * 2)
    const innerH = Math.max(40, logicalH - padding * 2)
    const halfGap = gap / 2

    tpl.slots.forEach((slot, slotIdx) => {
      if (slotIdx >= items.length) return
      const it = items[slotIdx]
      const rawX = padding + slot.x * innerW
      const rawY = padding + slot.y * innerH
      const rawR = padding + (slot.x + slot.w) * innerW
      const rawB = padding + (slot.y + slot.h) * innerH

      const insetL = slot.x > 0.001 ? halfGap : 0
      const insetT = slot.y > 0.001 ? halfGap : 0
      const insetR = slot.x + slot.w < 0.999 ? halfGap : 0
      const insetB = slot.y + slot.h < 0.999 ? halfGap : 0

      const x = rawX + insetL
      const y = rawY + insetT
      const w = Math.max(8, rawR - insetR - x)
      const h = Math.max(8, rawB - insetB - y)

      cells.push({
        itemIndex: slotIdx,
        itemId: it.id,
        x,
        y,
        w,
        h,
        fit: config.fit,
        trimStartPct: 0,
        trimEndPct: 0,
        trimAxis: 'none',
        isSubtitleStrip: false,
      })
    })
  } else if (config.layout === 'masonry') {
    const cols = Math.max(2, Math.min(5, Math.round(Number.isFinite(config.columns) ? config.columns : 3)))
    logicalW = outputWidth
    const innerW = Math.max(80, logicalW - padding * 2)
    const colW = Math.max(24, (innerW - gap * (cols - 1)) / cols)
    const colHeights = new Array<number>(cols).fill(padding)

    items.forEach((it, idx) => {
      let bestCol = 0
      for (let c = 1; c < cols; c++) {
        if (colHeights[c] < colHeights[bestCol]) bestCol = c
      }
      const d = getOrientedDims(it)
      const h = Math.max(16, Math.round((d.h * colW) / Math.max(1, d.w)))
      const x = padding + bestCol * (colW + gap)
      const y = colHeights[bestCol]
      cells.push({
        itemIndex: idx,
        itemId: it.id,
        x,
        y,
        w: colW,
        h,
        fit: 'cover',
        trimStartPct: 0,
        trimEndPct: 0,
        trimAxis: 'none',
        isSubtitleStrip: false,
      })
      colHeights[bestCol] = y + h + gap
    })
    const maxColH = Math.max(...colHeights)
    logicalH = Math.max(1, maxColH - gap + padding)
  } else {
    // 'grid'
    const cols = Math.max(1, Math.min(6, Math.round(Number.isFinite(config.columns) ? config.columns : 2)))
    const rows = Math.ceil(items.length / cols)
    const innerW = Math.max(80, outputWidth - padding * 2)
    const cellW = Math.max(24, (innerW - (cols - 1) * gap) / cols)
    const ratioMap: Record<CollageLayoutConfig['cellAspect'], number> = {
      '1:1': 1,
      '4:3': 3 / 4,
      '3:4': 4 / 3,
      '16:9': 9 / 16,
      '9:16': 16 / 9,
      '3:2': 2 / 3,
      '2:3': 3 / 2,
    }
    const cellH = Math.max(24, Math.round(cellW * (ratioMap[config.cellAspect] ?? 1)))
    logicalW = outputWidth
    logicalH = Math.max(1, padding * 2 + rows * cellH + (rows - 1) * gap)

    items.forEach((it, idx) => {
      const c = idx % cols
      const r = Math.floor(idx / cols)
      cells.push({
        itemIndex: idx,
        itemId: it.id,
        x: padding + c * (cellW + gap),
        y: padding + r * (cellH + gap),
        w: cellW,
        h: cellH,
        fit: config.fit,
        trimStartPct: 0,
        trimEndPct: 0,
        trimAxis: 'none',
        isSubtitleStrip: false,
      })
    })
  }

  const budget = clampCanvasBudget(logicalW, logicalH)
  return {
    logicalW,
    logicalH,
    finalW: budget.finalW,
    finalH: budget.finalH,
    scaleDown: budget.scaleDown,
    wasClamped: budget.wasClamped,
    cells,
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  if (rad <= 0.1) {
    ctx.rect(x, y, w, h)
  } else {
    ctx.moveTo(x + rad, y)
    ctx.arcTo(x + w, y, x + w, y + h, rad)
    ctx.arcTo(x + w, y + h, x, y + h, rad)
    ctx.arcTo(x, y + h, x, y, rad)
    ctx.arcTo(x, y, x + w, y, rad)
    ctx.closePath()
  }
}

function drawGradientBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  preset: GradientPreset,
) {
  const rad = ((preset.angle - 90) * Math.PI) / 180
  const halfDiag = Math.hypot(w, h) / 2
  const cx = w / 2
  const cy = h / 2
  const dx = Math.cos(rad) * halfDiag
  const dy = Math.sin(rad) * halfDiag
  const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy)
  grad.addColorStop(0, preset.from)
  if (preset.via) grad.addColorStop(0.5, preset.via)
  grad.addColorStop(1, preset.to)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
}

function drawCellImage(
  ctx: CanvasRenderingContext2D,
  item: CollageItem,
  cell: PlacedCell,
  radius: number,
  borderWidth: number,
  borderColor: string,
  shadowStrength: number,
) {
  const { x, y, w, h, fit } = cell

  // Drop shadow behind rounded card
  if (shadowStrength > 0) {
    ctx.save()
    const alpha = Math.min(0.45, (shadowStrength / 100) * 0.36)
    const blur = Math.max(4, Math.min(48, (shadowStrength / 100) * 28))
    const offsetY = Math.max(2, Math.min(20, (shadowStrength / 100) * 10))
    ctx.shadowColor = `rgba(15, 23, 42, ${alpha.toFixed(3)})`
    ctx.shadowBlur = blur
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = offsetY
    ctx.fillStyle = 'rgba(0,0,0,1)'
    drawRoundedRectPath(ctx, x, y, w, h, radius)
    ctx.fill()
    ctx.restore()
  }

  // Clipped image draw
  ctx.save()
  drawRoundedRectPath(ctx, x, y, w, h, radius)
  ctx.clip()

  const trimmed = getTrimmedDims(item, cell.trimAxis, cell.trimStartPct, cell.trimEndPct)
  const oriented = getOrientedDims(item)
  const zoom = Math.max(1, Math.min(3, Number.isFinite(item.zoom) ? item.zoom : 1))
  const panX = Math.max(-1, Math.min(1, Number.isFinite(item.panX) ? item.panX : 0))
  const panY = Math.max(-1, Math.min(1, Number.isFinite(item.panY) ? item.panY : 0))

  const baseScale =
    fit === 'cover'
      ? Math.max(w / Math.max(1, trimmed.w), h / Math.max(1, trimmed.h))
      : Math.min(w / Math.max(1, trimmed.w), h / Math.max(1, trimmed.h))

  const scale = baseScale * zoom
  const drawnTrimW = trimmed.w * scale
  const drawnTrimH = trimmed.h * scale

  // Allowable pan overflow in cell coordinates
  const overflowX = Math.max(0, (drawnTrimW - w) / 2)
  const overflowY = Math.max(0, (drawnTrimH - h) / 2)

  // Center of the trimmed sub-region inside the full oriented image
  const fullScaledW = oriented.w * scale
  const fullScaledH = oriented.h * scale

  let trimShiftX = 0
  let trimShiftY = 0
  if (cell.trimAxis === 'vertical') {
    const visibleCenterFrac = trimmed.fracStart + (1 - trimmed.fracStart - trimmed.fracEnd) / 2
    trimShiftY = (0.5 - visibleCenterFrac) * fullScaledH
  } else if (cell.trimAxis === 'horizontal') {
    const visibleCenterFrac = trimmed.fracStart + (1 - trimmed.fracStart - trimmed.fracEnd) / 2
    trimShiftX = (0.5 - visibleCenterFrac) * fullScaledW
  }

  const centerX = x + w / 2 + panX * overflowX + trimShiftX
  const centerY = y + h / 2 + panY * overflowY + trimShiftY

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.translate(centerX, centerY)
  if (item.flipH) ctx.scale(-1, 1)
  if (item.rotation !== 0) {
    ctx.rotate((item.rotation * Math.PI) / 180)
  }

  const rawW = item.image.width * scale
  const rawH = item.image.height * scale
  ctx.drawImage(item.image.element, -rawW / 2, -rawH / 2, rawW, rawH)
  ctx.restore()

  // Crisp inner/edge border stroke
  if (borderWidth > 0) {
    ctx.save()
    drawRoundedRectPath(
      ctx,
      x + borderWidth / 2,
      y + borderWidth / 2,
      Math.max(1, w - borderWidth),
      Math.max(1, h - borderWidth),
      Math.max(0, radius - borderWidth / 2),
    )
    ctx.strokeStyle = borderColor
    ctx.lineWidth = borderWidth
    ctx.stroke()
    ctx.restore()
  }
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  cell: PlacedCell,
  text: string,
  position: BadgePosition,
) {
  if (!text) return
  const fontSize = Math.max(13, Math.min(28, Math.round(Math.min(cell.w, cell.h) * 0.06)))
  ctx.save()
  ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans", sans-serif`
  const metrics = ctx.measureText(text)
  const padX = Math.round(fontSize * 0.65)
  const padY = Math.round(fontSize * 0.35)
  const pillW = Math.min(cell.w - 16, Math.ceil(metrics.width) + padX * 2)
  const pillH = fontSize + padY * 2
  const margin = Math.max(10, Math.round(fontSize * 0.65))

  let bx = cell.x + margin
  let by = cell.y + margin
  if (position === 'bottom-left') {
    by = cell.y + cell.h - margin - pillH
  } else if (position === 'bottom-center') {
    bx = cell.x + (cell.w - pillW) / 2
    by = cell.y + cell.h - margin - pillH
  }

  drawRoundedRectPath(ctx, bx, by, pillW, pillH, pillH / 2)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, bx + pillW / 2, by + pillH / 2 + 0.5, pillW - padX)
  ctx.restore()
}

export function renderCollageToCanvas(
  canvas: HTMLCanvasElement,
  items: readonly CollageItem[],
  config: CollageLayoutConfig,
  layoutInfo?: ComputedLayout,
): ComputedLayout {
  const computed = layoutInfo ?? computeCollageLayout(items, config)
  if (computed.cells.length === 0) return computed

  const ctx = canvas.getContext('2d')
  if (!ctx) return computed

  canvas.width = computed.finalW
  canvas.height = computed.finalH

  ctx.save()
  ctx.scale(computed.scaleDown, computed.scaleDown)
  ctx.clearRect(0, 0, computed.logicalW, computed.logicalH)

  if (config.bgMode === 'gradient') {
    const preset =
      COLLAGE_GRADIENTS.find((g) => g.id === config.gradientId) ?? COLLAGE_GRADIENTS[0]
    drawGradientBackground(ctx, computed.logicalW, computed.logicalH, preset)
  } else if (config.bgMode === 'solid' || config.opaqueExport) {
    ctx.fillStyle = config.bgColor
    ctx.fillRect(0, 0, computed.logicalW, computed.logicalH)
  }

  const radius = Math.max(0, Math.min(80, config.radius))
  const borderWidth = Math.max(0, Math.min(20, config.borderWidth))
  const shadowStrength = Math.max(0, Math.min(100, config.shadowStrength))

  for (const cell of computed.cells) {
    const item = items[cell.itemIndex]
    if (!item) continue
    drawCellImage(
      ctx,
      item,
      cell,
      radius,
      borderWidth,
      config.borderColor,
      shadowStrength,
    )
    if (config.badgeMode === 'numbers') {
      drawBadge(ctx, cell, String(cell.itemIndex + 1), config.badgePosition)
    } else if (config.badgeMode === 'captions' && item.caption.trim()) {
      drawBadge(ctx, cell, item.caption.trim(), config.badgePosition)
    }
  }

  ctx.restore()
  return computed
}

/**
 * Detects overlapping vertical region between the bottom of `prev` and top of `next`
 * (e.g. scrolling chat / web screenshots) and returns suggested trimStartPct for `next` (0..45).
 */
export function detectVerticalOverlapPct(
  prev: CollageItem,
  next: CollageItem,
): number {
  const sampleW = 96
  const sampleGray = (item: CollageItem): { w: number; h: number; lum: Uint8Array } | null => {
    const dims = getOrientedDims(item)
    const sampleH = Math.max(24, Math.min(480, Math.round((dims.h * sampleW) / Math.max(1, dims.w))))
    const c = document.createElement('canvas')
    c.width = sampleW
    c.height = sampleH
    const ctx = c.getContext('2d')
    if (!ctx) return null
    ctx.translate(sampleW / 2, sampleH / 2)
    if (item.flipH) ctx.scale(-1, 1)
    if (item.rotation !== 0) ctx.rotate((item.rotation * Math.PI) / 180)
    const scaleX = sampleW / dims.w
    const scaleY = sampleH / dims.h
    const dw = item.image.width * (item.rotation === 90 || item.rotation === 270 ? scaleY : scaleX)
    const dh = item.image.height * (item.rotation === 90 || item.rotation === 270 ? scaleX : scaleY)
    ctx.drawImage(item.image.element, -dw / 2, -dh / 2, dw, dh)
    const { data } = ctx.getImageData(0, 0, sampleW, sampleH)
    const lum = new Uint8Array(sampleW * sampleH)
    for (let i = 0, p = 0; i < lum.length; i++, p += 4) {
      lum[i] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8
    }
    return { w: sampleW, h: sampleH, lum }
  }

  const a = sampleGray(prev)
  const b = sampleGray(next)
  if (!a || !b) return 0

  const minOverlap = Math.max(8, Math.round(b.h * 0.05))
  const maxOverlap = Math.min(Math.floor(a.h * 0.45), Math.floor(b.h * 0.45))
  if (maxOverlap <= minOverlap) return 0

  let bestH = 0
  let bestScore = Number.POSITIVE_INFINITY

  // Compare candidate overlap heights using interior pixels (skipping 8% left/right scrollbar edges)
  const xStart = Math.floor(sampleW * 0.08)
  const xEnd = Math.ceil(sampleW * 0.92)

  for (let ov = minOverlap; ov <= maxOverlap; ov++) {
    let diffSum = 0
    let mean = 0
    let sqSum = 0
    let count = 0
    const rowStep = ov > 40 ? 2 : 1
    for (let r = 0; r < ov; r += rowStep) {
      const rowA = (a.h - ov + r) * sampleW
      const rowB = r * sampleW
      for (let x = xStart; x < xEnd; x += 2) {
        const va = a.lum[rowA + x]
        const vb = b.lum[rowB + x]
        diffSum += Math.abs(va - vb)
        mean += vb
        sqSum += vb * vb
        count++
      }
    }
    if (count === 0) continue
    const mad = diffSum / count
    const avg = mean / count
    const variance = sqSum / count - avg * avg
    // Require real texture/content variance so solid-color footers don't falsely trigger
    if (variance < 160) continue
    if (mad < 11 && mad < bestScore) {
      bestScore = mad
      bestH = ov
    }
  }

  if (bestH <= 0) return 0
  return Math.max(0, Math.min(45, Math.round((bestH / b.h) * 100)))
}

const COLLAGE_DEMO_PHOTOS: Array<{ url: string; name: string }> = [
  { url: '/demo/tools/exif-frame-harbor.webp', name: '01-harbor-morning.webp' },
  { url: '/demo/tools/metadata-tokyo.webp', name: '02-tokyo-street.webp' },
  { url: '/demo/tools/watermark-ceramics.webp', name: '03-studio-ceramics.webp' },
  { url: '/demo/tools/compressor-coast.webp', name: '04-coastal-sails.webp' },
]

/**
 * Loads 4 cohesive editorial demo photographs so users can explore
 * templates, vertical/horizontal stitching, masonry, and subtitle stitch in one click.
 * Falls back to procedural canvases only when static assets are unreachable.
 */
export async function createCollageDemoFiles(): Promise<File[]> {
  const fetched = await Promise.all(
    COLLAGE_DEMO_PHOTOS.map((item) => fetchDemoImageFile(item.url, item.name)),
  )
  const realFiles = fetched.filter((f): f is File => f !== null)
  if (realFiles.length === COLLAGE_DEMO_PHOTOS.length) {
    return realFiles
  }

  const specs: Array<{
    name: string
    w: number
    h: number
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  }> = [
    {
      name: '01-dawn-peaks.png',
      w: 1200,
      h: 900,
      draw: (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, '#1e3a5f')
        g.addColorStop(0.55, '#d97757')
        g.addColorStop(1, '#f4d3a1')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#fff5e4'
        ctx.beginPath()
        ctx.arc(w * 0.72, h * 0.3, 96, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#23344d'
        ctx.beginPath()
        ctx.moveTo(0, h * 0.72)
        ctx.lineTo(w * 0.28, h * 0.44)
        ctx.lineTo(w * 0.56, h * 0.64)
        ctx.lineTo(w * 0.82, h * 0.38)
        ctx.lineTo(w, h * 0.58)
        ctx.lineTo(w, h)
        ctx.lineTo(0, h)
        ctx.closePath()
        ctx.fill()
      },
    },
    {
      name: '02-coastal-tide.png',
      w: 900,
      h: 1200,
      draw: (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h)
        g.addColorStop(0, '#0f4c5c')
        g.addColorStop(0.5, '#2a9d8f')
        g.addColorStop(1, '#e9c46a')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
        for (let k = 0; k < 5; k++) {
          ctx.fillStyle = `rgba(255, 255, 255, ${(0.12 + k * 0.05).toFixed(2)})`
          ctx.beginPath()
          const yBase = h * (0.42 + k * 0.12)
          ctx.moveTo(0, h)
          for (let x = 0; x <= w; x += 24) {
            ctx.lineTo(x, yBase + Math.sin(x * 0.015 + k) * 28)
          }
          ctx.lineTo(w, h)
          ctx.closePath()
          ctx.fill()
        }
      },
    },
    {
      name: '03-botanical-study.png',
      w: 1000,
      h: 1000,
      draw: (ctx, w, h) => {
        ctx.fillStyle = '#f4efe6'
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#2d5a4c'
        ctx.beginPath()
        ctx.arc(w * 0.5, h * 0.5, 310, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#e76f51'
        ctx.beginPath()
        ctx.arc(w * 0.5, h * 0.44, 150, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#f4efe6'
        ctx.lineWidth = 10
        ctx.beginPath()
        ctx.moveTo(w * 0.5, h * 0.22)
        ctx.lineTo(w * 0.5, h * 0.78)
        ctx.stroke()
      },
    },
    {
      name: '04-midnight-arch.png',
      w: 1200,
      h: 800,
      draw: (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, '#141b2d')
        g.addColorStop(1, '#30436b')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#f5e6ca'
        ctx.beginPath()
        ctx.arc(w * 0.5, h * 0.72, 260, Math.PI, 0)
        ctx.lineTo(w * 0.5 + 260, h)
        ctx.lineTo(w * 0.5 - 260, h)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#c8553d'
        ctx.beginPath()
        ctx.arc(w * 0.5, h * 0.55, 86, 0, Math.PI * 2)
        ctx.fill()
      },
    },
  ]

  const files: File[] = []
  for (const s of specs) {
    const canvas = document.createElement('canvas')
    canvas.width = s.w
    canvas.height = s.h
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    s.draw(ctx, s.w, s.h)
    const blob = await canvasToBlob(canvas, 'image/png', 1)
    files.push(new File([blob], s.name, { type: 'image/png' }))
  }
  return files
}
