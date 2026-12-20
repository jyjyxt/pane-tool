import { Download, Palette, Shuffle, SwatchBook } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ExportFormat = 'tailwind-v4' | 'tailwind-v3' | 'css-vars' | 'json'

interface Rgb {
  r: number
  g: number
  b: number
}

interface Oklch {
  l: number
  c: number
  h: number
}

interface ShadeStep {
  step: number
  hex: string
  rgb: Rgb
  oklch: Oklch
  cssOklch: string
  contrastWhite: number
  contrastBlack: number
  isAnchor: boolean
}

const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

// Target OKLCH lightness & relative chroma curve modeled after Tailwind v4 perceptually uniform scales
const TARGET_LIGHTNESS: Record<number, number> = {
  50: 0.972,
  100: 0.938,
  200: 0.875,
  300: 0.792,
  400: 0.695,
  500: 0.605,
  600: 0.525,
  700: 0.445,
  800: 0.372,
  900: 0.305,
  950: 0.228,
}

const CHROMA_FACTOR: Record<number, number> = {
  50: 0.14,
  100: 0.28,
  200: 0.48,
  300: 0.72,
  400: 0.92,
  500: 1.0,
  600: 0.96,
  700: 0.86,
  800: 0.72,
  900: 0.56,
  950: 0.4,
}

const PRESETS: Array<{ name: string; label: string; hex: string }> = [
  { name: 'cobalt', label: 'Electric Cobalt', hex: '#2563eb' },
  { name: 'rose', label: 'Rose Pulse', hex: '#f43f5e' },
  { name: 'emerald', label: 'Emerald Mint', hex: '#10b981' },
  { name: 'amber', label: 'Amber Gold', hex: '#f59e0b' },
  { name: 'violet', label: 'Violet Dusk', hex: '#7c3aed' },
  { name: 'slate', label: 'Graphite Slate', hex: '#475569' },
]

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

function linearToSrgb(c: number): number {
  if (c <= 0.0031308) return 12.92 * c
  return 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}

function rgbToOklch({ r, g, b }: Rgb): Oklch {
  const lr = srgbToLinear(r / 255)
  const lg = srgbToLinear(g / 255)
  const lb = srgbToLinear(b / 255)

  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const bOk = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_

  const C = Math.sqrt(a * a + bOk * bOk)
  let H = (Math.atan2(bOk, a) * 180) / Math.PI
  if (H < 0) H += 360

  return { l: clamp(L, 0, 1), c: C, h: Number.isNaN(H) ? 0 : H }
}

function oklchToLinearRgb(l: number, c: number, h: number): [number, number, number] {
  const rad = (h * Math.PI) / 180
  const a = c * Math.cos(rad)
  const b = c * Math.sin(rad)

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b
  const s_ = l - 0.0894841775 * a - 1.291485548 * b

  const l3 = l_ * l_ * l_
  const m3 = m_ * m_ * m_
  const s3 = s_ * s_ * s_

  const lr = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3
  const lg = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3
  const lb = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3
  return [lr, lg, lb]
}

function inSrgbGamut(lr: number, lg: number, lb: number): boolean {
  const eps = 1e-4
  return lr >= -eps && lr <= 1 + eps && lg >= -eps && lg <= 1 + eps && lb >= -eps && lb <= 1 + eps
}

function oklchToSrgbClamped(l: number, c: number, h: number): { rgb: Rgb; oklch: Oklch } {
  const L = clamp(l, 0, 1)
  const H = ((h % 360) + 360) % 360
  let targetC = Math.max(0, c)

  const initial = oklchToLinearRgb(L, targetC, H)
  if (!inSrgbGamut(initial[0], initial[1], initial[2])) {
    let low = 0
    let high = targetC
    for (let i = 0; i < 18; i++) {
      const mid = (low + high) / 2
      const [r, g, b] = oklchToLinearRgb(L, mid, H)
      if (inSrgbGamut(r, g, b)) low = mid
      else high = mid
    }
    targetC = low
  }

  const [lr, lg, lb] = oklchToLinearRgb(L, targetC, H)
  const r = Math.round(clamp(linearToSrgb(clamp(lr, 0, 1)), 0, 1) * 255)
  const g = Math.round(clamp(linearToSrgb(clamp(lg, 0, 1)), 0, 1) * 255)
  const b = Math.round(clamp(linearToSrgb(clamp(lb, 0, 1)), 0, 1) * 255)

  return {
    rgb: { r, g, b },
    oklch: { l: L, c: targetC, h: H },
  }
}

function parseHexColor(raw: string): Rgb | null {
  const cleaned = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return {
      r: Number.parseInt(cleaned[0] + cleaned[0], 16),
      g: Number.parseInt(cleaned[1] + cleaned[1], 16),
      b: Number.parseInt(cleaned[2] + cleaned[2], 16),
    }
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return {
      r: Number.parseInt(cleaned.slice(0, 2), 16),
      g: Number.parseInt(cleaned.slice(2, 4), 16),
      b: Number.parseInt(cleaned.slice(4, 6), 16),
    }
  }
  const rgbMatch = raw
    .trim()
    .match(/^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})/i)
  if (rgbMatch) {
    return {
      r: clamp(Number(rgbMatch[1]), 0, 255),
      g: clamp(Number(rgbMatch[2]), 0, 255),
      b: clamp(Number(rgbMatch[3]), 0, 255),
    }
  }
  return null
}

function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

function relativeLuminance({ r, g, b }: Rgb): number {
  const lr = srgbToLinear(r / 255)
  const lg = srgbToLinear(g / 255)
  const lb = srgbToLinear(b / 255)
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}

function contrastRatio(a: Rgb, b: Rgb): number {
  const l1 = relativeLuminance(a)
  const l2 = relativeLuminance(b)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

function formatOklch(ok: Oklch): string {
  const lPct = (ok.l * 100).toFixed(1)
  const cVal = ok.c.toFixed(4)
  const hVal = ok.c < 0.002 ? '0' : ok.h.toFixed(1)
  return `oklch(${lPct}% ${cVal} ${hVal})`
}

function sanitizeTokenName(raw: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'brand'
}

function generateScale(
  baseRgb: Rgb,
  lockAnchor: boolean,
  chromaScale: number,
  hueShift: number,
): ShadeStep[] {
  const baseOklch = rgbToOklch(baseRgb)
  const baseHex = rgbToHex(baseRgb)

  // Determine closest shade slot to input lightness
  let closestStep: number = 500
  let minDiff = Number.POSITIVE_INFINITY
  for (const step of SHADE_STEPS) {
    const diff = Math.abs(TARGET_LIGHTNESS[step] - baseOklch.l)
    if (diff < minDiff) {
      minDiff = diff
      closestStep = step
    }
  }

  const peakChroma = Math.min(0.32, (baseOklch.c / Math.max(CHROMA_FACTOR[closestStep], 0.35)) * chromaScale)
  const white: Rgb = { r: 255, g: 255, b: 255 }
  const black: Rgb = { r: 0, g: 0, b: 0 }

  return SHADE_STEPS.map((step) => {
    const isAnchor = step === closestStep
    if (lockAnchor && isAnchor) {
      return {
        step,
        hex: baseHex,
        rgb: baseRgb,
        oklch: baseOklch,
        cssOklch: formatOklch(baseOklch),
        contrastWhite: contrastRatio(baseRgb, white),
        contrastBlack: contrastRatio(baseRgb, black),
        isAnchor: true,
      }
    }

    const targetL = TARGET_LIGHTNESS[step]
    // Subtle hue drift across shadows/highlights for richer palettes
    const stepPosition = (step - 500) / 450
    const shiftedHue = baseOklch.h + hueShift * stepPosition
    const targetC = peakChroma * CHROMA_FACTOR[step]
    const { rgb, oklch } = oklchToSrgbClamped(targetL, targetC, shiftedHue)

    return {
      step,
      hex: rgbToHex(rgb),
      rgb,
      oklch,
      cssOklch: formatOklch(oklch),
      contrastWhite: contrastRatio(rgb, white),
      contrastBlack: contrastRatio(rgb, black),
      isAnchor,
    }
  })
}

function buildSvgStrip(name: string, shades: ShadeStep[]): string {
  const w = 1100
  const h = 160
  const sw = w / shades.length
  const rects = shades
    .map((s, idx) => {
      const x = idx * sw
      const textColor = s.contrastWhite >= s.contrastBlack ? '#ffffff' : '#0f172a'
      return `<g transform="translate(${x.toFixed(1)}, 0)">
  <rect width="${sw.toFixed(1)}" height="${h}" fill="${s.hex}" />
  <text x="12" y="34" fill="${textColor}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="14" font-weight="700">${s.step}</text>
  <text x="12" y="136" fill="${textColor}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="12">${s.hex.toUpperCase()}</text>
</g>`
    })
    .join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<title>${name} Tailwind Color Scale (50-950)</title>
${rects}
</svg>`
}

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    presets: string
    randomize: string
    baseColor: string
    tokenName: string
    lockAnchor: string
    chromaBoost: string
    hueDrift: string
    useOklch: string
    invalidColor: string
    scaleTitle: string
    scaleEyebrow: string
    clickToCopy: string
    copiedHex: string
    anchor: string
    onWhite: string
    onBlack: string
    previewEyebrow: string
    previewTitle: string
    previewCardTitle: string
    previewCardDesc: string
    previewPrimaryBtn: string
    previewSecondaryBtn: string
    previewBadge: string
    previewAlertTitle: string
    previewAlertBody: string
    exportEyebrow: string
    exportTitle: string
    downloadSvg: string
    statBase: string
    statAnchor: string
    statAaWhite: string
    statAaBlack: string
  }
> = {
  en: {
    eyebrow: 'OKLCH Color System',
    title: 'Tailwind Color Scale (50–950)',
    presets: 'Brand Presets',
    randomize: 'Random',
    baseColor: 'Base Brand Color (HEX / RGB)',
    tokenName: 'Palette Token Name',
    lockAnchor: 'Lock exact input hex to closest shade',
    chromaBoost: 'Chroma Intensity',
    hueDrift: 'Warm/Cool Hue Drift',
    useOklch: 'Export OKLCH values (instead of HEX)',
    invalidColor: 'Enter a valid 3/6-digit HEX (e.g. #2563eb) or rgb(r, g, b).',
    scaleEyebrow: '11-Step Perceptual Scale',
    scaleTitle: 'Generated Shades & WCAG Contrast',
    clickToCopy: 'Click any swatch to copy HEX',
    copiedHex: 'Copied',
    anchor: 'BASE',
    onWhite: 'vs #FFF',
    onBlack: 'vs #000',
    previewEyebrow: 'Live Component Preview',
    previewTitle: 'UI Token Check',
    previewCardTitle: 'Design System Surface',
    previewCardDesc:
      'Verify foreground legibility, subtle 50/100 fills, 200/300 hairlines, and 600/700 interactive states.',
    previewPrimaryBtn: 'Primary Action (600)',
    previewSecondaryBtn: 'Secondary (100)',
    previewBadge: 'NEW 500',
    previewAlertTitle: 'Accessible Accent Callout',
    previewAlertBody: 'Uses 50 surface, 200 border, and 800/900 copy tokens for crisp readability.',
    exportEyebrow: 'Design Tokens',
    exportTitle: 'Export Code',
    downloadSvg: 'Download SVG Strip',
    statBase: 'Base OKLCH',
    statAnchor: 'Matched Slot',
    statAaWhite: 'AA on White (≥4.5)',
    statAaBlack: 'AA on Black (≥4.5)',
  },
  'zh-CN': {
    eyebrow: 'OKLCH 感知均匀色阶系统',
    title: 'Tailwind 色阶生成器 (50–950)',
    presets: '品牌预设',
    randomize: '随机主色',
    baseColor: '品牌主色（支持 HEX / RGB）',
    tokenName: '色板变量名',
    lockAnchor: '将输入原色精确锁定到最接近的色阶',
    chromaBoost: '色度饱和增益',
    hueDrift: '明暗色相偏移',
    useOklch: '导出 OKLCH 色值（关闭则导出 HEX）',
    invalidColor: '请输入有效的 3/6 位 HEX（如 #2563eb）或 rgb(r, g, b)。',
    scaleEyebrow: '11 级感知均匀色阶',
    scaleTitle: '生成色卡与 WCAG 对比度',
    clickToCopy: '点击任意色块即可复制 HEX',
    copiedHex: '已复制',
    anchor: '主色',
    onWhite: '白底',
    onBlack: '黑底',
    previewEyebrow: '真实组件预览',
    previewTitle: 'UI 配色落地验证',
    previewCardTitle: '设计系统组件示例',
    previewCardDesc:
      '实时检验 50/100 浅底、200/300 描边、600/700 主按钮与 800/900 深色正文的层次与对比度。',
    previewPrimaryBtn: '主按钮 (600)',
    previewSecondaryBtn: '次按钮 (100)',
    previewBadge: '标签 500',
    previewAlertTitle: '无障碍提示横幅',
    previewAlertBody: '使用 50 背景、200 边框与 800/900 文字，兼顾柔和视觉与高可读性。',
    exportEyebrow: '代码导出',
    exportTitle: '设计系统配置',
    downloadSvg: '导出 SVG 色卡',
    statBase: '基准 OKLCH',
    statAnchor: '匹配档位',
    statAaWhite: '白字 AA 合格档',
    statAaBlack: '黑字 AA 合格档',
  },
  ja: {
    eyebrow: 'OKLCH 知覚均等カラースケール',
    title: 'Tailwind カラースケール生成 (50–950)',
    presets: 'プリセット',
    randomize: 'ランダム',
    baseColor: 'ベースカラー (HEX / RGB)',
    tokenName: 'トークン名',
    lockAnchor: '入力 HEX を最も近い段階に固定',
    chromaBoost: '彩度（クロマ）補正',
    hueDrift: '明暗の色相シフト',
    useOklch: 'OKLCH 形式で出力（OFF で HEX）',
    invalidColor: '有効な 3/6 桁 HEX（例: #2563eb）または rgb(r, g, b) を入力してください。',
    scaleEyebrow: '11 段階スケール',
    scaleTitle: '生成スウォッチ & WCAG コントラスト',
    clickToCopy: 'スウォッチをクリックして HEX をコピー',
    copiedHex: 'コピー済',
    anchor: '基準',
    onWhite: '白背景',
    onBlack: '黒背景',
    previewEyebrow: 'ライブプレビュー',
    previewTitle: 'UI コンポーネント検証',
    previewCardTitle: 'デザインシステム・サーフェス',
    previewCardDesc:
      '50/100 の背景、200/300 の枠線、600/700 のボタン、800/900 の文字視認性をまとめて確認。',
    previewPrimaryBtn: 'プライマリ (600)',
    previewSecondaryBtn: 'セカンダリ (100)',
    previewBadge: 'NEW 500',
    previewAlertTitle: 'アクセシブル通知バナー',
    previewAlertBody: '50 背景・200 枠線・800/900 テキストの組み合わせ例です。',
    exportEyebrow: 'コード出力',
    exportTitle: '設定ファイルのエクスポート',
    downloadSvg: 'SVG スウォッチ保存',
    statBase: '基準 OKLCH',
    statAnchor: '基準スロット',
    statAaWhite: '白文字 AA 適合',
    statAaBlack: '黒文字 AA 適合',
  },
}

export function TailwindColorShadesTool() {
  const c = useLocalizedCopy(COPY)
  const [colorInput, setColorInput] = useState('#2563eb')
  const [paletteName, setPaletteName] = useState('cobalt')
  const [lockAnchor, setLockAnchor] = useState(true)
  const [chromaScale, setChromaScale] = useState(1.0)
  const [hueShift, setHueShift] = useState(0)
  const [useOklch, setUseOklch] = useState(false)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('tailwind-v4')
  const [copiedStep, setCopiedStep] = useState<number | null>(null)

  const parsedRgb = useMemo(() => parseHexColor(colorInput), [colorInput])
  const effectiveRgb = parsedRgb ?? { r: 37, g: 99, b: 235 }
  const pickerHex = useMemo(() => rgbToHex(effectiveRgb), [effectiveRgb])
  const tokenName = useMemo(() => sanitizeTokenName(paletteName), [paletteName])

  const shades = useMemo(
    () => generateScale(effectiveRgb, lockAnchor, chromaScale, hueShift),
    [effectiveRgb, lockAnchor, chromaScale, hueShift],
  )

  const shadeMap = useMemo(() => {
    const map: Record<number, ShadeStep> = {}
    for (const s of shades) map[s.step] = s
    return map
  }, [shades])

  const anchorStep = shades.find((s) => s.isAnchor)?.step ?? 500
  const baseOklch = useMemo(() => rgbToOklch(effectiveRgb), [effectiveRgb])
  const aaWhiteSteps = shades.filter((s) => s.contrastWhite >= 4.5).map((s) => s.step)
  const aaBlackSteps = shades.filter((s) => s.contrastBlack >= 4.5).map((s) => s.step)

  const exportedCode = useMemo(() => {
    const val = (s: ShadeStep) => (useOklch ? s.cssOklch : s.hex)
    if (exportFormat === 'tailwind-v4') {
      const lines = shades.map((s) => `  --color-${tokenName}-${s.step}: ${val(s)};`)
      return `@theme {\n${lines.join('\n')}\n}`
    }
    if (exportFormat === 'tailwind-v3') {
      const lines = shades.map((s) => `        ${s.step}: '${val(s)}',`)
      return `// tailwind.config.js\nexport default {\n  theme: {\n    extend: {\n      colors: {\n        '${tokenName}': {\n${lines.join('\n')}\n        },\n      },\n    },\n  },\n}`
    }
    if (exportFormat === 'css-vars') {
      const lines = shades.map((s) => `  --${tokenName}-${s.step}: ${val(s)};`)
      return `:root {\n${lines.join('\n')}\n}`
    }
    const obj: Record<string, Record<string, string>> = {
      [tokenName]: Object.fromEntries(shades.map((s) => [String(s.step), val(s)])),
    }
    return JSON.stringify(obj, null, 2)
  }, [shades, tokenName, exportFormat, useOklch])

  const handleRandomize = () => {
    const hue = Math.floor(Math.random() * 360)
    const { rgb } = oklchToSrgbClamped(0.58 + Math.random() * 0.1, 0.16 + Math.random() * 0.08, hue)
    setColorInput(rgbToHex(rgb))
    setPaletteName('brand')
  }

  const handleCopySwatch = async (step: ShadeStep) => {
    try {
      await navigator.clipboard.writeText(useOklch ? step.cssOklch : step.hex)
      setCopiedStep(step.step)
      window.setTimeout(() => setCopiedStep((prev) => (prev === step.step ? null : prev)), 1300)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleDownloadSvg = () => {
    const svg = buildSvgStrip(tokenName, shades)
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${tokenName}-tailwind-scale.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={c.eyebrow}
        title={c.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton variant="secondary" size="sm" onClick={handleRandomize}>
              <Shuffle className="h-3.5 w-3.5" />
              {c.randomize}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={handleDownloadSvg}>
              <Download className="h-3.5 w-3.5" />
              {c.downloadSvg}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <span className="pt-label mr-1">{c.presets}</span>
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                setColorInput(p.hex)
                setPaletteName(p.name)
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)]"
            >
              <span
                className="inline-block h-3 w-3 rounded-full border border-black/15"
                style={{ backgroundColor: p.hex }}
              />
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <ToolField label={c.baseColor}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={pickerHex}
                onChange={(e) => setColorInput(e.target.value)}
                aria-label={c.baseColor}
                className="h-9 w-11 shrink-0 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
              />
              <ToolInput
                value={colorInput}
                onChange={(e) => setColorInput(e.target.value)}
                placeholder="#2563eb"
                className="pt-mono w-full"
              />
            </div>
            {!parsedRgb && (
              <p className="mt-1 text-xs text-[var(--pt-danger)]">{c.invalidColor}</p>
            )}
          </ToolField>

          <ToolField label={c.tokenName}>
            <ToolInput
              value={paletteName}
              onChange={(e) => setPaletteName(e.target.value)}
              placeholder="brand"
              className="pt-mono"
            />
          </ToolField>

          <ToolField label={c.chromaBoost} hint={`${Math.round(chromaScale * 100)}%`}>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.05}
              value={chromaScale}
              onChange={(e) => setChromaScale(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={c.hueDrift} hint={`${hueShift > 0 ? '+' : ''}${hueShift}°`}>
            <input
              type="range"
              min={-25}
              max={25}
              step={1}
              value={hueShift}
              onChange={(e) => setHueShift(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
          </ToolField>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-[var(--pt-border)] pt-3">
          <ToolToggle checked={lockAnchor} onChange={setLockAnchor} label={c.lockAnchor} />
          <ToolToggle checked={useOklch} onChange={setUseOklch} label={c.useOklch} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={c.statBase} value={`${(baseOklch.l * 100).toFixed(0)}% / ${baseOklch.c.toFixed(2)} / ${baseOklch.h.toFixed(0)}°`} />
          <StatTile label={c.statAnchor} value={`${tokenName}-${anchorStep}`} sub={pickerHex.toUpperCase()} />
          <StatTile
            label={c.statAaWhite}
            value={aaWhiteSteps.length ? `${aaWhiteSteps[0]}–${aaWhiteSteps[aaWhiteSteps.length - 1]}` : '—'}
            sub={`${aaWhiteSteps.length}/11`}
          />
          <StatTile
            label={c.statAaBlack}
            value={aaBlackSteps.length ? `${aaBlackSteps[0]}–${aaBlackSteps[aaBlackSteps.length - 1]}` : '—'}
            sub={`${aaBlackSteps.length}/11`}
          />
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={c.scaleEyebrow}
        title={c.scaleTitle}
        actions={
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
            <SwatchBook className="h-3.5 w-3.5" />
            {c.clickToCopy}
          </span>
        }
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-11">
          {shades.map((s) => {
            const textOnSwatch = s.contrastWhite >= s.contrastBlack ? '#ffffff' : '#0f172a'
            const isCopied = copiedStep === s.step
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => handleCopySwatch(s)}
                className="group flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] text-left transition-transform hover:-translate-y-0.5"
              >
                <div
                  className="relative flex h-24 w-full flex-col justify-between p-2"
                  style={{ backgroundColor: s.hex, color: textOnSwatch }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="pt-mono text-xs font-bold">{s.step}</span>
                    {s.isAnchor && (
                      <span
                        className="rounded px-1 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider"
                        style={{
                          backgroundColor:
                            textOnSwatch === '#ffffff' ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.14)',
                        }}
                      >
                        {c.anchor}
                      </span>
                    )}
                  </div>
                  <div className="pt-mono text-xs font-semibold">
                    {isCopied ? c.copiedHex : s.hex.toUpperCase()}
                  </div>
                </div>
                <div className="space-y-1 p-1.5 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  <div className="flex items-center justify-between">
                    <span>{c.onWhite}</span>
                    <span
                      className={
                        s.contrastWhite >= 4.5
                          ? 'font-bold text-[var(--pt-success)]'
                          : 'text-[var(--pt-ink-muted)]'
                      }
                    >
                      {s.contrastWhite.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{c.onBlack}</span>
                    <span
                      className={
                        s.contrastBlack >= 4.5
                          ? 'font-bold text-[var(--pt-success)]'
                          : 'text-[var(--pt-ink-muted)]'
                      }
                    >
                      {s.contrastBlack.toFixed(1)}
                    </span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-12">
        <ToolPanel eyebrow={c.previewEyebrow} title={c.previewTitle} className="lg:col-span-5">
          <div className="space-y-4">
            <div
              className="rounded-lg border p-4"
              style={{
                backgroundColor: shadeMap[50].hex,
                borderColor: shadeMap[200].hex,
                color: shadeMap[950].hex,
              }}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-bold text-sm" style={{ color: shadeMap[900].hex }}>
                  {c.previewCardTitle}
                </span>
                <span
                  className="rounded-full px-2 py-0.5 pt-mono text-[0.75rem] font-bold"
                  style={{
                    backgroundColor: shadeMap[500].hex,
                    color: shadeMap[500].contrastWhite >= shadeMap[500].contrastBlack ? '#fff' : '#0f172a',
                  }}
                >
                  {c.previewBadge}
                </span>
              </div>
              <p className="mb-4 text-xs leading-relaxed" style={{ color: shadeMap[800].hex }}>
                {c.previewCardDesc}
              </p>
              <div className="flex flex-wrap gap-2">
                <span
                  className="inline-flex items-center rounded-md px-3 py-1.5 text-xs font-semibold shadow-sm"
                  style={{
                    backgroundColor: shadeMap[600].hex,
                    color: shadeMap[600].contrastWhite >= shadeMap[600].contrastBlack ? '#fff' : '#0f172a',
                  }}
                >
                  {c.previewPrimaryBtn}
                </span>
                <span
                  className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: shadeMap[100].hex,
                    borderColor: shadeMap[300].hex,
                    color: shadeMap[800].hex,
                  }}
                >
                  {c.previewSecondaryBtn}
                </span>
              </div>
            </div>

            <div
              className="rounded-lg border-l-4 p-3.5"
              style={{
                backgroundColor: shadeMap[50].hex,
                borderColor: shadeMap[500].hex,
              }}
            >
              <div className="text-xs font-bold" style={{ color: shadeMap[900].hex }}>
                {c.previewAlertTitle}
              </div>
              <div className="mt-1 text-xs" style={{ color: shadeMap[700].hex }}>
                {c.previewAlertBody}
              </div>
            </div>

            <div
              className="flex items-center justify-between rounded-lg p-3.5"
              style={{
                backgroundColor: shadeMap[950].hex,
                color: shadeMap[100].hex,
              }}
            >
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4" style={{ color: shadeMap[400].hex }} />
                <span className="pt-mono text-xs font-semibold">
                  dark-surface ({tokenName}-950 / 400)
                </span>
              </div>
              <ToolBadge tone="neutral">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: shadeMap[400].hex }}
                />
                {shadeMap[400].hex}
              </ToolBadge>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={c.exportEyebrow}
          title={c.exportTitle}
          className="lg:col-span-7"
          actions={<CopyButton value={exportedCode} />}
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                ['tailwind-v4', 'Tailwind v4 (@theme)'],
                ['tailwind-v3', 'Tailwind v3'],
                ['css-vars', 'CSS Variables'],
                ['json', 'JSON'],
              ] as const
            ).map(([id, label]) => (
              <ToolButton
                key={id}
                size="sm"
                variant={exportFormat === id ? 'primary' : 'ghost'}
                onClick={() => setExportFormat(id)}
              >
                {label}
              </ToolButton>
            ))}
          </div>
          <CodeOutput value={exportedCode} copyable={false} className="max-h-80 overflow-auto" />
        </ToolPanel>
      </div>
    </div>
  )
}
