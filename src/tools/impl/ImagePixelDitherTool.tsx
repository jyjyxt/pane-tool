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
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import {
  DITHER_PALETTES,
  renderPixelDither,
} from '#/tools/image/pixelLabUtils'
import type { DitherAlgorithm } from '#/tools/image/pixelLabUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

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

  useEffect(() => {
    if (!image || !canvasRef.current) return
    const rendered = renderPixelDither(image.element, {
      pixelSize,
      algorithm,
      paletteHex: activePalette.colors,
      strength: strength / 100,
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
  }, [image, pixelSize, algorithm, activePalette, strength, contrast])

  const handleDownload = async () => {
    if (!canvasRef.current || !image) return
    const blob = await canvasToBlob(canvasRef.current, 'image/png', 1)
    downloadBlob(
      blob,
      replaceExtension(`${image.name.replace(/\.[^/.]+$/, '')}-dither-${paletteId}`, 'png'),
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
        }}
      />

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
          {error}
        </div>
      )}

      {image && (
        <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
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
                  onChange={(e) => setAlgorithm(e.target.value as DitherAlgorithm)}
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
                <ToolField label={copy.strengthLabel(strength)}>
                  <input
                    type="range"
                    min={20}
                    max={150}
                    value={strength}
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

              <ToolButton variant="primary" className="w-full" onClick={handleDownload}>
                <Download className="h-4 w-4" />
                <span>{copy.download}</span>
              </ToolButton>
            </div>
          </ToolPanel>

          <ToolPanel title={copy.previewTitle(dims.w, dims.h)}>
            <CheckerboardStage className="min-h-[340px]">
              <canvas
                ref={canvasRef}
                className="max-h-[600px] max-w-full shadow-sm"
                style={{ imageRendering: 'pixelated' }}
              />
            </CheckerboardStage>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
