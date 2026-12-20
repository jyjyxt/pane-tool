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
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { renderImageToAscii } from '#/tools/image/pixelLabUtils'
import type { AsciiCharsetMode } from '#/tools/image/pixelLabUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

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
    return renderImageToAscii(image.element, {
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
    downloadBlob(blob, replaceExtension(`${image.name.replace(/\.[^/.]+$/, '')}-ascii`, 'png'))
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

      {image && art && (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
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
                  onClick={() =>
                    downloadBlob(
                      new Blob([art.text], { type: 'text/plain;charset=utf-8' }),
                      `${image.name.replace(/\.[^/.]+$/, '')}-ascii.txt`,
                    )
                  }
                >
                  <Download className="h-4 w-4" />
                  <span>{copy.downloadTxt}</span>
                </ToolButton>
                <ToolButton variant="primary" className="w-full" onClick={handleExportPng}>
                  <Download className="h-4 w-4" />
                  <span>{copy.downloadPng}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            title={copy.outputTitle}
            actions={<CopyButton value={art.text} />}
          >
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
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
