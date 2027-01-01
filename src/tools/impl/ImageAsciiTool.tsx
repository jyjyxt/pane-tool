import { Download, Sparkles, Terminal, Upload } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { renderImageToAscii, rgbTupleToHex } from '#/tools/image/pixelLabUtils'
import type { AsciiCharsetMode } from '#/tools/image/pixelLabUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'
import { ShareToXButton } from '#/tools/social/ShareToXButton'

const ALPHA_TRANSPARENT_CUTOFF = 16

function applyContrast(v: number, factor: number): number {
  return Math.max(0, Math.min(255, (v - 128) * factor + 128))
}

function renderTransparentAwareAscii(
  source: HTMLImageElement,
  options: {
    columns: number
    mode: AsciiCharsetMode
    invert: boolean
    contrast: number
    threshold: number
  },
): { text: string; coloredRows: Array<Array<{ ch: string; color: string }>> } {
  const srcW = source.naturalWidth || source.width || 1
  const srcH = source.naturalHeight || source.height || 1
  const cols = Math.max(20, Math.min(200, Math.round(options.columns)))
  const aspect = srcH / Math.max(1, srcW)
  const contrastFactor = Number.isFinite(options.contrast) ? options.contrast / 100 : 1

  const isBraille = options.mode === 'braille'
  const rows = isBraille
    ? Math.max(8, Math.round(cols * aspect * 0.5))
    : Math.max(10, Math.round(cols * aspect * 0.5))
  const sampleW = isBraille ? cols * 2 : cols
  const sampleH = isBraille ? rows * 4 : rows

  const c = document.createElement('canvas')
  c.width = sampleW
  c.height = sampleH
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return { text: '', coloredRows: [] }
  ctx.drawImage(source, 0, 0, sampleW, sampleH)
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH)

  let hasTransparency = false
  let opaqueCount = 0
  let opaqueLumSum = 0
  let minOpaqueLum = 255
  let maxOpaqueLum = 0

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 250) hasTransparency = true
    if (a >= ALPHA_TRANSPARENT_CUTOFF) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      opaqueCount++
      opaqueLumSum += lum
      if (lum < minOpaqueLum) minOpaqueLum = lum
      if (lum > maxOpaqueLum) maxOpaqueLum = lum
    }
  }

  // Opaque images use the shared renderer directly with identical behavior
  if (!hasTransparency) {
    return renderImageToAscii(source, options)
  }

  const avgOpaqueLum = opaqueCount > 0 ? opaqueLumSum / opaqueCount : 128
  // Keep monochrome dark-on-transparent logos visible in dark mode and light-on-transparent visible in light mode
  const invertOpaque =
    opaqueCount > 0 &&
    ((options.invert && avgOpaqueLum < 56 && maxOpaqueLum < 96) ||
      (!options.invert && avgOpaqueLum > 200 && minOpaqueLum > 160))
  const matte = options.invert ? 0 : 255
  const matteHex = options.invert ? '#0b1016' : '#faf6ec'

  const sampleVisiblePixel = (idx: number) => {
    const a = data[idx + 3]
    const af = a / 255
    const er = invertOpaque ? 255 - data[idx] : data[idx]
    const eg = invertOpaque ? 255 - data[idx + 1] : data[idx + 1]
    const eb = invertOpaque ? 255 - data[idx + 2] : data[idx + 2]
    const pr = applyContrast(er * af + matte * (1 - af), contrastFactor)
    const pg = applyContrast(eg * af + matte * (1 - af), contrastFactor)
    const pb = applyContrast(eb * af + matte * (1 - af), contrastFactor)
    return { pr, pg, pb, lum: 0.299 * pr + 0.587 * pg + 0.114 * pb }
  }

  if (options.mode === 'braille') {
    const thr = options.threshold
    const bitMap = [
      [0x01, 0x08],
      [0x02, 0x10],
      [0x04, 0x20],
      [0x40, 0x80],
    ]
    const lines: string[] = []
    const coloredRows: Array<Array<{ ch: string; color: string }>> = []

    for (let r = 0; r < rows; r++) {
      let line = ''
      const rowCells: Array<{ ch: string; color: string }> = []
      for (let col = 0; col < cols; col++) {
        let bits = 0
        let sr = 0
        let sg = 0
        let sb = 0
        let visibleCount = 0
        for (let dy = 0; dy < 4; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const idx = ((r * 4 + dy) * sampleW + (col * 2 + dx)) * 4
            if (data[idx + 3] < ALPHA_TRANSPARENT_CUTOFF) continue
            const { pr, pg, pb, lum } = sampleVisiblePixel(idx)
            const active = options.invert ? lum >= thr : lum < thr
            if (active) bits |= bitMap[dy][dx]
            sr += pr
            sg += pg
            sb += pb
            visibleCount++
          }
        }
        const ch = String.fromCharCode(0x2800 + bits)
        line += ch
        rowCells.push({
          ch,
          color:
            visibleCount > 0
              ? rgbTupleToHex(sr / visibleCount, sg / visibleCount, sb / visibleCount)
              : matteHex,
        })
      }
      lines.push(line)
      coloredRows.push(rowCells)
    }

    return { text: lines.join('\n'), coloredRows }
  }

  const ramps: Record<Exclude<AsciiCharsetMode, 'braille'>, string> = {
    standard: '@%#*+=-:. ',
    dense: '$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,"^`\'. ',
    blocks: '█▓▒░ ',
  }
  const ramp = ramps[options.mode]
  const lines: string[] = []
  const coloredRows: Array<Array<{ ch: string; color: string }>> = []

  for (let y = 0; y < rows; y++) {
    let line = ''
    const rowCells: Array<{ ch: string; color: string }> = []
    for (let x = 0; x < cols; x++) {
      const idx = (y * cols + x) * 4
      if (data[idx + 3] < ALPHA_TRANSPARENT_CUTOFF) {
        line += ' '
        rowCells.push({ ch: ' ', color: matteHex })
        continue
      }
      const { pr, pg, pb, lum } = sampleVisiblePixel(idx)
      const norm = options.invert ? 1 - lum / 255 : lum / 255
      const charIdx = Math.min(ramp.length - 1, Math.max(0, Math.floor(norm * ramp.length)))
      const ch = ramp[charIdx]
      line += ch
      rowCells.push({ ch, color: rgbTupleToHex(pr, pg, pb) })
    }
    lines.push(line)
    coloredRows.push(rowCells)
  }

  return { text: lines.join('\n'), coloredRows }
}

interface AsciiCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  modeLabel: string
  modeStandard: string
  modeDense: string
  modeBlocks: string
  modeBraille: string
  columnsLabel: (c: number) => string
  contrastLabel: (v: number) => string
  thresholdLabel: (v: number) => string
  invertLabel: string
  coloredLabel: string
  downloadTxt: string
  downloadPng: string
  outputTitle: string
}

const COPY: Record<LocaleId, AsciiCopy> = {
  en: {
    loadError: 'Unable to load image',
    controlsEyebrow: 'Text Art Renderer',
    controlsTitle: 'ASCII & Braille Converter',
    modeLabel: 'Character Set',
    modeStandard: 'Classic ASCII (@%#*+=-:. )',
    modeDense: 'High-Detail 70-Char ASCII',
    modeBlocks: 'Unicode Shade Blocks (█▓▒░)',
    modeBraille: 'Unicode Braille Dots (⣿ — 2×4 Subpixel)',
    columnsLabel: (c) => `Character Width (${c} cols)`,
    contrastLabel: (v) => `Contrast (${v}%)`,
    thresholdLabel: (v) => `Braille Dot Threshold (${v})`,
    invertLabel: 'Invert Luminance (Dark Terminal)',
    coloredLabel: 'Colorized Preview',
    downloadTxt: 'Download .txt',
    downloadPng: 'Export PNG Snapshot',
    outputTitle: 'Generated Character Art',
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: '字符画生成器',
    controlsTitle: '图片转 ASCII 与盲文字符画',
    modeLabel: '字符集风格',
    modeStandard: '经典 ASCII（@%#*+=-:. ）',
    modeDense: '高细腻 70 阶 ASCII',
    modeBlocks: 'Unicode 灰度方块（█▓▒░）',
    modeBraille: '高分辨率盲文点阵（⣿ · 2×4 子像素）',
    columnsLabel: (c) => `每行字符宽度（${c} 列）`,
    contrastLabel: (v) => `对比度（${v}%）`,
    thresholdLabel: (v) => `盲文点阵阈值（${v}）`,
    invertLabel: '反转明暗（适配深色终端背景）',
    coloredLabel: '彩色字符渲染',
    downloadTxt: '下载 .txt',
    downloadPng: '导出字符画 PNG',
    outputTitle: '字符画实时预览',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: 'アスキーアート変換',
    controlsTitle: 'ASCII・点字アート生成',
    modeLabel: '文字セット',
    modeStandard: 'クラシック ASCII（@%#*+=-:. ）',
    modeDense: '高精細 70段階 ASCII',
    modeBlocks: 'Unicode ブロック（█▓▒░）',
    modeBraille: 'Unicode 点字（⣿ · 高解像度）',
    columnsLabel: (c) => `横文字数（${c} 列）`,
    contrastLabel: (v) => `コントラスト（${v}%）`,
    thresholdLabel: (v) => `点字しきい値（${v}）`,
    invertLabel: '明暗反転（ダーク背景向け）',
    coloredLabel: 'カラー表示',
    downloadTxt: '.txt を保存',
    downloadPng: 'PNG画像で保存',
    outputTitle: '生成されたテキストアート',
  },
}

const ASCII_PREVIEW_SAMPLES: Record<AsciiCharsetMode, readonly string[]> = {
  standard: [
    ' .:-=+*#%@@    .::.',
    '   .:=+*#%@   .+##+.',
    '      .-+*#   .*##*.',
    '   ..:-+*#%@@#*+=-:.',
    '.:-=+*#%@@@@@@@@@@#+',
    '@@@@@@@@@@@@@@@@@@@@',
  ],
  dense: [
    ' .,:;i1tfLCG08@   ()',
    '   .,:;i1tfLCG0  (@@)',
    '      .:;i1tfLC  `OO`',
    '  ..,:;1tfLCG8@8Gft1',
    '.,:;i1tfLCG08@@@@@@8',
    '$$$$$$$$$$$$$$$$$$$$',
  ],
  blocks: [
    ' ░░▒▒▓▓████   ░░▒▒░ ',
    '   ░▒▒▓▓███  ░▒▓▓▓▒░',
    '     ░▒▓▓██   ░▒▒▒░ ',
    '  ░░▒▓▓█████▓▓▒░░   ',
    '░▒▒▓▓████████████▓▓▒',
    '████████████████████',
  ],
  braille: [
    '⠀⠀⣀⣤⣶⣾⣿⣿⣿⣷⠀⠀⢀⣴⣾⣦⡀',
    '⠀⠀⠀⢀⣤⣶⣾⣿⣿⣿⠀⠀⢸⣿⣿⣿⡇',
    '⠀⠀⠀⠀⠀⣀⣤⣶⣾⣿⠀⠀⠈⠻⠿⠟⠁',
    '⠀⢀⣀⣤⣶⣾⣿⣿⣿⣿⣿⣷⣶⣤⣀⠀⠀',
    '⣤⣾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣶',
    '⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿',
  ],
}

const PREVIEW_ROW_COLORS = [
  '#38bdf8',
  '#818cf8',
  '#f472b6',
  '#fb923c',
  '#34d399',
  '#2dd4bf',
] as const

const WIDTH_PRESETS = [60, 90, 120, 150] as const

export function ImageAsciiTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<AsciiCharsetMode>('standard')
  const [columns, setColumns] = useState(90)
  const [contrast, setContrast] = useState(115)
  const [threshold, setThreshold] = useState(128)
  const [invert, setInvert] = useState(true)
  const [colored, setColored] = useState(false)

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

  const art = useMemo(() => {
    if (!image) return null
    return renderTransparentAwareAscii(image.element, {
      columns,
      mode,
      invert,
      contrast,
      threshold,
    })
  }, [image, columns, mode, invert, contrast, threshold])

  const buildAsciiPngBlob = async (): Promise<Blob | null> => {
    if (!art || !image) return null
    const fontSize = 12
    const charW = 7.4
    const lineH = 14
    const rows = art.coloredRows.length
    const cols = art.coloredRows[0]?.length ?? 1
    const c = document.createElement('canvas')
    c.width = Math.ceil(cols * charW + 32)
    c.height = Math.ceil(rows * lineH + 32)
    const ctx = c.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = invert ? '#0b1016' : '#faf6ec'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.textBaseline = 'top'

    for (let y = 0; y < rows; y++) {
      const row = art.coloredRows[y]
      if (!colored) {
        ctx.fillStyle = invert ? '#5eead4' : '#18181b'
        ctx.fillText(
          row.map((cell) => cell.ch).join(''),
          16,
          16 + y * lineH,
        )
      } else {
        for (let x = 0; x < row.length; x++) {
          ctx.fillStyle = row[x].color
          ctx.fillText(row[x].ch, 16 + x * charW, 16 + y * lineH)
        }
      }
    }
    return canvasToBlob(c, 'image/png', 1)
  }

  const handleExportPng = async () => {
    if (!image) return
    const blob = await buildAsciiPngBlob()
    if (!blob) return
    const baseName = image.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(blob, `${baseName}-ascii.png`)
  }

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
    sampleUrl: '/qr-gallery/cyber-cat.jpg',
  })

  const modeOptions: ReadonlyArray<{ id: AsciiCharsetMode; label: string }> = [
    { id: 'standard', label: copy.modeStandard },
    { id: 'dense', label: copy.modeDense },
    { id: 'blocks', label: copy.modeBlocks },
    { id: 'braille', label: copy.modeBraille },
  ]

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
            <Terminal className="h-8 w-8" />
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

      {/* STATE 1: EMPTY — ASCII & Braille Terminal Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Character Art Viewfinder */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Terminal className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.controlsEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {mode} · {columns}C
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] p-4 transition-colors duration-200"
                style={{
                  borderRadius: 'var(--pt-radius-input)',
                  backgroundColor: invert ? '#0b1016' : '#faf6ec',
                  color: invert ? '#5eead4' : '#18181b',
                }}
              >
                <pre className="pt-mono text-xs leading-[1.2] tracking-wider select-none">
                  {ASCII_PREVIEW_SAMPLES[mode].map((line, idx) => (
                    <div
                      key={idx}
                      style={
                        colored
                          ? { color: PREVIEW_ROW_COLORS[idx % PREVIEW_ROW_COLORS.length] }
                          : undefined
                      }
                    >
                      {line}
                    </div>
                  ))}
                </pre>
                <span className="pointer-events-none absolute bottom-2.5 rounded-full bg-black/65 px-3 py-1 pt-mono text-[0.75rem] font-semibold text-white backdrop-blur-xs">
                  {stage.stageCopy.dropOrPasteHint}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>TXT · PNG · BRAILLE</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Terminal className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {mode.toUpperCase()} · {columns}C
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Charset & Width Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.modeLabel}
                </span>
                <div className="grid grid-cols-1 gap-1.5">
                  {modeOptions.map((opt) => {
                    const active = mode === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMode(opt.id)}
                        className={`cursor-pointer border px-2.5 py-1.5 text-left text-xs font-semibold transition-all ${
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.columnsLabel(columns)}
                </span>
                <div className="flex gap-1.5">
                  {WIDTH_PRESETS.map((cols) => {
                    const active = columns === cols
                    return (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => setColumns(cols)}
                        className={`flex-1 cursor-pointer border py-1 text-center pt-mono text-xs font-semibold transition-all ${
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {cols}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-0.5">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={invert}
                    onChange={(e) => setInvert(e.target.checked)}
                    className="accent-[var(--pt-accent)]"
                  />
                  <span>{copy.invertLabel}</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={colored}
                    onChange={(e) => setColored(e.target.checked)}
                    className="accent-[var(--pt-accent)]"
                  />
                  <span>{copy.coloredLabel}</span>
                </label>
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
              <Terminal className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              {modeOptions.map((opt) => (
                <ToolButton
                  key={opt.id}
                  size="sm"
                  variant={mode === opt.id ? 'primary' : 'secondary'}
                  onClick={() => setMode(opt.id)}
                >
                  {opt.label}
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

      {/* STATE 2: ACTIVE — Image Loaded ASCII Studio */}
      {image && art && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            sampleUrl="/qr-gallery/cyber-cat.jpg"
            currentImage={image}
            onClear={() => {
              revokeLoadedImage(image)
              setImage(null)
            }}
          />

          <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
            <div>
              <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
                <div className="space-y-3.5">
                  <ToolField label={copy.modeLabel}>
                    <div className="grid grid-cols-1 gap-1.5">
                      {modeOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setMode(opt.id)}
                          className={`cursor-pointer border px-2.5 py-1.5 text-left text-xs font-semibold transition-all ${
                            mode === opt.id
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </ToolField>

                  <ToolField label={copy.columnsLabel(columns)}>
                    <input
                      type="range"
                      min={30}
                      max={160}
                      value={columns}
                      onChange={(e) => setColumns(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  <ToolField label={copy.contrastLabel(contrast)}>
                    <input
                      type="range"
                      min={60}
                      max={180}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  {mode === 'braille' && (
                    <ToolField label={copy.thresholdLabel(threshold)}>
                      <input
                        type="range"
                        min={30}
                        max={225}
                        value={threshold}
                        onChange={(e) => setThreshold(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  )}

                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={invert}
                      onChange={(e) => setInvert(e.target.checked)}
                      className="accent-[var(--pt-accent)]"
                    />
                    <span>{copy.invertLabel}</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={colored}
                      onChange={(e) => setColored(e.target.checked)}
                      className="accent-[var(--pt-accent)]"
                    />
                    <span>{copy.coloredLabel}</span>
                  </label>

                  <div className="space-y-2 pt-1">
                    <ToolButton
                      variant="secondary"
                      className="w-full"
                      onClick={() =>
                        downloadBlob(
                          new Blob([art.text], { type: 'text/plain;charset=utf-8' }),
                          `${image.name.replace(/\.[^/.]+$/, '') || 'image'}-ascii.txt`,
                        )
                      }
                    >
                      <Download className="h-4 w-4" />
                      <span>{copy.downloadTxt}</span>
                    </ToolButton>
                    <ToolButton
                      variant="primary"
                      className="w-full"
                      onClick={handleExportPng}
                    >
                      <Download className="h-4 w-4" />
                      <span>{copy.downloadPng}</span>
                    </ToolButton>
                    <ShareToXButton
                      toolId="image-ascii"
                      size="md"
                      className="w-full"
                      getImageBlob={buildAsciiPngBlob}
                    />
                  </div>
                </div>
              </ToolPanel>
            </div>

            <div>
              <ToolPanel
                title={copy.outputTitle}
                actions={<CopyButton value={art.text} />}
              >
                <div
                  className="max-h-[60svh] overflow-auto border border-[var(--pt-border)] p-4"
                  style={{
                    backgroundColor: invert ? '#0b1016' : '#faf6ec',
                    color: invert ? '#5eead4' : '#18181b',
                    borderRadius: 'var(--pt-radius-input)',
                  }}
                >
                  {!colored ? (
                    <pre className="pt-mono text-[0.75rem] leading-[1.1] tracking-tight">
                      {art.text}
                    </pre>
                  ) : (
                    <pre className="pt-mono text-[0.75rem] leading-[1.1] tracking-tight">
                      {art.coloredRows.map((row, ri) => (
                        <div key={ri}>
                          {row.map((cell, ci) => (
                            <span key={ci} style={{ color: cell.color }}>
                              {cell.ch}
                            </span>
                          ))}
                        </div>
                      ))}
                    </pre>
                  )}
                </div>
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
