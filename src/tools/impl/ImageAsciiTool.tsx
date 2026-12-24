import { Download } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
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

  const handleExportPng = async () => {
    if (!art || !image) return
    const fontSize = 12
    const charW = 7.4
    const lineH = 14
    const rows = art.coloredRows.length
    const cols = art.coloredRows[0]?.length ?? 1
    const c = document.createElement('canvas')
    c.width = Math.ceil(cols * charW + 32)
    c.height = Math.ceil(rows * lineH + 32)
    const ctx = c.getContext('2d')
    if (!ctx) return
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
    const blob = await canvasToBlob(c, 'image/png', 1)
    const baseName = image.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(blob, `${baseName}-ascii.png`)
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

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className={image ? '' : 'order-2 lg:order-1'}>
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
            <div className="space-y-3.5">
              <ToolField label={copy.modeLabel}>
                <ToolSelect
                  value={mode}
                  onChange={(e) => setMode(e.target.value as AsciiCharsetMode)}
                >
                  <option value="standard">{copy.modeStandard}</option>
                  <option value="dense">{copy.modeDense}</option>
                  <option value="blocks">{copy.modeBlocks}</option>
                  <option value="braille">{copy.modeBraille}</option>
                </ToolSelect>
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
                  disabled={!image || !art}
                  onClick={() =>
                    image &&
                    art &&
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
                  disabled={!image || !art}
                >
                  <Download className="h-4 w-4" />
                  <span>{copy.downloadPng}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>
        </div>

        <div className={image ? '' : 'order-1 lg:order-2'}>
          <ToolPanel
            title={copy.outputTitle}
            actions={image && art ? <CopyButton value={art.text} /> : undefined}
          >
            {image && art ? (
              <div
                className="max-h-[600px] overflow-auto border border-[var(--pt-border)] p-4"
                style={{
                  backgroundColor: invert ? '#0b1016' : '#faf6ec',
                  color: invert ? '#5eead4' : '#18181b',
                  borderRadius: 'var(--pt-radius-input)',
                }}
              >
                {!colored ? (
                  <pre className="pt-mono text-[0.75rem] leading-[1.1] tracking-tight sm:text-[0.75rem]">
                    {art.text}
                  </pre>
                ) : (
                  <pre className="pt-mono text-[0.75rem] leading-[1.1] tracking-tight sm:text-[0.75rem]">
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
            ) : (
              <ImageDropzone onFiles={handleFiles} />
            )}
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
