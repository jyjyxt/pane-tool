import type { LocaleId } from '#/i18n/types'
import {
  FORMAT_META,
  canvasToBlob,
  type LoadedImage,
  type OutputImageFormat,
} from './imageUtils'

export type RecipeExportFormat = 'image/webp' | 'image/jpeg' | 'image/png'
export type RecipeResizeMode = 'fit' | 'cover'
export type RecipeFilterPreset =
  | 'none'
  | 'grayscale'
  | 'vivid'
  | 'warm'
  | 'cool'
  | 'high-contrast'
export type RecipeWatermarkPos =
  | 'bottom-right'
  | 'bottom-left'
  | 'top-right'
  | 'top-left'
  | 'center'

export interface ImageRecipe {
  name: string
  resize: {
    enabled: boolean
    maxWidth: number
    maxHeight: number
    mode: RecipeResizeMode
  }
  filter: {
    enabled: boolean
    preset: RecipeFilterPreset
    brightness: number
    contrast: number
  }
  watermark: {
    enabled: boolean
    text: string
    position: RecipeWatermarkPos
    tiled: boolean
    density: number
    angle: number
    opacity: number
    size: number
    color: string
  }
  export: {
    format: RecipeExportFormat
    quality: number
    suffix: string
    matteColor: string
  }
}

export interface RecipePresetItem {
  id: string
  copy: Record<
    LocaleId,
    {
      name: string
      summary: string
      steps: string[]
    }
  >
  recipe: ImageRecipe
}

export const DEFAULT_IMAGE_RECIPE: ImageRecipe = {
  name: 'Web Optimized',
  resize: {
    enabled: true,
    maxWidth: 1280,
    maxHeight: 1280,
    mode: 'fit',
  },
  filter: {
    enabled: false,
    preset: 'none',
    brightness: 100,
    contrast: 100,
  },
  watermark: {
    enabled: false,
    text: '',
    position: 'bottom-right',
    tiled: false,
    density: 50,
    angle: 0,
    opacity: 0.45,
    size: 28,
    color: '#ffffff',
  },
  export: {
    format: 'image/webp',
    quality: 82,
    suffix: '-web',
    matteColor: '#ffffff',
  },
}

export const BUILTIN_RECIPE_PRESETS: readonly RecipePresetItem[] = [
  {
    id: 'blog-webp',
    copy: {
      en: {
        name: 'Blog & Article WebP',
        summary: 'Fit within 1080px, strip EXIF, export crisp WebP',
        steps: ['Fit ≤1080px', 'Strip EXIF', 'WebP 82%'],
      },
      'zh-CN': {
        name: '公众号 / 博客配图',
        summary: '限制宽 1080px + 自动去 EXIF + 高清 WebP 压缩',
        steps: ['缩放 ≤1080px', '去 EXIF', 'WebP 82%'],
      },
      ja: {
        name: 'ブログ記事用 WebP',
        summary: '最大幅 1080px に縮小・EXIF 削除・高画質 WebP 変換',
        steps: ['縮小 ≤1080px', 'EXIF削除', 'WebP 82%'],
      },
    },
    recipe: {
      name: 'Blog WebP',
      resize: { enabled: true, maxWidth: 1080, maxHeight: 1920, mode: 'fit' },
      filter: { enabled: false, preset: 'none', brightness: 100, contrast: 100 },
      watermark: {
        enabled: false,
        text: '',
        position: 'bottom-right',
        tiled: false,
        density: 50,
        angle: 0,
        opacity: 0.45,
        size: 28,
        color: '#ffffff',
      },
      export: {
        format: 'image/webp',
        quality: 82,
        suffix: '-blog',
        matteColor: '#ffffff',
      },
    },
  },
  {
    id: 'social-3x4',
    copy: {
      en: {
        name: 'Social 3:4 + Watermark',
        summary: 'Center-crop 1080×1440, corner watermark, JPEG 88%',
        steps: ['Crop 1080×1440', 'Watermark', 'JPEG 88%'],
      },
      'zh-CN': {
        name: '小红书 3:4 裁切 + 水印',
        summary: '居中裁切 1080×1440 + 右下角水印 + JPEG 88%',
        steps: ['裁切 3:4', '角标水印', 'JPEG 88%'],
      },
      ja: {
        name: 'SNS 3:4 切り抜き＋透かし',
        summary: '中央 1080×1440 クロップ・右下透かし・JPEG 88%',
        steps: ['3:4 切抜', '透かし', 'JPEG 88%'],
      },
    },
    recipe: {
      name: 'Social 3:4',
      resize: { enabled: true, maxWidth: 1080, maxHeight: 1440, mode: 'cover' },
      filter: { enabled: true, preset: 'vivid', brightness: 102, contrast: 104 },
      watermark: {
        enabled: true,
        text: '',
        position: 'bottom-right',
        tiled: false,
        density: 50,
        angle: 0,
        opacity: 0.6,
        size: 32,
        color: '#ffffff',
      },
      export: {
        format: 'image/jpeg',
        quality: 88,
        suffix: '-social',
        matteColor: '#ffffff',
      },
    },
  },
  {
    id: 'ecommerce-square',
    copy: {
      en: {
        name: 'E-Commerce Square 1200',
        summary: 'Square 1200×1200 cover crop + vivid tone + WebP 80%',
        steps: ['1200×1200', 'Vivid', 'WebP 80%'],
      },
      'zh-CN': {
        name: '电商主图 1:1 批处理',
        summary: '居中裁切 1200×1200 + 提亮提鲜 + WebP 80%',
        steps: ['1:1 主图', '色彩提鲜', 'WebP 80%'],
      },
      ja: {
        name: 'EC 商品 1:1 バッチ',
        summary: '1200×1200 正方形クロップ＋鮮やか補正＋WebP 80%',
        steps: ['1200×1200', '鮮やか', 'WebP 80%'],
      },
    },
    recipe: {
      name: 'Square 1200',
      resize: { enabled: true, maxWidth: 1200, maxHeight: 1200, mode: 'cover' },
      filter: { enabled: true, preset: 'vivid', brightness: 103, contrast: 105 },
      watermark: {
        enabled: false,
        text: '',
        position: 'center',
        tiled: true,
        density: 50,
        angle: -24,
        opacity: 0.25,
        size: 30,
        color: '#ffffff',
      },
      export: {
        format: 'image/webp',
        quality: 80,
        suffix: '-sq1200',
        matteColor: '#ffffff',
      },
    },
  },
  {
    id: 'privacy-clean',
    copy: {
      en: {
        name: 'Privacy Clean + Light Shrink',
        summary: 'Keep dimensions, strip EXIF/GPS, save as clean JPEG 85%',
        steps: ['Keep Size', 'Strip EXIF', 'JPEG 85%'],
      },
      'zh-CN': {
        name: '去隐私元数据 + 轻度压缩',
        summary: '保留原始尺寸，彻底清空 EXIF/GPS 信息并轻度压缩',
        steps: ['原尺寸', '清空 EXIF', 'JPEG 85%'],
      },
      ja: {
        name: 'EXIF 完全削除＋軽量圧縮',
        summary: '解像度を保ったまま EXIF/GPS を消去して JPEG 85% 保存',
        steps: ['元サイズ', 'EXIF削除', 'JPEG 85%'],
      },
    },
    recipe: {
      name: 'Privacy Clean',
      resize: { enabled: false, maxWidth: 1920, maxHeight: 1920, mode: 'fit' },
      filter: { enabled: false, preset: 'none', brightness: 100, contrast: 100 },
      watermark: {
        enabled: false,
        text: '',
        position: 'bottom-right',
        tiled: false,
        density: 50,
        angle: 0,
        opacity: 0.4,
        size: 28,
        color: '#ffffff',
      },
      export: {
        format: 'image/jpeg',
        quality: 85,
        suffix: '-clean',
        matteColor: '#ffffff',
      },
    },
  },
] as const

export function matchesRecipePreset(
  current: ImageRecipe,
  target: ImageRecipe,
): boolean {
  if (current.resize.enabled !== target.resize.enabled) return false
  if (
    current.resize.enabled &&
    (current.resize.mode !== target.resize.mode ||
      current.resize.maxWidth !== target.resize.maxWidth ||
      current.resize.maxHeight !== target.resize.maxHeight)
  ) {
    return false
  }

  if (current.filter.enabled !== target.filter.enabled) return false
  if (
    current.filter.enabled &&
    (current.filter.preset !== target.filter.preset ||
      current.filter.brightness !== target.filter.brightness ||
      current.filter.contrast !== target.filter.contrast)
  ) {
    return false
  }

  if (current.watermark.enabled !== target.watermark.enabled) return false
  if (current.watermark.enabled) {
    const textMatches =
      target.watermark.text === ''
        ? true
        : current.watermark.text === target.watermark.text
    if (
      !textMatches ||
      current.watermark.tiled !== target.watermark.tiled ||
      (!current.watermark.tiled &&
        current.watermark.position !== target.watermark.position) ||
      (current.watermark.tiled &&
        current.watermark.density !== target.watermark.density) ||
      current.watermark.angle !== target.watermark.angle ||
      Math.round(current.watermark.opacity * 100) !==
        Math.round(target.watermark.opacity * 100) ||
      current.watermark.size !== target.watermark.size ||
      current.watermark.color.toLowerCase() !== target.watermark.color.toLowerCase()
    ) {
      return false
    }
  }

  if (current.export.format !== target.export.format) return false
  if (
    current.export.format !== 'image/png' &&
    current.export.quality !== target.export.quality
  ) {
    return false
  }
  return true
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  for (const b of bytes) {
    binary += String.fromCharCode(b)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4))
  const binary = atob(base64 + pad)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder().decode(bytes)
}

/**
 * Compact pure-frontend URL serialization so any user can share a multi-step
 * image recipe via a single link with zero backend storage.
 */
export function encodeRecipeToQuery(recipe: ImageRecipe): string {
  const compact = {
    v: 1,
    n: recipe.name.slice(0, 48),
    r: recipe.resize.enabled
      ? [
          1,
          recipe.resize.maxWidth,
          recipe.resize.maxHeight,
          recipe.resize.mode === 'cover' ? 'c' : 'f',
        ]
      : [0],
    f: recipe.filter.enabled
      ? [1, recipe.filter.preset, recipe.filter.brightness, recipe.filter.contrast]
      : [0],
    w: recipe.watermark.enabled
      ? [
          1,
          recipe.watermark.text.slice(0, 80),
          recipe.watermark.tiled ? 'tile' : recipe.watermark.position,
          recipe.watermark.opacity,
          recipe.watermark.size,
          recipe.watermark.color,
          recipe.watermark.density,
          recipe.watermark.angle,
        ]
      : [0],
    e: [
      recipe.export.format,
      recipe.export.quality,
      recipe.export.suffix.slice(0, 24),
      recipe.export.matteColor,
    ],
  }
  return toBase64Url(JSON.stringify(compact))
}

const VALID_FORMATS = new Set<RecipeExportFormat>([
  'image/webp',
  'image/jpeg',
  'image/png',
])
const VALID_FILTERS = new Set<RecipeFilterPreset>([
  'none',
  'grayscale',
  'vivid',
  'warm',
  'cool',
  'high-contrast',
])
const VALID_POSITIONS = new Set<RecipeWatermarkPos>([
  'bottom-right',
  'bottom-left',
  'top-right',
  'top-left',
  'center',
])

export function decodeRecipeFromQuery(raw: string | null | undefined): ImageRecipe | null {
  if (!raw || typeof raw !== 'string') return null
  try {
    const parsed = JSON.parse(fromBase64Url(raw)) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return null

    const r = Array.isArray(parsed.r) ? parsed.r : []
    const f = Array.isArray(parsed.f) ? parsed.f : []
    const w = Array.isArray(parsed.w) ? parsed.w : []
    const e = Array.isArray(parsed.e) ? parsed.e : []

    const format = VALID_FORMATS.has(e[0] as RecipeExportFormat)
      ? (e[0] as RecipeExportFormat)
      : DEFAULT_IMAGE_RECIPE.export.format

    const filterPreset = VALID_FILTERS.has(f[1] as RecipeFilterPreset)
      ? (f[1] as RecipeFilterPreset)
      : 'none'

    const isTiled = w[2] === 'tile'
    const wmPos = VALID_POSITIONS.has(w[2] as RecipeWatermarkPos)
      ? (w[2] as RecipeWatermarkPos)
      : 'bottom-right'

    return {
      name:
        typeof parsed.n === 'string' && parsed.n.trim()
          ? parsed.n.trim().slice(0, 48)
          : DEFAULT_IMAGE_RECIPE.name,
      resize: {
        enabled: r[0] === 1,
        maxWidth: clampNum(r[1], 64, 8192, DEFAULT_IMAGE_RECIPE.resize.maxWidth),
        maxHeight: clampNum(r[2], 64, 8192, DEFAULT_IMAGE_RECIPE.resize.maxHeight),
        mode: r[3] === 'c' ? 'cover' : 'fit',
      },
      filter: {
        enabled: f[0] === 1,
        preset: filterPreset,
        brightness: clampNum(f[2], 50, 160, 100),
        contrast: clampNum(f[3], 50, 160, 100),
      },
      watermark: {
        enabled: w[0] === 1,
        text:
          typeof w[1] === 'string'
            ? w[1].slice(0, 80)
            : DEFAULT_IMAGE_RECIPE.watermark.text,
        position: wmPos,
        tiled: isTiled,
        density: clampNum(w[6], 10, 100, 50),
        angle: clampNum(w[7], -90, 90, isTiled ? -24 : 0),
        opacity: clampNum(w[3], 0.05, 1, 0.5),
        size: clampNum(w[4], 12, 160, 28),
        color:
          typeof w[5] === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(w[5])
            ? w[5]
            : '#ffffff',
      },
      export: {
        format,
        quality: clampNum(e[1], 10, 100, DEFAULT_IMAGE_RECIPE.export.quality),
        suffix:
          typeof e[2] === 'string'
            ? e[2].slice(0, 24)
            : DEFAULT_IMAGE_RECIPE.export.suffix,
        matteColor:
          typeof e[3] === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(e[3])
            ? e[3]
            : '#ffffff',
      },
    }
  } catch {
    return null
  }
}

type ColorMatrix3x3 = readonly [
  number, number, number,
  number, number, number,
  number, number, number,
]

let cachedCanvasFilterSupport: boolean | null = null

function supportsCanvasFilter(): boolean {
  if (cachedCanvasFilterSupport !== null) return cachedCanvasFilterSupport
  if (typeof document === 'undefined') return false
  try {
    const c = document.createElement('canvas')
    c.width = 1
    c.height = 1
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx || !('filter' in ctx)) {
      cachedCanvasFilterSupport = false
      return false
    }
    ctx.filter = 'brightness(50%)'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 1, 1)
    const px = ctx.getImageData(0, 0, 1, 1).data
    cachedCanvasFilterSupport = px[0] > 0 && px[0] < 200
  } catch {
    cachedCanvasFilterSupport = false
  }
  return cachedCanvasFilterSupport
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v)
}

function applyColorMatrix(data: Uint8ClampedArray, m: ColorMatrix3x3): void {
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = m
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    data[i] = clampByte(r * m0 + g * m1 + b * m2)
    data[i + 1] = clampByte(r * m3 + g * m4 + b * m5)
    data[i + 2] = clampByte(r * m6 + g * m7 + b * m8)
  }
}

function applyContrastPixels(data: Uint8ClampedArray, factor: number): void {
  for (let i = 0; i < data.length; i += 4) {
    data[i] = clampByte((data[i] - 127.5) * factor + 127.5)
    data[i + 1] = clampByte((data[i + 1] - 127.5) * factor + 127.5)
    data[i + 2] = clampByte((data[i + 2] - 127.5) * factor + 127.5)
  }
}

function buildSaturateMatrix(s: number): ColorMatrix3x3 {
  return [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
  ]
}

function buildSepiaMatrix(amount: number): ColorMatrix3x3 {
  const inv = 1 - amount
  return [
    0.393 + 0.607 * inv, 0.769 - 0.769 * inv, 0.189 - 0.189 * inv,
    0.349 - 0.349 * inv, 0.686 + 0.314 * inv, 0.168 - 0.168 * inv,
    0.272 - 0.272 * inv, 0.534 - 0.534 * inv, 0.131 + 0.869 * inv,
  ]
}

function buildHueRotateMatrix(deg: number): ColorMatrix3x3 {
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.140, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ]
}

const GRAYSCALE_MATRIX: ColorMatrix3x3 = [
  0.2126, 0.7152, 0.0722,
  0.2126, 0.7152, 0.0722,
  0.2126, 0.7152, 0.0722,
]

function applyRecipeFilterToContext(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  filter: ImageRecipe['filter'],
): void {
  if (!filter.enabled) return
  const imageData = ctx.getImageData(0, 0, width, height)
  const { data } = imageData

  if (filter.brightness !== 100) {
    const b = filter.brightness / 100
    for (let i = 0; i < data.length; i += 4) {
      data[i] = clampByte(data[i] * b)
      data[i + 1] = clampByte(data[i + 1] * b)
      data[i + 2] = clampByte(data[i + 2] * b)
    }
  }

  if (filter.contrast !== 100) {
    applyContrastPixels(data, filter.contrast / 100)
  }

  switch (filter.preset) {
    case 'grayscale':
      applyColorMatrix(data, GRAYSCALE_MATRIX)
      break
    case 'vivid':
      applyColorMatrix(data, buildSaturateMatrix(1.28))
      break
    case 'warm':
      applyColorMatrix(data, buildSepiaMatrix(0.24))
      applyColorMatrix(data, buildSaturateMatrix(1.18))
      break
    case 'cool':
      applyColorMatrix(data, buildHueRotateMatrix(14))
      applyColorMatrix(data, buildSaturateMatrix(1.1))
      break
    case 'high-contrast':
      applyContrastPixels(data, 1.25)
      applyColorMatrix(data, buildSaturateMatrix(1.1))
      break
    default:
      break
  }

  ctx.putImageData(imageData, 0, 0)
}

function buildCanvasFilterString(filter: ImageRecipe['filter']): string {
  if (!filter.enabled) return 'none'
  const parts: string[] = []
  if (filter.brightness !== 100) parts.push(`brightness(${filter.brightness}%)`)
  if (filter.contrast !== 100) parts.push(`contrast(${filter.contrast}%)`)
  switch (filter.preset) {
    case 'grayscale':
      parts.push('grayscale(100%)')
      break
    case 'vivid':
      parts.push('saturate(128%)')
      break
    case 'warm':
      parts.push('sepia(24%) saturate(118%)')
      break
    case 'cool':
      parts.push('hue-rotate(14deg) saturate(110%)')
      break
    case 'high-contrast':
      parts.push('contrast(125%) saturate(110%)')
      break
    default:
      break
  }
  return parts.length > 0 ? parts.join(' ') : 'none'
}

export interface RecipeRunResult {
  blob: Blob
  name: string
  width: number
  height: number
}

export async function runImageRecipe(
  image: LoadedImage,
  recipe: ImageRecipe,
): Promise<RecipeRunResult> {
  let targetW = image.width
  let targetH = image.height
  let sx = 0
  let sy = 0
  let sw = image.width
  let sh = image.height

  if (recipe.resize.enabled) {
    const maxW = Math.max(16, Math.round(recipe.resize.maxWidth))
    const maxH = Math.max(16, Math.round(recipe.resize.maxHeight))
    if (recipe.resize.mode === 'cover') {
      targetW = maxW
      targetH = maxH
      const srcRatio = image.width / image.height
      const dstRatio = targetW / targetH
      if (srcRatio > dstRatio) {
        sw = Math.round(image.height * dstRatio)
        sx = Math.round((image.width - sw) / 2)
      } else {
        sh = Math.round(image.width / dstRatio)
        sy = Math.round((image.height - sh) / 2)
      }
    } else {
      const ratio = Math.min(1, maxW / image.width, maxH / image.height)
      targetW = Math.max(1, Math.round(image.width * ratio))
      targetH = Math.max(1, Math.round(image.height * ratio))
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // Fill background matte when exporting opaque format
  if (recipe.export.format === 'image/jpeg') {
    ctx.fillStyle = /^#[0-9a-fA-F]{3,8}$/.test(recipe.export.matteColor.trim())
      ? recipe.export.matteColor.trim()
      : '#ffffff'
    ctx.fillRect(0, 0, targetW, targetH)
  }

  const filterStr = buildCanvasFilterString(recipe.filter)
  if (filterStr === 'none') {
    ctx.drawImage(image.element, sx, sy, sw, sh, 0, 0, targetW, targetH)
  } else if (supportsCanvasFilter()) {
    ctx.filter = filterStr
    ctx.drawImage(image.element, sx, sy, sw, sh, 0, 0, targetW, targetH)
    ctx.filter = 'none'
  } else if (recipe.export.format === 'image/jpeg') {
    // Filter image pixels on a separate canvas so the JPEG matte behind transparent areas stays unfiltered
    const filteredCanvas = document.createElement('canvas')
    filteredCanvas.width = targetW
    filteredCanvas.height = targetH
    const fCtx = filteredCanvas.getContext('2d', { willReadFrequently: true })
    if (fCtx) {
      fCtx.imageSmoothingEnabled = true
      fCtx.imageSmoothingQuality = 'high'
      fCtx.drawImage(image.element, sx, sy, sw, sh, 0, 0, targetW, targetH)
      applyRecipeFilterToContext(fCtx, targetW, targetH, recipe.filter)
      ctx.drawImage(filteredCanvas, 0, 0)
    } else {
      ctx.drawImage(image.element, sx, sy, sw, sh, 0, 0, targetW, targetH)
    }
  } else {
    ctx.drawImage(image.element, sx, sy, sw, sh, 0, 0, targetW, targetH)
    applyRecipeFilterToContext(ctx, targetW, targetH, recipe.filter)
  }

  // Optional text watermark
  if (recipe.watermark.enabled && recipe.watermark.text.trim()) {
    const text = recipe.watermark.text.trim()
    const normDim = Math.hypot(targetW, targetH) / Math.SQRT2
    const scaleRatio = Math.max(0.45, Math.min(3.5, normDim / 1000))
    const fontSize = Math.max(12, Math.round(recipe.watermark.size * scaleRatio))
    const angleDeg = clampNum(recipe.watermark.angle, -90, 90, 0)
    const angleRad = (angleDeg * Math.PI) / 180
    const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(recipe.watermark.color.trim())
      ? recipe.watermark.color.trim()
      : '#ffffff'

    ctx.save()
    ctx.globalAlpha = clampNum(recipe.watermark.opacity, 0.05, 1, 0.45)
    ctx.font = `700 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`
    ctx.fillStyle = safeColor
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.25))
    ctx.shadowOffsetX = 1
    ctx.shadowOffsetY = 1
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const metrics = ctx.measureText(text)
    const textW = Math.max(fontSize, metrics.width)
    const textH = Math.max(
      fontSize,
      (metrics.actualBoundingBoxAscent || 0) +
        (metrics.actualBoundingBoxDescent || 0),
    )

    if (recipe.watermark.tiled) {
      const density = clampNum(recipe.watermark.density, 10, 100, 50)
      const sparsity = (100 - density) / 90 // 0 (densest) .. 1 (sparsest)
      const baseStepX = Math.max(textW * 1.2, normDim * 0.1)
      const baseStepY = Math.max(textH * 1.7, normDim * 0.08)
      let stepX = Math.max(
        28,
        Math.round(baseStepX + Math.max(textW * 2.2, normDim * 0.36) * sparsity),
      )
      let stepY = Math.max(
        24,
        Math.round(baseStepY + Math.max(textH * 3.2, normDim * 0.28) * sparsity),
      )

      const diag = Math.hypot(targetW, targetH)
      const span = diag + Math.max(stepX, stepY) * 2
      const estTotal = (Math.ceil(span / stepX) + 1) * (Math.ceil(span / stepY) + 1)
      if (estTotal > 2500) {
        const factor = Math.sqrt(estTotal / 2500)
        stepX = Math.ceil(stepX * factor)
        stepY = Math.ceil(stepY * factor)
      }

      ctx.translate(targetW / 2, targetH / 2)
      ctx.rotate(angleRad)
      const halfDiag = diag / 2
      let rowIdx = 0
      for (let y = -halfDiag - stepY; y <= halfDiag + stepY; y += stepY) {
        const stagger = rowIdx % 2 === 1 ? stepX / 2 : 0
        for (let x = -halfDiag - stepX; x <= halfDiag + stepX; x += stepX) {
          ctx.fillText(text, x + stagger, y)
        }
        rowIdx += 1
      }
    } else {
      const absCos = Math.abs(Math.cos(angleRad))
      const absSin = Math.abs(Math.sin(angleRad))
      const rotW = textW * absCos + textH * absSin
      const rotH = textW * absSin + textH * absCos
      const pad = Math.max(16, Math.round(fontSize * 0.8))

      let cx = targetW / 2
      let cy = targetH / 2
      if (
        recipe.watermark.position === 'bottom-left' ||
        recipe.watermark.position === 'top-left'
      ) {
        cx = Math.min(pad + rotW / 2, targetW / 2)
      } else if (
        recipe.watermark.position === 'bottom-right' ||
        recipe.watermark.position === 'top-right'
      ) {
        cx = Math.max(targetW - pad - rotW / 2, targetW / 2)
      }
      if (
        recipe.watermark.position === 'top-left' ||
        recipe.watermark.position === 'top-right'
      ) {
        cy = Math.min(pad + rotH / 2, targetH / 2)
      } else if (
        recipe.watermark.position === 'bottom-left' ||
        recipe.watermark.position === 'bottom-right'
      ) {
        cy = Math.max(targetH - pad - rotH / 2, targetH / 2)
      }

      ctx.translate(cx, cy)
      ctx.rotate(angleRad)
      ctx.fillText(text, 0, 0)
    }
    ctx.restore()
  }

  const blob = await canvasToBlob(
    canvas,
    recipe.export.format as OutputImageFormat,
    recipe.export.quality / 100,
    recipe.export.matteColor,
  )

  const actualMime = blob.type as OutputImageFormat
  const ext =
    actualMime && actualMime in FORMAT_META
      ? FORMAT_META[actualMime].ext
      : FORMAT_META[recipe.export.format].ext
  const base = image.name.replace(/\.[^.]+$/, '') || 'image'
  const suffix = recipe.export.suffix.trim()
  return {
    blob,
    name: `${base}${suffix}.${ext}`,
    width: targetW,
    height: targetH,
  }
}
