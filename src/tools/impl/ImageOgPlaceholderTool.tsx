import { Download, Image as ImageIcon, LayoutTemplate } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage } from '#/tools/image/ImageDropzone'
import { ImageFormatPicker } from '#/tools/image/ImageFormatPicker'
import {
  FORMAT_META,
  canvasToBlob,
  detectWebpSupport,
  downloadBlob,
} from '#/tools/image/imageUtils'
import { svgToDataUri } from '#/tools/image/svgUtils'

type GeneratorTab = 'og' | 'placeholder'
type OgThemeId = 'ukiyoe' | 'indigo' | 'terminal' | 'sunset' | 'minimal-dark' | 'editorial'
type ExportFmt = 'image/png' | 'image/webp' | 'image/jpeg'

interface OgTheme {
  id: OgThemeId
  label: string
  bg1: string
  bg2: string
  ink: string
  muted: string
  accent: string
  badgeBg: string
}

const OG_THEMES: readonly OgTheme[] = [
  { id: 'ukiyoe', label: 'Ukiyo-e Press', bg1: '#f4ecd8', bg2: '#e9dcc0', ink: '#1d2b3a', muted: '#546474', accent: '#c23b2b', badgeBg: '#1d3557' },
  { id: 'indigo', label: 'Indigo Gradient', bg1: '#1e1b4b', bg2: '#0f172a', ink: '#f8fafc', muted: '#94a3b8', accent: '#38bdf8', badgeBg: '#312e81' },
  { id: 'terminal', label: 'ANSI Terminal', bg1: '#071014', bg2: '#0b1c24', ink: '#5eead4', muted: '#64a3a8', accent: '#38bdf8', badgeBg: '#0f2d38' },
  { id: 'sunset', label: 'Sunset Coral', bg1: '#f97316', bg2: '#be185d', ink: '#ffffff', muted: '#fde68a', accent: '#fef08a', badgeBg: 'rgba(0,0,0,0.28)' },
  { id: 'minimal-dark', label: 'Obsidian Clean', bg1: '#09090b', bg2: '#18181b', ink: '#fafafa', muted: '#a1a1aa', accent: '#a855f7', badgeBg: '#27272a' },
  { id: 'editorial', label: 'Warm Paper', bg1: '#ffffff', bg2: '#f3f4f6', ink: '#111827', muted: '#4b5563', accent: '#2563eb', badgeBg: '#e5e7eb' },
]

interface OgCopy {
  tabOg: string
  tabPlaceholder: string
  sizePreset: string
  themeLabel: string
  badgeLabel: string
  titleLabel: string
  subtitleLabel: string
  footerLabel: string
  emojiLabel: string
  formatLabel: string
  downloadOg: string
  phWidth: string
  phHeight: string
  phBg: string
  phText: string
  phCustomLabel: string
  phShowGrid: string
  downloadPng: string
  downloadSvg: string
  copyDataUri: string
  exportError: string
}

const COPY: Record<LocaleId, OgCopy> = {
  en: {
    tabOg: 'Social OG Card',
    tabPlaceholder: 'Placeholder Image',
    sizePreset: 'Card Dimensions',
    themeLabel: 'Visual Theme',
    badgeLabel: 'Eyebrow / Tag',
    titleLabel: 'Headline Title',
    subtitleLabel: 'Subtitle / Summary',
    footerLabel: 'Footer / Domain',
    emojiLabel: 'Emoji',
    formatLabel: 'Export Format',
    downloadOg: 'Download Card',
    phWidth: 'Width (px)',
    phHeight: 'Height (px)',
    phBg: 'Background',
    phText: 'Text Color',
    phCustomLabel: 'Custom Label (blank = W×H)',
    phShowGrid: 'Diagonal & dimension guides',
    downloadPng: 'PNG',
    downloadSvg: 'SVG',
    copyDataUri: 'Copy SVG URI',
    exportError: 'Export failed in this browser. Try PNG or JPEG format.',
  },
  'zh-CN': {
    tabOg: '社媒 OG 封面卡',
    tabPlaceholder: '开发占位图',
    sizePreset: '卡片尺寸',
    themeLabel: '配色风格',
    badgeLabel: '顶部标签',
    titleLabel: '主标题',
    subtitleLabel: '副标题 / 简介',
    footerLabel: '底部署名 / 域名',
    emojiLabel: '徽标',
    formatLabel: '导出格式',
    downloadOg: '导出封面图',
    phWidth: '宽度（px）',
    phHeight: '高度（px）',
    phBg: '背景颜色',
    phText: '文字颜色',
    phCustomLabel: '自定义文案（留空显示宽高）',
    phShowGrid: '显示网格与对角参考线',
    downloadPng: 'PNG',
    downloadSvg: 'SVG',
    copyDataUri: '复制 SVG URI',
    exportError: '当前浏览器不支持导出该格式，请改用 PNG 或 JPEG 格式。',
  },
  ja: {
    tabOg: 'OGP・SNSカード',
    tabPlaceholder: 'プレースホルダー',
    sizePreset: 'カードサイズ',
    themeLabel: 'テーマカラー',
    badgeLabel: '上部タグ',
    titleLabel: 'メインタイトル',
    subtitleLabel: 'サブタイトル / 概要',
    footerLabel: 'フッター / ドメイン',
    emojiLabel: '絵文字',
    formatLabel: '出力形式',
    downloadOg: 'カードを保存',
    phWidth: '幅 (px)',
    phHeight: '高さ (px)',
    phBg: '背景色',
    phText: '文字色',
    phCustomLabel: '表示テキスト（空欄で幅×高さ）',
    phShowGrid: 'グリッドと対角ガイドを描画',
    downloadPng: 'PNG',
    downloadSvg: 'SVG',
    copyDataUri: 'SVG URI コピー',
    exportError: 'このブラウザでは書き出しに失敗しました。PNG または JPEG をお試しください。',
  },
}

const OG_SIZE_PRESETS = [
  { id: '1200x630', label: '1200×630', note: 'OG' },
  { id: '1200x675', label: '1200×675', note: 'X 16:9' },
  { id: '1280x720', label: '1280×720', note: 'YT' },
  { id: '1080x1080', label: '1080×1080', note: '1:1' },
] as const

const PH_QUICK_SIZES: Array<[number, number]> = [
  [800, 450],
  [1200, 630],
  [1080, 1080],
  [400, 400],
]

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    let cur = ''
    for (const ch of para) {
      if (ctx.measureText(cur + ch).width > maxW && cur) {
        lines.push(cur)
        cur = ch
      } else {
        cur += ch
      }
    }
    if (cur) lines.push(cur)
  }
  return lines
}

export function ImageOgPlaceholderTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<GeneratorTab>('og')

  // OG Card state
  const [ogSize, setOgSize] = useState<'1200x630' | '1200x675' | '1080x1080' | '1280x720'>('1200x630')
  const [themeId, setThemeId] = useState<OgThemeId>('ukiyoe')
  const [badge, setBadge] = useState('ANNOUNCEMENT')
  const [title, setTitle] = useState('Your Headline Here')
  const [subtitle, setSubtitle] = useState('Short description or tagline for your launch or article.')
  const [footer, setFooter] = useState('panetool.com')
  const [emoji, setEmoji] = useState('✨')
  const [format, setFormat] = useState<ExportFmt>('image/png')
  const [webpSupported, setWebpSupported] = useState(true)
  const [exportError, setExportError] = useState<string | null>(null)
  const ogCanvasRef = useRef<HTMLCanvasElement>(null)

  // Placeholder state (string drafts for friendly editing)
  const [phWInput, setPhWInput] = useState('800')
  const [phHInput, setPhHInput] = useState('450')
  const [phBg, setPhBg] = useState('#e2e8f0')
  const [phText, setPhText] = useState('#475569')
  const [phLabel, setPhLabel] = useState('')
  const [phGrid, setPhGrid] = useState(true)
  const phCanvasRef = useRef<HTMLCanvasElement>(null)

  const [ogW, ogH] = ogSize.split('x').map(Number)
  const parsedPhW = Number(phWInput)
  const parsedPhH = Number(phHInput)
  const clampedPhW =
    phWInput.trim() !== '' && Number.isFinite(parsedPhW)
      ? Math.round(Math.max(16, Math.min(4096, parsedPhW)))
      : 800
  const clampedPhH =
    phHInput.trim() !== '' && Number.isFinite(parsedPhH)
      ? Math.round(Math.max(16, Math.min(4096, parsedPhH)))
      : 450

  useEffect(() => {
    let active = true
    detectWebpSupport().then((supported) => {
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

  // Render OG Card
  useEffect(() => {
    const canvas = ogCanvasRef.current
    if (!canvas || tab !== 'og') return
    canvas.width = ogW
    canvas.height = ogH
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const theme = OG_THEMES.find((t) => t.id === themeId) ?? OG_THEMES[0]
    const grad = ctx.createLinearGradient(0, 0, ogW, ogH)
    grad.addColorStop(0, theme.bg1)
    grad.addColorStop(1, theme.bg2)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, ogW, ogH)

    // Subtle decorative frame border
    const pad = Math.round(Math.min(ogW, ogH) * 0.085)
    ctx.strokeStyle = theme.accent
    ctx.globalAlpha = 0.25
    ctx.lineWidth = 2
    ctx.strokeRect(pad * 0.45, pad * 0.45, ogW - pad * 0.9, ogH - pad * 0.9)
    ctx.globalAlpha = 1

    // Top-right accent glow
    const glow = ctx.createRadialGradient(ogW * 0.88, ogH * 0.16, 10, ogW * 0.88, ogH * 0.16, ogW * 0.32)
    glow.addColorStop(0, theme.accent + '33')
    glow.addColorStop(1, 'transparent')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, ogW, ogH)

    // Badge
    let cursorY = pad + 12
    if (badge.trim()) {
      ctx.font = '700 22px ui-monospace, SFMono-Regular, monospace'
      const textW = ctx.measureText(badge.trim()).width
      ctx.fillStyle = theme.badgeBg
      ctx.fillRect(pad, cursorY, textW + 28, 40)
      ctx.fillStyle = theme.id === 'ukiyoe' ? '#f4ecd8' : theme.accent
      ctx.textBaseline = 'middle'
      ctx.fillText(badge.trim(), pad + 14, cursorY + 21)
      cursorY += 74
    }

    // Optional big emoji on top-right
    if (emoji.trim()) {
      ctx.font = '84px "Apple Color Emoji", "Segoe UI Emoji", sans-serif'
      ctx.textAlign = 'right'
      ctx.textBaseline = 'top'
      ctx.fillText(emoji.trim(), ogW - pad, pad)
      ctx.textAlign = 'left'
    }

    // Title
    const titleSize = ogW >= 1200 ? 64 : 54
    ctx.font = `800 ${titleSize}px system-ui, -apple-system, "PingFang SC", sans-serif`
    ctx.fillStyle = theme.ink
    ctx.textBaseline = 'top'
    const maxW = ogW - pad * 2 - (emoji.trim() ? 90 : 0)
    const titleLines = wrapLines(ctx, title || 'Untitled', maxW).slice(0, 3)
    titleLines.forEach((line) => {
      ctx.fillText(line, pad, cursorY)
      cursorY += Math.round(titleSize * 1.18)
    })

    // Subtitle
    if (subtitle.trim()) {
      cursorY += 14
      ctx.font = '500 28px system-ui, -apple-system, "PingFang SC", sans-serif'
      ctx.fillStyle = theme.muted
      const subLines = wrapLines(ctx, subtitle.trim(), ogW - pad * 2).slice(0, 3)
      subLines.forEach((line) => {
        ctx.fillText(line, pad, cursorY)
        cursorY += 40
      })
    }

    // Footer bar
    ctx.fillStyle = theme.accent
    ctx.fillRect(pad, ogH - pad - 44, 56, 4)
    ctx.font = '700 26px ui-monospace, SFMono-Regular, monospace'
    ctx.fillStyle = theme.ink
    ctx.textBaseline = 'bottom'
    ctx.fillText(footer.trim(), pad, ogH - pad)
  }, [tab, ogW, ogH, themeId, badge, title, subtitle, footer, emoji])

  const placeholderSvg = useMemo(() => {
    const w = clampedPhW
    const h = clampedPhH
    const label = (phLabel.trim() || `${w} × ${h}`)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
    const fontSize = Math.max(14, Math.min(72, Math.round(Math.min(w, h) * 0.14)))
    const gridSvg = phGrid
      ? `<line x1="0" y1="0" x2="${w}" y2="${h}" stroke="${phText}" stroke-opacity="0.16" stroke-width="2" stroke-dasharray="8 6"/><line x1="${w}" y1="0" x2="0" y2="${h}" stroke="${phText}" stroke-opacity="0.16" stroke-width="2" stroke-dasharray="8 6"/><rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="${phText}" stroke-opacity="0.28" stroke-width="2"/>`
      : ''
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${phBg}"/>${gridSvg}<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="${phText}" font-family="ui-monospace, SFMono-Regular, monospace" font-weight="700" font-size="${fontSize}">${label}</text></svg>`
  }, [clampedPhW, clampedPhH, phBg, phText, phLabel, phGrid])

  const placeholderDataUri = useMemo(() => svgToDataUri(placeholderSvg), [placeholderSvg])

  useEffect(() => {
    const canvas = phCanvasRef.current
    if (!canvas || tab !== 'placeholder') return
    const w = clampedPhW
    const h = clampedPhH
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = phBg
    ctx.fillRect(0, 0, w, h)
    if (phGrid) {
      ctx.save()
      ctx.strokeStyle = phText
      ctx.globalAlpha = 0.18
      ctx.lineWidth = 2
      ctx.setLineDash([8, 6])
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(w, h)
      ctx.moveTo(w, 0)
      ctx.lineTo(0, h)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.strokeRect(1, 1, w - 2, h - 2)
      ctx.restore()
    }
    const label = phLabel.trim() || `${w} × ${h}`
    const fontSize = Math.max(14, Math.min(72, Math.round(Math.min(w, h) * 0.14)))
    ctx.fillStyle = phText
    ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, w / 2, h / 2)
  }, [tab, clampedPhW, clampedPhH, phBg, phText, phLabel, phGrid])

  const handleDownloadOg = async () => {
    if (!ogCanvasRef.current) return
    setExportError(null)
    try {
      const blob = await canvasToBlob(ogCanvasRef.current, format, 0.94)
      downloadBlob(blob, `og-card-${ogSize}.${FORMAT_META[format].ext}`, { brand: true })
    } catch (err) {
      setExportError(err instanceof Error ? err.message : copy.exportError)
    }
  }

  const handleDownloadPhPng = async () => {
    if (!phCanvasRef.current) return
    setExportError(null)
    try {
      const blob = await canvasToBlob(phCanvasRef.current, 'image/png', 1)
      downloadBlob(blob, `placeholder-${clampedPhW}x${clampedPhH}.png`, { brand: true })
    } catch (err) {
      setExportError(err instanceof Error ? err.message : copy.exportError)
    }
  }

  const activeW = tab === 'og' ? ogW : clampedPhW
  const activeH = tab === 'og' ? ogH : clampedPhH

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant={tab === 'og' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setExportError(null)
                setTab('og')
              }}
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
              <span>{copy.tabOg}</span>
            </ToolButton>
            <ToolButton
              variant={tab === 'placeholder' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setExportError(null)
                setTab('placeholder')
              }}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{copy.tabPlaceholder}</span>
            </ToolButton>

            <span className="hidden pl-1.5 pt-mono text-xs text-[var(--pt-ink-muted)] tabular-nums sm:inline">
              {activeW} × {activeH} px
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {tab === 'og' ? (
              <ToolButton variant="primary" size="sm" onClick={() => void handleDownloadOg()}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadOg}</span>
              </ToolButton>
            ) : (
              <>
                <ToolButton variant="primary" size="sm" onClick={() => void handleDownloadPhPng()}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadPng}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    downloadBlob(
                      new Blob([placeholderSvg], { type: 'image/svg+xml' }),
                      `placeholder-${clampedPhW}x${clampedPhH}.svg`,
                      { brand: true },
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadSvg}</span>
                </ToolButton>
                <CopyButton value={placeholderDataUri} label={copy.copyDataUri} />
              </>
            )}
          </div>
        </div>

        {/* Centered Live Studio Split */}
        <div className="grid flex-1 gap-4 pt-3 lg:my-auto lg:grid-cols-[340px_minmax(0,1fr)] lg:items-center">
          {/* Inspector Column */}
          <div className="space-y-3">
            {tab === 'og' ? (
              <>
                <ToolField label={copy.sizePreset}>
                  <div className="grid grid-cols-2 gap-1.5">
                    {OG_SIZE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setOgSize(preset.id)}
                        className={`flex cursor-pointer items-center justify-between border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                          ogSize === preset.id
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <span className="pt-mono text-[11px]">{preset.label}</span>
                        <span className="text-[10px] opacity-80">{preset.note}</span>
                      </button>
                    ))}
                  </div>
                </ToolField>

                <ToolField label={copy.themeLabel}>
                  <div className="grid grid-cols-3 gap-1.5">
                    {OG_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setThemeId(t.id)}
                        className={`flex cursor-pointer items-center gap-1.5 border px-2 py-1.5 text-left text-[11px] font-semibold transition-all ${
                          themeId === t.id
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                          style={{
                            background: `linear-gradient(135deg, ${t.bg1}, ${t.accent})`,
                          }}
                        />
                        <span className="truncate">{t.label.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                </ToolField>

                <div className="grid grid-cols-[1fr_72px] gap-2">
                  <ToolField label={copy.badgeLabel}>
                    <ToolInput
                      size="sm"
                      value={badge}
                      placeholder="ANNOUNCEMENT"
                      onChange={(e) => setBadge(e.target.value)}
                    />
                  </ToolField>
                  <ToolField label={copy.emojiLabel}>
                    <ToolInput
                      size="sm"
                      value={emoji}
                      placeholder="✨"
                      onChange={(e) => setEmoji(e.target.value)}
                    />
                  </ToolField>
                </div>

                <ToolField label={copy.titleLabel}>
                  <ToolInput
                    size="sm"
                    value={title}
                    placeholder="Your Headline Here"
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </ToolField>

                <ToolField label={copy.subtitleLabel}>
                  <ToolInput
                    size="sm"
                    value={subtitle}
                    placeholder="Short description or tagline..."
                    onChange={(e) => setSubtitle(e.target.value)}
                  />
                </ToolField>

                <ToolField label={copy.footerLabel}>
                  <ToolInput
                    size="sm"
                    value={footer}
                    placeholder="panetool.com"
                    onChange={(e) => setFooter(e.target.value)}
                  />
                </ToolField>

                <ToolField label={copy.formatLabel}>
                  <ImageFormatPicker
                    value={format}
                    webpSupported={webpSupported}
                    ariaLabel={copy.formatLabel}
                    onChange={(fmt) => {
                      setExportError(null)
                      setFormat(fmt as ExportFmt)
                    }}
                  />
                </ToolField>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <ToolField label={copy.phWidth}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={16}
                      max={4096}
                      step={1}
                      value={phWInput}
                      onChange={(e) => setPhWInput(e.target.value)}
                      onBlur={() => setPhWInput(String(clampedPhW))}
                    />
                  </ToolField>
                  <ToolField label={copy.phHeight}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={16}
                      max={4096}
                      step={1}
                      value={phHInput}
                      onChange={(e) => setPhHInput(e.target.value)}
                      onBlur={() => setPhHInput(String(clampedPhH))}
                    />
                  </ToolField>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {PH_QUICK_SIZES.map(([w, h]) => (
                    <button
                      key={`${w}x${h}`}
                      type="button"
                      onClick={() => {
                        setPhWInput(String(w))
                        setPhHInput(String(h))
                      }}
                      className={`cursor-pointer border px-1.5 py-1.5 text-center pt-mono text-[11px] font-semibold transition-all ${
                        clampedPhW === w && clampedPhH === h
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {w}×{h}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <ToolField label={copy.phBg}>
                    <input
                      type="color"
                      value={phBg}
                      onChange={(e) => setPhBg(e.target.value)}
                      className="h-9 w-full cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                  </ToolField>
                  <ToolField label={copy.phText}>
                    <input
                      type="color"
                      value={phText}
                      onChange={(e) => setPhText(e.target.value)}
                      className="h-9 w-full cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                    />
                  </ToolField>
                </div>

                <ToolField label={copy.phCustomLabel}>
                  <ToolInput
                    size="sm"
                    value={phLabel}
                    onChange={(e) => setPhLabel(e.target.value)}
                    placeholder={`${clampedPhW} × ${clampedPhH}`}
                  />
                </ToolField>

                <ToolToggle
                  checked={phGrid}
                  onChange={setPhGrid}
                  label={copy.phShowGrid}
                />
              </>
            )}

            {exportError && (
              <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                {exportError}
              </div>
            )}
          </div>

          {/* Live Canvas Preview Stage */}
          <CheckerboardStage className="min-h-[260px] lg:min-h-[clamp(280px,calc(100svh-18.5rem),540px)]">
            {tab === 'og' ? (
              <canvas
                ref={ogCanvasRef}
                className="max-h-[clamp(240px,calc(100svh-19rem),520px)] max-w-full shadow-md"
              />
            ) : (
              <canvas
                ref={phCanvasRef}
                className="max-h-[clamp(240px,calc(100svh-19rem),520px)] max-w-full shadow-sm"
              />
            )}
          </CheckerboardStage>
        </div>
      </ToolPanel>
    </div>
  )
}
