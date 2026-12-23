import { ExternalLink, QrCode, Sparkles } from 'lucide-react'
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

interface DecodedCode {
  format: string
  value: string
  points?: Array<{ x: number; y: number }>
}

interface QrReaderCopy {
  dropTitle: string
  dropSub: string
  sampleQrBtn: string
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
    dropTitle: 'Drop, browse, or paste (⌘V / Ctrl+V) any QR code or barcode image',
    dropSub: 'Supports QR codes, EAN/UPC, Code 128, PDF417 (via BarcodeDetector + jsQR fallback) — 100% local',
    sampleQrBtn: 'Test with Sample QR',
    previewTitle: 'Scanned Image & Detection Overlay',
    resultsTitle: (n) => (n > 0 ? `${n} Code(s) Decoded` : 'Scan Result'),
    noCodeFound: 'No QR code or barcode detected in this image. Try cropping closer to the code or improving contrast.',
    openLink: 'Open URL',
    engineNative: 'Browser BarcodeDetector',
    engineJsQr: 'jsQR Local Decoder',
    loadError: 'Unable to load image',
  },
  'zh-CN': {
    dropTitle: '拖入、选择或直接粘贴（⌘V / Ctrl+V）含二维码或条形码的截图',
    dropSub: '自动识别二维码与常见条形码（原生 BarcodeDetector + jsQR 双引擎兜底），零上传',
    sampleQrBtn: '生成测试二维码体验',
    previewTitle: '识别定位框预览',
    resultsTitle: (n) => (n > 0 ? `成功解析 ${n} 个码` : '识别结果'),
    noCodeFound: '未在图片中检测到二维码或条形码，可先裁剪放大二维码区域后重试。',
    openLink: '打开链接',
    engineNative: '原生 BarcodeDetector 引擎',
    engineJsQr: 'jsQR 本地解码引擎',
    loadError: '无法读取图片',
  },
  ja: {
    dropTitle: 'QRコードやバーコード画像をドロップ・選択・貼り付け (⌘V / Ctrl+V)',
    dropSub: 'BarcodeDetector API＋jsQRフォールバックにより100%ブラウザ内で解析',
    sampleQrBtn: 'サンプルQRで試す',
    previewTitle: '検出領域プレビュー',
    resultsTitle: (n) => (n > 0 ? `${n} 件を検出` : '解析結果'),
    noCodeFound: 'QRコードまたはバーコードを検出できませんでした。対象付近をトリミングしてお試しください。',
    openLink: 'リンクを開く',
    engineNative: 'ネイティブ BarcodeDetector',
    engineJsQr: 'jsQR ローカルデコーダー',
    loadError: '画像を読み込めませんでした',
  },
}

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
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const scanImage = useCallback(
    async (loaded: LoadedImage) => {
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

      setResults(found)
      setEngineUsed(engine)
    },
    [copy.engineJsQr, copy.engineNative],
  )

  const handleFiles = useCallback(
    async (files: File[]) => {
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        await scanImage(loaded)
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError, scanImage],
  )

  const handleLoadSampleQr = async () => {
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

  return (
    <div className="space-y-4">
      <ImageDropzone
        onFiles={handleFiles}
        title={copy.dropTitle}
        subtitle={copy.dropSub}
        compact={Boolean(image)}
        currentImage={image}
        onClear={() => {
          revokeLoadedImage(image)
          setImage(null)
          setResults([])
        }}
      />

      {!image && (
        <div className="flex justify-center">
          <ToolButton variant="secondary" size="sm" onClick={handleLoadSampleQr}>
            <Sparkles className="h-3.5 w-3.5" />
            <span>{copy.sampleQrBtn}</span>
          </ToolButton>
        </div>
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {image && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ToolPanel
            title={copy.previewTitle}
            actions={engineUsed && <ToolBadge>{engineUsed}</ToolBadge>}
          >
            <CheckerboardStage className="min-h-[280px]">
              <canvas ref={canvasRef} className="max-h-[460px] max-w-full shadow-sm" />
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
      )}
    </div>
  )
}
