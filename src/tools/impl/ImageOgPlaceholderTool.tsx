import { Download, Image as ImageIcon, LayoutTemplate } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage } from '#/tools/image/ImageDropzone'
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
  // Placeholder tab
  phWidth: string
  phHeight: string
  phBg: string
  phText: string
  phCustomLabel: string
  phShowGrid: string
  downloadPng: string
  downloadSvg: string
  copyDataUri: string
  previewTitle: (w: number, h: number) => string
  unsupportedSuffix: string
  exportError: string
}

const COPY: Record<LocaleId, OgCopy> = {
  en: {
    tabOg: 'Social OG Card Generator',
    tabPlaceholder: 'Placeholder Image Generator',
    sizePreset: 'Card Dimensions',
    themeLabel: 'Visual Theme',
    badgeLabel: 'Top Eyebrow / Tag',
    titleLabel: 'Headline Title',
    subtitleLabel: 'Subtitle / Summary',
    footerLabel: 'Footer / Domain / Author',
    emojiLabel: 'Emblem / Emoji',
    formatLabel: 'Export Format',
    downloadOg: 'Download Social Card',
    phWidth: 'Width (px)',
    phHeight: 'Height (px)',
    phBg: 'Background Color',
    phText: 'Text Color',
    phCustomLabel: 'Custom Label (leave blank for W×H)',
    phShowGrid: 'Draw diagonal & dimension guides',
    downloadPng: 'Download PNG',
    downloadSvg: 'Download SVG',
    copyDataUri: 'Copy SVG Data URI',
    previewTitle: (w, h) => `Live Preview (${w} × ${h} px)`,
    unsupportedSuffix: ' (Unsupported)',
    exportError: 'Export failed in this browser. Try PNG or JPEG format.',
  },
  'zh-CN': {
    tabOg: '社媒 OG 封面卡片生成',
    tabPlaceholder: '开发占位图生成器',
    sizePreset: '卡片尺寸预设',
    themeLabel: '视觉配色风格',
    badgeLabel: '顶部标签 / 分类徽章',
    titleLabel: '主标题',
    subtitleLabel: '副标题 / 简介',
    footerLabel: '底部署名 / 域名',
    emojiLabel: '徽标 / Emoji',
    formatLabel: '导出格式',
    downloadOg: '导出高清封面图',
    phWidth: '宽度（px）',
    phHeight: '高度（px）',
    phBg: '背景颜色',
    phText: '文字颜色',
    phCustomLabel: '自定义文案（留空自动显示宽高）',
    phShowGrid: '显示网格与对角参考线',
    downloadPng: '下载 PNG',
    downloadSvg: '下载 SVG',
    copyDataUri: '复制 SVG Data URI',
    previewTitle: (w, h) => `实时预览（${w} × ${h} px）`,
    unsupportedSuffix: '（当前浏览器不支持）',
    exportError: '当前浏览器不支持导出该格式，请改用 PNG 或 JPEG 格式。',
  },
  ja: {
    tabOg: 'OGP・SNSカード生成',
    tabPlaceholder: 'ダミー・プレースホルダー画像',
    sizePreset: 'カードサイズ',
    themeLabel: 'テーマカラー',
    badgeLabel: '上部タグ / カテゴリ',
    titleLabel: 'メインタイトル',
    subtitleLabel: 'サブタイトル / 概要',
    footerLabel: 'フッター / ドメイン',
    emojiLabel: 'アイコン / 絵文字',
    formatLabel: '出力形式',
    downloadOg: 'OGP画像を保存',
    phWidth: '幅 (px)',
    phHeight: '高さ (px)',
    phBg: '背景色',
    phText: '文字色',
    phCustomLabel: '表示テキスト（空欄で幅×高さ）',
    phShowGrid: 'グリッドと対角ガイドを描画',
    downloadPng: 'PNGを保存',
    downloadSvg: 'SVGを保存',
    copyDataUri: 'Data URI をコピー',
    previewTitle: (w, h) => `プレビュー（${w} × ${h} px）`,
    unsupportedSuffix: '（非対応）',
    exportError: 'このブラウザでは書き出しに失敗しました。PNG または JPEG をお試しください。',
  },
}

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
  const [badge, setBadge] = useState('')
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [footer, setFooter] = useState('')
  const [emoji, setEmoji] = useState('')
  const [format, setFormat] = useState<ExportFmt>('image/png')
  const [webpSupported, setWebpSupported] = useState(true)
  const [exportError, setExportError] = useState<string | null>(null)
  const ogCanvasRef = useRef<HTMLCanvasElement>(null)

  // Placeholder state
  const [phW, setPhW] = useState(800)
  const [phH, setPhH] = useState(450)
  const [phBg, setPhBg] = useState('#e2e8f0')
  const [phText, setPhText] = useState('#475569')
  const [phLabel, setPhLabel] = useState('')
  const [phGrid, setPhGrid] = useState(true)
  const phCanvasRef = useRef<HTMLCanvasElement>(null)

  const [ogW, ogH] = ogSize.split('x').map(Number)
  const clampedPhW = Number.isFinite(phW) ? Math.round(Math.max(16, Math.min(4096, phW))) : 800
  const clampedPhH = Number.isFinite(phH) ? Math.round(Math.max(16, Math.min(4096, phH))) : 450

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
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
      </div>

      {tab === 'og' ? (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <ToolPanel title={copy.tabOg}>
            <div className="space-y-3">
              <ToolField label={copy.sizePreset}>
                <ToolSelect
                  value={ogSize}
                  onChange={(e) =>
                    setOgSize(e.target.value as '1200x630' | '1200x675' | '1080x1080' | '1280x720')
                  }
                >
                  <option value="1200x630">1200 × 630 (Open Graph / Blog)</option>
                  <option value="1200x675">1200 × 675 (X / Twitter 16:9)</option>
                  <option value="1280x720">1280 × 720 (YouTube Thumbnail)</option>
                  <option value="1080x1080">1080 × 1080 (Square Social)</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.themeLabel}>
                <ToolSelect
                  value={themeId}
                  onChange={(e) => setThemeId(e.target.value as OgThemeId)}
                >
                  {OG_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <div className="grid grid-cols-[1fr_76px] gap-2">
                <ToolField label={copy.badgeLabel}>
                  <ToolInput
                    value={badge}
                    placeholder="ANNOUNCEMENT"
                    onChange={(e) => setBadge(e.target.value)}
                  />
                </ToolField>
                <ToolField label={copy.emojiLabel}>
                  <ToolInput
                    value={emoji}
                    placeholder="✨"
                    onChange={(e) => setEmoji(e.target.value)}
                  />
                </ToolField>
              </div>

              <ToolField label={copy.titleLabel}>
                <ToolInput
                  value={title}
                  placeholder="Your Headline Here"
                  onChange={(e) => setTitle(e.target.value)}
                />
              </ToolField>

              <ToolField label={copy.subtitleLabel}>
                <ToolInput
                  value={subtitle}
                  placeholder="Short description or tagline..."
                  onChange={(e) => setSubtitle(e.target.value)}
                />
              </ToolField>

              <ToolField label={copy.footerLabel}>
                <ToolInput
                  value={footer}
                  placeholder="example.com"
                  onChange={(e) => setFooter(e.target.value)}
                />
              </ToolField>

              <ToolField label={copy.formatLabel}>
                <ToolSelect
                  value={format}
                  onChange={(e) => {
                    setExportError(null)
                    setFormat(e.target.value as ExportFmt)
                  }}
                >
                  <option value="image/png">PNG (.png)</option>
                  <option value="image/webp" disabled={!webpSupported}>
                    WebP (.webp){webpSupported ? '' : copy.unsupportedSuffix}
                  </option>
                  <option value="image/jpeg">JPEG (.jpg)</option>
                </ToolSelect>
              </ToolField>

              {exportError && (
                <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                  {exportError}
                </div>
              )}

              <ToolButton
                variant="primary"
                className="w-full"
                onClick={async () => {
                  if (!ogCanvasRef.current) return
                  setExportError(null)
                  try {
                    const blob = await canvasToBlob(ogCanvasRef.current, format, 0.94)
                    downloadBlob(blob, `og-card-${ogSize}.${FORMAT_META[format].ext}`)
                  } catch (err) {
                    setExportError(err instanceof Error ? err.message : copy.exportError)
                  }
                }}
              >
                <Download className="h-4 w-4" />
                <span>{copy.downloadOg}</span>
              </ToolButton>
            </div>
          </ToolPanel>

          <ToolPanel title={copy.previewTitle(ogW, ogH)}>
            <CheckerboardStage className="min-h-[320px]">
              <canvas ref={ogCanvasRef} className="max-h-[540px] max-w-full shadow-md" />
            </CheckerboardStage>
          </ToolPanel>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
          <ToolPanel title={copy.tabPlaceholder}>
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <ToolField label={copy.phWidth}>
                  <ToolInput
                    type="number"
                    min={16}
                    max={4096}
                    step={1}
                    value={phW}
                    onChange={(e) => setPhW(Number(e.target.value) || 800)}
                    onBlur={() => setPhW(clampedPhW)}
                  />
                </ToolField>
                <ToolField label={copy.phHeight}>
                  <ToolInput
                    type="number"
                    min={16}
                    max={4096}
                    step={1}
                    value={phH}
                    onChange={(e) => setPhH(Number(e.target.value) || 450)}
                    onBlur={() => setPhH(clampedPhH)}
                  />
                </ToolField>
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
                  value={phLabel}
                  onChange={(e) => setPhLabel(e.target.value)}
                  placeholder={`${clampedPhW} × ${clampedPhH}`}
                />
              </ToolField>

              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={phGrid}
                  onChange={(e) => setPhGrid(e.target.checked)}
                  className="accent-[var(--pt-accent)]"
                />
                <span>{copy.phShowGrid}</span>
              </label>

              {exportError && (
                <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                  {exportError}
                </div>
              )}

              <div className="space-y-2 pt-1">
                <ToolButton
                  variant="primary"
                  className="w-full"
                  onClick={async () => {
                    if (!phCanvasRef.current) return
                    setExportError(null)
                    try {
                      const blob = await canvasToBlob(phCanvasRef.current, 'image/png', 1)
                      downloadBlob(blob, `placeholder-${clampedPhW}x${clampedPhH}.png`)
                    } catch (err) {
                      setExportError(err instanceof Error ? err.message : copy.exportError)
                    }
                  }}
                >
                  <Download className="h-4 w-4" />
                  <span>{copy.downloadPng}</span>
                </ToolButton>
                <div className="flex gap-2">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      downloadBlob(
                        new Blob([placeholderSvg], { type: 'image/svg+xml' }),
                        `placeholder-${clampedPhW}x${clampedPhH}.svg`,
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.downloadSvg}</span>
                  </ToolButton>
                  <CopyButton value={placeholderDataUri} label={copy.copyDataUri} />
                </div>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel title={copy.previewTitle(clampedPhW, clampedPhH)}>
            <CheckerboardStage className="min-h-[300px]">
              <canvas ref={phCanvasRef} className="max-h-[500px] max-w-full shadow-sm" />
            </CheckerboardStage>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
