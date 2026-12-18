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
export type RecipeWatermarkPos = 'bottom-right' | 'bottom-left' | 'center' | 'tile'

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
    text: '@PaneTool',
    position: 'bottom-right',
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
        text: '@PaneTool',
        position: 'bottom-right',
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
        text: '@MyChannel',
        position: 'bottom-right',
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
        text: 'SAMPLE',
        position: 'tile',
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
          recipe.watermark.position,
          recipe.watermark.opacity,
          recipe.watermark.size,
          recipe.watermark.color,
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
  'center',
  'tile',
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
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // Fill background matte when exporting opaque format
  if (recipe.export.format === 'image/jpeg') {
    ctx.fillStyle = recipe.export.matteColor || '#ffffff'
    ctx.fillRect(0, 0, targetW, targetH)
  }

  ctx.filter = buildCanvasFilterString(recipe.filter)
  ctx.drawImage(image.element, sx, sy, sw, sh, 0, 0, targetW, targetH)
  ctx.filter = 'none'

  // Optional text watermark
  if (recipe.watermark.enabled && recipe.watermark.text.trim()) {
    const text = recipe.watermark.text.trim()
    const scaleRatio = Math.max(0.5, Math.min(2.5, targetW / 1080))
    const fontSize = Math.max(12, Math.round(recipe.watermark.size * scaleRatio))
    ctx.save()
    ctx.globalAlpha = recipe.watermark.opacity
    ctx.font = `700 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`
    ctx.fillStyle = recipe.watermark.color || '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.25))
    ctx.shadowOffsetX = 1
    ctx.shadowOffsetY = 1

    const pad = Math.max(16, Math.round(fontSize * 0.8))
    if (recipe.watermark.position === 'tile') {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const stepX = Math.max(fontSize * text.length * 0.85, 200)
      const stepY = Math.max(fontSize * 4.5, 140)
      ctx.translate(targetW / 2, targetH / 2)
      ctx.rotate((-24 * Math.PI) / 180)
      const diag = Math.hypot(targetW, targetH)
      for (let y = -diag / 2; y <= diag / 2; y += stepY) {
        for (let x = -diag / 2; x <= diag / 2; x += stepX) {
          ctx.fillText(text, x, y)
        }
      }
    } else if (recipe.watermark.position === 'center') {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, targetW / 2, targetH / 2)
    } else if (recipe.watermark.position === 'bottom-left') {
      ctx.textAlign = 'left'
      ctx.textBaseline = 'bottom'
      ctx.fillText(text, pad, targetH - pad)
    } else {
      ctx.textAlign = 'right'
      ctx.textBaseline = 'bottom'
      ctx.fillText(text, targetW - pad, targetH - pad)
    }
    ctx.restore()
  }

  const blob = await canvasToBlob(
    canvas,
    recipe.export.format as OutputImageFormat,
    recipe.export.quality / 100,
    recipe.export.matteColor,
  )

  const ext = FORMAT_META[recipe.export.format].ext
  const base = image.name.replace(/\.[^/.]+$/, '') || 'image'
  const suffix = recipe.export.suffix.trim()
  return {
    blob,
    name: `${base}${suffix}.${ext}`,
    width: targetW,
    height: targetH,
  }
}
