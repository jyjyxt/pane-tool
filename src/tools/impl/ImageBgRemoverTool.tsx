import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ImagePlus,
  Palette,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolButton, cn } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { ImageFormatPicker, getImageFormatLabel } from '#/tools/image/ImageFormatPicker'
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

type BgFillMode = 'transparent' | 'solid' | 'gradient'
type AiModelTier = 'isnet_quint8' | 'isnet_fp16'
type ExportFmt = 'image/png' | 'image/webp' | 'image/jpeg'
type AiStageId = 'init' | 'fetch' | 'runtime' | 'inference'
type DemoSampleId = 'portrait' | 'cat' | 'latte'

interface DemoSample {
  id: DemoSampleId
  origUrl: string
  cutoutUrl: string
  filename: string
  aspectClass: string
}

const DEMO_SAMPLES: readonly DemoSample[] = [
  {
    id: 'portrait',
    origUrl: '/demo/bg-remover/portrait-orig.webp',
    cutoutUrl: '/demo/bg-remover/portrait-cutout.webp',
    filename: 'portrait-sample.webp',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'cat',
    origUrl: '/demo/bg-remover/cat-orig.webp',
    cutoutUrl: '/demo/bg-remover/cat-cutout.webp',
    filename: 'cat-sample.webp',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'latte',
    origUrl: '/demo/bg-remover/latte-orig.webp',
    cutoutUrl: '/demo/bg-remover/latte-cutout.webp',
    filename: 'latte-sample.webp',
    aspectClass: 'aspect-[4/3]',
  },
] as const

const MAX_CANVAS_PIXELS = 16_000_000 // Safari / iOS ~16.7 MP safe cap
const SOLID_SWATCHES = ['#ffffff', '#2563eb', '#e63946', '#111827'] as const
const CHECKERBOARD_STYLE = {
  backgroundColor: 'var(--pt-surface-alt)',
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.16) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
} as const

function classifyAiStage(rawKey: string): AiStageId {
  const lower = rawKey.toLowerCase()
  if (lower.includes('wasm') || lower.includes('ort')) return 'runtime'
  if (lower.includes('fetch') || lower.includes('download') || lower.includes('model')) {
    return 'fetch'
  }
  if (lower.includes('compute') || lower.includes('infer')) return 'inference'
  return 'init'
}

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(file.name)
  )
}

interface BgRemoverCopy {
  loadError: string
  uploadCta: string
  dropWhisper: string
  dropOverlayTitle: string
  demoBefore: string
  demoAfter: string
  demoCardTitle: string
  demoDragBadge: string
  samplesCardTitle: string
  sampleLabels: Record<DemoSampleId, string>
  useSampleBtn: string
  loadingSample: string
  backdropCardTitle: string
  replaceImage: string
  clearImage: string
  relayedBadge: string
  qualityStandard: string
  qualityFine: string
  qualityStandardTitle: string
  qualityFineTitle: string
  runAiBtn: string
  rerunAiBtn: string
  cancelBtn: string
  stages: Record<AiStageId, string>
  runningStatus: (stageLabel: string, pct: number) => string
  bgTransparent: string
  bgSolid: string
  bgGradient: string
  customColorAria: string
  gradFromAria: string
  gradToAria: string
  formatLabel: string
  jpegNoAlpha: string
  download: string
  downloading: string
  copyCutout: string
  copied: string
  copyUnsupported: string
  splitAria: string
  dragHint: string
  readyHint: string
  originalAlt: string
  cutoutAlt: string
  aiFailedNetwork: string
  aiFailedMemory: string
  aiFailedGeneric: string
  exportFailed: string
}

const COPY: Record<LocaleId, BgRemoverCopy> = {
  en: {
    loadError: 'Unable to decode this image. Please try PNG, JPEG, or WebP.',
    uploadCta: 'Upload or Drop Image',
    dropWhisper: 'Drop an image or paste with ⌘V · Free & no watermark',
    dropOverlayTitle: 'Release to open image',
    demoBefore: 'Before',
    demoAfter: 'After',
    demoCardTitle: 'Remove Background',
    demoDragBadge: 'Drag',
    samplesCardTitle: 'Try a Sample',
    sampleLabels: { portrait: 'Portrait', cat: 'Pet', latte: 'Object' },
    useSampleBtn: 'Edit this photo',
    loadingSample: 'Loading…',
    backdropCardTitle: 'Change Background',
    replaceImage: 'Replace',
    clearImage: 'Clear',
    relayedBadge: 'Relayed',
    qualityStandard: 'Standard',
    qualityFine: 'Fine',
    qualityStandardTitle: 'Faster cutout with lightweight precision',
    qualityFineTitle: 'Higher edge detail for hair and fur',
    runAiBtn: 'Remove Background',
    rerunAiBtn: 'Re-run',
    cancelBtn: 'Cancel',
    stages: {
      init: 'Preparing',
      runtime: 'Starting engine',
      fetch: 'Downloading model',
      inference: 'Removing background',
    },
    runningStatus: (stageLabel, pct) => `${stageLabel} (${pct}%)…`,
    bgTransparent: 'Transparent',
    bgSolid: 'Solid',
    bgGradient: 'Gradient',
    customColorAria: 'Custom backdrop color',
    gradFromAria: 'Gradient start color',
    gradToAria: 'Gradient end color',
    formatLabel: 'Export Format',
    jpegNoAlpha:
      'JPEG does not support transparency — choose PNG, WebP, or a solid/gradient backdrop.',
    download: 'Download',
    downloading: 'Exporting…',
    copyCutout: 'Copy PNG',
    copied: 'Copied',
    copyUnsupported: 'Image clipboard copy is not supported in this browser.',
    splitAria: 'Before and after comparison position',
    dragHint: 'Drag across the photo to compare',
    readyHint: 'Click Remove Background below to generate a crisp transparent cutout.',
    originalAlt: 'Original image',
    cutoutAlt: 'Cutout result',
    aiFailedNetwork:
      'Could not download the cutout model for first-time caching. Check your network, or use Solid Color Remover offline.',
    aiFailedMemory:
      'Out of browser memory for this image size. Try resizing it or switching to Standard mode.',
    aiFailedGeneric:
      'Cutout failed for this image. Try another format (PNG/JPEG) or switch to Standard mode.',
    exportFailed: 'Failed to export the cutout image.',
  },
  'zh-CN': {
    loadError: '无法读取此图片，请尝试 PNG、JPEG 或 WebP 格式。',
    uploadCta: '选择或拖入图片',
    dropWhisper: '支持直接拖拽、⌘V 粘贴 · 免费高清无水印',
    dropOverlayTitle: '松手即可载入图片',
    demoBefore: '原图',
    demoAfter: '去背后',
    demoCardTitle: '智能去背景',
    demoDragBadge: '左右拖动',
    samplesCardTitle: '点选示例图',
    sampleLabels: { portrait: '人像', cat: '宠物', latte: '物体' },
    useSampleBtn: '用这张进入编辑',
    loadingSample: '载入中…',
    backdropCardTitle: '换个背景看看',
    replaceImage: '换一张',
    clearImage: '清空',
    relayedBadge: '接力载入',
    qualityStandard: '标准',
    qualityFine: '精细',
    qualityStandardTitle: '速度更快，适合大多数图片',
    qualityFineTitle: '发丝与毛发边缘更细腻',
    runAiBtn: '一键去背景',
    rerunAiBtn: '重新抠图',
    cancelBtn: '取消',
    stages: {
      init: '正在准备',
      runtime: '正在启动引擎',
      fetch: '首次加载模型',
      inference: '正在抠图',
    },
    runningStatus: (stageLabel, pct) => `${stageLabel} (${pct}%)…`,
    bgTransparent: '透明',
    bgSolid: '纯色',
    bgGradient: '渐变',
    customColorAria: '自定义背景颜色',
    gradFromAria: '渐变起始色',
    gradToAria: '渐变结束色',
    formatLabel: '导出格式',
    jpegNoAlpha: 'JPEG 不支持透明通道，请选择 PNG / WebP，或切换到纯色/渐变背景。',
    download: '下载',
    downloading: '导出中…',
    copyCutout: '复制 PNG',
    copied: '已复制',
    copyUnsupported: '当前浏览器不支持直接复制图片到剪贴板。',
    splitAria: '原图与抠图对比位置',
    dragHint: '在图片上左右拖动可实时对比',
    readyHint: '点击下方「一键去背景」开始处理，支持导出高清透明 PNG。',
    originalAlt: '原图预览',
    cutoutAlt: '抠图结果预览',
    aiFailedNetwork:
      '首次使用需联网缓存抠图模型，当前下载失败。请检查网络，或改用「纯色去背」。',
    aiFailedMemory: '图片分辨率过大导致浏览器内存不足，请先缩小尺寸或切到「标准」模式。',
    aiFailedGeneric: '抠图处理失败，请尝试切换图片格式（PNG/JPEG）或切到「标准」模式重试。',
    exportFailed: '导出成品失败，请重试。',
  },
  ja: {
    loadError: '画像を読み込めませんでした。PNG・JPEG・WebP をお試しください。',
    uploadCta: '画像を選択 / ドロップ',
    dropWhisper: 'ドラッグ＆ドロップ・⌘V 貼り付け · 無料＆透かしなし',
    dropOverlayTitle: 'ドロップして画像を開く',
    demoBefore: '元画像',
    demoAfter: '切り抜き',
    demoCardTitle: '背景透過プレビュー',
    demoDragBadge: 'ドラッグ比較',
    samplesCardTitle: 'サンプルで試す',
    sampleLabels: { portrait: '人物', cat: 'ペット', latte: 'アイテム' },
    useSampleBtn: 'この画像で編集',
    loadingSample: '読込中…',
    backdropCardTitle: '背景を着せ替え',
    replaceImage: '差し替え',
    clearImage: 'クリア',
    relayedBadge: 'リレー読込',
    qualityStandard: '標準',
    qualityFine: '精細',
    qualityStandardTitle: '高速で軽快な切り抜き',
    qualityFineTitle: '髪や毛並みのエッジをより丁寧に',
    runAiBtn: '背景を切り抜く',
    rerunAiBtn: '再実行',
    cancelBtn: 'キャンセル',
    stages: {
      init: '準備中',
      runtime: 'エンジン起動中',
      fetch: 'モデルを取得中',
      inference: '切り抜き中',
    },
    runningStatus: (stageLabel, pct) => `${stageLabel} (${pct}%)…`,
    bgTransparent: '透過',
    bgSolid: '単色',
    bgGradient: 'グラデ',
    customColorAria: '背景色を選択',
    gradFromAria: 'グラデーション開始色',
    gradToAria: 'グラデーション終了色',
    formatLabel: '出力形式',
    jpegNoAlpha:
      'JPEG は透過に非対応です。PNG・WebP を選ぶか単色/グラデーション背景にしてください。',
    download: '保存',
    downloading: '書き出し中…',
    copyCutout: 'PNG コピー',
    copied: 'コピー済み',
    copyUnsupported: 'このブラウザは画像のクリップボードコピーに対応していません。',
    splitAria: '元画像と切り抜き結果の比較位置',
    dragHint: '画像上を左右にドラッグして比較できます',
    readyHint: '下の「背景を切り抜く」を押すと自動で背景を透過します。',
    originalAlt: '元画像',
    cutoutAlt: '切り抜き結果',
    aiFailedNetwork:
      '初回キャッシュ用モデルの取得に失敗しました。ネットワークをご確認いただくか単色透過をご利用ください。',
    aiFailedMemory:
      'メモリ不足で処理に失敗しました。画像を縮小するか「標準」モードでお試しください。',
    aiFailedGeneric:
      '切り抜き処理に失敗しました。別の画像形式または「標準」モードでお試しください。',
    exportFailed: '切り抜き画像の書き出しに失敗しました。',
  },
}

export function ImageBgRemoverTool() {
  const copy = useLocalizedCopy(COPY)
  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  const [image, setImage] = useState<LoadedImage | null>(null)
  const [cutoutImg, setCutoutImg] = useState<HTMLImageElement | null>(null)
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null)
  const [cutoutModel, setCutoutModel] = useState<AiModelTier | null>(null)
  const [model, setModel] = useState<AiModelTier>('isnet_quint8')
  const [bgMode, setBgMode] = useState<BgFillMode>('transparent')
  const [solidColor, setSolidColor] = useState('#ffffff')
  const [gradFrom, setGradFrom] = useState('#f43f5e')
  const [gradTo, setGradTo] = useState('#6366f1')
  const [format, setFormat] = useState<ExportFmt>('image/png')
  const [splitPos, setSplitPos] = useState(50)

  // Interactive landing collage state
  const [activeSampleId, setActiveSampleId] = useState<DemoSampleId>('portrait')
  const [demoSplit, setDemoSplit] = useState(48)

  const [busy, setBusy] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [relayedLoaded, setRelayedLoaded] = useState<boolean>(() => {
    if (!relayEnabled) return false
    return Boolean(getRecentFileRelayMeta(relayTargetId))
  })
  const [progressStage, setProgressStage] = useState<AiStageId | null>(null)
  const [progressPct, setProgressPct] = useState(0)
  const [downloading, setDownloading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const runIdRef = useRef(0)
  const imageRef = useRef<LoadedImage | null>(null)
  const cutoutUrlRef = useRef<string | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const demoCompareRef = useRef<HTMLDivElement | null>(null)
  const stageCompareRef = useRef<HTMLDivElement | null>(null)
  const draggingDemoRef = useRef(false)
  const draggingSplitRef = useRef(false)
  const dragDepthRef = useRef(0)

  imageRef.current = image
  cutoutUrlRef.current = cutoutUrl

  const activeSample = DEMO_SAMPLES.find((s) => s.id === activeSampleId) ?? DEMO_SAMPLES[0]

  const revokeCurrentCutout = useCallback(() => {
    if (cutoutUrlRef.current) {
      URL.revokeObjectURL(cutoutUrlRef.current)
      cutoutUrlRef.current = null
    }
  }, [])

  const revokeCurrentImage = useCallback(() => {
    if (imageRef.current) {
      revokeLoadedImage(imageRef.current)
      imageRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      runIdRef.current += 1
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
        copyTimerRef.current = null
      }
      revokeCurrentImage()
      revokeCurrentCutout()
    }
  }, [revokeCurrentImage, revokeCurrentCutout])

  // Switch away from JPEG automatically when choosing transparent backdrop
  const handleBgModeChange = (nextMode: BgFillMode) => {
    setBgMode(nextMode)
    if (nextMode === 'transparent' && format === 'image/jpeg') {
      setFormat('image/png')
    }
  }

  const handleFiles = useCallback(
    async (files: File[], fromRelay = false) => {
      const valid = files.find(isImageFile)
      if (!valid) return
      const loadRunId = ++runIdRef.current
      setBusy(false)
      setProgressStage(null)
      setProgressPct(0)
      if (!fromRelay) {
        clearRecentFileRelayMeta(relayTargetId)
        setRelayedLoaded(false)
      }
      try {
        setError(null)
        const loaded = await loadImageFromFile(valid)
        if (runIdRef.current !== loadRunId) {
          revokeLoadedImage(loaded)
          return
        }
        revokeCurrentImage()
        revokeCurrentCutout()
        setImage(loaded)
        setCutoutImg(null)
        setCutoutUrl(null)
        setCutoutModel(null)
        setSplitPos(50)
      } catch {
        if (runIdRef.current === loadRunId) {
          setError(copy.loadError)
        }
      }
    },
    [copy.loadError, relayTargetId, revokeCurrentImage, revokeCurrentCutout],
  )

  const handleFilesRef = useRef(handleFiles)
  handleFilesRef.current = handleFiles

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const valid = files.filter(isImageFile)
      if (valid.length === 0) return
      setRelayedLoaded(true)
      void handleFilesRef.current([valid[0]], true)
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
        void handleFilesRef.current([pasted[0]], false)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [relayEnabled])

  const handleClear = useCallback(() => {
    runIdRef.current += 1
    setBusy(false)
    setProgressStage(null)
    setProgressPct(0)
    setError(null)
    setRelayedLoaded(false)
    revokeCurrentImage()
    revokeCurrentCutout()
    setImage(null)
    setCutoutImg(null)
    setCutoutUrl(null)
    setCutoutModel(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [revokeCurrentImage, revokeCurrentCutout])

  // Load the currently selected real sample photo into the active editor
  const handleUseDemoSample = async (sample: DemoSample = activeSample) => {
    if (loadingSample) return
    setLoadingSample(true)
    setError(null)
    try {
      const res = await fetch(sample.origUrl)
      if (!res.ok) throw new Error('fetch failed')
      const blob = await res.blob()
      const file = new File([blob], sample.filename, {
        type: blob.type || 'image/webp',
      })
      await handleFiles([file], false)
    } catch {
      try {
        const fallback = await createSampleImageFile('emblem')
        await handleFiles([fallback], false)
      } catch {
        setError(copy.loadError)
      }
    } finally {
      setLoadingSample(false)
    }
  }

  const handleCancelAi = () => {
    runIdRef.current += 1
    setBusy(false)
    setProgressStage(null)
    setProgressPct(0)
  }

  const handleRunAi = async (targetModel: AiModelTier = model) => {
    if (!image) return
    const thisRunId = ++runIdRef.current
    const targetFile = image.file
    setBusy(true)
    setError(null)
    setProgressStage('init')
    setProgressPct(5)

    try {
      const { removeBackground } = await import('@imgly/background-removal')
      if (runIdRef.current !== thisRunId) return

      const resultBlob = await removeBackground(targetFile, {
        model: targetModel,
        progress: (key: string, current: number, total: number) => {
          if (runIdRef.current !== thisRunId) return
          const pct =
            total > 0 ? Math.min(99, Math.max(5, Math.round((current / total) * 100))) : 50
          setProgressStage(classifyAiStage(key))
          setProgressPct(pct)
        },
        output: { format: 'image/png', quality: 1 },
      })

      if (runIdRef.current !== thisRunId) return

      const url = URL.createObjectURL(resultBlob)
      let el: HTMLImageElement
      try {
        el = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image()
          img.onload = () => resolve(img)
          img.onerror = reject
          img.src = url
        })
      } catch (err) {
        URL.revokeObjectURL(url)
        throw err
      }

      if (runIdRef.current !== thisRunId) {
        URL.revokeObjectURL(url)
        return
      }

      revokeCurrentCutout()
      setCutoutUrl(url)
      setCutoutImg(el)
      setCutoutModel(targetModel)
    } catch (err) {
      if (runIdRef.current === thisRunId) {
        const msg = err instanceof Error ? err.message.toLowerCase() : ''
        if (
          msg.includes('fetch') ||
          msg.includes('network') ||
          msg.includes('failed to load') ||
          msg.includes('cors')
        ) {
          setError(copy.aiFailedNetwork)
        } else if (
          msg.includes('memory') ||
          msg.includes('oom') ||
          msg.includes('allocation')
        ) {
          setError(copy.aiFailedMemory)
        } else {
          setError(copy.aiFailedGeneric)
        }
      }
    } finally {
      if (runIdRef.current === thisRunId) {
        setBusy(false)
        setProgressStage(null)
        setProgressPct(0)
      }
    }
  }

  const buildExportBlob = useCallback(
    async (outFormat: ExportFmt): Promise<Blob> => {
      if (!cutoutImg || !image) {
        throw new Error(copy.exportFailed)
      }
      let targetW = cutoutImg.naturalWidth || image.width
      let targetH = cutoutImg.naturalHeight || image.height
      if (targetW * targetH > MAX_CANVAS_PIXELS) {
        const scale = Math.sqrt(MAX_CANVAS_PIXELS / (targetW * targetH))
        targetW = Math.max(1, Math.floor(targetW * scale))
        targetH = Math.max(1, Math.floor(targetH * scale))
      }

      const canvas = document.createElement('canvas')
      canvas.width = targetW
      canvas.height = targetH
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        throw new Error(copy.exportFailed)
      }
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'

      if (bgMode === 'solid') {
        ctx.fillStyle = solidColor
        ctx.fillRect(0, 0, targetW, targetH)
      } else if (bgMode === 'gradient') {
        const grad = ctx.createLinearGradient(0, 0, targetW, targetH)
        grad.addColorStop(0, gradFrom)
        grad.addColorStop(1, gradTo)
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, targetW, targetH)
      } else if (outFormat === 'image/jpeg') {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, targetW, targetH)
      }

      ctx.drawImage(cutoutImg, 0, 0, targetW, targetH)
      return canvasToBlob(canvas, outFormat, 0.94, bgMode === 'solid' ? solidColor : '#ffffff')
    },
    [cutoutImg, image, bgMode, solidColor, gradFrom, gradTo, copy.exportFailed],
  )

  const buildOutputFilename = (sourceName: string, actualMime: string) => {
    const base = sourceName.replace(/\.[^.]+$/, '') || 'image'
    return `${base}-nobg.${extFromMime(actualMime)}`
  }

  const handleDownload = async () => {
    if (!cutoutImg || !image || downloading) return
    setDownloading(true)
    setError(null)
    try {
      const blob = await buildExportBlob(format)
      downloadBlob(blob, buildOutputFilename(image.name, blob.type || format))
    } catch {
      setError(copy.exportFailed)
    } finally {
      setDownloading(false)
    }
  }

  const handleCopyCutout = () => {
    if (!cutoutImg || !image) return
    if (
      typeof ClipboardItem === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.write !== 'function'
    ) {
      setError(copy.copyUnsupported)
      return
    }
    setError(null)
    // Safari-safe: pass Promise<Blob> synchronously inside the click gesture
    const blobPromise = buildExportBlob('image/png')
    const item = new ClipboardItem({ 'image/png': blobPromise })
    void navigator.clipboard
      .write([item])
      .then(() => {
        trackToolOutput('copy')
        setCopied(true)
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current)
        }
        copyTimerRef.current = window.setTimeout(() => {
          setCopied(false)
          copyTimerRef.current = null
        }, 1600)
      })
      .catch(() => {
        setError(copy.copyUnsupported)
      })
  }

  const updateDemoSplitFromX = (clientX: number) => {
    const el = demoCompareRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = Math.min(94, Math.max(6, Math.round(((clientX - rect.left) / rect.width) * 100)))
    setDemoSplit(pct)
  }

  const updateSplitFromClientX = (clientX: number) => {
    const el = stageCompareRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = Math.min(100, Math.max(0, Math.round(((clientX - rect.left) / rect.width) * 100)))
    setSplitPos(pct)
  }

  const progressText =
    busy && progressStage
      ? copy.runningStatus(copy.stages[progressStage], progressPct)
      : null

  const activeBackdropStyle =
    bgMode === 'solid'
      ? { backgroundColor: solidColor }
      : bgMode === 'gradient'
        ? { backgroundImage: `linear-gradient(135deg, ${gradFrom} 0%, ${gradTo} 100%)` }
        : CHECKERBOARD_STYLE

  const modelChangedSinceCutout = Boolean(cutoutUrl && cutoutModel && cutoutModel !== model)

  return (
    <div
      className="relative flex flex-1 flex-col gap-5"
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
      {/* Hidden File Input (reset after select) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const list = e.target.files
          if (list && list.length > 0) {
            void handleFiles(Array.from(list), false)
          }
          e.target.value = ''
        }}
      />

      {/* Full-stage drag overlay */}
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
      {!image ? (
        <div className="relative overflow-x-clip py-2 sm:py-4 lg:my-auto">
          {/* Soft Theme-Harmonized Organic Glow */}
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

          {/* Centered Wide 3-Card Layered Collage */}
          <div className="relative mx-auto flex max-w-[1160px] items-center justify-center px-0 sm:px-2">
            {/* LEFT SATELLITE CARD: Tucked softly behind left edge of centerpiece */}
            <div className="relative z-10 -mr-4 hidden w-[186px] shrink-0 self-start pt-8 transition-all duration-200 hover:z-30 lg:block xl:-mr-3 xl:w-[206px]">
              <div
                className="-rotate-[3.2deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.samplesCardTitle}</span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {DEMO_SAMPLES.map((sample) => {
                    const active = sample.id === activeSampleId
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => setActiveSampleId(sample.id)}
                        aria-pressed={active}
                        className={cn(
                          'group relative aspect-square cursor-pointer overflow-hidden border transition-all',
                          active
                            ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)] ring-offset-1 ring-offset-[var(--pt-surface-elevated)]'
                            : 'border-[var(--pt-border-subtle)] opacity-80 hover:opacity-100',
                        )}
                        style={{ borderRadius: 'calc(var(--pt-radius-input) * 0.85)' }}
                      >
                        <img
                          src={sample.origUrl}
                          alt={copy.sampleLabels[sample.id]}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1 py-0.5 text-[10px] font-semibold text-white">
                          {copy.sampleLabels[sample.id]}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  disabled={loadingSample}
                  onClick={() => void handleUseDemoSample(activeSample)}
                  className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-50"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <span>{loadingSample ? copy.loadingSample : copy.useSampleBtn}</span>
                </button>
              </div>
            </div>

            {/* CENTER HERO STAGE: Wide 4:3 Viewport-Adaptive Photo Frame (zero inner title clutter) */}
            <div
              className="relative z-20 mx-auto shrink-0"
              style={{ width: 'min(100%, 720px, calc(60svh * 4 / 3))' }}
            >
              <div
                className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_26px_64px_rgba(0,0,0,0.13)] sm:p-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Full-Bleed Real Photo Before / After Comparison */}
                <div
                  ref={demoCompareRef}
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
                  className={cn(
                    'relative w-full cursor-ew-resize touch-pan-y select-none overflow-hidden border border-[var(--pt-border-subtle)]',
                    activeSample.aspectClass,
                  )}
                  style={{
                    borderRadius: 'calc(var(--pt-radius-card) * 0.72)',
                    ...activeBackdropStyle,
                  }}
                >
                  {/* Cutout Layer (Right side reveals chosen backdrop or checkerboard) */}
                  <img
                    src={activeSample.cutoutUrl}
                    alt={copy.cutoutAlt}
                    draggable={false}
                    className="block h-full w-full object-cover"
                  />

                  {/* Original Layer (Left side clipped dynamically) */}
                  <div
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - demoSplit}% 0 0)` }}
                  >
                    <img
                      src={activeSample.origUrl}
                      alt={copy.originalAlt}
                      draggable={false}
                      className="block h-full w-full object-cover"
                    />
                  </div>

                  {/* Minimal floating Before / After pills */}
                  <span
                    className="pointer-events-none absolute top-3.5 left-3.5 bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoBefore}
                  </span>
                  <span
                    className="pointer-events-none absolute top-3.5 right-3.5 bg-[var(--pt-accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.demoAfter}
                  </span>

                  {/* Center split line & tactile knob */}
                  <div
                    className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_14px_rgba(0,0,0,0.34)]"
                    style={{ left: `${demoSplit}%` }}
                  >
                    <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--pt-surface-elevated)] text-xs font-extrabold text-[var(--pt-ink)] shadow-lg">
                      ↔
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

            {/* RIGHT SATELLITE CARD: Tucked softly behind right edge of centerpiece */}
            <div className="relative z-10 -ml-4 hidden w-[196px] shrink-0 self-end pb-14 transition-all duration-200 hover:z-30 lg:block xl:-ml-3 xl:w-[216px]">
              <div
                className="rotate-[2.8deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Palette className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.backdropCardTitle}</span>
                </div>

                {/* 3 Live Mini Preview Tiles using the real cutout photo */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: 'transparent',
                        label: copy.bgTransparent,
                        style: CHECKERBOARD_STYLE,
                        onSelect: () => handleBgModeChange('transparent'),
                      },
                      {
                        id: 'solid',
                        label: copy.bgSolid,
                        style: { backgroundColor: solidColor },
                        onSelect: () => handleBgModeChange('solid'),
                      },
                      {
                        id: 'gradient',
                        label: copy.bgGradient,
                        style: {
                          backgroundImage: `linear-gradient(135deg, ${gradFrom}, ${gradTo})`,
                        },
                        onSelect: () => handleBgModeChange('gradient'),
                      },
                    ] as const
                  ).map((tile) => {
                    const active = bgMode === tile.id
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={tile.onSelect}
                        aria-pressed={active}
                        title={tile.label}
                        className={cn(
                          'relative aspect-[4/3] cursor-pointer overflow-hidden border transition-all',
                          active
                            ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)] ring-offset-1 ring-offset-[var(--pt-surface-elevated)]'
                            : 'border-[var(--pt-border-subtle)] opacity-85 hover:opacity-100',
                        )}
                        style={{
                          borderRadius: 'calc(var(--pt-radius-input) * 0.8)',
                          ...tile.style,
                        }}
                      >
                        <img
                          src={activeSample.cutoutUrl}
                          alt={tile.label}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    )
                  })}
                </div>

                {/* Quick Studio Swatch Dots */}
                <div className="mt-2.5 flex items-center justify-between gap-1.5 px-0.5">
                  <div className="flex items-center gap-1.5">
                    {SOLID_SWATCHES.map((c) => {
                      const active = bgMode === 'solid' && solidColor.toLowerCase() === c
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setSolidColor(c)
                            handleBgModeChange('solid')
                          }}
                          aria-label={c}
                          aria-pressed={active}
                          className={cn(
                            'h-5 w-5 cursor-pointer border transition-transform hover:scale-110',
                            active
                              ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)] ring-offset-1 ring-offset-[var(--pt-surface-elevated)]'
                              : 'border-[var(--pt-border)]',
                          )}
                          style={{ backgroundColor: c, borderRadius: 'var(--pt-radius-pill)' }}
                        />
                      )
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBgModeChange('transparent')}
                    className="cursor-pointer text-[11px] font-semibold text-[var(--pt-ink-muted)] hover:text-[var(--pt-accent)]"
                  >
                    {copy.bgTransparent}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile / Tablet Compact Controls (replaces side satellite cards below lg) */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 lg:hidden">
            <div
              className="inline-flex items-center gap-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] p-1.5"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {DEMO_SAMPLES.map((sample) => {
                const active = sample.id === activeSampleId
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => setActiveSampleId(sample.id)}
                    className={cn(
                      'flex cursor-pointer items-center gap-1.5 px-2 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                        : 'text-[var(--pt-ink-soft)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <img
                      src={sample.origUrl}
                      alt=""
                      className="h-4 w-4 rounded-full object-cover"
                    />
                    <span>{copy.sampleLabels[sample.id]}</span>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              disabled={loadingSample}
              onClick={() => void handleUseDemoSample(activeSample)}
              className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {loadingSample ? copy.loadingSample : copy.useSampleBtn}
            </button>
          </div>
        </div>
      ) : (
        /* ==================== STATE 2: FULL-BREATH CANVAS + FLOATING DOCK ==================== */
        <div className="mx-auto max-w-6xl space-y-4">
          {/* Minimal Single-Row Top Strip (strict filename truncation prevents layout deformation) */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                className="shrink-0"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{copy.replaceImage}</span>
              </ToolButton>

              <ToolButton
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={handleClear}
                aria-label={copy.clearImage}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.clearImage}</span>
              </ToolButton>

              <div className="flex min-w-0 items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span
                  title={image.name}
                  className="max-w-[120px] truncate sm:max-w-[200px] md:max-w-[260px]"
                >
                  {image.name}
                </span>
                <span className="hidden shrink-0 sm:inline">
                  · {image.width}×{image.height}
                </span>
                <span className="hidden shrink-0 md:inline">
                  · {formatBytes(image.size)}
                </span>
              </div>

              {relayedLoaded && (
                <span
                  className="hidden shrink-0 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-accent)] sm:inline-block"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.relayedBadge}
                </span>
              )}
            </div>

            {/* Human-Friendly Quality Toggle (Standard / Fine) */}
            <div
              role="radiogroup"
              aria-label="Cutout Quality"
              className="inline-flex shrink-0 items-center gap-0.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {(
                [
                  {
                    id: 'isnet_quint8',
                    label: copy.qualityStandard,
                    title: copy.qualityStandardTitle,
                  },
                  {
                    id: 'isnet_fp16',
                    label: copy.qualityFine,
                    title: copy.qualityFineTitle,
                  },
                ] as const
              ).map((tier) => {
                const active = model === tier.id
                return (
                  <button
                    key={tier.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={busy}
                    title={tier.title}
                    onClick={() => setModel(tier.id)}
                    className={cn(
                      'cursor-pointer px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50',
                      active
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                        : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {tier.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Centerpiece Canvas Frame (viewport-adaptive so image + dock fit in one screen) */}
          <div className="relative">
            <div
              className="relative flex min-h-[min(360px,50svh)] items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_22px_54px_rgba(0,0,0,0.09)] sm:min-h-[min(460px,54svh)] sm:p-5"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {cutoutUrl ? (
                <div
                  className="flex w-full items-center justify-center overflow-hidden p-0 sm:p-4"
                  style={{
                    borderRadius: 'calc(var(--pt-radius-card) * 0.65)',
                    ...CHECKERBOARD_STYLE,
                  }}
                >
                  <div
                    ref={stageCompareRef}
                    onPointerDown={(e) => {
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
                    className="relative inline-block max-w-full cursor-ew-resize touch-pan-y select-none overflow-hidden"
                    style={bgMode === 'transparent' ? undefined : activeBackdropStyle}
                  >
                    <img
                      src={cutoutUrl}
                      alt={copy.cutoutAlt}
                      draggable={false}
                      className="block max-h-[min(600px,60svh)] max-w-full object-contain"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                    >
                      <img
                        src={image.url}
                        alt={copy.originalAlt}
                        draggable={false}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <span
                      className="pointer-events-none absolute top-2.5 left-2.5 bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {copy.demoBefore}
                    </span>
                    <span
                      className="pointer-events-none absolute top-2.5 right-2.5 bg-[var(--pt-accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {copy.demoAfter}
                    </span>
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.3)]"
                      style={{ left: `${splitPos}%` }}
                    >
                      <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--pt-surface-elevated)] text-xs font-extrabold text-[var(--pt-ink)] shadow-lg">
                        ↔
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="flex w-full items-center justify-center overflow-hidden p-0 sm:p-4"
                  style={{
                    borderRadius: 'calc(var(--pt-radius-card) * 0.65)',
                    ...CHECKERBOARD_STYLE,
                  }}
                >
                  <img
                    src={image.url}
                    alt={image.name || copy.originalAlt}
                    className="max-h-[min(580px,58svh)] max-w-full object-contain"
                  />
                </div>
              )}

              {busy && (
                <div className="absolute inset-x-0 bottom-0 h-1 bg-[var(--pt-surface-alt)]">
                  <div
                    className="h-full bg-[var(--pt-accent)] transition-all duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
            </div>

            {/* ==================== FLOATING HARDWARE PILL DOCK ==================== */}
            <div className="relative z-10 mt-3 flex justify-center px-0 sm:-mt-5 sm:px-2">
              {!cutoutUrl ? (
                <div
                  className="inline-flex flex-wrap items-center justify-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2 shadow-[0_14px_34px_rgba(0,0,0,0.13)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <ToolButton
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handleRunAi(model)}
                  >
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>{progressText ?? copy.runAiBtn}</span>
                  </ToolButton>

                  {busy && (
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={handleCancelAi}
                      aria-label={copy.cancelBtn}
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{copy.cancelBtn}</span>
                    </ToolButton>
                  )}
                </div>
              ) : (
                <div
                  className="inline-flex max-w-full flex-wrap items-center justify-center gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.13)]"
                  style={{ borderRadius: 'var(--pt-radius-card)' }}
                >
                  {/* Backdrop Mode Segmented Control */}
                  <div
                    role="radiogroup"
                    aria-label={copy.backdropCardTitle}
                    className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {(
                      [
                        { id: 'transparent', label: copy.bgTransparent },
                        { id: 'solid', label: copy.bgSolid },
                        { id: 'gradient', label: copy.bgGradient },
                      ] as const
                    ).map((mode) => {
                      const active = bgMode === mode.id
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleBgModeChange(mode.id)}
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

                  {/* Contextual Color Swatches */}
                  {bgMode === 'solid' && (
                    <div className="flex items-center gap-1.5">
                      {SOLID_SWATCHES.map((c) => {
                        const selected = solidColor.toLowerCase() === c
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setSolidColor(c)}
                            aria-pressed={selected}
                            aria-label={c}
                            className={cn(
                              'h-5 w-5 cursor-pointer border transition-transform hover:scale-110',
                              selected
                                ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)] ring-offset-1 ring-offset-[var(--pt-surface-elevated)]'
                                : 'border-[var(--pt-border)]',
                            )}
                            style={{ backgroundColor: c, borderRadius: 'var(--pt-radius-pill)' }}
                          />
                        )
                      })}
                      <input
                        type="color"
                        value={solidColor}
                        onChange={(e) => setSolidColor(e.target.value)}
                        aria-label={copy.customColorAria}
                        className="h-6 w-6 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      />
                    </div>
                  )}

                  {bgMode === 'gradient' && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={gradFrom}
                        onChange={(e) => setGradFrom(e.target.value)}
                        aria-label={copy.gradFromAria}
                        className="h-6 w-7 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      />
                      <span className="pt-mono text-[10px] text-[var(--pt-ink-muted)]">→</span>
                      <input
                        type="color"
                        value={gradTo}
                        onChange={(e) => setGradTo(e.target.value)}
                        aria-label={copy.gradToAria}
                        className="h-6 w-7 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      />
                    </div>
                  )}

                  <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                  <div className="shrink-0">
                    <ImageFormatPicker
                      value={format}
                      onChange={setFormat}
                      disabledFormats={
                        bgMode === 'transparent'
                          ? { 'image/jpeg': copy.jpegNoAlpha }
                          : undefined
                      }
                      ariaLabel={copy.formatLabel}
                    />
                  </div>

                  {modelChangedSinceCutout && (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleRunAi(model)}
                    >
                      <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} />
                      <span>{progressText ?? copy.rerunAiBtn}</span>
                    </ToolButton>
                  )}

                  <div className="flex items-center gap-1.5">
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={handleCopyCutout}
                      disabled={downloading || busy}
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? copy.copied : copy.copyCutout}</span>
                    </ToolButton>

                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() => void handleDownload()}
                      disabled={downloading || busy}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        {downloading
                          ? copy.downloading
                          : `${copy.download} ${getImageFormatLabel(format)}`}
                      </span>
                    </ToolButton>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Subtle Compare Slider / Ready Hint */}
          <div className="flex flex-wrap items-center justify-center gap-3 px-1 pt-1">
            {cutoutUrl ? (
              <div className="flex items-center gap-2.5">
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
            ) : (
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.readyHint}</p>
            )}
          </div>

          {cutoutImg && (
            <ImageRelayBar
              currentToolId="image-bg-remover"
              disabled={busy || downloading}
              getOutputFiles={async () => {
                try {
                  const blob = await buildExportBlob(format)
                  const mime = blob.type || format
                  const outName = buildOutputFilename(image.name, mime)
                  return [new File([blob], outName, { type: mime })]
                } catch {
                  setError(copy.exportFailed)
                  return null
                }
              }}
            />
          )}
        </div>
      )}
    </div>
  )
}
