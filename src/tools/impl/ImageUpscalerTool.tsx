import { Download, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  FORMAT_META,
  canvasToBlob,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { upscaleImageCanvas } from '#/tools/image/pixelLabUtils'
import type { UpscaleEngineMode } from '#/tools/image/pixelLabUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type ExportFmt = 'image/png' | 'image/webp' | 'image/jpeg'

interface UpscalerCopy {
  loadError: string
  upscaleError: string
  controlsEyebrow: string
  controlsTitle: string
  factorLabel: string
  engineLabel: string
  engineDetailSr: string
  engineCas: string
  engineEpx: string
  sharpnessLabel: (v: number) => string
  denoiseLabel: (v: number) => string
  formatLabel: string
  upscaleBtn: string
  processing: string
  download: string
  statInput: string
  statOutput: string
  statSize: string
  splitLabel: (v: number) => string
  stageTitle: string
}

const COPY: Record<LocaleId, UpscalerCopy> = {
  en: {
    loadError: 'Unable to load image',
    upscaleError: 'Failed to upscale or encode image',
    controlsEyebrow: 'Super-Resolution & Detail',
    controlsTitle: 'Image Upscaler & Enhancer',
    factorLabel: 'Scale Multiplier',
    engineLabel: 'Upscaling Algorithm',
    engineDetailSr: 'Progressive Detail SR (Denoise + Lanczos-3 + CAS)',
    engineCas: 'Fast Lanczos-3 + Contrast Adaptive Sharpen',
    engineEpx: 'Pixel-Art EPX / Scale2x (Crisp Edges)',
    sharpnessLabel: (v) => `Detail Sharpening (${v}%)`,
    denoiseLabel: (v) => `Edge-Preserving Denoise (${v}%)`,
    formatLabel: 'Output Format',
    upscaleBtn: 'Enhance & Upscale',
    processing: 'Upscaling…',
    download: 'Download Upscaled Image',
    statInput: 'Original Resolution',
    statOutput: 'Upscaled Resolution',
    statSize: 'Output Size',
    splitLabel: (v) => `Before (Left) / Enhanced (Right) — ${v}%`,
    stageTitle: 'Interactive Detail Split Comparison',
  },
  'zh-CN': {
    loadError: '无法读取图片',
    upscaleError: '图片放大或编码导出失败',
    controlsEyebrow: '高清放大与清晰化',
    controlsTitle: '图片智能无损放大',
    factorLabel: '放大倍率',
    engineLabel: '清晰化算法引擎',
    engineDetailSr: '细节超分增强（去噪 + 渐进 Lanczos-3 + CAS 锐化）',
    engineCas: '高速 Lanczos-3 + 自适应对比度锐化',
    engineEpx: '像素画 EPX / Scale2x（边缘无模糊）',
    sharpnessLabel: (v) => `细节锐化强度（${v}%）`,
    denoiseLabel: (v) => `保边降噪强度（${v}%）`,
    formatLabel: '导出格式',
    upscaleBtn: '重新清晰化放大',
    processing: '正在高清放大…',
    download: '下载高清放大图',
    statInput: '原始分辨率',
    statOutput: '放大后分辨率',
    statSize: '输出体积',
    splitLabel: (v) => `原图（左）/ 放大增强（右）— ${v}%`,
    stageTitle: '放大前后细节分屏对比',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    upscaleError: '画像の拡大またはエンコードに失敗しました',
    controlsEyebrow: '高解像度化・鮮明化',
    controlsTitle: '画像アップスケーラー',
    factorLabel: '拡大倍率',
    engineLabel: 'アルゴリズム',
    engineDetailSr: 'ディテール強調（ノイズ除去＋Lanczos-3＋CAS）',
    engineCas: '高速 Lanczos-3＋コントラスト適応シャープ',
    engineEpx: 'ドット絵 EPX / Scale2x',
    sharpnessLabel: (v) => `シャープ強度（${v}%）`,
    denoiseLabel: (v) => `エッジ保持ノイズ除去（${v}%）`,
    formatLabel: '出力形式',
    upscaleBtn: '高画質拡大を実行',
    processing: '拡大処理中…',
    download: '拡大画像を保存',
    statInput: '元の解像度',
    statOutput: '拡大後の解像度',
    statSize: 'ファイルサイズ',
    splitLabel: (v) => `元画像（左）/ 拡大後（右）— ${v}%`,
    stageTitle: 'ディテール分割比較',
  },
}

export function ImageUpscalerTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [factor, setFactor] = useState<2 | 3 | 4>(2)
  const [engine, setEngine] = useState<UpscaleEngineMode>('detail-sr')
  const [sharpness, setSharpness] = useState(70)
  const [denoise, setDenoise] = useState(35)
  const [format, setFormat] = useState<ExportFmt>('image/png')
  const [webpSupported, setWebpSupported] = useState(true)
  const [splitPos, setSplitPos] = useState(50)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{
    blob: Blob
    url: string
    width: number
    height: number
    format: ExportFmt
    factor: 2 | 3 | 4
  } | null>(null)
  const runIdRef = useRef(0)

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
      revokeLoadedImage(image)
      if (result?.url) URL.revokeObjectURL(result.url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const runUpscale = useCallback(
    async (
      img: LoadedImage,
      f: 2 | 3 | 4,
      eng: UpscaleEngineMode,
      sharp: number,
      dn: number,
      fmt: ExportFmt,
    ) => {
      const runId = ++runIdRef.current
      setBusy(true)
      setError(null)
      // Yield to browser paint before heavy pixel pass
      await new Promise((r) => window.setTimeout(r, 16))
      if (runId !== runIdRef.current) return
      try {
        const outCanvas = upscaleImageCanvas(img.element, {
          factor: f,
          engine: eng,
          sharpness: sharp / 100,
          denoise: dn / 100,
        })
        const blob = await canvasToBlob(outCanvas, fmt, 0.94)
        if (runId !== runIdRef.current) return
        const url = URL.createObjectURL(blob)
        setResult((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url)
          return {
            blob,
            url,
            width: outCanvas.width,
            height: outCanvas.height,
            format: fmt,
            factor: f,
          }
        })
      } catch (err) {
        if (runId !== runIdRef.current) return
        setError(
          err instanceof Error && err.message ? err.message : copy.upscaleError,
        )
      } finally {
        if (runId === runIdRef.current) {
          setBusy(false)
        }
      }
    },
    [copy.upscaleError],
  )

  const handleFiles = useCallback(
    async (files: File[]) => {
      let loaded: LoadedImage
      try {
        setError(null)
        loaded = await loadImageFromFile(files[0])
      } catch {
        setError(copy.loadError)
        return
      }
      setImage((prev) => {
        revokeLoadedImage(prev)
        return loaded
      })
      setResult((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url)
        return null
      })
      await runUpscale(loaded, factor, engine, sharpness, denoise, format)
    },
    [copy.loadError, factor, engine, sharpness, denoise, format, runUpscale],
  )

  return (
    <div className="space-y-4">
      {image && (
        <ImageDropzone
          onFiles={handleFiles}
          compact
          currentImage={image}
          onClear={() => {
            runIdRef.current += 1
            setBusy(false)
            setError(null)
            revokeLoadedImage(image)
            setImage(null)
            if (result?.url) URL.revokeObjectURL(result.url)
            setResult(null)
          }}
        />
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {image && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatTile label={copy.statInput} value={`${image.width} × ${image.height} px`} />
          <StatTile
            label={copy.statOutput}
            value={result ? `${result.width} × ${result.height} px` : '—'}
          />
          <StatTile label={copy.statSize} value={result ? formatBytes(result.blob.size) : '—'} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
        <div className={image ? '' : 'order-2 lg:order-1'}>
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
              <div className="space-y-3.5">
                <ToolField label={copy.factorLabel}>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([2, 3, 4] as const).map((f) => (
                      <ToolButton
                        key={f}
                        variant={factor === f ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setFactor(f)}
                      >
                        {f}×
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>

                <ToolField label={copy.engineLabel}>
                  <ToolSelect
                    value={engine}
                    onChange={(e) => setEngine(e.target.value as UpscaleEngineMode)}
                  >
                    <option value="detail-sr">{copy.engineDetailSr}</option>
                    <option value="cas-lanczos">{copy.engineCas}</option>
                    <option value="pixel-epx">{copy.engineEpx}</option>
                  </ToolSelect>
                </ToolField>

                {engine !== 'pixel-epx' && (
                  <ToolField label={copy.sharpnessLabel(sharpness)}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sharpness}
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
                      onChange={(e) => setDenoise(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                )}

                <ToolField label={copy.formatLabel}>
                  <ToolSelect
                    value={format}
                    onChange={(e) => setFormat(e.target.value as ExportFmt)}
                  >
                    <option value="image/png">PNG (.png — Lossless)</option>
                    <option value="image/webp" disabled={!webpSupported}>
                      WebP (.webp)
                    </option>
                    <option value="image/jpeg">JPEG (.jpg)</option>
                  </ToolSelect>
                </ToolField>

                <ToolButton
                  variant="secondary"
                  className="w-full"
                  disabled={!image || busy}
                  onClick={() =>
                    image &&
                    void runUpscale(image, factor, engine, sharpness, denoise, format)
                  }
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{busy ? copy.processing : copy.upscaleBtn}</span>
                </ToolButton>

                {image && result && (
                  <ToolButton
                    variant="primary"
                    className="w-full"
                    onClick={() => {
                      const baseName = image.name.replace(/\.[^/.]+$/, '') || 'image'
                      downloadBlob(
                        result.blob,
                        `${baseName}-${result.factor}x.${FORMAT_META[result.format].ext}`,
                      )
                    }}
                  >
                    <Download className="h-4 w-4" />
                    <span>{copy.download}</span>
                  </ToolButton>
                )}
              </div>
            </ToolPanel>
        </div>

        <div className={image ? '' : 'order-1 lg:order-2'}>
          <ToolPanel title={copy.stageTitle}>
            {image ? (
              result && (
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
                        src={result.url}
                        alt="Upscaled"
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
                          style={{ imageRendering: engine === 'pixel-epx' ? 'pixelated' : 'auto' }}
                        />
                      </div>
                      <div
                        className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--pt-accent)] shadow"
                        style={{ left: `${splitPos}%` }}
                      />
                    </div>
                  </CheckerboardStage>
                </div>
              )
            ) : (
              <ImageDropzone onFiles={handleFiles} />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
