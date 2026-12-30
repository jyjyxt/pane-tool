import { Download, Eye, RotateCcw, SlidersHorizontal, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageFormatPicker, getImageFormatLabel } from '#/tools/image/ImageFormatPicker'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage, OutputImageFormat } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

interface FilterState {
  brightness: number
  contrast: number
  saturate: number
  hue: number
  grayscale: number
  sepia: number
  invert: number
  blur: number
  vignette: number
}

const DEFAULT_FILTERS: FilterState = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hue: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  blur: 0,
  vignette: 0,
}

type PresetId =
  | 'original'
  | 'ukiyoWarm'
  | 'noirBw'
  | 'vintageFilm'
  | 'crispPunch'
  | 'coolMatte'
  | 'negative'

const PRESETS: Array<{ id: PresetId; values: Partial<FilterState> }> = [
  { id: 'original', values: {} },
  {
    id: 'ukiyoWarm',
    values: { contrast: 108, saturate: 118, sepia: 22, vignette: 25 },
  },
  {
    id: 'noirBw',
    values: { grayscale: 100, contrast: 132, brightness: 96, vignette: 35 },
  },
  {
    id: 'vintageFilm',
    values: { contrast: 92, saturate: 82, sepia: 38, brightness: 105, vignette: 30 },
  },
  {
    id: 'crispPunch',
    values: { contrast: 122, saturate: 128, brightness: 102 },
  },
  {
    id: 'coolMatte',
    values: { hue: -170, saturate: 75, contrast: 95, brightness: 104 },
  },
  {
    id: 'negative',
    values: { invert: 100 },
  },
]

const SLIDER_CONFIGS: Array<{
  key: keyof FilterState
  min: number
  max: number
  unit: string
}> = [
  { key: 'brightness', min: 20, max: 200, unit: '%' },
  { key: 'contrast', min: 20, max: 200, unit: '%' },
  { key: 'saturate', min: 0, max: 250, unit: '%' },
  { key: 'hue', min: -180, max: 180, unit: '°' },
  { key: 'grayscale', min: 0, max: 100, unit: '%' },
  { key: 'sepia', min: 0, max: 100, unit: '%' },
  { key: 'invert', min: 0, max: 100, unit: '%' },
  { key: 'blur', min: 0, max: 20, unit: 'px' },
  { key: 'vignette', min: 0, max: 100, unit: '%' },
]

interface ImageFiltersCopy {
  presets: Record<PresetId, string>
  sliders: Record<keyof FilterState, string>
  controlsEyebrow: string
  controlsTitle: string
  reset: string
  quickPresets: string
  outputFormat: string
  formatPng: string
  formatWebp: string
  formatWebpUnsupported: string
  formatJpeg: string
  previewEyebrow: string
  previewOriginalTitle: string
  previewFilteredTitle: string
  viewingOriginal: string
  compareOriginal: string
  save: string
  saveWithSize: (size: string) => string
  originalPreviewAlt: string
  filteredPreviewAlt: string
}

const IMAGE_FILTERS_COPY: Record<LocaleId, ImageFiltersCopy> = {
  en: {
    presets: {
      original: 'Original',
      ukiyoWarm: 'Ukiyo Warm',
      noirBw: 'Noir B&W',
      vintageFilm: 'Vintage Film',
      crispPunch: 'Crisp Punch',
      coolMatte: 'Cool Matte',
      negative: 'Negative',
    },
    sliders: {
      brightness: 'Brightness',
      contrast: 'Contrast',
      saturate: 'Saturation',
      hue: 'Hue Rotate',
      grayscale: 'Grayscale',
      sepia: 'Sepia',
      invert: 'Invert',
      blur: 'Blur',
      vignette: 'Vignette',
    },
    controlsEyebrow: 'Tone & Color',
    controlsTitle: 'Adjustments & Presets',
    reset: 'Reset',
    quickPresets: 'Quick Presets',
    outputFormat: 'Output Format',
    formatPng: 'PNG (Lossless)',
    formatWebp: 'WebP (92%)',
    formatWebpUnsupported: 'WebP (92%) — unsupported in browser',
    formatJpeg: 'JPEG (92%)',
    previewEyebrow: 'Canvas Preview',
    previewOriginalTitle: 'Original Image',
    previewFilteredTitle: 'Filtered Result',
    viewingOriginal: 'Viewing Original',
    compareOriginal: 'Compare Original',
    save: 'Save',
    saveWithSize: (size) => `Save (${size})`,
    originalPreviewAlt: 'Original preview',
    filteredPreviewAlt: 'Filtered preview',
  },
  'zh-CN': {
    presets: {
      original: '原图',
      ukiyoWarm: '浮世暖调',
      noirBw: '黑白胶片',
      vintageFilm: '复古胶卷',
      crispPunch: '通透鲜明',
      coolMatte: '冷调哑光',
      negative: '负片反色',
    },
    sliders: {
      brightness: '亮度',
      contrast: '对比度',
      saturate: '饱和度',
      hue: '色相旋转',
      grayscale: '黑白灰度',
      sepia: '复古棕褐',
      invert: '颜色反转',
      blur: '模糊',
      vignette: '暗角',
    },
    controlsEyebrow: '色调与色彩',
    controlsTitle: '调节参数与预设',
    reset: '重置',
    quickPresets: '快捷预设',
    outputFormat: '输出格式',
    formatPng: 'PNG（无损）',
    formatWebp: 'WebP（92%）',
    formatWebpUnsupported: 'WebP（92%）—— 当前浏览器不支持',
    formatJpeg: 'JPEG（92%）',
    previewEyebrow: '画布预览',
    previewOriginalTitle: '原始图片',
    previewFilteredTitle: '滤镜效果',
    viewingOriginal: '正在查看原图',
    compareOriginal: '对比原图',
    save: '保存',
    saveWithSize: (size) => `保存 (${size})`,
    originalPreviewAlt: '原图预览',
    filteredPreviewAlt: '滤镜预览',
  },
  ja: {
    presets: {
      original: 'オリジナル',
      ukiyoWarm: '浮世ウォーム',
      noirBw: 'ノワール白黒',
      vintageFilm: 'ヴィンテージ',
      crispPunch: '鮮明コントラスト',
      coolMatte: 'クールマット',
      negative: 'ネガ反転',
    },
    sliders: {
      brightness: '明るさ',
      contrast: 'コントラスト',
      saturate: '彩度',
      hue: '色相回転',
      grayscale: 'グレースケール',
      sepia: 'セピア',
      invert: '階調反転',
      blur: 'ぼかし',
      vignette: '周辺減光',
    },
    controlsEyebrow: '色調・カラー',
    controlsTitle: '調整とプリセット',
    reset: 'リセット',
    quickPresets: 'クイックプリセット',
    outputFormat: '出力形式',
    formatPng: 'PNG（可逆圧縮）',
    formatWebp: 'WebP（92%）',
    formatWebpUnsupported: 'WebP（92%）— このブラウザでは非対応',
    formatJpeg: 'JPEG（92%）',
    previewEyebrow: 'キャンバスプレビュー',
    previewOriginalTitle: '元画像',
    previewFilteredTitle: 'フィルター適用後',
    viewingOriginal: '元画像を表示中',
    compareOriginal: '元画像と比較',
    save: '保存',
    saveWithSize: (size) => `保存 (${size})`,
    originalPreviewAlt: '元画像プレビュー',
    filteredPreviewAlt: 'フィルタープレビュー',
  },
}

function buildCssFilter(f: FilterState): string {
  return [
    `brightness(${f.brightness}%)`,
    `contrast(${f.contrast}%)`,
    `saturate(${f.saturate}%)`,
    `hue-rotate(${f.hue}deg)`,
    `grayscale(${f.grayscale}%)`,
    `sepia(${f.sepia}%)`,
    `invert(${f.invert}%)`,
    `blur(${f.blur}px)`,
  ].join(' ')
}

let cachedCanvasFilterSupport: boolean | null = null

function supportsCanvasFilter(): boolean {
  if (cachedCanvasFilterSupport !== null) return cachedCanvasFilterSupport
  if (typeof document === 'undefined') return false
  try {
    const c = document.createElement('canvas')
    c.width = 1
    c.height = 1
    const ctx = c.getContext('2d')
    if (!ctx || !('filter' in ctx)) {
      cachedCanvasFilterSupport = false
      return false
    }
    ctx.filter = 'invert(100%)'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 1, 1)
    const pixel = ctx.getImageData(0, 0, 1, 1).data
    cachedCanvasFilterSupport = pixel[0] < 128
  } catch {
    cachedCanvasFilterSupport = false
  }
  return cachedCanvasFilterSupport
}

let cachedWebpSupport: boolean | null = null

async function detectWebpSupport(): Promise<boolean> {
  if (cachedWebpSupport !== null) return cachedWebpSupport
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 2
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.8),
    )
    cachedWebpSupport = Boolean(blob && blob.type === 'image/webp')
  } catch {
    cachedWebpSupport = false
  }
  return cachedWebpSupport
}

function resolveBlobExt(blob: Blob, fallback: OutputImageFormat): string {
  const mime = blob.type as OutputImageFormat
  if (mime && mime in FORMAT_META) {
    return FORMAT_META[mime].ext
  }
  return FORMAT_META[fallback].ext
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v
}

function boxesForGauss(sigma: number, n: number): number[] {
  const wIdeal = Math.sqrt((12 * sigma * sigma) / n + 1)
  let wl = Math.floor(wIdeal)
  if (wl % 2 === 0) wl--
  const wu = wl + 2
  const mIdeal =
    (12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4)
  const m = Math.round(mIdeal)
  const radii: number[] = []
  for (let i = 0; i < n; i++) {
    const size = i < m ? wl : wu
    radii.push(Math.max(0, (size - 1) / 2))
  }
  return radii
}

function boxBlurH(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  r: number,
): void {
  const iarr = 1 / (2 * r + 1)
  for (let y = 0; y < h; y++) {
    const row = y * w
    const first = row * 4
    let rs = src[first] * (r + 1)
    let gs = src[first + 1] * (r + 1)
    let bs = src[first + 2] * (r + 1)
    let as = src[first + 3] * (r + 1)
    for (let k = 1; k <= r; k++) {
      const idx = (row + Math.min(k, w - 1)) * 4
      rs += src[idx]
      gs += src[idx + 1]
      bs += src[idx + 2]
      as += src[idx + 3]
    }
    for (let x = 0; x < w; x++) {
      const out = (row + x) * 4
      dst[out] = Math.round(rs * iarr)
      dst[out + 1] = Math.round(gs * iarr)
      dst[out + 2] = Math.round(bs * iarr)
      dst[out + 3] = Math.round(as * iarr)
      const addIdx = (row + Math.min(x + r + 1, w - 1)) * 4
      const subIdx = (row + Math.max(x - r, 0)) * 4
      rs += src[addIdx] - src[subIdx]
      gs += src[addIdx + 1] - src[subIdx + 1]
      bs += src[addIdx + 2] - src[subIdx + 2]
      as += src[addIdx + 3] - src[subIdx + 3]
    }
  }
}

function boxBlurV(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  r: number,
): void {
  const iarr = 1 / (2 * r + 1)
  for (let x = 0; x < w; x++) {
    const first = x * 4
    let rs = src[first] * (r + 1)
    let gs = src[first + 1] * (r + 1)
    let bs = src[first + 2] * (r + 1)
    let as = src[first + 3] * (r + 1)
    for (let k = 1; k <= r; k++) {
      const idx = (Math.min(k, h - 1) * w + x) * 4
      rs += src[idx]
      gs += src[idx + 1]
      bs += src[idx + 2]
      as += src[idx + 3]
    }
    for (let y = 0; y < h; y++) {
      const out = (y * w + x) * 4
      dst[out] = Math.round(rs * iarr)
      dst[out + 1] = Math.round(gs * iarr)
      dst[out + 2] = Math.round(bs * iarr)
      dst[out + 3] = Math.round(as * iarr)
      const addIdx = (Math.min(y + r + 1, h - 1) * w + x) * 4
      const subIdx = (Math.max(y - r, 0) * w + x) * 4
      rs += src[addIdx] - src[subIdx]
      gs += src[addIdx + 1] - src[subIdx + 1]
      bs += src[addIdx + 2] - src[subIdx + 2]
      as += src[addIdx + 3] - src[subIdx + 3]
    }
  }
}

function applyPixelFilters(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  f: FilterState,
): void {
  const doBrightness = f.brightness !== 100
  const doContrast = f.contrast !== 100
  const doSaturate = f.saturate !== 100
  const doHue = f.hue !== 0
  const doGray = f.grayscale !== 0
  const doSepia = f.sepia !== 0
  const doInvert = f.invert !== 0
  const doBlur = f.blur > 0

  if (
    !doBrightness &&
    !doContrast &&
    !doSaturate &&
    !doHue &&
    !doGray &&
    !doSepia &&
    !doInvert &&
    !doBlur
  ) {
    return
  }

  const imgData = ctx.getImageData(0, 0, width, height)
  const data = imgData.data

  if (
    doBrightness ||
    doContrast ||
    doSaturate ||
    doHue ||
    doGray ||
    doSepia ||
    doInvert
  ) {
    const bright = f.brightness / 100
    const cont = f.contrast / 100
    const contOffset = 127.5 * (1 - cont)

    const sat = f.saturate / 100
    const s00 = 0.213 + 0.787 * sat
    const s01 = 0.715 - 0.715 * sat
    const s02 = 0.072 - 0.072 * sat
    const s10 = 0.213 - 0.213 * sat
    const s11 = 0.715 + 0.285 * sat
    const s12 = 0.072 - 0.072 * sat
    const s20 = 0.213 - 0.213 * sat
    const s21 = 0.715 - 0.715 * sat
    const s22 = 0.072 + 0.928 * sat

    const hueRad = (f.hue * Math.PI) / 180
    const cosH = Math.cos(hueRad)
    const sinH = Math.sin(hueRad)
    const h00 = 0.213 + cosH * 0.787 - sinH * 0.213
    const h01 = 0.715 - cosH * 0.715 - sinH * 0.715
    const h02 = 0.072 - cosH * 0.072 + sinH * 0.928
    const h10 = 0.213 - cosH * 0.213 + sinH * 0.143
    const h11 = 0.715 + cosH * 0.285 + sinH * 0.14
    const h12 = 0.072 - cosH * 0.072 - sinH * 0.283
    const h20 = 0.213 - cosH * 0.213 - sinH * 0.787
    const h21 = 0.715 - cosH * 0.715 + sinH * 0.715
    const h22 = 0.072 + cosH * 0.928 + sinH * 0.072

    const gk = 1 - Math.max(0, Math.min(1, f.grayscale / 100))
    const g00 = 0.2126 + 0.7874 * gk
    const g01 = 0.7152 - 0.7152 * gk
    const g02 = 0.0722 - 0.0722 * gk
    const g10 = 0.2126 - 0.2126 * gk
    const g11 = 0.7152 + 0.2848 * gk
    const g12 = 0.0722 - 0.0722 * gk
    const g20 = 0.2126 - 0.2126 * gk
    const g21 = 0.7152 - 0.7152 * gk
    const g22 = 0.0722 + 0.9278 * gk

    const sk = 1 - Math.max(0, Math.min(1, f.sepia / 100))
    const p00 = 0.393 + 0.607 * sk
    const p01 = 0.769 - 0.769 * sk
    const p02 = 0.189 - 0.189 * sk
    const p10 = 0.349 - 0.349 * sk
    const p11 = 0.686 + 0.314 * sk
    const p12 = 0.168 - 0.168 * sk
    const p20 = 0.272 - 0.272 * sk
    const p21 = 0.534 - 0.534 * sk
    const p22 = 0.131 + 0.869 * sk

    const inv = Math.max(0, Math.min(1, f.invert / 100))
    const invMul = 1 - 2 * inv
    const invAdd = 255 * inv

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i]
      let g = data[i + 1]
      let b = data[i + 2]

      if (doBrightness) {
        r = clamp255(r * bright)
        g = clamp255(g * bright)
        b = clamp255(b * bright)
      }
      if (doContrast) {
        r = clamp255(r * cont + contOffset)
        g = clamp255(g * cont + contOffset)
        b = clamp255(b * cont + contOffset)
      }
      if (doSaturate) {
        const nr = r * s00 + g * s01 + b * s02
        const ng = r * s10 + g * s11 + b * s12
        const nb = r * s20 + g * s21 + b * s22
        r = clamp255(nr)
        g = clamp255(ng)
        b = clamp255(nb)
      }
      if (doHue) {
        const nr = r * h00 + g * h01 + b * h02
        const ng = r * h10 + g * h11 + b * h12
        const nb = r * h20 + g * h21 + b * h22
        r = clamp255(nr)
        g = clamp255(ng)
        b = clamp255(nb)
      }
      if (doGray) {
        const nr = r * g00 + g * g01 + b * g02
        const ng = r * g10 + g * g11 + b * g12
        const nb = r * g20 + g * g21 + b * g22
        r = clamp255(nr)
        g = clamp255(ng)
        b = clamp255(nb)
      }
      if (doSepia) {
        const nr = r * p00 + g * p01 + b * p02
        const ng = r * p10 + g * p11 + b * p12
        const nb = r * p20 + g * p21 + b * p22
        r = clamp255(nr)
        g = clamp255(ng)
        b = clamp255(nb)
      }
      if (doInvert) {
        r = clamp255(r * invMul + invAdd)
        g = clamp255(g * invMul + invAdd)
        b = clamp255(b * invMul + invAdd)
      }

      data[i] = Math.round(r)
      data[i + 1] = Math.round(g)
      data[i + 2] = Math.round(b)
    }
  }

  if (doBlur && width > 0 && height > 0) {
    // Premultiply alpha before blur to avoid dark fringes on transparent edges
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]
      if (a < 255) {
        const factor = a / 255
        data[i] = Math.round(data[i] * factor)
        data[i + 1] = Math.round(data[i + 1] * factor)
        data[i + 2] = Math.round(data[i + 2] * factor)
      }
    }

    const tmp = new Uint8ClampedArray(data.length)
    const radii = boxesForGauss(f.blur, 3)
    for (const r of radii) {
      if (r <= 0) continue
      boxBlurH(data, tmp, width, height, r)
      boxBlurV(tmp, data, width, height, r)
    }

    // Unpremultiply alpha after blur
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]
      if (a > 0 && a < 255) {
        const invA = 255 / a
        data[i] = clamp255(Math.round(data[i] * invA))
        data[i + 1] = clamp255(Math.round(data[i + 1] * invA))
        data[i + 2] = clamp255(Math.round(data[i + 2] * invA))
      }
    }
  }

  ctx.putImageData(imgData, 0, 0)
}

export function ImageFiltersTool() {
  const copy = useLocalizedCopy(IMAGE_FILTERS_COPY)
  const [source, setSource] = useState<LoadedImage | null>(null)
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [showOriginal, setShowOriginal] = useState(false)
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png')
  const [webpSupported, setWebpSupported] = useState(false)
  const [outBlob, setOutBlob] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    detectWebpSupport().then((supported) => {
      if (!active) return
      setWebpSupported(supported)
      if (!supported) {
        setFormat((prev) => (prev === 'image/webp' ? 'image/png' : prev))
      }
    })
    return () => {
      active = false
    }
  }, [])

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const loaded = await loadImageFromFile(file)
    setSource((prev) => {
      revokeLoadedImage(prev)
      return loaded
    })
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(source)
  }, [source])

  useEffect(() => {
    if (!source) {
      setOutBlob(null)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
      return
    }

    let cancelled = false
    const render = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = source.width
      canvas.height = source.height
      const ctx = canvas.getContext('2d')!
      if (supportsCanvasFilter()) {
        ctx.filter = buildCssFilter(filters)
        ctx.drawImage(source.element, 0, 0, source.width, source.height)
        ctx.filter = 'none'
      } else {
        ctx.drawImage(source.element, 0, 0, source.width, source.height)
        applyPixelFilters(ctx, source.width, source.height, filters)
      }

      if (filters.vignette > 0) {
        const cx = source.width / 2
        const cy = source.height / 2
        const r = Math.hypot(cx, cy)
        const grad = ctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r)
        grad.addColorStop(0, 'rgba(0,0,0,0)')
        grad.addColorStop(1, `rgba(0,0,0,${(filters.vignette / 100) * 0.85})`)
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, source.width, source.height)
      }

      const blob = await canvasToBlob(canvas, format, 0.92)
      if (cancelled) return
      const url = URL.createObjectURL(blob)
      setOutBlob(blob)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return url
      })
    }

    const t = window.setTimeout(render, 60)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [source, filters, format])

  const update = (key: keyof FilterState, value: number) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const handleDownload = () => {
    if (!source || !outBlob) return
    const ext = resolveBlobExt(outBlob, format)
    const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(outBlob, `${base}-filtered.${ext}`)
  }

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(source),
  })

  const activePresetId =
    PRESETS.find((p) => {
      const merged = { ...DEFAULT_FILTERS, ...p.values }
      return (Object.keys(DEFAULT_FILTERS) as Array<keyof FilterState>).every(
        (k) => merged[k] === filters[k],
      )
    })?.id ?? null

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...stage.rootDragProps}
    >
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <SlidersHorizontal className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Photo Filter Studio Deck */}
      {!source && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Live Filter Preview Landscape */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.controlsEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {activePresetId ? copy.presets[activePresetId] : 'CUSTOM'}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {/* Live filtered scenic card */}
                <div
                  className="absolute inset-0 transition-all duration-200"
                  style={{
                    filter: buildCssFilter(filters),
                    background:
                      'linear-gradient(180deg, #1d3557 0%, #e07a5f 52%, #f4a261 74%, #264653 74%, #1b2838 100%)',
                  }}
                >
                  <div className="absolute top-[22%] right-[22%] h-14 w-14 rounded-full bg-[#fef3c7]/95 shadow-lg" />
                  <div
                    className="absolute bottom-[26%] left-0 right-0 h-20 bg-[#2a3f54]"
                    style={{ clipPath: 'polygon(0 100%, 26% 24%, 52% 82%, 78% 12%, 100% 100%)' }}
                  />
                </div>
                {filters.vignette > 0 && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `radial-gradient(circle, rgba(0,0,0,0) 35%, rgba(0,0,0,${(filters.vignette / 100) * 0.85}) 100%)`,
                    }}
                  />
                )}
                <span className="relative z-10 rounded-full bg-black/55 px-3 py-1 pt-mono text-[10px] font-semibold text-white backdrop-blur-xs">
                  {stage.stageCopy.dropOrPasteHint}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span>9 ADJUSTMENTS · 7 PRESETS</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <SlidersHorizontal className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                FILTER → {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Quick Preset & Format Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2">
                <span className="pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.quickPresets}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRESETS.map((p) => {
                    const active = activePresetId === p.id
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setFilters({ ...DEFAULT_FILTERS, ...p.values })}
                        className={`cursor-pointer border px-2.5 py-1.5 text-left text-xs font-semibold transition-all ${
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {copy.presets[p.id]}
                      </button>
                    )
                  })}
                </div>
              </div>

              <ToolField label={copy.outputFormat}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  webpSupported={webpSupported}
                  ariaLabel={copy.outputFormat}
                />
              </ToolField>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <SlidersHorizontal className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <ToolButton
                  key={p.id}
                  size="sm"
                  variant={activePresetId === p.id ? 'primary' : 'secondary'}
                  onClick={() => setFilters({ ...DEFAULT_FILTERS, ...p.values })}
                >
                  {copy.presets[p.id]}
                </ToolButton>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadImage}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={stage.loadingSample}
              onClick={() => void stage.loadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {stage.loadingSample
                  ? stage.stageCopy.generating
                  : stage.stageCopy.loadSample}
              </span>
            </ToolButton>
          </div>
        </div>
      )}

      {/* STATE 2: ACTIVE — Image Loaded Filter Studio */}
      {source && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            currentImage={source}
            onClear={() => {
              setSource((prev) => {
                revokeLoadedImage(prev)
                return null
              })
            }}
          />

          {outBlob && (
            <ImageRelayBar
              currentToolId="image-filters"
              getOutputFiles={() => {
                const ext = resolveBlobExt(outBlob, format)
                const base = source.name.replace(/\.[^/.]+$/, '') || 'image'
                return [
                  new File([outBlob], `${base}-filtered.${ext}`, {
                    type: outBlob.type || format,
                  }),
                ]
              }}
            />
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
            <div>
              <ToolPanel
                eyebrow={copy.controlsEyebrow}
                title={copy.controlsTitle}
                actions={
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setFilters(DEFAULT_FILTERS)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{copy.reset}</span>
                  </ToolButton>
                }
              >
                <div className="space-y-4">
                  <div>
                    <div className="pt-label mb-1.5">{copy.quickPresets}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setFilters({ ...DEFAULT_FILTERS, ...p.values })}
                          className="pt-chip px-2.5 py-1 text-xs"
                        >
                          {copy.presets[p.id]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {SLIDER_CONFIGS.map((s) => (
                      <div key={s.key} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="pt-label">{copy.sliders[s.key]}</span>
                          <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                            {filters[s.key]}
                            {s.unit}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          value={filters[s.key]}
                          aria-label={copy.sliders[s.key]}
                          onChange={(e) => update(s.key, Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </div>
                    ))}
                  </div>

                  <ToolField label={copy.outputFormat}>
                    <ImageFormatPicker
                      value={format}
                      onChange={setFormat}
                      webpSupported={webpSupported}
                      ariaLabel={copy.outputFormat}
                    />
                  </ToolField>
                </div>
              </ToolPanel>
            </div>

            <div>
              <ToolPanel
                eyebrow={copy.previewEyebrow}
                title={showOriginal ? copy.previewOriginalTitle : copy.previewFilteredTitle}
                actions={
                  <div className="flex items-center gap-2">
                    <ToolButton
                      variant={showOriginal ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setShowOriginal((v) => !v)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{showOriginal ? copy.viewingOriginal : copy.compareOriginal}</span>
                    </ToolButton>
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={handleDownload}
                      disabled={!outBlob}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{outBlob ? copy.saveWithSize(formatBytes(outBlob.size)) : copy.save}</span>
                    </ToolButton>
                  </div>
                }
              >
                <CheckerboardStage className="min-h-[380px]">
                  <img
                    src={showOriginal ? source.url : (previewUrl ?? source.url)}
                    alt={showOriginal ? copy.originalPreviewAlt : copy.filteredPreviewAlt}
                    className="max-h-[54svh] max-w-full object-contain"
                  />
                </CheckerboardStage>
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
