import { Download, Sparkles } from 'lucide-react'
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
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type BgFillMode = 'transparent' | 'solid' | 'gradient'
type AiModelTier = 'isnet_quint8' | 'isnet_fp16'
type ExportFmt = 'image/png' | 'image/webp' | 'image/jpeg'

interface BgRemoverCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  modelLabel: string
  modelFast: string
  modelHigh: string
  runAiBtn: string
  runningStatus: (stage: string, pct: number) => string
  bgModeLabel: string
  bgTransparent: string
  bgSolid: string
  bgGradient: string
  bgColorLabel: string
  bgGradFrom: string
  bgGradTo: string
  formatLabel: string
  download: string
  splitLabel: (v: number) => string
  privacyNote: string
  stageEyebrow: string
  stageTitle: string
  readyHint: string
  aiFailed: string
}

const COPY: Record<LocaleId, BgRemoverCopy> = {
  en: {
    loadError: 'Unable to load image',
    controlsEyebrow: 'Local AI Segmentation',
    controlsTitle: 'AI Background Remover',
    modelLabel: 'AI Model Precision',
    modelFast: 'Fast Quantized (ISNet Q8 — lighter download)',
    modelHigh: 'High Precision (ISNet FP16 — finer hair/edges)',
    runAiBtn: 'Remove Background Locally',
    runningStatus: (stage, pct) => `${stage} (${pct}%)…`,
    bgModeLabel: 'Replacement Background',
    bgTransparent: 'Transparent (Alpha PNG/WebP)',
    bgSolid: 'Solid Studio Color',
    bgGradient: 'Smooth Gradient Backdrop',
    bgColorLabel: 'Backdrop Color',
    bgGradFrom: 'Gradient Start',
    bgGradTo: 'Gradient End',
    formatLabel: 'Export Format',
    download: 'Download Cutout',
    splitLabel: (v) => `Original / Cutout Split (${v}%)`,
    privacyNote: 'Runs 100% inside your browser via WebAssembly/ONNX. The model is fetched once and cached locally — your photos are never uploaded.',
    stageEyebrow: 'Subject Cutout Preview',
    stageTitle: 'Before / After Comparison',
    readyHint: 'Click "Remove Background Locally" to isolate the subject automatically.',
    aiFailed: 'AI model failed to initialize. Check your network for first-time model caching, or try the Solid Color Remover (A-16) offline.',
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: '本地 AI 抠图引擎',
    controlsTitle: '智能主体抠图与换背景',
    modelLabel: 'AI 模型精度',
    modelFast: '极速量化版（ISNet Q8 · 首次加载更快）',
    modelHigh: '发丝高清版（ISNet FP16 · 边缘更细腻）',
    runAiBtn: '一键本地 AI 抠图',
    runningStatus: (stage, pct) => `正在本地推理：${stage}（${pct}%）…`,
    bgModeLabel: '背景替换',
    bgTransparent: '透明背景（PNG / WebP）',
    bgSolid: '纯色影棚底色',
    bgGradient: '渐变氛围背景',
    bgColorLabel: '背景颜色',
    bgGradFrom: '渐变起始色',
    bgGradTo: '渐变结束色',
    formatLabel: '导出格式',
    download: '下载抠图成品',
    splitLabel: (v) => `原图 / 抠图对比滑块（${v}%）`,
    privacyNote: '基于 ONNX / WebAssembly 在浏览器本地完成抠图；首次使用需按需下载并缓存模型权重，您的照片全程不上传服务器。',
    stageEyebrow: '抠图效果预览',
    stageTitle: '原图与去背对比',
    readyHint: '点击左侧「一键本地 AI 抠图」即可自动识别人像、商品或主体并分离背景。',
    aiFailed: 'AI 模型加载失败（请检查网络以便首次缓存模型文件，或改用零模型的「纯色去背 A-16」）。',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: 'ローカルAI切り抜き',
    controlsTitle: 'AI背景透過・背景合成',
    modelLabel: 'AIモデル精度',
    modelFast: '高速軽量版（ISNet Q8）',
    modelHigh: '高精度版（ISNet FP16）',
    runAiBtn: 'ローカルAIで背景を切り抜く',
    runningStatus: (stage, pct) => `処理中: ${stage} (${pct}%)…`,
    bgModeLabel: '背景の置き換え',
    bgTransparent: '透過（PNG / WebP）',
    bgSolid: '単色背景',
    bgGradient: 'グラデーション背景',
    bgColorLabel: '背景色',
    bgGradFrom: '開始色',
    bgGradTo: '終了色',
    formatLabel: '出力形式',
    download: '切り抜き画像を保存',
    splitLabel: (v) => `元画像 / 切り抜き比較（${v}%）`,
    privacyNote: 'ONNX / WebAssembly によりブラウザ内で完結します。初回のみモデルをローカルキャッシュし、画像は一切外部送信されません。',
    stageEyebrow: '切り抜きプレビュー',
    stageTitle: 'ビフォー・アフター比較',
    readyHint: '「ローカルAIで背景を切り抜く」をクリックすると被写体を自動抽出します。',
    aiFailed: 'AIモデルの読み込みに失敗しました。ネットワークを確認するか、単色透過ツール（A-16）をご利用ください。',
  },
}

export function ImageBgRemoverTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [cutoutImg, setCutoutImg] = useState<HTMLImageElement | null>(null)
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null)
  const [compositeUrl, setCompositeUrl] = useState<string | null>(null)
  const [model, setModel] = useState<AiModelTier>('isnet_quint8')
  const [bgMode, setBgMode] = useState<BgFillMode>('transparent')
  const [solidColor, setSolidColor] = useState('#ffffff')
  const [gradFrom, setGradFrom] = useState('#1d3557')
  const [gradTo, setGradTo] = useState('#e63946')
  const [format, setFormat] = useState<ExportFmt>('image/png')
  const [splitPos, setSplitPos] = useState(50)
  const [busy, setBusy] = useState(false)
  const [progressText, setProgressText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    return () => {
      revokeLoadedImage(image)
      if (cutoutUrl) URL.revokeObjectURL(cutoutUrl)
      if (compositeUrl) URL.revokeObjectURL(compositeUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleFiles = useCallback(
    async (files: File[]) => {
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        setCutoutImg(null)
        if (cutoutUrl) {
          URL.revokeObjectURL(cutoutUrl)
          setCutoutUrl(null)
        }
        if (compositeUrl) {
          URL.revokeObjectURL(compositeUrl)
          setCompositeUrl(null)
        }
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError, cutoutUrl, compositeUrl],
  )

  const handleRunAi = async () => {
    if (!image) return
    setBusy(true)
    setError(null)
    setProgressText(copy.runningStatus('init', 5))

    try {
      const { removeBackground } = await import('@imgly/background-removal')
      const resultBlob = await removeBackground(image.file, {
        model,
        progress: (key: string, current: number, total: number) => {
          const pct = total > 0 ? Math.min(99, Math.round((current / total) * 100)) : 50
          setProgressText(copy.runningStatus(key.split(':').pop() || 'model', pct))
        },
        output: { format: 'image/png', quality: 1 },
      })

      const url = URL.createObjectURL(resultBlob)
      const el = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = reject
        img.src = url
      })
      if (cutoutUrl) URL.revokeObjectURL(cutoutUrl)
      setCutoutUrl(url)
      setCutoutImg(el)
    } catch {
      setError(copy.aiFailed)
    } finally {
      setBusy(false)
      setProgressText(null)
    }
  }

  useEffect(() => {
    if (!cutoutImg || !image) return
    const c = document.createElement('canvas')
    c.width = cutoutImg.naturalWidth || image.width
    c.height = cutoutImg.naturalHeight || image.height
    const ctx = c.getContext('2d')
    if (!ctx) return

    if (bgMode === 'solid' || format === 'image/jpeg') {
      ctx.fillStyle = bgMode === 'solid' ? solidColor : '#ffffff'
      ctx.fillRect(0, 0, c.width, c.height)
    } else if (bgMode === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, c.width, c.height)
      grad.addColorStop(0, gradFrom)
      grad.addColorStop(1, gradTo)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, c.width, c.height)
    }
    ctx.drawImage(cutoutImg, 0, 0, c.width, c.height)
    compositeCanvasRef.current = c

    let cancelled = false
    void canvasToBlob(c, 'image/png', 1).then((blob) => {
      if (cancelled) return
      const nextUrl = URL.createObjectURL(blob)
      setCompositeUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return nextUrl
      })
    })
    return () => {
      cancelled = true
    }
  }, [cutoutImg, image, bgMode, solidColor, gradFrom, gradTo, format])

  const handleDownload = async () => {
    if (!compositeCanvasRef.current || !image) return
    const blob = await canvasToBlob(compositeCanvasRef.current, format, 0.94)
    downloadBlob(
      blob,
      replaceExtension(`${image.name.replace(/\.[^/.]+$/, '')}-nobg`, FORMAT_META[format].ext),
    )
  }

  return (
    <div className="space-y-4">
      <ImageDropzone
        onFiles={handleFiles}
        compact={Boolean(image)}
        currentImage={image}
        onClear={() => {
          revokeLoadedImage(image)
          setImage(null)
          setCutoutImg(null)
          setCompositeUrl(null)
        }}
      />

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {cutoutImg && image && (
        <ImageRelayBar
          currentToolId="image-bg-remover"
          disabled={busy}
          getOutputFiles={async () => {
            if (!compositeCanvasRef.current) return null
            const blob = await canvasToBlob(compositeCanvasRef.current, format, 0.94)
            const outName = replaceExtension(
              `${image.name.replace(/\.[^/.]+$/, '')}-nobg`,
              FORMAT_META[format].ext,
            )
            return [new File([blob], outName, { type: blob.type || format })]
          }}
        />
      )}

      {image && (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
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

              <ToolButton
                variant="primary"
                className="w-full"
                disabled={busy}
                onClick={handleRunAi}
              >
                <Sparkles className="h-4 w-4" />
                <span>{progressText ?? copy.runAiBtn}</span>
              </ToolButton>

              <p className="text-[11px] leading-relaxed text-[var(--pt-ink-muted)]">
                {copy.privacyNote}
              </p>

              {cutoutImg && (
                <div className="space-y-3 border-t border-[var(--pt-border)] pt-3">
                  <ToolField label={copy.bgModeLabel}>
                    <ToolSelect
                      value={bgMode}
                      onChange={(e) => setBgMode(e.target.value as BgFillMode)}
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
                        {['#ffffff', '#e63946', '#2563eb', '#111827'].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setSolidColor(c)}
                            className="h-7 w-7 cursor-pointer border border-[var(--pt-border)]"
                            style={{ backgroundColor: c }}
                            aria-label={c}
                          />
                        ))}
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
                    <ToolSelect
                      value={format}
                      onChange={(e) => setFormat(e.target.value as ExportFmt)}
                    >
                      <option value="image/png">PNG (.png — Alpha)</option>
                      <option value="image/webp">WebP (.webp — Alpha)</option>
                      <option value="image/jpeg">JPEG (.jpg — Opaque)</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolButton variant="primary" className="w-full" onClick={handleDownload}>
                    <Download className="h-4 w-4" />
                    <span>{copy.download}</span>
                  </ToolButton>
                </div>
              )}
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.stageEyebrow}
            title={copy.stageTitle}
            actions={progressText && <ToolBadge>{progressText}</ToolBadge>}
          >
            {compositeUrl ? (
              <div className="space-y-3">
                <ToolField label={copy.splitLabel(splitPos)}>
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
                  <div className="relative inline-block max-w-full overflow-hidden">
                    <img
                      src={compositeUrl}
                      alt="Cutout"
                      className="block max-h-[560px] max-w-full"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                    >
                      <img
                        src={image.url}
                        alt="Original"
                        className="h-full w-full object-fill"
                      />
                    </div>
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--pt-accent)] shadow"
                      style={{ left: `${splitPos}%` }}
                    />
                  </div>
                </CheckerboardStage>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.readyHint}</p>
                <CheckerboardStage className="min-h-[320px]">
                  <img
                    src={image.url}
                    alt={image.name}
                    className="max-h-[540px] max-w-full"
                  />
                </CheckerboardStage>
              </div>
            )}
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
