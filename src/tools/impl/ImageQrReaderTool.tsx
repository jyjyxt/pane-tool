import { ExternalLink, QrCode, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { loadImageFromFile, revokeLoadedImage } from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

interface DecodedCode {
  format: string
  value: string
  points?: Array<{ x: number; y: number }>
}

interface QrReaderCopy {
  dropTitle: string
  dropSub: string
  sampleQrBtn: string
  engineLabel: string
  supportedLabel: string
  previewTitle: string
  resultsTitle: (n: number) => string
  noCodeFound: string
  openLink: string
  engineNative: string
  engineJsQr: string
  loadError: string
}

const COPY: Record<LocaleId, QrReaderCopy> = {
  en: {
    dropTitle: 'Drop, browse, or paste (⌘V / Ctrl+V) any QR or barcode image',
    dropSub: 'Supports QR codes, EAN/UPC, Code 128, PDF417 (BarcodeDetector + jsQR)',
    sampleQrBtn: 'Test with Sample QR',
    engineLabel: 'Decoder Engine',
    supportedLabel: 'Supported Symbologies',
    previewTitle: 'Scanned Image & Detection Overlay',
    resultsTitle: (n) => (n > 0 ? `${n} Code(s) Decoded` : 'Scan Result'),
    noCodeFound: 'No QR code or barcode detected in this image. Try cropping closer to the code or improving contrast.',
    openLink: 'Open URL',
    engineNative: 'Native BarcodeDetector',
    engineJsQr: 'jsQR Decoder',
    loadError: 'Unable to load image',
  },
  'zh-CN': {
    dropTitle: '拖入、选择或直接粘贴（⌘V / Ctrl+V）含二维码或条形码的截图',
    dropSub: '自动识别二维码与常见条形码（原生 BarcodeDetector + jsQR 双引擎兜底）',
    sampleQrBtn: '生成测试二维码体验',
    engineLabel: '解码引擎',
    supportedLabel: '支持码制',
    previewTitle: '识别定位框预览',
    resultsTitle: (n) => (n > 0 ? `成功解析 ${n} 个码` : '识别结果'),
    noCodeFound: '未在图片中检测到二维码或条形码，可先裁剪放大二维码区域后重试。',
    openLink: '打开链接',
    engineNative: '原生 BarcodeDetector 引擎',
    engineJsQr: 'jsQR 解码引擎',
    loadError: '无法读取图片',
  },
  ja: {
    dropTitle: 'QRコードやバーコード画像をドロップ・選択・貼り付け (⌘V / Ctrl+V)',
    dropSub: 'QRコード・バーコード対応（BarcodeDetector API＋jsQR フォールバック）',
    sampleQrBtn: 'サンプルQRで試す',
    engineLabel: 'デコーダエンジン',
    supportedLabel: '対応コード形式',
    previewTitle: '検出領域プレビュー',
    resultsTitle: (n) => (n > 0 ? `${n} 件を検出` : '解析結果'),
    noCodeFound: 'QRコードまたはバーコードを検出できませんでした。対象付近をトリミングしてお試しください。',
    openLink: 'リンクを開く',
    engineNative: 'ネイティブ BarcodeDetector',
    engineJsQr: 'jsQR デコーダー',
    loadError: '画像を読み込めませんでした',
  },
}

const SUPPORTED_SYMBOLOGIES = [
  'QR Code',
  'EAN / UPC',
  'Code 128',
  'PDF417',
  'Data Matrix',
  'Aztec',
] as const

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<
    Array<{
      format: string
      rawValue: string
      cornerPoints?: Array<{ x: number; y: number }>
    }>
  >
}

export function ImageQrReaderTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [results, setResults] = useState<DecodedCode[]>([])
  const [engineUsed, setEngineUsed] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadingSampleQr, setLoadingSampleQr] = useState(false)
  const [hasNativeDetector, setHasNativeDetector] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const runIdRef = useRef(0)

  useEffect(() => {
    const BD = (
      window as unknown as {
        BarcodeDetector?: new () => NativeBarcodeDetector
      }
    ).BarcodeDetector
    setHasNativeDetector(typeof BD === 'function')
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const scanImage = useCallback(
    async (loaded: LoadedImage, runId: number) => {
      const found: DecodedCode[] = []
      let engine = copy.engineJsQr

      // Try native BarcodeDetector first (supports QR + 1D barcodes like EAN/Code128/UPC)
      const BD = (
        window as unknown as {
          BarcodeDetector?: new () => NativeBarcodeDetector
        }
      ).BarcodeDetector
      if (typeof BD === 'function') {
        try {
          const detector = new BD()
          const hits = await detector.detect(loaded.element)
          if (runId !== runIdRef.current) return
          if (hits.length > 0) {
            engine = copy.engineNative
            for (const h of hits) {
              found.push({
                format: h.format.toUpperCase(),
                value: h.rawValue,
                points: h.cornerPoints,
              })
            }
          }
        } catch {
          // fall through to jsQR
        }
      }

      // Always fallback to pure-JS jsQR if native returned nothing
      if (found.length === 0) {
        const c = document.createElement('canvas')
        const maxDim = 1400
        const scale = Math.min(1, maxDim / Math.max(1, loaded.width, loaded.height))
        c.width = Math.max(1, Math.round(loaded.width * scale))
        c.height = Math.max(1, Math.round(loaded.height * scale))
        const ctx = c.getContext('2d', { willReadFrequently: true })
        if (ctx) {
          const { default: jsQR } = await import('jsqr')
          if (runId !== runIdRef.current) return
          const decodeWithMatte = (matte: string) => {
            ctx.fillStyle = matte
            ctx.fillRect(0, 0, c.width, c.height)
            ctx.drawImage(loaded.element, 0, 0, c.width, c.height)
            const imgData = ctx.getImageData(0, 0, c.width, c.height)
            return jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'attemptBoth',
            })
          }
          const qr = decodeWithMatte('#ffffff') ?? decodeWithMatte('#000000')
          if (qr) {
            const inv = 1 / scale
            const loc = qr.location
            found.push({
              format: 'QR_CODE',
              value: qr.data,
              points: [
                { x: loc.topLeftCorner.x * inv, y: loc.topLeftCorner.y * inv },
                { x: loc.topRightCorner.x * inv, y: loc.topRightCorner.y * inv },
                { x: loc.bottomRightCorner.x * inv, y: loc.bottomRightCorner.y * inv },
                { x: loc.bottomLeftCorner.x * inv, y: loc.bottomLeftCorner.y * inv },
              ],
            })
            engine = copy.engineJsQr
          }
        }
      }

      if (runId !== runIdRef.current) return
      setResults(found)
      setEngineUsed(engine)
    },
    [copy.engineJsQr, copy.engineNative],
  )

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (!files[0]) return
      const runId = ++runIdRef.current
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        if (runId !== runIdRef.current) {
          revokeLoadedImage(loaded)
          return
        }
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        await scanImage(loaded, runId)
      } catch {
        if (runId === runIdRef.current) {
          setError(copy.loadError)
        }
      }
    },
    [copy.loadError, scanImage],
  )

  const handleLoadSampleQr = async () => {
    if (loadingSampleQr) return
    setLoadingSampleQr(true)
    try {
      const QRCode = await import('qrcode')
      const c = document.createElement('canvas')
      await QRCode.toCanvas(c, 'https://panetool.com/tools/image-qr-reader', {
        width: 360,
        margin: 4,
        color: { dark: '#14213d', light: '#ffffff' },
      })
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
      if (blob) {
        const f = new File([blob], 'sample-panetool-qr.png', { type: 'image/png' })
        await handleFiles([f])
      }
    } finally {
      setLoadingSampleQr(false)
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !image) return
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(image.element, 0, 0)

    for (const r of results) {
      if (r.points && r.points.length >= 3) {
        ctx.save()
        ctx.strokeStyle = '#16a34a'
        ctx.lineWidth = Math.max(3, Math.round(Math.max(image.width, image.height) / 140))
        ctx.beginPath()
        ctx.moveTo(r.points[0].x, r.points[0].y)
        for (let i = 1; i < r.points.length; i++) {
          ctx.lineTo(r.points[i].x, r.points[i].y)
        }
        ctx.closePath()
        ctx.stroke()
        ctx.restore()
      }
    }
  }, [image, results])

  const isSafeUrl = (val: string) => /^https?:\/\/\S+$/i.test(val.trim())

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
  })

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
            <QrCode className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {/* STATE 1: EMPTY — Optical QR & Barcode Scanner Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Optical Scanner Viewfinder */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <QrCode className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.previewTitle}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  QR · 1D/2D
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {/* Reticle corners */}
                <div className="relative flex h-28 w-28 items-center justify-center">
                  <span className="absolute top-0 left-0 h-5 w-5 border-t-2 border-l-2 border-[var(--pt-accent)]" />
                  <span className="absolute top-0 right-0 h-5 w-5 border-t-2 border-r-2 border-[var(--pt-accent)]" />
                  <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-[var(--pt-accent)]" />
                  <span className="absolute right-0 bottom-0 h-5 w-5 border-r-2 border-b-2 border-[var(--pt-accent)]" />
                  <QrCode className="h-14 w-14 text-[var(--pt-ink)]/75 transition-transform group-hover:scale-105" />
                  <span className="absolute inset-x-2 top-1/2 h-px bg-[var(--pt-accent)]/60" />
                </div>
                <span className="pointer-events-none absolute bottom-2.5 rounded-full bg-black/55 px-3 py-1 pt-mono text-[0.75rem] font-semibold text-white backdrop-blur-xs">
                  {stage.stageCopy.dropOrPasteHint}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>AUTO-DETECT · OVERLAY</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <QrCode className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                SCAN → TEXT
              </span>
            </div>

            {/* RIGHT CARD — Decoder Engine & Symbology Spec Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.engineLabel}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {hasNativeDetector && <ToolBadge>{copy.engineNative}</ToolBadge>}
                  <ToolBadge>{copy.engineJsQr}</ToolBadge>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.supportedLabel}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {SUPPORTED_SYMBOLOGIES.map((sym) => (
                    <div
                      key={sym}
                      className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 pt-mono text-xs font-semibold text-[var(--pt-ink)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {sym}
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                {copy.dropSub}
              </p>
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
              <QrCode className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
              <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</div>
            </button>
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
              disabled={loadingSampleQr}
              onClick={() => void handleLoadSampleQr()}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {loadingSampleQr ? stage.stageCopy.generating : copy.sampleQrBtn}
              </span>
            </ToolButton>
          </div>
        </div>
      )}

      {/* STATE 2: ACTIVE — Image Loaded QR Scanner Results */}
      {image && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            currentImage={image}
            onClear={() => {
              runIdRef.current += 1
              revokeLoadedImage(image)
              setImage(null)
              setResults([])
              setEngineUsed(null)
            }}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel
              title={copy.previewTitle}
              actions={engineUsed && <ToolBadge>{engineUsed}</ToolBadge>}
            >
              <CheckerboardStage className="min-h-[280px]">
                <canvas ref={canvasRef} className="max-h-[54svh] max-w-full shadow-sm" />
              </CheckerboardStage>
            </ToolPanel>

            <ToolPanel title={copy.resultsTitle(results.length)}>
              {results.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-10 text-center text-xs text-[var(--pt-ink-muted)]">
                  <QrCode className="h-8 w-8 opacity-40" />
                  <p>{copy.noCodeFound}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {results.map((r, i) => (
                    <div
                      key={`${r.format}-${i}`}
                      className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <ToolBadge>{r.format}</ToolBadge>
                        <div className="flex items-center gap-2">
                          {isSafeUrl(r.value) && (
                            <a
                              href={r.value.trim()}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--pt-accent)] underline"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>{copy.openLink}</span>
                            </a>
                          )}
                          <CopyButton value={r.value} />
                        </div>
                      </div>
                      <ToolTextarea
                        readOnly
                        rows={4}
                        value={r.value}
                        className="pt-mono text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </ToolPanel>
          </div>
        </>
      )}
    </div>
  )
}
