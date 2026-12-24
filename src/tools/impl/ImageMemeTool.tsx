import { Download } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type MemeStyle = 'classic' | 'modern-top' | 'subtitle'
type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp'

interface MemeCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  styleLabel: string
  styleClassic: string
  styleModernTop: string
  styleSubtitle: string
  topTextLabel: string
  bottomTextLabel: string
  fontSizeLabel: (v: number) => string
  strokeLabel: (v: number) => string
  textColorLabel: string
  strokeColorLabel: string
  uppercaseLabel: string
  formatLabel: string
  download: string
  previewEyebrow: string
  previewTitle: string
}

const COPY: Record<LocaleId, MemeCopy> = {
  en: {
    loadError: 'Unable to load image',
    controlsEyebrow: 'Caption Controls',
    controlsTitle: 'Meme & Caption Maker',
    styleLabel: 'Caption Layout',
    styleClassic: 'Classic Impact (Top & Bottom)',
    styleModernTop: 'Modern Top White Header Bar',
    styleSubtitle: 'Cinema Subtitle Bar',
    topTextLabel: 'Top Text',
    bottomTextLabel: 'Bottom Text',
    fontSizeLabel: (v) => `Font Size (${v}%)`,
    strokeLabel: (v) => `Outline Thickness (${v} px)`,
    textColorLabel: 'Text Fill',
    strokeColorLabel: 'Outline Color',
    uppercaseLabel: 'Force UPPERCASE',
    formatLabel: 'Output Format',
    download: 'Download Meme',
    previewEyebrow: 'Live Preview',
    previewTitle: 'Instant Meme Output',
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: '配字设置',
    controlsTitle: '表情包与配字生成器',
    styleLabel: '排版风格',
    styleClassic: '经典上下白字黑边（Impact）',
    styleModernTop: '顶部留白配字条（现代热梗风）',
    styleSubtitle: '底部电影字幕黑条',
    topTextLabel: '顶部文字',
    bottomTextLabel: '底部文字',
    fontSizeLabel: (v) => `字号比例（${v}%）`,
    strokeLabel: (v) => `描边粗细（${v} px）`,
    textColorLabel: '文字颜色',
    strokeColorLabel: '描边颜色',
    uppercaseLabel: '英文自动全大写',
    formatLabel: '导出格式',
    download: '保存表情包',
    previewEyebrow: '实时预览',
    previewTitle: '配字效果预览',
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: '文字入れ設定',
    controlsTitle: 'ミーム・キャプション作成',
    styleLabel: 'レイアウト',
    styleClassic: 'クラシック上下文字（縁取り）',
    styleModernTop: '上部白帯キャプション',
    styleSubtitle: 'シネマ字幕バー',
    topTextLabel: '上部テキスト',
    bottomTextLabel: '下部テキスト',
    fontSizeLabel: (v) => `文字サイズ（${v}%）`,
    strokeLabel: (v) => `縁取りの太さ（${v} px）`,
    textColorLabel: '文字色',
    strokeColorLabel: '縁取り色',
    uppercaseLabel: '英字を大文字に変換',
    formatLabel: '出力形式',
    download: '画像を保存',
    previewEyebrow: 'プレビュー',
    previewTitle: 'リアルタイム確認',
  },
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    if (!para) {
      lines.push('')
      continue
    }
    let current = ''
    // Handle both CJK (char-by-char) and Latin (word-by-word) wrapping cleanly
    const tokens = para.split(/(\s+)/)
    for (const tok of tokens) {
      const test = current + tok
      if (ctx.measureText(test).width <= maxWidth) {
        current = test
      } else if (current) {
        lines.push(current.trim())
        if (ctx.measureText(tok).width > maxWidth) {
          let buf = ''
          for (const ch of tok) {
            if (ctx.measureText(buf + ch).width > maxWidth && buf) {
              lines.push(buf)
              buf = ch
            } else {
              buf += ch
            }
          }
          current = buf
        } else {
          current = tok.trimStart()
        }
      } else {
        let buf = ''
        for (const ch of tok) {
          if (ctx.measureText(buf + ch).width > maxWidth && buf) {
            lines.push(buf)
            buf = ch
          } else {
            buf += ch
          }
        }
        current = buf
      }
    }
    if (current.trim()) lines.push(current.trim())
  }
  return lines
}

export function ImageMemeTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [style, setStyle] = useState<MemeStyle>('classic')
  const [topText, setTopText] = useState('')
  const [bottomText, setBottomText] = useState('')
  const [fontScale, setFontScale] = useState(100)
  const [strokeWidth, setStrokeWidth] = useState(6)
  const [textColor, setTextColor] = useState('#ffffff')
  const [strokeColor, setStrokeColor] = useState('#000000')
  const [uppercase, setUppercase] = useState(false)
  const [format, setFormat] = useState<ExportFormat>('image/png')

  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    return () => revokeLoadedImage(image)
  }, [image])

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (!files[0]) return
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
    const canvas = canvasRef.current
    if (!canvas || !image) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = image.width
    const h = image.height
    const baseFontPx = Math.max(18, Math.round((w * 0.075 * fontScale) / 100))
    const lineH = Math.round(baseFontPx * 1.2)
    const fmtText = (s: string) => (uppercase ? s.toUpperCase() : s)

    const topStr = fmtText(topText.trim())
    const botStr = fmtText(bottomText.trim())

    const maxTextW = w * 0.92

    if (style === 'modern-top') {
      const modernFont = `800 ${baseFontPx}px system-ui, -apple-system, "PingFang SC", sans-serif`
      ctx.font = modernFont
      const topLines = topStr ? wrapTextLines(ctx, topStr, maxTextW) : []
      const headerH = topLines.length > 0 ? topLines.length * lineH + Math.round(baseFontPx * 0.9) : 0
      canvas.width = w
      canvas.height = h + headerH
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, headerH)
      ctx.drawImage(image.element, 0, headerH, w, h)

      ctx.font = modernFont
      ctx.fillStyle = '#111827'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      topLines.forEach((line, i) => {
        const y = Math.round(baseFontPx * 0.45 + lineH * (i + 0.5))
        ctx.fillText(line, w / 2, y)
      })
      return
    }

    canvas.width = w
    canvas.height = h
    ctx.drawImage(image.element, 0, 0, w, h)

    if (style === 'subtitle') {
      const subtitleFont = `600 ${Math.round(baseFontPx * 0.78)}px system-ui, "PingFang SC", sans-serif`
      ctx.font = subtitleFont
      const lines = botStr ? wrapTextLines(ctx, botStr, maxTextW) : []
      if (lines.length > 0) {
        const padY = Math.round(baseFontPx * 0.35)
        const barH = lines.length * lineH + padY * 2
        ctx.fillStyle = 'rgba(0, 0, 0, 0.72)'
        ctx.fillRect(0, h - barH, w, barH)
        ctx.font = subtitleFont
        ctx.fillStyle = textColor
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        lines.forEach((line, i) => {
          ctx.fillText(line, w / 2, h - barH + padY + lineH * (i + 0.5))
        })
      }
      return
    }

    // Classic Impact top & bottom
    ctx.font = `900 ${baseFontPx}px Impact, "Arial Black", "PingFang SC", sans-serif`
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.miterLimit = 2
    ctx.strokeStyle = strokeColor
    ctx.lineWidth = Math.max(0, (strokeWidth * baseFontPx) / 48)
    ctx.fillStyle = textColor

    if (topStr) {
      ctx.textBaseline = 'top'
      const lines = wrapTextLines(ctx, topStr, maxTextW)
      lines.forEach((line, i) => {
        const y = Math.round(h * 0.03 + i * lineH)
        if (strokeWidth > 0) ctx.strokeText(line, w / 2, y)
        ctx.fillText(line, w / 2, y)
      })
    }

    if (botStr) {
      ctx.textBaseline = 'bottom'
      const lines = wrapTextLines(ctx, botStr, maxTextW)
      lines.forEach((line, i) => {
        const y = Math.round(h - h * 0.03 - (lines.length - 1 - i) * lineH)
        if (strokeWidth > 0) ctx.strokeText(line, w / 2, y)
        ctx.fillText(line, w / 2, y)
      })
    }
  }, [image, style, topText, bottomText, fontScale, strokeWidth, textColor, strokeColor, uppercase])

  const handleDownload = async () => {
    if (!canvasRef.current || !image) return
    const blob = await canvasToBlob(canvasRef.current, format, 0.92)
    const baseName = image.name.replace(/\.[^/.]+$/, '') || 'image'
    downloadBlob(blob, `${baseName}-meme.${FORMAT_META[format].ext}`)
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
              <ToolField label={copy.styleLabel}>
                <ToolSelect
                  value={style}
                  onChange={(e) => setStyle(e.target.value as MemeStyle)}
                >
                  <option value="classic">{copy.styleClassic}</option>
                  <option value="modern-top">{copy.styleModernTop}</option>
                  <option value="subtitle">{copy.styleSubtitle}</option>
                </ToolSelect>
              </ToolField>

              {style !== 'subtitle' && (
                <ToolField label={copy.topTextLabel}>
                  <ToolInput
                    value={topText}
                    placeholder={copy.topTextLabel}
                    onChange={(e) => setTopText(e.target.value)}
                  />
                </ToolField>
              )}

              {style !== 'modern-top' && (
                <ToolField label={copy.bottomTextLabel}>
                  <ToolInput
                    value={bottomText}
                    placeholder={copy.bottomTextLabel}
                    onChange={(e) => setBottomText(e.target.value)}
                  />
                </ToolField>
              )}

              <ToolField label={copy.fontSizeLabel(fontScale)}>
                <input
                  type="range"
                  min={50}
                  max={180}
                  value={fontScale}
                  onChange={(e) => setFontScale(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              {style === 'classic' && (
                <ToolField label={copy.strokeLabel(strokeWidth)}>
                  <input
                    type="range"
                    min={0}
                    max={18}
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}

              {style !== 'modern-top' && (
                <div className="grid grid-cols-2 gap-2">
                  <ToolField label={copy.textColorLabel}>
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      className="h-9 w-full cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                  </ToolField>
                  {style === 'classic' && (
                    <ToolField label={copy.strokeColorLabel}>
                      <input
                        type="color"
                        value={strokeColor}
                        onChange={(e) => setStrokeColor(e.target.value)}
                        className="h-9 w-full cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                      />
                    </ToolField>
                  )}
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--pt-ink)]">
                <input
                  type="checkbox"
                  checked={uppercase}
                  onChange={(e) => setUppercase(e.target.checked)}
                  className="accent-[var(--pt-accent)]"
                />
                <span>{copy.uppercaseLabel}</span>
              </label>

              <ToolField label={copy.formatLabel}>
                <ToolSelect
                  value={format}
                  onChange={(e) => setFormat(e.target.value as ExportFormat)}
                >
                  <option value="image/png">PNG (.png)</option>
                  <option value="image/jpeg">JPEG (.jpg)</option>
                  <option value="image/webp">WebP (.webp)</option>
                </ToolSelect>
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
          <ToolPanel eyebrow={copy.previewEyebrow} title={copy.previewTitle}>
            {image ? (
              <CheckerboardStage className="min-h-[340px]">
                <canvas ref={canvasRef} className="max-h-[600px] max-w-full shadow-sm" />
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
