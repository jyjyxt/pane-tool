import { Download } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import {
  DITHER_PALETTES,
  hexToRgbTuple,
  renderPixelDither,
} from '#/tools/image/pixelLabUtils'
import type { DitherAlgorithm, RgbTuple } from '#/tools/image/pixelLabUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

function clampChannel(v: number): number {
  return Math.max(0, Math.min(255, v))
}

function renderClampedErrorDiffusion(
  source: HTMLImageElement | HTMLCanvasElement,
  options: {
    pixelSize: number
    algorithm: 'floyd-steinberg' | 'atkinson'
    paletteHex: string[]
    strength: number
    contrast: number
  },
): HTMLCanvasElement {
  const srcW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width
  const srcH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height

  const ps = Math.max(1, Math.round(options.pixelSize))
  const gridW = Math.max(4, Math.round(srcW / ps))
  const gridH = Math.max(4, Math.round(srcH / ps))

  const small = document.createElement('canvas')
  small.width = gridW
  small.height = gridH
  const sCtx = small.getContext('2d', { willReadFrequently: true })
  if (!sCtx) throw new Error('Canvas 2D context unavailable')
  sCtx.drawImage(source, 0, 0, gridW, gridH)

  const img = sCtx.getImageData(0, 0, gridW, gridH)
  const contrastFactor = Number.isFinite(options.contrast) ? options.contrast / 100 : 1
  const buf = new Float32Array(img.data.length)
  for (let i = 0; i < img.data.length; i += 4) {
    buf[i] = clampChannel((img.data[i] - 128) * contrastFactor + 128)
    buf[i + 1] = clampChannel((img.data[i + 1] - 128) * contrastFactor + 128)
    buf[i + 2] = clampChannel((img.data[i + 2] - 128) * contrastFactor + 128)
    buf[i + 3] = img.data[i + 3]
  }

  const pal: RgbTuple[] = options.paletteHex.map(hexToRgbTuple)
  const nearest = (r: number, g: number, b: number): RgbTuple => {
    let best = pal[0]
    let bestD = Infinity
    for (const c of pal) {
      const dr = r - c.r
      const dg = g - c.g
      const db = b - c.b
      const d = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114
      if (d < bestD) {
        bestD = d
        best = c
      }
    }
    return best
  }

  const spreadError = (
    x: number,
    y: number,
    er: number,
    eg: number,
    eb: number,
    w: number,
  ) => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return
    const idx = (y * gridW + x) * 4
    buf[idx] += er * w
    buf[idx + 1] += eg * w
    buf[idx + 2] += eb * w
  }

  // Cap error-diffusion strength at 100% (1.0) so feedback gain cannot diverge
  const strength = Number.isFinite(options.strength)
    ? Math.max(0, Math.min(1, options.strength))
    : 1

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const idx = (y * gridW + x) * 4
      const r = clampChannel(buf[idx])
      const g = clampChannel(buf[idx + 1])
      const b = clampChannel(buf[idx + 2])

      const chosen = nearest(r, g, b)
      img.data[idx] = chosen.r
      img.data[idx + 1] = chosen.g
      img.data[idx + 2] = chosen.b

      const er = (r - chosen.r) * strength
      const eg = (g - chosen.g) * strength
      const eb = (b - chosen.b) * strength

      if (options.algorithm === 'floyd-steinberg') {
        spreadError(x + 1, y, er, eg, eb, 7 / 16)
        spreadError(x - 1, y + 1, er, eg, eb, 3 / 16)
        spreadError(x, y + 1, er, eg, eb, 5 / 16)
        spreadError(x + 1, y + 1, er, eg, eb, 1 / 16)
      } else {
        const f = 1 / 8
        spreadError(x + 1, y, er, eg, eb, f)
        spreadError(x + 2, y, er, eg, eb, f)
        spreadError(x - 1, y + 1, er, eg, eb, f)
        spreadError(x, y + 1, er, eg, eb, f)
        spreadError(x + 1, y + 1, er, eg, eb, f)
        spreadError(x, y + 2, er, eg, eb, f)
      }
    }
  }

  sCtx.putImageData(img, 0, 0)

  const out = document.createElement('canvas')
  out.width = gridW * ps
  out.height = gridH * ps
  const oCtx = out.getContext('2d')
  if (oCtx) {
    oCtx.imageSmoothingEnabled = false
    oCtx.drawImage(small, 0, 0, out.width, out.height)
  }
  return out
}

interface DitherCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  paletteLabel: string
  algoLabel: string
  algoFloyd: string
  algoAtkinson: string
  algoBayer4: string
  algoBayer8: string
  algoNone: string
  pixelSizeLabel: (v: number) => string
  strengthLabel: (v: number) => string
  contrastLabel: (v: number) => string
  download: string
  previewTitle: (w: number, h: number) => string
}

const COPY: Record<LocaleId, DitherCopy> = {
  en: {
    loadError: 'Unable to load image',
    controlsEyebrow: 'Retro Quantization',
    controlsTitle: 'Pixel Art & Dithering Lab',
    paletteLabel: 'Curated Palette',
    algoLabel: 'Dithering Algorithm',
    algoFloyd: 'Floyd-Steinberg Error Diffusion',
    algoAtkinson: 'Atkinson (Classic Macintosh)',
    algoBayer4: 'Ordered Bayer 4×4 Matrix',
    algoBayer8: 'Ordered Bayer 8×8 Matrix',
    algoNone: 'Nearest Palette (No Dither)',
    pixelSizeLabel: (v) => `Pixel Block Size (${v}×${v} px)`,
    strengthLabel: (v) => `Dither Strength (${v}%)`,
    contrastLabel: (v) => `Pre-Contrast (${v}%)`,
    download: 'Download Pixel Art PNG',
    previewTitle: (w, h) => `Dithered Canvas (${w} × ${h} px)`,
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: '复古像素与半调网点',
    controlsTitle: '像素画与抖动艺术实验室',
    paletteLabel: '复古调色板',
    algoLabel: '抖动算法',
    algoFloyd: 'Floyd-Steinberg 经典误差扩散',
    algoAtkinson: 'Atkinson 复古 Mac 版画抖动',
    algoBayer4: 'Bayer 4×4 有序网格抖动',
    algoBayer8: 'Bayer 8×8 精细有序抖动',
    algoNone: '纯色阶量化（无抖动）',
    pixelSizeLabel: (v) => `像素颗粒大小（${v}×${v} px）`,
    strengthLabel: (v) => `抖动强度（${v}%）`,
    contrastLabel: (v) => `前置对比度（${v}%）`,
    download: '导出像素画 PNG',
    previewTitle: (w, h) => `实时抖动效果（${w} × ${h} px）`,
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: 'レトロ減色・ディザリング',
    controlsTitle: 'ドット絵＆ディザリング加工',
    paletteLabel: 'カラーパレット',
    algoLabel: 'ディザリング方式',
    algoFloyd: 'Floyd-Steinberg 誤差拡散',
    algoAtkinson: 'Atkinson（クラシックMac風）',
    algoBayer4: 'Bayer 4×4 組織的ディザ',
    algoBayer8: 'Bayer 8×8 組織的ディザ',
    algoNone: 'ディザなし（減色のみ）',
    pixelSizeLabel: (v) => `ドットサイズ（${v}×${v} px）`,
    strengthLabel: (v) => `ディザ強度（${v}%）`,
    contrastLabel: (v) => `コントラスト（${v}%）`,
    download: 'ドット絵PNGを保存',
    previewTitle: (w, h) => `プレビュー（${w} × ${h} px）`,
  },
}

export function ImagePixelDitherTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [paletteId, setPaletteId] = useState('ukiyoe')
  const [algorithm, setAlgorithm] = useState<DitherAlgorithm>('floyd-steinberg')
  const [pixelSize, setPixelSize] = useState(4)
  const [strength, setStrength] = useState(100)
  const [contrast, setContrast] = useState(110)
  const [dims, setDims] = useState({ w: 0, h: 0 })

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const activePalette =
    DITHER_PALETTES.find((p) => p.id === paletteId) ?? DITHER_PALETTES[0]

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const handleFiles = useCallback(
    async (files: File[]) => {
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        setImage((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  const isErrorDiffusion =
    algorithm === 'floyd-steinberg' || algorithm === 'atkinson'
  const effectiveStrength = isErrorDiffusion ? Math.min(strength, 100) : strength

  useEffect(() => {
    if (!image || !canvasRef.current) return
    const rendered =
      algorithm === 'floyd-steinberg' || algorithm === 'atkinson'
        ? renderClampedErrorDiffusion(image.element, {
            pixelSize,
            algorithm,
            paletteHex: activePalette.colors,
            strength: effectiveStrength / 100,
            contrast,
          })
        : renderPixelDither(image.element, {
            pixelSize,
            algorithm,
            paletteHex: activePalette.colors,
            strength: effectiveStrength / 100,
            contrast,
          })
    canvasRef.current.width = rendered.width
    canvasRef.current.height = rendered.height
    const ctx = canvasRef.current.getContext('2d')
    if (ctx) {
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(rendered, 0, 0)
    }
    setDims({ w: rendered.width, h: rendered.height })
  }, [image, pixelSize, algorithm, activePalette, effectiveStrength, contrast])

  const handleDownload = async () => {
    if (!canvasRef.current || !image) return
    const blob = await canvasToBlob(canvasRef.current, 'image/png', 1)
    const baseName = image.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(blob, `${baseName}-dither-${paletteId}.png`)
  }

  return (
    <div className="space-y-4">
      {image && (
        <ImageDropzone
          onFiles={handleFiles}
          compact
          currentImage={image}
          onClear={() => {
            revokeLoadedImage(image)
            setImage(null)
          }}
        />
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
        <div className={image ? '' : 'order-2 lg:order-1'}>
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
            <div className="space-y-3.5">
              <ToolField label={copy.paletteLabel}>
                <ToolSelect
                  value={paletteId}
                  onChange={(e) => setPaletteId(e.target.value)}
                >
                  {DITHER_PALETTES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.colors.length})
                    </option>
                  ))}
                </ToolSelect>
                <div className="mt-2 flex flex-wrap gap-1">
                  {activePalette.colors.map((c) => (
                    <span
                      key={c}
                      className="h-4 w-4 border border-black/20"
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.algoLabel}>
                <ToolSelect
                  value={algorithm}
                  onChange={(e) => {
                    const nextAlgo = e.target.value as DitherAlgorithm
                    setAlgorithm(nextAlgo)
                    if (
                      (nextAlgo === 'floyd-steinberg' || nextAlgo === 'atkinson') &&
                      strength > 100
                    ) {
                      setStrength(100)
                    }
                  }}
                >
                  <option value="floyd-steinberg">{copy.algoFloyd}</option>
                  <option value="atkinson">{copy.algoAtkinson}</option>
                  <option value="bayer4">{copy.algoBayer4}</option>
                  <option value="bayer8">{copy.algoBayer8}</option>
                  <option value="none">{copy.algoNone}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.pixelSizeLabel(pixelSize)}>
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={pixelSize}
                  onChange={(e) => setPixelSize(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              {algorithm !== 'none' && (
                <ToolField label={copy.strengthLabel(effectiveStrength)}>
                  <input
                    type="range"
                    min={20}
                    max={isErrorDiffusion ? 100 : 150}
                    value={effectiveStrength}
                    onChange={(e) => setStrength(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}

              <ToolField label={copy.contrastLabel(contrast)}>
                <input
                  type="range"
                  min={60}
                  max={170}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolButton
                variant="primary"
                className="w-full"
                onClick={handleDownload}
                disabled={!image}
              >
                <Download className="h-4 w-4" />
                <span>{copy.download}</span>
              </ToolButton>
            </div>
          </ToolPanel>
        </div>

        <div className={image ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            title={image ? copy.previewTitle(dims.w, dims.h) : copy.controlsTitle}
          >
            {image ? (
              <CheckerboardStage className="min-h-[340px]">
                <canvas
                  ref={canvasRef}
                  className="max-h-[600px] max-w-full shadow-sm"
                  style={{ imageRendering: 'pixelated' }}
                />
              </CheckerboardStage>
            ) : (
              <ImageDropzone onFiles={handleFiles} />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
