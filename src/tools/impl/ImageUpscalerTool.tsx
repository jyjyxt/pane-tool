import {
  AlertTriangle,
  Download,
  Eye,
  ImagePlus,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { BatchQueueBar } from '#/tools/image/BatchQueueBar'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  createSampleImageFile,
  detectWebpSupport,
  downloadBlob,
  extFromMime,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { upscaleImageCanvas } from '#/tools/image/pixelLabUtils'
import type { UpscaleEngineMode } from '#/tools/image/pixelLabUtils'
import {
  clearRecentFileRelayMeta,
  getRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'

type ExportFmt = 'image/png' | 'image/webp' | 'image/jpeg'
type ScaleFactor = 2 | 3 | 4
type PreviewZoom = 'fit' | 'actual'

const SCALE_FACTORS: readonly ScaleFactor[] = [2, 3, 4]
const ENGINE_MODES: readonly UpscaleEngineMode[] = ['detail-sr', 'cas-lanczos', 'pixel-epx']
const FORMAT_CHOICES: readonly ExportFmt[] = ['image/png', 'image/webp', 'image/jpeg']

const DEMO_SHARP_URL = '/demo/tools/upscaler-kingfisher.webp'
const DEMO_LOWRES_URL = '/demo/tools/upscaler-kingfisher-lowres.webp'
const DEMO_BASE_W = 240
const DEMO_BASE_H = 180

const CHECKERBOARD_STYLE = {
  backgroundColor: 'var(--pt-surface-alt)',
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.14) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
} as const

interface UpscaledResult {
  blob: Blob
  url: string
  width: number
  height: number
  actualMime: string
  factor: ScaleFactor
}

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(file.name)
  )
}

function buildUpscaledFilename(
  sourceName: string,
  factor: ScaleFactor,
  actualMime: string,
): string {
  const base = sourceName.replace(/\.[^.]+$/, '') || 'image'
  const ext = extFromMime(actualMime)
  return `${base}-${factor}x.${ext}`
}

function mimeToLabel(mime: string, fallback: ExportFmt): string {
  if (mime === 'image/png') return FORMAT_META['image/png'].label
  if (mime === 'image/jpeg') return FORMAT_META['image/jpeg'].label
  if (mime === 'image/webp') return FORMAT_META['image/webp'].label
  return FORMAT_META[fallback].label
}

interface UpscalerCopy {
  loadError: string
  upscaleError: string
  uploadCta: string
  dropWhisper: string
  dropOverlayTitle: string
  addImages: string
  clearAll: string
  relayedBadge: string
  trySampleBtn: string
  loadingSample: string
  satScaleTitle: string
  satScaleHint: string
  satEngineTitle: string
  demoOriginalBadge: string
  demoEnhancedBadge: (factor: number, w: number, h: number) => string
  engineShortDetailSr: string
  engineShortCas: string
  engineShortEpx: string
  engineDescDetailSr: string
  engineDescCas: string
  engineDescEpx: string
  scaleAria: string
  engineAria: string
  moreOptions: string
  sharpnessLabel: (v: number) => string
  denoiseLabel: (v: number) => string
  formatLabel: string
  unsupportedWebp: string
  processing: string
  download: string
  originalBadge: string
  enhancedBadge: (factor: number) => string
  viewingOriginalBadge: string
  zoomFit: string
  zoomActual: string
  holdOriginal: string
  dragHint: string
  splitAria: string
  originalAlt: string
  enhancedAlt: string
  capNotice: string
  localPrivacyFooter: string
}

const COPY: Record<LocaleId, UpscalerCopy> = {
  en: {
    loadError: 'Failed to load image',
    upscaleError: 'Failed to upscale or encode image',
    uploadCta: 'Upload or Drop Images',
    dropWhisper: 'Enlarge 2×–4× locally · Batch JPG, PNG, WebP · ⌘V paste · Free & no watermark',
    dropOverlayTitle: 'Release to upscale images',
    addImages: 'Add',
    clearAll: 'Clear',
    relayedBadge: 'Relayed',
    trySampleBtn: 'Try with low-res sample',
    loadingSample: 'Loading…',
    satScaleTitle: 'Upscale Factor',
    satScaleHint: 'Up to 4× resolution boost',
    satEngineTitle: 'Engine & Format',
    demoOriginalBadge: `Original · ${DEMO_BASE_W}×${DEMO_BASE_H}`,
    demoEnhancedBadge: (f, w, h) => `Enhanced ${f}× · ${w}×${h}`,
    engineShortDetailSr: 'Detail SR',
    engineShortCas: 'Fast CAS',
    engineShortEpx: 'Pixel EPX',
    engineDescDetailSr: 'Progressive Detail SR — edge-preserving denoise + Lanczos-3 + CAS sharpen.',
    engineDescCas: 'Fast Lanczos-3 + Contrast Adaptive Sharpening for crisp photos & UI.',
    engineDescEpx: 'Pixel-Art EPX / Scale2x — crisp stair-stepped edges with zero blur.',
    scaleAria: 'Upscale multiplier',
    engineAria: 'Upscaling engine',
    moreOptions: 'Sharpen & Format',
    sharpnessLabel: (v) => `Detail Sharpening (${v}%)`,
    denoiseLabel: (v) => `Edge-Preserving Denoise (${v}%)`,
    formatLabel: 'Output Format',
    unsupportedWebp: 'WebP encoding is unsupported in this browser',
    processing: 'Upscaling…',
    download: 'Download',
    originalBadge: 'Original',
    enhancedBadge: (f) => `Upscaled ${f}×`,
    viewingOriginalBadge: 'Original',
    zoomFit: 'Fit',
    zoomActual: '100%',
    holdOriginal: 'Original',
    dragHint: 'Drag across photo to inspect upscaled edge sharpness',
    splitAria: 'Original and upscaled comparison position',
    originalAlt: 'Original low-resolution photo',
    enhancedAlt: 'Upscaled high-resolution preview',
    capNotice: 'Max output edge is capped at 4096 px to keep browser memory fast.',
    localPrivacyFooter: '100% local in your browser — zero server uploads.',
  },
  'zh-CN': {
    loadError: '图片加载失败',
    upscaleError: '图片放大或导出失败',
    uploadCta: '选择或拖入图片（支持批量）',
    dropWhisper: '支持 2×–4× 高清放大与锐化 · JPG/PNG/WebP · ⌘V 粘贴 · 免费无水印',
    dropOverlayTitle: '松手即可开始高清放大',
    addImages: '添加图片',
    clearAll: '清空',
    relayedBadge: '接力载入',
    trySampleBtn: '用低清示例图试一下',
    loadingSample: '载入中…',
    satScaleTitle: '放大倍率',
    satScaleHint: '最高 4× 清晰度增强',
    satEngineTitle: '引擎与格式',
    demoOriginalBadge: `原图 · ${DEMO_BASE_W}×${DEMO_BASE_H}`,
    demoEnhancedBadge: (f, w, h) => `放大 ${f}× · ${w}×${h}`,
    engineShortDetailSr: '细节超分',
    engineShortCas: '高速锐化',
    engineShortEpx: '像素 EPX',
    engineDescDetailSr: '细节超分增强：保边降噪 + 渐进 Lanczos-3 + AMD CAS 自适应锐化。',
    engineDescCas: '高速 Lanczos-3 + 自适应对比度锐化，适合照片与界面截图。',
    engineDescEpx: '像素画 EPX / Scale2x 算法，放大边缘利落无模糊。',
    scaleAria: '放大倍率',
    engineAria: '清晰化算法引擎',
    moreOptions: '锐化 / 格式',
    sharpnessLabel: (v) => `细节锐化强度（${v}%）`,
    denoiseLabel: (v) => `保边降噪强度（${v}%）`,
    formatLabel: '导出格式',
    unsupportedWebp: '当前浏览器不支持 WebP 编码',
    processing: '放大中…',
    download: '下载',
    originalBadge: '原图',
    enhancedBadge: (f) => `放大 ${f}×`,
    viewingOriginalBadge: '原图',
    zoomFit: '适应',
    zoomActual: '100%',
    holdOriginal: '看原图',
    dragHint: '在图片上左右拖动即可检查放大后的边缘细节',
    splitAria: '原图与放大后对比位置',
    originalAlt: '低清原图预览',
    enhancedAlt: '高清放大后预览',
    capNotice: '单边输出上限 4096 px，保障大倍率放大流畅不卡顿。',
    localPrivacyFooter: '全程纯本地计算，图片不上传服务器。',
  },
  ja: {
    loadError: '画像の読み込みに失敗しました',
    upscaleError: '画像の拡大または書き出しに失敗しました',
    uploadCta: '画像を選択 / ドロップ（複数可）',
    dropWhisper: '2×〜4× 高画質拡大 · JPG・PNG・WebP 対応 · ⌘V 貼付 · 無料＆透かしなし',
    dropOverlayTitle: 'ドロップして高画質拡大を開始',
    addImages: '追加',
    clearAll: 'クリア',
    relayedBadge: 'リレー読込',
    trySampleBtn: '低解像度サンプルで試す',
    loadingSample: '読込中…',
    satScaleTitle: '拡大倍率',
    satScaleHint: '最大 4× まで鮮明に拡大',
    satEngineTitle: 'エンジン・形式',
    demoOriginalBadge: `元画像 · ${DEMO_BASE_W}×${DEMO_BASE_H}`,
    demoEnhancedBadge: (f, w, h) => `${f}× 拡大 · ${w}×${h}`,
    engineShortDetailSr: 'ディテールSR',
    engineShortCas: '高速 CAS',
    engineShortEpx: 'ドット絵 EPX',
    engineDescDetailSr: 'ディテール超解像：エッジ保持ノイズ除去＋Lanczos-3＋CAS シャープ化。',
    engineDescCas: '高速 Lanczos-3＋コントラスト適応シャープ化。写真や UI に最適。',
    engineDescEpx: 'ドット絵向け EPX / Scale2x：ぼやけずくっきり拡大します。',
    scaleAria: '拡大倍率',
    engineAria: '拡大アルゴリズム',
    moreOptions: 'シャープ・形式',
    sharpnessLabel: (v) => `シャープ強度（${v}%）`,
    denoiseLabel: (v) => `エッジ保持ノイズ除去（${v}%）`,
    formatLabel: '出力形式',
    unsupportedWebp: 'このブラウザでは WebP に非対応です',
    processing: '拡大中…',
    download: '保存',
    originalBadge: '元画像',
    enhancedBadge: (f) => `${f}× 拡大`,
    viewingOriginalBadge: '元画像',
    zoomFit: '全体',
    zoomActual: '100%',
    holdOriginal: '元画像',
    dragHint: '画像上を左右にドラッグして輪郭の鮮明さを比較できます',
    splitAria: '元画像と拡大後の比較位置',
    originalAlt: '拡大前の低解像度画像',
    enhancedAlt: '拡大後の高解像度プレビュー',
    capNotice: 'ブラウザの安定動作のため、最大出力辺は 4096 px に制限されます。',
    localPrivacyFooter: '完全ブラウザ完結 — 画像が外部送信されることはありません。',
  },
}

export function ImageUpscalerTool() {
  const copy = useLocalizedCopy(COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  const [batch, setBatch] = useState<LoadedImage[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const source = batch[activeIndex] ?? null

  const [factor, setFactor] = useState<ScaleFactor>(2)
  const [engine, setEngine] = useState<UpscaleEngineMode>('detail-sr')
  const [sharpness, setSharpness] = useState(70)
  const [denoise, setDenoise] = useState(35)
  const [format, setFormat] = useState<ExportFmt>('image/png')
  const [webpSupported, setWebpSupported] = useState(true)
  const [optionsOpen, setOptionsOpen] = useState(false)

  const [result, setResult] = useState<UpscaledResult | null>(null)
  const [splitPos, setSplitPos] = useState(50)
  const [demoSplit, setDemoSplit] = useState(48)
  const [previewZoom, setPreviewZoom] = useState<PreviewZoom>('fit')
  const [peekingOriginal, setPeekingOriginal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [relayedLoaded, setRelayedLoaded] = useState<boolean>(() => {
    if (!relayEnabled) return false
    return Boolean(getRecentFileRelayMeta(relayTargetId))
  })
  const [error, setError] = useState<string | null>(null)

  const batchRef = useRef<LoadedImage[]>([])
  batchRef.current = batch
  const resultUrlRef = useRef<string | null>(null)
  resultUrlRef.current = result?.url ?? null
  const runIdRef = useRef(0)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const demoStageRef = useRef<HTMLDivElement | null>(null)
  const compareStageRef = useRef<HTMLDivElement | null>(null)
  const draggingDemoRef = useRef(false)
  const draggingSplitRef = useRef(false)
  const dragDepthRef = useRef(0)

  useEffect(() => {
    let active = true
    void detectWebpSupport().then((supported) => {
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

  useEffect(() => {
    return () => {
      runIdRef.current += 1
      batchRef.current.forEach((b) => revokeLoadedImage(b))
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current)
    }
  }, [])

  const upscaleOne = useCallback(
    async (img: LoadedImage): Promise<Omit<UpscaledResult, 'url'>> => {
      const targetFmt: ExportFmt =
        format === 'image/webp' && !webpSupported ? 'image/png' : format
      const outCanvas = upscaleImageCanvas(img.element, {
        factor,
        engine,
        sharpness: sharpness / 100,
        denoise: denoise / 100,
      })
      const blob = await canvasToBlob(outCanvas, targetFmt, 0.94)
      return {
        blob,
        width: outCanvas.width,
        height: outCanvas.height,
        actualMime: blob.type || targetFmt,
        factor,
      }
    },
    [factor, engine, sharpness, denoise, format, webpSupported],
  )

  const handleFiles = useCallback(
    async (files: File[], fromRelay = false) => {
      const valid = files.filter(isImageFile)
      if (valid.length === 0) return
      if (!fromRelay) {
        clearRecentFileRelayMeta(relayTargetId)
        setRelayedLoaded(false)
      }
      const loaded: LoadedImage[] = []
      try {
        for (const f of valid) {
          loaded.push(await loadImageFromFile(f))
        }
        const wasEmpty = batchRef.current.length === 0
        setBatch((prev) => [...prev, ...loaded])
        if (wasEmpty) setActiveIndex(0)
        setError(null)
      } catch (err) {
        loaded.forEach((b) => revokeLoadedImage(b))
        setError(err instanceof Error ? err.message : copyRef.current.loadError)
      }
    },
    [relayTargetId],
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

  const handleClearAll = useCallback(() => {
    runIdRef.current += 1
    batchRef.current.forEach((b) => revokeLoadedImage(b))
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current)
      resultUrlRef.current = null
    }
    setBatch([])
    setActiveIndex(0)
    setResult(null)
    setBusy(false)
    setPeekingOriginal(false)
    setRelayedLoaded(false)
    setError(null)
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
    setError(null)
    try {
      const res = await fetch(DEMO_LOWRES_URL)
      if (!res.ok) throw new Error('fetch failed')
      const blob = await res.blob()
      const sampleFile = new File([blob], 'kingfisher-lowres.webp', {
        type: blob.type || 'image/webp',
      })
      await handleFiles([sampleFile], false)
    } catch {
      try {
        const fallback = await createSampleImageFile('scene')
        await handleFiles([fallback], false)
      } catch {
        setError(copyRef.current.loadError)
      }
    } finally {
      setLoadingSample(false)
    }
  }

  // Auto-run upscale with a short debounce when source or settings change
  useEffect(() => {
    const myRunId = ++runIdRef.current
    if (!source) {
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current)
        resultUrlRef.current = null
      }
      setResult(null)
      setBusy(false)
      return
    }

    const timer = window.setTimeout(async () => {
      if (myRunId !== runIdRef.current) return
      setBusy(true)
      // Yield one frame so "Upscaling…" badge paints before synchronous canvas pass
      await new Promise((r) => window.setTimeout(r, 16))
      if (myRunId !== runIdRef.current) return
      try {
        const res = await upscaleOne(source)
        if (myRunId !== runIdRef.current) return
        const url = URL.createObjectURL(res.blob)
        const prevUrl = resultUrlRef.current
        resultUrlRef.current = url
        setResult({ ...res, url })
        if (prevUrl) URL.revokeObjectURL(prevUrl)
        setError(null)
      } catch (err) {
        if (myRunId === runIdRef.current) {
          setError(
            err instanceof Error && err.message
              ? err.message
              : copyRef.current.upscaleError,
          )
        }
      } finally {
        if (myRunId === runIdRef.current) setBusy(false)
      }
    }, 120)

    return () => {
      window.clearTimeout(timer)
    }
  }, [source, upscaleOne])

  const outputFilename = source && result
    ? buildUpscaledFilename(source.name, result.factor, result.actualMime)
    : ''

  const downloadFormatLabel = result
    ? mimeToLabel(result.actualMime, format)
    : FORMAT_META[format].label

  const handleDownload = () => {
    if (!source || !result) return
    downloadBlob(result.blob, outputFilename)
  }

  const updateDemoSplitFromX = (clientX: number) => {
    const el = demoStageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = Math.min(94, Math.max(6, Math.round(((clientX - rect.left) / rect.width) * 100)))
    setDemoSplit(pct)
  }

  const updateSplitFromClientX = (clientX: number) => {
    const el = compareStageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = ((clientX - rect.left) / rect.width) * 100
    setSplitPos(Math.max(0, Math.min(100, Math.round(pct))))
  }

  const engineShortLabel = (mode: UpscaleEngineMode) =>
    mode === 'detail-sr'
      ? copy.engineShortDetailSr
      : mode === 'cas-lanczos'
        ? copy.engineShortCas
        : copy.engineShortEpx

  const engineDesc =
    engine === 'detail-sr'
      ? copy.engineDescDetailSr
      : engine === 'cas-lanczos'
        ? copy.engineDescCas
        : copy.engineDescEpx

  const hasCustomOptions = sharpness !== 70 || denoise !== 35 || format !== 'image/png'

  return (
    <div
      className="relative space-y-4"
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
      {/* Hidden Multi-File Input (always reset after select) */}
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

      {error && (
        <div
          role="alert"
          className="mx-auto flex max-w-2xl items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ==================== STATE 1: WIDE LAYERED STUDIO COLLAGE ==================== */}
      {!source ? (
        <div className="relative overflow-x-clip py-2 sm:py-4">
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
            {/* LEFT SATELLITE CARD: Interactive Scale Presets + Low-Res Sample */}
            <div className="relative z-10 -mr-4 hidden w-[192px] shrink-0 self-start pt-8 transition-all duration-200 hover:z-30 lg:block xl:-mr-3 xl:w-[212px]">
              <div
                className="-rotate-[3.2deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satScaleTitle}</span>
                </div>
                <p className="mb-2.5 text-[11px] text-[var(--pt-ink-muted)]">
                  {copy.satScaleHint}
                </p>

                <div className="grid grid-cols-3 gap-1.5">
                  {SCALE_FACTORS.map((f) => {
                    const active = factor === f
                    return (
                      <button
                        key={f}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFactor(f)}
                        className={cn(
                          'cursor-pointer border px-2 py-1 pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {f}×
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  disabled={loadingSample}
                  onClick={() => void handleLoadSample()}
                  className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-50"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <span>{loadingSample ? copy.loadingSample : copy.trySampleBtn}</span>
                </button>
              </div>
            </div>

            {/* CENTER HERO STAGE: Wide 4:3 Authentic Low-Res vs Crisp Upscaled Split */}
            <div
              className="relative z-20 mx-auto shrink-0"
              style={{ width: 'min(100%, 680px, calc(56vh * 4 / 3))' }}
            >
              <div
                className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_26px_64px_rgba(0,0,0,0.13)] sm:p-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div
                  ref={demoStageRef}
                  onPointerDown={(e) => {
                    draggingDemoRef.current = true
                    e.currentTarget.setPointerCapture(e.pointerId)
                    updateDemoSplitFromX(e.clientX)
                  }}
                  onPointerMove={(e) => {
                    if (!draggingDemoRef.current) return
                    updateDemoSplitFromX(e.clientX)
                  }}
                  onPointerUp={(e) => {
                    if (!draggingDemoRef.current) return
                    draggingDemoRef.current = false
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId)
                    }
                  }}
                  onPointerCancel={() => {
                    draggingDemoRef.current = false
                  }}
                  className="relative aspect-[4/3] w-full cursor-ew-resize touch-none select-none overflow-hidden border border-[var(--pt-border-subtle)]"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.72)' }}
                >
                  {/* Right: Razor-Sharp High-Res Kingfisher */}
                  <img
                    src={DEMO_SHARP_URL}
                    alt={copy.enhancedAlt}
                    draggable={false}
                    className="block h-full w-full object-cover"
                  />

                  {/* Left: Genuine Low-Res Downscaled Photo */}
                  <div
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - demoSplit}% 0 0)` }}
                  >
                    <img
                      src={DEMO_LOWRES_URL}
                      alt={copy.originalAlt}
                      draggable={false}
                      className="block h-full w-full object-cover"
                      style={{
                        imageRendering: engine === 'pixel-epx' ? 'pixelated' : 'auto',
                      }}
                    />
                  </div>

                  {/* Resolution Comparison Corner Pills */}
                  <span
                    className="pointer-events-none absolute top-3 left-3 bg-black/65 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoOriginalBadge}
                  </span>
                  <span
                    className="pointer-events-none absolute top-3 right-3 bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoEnhancedBadge(factor, DEMO_BASE_W * factor, DEMO_BASE_H * factor)}
                  </span>

                  {/* Center split line & tactile knob */}
                  <div
                    className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_14px_rgba(0,0,0,0.34)]"
                    style={{ left: `${demoSplit}%` }}
                  >
                    <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-lg">
                      <MoveHorizontal className="h-4 w-4" />
                    </div>
                  </div>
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

            {/* RIGHT SATELLITE CARD: Interactive Engine & Format Presets */}
            <div className="relative z-10 -ml-4 hidden w-[200px] shrink-0 self-end pb-14 transition-all duration-200 hover:z-30 lg:block xl:-ml-3 xl:w-[218px]">
              <div
                className="rotate-[2.8deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satEngineTitle}</span>
                </div>

                {/* Engine Pills */}
                <div className="flex flex-col gap-1.5">
                  {ENGINE_MODES.map((mode) => {
                    const active = engine === mode
                    return (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setEngine(mode)}
                        className={cn(
                          'cursor-pointer border px-2.5 py-1 text-left pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {engineShortLabel(mode)}
                      </button>
                    )
                  })}
                </div>

                {/* Output Format Pills */}
                <div className="mt-2.5 grid grid-cols-3 gap-1">
                  {FORMAT_CHOICES.map((fmt) => {
                    const unavailable = fmt === 'image/webp' && !webpSupported
                    const active = format === fmt
                    return (
                      <button
                        key={fmt}
                        type="button"
                        disabled={unavailable}
                        aria-pressed={active}
                        onClick={() => setFormat(fmt)}
                        className={cn(
                          'cursor-pointer border px-1.5 py-1 pt-mono text-[10.5px] font-semibold transition-colors disabled:opacity-40',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {FORMAT_META[fmt].label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Quick Preset Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:hidden">
            {([2, 4] as const).map((f) => {
              const active = factor === f
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFactor(f)}
                  className={cn(
                    'cursor-pointer border px-3 py-1 pt-mono text-xs font-semibold',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {f}×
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
        /* ==================== STATE 2: FULL-BREATH COMPARE CANVAS + FLOATING DOCK ==================== */
        <div className="mx-auto max-w-6xl space-y-3.5">
          {/* Multi-Image Batch Queue Bar */}
          <BatchQueueBar
            items={batch}
            activeIndex={activeIndex}
            onSelect={setActiveIndex}
            onRemove={handleRemoveItem}
            onClearAll={handleClearAll}
            processItem={async (img) => {
              const res = await upscaleOne(img)
              return {
                name: buildUpscaledFilename(img.name, res.factor, res.actualMime),
                blob: res.blob,
              }
            }}
            zipFilename={`upscaled-${factor}x-batch-${batch.length}.zip`}
          />

          {/* Compact Single-Row Top Strip */}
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
                  {source.width}×{source.height} →{' '}
                  {result ? `${result.width}×${result.height}` : '…'}
                </span>
              </div>

              <span
                className={cn(
                  'shrink-0 px-2 py-0.5 pt-mono text-[11px] font-bold',
                  busy
                    ? 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                    : 'bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {busy
                  ? copy.processing
                  : result
                    ? `${result.factor}× · ${formatBytes(result.blob.size)}`
                    : `${factor}×`}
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

            {/* Zoom 100% + Hold-to-Compare Micro Pills */}
            <div className="flex shrink-0 items-center gap-1.5">
              <ToolButton
                variant={previewZoom === 'actual' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setPreviewZoom((z) => (z === 'fit' ? 'actual' : 'fit'))}
              >
                {previewZoom === 'actual' ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {previewZoom === 'actual' ? copy.zoomFit : copy.zoomActual}
                </span>
              </ToolButton>

              <ToolButton
                variant={peekingOriginal ? 'primary' : 'secondary'}
                size="sm"
                onPointerDown={() => setPeekingOriginal(true)}
                onPointerUp={() => setPeekingOriginal(false)}
                onPointerLeave={() => setPeekingOriginal(false)}
                onPointerCancel={() => setPeekingOriginal(false)}
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.holdOriginal}</span>
              </ToolButton>
            </div>
          </div>

          {/* Centerpiece Compare Canvas */}
          <div className="relative">
            <div
              className={cn(
                'relative flex overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_22px_54px_rgba(0,0,0,0.09)] sm:p-4',
                previewZoom === 'actual'
                  ? 'min-h-[340px] max-h-[min(580px,58vh)] items-start justify-start overflow-auto'
                  : 'min-h-[min(360px,50vh)] items-center justify-center sm:min-h-[min(450px,54vh)]',
              )}
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div
                className={cn(
                  'flex w-full overflow-hidden p-0 sm:p-3',
                  previewZoom === 'actual'
                    ? 'items-start justify-start'
                    : 'items-center justify-center',
                )}
                style={{
                  borderRadius: 'calc(var(--pt-radius-card) * 0.65)',
                  ...CHECKERBOARD_STYLE,
                }}
              >
                <div
                  ref={compareStageRef}
                  onPointerDown={(e) => {
                    if (peekingOriginal) return
                    draggingSplitRef.current = true
                    e.currentTarget.setPointerCapture(e.pointerId)
                    updateSplitFromClientX(e.clientX)
                  }}
                  onPointerMove={(e) => {
                    if (!draggingSplitRef.current) return
                    updateSplitFromClientX(e.clientX)
                  }}
                  onPointerUp={(e) => {
                    if (!draggingSplitRef.current) return
                    draggingSplitRef.current = false
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId)
                    }
                  }}
                  onPointerCancel={() => {
                    draggingSplitRef.current = false
                  }}
                  className={cn(
                    'relative inline-block touch-none overflow-hidden select-none',
                    peekingOriginal ? 'cursor-default' : 'cursor-ew-resize',
                    previewZoom === 'actual' ? 'max-w-none' : 'max-w-full',
                  )}
                >
                  <img
                    src={peekingOriginal ? source.url : (result?.url ?? source.url)}
                    alt={peekingOriginal ? copy.originalAlt : copy.enhancedAlt}
                    draggable={false}
                    className={
                      previewZoom === 'actual'
                        ? 'block max-w-none'
                        : 'block max-h-[min(560px,56vh)] max-w-full object-contain'
                    }
                    style={
                      previewZoom === 'actual' && result
                        ? { width: result.width, height: result.height }
                        : undefined
                    }
                  />

                  {!peekingOriginal && result && (
                    <>
                      <div
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                        style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                      >
                        <img
                          src={source.url}
                          alt={copy.originalAlt}
                          draggable={false}
                          className="block h-full w-full object-fill"
                          style={{
                            imageRendering: engine === 'pixel-epx' ? 'pixelated' : 'auto',
                          }}
                        />
                      </div>

                      <div
                        className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.34)]"
                        style={{ left: `${splitPos}%` }}
                      >
                        <span className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-lg">
                          <MoveHorizontal className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </>
                  )}

                  {peekingOriginal ? (
                    <span
                      className="pointer-events-none absolute top-2.5 left-2.5 bg-black/65 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {copy.viewingOriginalBadge} · {source.width}×{source.height}
                    </span>
                  ) : (
                    <>
                      <span
                        className="pointer-events-none absolute top-2.5 left-2.5 bg-black/60 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {copy.originalBadge} · {source.width}×{source.height}
                      </span>
                      <span
                        className="pointer-events-none absolute top-2.5 right-2.5 bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {copy.enhancedBadge(result?.factor ?? factor)} ·{' '}
                        {result ? `${result.width}×${result.height}` : '…'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* ==================== FLOATING HARDWARE PILL DOCK ==================== */}
            <div className="relative z-10 mt-3 flex justify-center px-0 sm:-mt-5 sm:px-2">
              <div
                className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.13)] sm:gap-2.5 sm:px-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Scale Segmented Pill */}
                <div
                  role="radiogroup"
                  aria-label={copy.scaleAria}
                  className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {SCALE_FACTORS.map((f) => {
                    const active = factor === f
                    return (
                      <button
                        key={f}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setFactor(f)}
                        className={cn(
                          'cursor-pointer px-2.5 py-1 pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                            : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {f}×
                      </button>
                    )
                  })}
                </div>

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Engine Segmented Pill */}
                <div
                  role="radiogroup"
                  aria-label={copy.engineAria}
                  className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {ENGINE_MODES.map((mode) => {
                    const active = engine === mode
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setEngine(mode)}
                        className={cn(
                          'cursor-pointer px-2 py-1 pt-mono text-[11px] font-semibold transition-colors sm:px-2.5',
                          active
                            ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                            : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {engineShortLabel(mode)}
                      </button>
                    )
                  })}
                </div>

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Expandable Sharpen / Denoise / Format Drawer Toggle */}
                <ToolButton
                  variant={optionsOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setOptionsOpen((v) => !v)}
                  aria-expanded={optionsOpen}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{copy.moreOptions}</span>
                  {hasCustomOptions && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                  )}
                </ToolButton>

                {/* Primary Download CTA */}
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleDownload}
                  disabled={!result || busy}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {copy.download} {downloadFormatLabel}
                  </span>
                </ToolButton>
              </div>
            </div>
          </div>

          {/* ==================== COMPACT EXPANDABLE POWER OPTIONS DRAWER ==================== */}
          {optionsOpen && (
            <div
              className="mx-auto max-w-4xl border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-3.5 shadow-sm sm:p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-3">
                  {engine !== 'pixel-epx' && (
                    <ToolField label={copy.sharpnessLabel(sharpness)}>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={sharpness}
                        aria-label={copy.sharpnessLabel(sharpness)}
                        onChange={(e) => setSharpness(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  )}

                  {engine === 'detail-sr' && (
                    <ToolField label={copy.denoiseLabel(denoise)}>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={denoise}
                        aria-label={copy.denoiseLabel(denoise)}
                        onChange={(e) => setDenoise(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  )}
                </div>

                <div className="space-y-3">
                  <ToolField label={copy.formatLabel}>
                    <div className="flex flex-wrap gap-1.5">
                      {FORMAT_CHOICES.map((fmt) => {
                        const unavailable = fmt === 'image/webp' && !webpSupported
                        const active = format === fmt
                        return (
                          <button
                            key={fmt}
                            type="button"
                            disabled={unavailable}
                            title={unavailable ? copy.unsupportedWebp : undefined}
                            aria-pressed={active}
                            onClick={() => setFormat(fmt)}
                            className={cn(
                              'cursor-pointer border px-3 py-1 pt-mono text-xs font-semibold transition-colors disabled:opacity-40',
                              active
                                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                            )}
                            style={{ borderRadius: 'var(--pt-radius-pill)' }}
                          >
                            {FORMAT_META[fmt].label}
                          </button>
                        )
                      })}
                    </div>
                  </ToolField>
                  <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                    {engineDesc}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2.5 text-[11.5px] text-[var(--pt-ink-muted)]">
                <span>{copy.capNotice}</span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.localPrivacyFooter}</span>
                </span>
              </div>
            </div>
          )}

          {/* Subtle keyboard-accessible compare slider */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 px-1">
            <span className="text-xs text-[var(--pt-ink-muted)]">{copy.dragHint}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={splitPos}
              aria-label={copy.splitAria}
              onChange={(e) => setSplitPos(Number(e.target.value))}
              className="w-28 accent-[var(--pt-accent)] sm:w-36"
            />
            <span className="pt-mono text-[11px] font-semibold text-[var(--pt-ink-soft)]">
              {splitPos}%
            </span>
          </div>

          {/* Tool-to-Tool Relay Bar (single & batch) */}
          {result && (
            <ImageRelayBar
              currentToolId="image-upscaler"
              disabled={busy}
              getOutputFiles={async () => {
                if (batch.length <= 1) {
                  return [
                    new File([result.blob], outputFilename, {
                      type: result.actualMime,
                    }),
                  ]
                }
                const files: File[] = []
                for (let i = 0; i < batch.length; i++) {
                  const img = batch[i]
                  const itemRes = i === activeIndex ? result : await upscaleOne(img)
                  files.push(
                    new File(
                      [itemRes.blob],
                      buildUpscaledFilename(img.name, itemRes.factor, itemRes.actualMime),
                      { type: itemRes.actualMime },
                    ),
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
