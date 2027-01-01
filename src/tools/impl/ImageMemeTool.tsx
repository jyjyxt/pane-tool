import { Download, Sparkles, Type, Upload } from 'lucide-react'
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
  ImageFormatPicker,
  getImageFormatLabel,
} from '#/tools/image/ImageFormatPicker'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'
import { ShareToXButton } from '#/tools/social/ShareToXButton'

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

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
    sampleUrl: '/qr-gallery/cyber-cat.jpg',
  })

  const previewTop = (uppercase ? topText.toUpperCase() : topText).trim() || 'TOP CAPTION'
  const previewBottom = (uppercase ? bottomText.toUpperCase() : bottomText).trim() || 'BOTTOM CAPTION'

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
            <Type className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Meme & Caption Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Miniature Meme Frame */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Type className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.previewEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {style}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full flex-col overflow-hidden border border-[var(--pt-border)] bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {style === 'modern-top' && (
                  <div className="bg-white px-3 py-2 text-center text-sm font-extrabold text-slate-900">
                    {previewTop}
                  </div>
                )}

                <div className="relative flex flex-1 flex-col items-center justify-between overflow-hidden p-3">
                  <img
                    src="/qr-gallery/cyber-cat.jpg"
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  />
                  {style === 'classic' ? (
                    <span
                      className="relative z-10 text-center text-sm font-black tracking-wide"
                      style={{
                        color: textColor,
                        textShadow: `1px 1px 0 ${strokeColor}, -1px -1px 0 ${strokeColor}, 1px -1px 0 ${strokeColor}, -1px 1px 0 ${strokeColor}`,
                      }}
                    >
                      {previewTop}
                    </span>
                  ) : (
                    <span />
                  )}

                  <span className="relative z-10 rounded-full bg-black/55 px-3 py-1 pt-mono text-[0.75rem] text-white/90 backdrop-blur-xs">
                    {stage.stageCopy.dropOrPasteHint}
                  </span>

                  {style === 'classic' && (
                    <span
                      className="relative z-10 text-center text-sm font-black tracking-wide"
                      style={{
                        color: textColor,
                        textShadow: `1px 1px 0 ${strokeColor}, -1px -1px 0 ${strokeColor}, 1px -1px 0 ${strokeColor}, -1px 1px 0 ${strokeColor}`,
                      }}
                    >
                      {previewBottom}
                    </span>
                  )}

                  {style === 'subtitle' && (
                    <div
                      className="relative z-10 w-full rounded bg-black/75 px-3 py-1.5 text-center text-xs font-semibold"
                      style={{ color: textColor }}
                    >
                      {previewBottom}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>PNG · JPEG · WEBP</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Type className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {getImageFormatLabel(format)}
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Caption Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.styleLabel}
                </span>
                <div className="flex flex-col gap-1.5">
                  {(
                    [
                      ['classic', copy.styleClassic],
                      ['modern-top', copy.styleModernTop],
                      ['subtitle', copy.styleSubtitle],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setStyle(id)}
                      className={`cursor-pointer border px-3 py-1.5 text-left text-xs font-semibold transition-all ${
                        style === id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {style !== 'subtitle' && (
                  <ToolField label={copy.topTextLabel}>
                    <ToolInput
                      size="sm"
                      value={topText}
                      placeholder={copy.topTextLabel}
                      onChange={(e) => setTopText(e.target.value)}
                    />
                  </ToolField>
                )}
                {style !== 'modern-top' && (
                  <ToolField label={copy.bottomTextLabel}>
                    <ToolInput
                      size="sm"
                      value={bottomText}
                      placeholder={copy.bottomTextLabel}
                      onChange={(e) => setBottomText(e.target.value)}
                    />
                  </ToolField>
                )}
              </div>

              <ToolField label={copy.formatLabel}>
                <ImageFormatPicker
                  value={format}
                  onChange={setFormat}
                  ariaLabel={copy.formatLabel}
                />
              </ToolField>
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
              <Type className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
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

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded Image Meme Maker */}
      {image && (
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

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
            <div>
              <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
                <div className="space-y-3.5">
                  <ToolField label={copy.styleLabel}>
                    <ToolSelect
                      size="sm"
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
                        size="sm"
                        value={topText}
                        placeholder={copy.topTextLabel}
                        onChange={(e) => setTopText(e.target.value)}
                      />
                    </ToolField>
                  )}

                  {style !== 'modern-top' && (
                    <ToolField label={copy.bottomTextLabel}>
                      <ToolInput
                        size="sm"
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
                    <ImageFormatPicker
                      value={format}
                      onChange={setFormat}
                      ariaLabel={copy.formatLabel}
                    />
                  </ToolField>

                  <div className="space-y-2">
                    <ToolButton
                      variant="primary"
                      className="w-full"
                      onClick={handleDownload}
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        {copy.download} {getImageFormatLabel(format)}
                      </span>
                    </ToolButton>
                    <ShareToXButton
                      toolId="image-meme"
                      size="md"
                      className="w-full"
                      disabled={!image}
                      getImageBlob={() =>
                        canvasRef.current && image
                          ? canvasToBlob(canvasRef.current, 'image/png', 1)
                          : null
                      }
                    />
                  </div>
                </div>
              </ToolPanel>
            </div>

            <div>
              <ToolPanel eyebrow={copy.previewEyebrow} title={copy.previewTitle}>
                <CheckerboardStage className="min-h-[340px]">
                  <canvas ref={canvasRef} className="max-h-[62svh] max-w-full shadow-sm" />
                </CheckerboardStage>
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
