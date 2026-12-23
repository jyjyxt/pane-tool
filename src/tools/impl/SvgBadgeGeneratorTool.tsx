import {
  Download,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type BadgeStyle = 'flat' | 'flat-square' | 'plastic' | 'for-the-badge'

interface BadgeConfig {
  id: string
  label: string
  message: string
  labelColor: string
  color: string
  icon: string
  style: BadgeStyle
}

const PRESET_BADGES: Array<Omit<BadgeConfig, 'id'>> = [
  { label: 'build', message: 'passing', labelColor: '#555555', color: '#4c1', icon: '✓', style: 'flat' },
  { label: 'version', message: 'v2.4.0', labelColor: '#374151', color: '#2563eb', icon: '★', style: 'flat' },
  { label: 'license', message: 'MIT', labelColor: '#3f3f46', color: '#7c3aed', icon: '§', style: 'flat-square' },
  { label: 'coverage', message: '98.4%', labelColor: '#444444', color: '#059669', icon: '◆', style: 'plastic' },
  { label: 'TypeScript', message: 'STRICT', labelColor: '#1e293b', color: '#3178c6', icon: 'TS', style: 'for-the-badge' },
  { label: 'privacy', message: '100% local', labelColor: '#18181b', color: '#f5326f', icon: '🔒', style: 'flat' },
  { label: 'PRs', message: 'welcome', labelColor: '#555555', color: '#ea580c', icon: '↗', style: 'flat' },
  { label: 'status', message: 'operational', labelColor: '#334155', color: '#10b981', icon: '●', style: 'flat-square' },
]

const COLOR_SWATCHES = [
  { name: 'Bright Green', hex: '#4c1' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Royal Blue', hex: '#2563eb' },
  { name: 'Cyan', hex: '#0891b2' },
  { name: 'Violet', hex: '#7c3aed' },
  { name: 'Rose', hex: '#f5326f' },
  { name: 'Orange', hex: '#ea580c' },
  { name: 'Amber', hex: '#d97706' },
  { name: 'Red', hex: '#dc2626' },
  { name: 'Slate', hex: '#475569' },
]

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function estimateTextWidth(text: string, isForTheBadge: boolean): number {
  let units = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 65
    if (code > 0x2e80) {
      units += isForTheBadge ? 11.5 : 10.5
    } else if ('ilI1|.,:;\'!'.includes(ch)) {
      units += isForTheBadge ? 5.2 : 4.2
    } else if ('mwMW@#%&'.includes(ch)) {
      units += isForTheBadge ? 10.5 : 8.8
    } else if (ch === ' ') {
      units += isForTheBadge ? 5 : 4
    } else if (code >= 65 && code <= 90) {
      units += isForTheBadge ? 8.6 : 7.4
    } else {
      units += isForTheBadge ? 7.6 : 6.4
    }
  }
  return Math.ceil(units)
}

function contrastTextColor(hex: string): string {
  const clean = hex.replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  if (full.length !== 6) return '#ffffff'
  const r = Number.parseInt(full.slice(0, 2), 16)
  const g = Number.parseInt(full.slice(2, 4), 16)
  const b = Number.parseInt(full.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.68 ? '#111827' : '#ffffff'
}

function toPickerHex(value: string, fallback: string): string {
  const trimmed = value.trim()
  const hex = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    return `#${hex.toLowerCase()}`
  }
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`.toLowerCase()
  }
  return fallback
}

function hashBadgeKey(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

function buildBadgeSvg(cfg: BadgeConfig): { svg: string; width: number; height: number } {
  const isFTB = cfg.style === 'for-the-badge'
  const height = isFTB ? 28 : 20
  const radius = cfg.style === 'flat-square' || isFTB ? 0 : cfg.style === 'plastic' ? 4 : 3

  const rawLeft = [cfg.icon.trim(), cfg.label.trim()].filter(Boolean).join(' ')
  const leftText = isFTB ? rawLeft.toUpperCase() : rawLeft
  const rightText = isFTB ? cfg.message.trim().toUpperCase() : cfg.message.trim()

  const padX = isFTB ? 10 : 7
  const leftW = leftText ? estimateTextWidth(leftText, isFTB) + padX * 2 : 0
  const rightW = Math.max(24, estimateTextWidth(rightText || ' ', isFTB) + padX * 2)
  const totalW = leftW + rightW

  const leftInk = contrastTextColor(cfg.labelColor)
  const rightInk = contrastTextColor(cfg.color)

  const fontSize = isFTB ? 10 : 11
  const textY = isFTB ? 17.5 : 14
  const fontWeight = isFTB ? '700' : '500'
  const letterSpacing = isFTB ? '0.8' : '0'

  const uid = hashBadgeKey(
    `${cfg.style}|${cfg.icon}|${cfg.label}|${cfg.message}|${cfg.labelColor}|${cfg.color}|${totalW}x${height}`,
  )
  const gradId = `s-${uid}`
  const clipId = `r-${uid}`

  const gradDef =
    cfg.style === 'plastic'
      ? `<linearGradient id="${gradId}" x2="0" y2="100%"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".1" stop-color="#aaa" stop-opacity=".1"/><stop offset=".9" stop-color="#000" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>`
      : cfg.style === 'flat'
        ? `<linearGradient id="${gradId}" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>`
        : ''

  const overlayRect = gradDef
    ? `<rect width="${totalW}" height="${height}" fill="url(#${gradId})"/>`
    : ''

  const titleText = `${cfg.label}: ${cfg.message}`.trim()
  const leftCenterX = leftW / 2
  const rightCenterX = leftW + rightW / 2

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${height}" role="img" aria-label="${escapeXml(titleText)}">`,
    `<title>${escapeXml(titleText)}</title>`,
    gradDef ? `<defs>${gradDef}</defs>` : '',
    `<clipPath id="${clipId}"><rect width="${totalW}" height="${height}" rx="${radius}" fill="#fff"/></clipPath>`,
    `<g clip-path="url(#${clipId})">`,
    leftW > 0 ? `<rect width="${leftW}" height="${height}" fill="${escapeXml(cfg.labelColor)}"/>` : '',
    `<rect x="${leftW}" width="${rightW}" height="${height}" fill="${escapeXml(cfg.color)}"/>`,
    overlayRect,
    `</g>`,
    `<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="${fontSize}" font-weight="${fontWeight}" letter-spacing="${letterSpacing}">`,
    leftW > 0
      ? `<text x="${leftCenterX}" y="${textY + 1}" fill="#010101" fill-opacity=".28">${escapeXml(leftText)}</text><text x="${leftCenterX}" y="${textY}" fill="${leftInk}">${escapeXml(leftText)}</text>`
      : '',
    `<text x="${rightCenterX}" y="${textY + 1}" fill="#010101" fill-opacity=".28">${escapeXml(rightText)}</text><text x="${rightCenterX}" y="${textY}" fill="${rightInk}">${escapeXml(rightText)}</text>`,
    `</g>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('')

  return { svg, width: totalW, height }
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

const COPY: Record<
  LocaleId,
  {
    previewEyebrow: string
    previewTitle: string
    editorEyebrow: string
    editorTitle: string
    codeEyebrow: string
    codeTitle: string
    shelfEyebrow: string
    shelfTitle: string
    labelField: string
    msgField: string
    iconField: string
    styleField: string
    leftColorField: string
    rightColorField: string
    presetsLabel: string
    addToRowBtn: string
    downloadSvgBtn: string
    downloadPngBtn: string
    lightBg: string
    darkBg: string
    tabSvg: string
    tabDataUri: string
    tabHtml: string
    tabRowMd: string
    shelfEmpty: string
    clearShelf: string
    copyRowHtml: string
  }
> = {
  en: {
    previewEyebrow: 'Live Vector Shield',
    previewTitle: 'README Light & Dark Preview',
    editorEyebrow: 'Badge Designer',
    editorTitle: 'Customize Text, Style & Colors',
    codeEyebrow: 'Zero-Dependency Export',
    codeTitle: 'Embed Code & Snippets',
    shelfEyebrow: 'README Badge Row Builder',
    shelfTitle: 'Compose Multi-Badge Strip',
    labelField: 'Left Label',
    msgField: 'Right Value / Status',
    iconField: 'Prefix Glyph / Emoji (optional)',
    styleField: 'Shield Style',
    leftColorField: 'Label Color',
    rightColorField: 'Value Accent Color',
    presetsLabel: 'One-Click Presets',
    addToRowBtn: 'Add to Badge Row',
    downloadSvgBtn: 'Download .SVG',
    downloadPngBtn: 'Export @2× PNG',
    lightBg: 'GitHub Light',
    darkBg: 'GitHub Dark',
    tabSvg: 'Inline SVG',
    tabDataUri: 'Data URI',
    tabHtml: 'HTML <img>',
    tabRowMd: 'Row HTML Strip',
    shelfEmpty: 'Add badges to build a multi-badge README header strip.',
    clearShelf: 'Clear Row',
    copyRowHtml: 'Copy Row HTML',
  },
  'zh-CN': {
    previewEyebrow: '实时矢量徽章',
    previewTitle: 'README 浅色 / 深色背景实时预览',
    editorEyebrow: '徽章属性编辑',
    editorTitle: '自定义文案、风格与配色',
    codeEyebrow: '零外链依赖代码导出',
    codeTitle: 'SVG / Data URI / HTML 嵌入代码',
    shelfEyebrow: 'README 徽章排布栏',
    shelfTitle: '组合多枚徽章横条',
    labelField: '左侧标签 (Label)',
    msgField: '右侧状态值 (Message)',
    iconField: '前置符号 / Emoji（可选）',
    styleField: '徽章样式',
    leftColorField: '左侧背景色',
    rightColorField: '右侧强调色',
    presetsLabel: '常用开源项目预设',
    addToRowBtn: '加入徽章排布栏',
    downloadSvgBtn: '下载 .SVG 文件',
    downloadPngBtn: '导出 2× 高清 PNG',
    lightBg: '浅色 README 背景',
    darkBg: '深色 README 背景',
    tabSvg: '内联 SVG 源码',
    tabDataUri: 'Data URI',
    tabHtml: 'HTML <img>',
    tabRowMd: '多徽章横条 HTML',
    shelfEmpty: '点击「加入徽章排布栏」即可组合多枚徽章，一键复制整行嵌入代码。',
    clearShelf: '清空排布栏',
    copyRowHtml: '复制整行 HTML',
  },
  ja: {
    previewEyebrow: 'ライブベクターバッジ',
    previewTitle: 'README ライト＆ダーク背景プレビュー',
    editorEyebrow: 'バッジ設定',
    editorTitle: 'テキスト・スタイル・配色をカスタマイズ',
    codeEyebrow: '外部依存なしコード出力',
    codeTitle: '埋め込みスニペット＆書き出し',
    shelfEyebrow: 'README バッジ行ビルダー',
    shelfTitle: '複数バッジストリップ作成',
    labelField: '左ラベル',
    msgField: '右ステータス / 値',
    iconField: 'アイコン文字 / 絵文字（任意）',
    styleField: 'バッジスタイル',
    leftColorField: '左背景色',
    rightColorField: '右アクセント色',
    presetsLabel: '定番プリセット',
    addToRowBtn: 'バッジ行に追加',
    downloadSvgBtn: '.SVG を保存',
    downloadPngBtn: '2× PNG を書き出し',
    lightBg: 'GitHub ライト',
    darkBg: 'GitHub ダーク',
    tabSvg: 'インライン SVG',
    tabDataUri: 'Data URI',
    tabHtml: 'HTML <img>',
    tabRowMd: '複数行 HTML',
    shelfEmpty: '「バッジ行に追加」で README 用の複数バッジストリップを組み立てられます。',
    clearShelf: '行をクリア',
    copyRowHtml: '行 HTML をコピー',
  },
}

export function SvgBadgeGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [label, setLabel] = useState('build')
  const [message, setMessage] = useState('passing')
  const [icon, setIcon] = useState('✓')
  const [labelColor, setLabelColor] = useState('#555555')
  const [color, setColor] = useState('#4c1')
  const [style, setStyle] = useState<BadgeStyle>('flat')
  const [codeTab, setCodeTab] = useState<'svg' | 'datauri' | 'html' | 'row'>('svg')
  const [rowBadges, setRowBadges] = useState<BadgeConfig[]>([
    { id: 'init-1', ...PRESET_BADGES[0] },
    { id: 'init-2', ...PRESET_BADGES[1] },
    { id: 'init-3', ...PRESET_BADGES[2] },
  ])

  const currentConfig: BadgeConfig = useMemo(
    () => ({ id: 'current', label, message, icon, labelColor, color, style }),
    [label, message, icon, labelColor, color, style],
  )

  const built = useMemo(() => buildBadgeSvg(currentConfig), [currentConfig])
  const dataUri = useMemo(() => svgToDataUri(built.svg), [built.svg])
  const htmlImg = useMemo(
    () =>
      `<img src="${dataUri}" alt="${escapeXml(`${label}: ${message}`.trim())}" width="${built.width}" height="${built.height}" />`,
    [dataUri, label, message, built.width, built.height],
  )

  const rowHtml = useMemo(() => {
    if (rowBadges.length === 0) return ''
    const imgs = rowBadges.map((b) => {
      const r = buildBadgeSvg(b)
      return `  <img src="${svgToDataUri(r.svg)}" alt="${escapeXml(`${b.label}: ${b.message}`.trim())}" width="${r.width}" height="${r.height}" />`
    })
    return `<p>\n${imgs.join('\n')}\n</p>`
  }, [rowBadges])

  const activeSnippet =
    codeTab === 'svg'
      ? built.svg
      : codeTab === 'datauri'
        ? dataUri
        : codeTab === 'html'
          ? htmlImg
          : rowHtml

  const downloadSvg = () => {
    const blob = new Blob([built.svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const slug = `${label}-${message}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    a.href = url
    a.download = `badge-${slug || 'shield'}.svg`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1600)
  }

  const downloadPng = () => {
    const scale = 2
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = built.width * scale
      canvas.height = built.height * scale
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.scale(scale, scale)
      ctx.drawImage(img, 0, 0)
      canvas.toBlob((blob) => {
        if (!blob) return
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `badge-${(label || 'shield').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1600)
      }, 'image/png')
    }
    img.src = dataUri
  }

  const addToRow = () => {
    setRowBadges((prev) => [
      ...prev,
      {
        id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        message,
        icon,
        labelColor,
        color,
        style,
      },
    ])
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.previewEyebrow}
        title={copy.previewTitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <ToolButton size="sm" onClick={downloadSvg}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadSvgBtn}</span>
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={downloadPng}>
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{copy.downloadPngBtn}</span>
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={addToRow}>
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addToRowBtn}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#d0d7de] bg-[#ffffff] p-6">
            <span className="pt-mono text-[0.75rem] font-semibold uppercase tracking-wider text-[#57606a]">
              {copy.lightBg} · {built.width}×{built.height}px
            </span>
            <img
              src={dataUri}
              alt={`${label} ${message}`}
              width={built.width}
              height={built.height}
              className="scale-125"
            />
          </div>
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#30363d] bg-[#0d1117] p-6">
            <span className="pt-mono text-[0.75rem] font-semibold uppercase tracking-wider text-[#8b949e]">
              {copy.darkBg} · {built.width}×{built.height}px
            </span>
            <img
              src={dataUri}
              alt={`${label} ${message}`}
              width={built.width}
              height={built.height}
              className="scale-125"
            />
          </div>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ToolPanel eyebrow={copy.editorEyebrow} title={copy.editorTitle} className="lg:col-span-6">
          <div className="space-y-3.5">
            <div>
              <div className="pt-label mb-1.5">{copy.presetsLabel}</div>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_BADGES.map((p) => (
                  <ToolButton
                    key={`${p.label}-${p.message}`}
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setLabel(p.label)
                      setMessage(p.message)
                      setIcon(p.icon)
                      setLabelColor(p.labelColor)
                      setColor(p.color)
                      setStyle(p.style)
                    }}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>
                      {p.label}: {p.message}
                    </span>
                  </ToolButton>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.labelField}>
                <ToolInput value={label} onChange={(e) => setLabel(e.target.value)} />
              </ToolField>
              <ToolField label={copy.msgField}>
                <ToolInput value={message} onChange={(e) => setMessage(e.target.value)} />
              </ToolField>
              <ToolField label={copy.iconField}>
                <ToolInput
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  placeholder="✓ ★ ⚡ 🔒"
                />
              </ToolField>
              <ToolField label={copy.styleField}>
                <ToolSelect
                  value={style}
                  onChange={(e) => setStyle(e.target.value as BadgeStyle)}
                >
                  <option value="flat">flat</option>
                  <option value="flat-square">flat-square</option>
                  <option value="plastic">plastic</option>
                  <option value="for-the-badge">for-the-badge</option>
                </ToolSelect>
              </ToolField>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.leftColorField}>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={toPickerHex(labelColor, '#555555')}
                    onChange={(e) => setLabelColor(e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0.5"
                  />
                  <ToolInput
                    value={labelColor}
                    onChange={(e) => setLabelColor(e.target.value)}
                    className="pt-mono text-xs"
                  />
                </div>
              </ToolField>
              <ToolField label={copy.rightColorField}>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={toPickerHex(color, '#44cc11')}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0.5"
                  />
                  <ToolInput
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="pt-mono text-xs"
                  />
                </div>
              </ToolField>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={`${sw.name} (${sw.hex})`}
                  onClick={() => setColor(sw.hex)}
                  className="h-6 w-6 cursor-pointer rounded-full border border-white/25 transition-transform hover:scale-110"
                  style={{ background: sw.hex }}
                />
              ))}
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.shelfEyebrow}
          title={copy.shelfTitle}
          className="lg:col-span-6"
          actions={
            rowBadges.length > 0 && (
              <div className="flex gap-1.5">
                <CopyButton value={rowHtml} label={copy.copyRowHtml} />
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setRowBadges([])}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.clearShelf}</span>
                </ToolButton>
              </div>
            )
          }
        >
          {rowBadges.length === 0 ? (
            <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-[var(--pt-border)] p-4 text-center text-xs text-[var(--pt-ink-muted)]">
              {copy.shelfEmpty}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4">
                {rowBadges.map((b) => {
                  const r = buildBadgeSvg(b)
                  return (
                    <img
                      key={b.id}
                      src={svgToDataUri(r.svg)}
                      alt={`${b.label}: ${b.message}`}
                      width={r.width}
                      height={r.height}
                    />
                  )
                })}
              </div>
              <div className="space-y-1.5">
                {rowBadges.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--pt-border)] px-3 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ background: b.color }}
                      />
                      <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                        {b.label}: {b.message}
                      </span>
                      <ToolBadge tone="neutral">{b.style}</ToolBadge>
                    </div>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setRowBadges((prev) => prev.filter((item) => item.id !== b.id))}
                    >
                      <Trash2 className="h-3 w-3" />
                    </ToolButton>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ToolPanel>
      </div>

      <ToolPanel
        eyebrow={copy.codeEyebrow}
        title={copy.codeTitle}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['svg', copy.tabSvg],
                ['datauri', copy.tabDataUri],
                ['html', copy.tabHtml],
                ['row', copy.tabRowMd],
              ] as const
            ).map(([k, text]) => (
              <ToolButton
                key={k}
                size="sm"
                variant={codeTab === k ? 'primary' : 'ghost'}
                onClick={() => setCodeTab(k)}
              >
                {text}
              </ToolButton>
            ))}
          </div>
        }
      >
        <CodeOutput value={activeSnippet} className="max-h-56 overflow-auto" />
      </ToolPanel>
    </div>
  )
}
