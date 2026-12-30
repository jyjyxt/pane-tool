import {
  AlertTriangle,
  Download,
  ImagePlus,
  LayoutGrid,
  Link2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlink2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  canvasToBlob,
  createSampleImageFile,
  downloadBlob,
  extFromMime,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import {
  clearRecentFileRelayMeta,
  getRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'
import type { ToolEngineProps } from '#/tools/types'

type FitMode = 'stretch' | 'contain' | 'cover'
type ExportFmt = 'image/png' | 'image/jpeg' | 'image/webp'

export interface ImageResizerEngineConfig {
  defaultWidth?: number
  defaultHeight?: number
  lockRatio?: boolean
  defaultFitMode?: FitMode
  defaultFormat?: ExportFmt
  defaultQuality?: number
  preservePresetOnUpload?: boolean
}

type SocialPresetId = 'fullHd' | 'youtube' | 'og' | 'igSquare' | 'story' | 'avatar'

const SOCIAL_PRESETS: readonly { id: SocialPresetId; w: number; h: number }[] = [
  { id: 'fullHd', w: 1920, h: 1080 },
  { id: 'youtube', w: 1280, h: 720 },
  { id: 'og', w: 1200, h: 630 },
  { id: 'igSquare', w: 1080, h: 1080 },
  { id: 'story', w: 1080, h: 1920 },
  { id: 'avatar', w: 512, h: 512 },
]

const BG_SWATCHES = ['#FFFFFF', '#111827', '#F3F4F6', '#2563EB'] as const
const MAX_DIM = 8192
const DEMO_PHOTO_URL = '/demo/tools/resizer-studio.webp'
const DEMO_ORIG_W = 1920
const DEMO_ORIG_H = 1440

const CHECKERBOARD_STYLE = {
  backgroundColor: 'var(--pt-surface-alt)',
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.14) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
} as const

interface ResizerCopy {
  presets: Record<SocialPresetId, string>
  uploadCta: string
  dropWhisper: string
  dropOverlayTitle: string
  addImages: string
  clearAll: string
  relayedBadge: string
  trySampleBtn: string
  loadingSample: string
  satPresetsTitle: string
  satFitTitle: string
  demoOriginalLabel: string
  demoTargetLabel: string
  download: string
  moreOptions: string
  widthAria: string
  heightAria: string
  toggleAspectLockTitle: string
  scalePercentage: string
  socialPresets: string
  fitCoverShort: string
  fitContainShort: string
  fitStretchShort: string
  fitModeLabel: string
  paddingBackground: string
  jpegMatteBackground: string
  loadError: string
  renderError: string
  exportFormat: string
  qualityLabel: (q: number) => string
  pixelArtToggle: string
  resizedPreviewAlt: string
}

const RESIZER_COPY: Record<LocaleId, ResizerCopy> = {
  en: {
    presets: {
      fullHd: '1080p HD',
      youtube: 'YouTube',
      og: 'Link Card',
      igSquare: 'Square',
      story: 'Story 9:16',
      avatar: 'Avatar',
    },
    uploadCta: 'Upload or Drop Images',
    dropWhisper: 'Batch JPG, PNG, WebP · Paste with ⌘V · Free & no watermark',
    dropOverlayTitle: 'Release to resize images',
    addImages: 'Add',
    clearAll: 'Clear',
    relayedBadge: 'Relayed',
    trySampleBtn: 'Try with sample photo',
    loadingSample: 'Loading…',
    satPresetsTitle: 'Quick Sizes',
    satFitTitle: 'Fit & Format',
    demoOriginalLabel: 'Original',
    demoTargetLabel: 'Target',
    download: 'Download',
    moreOptions: 'Presets & Format',
    widthAria: 'Width in pixels',
    heightAria: 'Height in pixels',
    toggleAspectLockTitle: 'Toggle aspect ratio lock',
    scalePercentage: 'Scale Percentage',
    socialPresets: 'Social & Web Presets',
    fitCoverShort: 'Cover',
    fitContainShort: 'Contain',
    fitStretchShort: 'Stretch',
    fitModeLabel: 'Fit Mode',
    paddingBackground: 'Padding Color',
    jpegMatteBackground: 'JPEG Matte Fill',
    loadError: 'Failed to load image',
    renderError: 'Failed to render resized image',
    exportFormat: 'Export Format',
    qualityLabel: (q) => `Quality (${q}%)`,
    pixelArtToggle: 'Pixel art mode (crisp nearest-neighbor)',
    resizedPreviewAlt: 'Resized preview',
  },
  'zh-CN': {
    presets: {
      fullHd: '1080p 高清',
      youtube: '视频封面',
      og: '网页卡片',
      igSquare: '正方图',
      story: '竖屏 9:16',
      avatar: '头像',
    },
    uploadCta: '选择或拖入图片（支持批量）',
    dropWhisper: '支持 JPG、PNG、WebP · ⌘V 直接粘贴 · 免费无水印',
    dropOverlayTitle: '松手即可调整尺寸',
    addImages: '添加图片',
    clearAll: '清空',
    relayedBadge: '接力载入',
    trySampleBtn: '用示例图试一下',
    loadingSample: '载入中…',
    satPresetsTitle: '常用尺寸预设',
    satFitTitle: '适配与格式',
    demoOriginalLabel: '原图',
    demoTargetLabel: '目标',
    download: '下载',
    moreOptions: '预设 / 格式',
    widthAria: '目标宽度（像素）',
    heightAria: '目标高度（像素）',
    toggleAspectLockTitle: '锁定/解锁宽高比',
    scalePercentage: '百分比缩放',
    socialPresets: '社媒与网页常用尺寸',
    fitCoverShort: '裁切填充',
    fitContainShort: '留白补边',
    fitStretchShort: '拉伸',
    fitModeLabel: '适配模式',
    paddingBackground: '补边背景色',
    jpegMatteBackground: 'JPEG 透明填充色',
    loadError: '图片加载失败',
    renderError: '调整尺寸渲染失败',
    exportFormat: '导出格式',
    qualityLabel: (q) => `导出画质 (${q}%)`,
    pixelArtToggle: '像素画模式（最近邻插值不模糊）',
    resizedPreviewAlt: '调整尺寸后的预览',
  },
  ja: {
    presets: {
      fullHd: 'Full HD',
      youtube: 'YouTube',
      og: 'OGP カード',
      igSquare: '正方形',
      story: '縦長 9:16',
      avatar: 'アイコン',
    },
    uploadCta: '画像を選択 / ドロップ（複数可）',
    dropWhisper: 'JPG・PNG・WebP 対応 · ⌘V 貼り付け · 無料＆透かしなし',
    dropOverlayTitle: 'ドロップしてリサイズ開始',
    addImages: '追加',
    clearAll: 'クリア',
    relayedBadge: 'リレー読込',
    trySampleBtn: 'サンプル画像で試す',
    loadingSample: '読込中…',
    satPresetsTitle: '定番サイズ',
    satFitTitle: 'フィット・形式',
    demoOriginalLabel: '元画像',
    demoTargetLabel: '出力',
    download: '保存',
    moreOptions: 'プリセット・形式',
    widthAria: '出力幅（ピクセル）',
    heightAria: '出力高さ（ピクセル）',
    toggleAspectLockTitle: '縦横比ロック切替',
    scalePercentage: 'パーセント指定',
    socialPresets: 'SNS・Web プリセット',
    fitCoverShort: '切抜',
    fitContainShort: '余白',
    fitStretchShort: '伸縮',
    fitModeLabel: 'フィット方式',
    paddingBackground: '余白の背景色',
    jpegMatteBackground: 'JPEG 透過塗りつぶし色',
    loadError: '画像の読み込みに失敗しました',
    renderError: 'リサイズ画像の生成に失敗しました',
    exportFormat: '出力形式',
    qualityLabel: (q) => `出力品質 (${q}%)`,
    pixelArtToggle: 'ドット絵モード（鮮明な最近傍補間）',
    resizedPreviewAlt: 'リサイズ後のプレビュー',
  },
}

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(file.name)
  )
}

function clampDim(value: number): number {
  return Math.max(
    1,
    Math.min(MAX_DIM, Math.round(Number.isFinite(value) && value > 0 ? value : 1)),
  )
}

function clampProportional(w: number, h: number): { w: number; h: number } {
  const safeW = Number.isFinite(w) && w > 0 ? w : 1
  const safeH = Number.isFinite(h) && h > 0 ? h : 1
  const maxSide = Math.max(safeW, safeH)
  const scale = maxSide > MAX_DIM ? MAX_DIM / maxSide : 1
  return {
    w: Math.max(1, Math.min(MAX_DIM, Math.round(safeW * scale))),
    h: Math.max(1, Math.min(MAX_DIM, Math.round(safeH * scale))),
  }
}

export function ImageResizerTool({
  config,
}: ToolEngineProps<ImageResizerEngineConfig> = {}) {
  const copy = useLocalizedCopy(RESIZER_COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  const hasPresetSize =
    typeof config?.defaultWidth === 'number' || typeof config?.defaultHeight === 'number'
  const initW = clampDim(config?.defaultWidth ?? 1200)
  const initH = clampDim(config?.defaultHeight ?? 630)

  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null

  const [width, setWidth] = useState(initW)
  const [height, setHeight] = useState(initH)
  const [widthDraft, setWidthDraft] = useState(String(initW))
  const [heightDraft, setHeightDraft] = useState(String(initH))
  const [userPickedPreset, setUserPickedPreset] = useState(hasPresetSize)
  const [lockRatio, setLockRatio] = useState(config?.lockRatio ?? !hasPresetSize)
  const [fitMode, setFitMode] = useState<FitMode>(config?.defaultFitMode ?? 'cover')
  const [bgColor, setBgColor] = useState('#FFFFFF')
  const [pixelArt, setPixelArt] = useState(false)
  const [format, setFormat] = useState<ExportFmt>(config?.defaultFormat ?? 'image/png')
  const [quality, setQuality] = useState(config?.defaultQuality ?? 90)
  const [optionsOpen, setOptionsOpen] = useState(false)

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [outBlob, setOutBlob] = useState<Blob | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [renderError, setRenderError] = useState<string | null>(null)
  const [loadingSample, setLoadingSample] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [relayedLoaded, setRelayedLoaded] = useState<boolean>(() => {
    if (!relayEnabled) return false
    return Boolean(getRecentFileRelayMeta(relayTargetId))
  })

  const batchRef = useRef<LoadedImage[]>([])
  batchRef.current = batch
  const previewUrlRef = useRef<string | null>(null)
  previewUrlRef.current = previewUrl
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)

  const applyDimensions = useCallback((nextW: number, nextH: number) => {
    const w = clampDim(nextW)
    const h = clampDim(nextH)
    setWidth(w)
    setHeight(h)
    setWidthDraft(String(w))
    setHeightDraft(String(h))
  }, [])

  const handleFiles = useCallback(
    async (files: File[], fromRelay = false) => {
      const valid = files.filter(isImageFile)
      if (valid.length === 0) return
      if (!fromRelay) {
        clearRecentFileRelayMeta(relayTargetId)
        setRelayedLoaded(false)
      }
      const loaded: LoadedImage[] = []
      const errors: string[] = []
      for (const f of valid) {
        try {
          loaded.push(await loadImageFromFile(f))
        } catch (err) {
          errors.push(err instanceof Error ? err.message : copyRef.current.loadError)
        }
      }
      if (loaded.length > 0) {
        const wasEmpty = batchRef.current.length === 0
        setBatch((prev) => [...prev, ...loaded])
        if (wasEmpty) {
          setActiveIndex(0)
          if (!(config?.preservePresetOnUpload ?? userPickedPreset)) {
            const fitted = clampProportional(loaded[0].width, loaded[0].height)
            applyDimensions(fitted.w, fitted.h)
            setLockRatio(true)
          }
        }
      }
      setLoadError(errors.length > 0 ? errors.join('; ') : null)
    },
    [applyDimensions, config?.preservePresetOnUpload, relayTargetId, userPickedPreset],
  )

  const handleFilesRef = useRef(handleFiles)
  handleFilesRef.current = handleFiles

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const valid = files.filter(isImageFile)
      if (valid.length === 0) return
      setRelayedLoaded(true)
      void handleFilesRef.current(valid, true)
    },
    { disabled: !relayEnabled },
  )

  useEffect(() => {
    if (!relayEnabled) return
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const pasted: File[] = []
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) pasted.push(f)
        }
      }
      if (pasted.length > 0) {
        e.preventDefault()
        void handleFilesRef.current(pasted, false)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [relayEnabled])

  useEffect(() => {
    return () => {
      batchRef.current.forEach((b) => revokeLoadedImage(b))
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  const handleClearAll = useCallback(() => {
    batchRef.current.forEach((b) => revokeLoadedImage(b))
    setBatch([])
    setActiveIndex(0)
    setLoadError(null)
    setRenderError(null)
    setRelayedLoaded(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  const handleRemoveItem = useCallback((idx: number) => {
    const current = batchRef.current
    const target = current[idx]
    if (!target) return
    revokeLoadedImage(target)
    const nextLength = current.length - 1
    setBatch((prev) => prev.filter((_, i) => i !== idx))
    setActiveIndex((cur) => Math.max(0, Math.min(cur, nextLength - 1)))
  }, [])

  const handleLoadSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    setLoadError(null)
    try {
      const res = await fetch(DEMO_PHOTO_URL)
      if (!res.ok) throw new Error('fetch failed')
      const blob = await res.blob()
      const file = new File([blob], 'sample-studio.webp', {
        type: blob.type || 'image/webp',
      })
      await handleFiles([file], false)
    } catch {
      try {
        const fallback = await createSampleImageFile('scene')
        await handleFiles([fallback], false)
      } catch {
        setLoadError(copyRef.current.loadError)
      }
    } finally {
      setLoadingSample(false)
    }
  }

  // Friendly controlled inputs: preserve raw keystrokes during typing, normalize on blur
  const handleWidthInputChange = (raw: string) => {
    setWidthDraft(raw)
    const parsed = Number(raw)
    if (!raw.trim() || !Number.isFinite(parsed) || parsed < 1) return
    const clampedW = clampDim(parsed)
    if (lockRatio && source && source.width > 0 && source.height > 0) {
      const rawH = (clampedW * source.height) / source.width
      if (rawH > MAX_DIM) {
        const fitted = clampProportional(clampedW, rawH)
        setWidth(fitted.w)
        setHeight(fitted.h)
        setHeightDraft(String(fitted.h))
        return
      }
      const nextH = clampDim(rawH)
      setWidth(clampedW)
      setHeight(nextH)
      setHeightDraft(String(nextH))
    } else {
      setWidth(clampedW)
    }
  }

  const handleHeightInputChange = (raw: string) => {
    setHeightDraft(raw)
    const parsed = Number(raw)
    if (!raw.trim() || !Number.isFinite(parsed) || parsed < 1) return
    const clampedH = clampDim(parsed)
    if (lockRatio && source && source.width > 0 && source.height > 0) {
      const rawW = (clampedH * source.width) / source.height
      if (rawW > MAX_DIM) {
        const fitted = clampProportional(rawW, clampedH)
        setWidth(fitted.w)
        setHeight(fitted.h)
        setWidthDraft(String(fitted.w))
        return
      }
      const nextW = clampDim(rawW)
      setHeight(clampedH)
      setWidth(nextW)
      setWidthDraft(String(nextW))
    } else {
      setHeight(clampedH)
    }
  }

  const handleWidthBlur = () => {
    const parsed = Number(widthDraft)
    if (!widthDraft.trim() || !Number.isFinite(parsed) || parsed < 1) {
      setWidthDraft(String(width))
      return
    }
    const clamped = clampDim(parsed)
    setWidth(clamped)
    setWidthDraft(String(clamped))
  }

  const handleHeightBlur = () => {
    const parsed = Number(heightDraft)
    if (!heightDraft.trim() || !Number.isFinite(parsed) || parsed < 1) {
      setHeightDraft(String(height))
      return
    }
    const clamped = clampDim(parsed)
    setHeight(clamped)
    setHeightDraft(String(clamped))
  }

  const applyScalePercent = (pct: number) => {
    if (!source) return
    const fitted = clampProportional(
      (source.width * pct) / 100,
      (source.height * pct) / 100,
    )
    applyDimensions(fitted.w, fitted.h)
  }

  const applySocialPreset = (w: number, h: number) => {
    setUserPickedPreset(true)
    setLockRatio(false)
    applyDimensions(w, h)
  }

  const renderOne = useCallback(
    async (img: LoadedImage): Promise<Blob> => {
      const w = Math.max(1, Math.min(MAX_DIM, width))
      const h = Math.max(1, Math.min(MAX_DIM, height))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        throw new Error('Canvas 2D context unavailable')
      }
      ctx.imageSmoothingEnabled = !pixelArt
      ctx.imageSmoothingQuality = pixelArt ? 'low' : 'high'

      if (fitMode === 'contain') {
        ctx.fillStyle = bgColor
        ctx.fillRect(0, 0, w, h)
        const scale = Math.min(w / img.width, h / img.height)
        const dw = img.width * scale
        const dh = img.height * scale
        ctx.drawImage(img.element, (w - dw) / 2, (h - dh) / 2, dw, dh)
      } else if (fitMode === 'cover') {
        const scale = Math.max(w / img.width, h / img.height)
        const sw = w / scale
        const sh = h / scale
        const sx = (img.width - sw) / 2
        const sy = (img.height - sh) / 2
        ctx.drawImage(img.element, sx, sy, sw, sh, 0, 0, w, h)
      } else {
        ctx.drawImage(img.element, 0, 0, w, h)
      }

      return canvasToBlob(canvas, format, quality / 100, bgColor)
    },
    [width, height, fitMode, bgColor, pixelArt, format, quality],
  )

  useEffect(() => {
    if (!source) {
      setOutBlob(null)
      setRenderError(null)
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
      setPreviewUrl(null)
      return
    }

    let cancelled = false
    const render = async () => {
      try {
        const blob = await renderOne(source)
        if (cancelled) return
        const url = URL.createObjectURL(blob)
        const prevUrl = previewUrlRef.current
        previewUrlRef.current = url
        setOutBlob(blob)
        setPreviewUrl(url)
        if (prevUrl) URL.revokeObjectURL(prevUrl)
        setRenderError(null)
      } catch (err) {
        if (!cancelled) {
          setOutBlob(null)
          if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current)
            previewUrlRef.current = null
          }
          setPreviewUrl(null)
          setRenderError(
            err instanceof Error ? err.message : copyRef.current.renderError,
          )
        }
      }
    }

    const t = window.setTimeout(render, 60)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [source, renderOne])

  const handleDownload = () => {
    if (!source || !outBlob) return
    const ext = extFromMime(outBlob.type || format)
    const base = source.name.replace(/\.[^.]+$/, '') || 'image'
    downloadBlob(outBlob, `${base}-${width}x${height}.${ext}`)
  }

  // Live aspect-ratio box math for State 1 landing preview
  const demoRatio = Math.max(0.45, Math.min(2.2, width / Math.max(1, height)))
  const demoBoxStyle =
    demoRatio >= 4 / 3
      ? { width: '92%', aspectRatio: `${width} / ${height}`, maxHeight: '88%' }
      : { height: '86%', aspectRatio: `${width} / ${height}`, maxWidth: '90%' }

  const scalePct =
    source && source.width > 0 ? Math.round((width / source.width) * 100) : 100

  const hasExtraOptionsActive =
    pixelArt || format !== 'image/png' || fitMode === 'contain'

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDraggingFile(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) {
          setDraggingFile(false)
        }
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFile(false)
        if (e.dataTransfer.files.length > 0) {
          void handleFiles(Array.from(e.dataTransfer.files), false)
        }
      }}
    >
      {/* Hidden Multi-File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const list = e.target.files
          if (list && list.length > 0) {
            void handleFiles(Array.from(list), false)
          }
          e.target.value = ''
        }}
      />

      {/* Full-Stage Drag Overlay */}
      {draggingFile && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-bg)]/85 backdrop-blur-sm"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2.5 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Upload className="h-5 w-5" />
            </div>
            <p className="pt-display text-base font-bold text-[var(--pt-ink)]">
              {copy.dropOverlayTitle}
            </p>
          </div>
        </div>
      )}

      {(renderError || loadError) && (
        <div
          role="alert"
          className="mx-auto flex max-w-2xl items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{renderError || loadError}</span>
        </div>
      )}

      {/* ==================== STATE 1: WIDE LAYERED STUDIO COLLAGE ==================== */}
      {!source ? (
        <div className="relative overflow-x-clip py-2 sm:py-4 lg:my-auto">
          {/* Soft Theme-Harmonized Ambient Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[380px] w-[560px] -translate-x-[58%] -translate-y-1/2 rounded-full blur-3xl"
            style={{ backgroundColor: 'var(--pt-accent-soft)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[320px] w-[440px] -translate-x-[28%] -translate-y-[42%] rounded-full opacity-12 blur-3xl"
            style={{ backgroundColor: 'var(--pt-accent-2)' }}
          />

          <div className="relative mx-auto flex max-w-[1160px] items-center justify-center px-0 sm:px-2">
            {/* LEFT SATELLITE CARD: Interactive Social & Web Size Presets */}
            <div className="relative z-10 -mr-4 hidden w-[198px] shrink-0 self-start pt-8 transition-all duration-200 hover:z-30 lg:block xl:-mr-3 xl:w-[218px]">
              <div
                className="-rotate-[3.2deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <LayoutGrid className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satPresetsTitle}</span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {SOCIAL_PRESETS.map((p) => {
                    const active = width === p.w && height === p.h
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applySocialPreset(p.w, p.h)}
                        className={cn(
                          'flex cursor-pointer flex-col items-start border px-2 py-1.5 text-left transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'calc(var(--pt-radius-input) * 0.85)' }}
                      >
                        <span className="text-[11px] font-bold leading-tight">
                          {copy.presets[p.id]}
                        </span>
                        <span className="pt-mono text-[10px] opacity-80">
                          {p.w}×{p.h}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  disabled={loadingSample}
                  onClick={() => void handleLoadSample()}
                  className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-50"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <span>{loadingSample ? copy.loadingSample : copy.trySampleBtn}</span>
                </button>
              </div>
            </div>

            {/* CENTER HERO STAGE: Wide 4:3 Live Aspect-Ratio Frame Showcase */}
            <div
              className="relative z-20 mx-auto shrink-0"
              style={{ width: 'min(100%, 720px, calc(60svh * 4 / 3))' }}
            >
              <div
                className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_26px_64px_rgba(0,0,0,0.13)] sm:p-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div
                  className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden border border-[var(--pt-border-subtle)]"
                  style={{
                    borderRadius: 'calc(var(--pt-radius-card) * 0.72)',
                    ...CHECKERBOARD_STYLE,
                  }}
                >
                  {/* Dimmed full original backdrop for spatial reference */}
                  <img
                    src={DEMO_PHOTO_URL}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover opacity-20 blur-[2px]"
                  />

                  {/* Live Morphing Target Frame Preview */}
                  <div
                    className="relative z-10 overflow-hidden border-2 border-[var(--pt-accent)] shadow-[0_14px_36px_rgba(0,0,0,0.22)] transition-all duration-300"
                    style={{
                      ...demoBoxStyle,
                      borderRadius: 'calc(var(--pt-radius-input) * 0.85)',
                      backgroundColor: fitMode === 'contain' ? bgColor : 'transparent',
                    }}
                  >
                    <img
                      src={DEMO_PHOTO_URL}
                      alt={copy.resizedPreviewAlt}
                      className={cn(
                        'block h-full w-full transition-all duration-300',
                        fitMode === 'cover'
                          ? 'object-cover'
                          : fitMode === 'contain'
                            ? 'object-contain'
                            : 'object-fill',
                      )}
                    />

                    {/* Corner resize handles (pure visual cue) */}
                    <span className="pointer-events-none absolute top-1.5 left-1.5 h-2.5 w-2.5 border-t-2 border-l-2 border-white drop-shadow" />
                    <span className="pointer-events-none absolute top-1.5 right-1.5 h-2.5 w-2.5 border-t-2 border-r-2 border-white drop-shadow" />
                    <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-2.5 w-2.5 border-b-2 border-l-2 border-white drop-shadow" />
                    <span className="pointer-events-none absolute right-1.5 bottom-1.5 h-2.5 w-2.5 border-r-2 border-b-2 border-white drop-shadow" />
                  </div>

                  {/* Clean Top Dimension Pills */}
                  <span
                    className="pointer-events-none absolute top-3 left-3 z-20 bg-black/60 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoOriginalLabel} · {DEMO_ORIG_W}×{DEMO_ORIG_H}
                  </span>
                  <span
                    className="pointer-events-none absolute top-3 right-3 z-20 bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoTargetLabel} · {width}×{height} px
                  </span>
                </div>
              </div>

              {/* Overlapping Floating Primary Upload Pill */}
              <div className="relative z-30 -mt-6 flex flex-col items-center">
                <ToolButton
                  variant="primary"
                  className="px-8 py-3.5 text-sm shadow-[0_16px_36px_rgba(0,0,0,0.18)]"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>{copy.uploadCta}</span>
                </ToolButton>
                <p className="mt-2.5 text-center text-xs text-[var(--pt-ink-muted)]">
                  {copy.dropWhisper}
                </p>
              </div>
            </div>

            {/* RIGHT SATELLITE CARD: Interactive Fit Mode & Format */}
            <div className="relative z-10 -ml-4 hidden w-[198px] shrink-0 self-end pb-14 transition-all duration-200 hover:z-30 lg:block xl:-ml-3 xl:w-[216px]">
              <div
                className="rotate-[2.8deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satFitTitle}</span>
                </div>

                {/* Fit Mode Pills */}
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'cover', label: copy.fitCoverShort },
                      { id: 'contain', label: copy.fitContainShort },
                      { id: 'stretch', label: copy.fitStretchShort },
                    ] as const
                  ).map((mode) => {
                    const active = fitMode === mode.id
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFitMode(mode.id)}
                        className={cn(
                          'cursor-pointer border px-1.5 py-1 text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {mode.label}
                      </button>
                    )
                  })}
                </div>

                {/* Format Picker */}
                <div className="mt-2.5">
                  <ImageFormatPicker
                    value={format}
                    onChange={setFormat}
                    ariaLabel={copy.exportFormat}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Quick Preset Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:hidden">
            {SOCIAL_PRESETS.slice(0, 3).map((p) => {
              const active = width === p.w && height === p.h
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applySocialPreset(p.w, p.h)}
                  className={cn(
                    'cursor-pointer border px-2.5 py-1 pt-mono text-xs font-semibold',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {p.w}×{p.h}
                </button>
              )
            })}
            <button
              type="button"
              disabled={loadingSample}
              onClick={() => void handleLoadSample()}
              className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-1 text-xs font-semibold text-[var(--pt-ink-soft)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {loadingSample ? copy.loadingSample : copy.trySampleBtn}
            </button>
          </div>
        </div>
      ) : (
        /* ==================== STATE 2: FULL-BREATH CANVAS + FLOATING DOCK ==================== */
        <div className="mx-auto max-w-6xl space-y-3.5">
          {/* Batch Queue Bar (renders automatically when batch.length > 1) */}
          <BatchQueueBar
            items={batch}
            activeIndex={activeIndex}
            onSelect={setActiveIndex}
            onRemove={handleRemoveItem}
            onClearAll={handleClearAll}
            processItem={async (img) => {
              const blob = await renderOne(img)
              const ext = extFromMime(blob.type || format)
              const base = img.name.replace(/\.[^.]+$/, '') || 'image'
              return { name: `${base}-${width}x${height}.${ext}`, blob }
            }}
            zipFilename={`resized-batch-${batch.length}.zip`}
          />

          {/* Compact Single-Row Top Strip (strict filename truncation + live dims + quick scale) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                className="shrink-0"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{copy.addImages}</span>
              </ToolButton>

              <ToolButton
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={handleClearAll}
                aria-label={copy.clearAll}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.clearAll}</span>
              </ToolButton>

              <div className="flex min-w-0 items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span
                  title={source.name}
                  className="hidden max-w-[140px] truncate md:inline lg:max-w-[220px]"
                >
                  {source.name}
                </span>
                <span className="shrink-0 text-[var(--pt-ink-soft)]">
                  {source.width}×{source.height} → {width}×{height}
                </span>
              </div>

              <span
                className="shrink-0 bg-[var(--pt-accent-soft)] px-2 py-0.5 pt-mono text-[11px] font-bold text-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {scalePct}%{outBlob ? ` · ${formatBytes(outBlob.size)}` : ''}
              </span>

              {relayedLoaded && (
                <span
                  className="hidden shrink-0 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-accent)] lg:inline-block"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.relayedBadge}
                </span>
              )}
            </div>

            {/* Quick Scale Percentage Pills (desktop/tablet) */}
            <div className="hidden shrink-0 items-center gap-1 sm:flex">
              {[50, 75, 100, 200].map((pct) => {
                const active = scalePct === pct && lockRatio
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyScalePercent(pct)}
                    className={cn(
                      'cursor-pointer border px-2 py-1 pt-mono text-[11px] font-semibold transition-colors',
                      active
                        ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {pct}%
                  </button>
                )
              })}
            </div>
          </div>

          {/* Centerpiece Resized Canvas */}
          <div className="relative">
            <div
              className="relative flex min-h-[min(360px,50svh)] items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_22px_54px_rgba(0,0,0,0.09)] sm:min-h-[min(450px,54svh)] sm:p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div
                className="relative flex w-full items-center justify-center overflow-hidden p-0 sm:p-3"
                style={{
                  borderRadius: 'calc(var(--pt-radius-card) * 0.65)',
                  ...CHECKERBOARD_STYLE,
                }}
              >
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt={copy.resizedPreviewAlt}
                    className="block max-h-[min(560px,56svh)] max-w-full border border-[var(--pt-border-subtle)] object-contain shadow-sm"
                    style={{
                      imageRendering: pixelArt ? 'pixelated' : 'auto',
                    }}
                  />
                )}

                {/* Subtle Target Dimension Overlay Pill */}
                <span
                  className="pointer-events-none absolute top-2.5 right-2.5 bg-black/60 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {width} × {height} px
                </span>
              </div>
            </div>

            {/* ==================== FLOATING HARDWARE PILL DOCK ==================== */}
            <div className="relative z-10 mt-3 flex justify-center px-0 sm:-mt-5 sm:px-2">
              <div
                className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.13)] sm:gap-2.5 sm:px-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Inline Width × Lock × Height Inputs */}
                <div className="flex items-center gap-1.5">
                  <ToolInput
                    size="sm"
                    type="number"
                    min={1}
                    max={MAX_DIM}
                    aria-label={copy.widthAria}
                    value={widthDraft}
                    onChange={(e) => handleWidthInputChange(e.target.value)}
                    onBlur={handleWidthBlur}
                    className="w-[74px] text-center pt-mono"
                  />

                  <button
                    type="button"
                    onClick={() => setLockRatio((v) => !v)}
                    aria-pressed={lockRatio}
                    title={copy.toggleAspectLockTitle}
                    aria-label={copy.toggleAspectLockTitle}
                    className={cn(
                      'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border transition-colors',
                      lockRatio
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {lockRatio ? (
                      <Link2 className="h-3.5 w-3.5" />
                    ) : (
                      <Unlink2 className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <ToolInput
                    size="sm"
                    type="number"
                    min={1}
                    max={MAX_DIM}
                    aria-label={copy.heightAria}
                    value={heightDraft}
                    onChange={(e) => handleHeightInputChange(e.target.value)}
                    onBlur={handleHeightBlur}
                    className="w-[74px] text-center pt-mono"
                  />
                </div>

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Fit Mode Segmented Control */}
                <div
                  role="radiogroup"
                  aria-label={copy.fitModeLabel}
                  className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {(
                    [
                      { id: 'cover', label: copy.fitCoverShort },
                      { id: 'contain', label: copy.fitContainShort },
                      { id: 'stretch', label: copy.fitStretchShort },
                    ] as const
                  ).map((mode) => {
                    const active = fitMode === mode.id
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setFitMode(mode.id)}
                        className={cn(
                          'cursor-pointer px-2.5 py-1 text-xs font-semibold transition-colors',
                          active
                            ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                            : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {mode.label}
                      </button>
                    )
                  })}
                </div>

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Expandable Presets & Format Drawer Button */}
                <ToolButton
                  variant={optionsOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setOptionsOpen((v) => !v)}
                  aria-expanded={optionsOpen}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{copy.moreOptions}</span>
                  {hasExtraOptionsActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                  )}
                </ToolButton>

                {/* Primary Download CTA */}
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleDownload}
                  disabled={!outBlob}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {copy.download} {getImageFormatLabel(format)}
                  </span>
                </ToolButton>
              </div>
            </div>
          </div>

          {/* ==================== COMPACT EXPANDABLE PRESETS & FORMAT DRAWER ==================== */}
          {optionsOpen && (
            <div
              className="mx-auto max-w-4xl border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-3.5 shadow-sm sm:p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Left: Social Presets + Scale Percentage */}
                <div className="space-y-3">
                  <div>
                    <div className="pt-label mb-1.5">{copy.socialPresets}</div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {SOCIAL_PRESETS.map((p) => {
                        const active = width === p.w && height === p.h
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => applySocialPreset(p.w, p.h)}
                            className={cn(
                              'flex cursor-pointer flex-col items-start border px-2.5 py-1.5 text-left transition-colors',
                              active
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                                : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                            )}
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          >
                            <span className="text-xs font-bold">{copy.presets[p.id]}</span>
                            <span className="pt-mono text-[10px] opacity-75">
                              {p.w} × {p.h}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="pt-label mb-1.5">{copy.scalePercentage}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {[25, 50, 75, 100, 150, 200].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => applyScalePercent(pct)}
                          className="pt-tab cursor-pointer px-2.5 py-1 pt-mono text-xs"
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right: Export Format, Quality, Padding Color, Pixel Art */}
                <div className="space-y-3">
                  <ToolField label={copy.exportFormat}>
                    <ImageFormatPicker
                      value={format}
                      onChange={setFormat}
                      ariaLabel={copy.exportFormat}
                    />
                  </ToolField>

                  {format !== 'image/png' && (
                    <ToolField label={copy.qualityLabel(quality)}>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  )}

                  {(fitMode === 'contain' || format === 'image/jpeg') && (
                    <ToolField
                      label={
                        fitMode === 'contain'
                          ? copy.paddingBackground
                          : copy.jpegMatteBackground
                      }
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="color"
                          value={bgColor}
                          onChange={(e) => setBgColor(e.target.value)}
                          className="h-7 w-8 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
                        />
                        {BG_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setBgColor(hex)}
                            className={cn(
                              'flex cursor-pointer items-center gap-1 border px-2 py-0.5 pt-mono text-[0.7rem]',
                              bgColor.toUpperCase() === hex
                                ? 'border-[var(--pt-accent)] text-[var(--pt-ink)]'
                                : 'border-[var(--pt-border)] text-[var(--pt-ink-muted)]',
                            )}
                            style={{ borderRadius: 'var(--pt-radius-pill)' }}
                          >
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--pt-border)]"
                              style={{ backgroundColor: hex }}
                            />
                            <span>{hex}</span>
                          </button>
                        ))}
                      </div>
                    </ToolField>
                  )}

                  <ToolToggle
                    checked={pixelArt}
                    onChange={setPixelArt}
                    label={copy.pixelArtToggle}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Tool-to-Tool Relay Bar */}
          {outBlob && (
            <ImageRelayBar
              currentToolId="image-resizer"
              getOutputFiles={async () => {
                if (batch.length <= 1) {
                  const ext = extFromMime(outBlob.type || format)
                  const base = source.name.replace(/\.[^.]+$/, '') || 'image'
                  return [
                    new File([outBlob], `${base}-${width}x${height}.${ext}`, {
                      type: outBlob.type || format,
                    }),
                  ]
                }
                const files: File[] = []
                for (let i = 0; i < batch.length; i++) {
                  const img = batch[i]
                  const blob = i === activeIndex ? outBlob : await renderOne(img)
                  const ext = extFromMime(blob.type || format)
                  const base = img.name.replace(/\.[^.]+$/, '') || 'image'
                  files.push(
                    new File([blob], `${base}-${width}x${height}.${ext}`, {
                      type: blob.type || format,
                    }),
                  )
                }
                return files
              }}
            />
          )}
        </div>
      )}
    </div>
  )
}
