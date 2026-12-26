import { AlertTriangle, Check, Copy, Download, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  canvasToBlob,
  downloadBlob,
  extFromMime,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type BgFillMode = 'transparent' | 'solid' | 'gradient'
type AiModelTier = 'isnet_quint8' | 'isnet_fp16'
type ExportFmt = 'image/png' | 'image/webp' | 'image/jpeg'
type AiStageId = 'init' | 'fetch' | 'wasm' | 'inference'

const MAX_CANVAS_PIXELS = 16_000_000 // Safari / iOS ~16.7 MP safe cap
const SOLID_SWATCHES = ['#ffffff', '#e63946', '#2563eb', '#111827'] as const

function classifyAiStage(rawKey: string): AiStageId {
  const lower = rawKey.toLowerCase()
  if (lower.includes('wasm') || lower.includes('ort')) return 'wasm'
  if (lower.includes('fetch') || lower.includes('download') || lower.includes('model')) {
    return 'fetch'
  }
  if (lower.includes('compute') || lower.includes('infer')) return 'inference'
  return 'init'
}

interface BgRemoverCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  modelLabel: string
  modelFast: string
  modelHigh: string
  runAiBtn: string
  cancelBtn: string
  stages: Record<AiStageId, string>
  runningStatus: (stageLabel: string, pct: number) => string
  bgModeLabel: string
  bgTransparent: string
  bgSolid: string
  bgGradient: string
  bgColorLabel: string
  bgGradFrom: string
  bgGradTo: string
  formatLabel: string
  jpegNoAlpha: string
  download: string
  downloading: string
  copyCutout: string
  copied: string
  copyUnsupported: string
  splitLabel: (v: number) => string
  dragHint: string
  privacyNote: string
  stageEyebrow: string
  stageTitle: string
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
    controlsEyebrow: 'Local AI Segmentation',
    controlsTitle: 'AI Background Remover',
    modelLabel: 'AI Model Precision',
    modelFast: 'Fast (ISNet Q8 · lighter)',
    modelHigh: 'High Detail (ISNet FP16)',
    runAiBtn: 'Remove Background Locally',
    cancelBtn: 'Cancel',
    stages: {
      init: 'Initializing engine',
      wasm: 'Loading WebAssembly runtime',
      fetch: 'Downloading AI model',
      inference: 'Running local cutout',
    },
    runningStatus: (stageLabel, pct) => `${stageLabel} (${pct}%)…`,
    bgModeLabel: 'Replacement Background',
    bgTransparent: 'Transparent (Alpha)',
    bgSolid: 'Solid Studio Color',
    bgGradient: 'Smooth Gradient',
    bgColorLabel: 'Backdrop Color',
    bgGradFrom: 'Gradient Start',
    bgGradTo: 'Gradient End',
    formatLabel: 'Export Format',
    jpegNoAlpha: 'JPEG does not support transparency — choose PNG, WebP, or a solid/gradient backdrop.',
    download: 'Download',
    downloading: 'Exporting…',
    copyCutout: 'Copy PNG',
    copied: 'Copied',
    copyUnsupported: 'Image clipboard copy is not supported in this browser.',
    splitLabel: (v) => `Original / Cutout Split (${v}%)`,
    dragHint: 'Drag across the preview to compare before & after.',
    privacyNote:
      'Runs 100% inside your browser via WebAssembly/ONNX. The model is fetched once and cached locally — your photos are never uploaded.',
    stageEyebrow: 'Subject Cutout Preview',
    stageTitle: 'Before / After Comparison',
    readyHint:
      'Click "Remove Background Locally" to isolate the subject automatically.',
    originalAlt: 'Original image',
    cutoutAlt: 'Cutout result',
    aiFailedNetwork:
      'Could not download the AI model weights. Check your network connection for first-time caching, or use the offline Solid Color Remover.',
    aiFailedMemory:
      'Out of browser memory while running segmentation. Try resizing the image or switching to the lighter ISNet Q8 model.',
    aiFailedGeneric:
      'AI segmentation failed for this image. Try another format (PNG/JPEG) or switch to the lighter ISNet Q8 model.',
    exportFailed: 'Failed to export the cutout image.',
  },
  'zh-CN': {
    loadError: '无法读取此图片，请尝试 PNG、JPEG 或 WebP 格式。',
    controlsEyebrow: '本地 AI 抠图引擎',
    controlsTitle: '智能主体抠图与换背景',
    modelLabel: 'AI 模型精度',
    modelFast: '极速量化版（ISNet Q8）',
    modelHigh: '发丝高清版（ISNet FP16）',
    runAiBtn: '一键本地 AI 抠图',
    cancelBtn: '取消',
    stages: {
      init: '正在初始化引擎',
      wasm: '正在加载 WebAssembly',
      fetch: '正在下载并缓存 AI 模型',
      inference: '正在本地推理抠图',
    },
    runningStatus: (stageLabel, pct) => `${stageLabel}（${pct}%）…`,
    bgModeLabel: '背景替换',
    bgTransparent: '透明背景（Alpha）',
    bgSolid: '纯色影棚底色',
    bgGradient: '渐变氛围背景',
    bgColorLabel: '背景颜色',
    bgGradFrom: '渐变起始色',
    bgGradTo: '渐变结束色',
    formatLabel: '导出格式',
    jpegNoAlpha: 'JPEG 不支持透明通道，请选择 PNG / WebP，或切换到纯色/渐变背景。',
    download: '下载成品',
    downloading: '正在导出…',
    copyCutout: '复制 PNG',
    copied: '已复制',
    copyUnsupported: '当前浏览器不支持直接复制图片到剪贴板。',
    splitLabel: (v) => `原图 / 抠图对比滑块（${v}%）`,
    dragHint: '可直接在预览图上左右拖动对比原图与抠图效果。',
    privacyNote:
      '基于 ONNX / WebAssembly 在浏览器本地完成抠图；首次使用需按需下载并缓存模型权重，您的照片全程不上传服务器。',
    stageEyebrow: '抠图效果预览',
    stageTitle: '原图与去背对比',
    readyHint:
      '点击左侧「一键本地 AI 抠图」即可自动识别人像、商品或主体并分离背景。',
    originalAlt: '原图预览',
    cutoutAlt: '抠图结果预览',
    aiFailedNetwork:
      'AI 模型权重下载失败，请检查网络以便首次缓存模型，或改用零模型的「纯色去背」。',
    aiFailedMemory:
      '浏览器内存不足，无法完成抠图。请先缩小图片尺寸或改用轻量级 ISNet Q8 模型。',
    aiFailedGeneric:
      'AI 抠图执行失败，请尝试切换图片格式（PNG/JPEG）或使用 ISNet Q8 模型重试。',
    exportFailed: '导出抠图成品失败，请重试。',
  },
  ja: {
    loadError: '画像を読み込めませんでした。PNG・JPEG・WebP をお試しください。',
    controlsEyebrow: 'ローカルAI切り抜き',
    controlsTitle: 'AI背景透過・背景合成',
    modelLabel: 'AIモデル精度',
    modelFast: '高速軽量版（ISNet Q8）',
    modelHigh: '高精度版（ISNet FP16）',
    runAiBtn: 'ローカルAIで背景を切り抜く',
    cancelBtn: 'キャンセル',
    stages: {
      init: 'エンジンを初期化中',
      wasm: 'WebAssembly を読み込み中',
      fetch: 'AI モデルをダウンロード中',
      inference: 'ローカルで切り抜き処理中',
    },
    runningStatus: (stageLabel, pct) => `${stageLabel} (${pct}%)…`,
    bgModeLabel: '背景の置き換え',
    bgTransparent: '透過背景（Alpha）',
    bgSolid: '単色背景',
    bgGradient: 'グラデーション背景',
    bgColorLabel: '背景色',
    bgGradFrom: '開始色',
    bgGradTo: '終了色',
    formatLabel: '出力形式',
    jpegNoAlpha: 'JPEG は透過に非対応です。PNG・WebP を選ぶか単色/グラデーション背景にしてください。',
    download: '保存',
    downloading: '書き出し中…',
    copyCutout: 'PNG コピー',
    copied: 'コピー済み',
    copyUnsupported: 'このブラウザは画像のクリップボードコピーに対応していません。',
    splitLabel: (v) => `元画像 / 切り抜き比較（${v}%）`,
    dragHint: 'プレビュー上を左右にドラッグして比較できます。',
    privacyNote:
      'ONNX / WebAssembly によりブラウザ内で完結します。初回のみモデルをローカルキャッシュし、画像は一切外部送信されません。',
    stageEyebrow: '切り抜きプレビュー',
    stageTitle: 'ビフォー・アフター比較',
    readyHint:
      '「ローカルAIで背景を切り抜く」をクリックすると被写体を自動抽出します。',
    originalAlt: '元画像',
    cutoutAlt: '切り抜き結果',
    aiFailedNetwork:
      'AIモデルのダウンロードに失敗しました。ネットワーク接続を確認するか、単色透過ツールをお試しください。',
    aiFailedMemory:
      'メモリ不足で処理に失敗しました。画像を縮小するか軽量な ISNet Q8 モデルをお試しください。',
    aiFailedGeneric:
      'AI切り抜き処理に失敗しました。別の画像形式または ISNet Q8 モデルでお試しください。',
    exportFailed: '切り抜き画像の書き出しに失敗しました。',
  },
}

export function ImageBgRemoverTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [cutoutImg, setCutoutImg] = useState<HTMLImageElement | null>(null)
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null)
  const [model, setModel] = useState<AiModelTier>('isnet_quint8')
  const [bgMode, setBgMode] = useState<BgFillMode>('transparent')
  const [solidColor, setSolidColor] = useState('#ffffff')
  const [gradFrom, setGradFrom] = useState('#1d3557')
  const [gradTo, setGradTo] = useState('#e63946')
  const [format, setFormat] = useState<ExportFmt>('image/png')
  const [splitPos, setSplitPos] = useState(50)
  const [busy, setBusy] = useState(false)
  const [progressStage, setProgressStage] = useState<AiStageId | null>(null)
  const [progressPct, setProgressPct] = useState(0)
  const [downloading, setDownloading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const runIdRef = useRef(0)
  const imageRef = useRef<LoadedImage | null>(null)
  const cutoutUrlRef = useRef<string | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const stageCompareRef = useRef<HTMLDivElement | null>(null)
  const draggingSplitRef = useRef(false)

  imageRef.current = image
  cutoutUrlRef.current = cutoutUrl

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
    async (files: File[]) => {
      if (!files[0]) return
      const loadRunId = ++runIdRef.current
      setBusy(false)
      setProgressStage(null)
      setProgressPct(0)
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        if (runIdRef.current !== loadRunId) {
          revokeLoadedImage(loaded)
          return
        }
        revokeCurrentImage()
        revokeCurrentCutout()
        setImage(loaded)
        setCutoutImg(null)
        setCutoutUrl(null)
      } catch {
        if (runIdRef.current === loadRunId) {
          setError(copy.loadError)
        }
      }
    },
    [copy.loadError, revokeCurrentImage, revokeCurrentCutout],
  )

  const handleClear = useCallback(() => {
    runIdRef.current += 1
    setBusy(false)
    setProgressStage(null)
    setProgressPct(0)
    setError(null)
    revokeCurrentImage()
    revokeCurrentCutout()
    setImage(null)
    setCutoutImg(null)
    setCutoutUrl(null)
  }, [revokeCurrentImage, revokeCurrentCutout])

  const handleCancelAi = () => {
    runIdRef.current += 1
    setBusy(false)
    setProgressStage(null)
    setProgressPct(0)
  }

  const handleRunAi = async () => {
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
        model,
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

  const backdropStyle =
    bgMode === 'solid'
      ? { backgroundColor: solidColor }
      : bgMode === 'gradient'
        ? { backgroundImage: `linear-gradient(to bottom right, ${gradFrom}, ${gradTo})` }
        : undefined

  return (
    <div className="space-y-4">
      {image && (
        <ImageDropzone
          onFiles={handleFiles}
          compact
          sampleVariant="emblem"
          currentImage={image}
          onClear={handleClear}
        />
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {cutoutImg && image && (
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

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className={image ? '' : 'order-2 lg:order-1'}>
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
            <div className="space-y-3.5">
              <ToolField label={copy.modelLabel}>
                <ToolSelect
                  value={model}
                  onChange={(e) => setModel(e.target.value as AiModelTier)}
                  disabled={busy}
                >
                  <option value="isnet_quint8">{copy.modelFast}</option>
                  <option value="isnet_fp16">{copy.modelHigh}</option>
                </ToolSelect>
              </ToolField>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <ToolButton
                    variant="primary"
                    className="flex-1"
                    disabled={!image || busy}
                    onClick={handleRunAi}
                  >
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span className="truncate">{progressText ?? copy.runAiBtn}</span>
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

                {busy && (
                  <div className="space-y-1">
                    <div className="h-1.5 w-full overflow-hidden bg-[var(--pt-surface-alt)]">
                      <div
                        className="h-full bg-[var(--pt-accent)] transition-all duration-150"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                {copy.privacyNote}
              </p>

              <div className="space-y-3 border-t border-[var(--pt-border)] pt-3">
                <ToolField label={copy.bgModeLabel}>
                  <ToolSelect
                    value={bgMode}
                    onChange={(e) => handleBgModeChange(e.target.value as BgFillMode)}
                  >
                    <option value="transparent">{copy.bgTransparent}</option>
                    <option value="solid">{copy.bgSolid}</option>
                    <option value="gradient">{copy.bgGradient}</option>
                  </ToolSelect>
                </ToolField>

                {bgMode === 'solid' && (
                  <ToolField label={copy.bgColorLabel}>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={solidColor}
                        onChange={(e) => setSolidColor(e.target.value)}
                        className="h-9 w-11 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                      />
                      {SOLID_SWATCHES.map((c) => {
                        const selected = solidColor.toLowerCase() === c
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setSolidColor(c)}
                            aria-pressed={selected}
                            className={`h-7 w-7 cursor-pointer border transition-shadow ${
                              selected
                                ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)] ring-offset-1 ring-offset-[var(--pt-surface)]'
                                : 'border-[var(--pt-ink-muted)]/50 hover:border-[var(--pt-accent)]'
                            }`}
                            style={{ backgroundColor: c }}
                            aria-label={c}
                          />
                        )
                      })}
                    </div>
                  </ToolField>
                )}

                {bgMode === 'gradient' && (
                  <div className="grid grid-cols-2 gap-2">
                    <ToolField label={copy.bgGradFrom}>
                      <input
                        type="color"
                        value={gradFrom}
                        onChange={(e) => setGradFrom(e.target.value)}
                        className="h-9 w-full cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                      />
                    </ToolField>
                    <ToolField label={copy.bgGradTo}>
                      <input
                        type="color"
                        value={gradTo}
                        onChange={(e) => setGradTo(e.target.value)}
                        className="h-9 w-full cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                      />
                    </ToolField>
                  </div>
                )}

                <ToolField label={copy.formatLabel}>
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
                </ToolField>

                <div className="flex gap-2">
                  <ToolButton
                    variant="primary"
                    className="flex-1"
                    onClick={handleDownload}
                    disabled={!cutoutImg || downloading}
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {downloading
                        ? copy.downloading
                        : `${copy.download} ${getImageFormatLabel(format)}`}
                    </span>
                  </ToolButton>

                  <ToolButton
                    variant="secondary"
                    onClick={handleCopyCutout}
                    disabled={!cutoutImg || downloading}
                  >
                    {copied ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copied ? copy.copied : copy.copyCutout}</span>
                  </ToolButton>
                </div>
              </div>
            </div>
          </ToolPanel>
        </div>

        <div className={image ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            eyebrow={copy.stageEyebrow}
            title={copy.stageTitle}
            actions={progressText && <ToolBadge>{progressText}</ToolBadge>}
          >
            {image ? (
              cutoutUrl ? (
                <div className="space-y-3">
                  <ToolField label={copy.splitLabel(splitPos)} hint={copy.dragHint}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={splitPos}
                      onChange={(e) => setSplitPos(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <CheckerboardStage className="min-h-[340px]">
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
                      className="relative inline-block max-w-full cursor-ew-resize touch-none select-none overflow-hidden"
                      style={backdropStyle}
                    >
                      <img
                        src={cutoutUrl}
                        alt={copy.cutoutAlt}
                        draggable={false}
                        className="block max-h-[560px] max-w-full object-contain"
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
                      <div
                        className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--pt-accent)] shadow"
                        style={{ left: `${splitPos}%` }}
                      >
                        <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[var(--pt-accent)] text-[10px] font-bold text-white shadow">
                          ↔
                        </div>
                      </div>
                    </div>
                  </CheckerboardStage>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.readyHint}</p>
                  <CheckerboardStage className="min-h-[320px]">
                    <img
                      src={image.url}
                      alt={image.name || copy.originalAlt}
                      className="max-h-[540px] max-w-full object-contain"
                    />
                  </CheckerboardStage>
                </div>
              )
            ) : (
              <ImageDropzone onFiles={handleFiles} sampleVariant="emblem" />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
