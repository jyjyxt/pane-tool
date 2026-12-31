import { Download, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  ToolBadge,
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
  canvasToBlob,
  downloadBlob,
  encodeIcoFromCanvases,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

const ICON_SIZES = [
  { size: 16, name: 'favicon-16x16.png' },
  { size: 32, name: 'favicon-32x32.png' },
  { size: 48, name: 'favicon-48x48.png' },
  { size: 180, name: 'apple-touch-icon.png' },
  { size: 192, name: 'android-chrome-192x192.png' },
  { size: 512, name: 'android-chrome-512x512.png' },
] as const

type IconSizeValue = (typeof ICON_SIZES)[number]['size']

interface ImageFaviconCopy {
  iconRoles: Record<IconSizeValue, string>
  designerEyebrow: string
  designerTitle: string
  textEmojiTab: string
  imageUploadTab: string
  dropzoneTitle: string
  dropzoneSubtitle: string
  glyphLabel: string
  glyphPlaceholder: string
  typographyLabel: string
  fontSerif: string
  fontSans: string
  fontMono: string
  backgroundLabel: string
  foregroundLabel: string
  cornerRadiusLabel: (pct: number) => string
  paddingLabel: (pct: number) => string
  bundleEyebrow: string
  bundleTitle: string
  downloadIco: string
  downloadIcoWithSize: (size: string) => string
  tabPreviewAlt: string
  tabPreviewTitle: string
  icoBadge: string
  htmlEyebrow: string
  htmlTitle: string
  htmlBadge: string
}

const IMAGE_FAVICON_COPY: Record<LocaleId, ImageFaviconCopy> = {
  en: {
    iconRoles: {
      16: 'Browser Tab',
      32: 'Retina Tab',
      48: 'Desktop / ICO',
      180: 'Apple Touch',
      192: 'PWA Icon',
      512: 'PWA Splash',
    },
    designerEyebrow: 'Icon Source',
    designerTitle: 'Favicon Designer',
    textEmojiTab: 'Text / Emoji',
    imageUploadTab: 'Image Upload',
    dropzoneTitle: 'Drop logo or square icon',
    dropzoneSubtitle: 'PNG, SVG, WebP, or JPEG',
    glyphLabel: 'Letters or Emoji (1–3 chars)',
    glyphPlaceholder: 'PT or 🚀',
    typographyLabel: 'Typography',
    fontSerif: 'Editorial Serif',
    fontSans: 'Geometric Sans',
    fontMono: 'Monospace',
    backgroundLabel: 'Background',
    foregroundLabel: 'Foreground',
    cornerRadiusLabel: (pct) => `Corner Radius: ${pct}%`,
    paddingLabel: (pct) => `Padding: ${pct}%`,
    bundleEyebrow: 'Multi-Resolution Bundle',
    bundleTitle: 'Generated Favicons & App Icons',
    downloadIco: 'Download favicon.ico',
    downloadIcoWithSize: (size) => `Download favicon.ico (${size})`,
    tabPreviewAlt: 'Browser tab preview',
    tabPreviewTitle: 'PaneTool — Browser Tab Preview',
    icoBadge: '16 + 32 + 48 ICO',
    htmlEyebrow: 'HTML Head',
    htmlTitle: 'Ready-to-Paste Markup',
    htmlBadge: 'Standard & Apple Touch',
  },
  'zh-CN': {
    iconRoles: {
      16: '浏览器标签',
      32: '高清标签',
      48: '桌面 / ICO',
      180: 'Apple Touch',
      192: 'PWA 图标',
      512: 'PWA 启动图',
    },
    designerEyebrow: '图标来源',
    designerTitle: 'Favicon 图标设计器',
    textEmojiTab: '文字 / Emoji',
    imageUploadTab: '上传图片',
    dropzoneTitle: '拖放 Logo 或方形图标',
    dropzoneSubtitle: '支持 PNG、SVG、WebP 或 JPEG',
    glyphLabel: '字母或 Emoji（1–3 个字符）',
    glyphPlaceholder: 'PT 或 🚀',
    typographyLabel: '字体风格',
    fontSerif: '报刊衬线体 (Serif)',
    fontSans: '几何无衬线 (Sans)',
    fontMono: '等宽字体 (Monospace)',
    backgroundLabel: '背景色',
    foregroundLabel: '前景色',
    cornerRadiusLabel: (pct) => `圆角半径：${pct}%`,
    paddingLabel: (pct) => `内边距：${pct}%`,
    bundleEyebrow: '多分辨率图标包',
    bundleTitle: '已生成的 Favicon 与应用图标',
    downloadIco: '下载 favicon.ico',
    downloadIcoWithSize: (size) => `下载 favicon.ico (${size})`,
    tabPreviewAlt: '浏览器标签页预览',
    tabPreviewTitle: 'PaneTool —— 浏览器标签页预览',
    icoBadge: '16 + 32 + 48 ICO',
    htmlEyebrow: 'HTML Head 标签',
    htmlTitle: '可直接粘贴的标记代码',
    htmlBadge: '标准图标与 Apple Touch',
  },
  ja: {
    iconRoles: {
      16: 'ブラウザタブ',
      32: 'Retina タブ',
      48: 'デスクトップ / ICO',
      180: 'Apple Touch',
      192: 'PWA アイコン',
      512: 'PWA スプラッシュ',
    },
    designerEyebrow: 'アイコンソース',
    designerTitle: 'Favicon デザイナー',
    textEmojiTab: 'テキスト / 絵文字',
    imageUploadTab: '画像アップロード',
    dropzoneTitle: 'ロゴまたは正方形アイコンをドロップ',
    dropzoneSubtitle: 'PNG・SVG・WebP・JPEG 対応',
    glyphLabel: '文字または絵文字（1〜3 文字）',
    glyphPlaceholder: 'PT または 🚀',
    typographyLabel: '書体スタイル',
    fontSerif: 'エディトリアル明朝 (Serif)',
    fontSans: 'ジオメトリック・サンセリフ',
    fontMono: '等幅フォント (Monospace)',
    backgroundLabel: '背景色',
    foregroundLabel: '文字色',
    cornerRadiusLabel: (pct) => `角丸半径：${pct}%`,
    paddingLabel: (pct) => `余白パディング：${pct}%`,
    bundleEyebrow: 'マルチ解像度バンドル',
    bundleTitle: '生成された Favicon & アプリアイコン',
    downloadIco: 'favicon.ico をダウンロード',
    downloadIcoWithSize: (size) => `favicon.ico をダウンロード (${size})`,
    tabPreviewAlt: 'ブラウザタブプレビュー',
    tabPreviewTitle: 'PaneTool — ブラウザタブプレビュー',
    icoBadge: '16 + 32 + 48 ICO',
    htmlEyebrow: 'HTML Head',
    htmlTitle: 'コピペ用マークアップ',
    htmlBadge: '標準 & Apple Touch 対応',
  },
}

const graphemeSegmenter: Intl.Segmenter | null =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

function splitGraphemes(text: string): string[] {
  if (!text) return []
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), (s) => s.segment)
  }
  return Array.from(text)
}

function truncateGraphemes(text: string, max: number): string {
  return splitGraphemes(text).slice(0, max).join('')
}

function renderIconCanvas(
  size: number,
  opts: {
    mode: 'text' | 'image'
    source: LoadedImage | null
    glyph: string
    bg: string
    fg: string
    radiusPct: number
    paddingPct: number
    fontStyle: 'serif' | 'sans' | 'mono'
  },
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  const r = (size * opts.radiusPct) / 100
  ctx.beginPath()
  ctx.moveTo(r, 0)
  ctx.lineTo(size - r, 0)
  ctx.quadraticCurveTo(size, 0, size, r)
  ctx.lineTo(size, size - r)
  ctx.quadraticCurveTo(size, size, size - r, size)
  ctx.lineTo(r, size)
  ctx.quadraticCurveTo(0, size, 0, size - r)
  ctx.lineTo(0, r)
  ctx.quadraticCurveTo(0, 0, r, 0)
  ctx.closePath()
  ctx.clip()

  ctx.fillStyle = opts.bg
  ctx.fillRect(0, 0, size, size)

  const pad = (size * opts.paddingPct) / 100
  const inner = Math.max(1, size - pad * 2)

  if (opts.mode === 'image' && opts.source) {
    const scale = Math.min(inner / opts.source.width, inner / opts.source.height)
    const dw = opts.source.width * scale
    const dh = opts.source.height * scale
    ctx.drawImage(opts.source.element, (size - dw) / 2, (size - dh) / 2, dw, dh)
  } else {
    const family =
      opts.fontStyle === 'serif'
        ? 'Georgia, "Times New Roman", serif'
        : opts.fontStyle === 'mono'
          ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
          : 'ui-sans-serif, system-ui, -apple-system, sans-serif'
    const text = opts.glyph.trim() || 'P'
    const graphemes = splitGraphemes(text)
    const display = graphemes.slice(0, 3).join('')
    const fontScale = Math.min(graphemes.length, 3) > 1 ? 0.54 : 0.72
    ctx.fillStyle = opts.fg
    ctx.font = `700 ${Math.round(inner * fontScale)}px ${family}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(display, size / 2, size / 2 + size * 0.03)
  }

  return canvas
}

export function ImageFaviconTool() {
  const copy = useLocalizedCopy(IMAGE_FAVICON_COPY)
  const [mode, setMode] = useState<'text' | 'image'>('text')
  const [source, setSource] = useState<LoadedImage | null>(null)
  const [glyph, setGlyph] = useState('PT')
  const [bg, setBg] = useState('#1D354F')
  const [fg, setFg] = useState('#F2EAD8')
  const [radiusPct, setRadiusPct] = useState(20)
  const [paddingPct, setPaddingPct] = useState(10)
  const [fontStyle, setFontStyle] = useState<'serif' | 'sans' | 'mono'>('serif')
  const [previews, setPreviews] = useState<Record<number, string>>({})
  const [icoBlob, setIcoBlob] = useState<Blob | null>(null)
  const composingRef = useRef(false)

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const loaded = await loadImageFromFile(file)
    setSource((prev) => {
      revokeLoadedImage(prev)
      return loaded
    })
    setMode('image')
  }, [])

  useEffect(() => {
    return () => revokeLoadedImage(source)
  }, [source])

  useEffect(() => {
    let cancelled = false
    const build = async () => {
      const opts = { mode, source, glyph, bg, fg, radiusPct, paddingPct, fontStyle }
      const nextPreviews: Record<number, string> = {}
      const icoFrames: HTMLCanvasElement[] = []

      for (const item of ICON_SIZES) {
        const canvas = renderIconCanvas(item.size, opts)
        nextPreviews[item.size] = canvas.toDataURL('image/png')
        if (item.size === 16 || item.size === 32 || item.size === 48) {
          icoFrames.push(canvas)
        }
      }

      const ico = await encodeIcoFromCanvases(icoFrames)
      if (cancelled) return
      setPreviews(nextPreviews)
      setIcoBlob(ico)
    }

    const t = window.setTimeout(build, 50)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [mode, source, glyph, bg, fg, radiusPct, paddingPct, fontStyle])

  const downloadPngSize = async (size: number, filename: string) => {
    const canvas = renderIconCanvas(size, {
      mode,
      source,
      glyph,
      bg,
      fg,
      radiusPct,
      paddingPct,
      fontStyle,
    })
    const blob = await canvasToBlob(canvas, 'image/png', 1)
    downloadBlob(blob, filename, { unique: false })
  }

  const htmlSnippet = useMemo(
    () => `<link rel="icon" href="/favicon.ico" sizes="48x48" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`,
    [],
  )

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: mode === 'image',
    sampleVariant: 'emblem',
  })

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...stage.rootDragProps}
    >
      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Upload className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:my-auto lg:grid-cols-[380px_1fr]">
        <ToolPanel eyebrow={copy.designerEyebrow} title={copy.designerTitle}>
          <div className="space-y-4">
            <div className="flex gap-1.5">
              <button
                type="button"
                data-active={mode === 'text'}
                onClick={() => setMode('text')}
                className="pt-tab flex-1 cursor-pointer px-3 py-1.5 text-xs"
              >
                {copy.textEmojiTab}
              </button>
              <button
                type="button"
                data-active={mode === 'image'}
                onClick={() => setMode('image')}
                className="pt-tab flex-1 cursor-pointer px-3 py-1.5 text-xs"
              >
                {copy.imageUploadTab}
              </button>
            </div>

            {mode === 'image' ? (
              <ImageDropzone
                onFiles={handleFiles}
                sampleVariant="emblem"
                compact={Boolean(source)}
                currentImage={source}
                title={copy.dropzoneTitle}
                subtitle={copy.dropzoneSubtitle}
                onClear={() => {
                  setSource((prev) => {
                    revokeLoadedImage(prev)
                    return null
                  })
                }}
              />
            ) : (
              <>
                <ToolField label={copy.glyphLabel}>
                  <ToolInput
                    size="sm"
                    value={glyph}
                    onCompositionStart={() => {
                      composingRef.current = true
                    }}
                    onCompositionEnd={(e) => {
                      composingRef.current = false
                      setGlyph(truncateGraphemes(e.currentTarget.value, 3))
                    }}
                    onChange={(e) => {
                      const next = e.target.value
                      setGlyph(
                        composingRef.current ? next : truncateGraphemes(next, 3),
                      )
                    }}
                    placeholder={copy.glyphPlaceholder}
                  />
                </ToolField>

                <div className="flex flex-wrap gap-1.5">
                  {['PT', '画', '⚡', '🚀', '🎨', '⌘'].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGlyph(g)}
                      className="pt-chip px-2.5 py-1 text-xs"
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <ToolField label={copy.typographyLabel}>
                  <ToolSelect
                    size="sm"
                    value={fontStyle}
                    onChange={(e) =>
                      setFontStyle(e.target.value as 'serif' | 'sans' | 'mono')
                    }
                  >
                    <option value="serif">{copy.fontSerif}</option>
                    <option value="sans">{copy.fontSans}</option>
                    <option value="mono">{copy.fontMono}</option>
                  </ToolSelect>
                </ToolField>
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.backgroundLabel}>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={bg}
                    aria-label={copy.backgroundLabel}
                    onChange={(e) => setBg(e.target.value)}
                    className="h-9 w-10 cursor-pointer border border-[var(--pt-border)]"
                  />
                  <ToolInput size="sm" value={bg} onChange={(e) => setBg(e.target.value)} />
                </div>
              </ToolField>

              {mode === 'text' && (
                <ToolField label={copy.foregroundLabel}>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={fg}
                      aria-label={copy.foregroundLabel}
                      onChange={(e) => setFg(e.target.value)}
                      className="h-9 w-10 cursor-pointer border border-[var(--pt-border)]"
                    />
                    <ToolInput size="sm" value={fg} onChange={(e) => setFg(e.target.value)} />
                  </div>
                </ToolField>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.cornerRadiusLabel(radiusPct)}>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={radiusPct}
                  aria-label={copy.cornerRadiusLabel(radiusPct)}
                  onChange={(e) => setRadiusPct(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.paddingLabel(paddingPct)}>
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={paddingPct}
                  aria-label={copy.paddingLabel(paddingPct)}
                  onChange={(e) => setPaddingPct(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>
          </div>
        </ToolPanel>

        <div className="space-y-4">
          <ToolPanel
            eyebrow={copy.bundleEyebrow}
            title={copy.bundleTitle}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                disabled={!icoBlob}
                onClick={() => icoBlob && downloadBlob(icoBlob, 'favicon.ico', { unique: false })}
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {icoBlob
                    ? copy.downloadIcoWithSize(formatBytes(icoBlob.size))
                    : copy.downloadIco}
                </span>
              </ToolButton>
            }
          >
            <div className="mb-4 flex items-center gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5">
              {previews[32] && (
                <img
                  src={previews[32]}
                  alt={copy.tabPreviewAlt}
                  className="h-5 w-5"
                />
              )}
              <span className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                {copy.tabPreviewTitle}
              </span>
              <ToolBadge tone="accent" className="ml-auto">
                {copy.icoBadge}
              </ToolBadge>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {ICON_SIZES.map((item) => (
                <div
                  key={item.size}
                  className="pt-row-card flex flex-col justify-between gap-2.5 p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                      {item.size}×{item.size}
                    </span>
                    <span className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {copy.iconRoles[item.size]}
                    </span>
                  </div>

                  <CheckerboardStage className="h-24">
                    {previews[item.size] && (
                      <img
                        src={previews[item.size]}
                        alt={item.name}
                        style={{
                          width: Math.min(72, Math.max(24, item.size)),
                          height: Math.min(72, Math.max(24, item.size)),
                        }}
                      />
                    )}
                  </CheckerboardStage>

                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadPngSize(item.size, item.name)}
                    className="w-full"
                  >
                    <Download className="h-3 w-3" />
                    <span className="truncate">{item.name}</span>
                  </ToolButton>
                </div>
              ))}
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={copy.htmlEyebrow}
            title={copy.htmlTitle}
            actions={
              <span className="inline-flex items-center gap-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <Sparkles className="h-3 w-3 text-[var(--pt-accent)]" />
                {copy.htmlBadge}
              </span>
            }
          >
            <CodeOutput value={htmlSnippet} />
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
