import { Pipette, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'
import type { MouseEvent as ReactMouseEvent } from 'react'

interface Swatch {
  hex: string
  r: number
  g: number
  b: number
  hsl: string
  pct: number
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`
}

function rgbToHslStr(r: number, g: number, b: number): string {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h /= 6
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`
}

function extractPalette(img: HTMLImageElement, k: number): Swatch[] {
  const maxDim = 96
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)

  const pixels: Array<[number, number, number]> = []
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    pixels.push([data[i], data[i + 1], data[i + 2]])
  }
  if (pixels.length === 0) return []

  // Deterministic spread initialization
  const centroids: Array<[number, number, number]> = []
  const step = Math.max(1, Math.floor(pixels.length / k))
  for (let i = 0; i < k; i++) {
    const p = pixels[Math.min(pixels.length - 1, i * step)]
    centroids.push([p[0], p[1], p[2]])
  }

  let counts = new Array<number>(k).fill(0)
  for (let iter = 0; iter < 8; iter++) {
    const sums = Array.from({ length: k }, () => [0, 0, 0])
    counts = new Array<number>(k).fill(0)
    for (const [r, g, b] of pixels) {
      let bestIdx = 0
      let bestDist = Infinity
      for (let c = 0; c < k; c++) {
        const dr = r - centroids[c][0]
        const dg = g - centroids[c][1]
        const db = b - centroids[c][2]
        const dist = dr * dr + dg * dg + db * db
        if (dist < bestDist) {
          bestDist = dist
          bestIdx = c
        }
      }
      sums[bestIdx][0] += r
      sums[bestIdx][1] += g
      sums[bestIdx][2] += b
      counts[bestIdx]++
    }
    for (let c = 0; c < k; c++) {
      if (counts[c] > 0) {
        centroids[c] = [
          sums[c][0] / counts[c],
          sums[c][1] / counts[c],
          sums[c][2] / counts[c],
        ]
      }
    }
  }

  const total = pixels.length
  const merged = new Map<string, Swatch>()
  for (let idx = 0; idx < centroids.length; idx++) {
    const pct = (counts[idx] / total) * 100
    if (pct <= 0) continue
    const r = Math.max(0, Math.min(255, Math.round(centroids[idx][0])))
    const g = Math.max(0, Math.min(255, Math.round(centroids[idx][1])))
    const b = Math.max(0, Math.min(255, Math.round(centroids[idx][2])))
    const hex = rgbToHex(r, g, b)
    const existing = merged.get(hex)
    if (existing) {
      existing.pct += pct
    } else {
      merged.set(hex, {
        hex,
        r,
        g,
        b,
        hsl: rgbToHslStr(r, g, b),
        pct,
      })
    }
  }

  return Array.from(merged.values()).sort((a, b) => b.pct - a.pct)
}

interface ImagePaletteCopy {
  eyedropperEyebrow: string
  eyedropperTitle: string
  canvasAria: string
  eyedropperHint: string
  paletteEyebrow: string
  paletteTitle: string
  swatchCountTitle: (count: number) => string
  exportEyebrow: string
  exportTitle: string
  snippetFormatLabel: string
  formatCss: string
  formatTailwind: string
  formatJson: string
}

const IMAGE_PALETTE_COPY: Record<LocaleId, ImagePaletteCopy> = {
  en: {
    eyedropperEyebrow: 'Pixel Eyedropper',
    eyedropperTitle: 'Click Anywhere to Sample Color',
    canvasAria: 'Interactive image canvas for color sampling',
    eyedropperHint:
      'Click any pixel on the image above to inspect exact HEX, RGB, and HSL values.',
    paletteEyebrow: 'Dominant Colors',
    paletteTitle: 'Extracted Palette',
    swatchCountTitle: (count) => `Extract ${count} colors`,
    exportEyebrow: 'Export',
    exportTitle: 'Code Tokens',
    snippetFormatLabel: 'Snippet Format',
    formatCss: 'CSS Vars',
    formatTailwind: 'Tailwind',
    formatJson: 'JSON',
  },
  'zh-CN': {
    eyedropperEyebrow: '像素吸管',
    eyedropperTitle: '点击图片任意位置吸取颜色',
    canvasAria: '用于取色的交互式图片画布',
    eyedropperHint:
      '点击上方图片中的任意像素，即可查看精确的 HEX、RGB 与 HSL 色值。',
    paletteEyebrow: '主色调分析',
    paletteTitle: '提取的配色方案',
    swatchCountTitle: (count) => `提取 ${count} 种颜色`,
    exportEyebrow: '导出',
    exportTitle: '配色代码片段',
    snippetFormatLabel: '导出格式',
    formatCss: 'CSS 变量',
    formatTailwind: 'Tailwind',
    formatJson: 'JSON',
  },
  ja: {
    eyedropperEyebrow: 'ピクセルスポイト',
    eyedropperTitle: '画像の任意の場所をクリックして色を取得',
    canvasAria: '色を取得するためのインタラクティブ画像キャンバス',
    eyedropperHint:
      '上の画像の任意のピクセルをクリックすると、正確な HEX・RGB・HSL 値を確認できます。',
    paletteEyebrow: '主要カラー',
    paletteTitle: '抽出されたパレット',
    swatchCountTitle: (count) => `${count} 色を抽出`,
    exportEyebrow: 'エクスポート',
    exportTitle: 'コードトークン',
    snippetFormatLabel: '出力形式',
    formatCss: 'CSS 変数',
    formatTailwind: 'Tailwind',
    formatJson: 'JSON',
  },
}

export function ImagePaletteTool() {
  const copy = useLocalizedCopy(IMAGE_PALETTE_COPY)
  const [source, setSource] = useState<LoadedImage | null>(null)
  const [swatchCount, setSwatchCount] = useState(6)
  const [palette, setPalette] = useState<Swatch[]>([])
  const [picked, setPicked] = useState<{
    hex: string
    rgb: string
    hsl: string
    x: number
    y: number
  } | null>(null)
  const [exportFormat, setExportFormat] = useState<'css' | 'tailwind' | 'json'>('css')

  const canvasRef = useRef<HTMLCanvasElement>(null)

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const loaded = await loadImageFromFile(file)
    setSource((prev) => {
      revokeLoadedImage(prev)
      return loaded
    })
    setPicked(null)
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(source)
  }, [source])

  useEffect(() => {
    if (!source) {
      setPalette([])
      return
    }
    setPalette(extractPalette(source.element, swatchCount))
    const canvas = canvasRef.current
    if (canvas) {
      canvas.width = source.width
      canvas.height = source.height
      const ctx = canvas.getContext('2d')!
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(source.element, 0, 0)
    }
  }, [source, swatchCount])

  const samplePixel = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = Math.max(
      0,
      Math.min(canvas.width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width)),
    )
    const y = Math.max(
      0,
      Math.min(canvas.height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height)),
    )
    const ctx = canvas.getContext('2d')!
    const [r, g, b] = ctx.getImageData(x, y, 1, 1).data
    setPicked({
      hex: rgbToHex(r, g, b),
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: rgbToHslStr(r, g, b),
      x,
      y,
    })
  }

  const exportedCode = useMemo(() => {
    if (palette.length === 0) return ''
    if (exportFormat === 'css') {
      return `:root {\n${palette.map((s, i) => `  --palette-${i + 1}: ${s.hex}; /* ${s.pct.toFixed(1)}% */`).join('\n')}\n}`
    }
    if (exportFormat === 'tailwind') {
      return `colors: {\n  extracted: {\n${palette.map((s, i) => `    ${(i + 1) * 100}: '${s.hex}',`).join('\n')}\n  }\n}`
    }
    return JSON.stringify(
      palette.map((s) => ({
        hex: s.hex,
        rgb: `rgb(${s.r}, ${s.g}, ${s.b})`,
        hsl: s.hsl,
        share: `${s.pct.toFixed(1)}%`,
      })),
      null,
      2,
    )
  }, [palette, exportFormat])

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(source),
    sampleUrl: '/demo/tools/upscaler-kingfisher.webp',
  })

  const demoSwatches = [
    '#1D3557',
    '#457B9D',
    '#E63946',
    '#F4A261',
    '#2A9D8F',
    '#264653',
    '#E9C46A',
    '#A8DADC',
    '#6D597A',
    '#B56576',
  ].slice(0, swatchCount)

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
            <Pipette className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Color Palette Extractor Deck */}
      {!source && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Spectrum & Eyedropper Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Pipette className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.eyedropperEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {swatchCount} SWATCHES
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-[var(--pt-border)] bg-[#14171f] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex flex-1 gap-1.5 overflow-hidden rounded">
                  {demoSwatches.map((hex) => (
                    <div
                      key={hex}
                      className="flex min-w-0 flex-1 flex-col items-center justify-end pb-2 transition-all"
                      style={{ backgroundColor: hex }}
                    >
                      {swatchCount <= 6 && (
                        <span className="max-w-full truncate rounded bg-black/60 px-0.5 py-0.5 pt-mono text-[0.75rem] leading-none font-bold tracking-tighter text-white">
                          {hex}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2 pt-mono text-[0.75rem] text-white/70">
                  <span>HEX · RGB · HSL</span>
                  <span className="truncate text-[var(--pt-accent)]">
                    {stage.stageCopy.dropOrPasteHint}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">K-MEANS + PIXEL EYEDROPPER</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Pipette className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {swatchCount} → {exportFormat}
              </span>
            </div>

            {/* RIGHT CARD — Extraction & Token Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.paletteTitle}
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {[5, 6, 8, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSwatchCount(n)}
                      className={`cursor-pointer border py-2 pt-mono text-xs font-bold transition-all ${
                        swatchCount === n
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <ToolField label={copy.snippetFormatLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['css', copy.formatCss],
                      ['tailwind', copy.formatTailwind],
                      ['json', copy.formatJson],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setExportFormat(id)}
                      className={`cursor-pointer border px-2 py-2 text-center text-xs font-semibold transition-all ${
                        exportFormat === id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </ToolField>

              <div
                className="overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 pt-mono text-xs text-[var(--pt-ink-muted)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {exportFormat === 'css'
                  ? `:root { --palette-1: #1D3557; /* …${swatchCount} vars */ }`
                  : exportFormat === 'tailwind'
                    ? `colors: { extracted: { 100: '#1D3557', … } }`
                    : `[{ "hex": "#1D3557", "share": "32.4%" }, …]`}
              </div>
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
              <Pipette className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="grid grid-cols-4 gap-1.5">
              {[5, 6, 8, 10].map((n) => (
                <ToolButton
                  key={n}
                  size="sm"
                  variant={swatchCount === n ? 'primary' : 'secondary'}
                  onClick={() => setSwatchCount(n)}
                >
                  {n}
                </ToolButton>
              ))}
            </div>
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
              disabled={stage.loadingSample}
              onClick={() => void stage.loadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {stage.loadingSample
                  ? stage.stageCopy.generating
                  : stage.stageCopy.loadSample}
              </span>
            </ToolButton>
          </div>
        </div>
      )}

      {/* STATE 2: ACTIVE — Image Loaded Palette & Eyedropper Workspace */}
      {source && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            sampleUrl="/demo/tools/upscaler-kingfisher.webp"
            currentImage={source}
            onClear={() => {
              setSource((prev) => {
                revokeLoadedImage(prev)
                return null
              })
            }}
          />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
            <ToolPanel
              eyebrow={copy.eyedropperEyebrow}
              title={copy.eyedropperTitle}
              actions={
                picked && (
                  <div className="flex items-center gap-2">
                    <span
                      className="h-5 w-5 border border-[var(--pt-border)]"
                      style={{ backgroundColor: picked.hex }}
                    />
                    <ToolBadge tone="accent">{picked.hex}</ToolBadge>
                  </div>
                )
              }
            >
              <CheckerboardStage className="min-h-[340px]">
                <canvas
                  ref={canvasRef}
                  onClick={samplePixel}
                  aria-label={copy.canvasAria}
                  className="max-h-[54svh] max-w-full cursor-crosshair object-contain"
                />
              </CheckerboardStage>

            {picked ? (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  ['HEX', picked.hex],
                  ['RGB', picked.rgb],
                  ['HSL', picked.hsl],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="pt-row-card flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="pt-label">
                        {label} ({picked.x}, {picked.y})
                      </div>
                      <div className="truncate pt-mono text-xs font-bold">{val}</div>
                    </div>
                    <CopyButton value={val} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 flex items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <Pipette className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                <span>{copy.eyedropperHint}</span>
              </div>
            )}
          </ToolPanel>

          <div className="space-y-4">
            <ToolPanel
              eyebrow={copy.paletteEyebrow}
              title={copy.paletteTitle}
              actions={
                <div className="flex items-center gap-1.5">
                  {[5, 6, 8, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      data-active={swatchCount === n}
                      onClick={() => setSwatchCount(n)}
                      title={copy.swatchCountTitle(n)}
                      aria-label={copy.swatchCountTitle(n)}
                      className="pt-tab cursor-pointer px-2 py-0.5 text-xs"
                    >
                      {n}
                    </button>
                  ))}
                </div>
              }
            >
              {/* Proportional Color Strip */}
              <div className="mb-3 flex h-7 w-full overflow-hidden border border-[var(--pt-border)]">
                {palette.map((s) => (
                  <div
                    key={s.hex}
                    title={`${s.hex} (${s.pct.toFixed(1)}%)`}
                    style={{ backgroundColor: s.hex, width: `${s.pct}%` }}
                  />
                ))}
              </div>

              <div className="space-y-2">
                {palette.map((s) => (
                  <div
                    key={s.hex}
                    className="pt-row-card flex items-center justify-between gap-2.5 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-8 w-8 shrink-0 border border-[var(--pt-border)]"
                        style={{ backgroundColor: s.hex }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                            {s.hex}
                          </span>
                          <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {s.pct.toFixed(1)}%
                          </span>
                        </div>
                        <div className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          rgb({s.r}, {s.g}, {s.b})
                        </div>
                      </div>
                    </div>
                    <CopyButton value={s.hex} />
                  </div>
                ))}
              </div>
            </ToolPanel>

            <ToolPanel eyebrow={copy.exportEyebrow} title={copy.exportTitle}>
              <div className="space-y-3">
                <ToolField label={copy.snippetFormatLabel}>
                  <div className="flex gap-1.5">
                    {(
                      [
                        ['css', copy.formatCss],
                        ['tailwind', copy.formatTailwind],
                        ['json', copy.formatJson],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        data-active={exportFormat === id}
                        onClick={() => setExportFormat(id)}
                        className="pt-tab flex-1 cursor-pointer px-2.5 py-1 text-xs"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </ToolField>
                <CodeOutput value={exportedCode} className="max-h-52 overflow-y-auto" />
              </div>
            </ToolPanel>
          </div>
        </div>
        </>
      )}
    </div>
  )
}
