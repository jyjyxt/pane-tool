import { Download, Lock, Palette, RotateCcw, Shuffle, SwatchBook } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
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
  isLocked: boolean
}

const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
type ShadeNumber = (typeof SHADE_STEPS)[number]
type AnchorSlot = 'auto' | ShadeNumber

// Target OKLCH lightness & gamut-relative chroma weight curve modeled after Tailwind v4 perceptually uniform scales
const TARGET_LIGHTNESS: Record<ShadeNumber, number> = {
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

const REL_CHROMA_WEIGHT: Record<ShadeNumber, number> = {
  50: 0.88,
  100: 0.94,
  200: 0.98,
  300: 1.0,
  400: 1.0,
  500: 1.0,
  600: 1.0,
  700: 0.95,
  800: 0.88,
  900: 0.8,
  950: 0.72,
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

function maxSrgbChroma(l: number, h: number): number {
  const L = clamp(l, 0, 1)
  if (L <= 0.0005 || L >= 0.9995) return 0
  const H = ((h % 360) + 360) % 360
  let low = 0
  let high = 0.4
  for (let i = 0; i < 20; i++) {
    const mid = (low + high) / 2
    const [r, g, b] = oklchToLinearRgb(L, mid, H)
    if (inSrgbGamut(r, g, b)) low = mid
    else high = mid
  }
  return low
}

function oklchToSrgbClamped(l: number, c: number, h: number): { rgb: Rgb; oklch: Oklch } {
  const L = clamp(l, 0, 1)
  const H = ((h % 360) + 360) % 360
  const maxC = maxSrgbChroma(L, H)
  const targetC = clamp(c, 0, maxC)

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
  const trimmed = raw.trim()
  const cleaned = trimmed.replace(/^#/, '')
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
  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*(?:,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(?:0|1|0?\.\d+|\d{1,3}%))?|\s+(\d{1,3})\s+(\d{1,3})(?:\s*\/\s*(?:0|1|0?\.\d+|\d{1,3}%))?)\s*\)$/i,
  )
  if (rgbMatch) {
    const r = Number(rgbMatch[1])
    const g = Number(rgbMatch[2] ?? rgbMatch[4])
    const b = Number(rgbMatch[3] ?? rgbMatch[5])
    if (r <= 255 && g <= 255 && b <= 255) {
      return { r, g, b }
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

function findClosestShadeStep(lightness: number): ShadeNumber {
  let closestStep: ShadeNumber = 500
  let minDiff = Number.POSITIVE_INFINITY
  for (const step of SHADE_STEPS) {
    const diff = Math.abs(TARGET_LIGHTNESS[step] - lightness)
    if (diff < minDiff) {
      minDiff = diff
      closestStep = step
    }
  }
  return closestStep
}

function computeLightnessCurve(
  anchorIndex: number,
  anchorL: number,
  lockAnchor: boolean,
): number[] {
  const canonical = SHADE_STEPS.map((s) => TARGET_LIGHTNESS[s])
  if (!lockAnchor) return canonical

  const lastIdx = SHADE_STEPS.length - 1
  const topL =
    anchorIndex === 0
      ? anchorL
      : Math.max(canonical[0], Math.min(0.992, anchorL + 0.012 * anchorIndex))
  const bottomL =
    anchorIndex === lastIdx
      ? anchorL
      : Math.min(canonical[lastIdx], Math.max(0.05, anchorL - 0.018 * (lastIdx - anchorIndex)))

  return canonical.map((targetL, idx) => {
    if (idx === anchorIndex) return anchorL
    if (idx < anchorIndex) {
      const denom = canonical[0] - canonical[anchorIndex]
      const frac =
        denom > 1e-6 ? (targetL - canonical[anchorIndex]) / denom : (anchorIndex - idx) / anchorIndex
      return anchorL + frac * Math.max(0, topL - anchorL)
    }
    const denom = canonical[anchorIndex] - canonical[lastIdx]
    const frac =
      denom > 1e-6
        ? (canonical[anchorIndex] - targetL) / denom
        : (idx - anchorIndex) / (lastIdx - anchorIndex)
    return anchorL - frac * Math.max(0, anchorL - bottomL)
  })
}

function generateScale(
  baseRgb: Rgb,
  lockAnchor: boolean,
  anchorSlot: AnchorSlot,
  chromaScale: number,
  hueShift: number,
): ShadeStep[] {
  const baseOklch = rgbToOklch(baseRgb)
  const baseHex = rgbToHex(baseRgb)

  const anchorStep: ShadeNumber =
    anchorSlot === 'auto' ? findClosestShadeStep(baseOklch.l) : anchorSlot
  const anchorIndex = SHADE_STEPS.indexOf(anchorStep)
  const lightnessCurve = computeLightnessCurve(anchorIndex, baseOklch.l, lockAnchor)
  const maxDriftSpan = Math.max(anchorIndex, SHADE_STEPS.length - 1 - anchorIndex, 1)

  const baseMaxC = maxSrgbChroma(baseOklch.l, baseOklch.h)
  const baseRelChroma = baseMaxC > 0.001 ? clamp(baseOklch.c / baseMaxC, 0, 1) : 0
  const anchorWeight = REL_CHROMA_WEIGHT[anchorStep]
  // Preserve neon high-lightness inputs (e.g. #ffff00) while keeping light tints refined for standard brand colors
  const preserveHighLightnessChroma = baseOklch.c > 0.78 * (1 - baseOklch.l) * 1.15

  const white: Rgb = { r: 255, g: 255, b: 255 }
  const black: Rgb = { r: 0, g: 0, b: 0 }

  return SHADE_STEPS.map((step, idx) => {
    const isAnchor = idx === anchorIndex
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
        isLocked: true,
      }
    }

    const targetL = lightnessCurve[idx]
    // Anchor-pivoted monotonic hue drift across highlights/shadows (zero discontinuity at anchor)
    const driftPosition = (idx - anchorIndex) / maxDriftSpan
    const shiftedHue = ((baseOklch.h + hueShift * driftPosition) % 360 + 360) % 360
    const stepMaxC = maxSrgbChroma(targetL, shiftedHue)
    const refMaxC = preserveHighLightnessChroma
      ? stepMaxC
      : Math.min(stepMaxC, 0.78 * (1 - targetL))
    const weightRatio = REL_CHROMA_WEIGHT[step] / anchorWeight
    const targetC = Math.min(stepMaxC, refMaxC * baseRelChroma * weightRatio * chromaScale)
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
      isLocked: false,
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
    anchorSlotLabel: string
    anchorSlotAuto: string
    resetTuning: string
    chromaBoost: string
    hueDrift: string
    neutralGrayHint: string
    useOklch: string
    invalidColor: string
    scaleTitle: string
    scaleEyebrow: string
    clickToCopyHex: string
    clickToCopyOklch: string
    copiedHex: string
    anchor: string
    locked: string
    unlocked: string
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
    lockAnchor: 'Lock exact input hex to anchor',
    anchorSlotLabel: 'Anchor Slot',
    anchorSlotAuto: 'Auto',
    resetTuning: 'Reset Drift',
    chromaBoost: 'Chroma Intensity',
    hueDrift: 'Warm/Cool Hue Drift',
    neutralGrayHint: 'Neutral gray (0 chroma)',
    useOklch: 'Export OKLCH values (instead of HEX)',
    invalidColor: 'Enter a valid 3/6-digit HEX (e.g. #2563eb) or rgb(r, g, b).',
    scaleEyebrow: '11-Step Perceptual Scale',
    scaleTitle: 'Generated Shades & WCAG Contrast',
    clickToCopyHex: 'Click any swatch to copy HEX',
    clickToCopyOklch: 'Click any swatch to copy OKLCH',
    copiedHex: 'Copied',
    anchor: 'BASE',
    locked: 'LOCKED',
    unlocked: 'UNLOCKED',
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
    lockAnchor: '将输入原色精确锁定到锚点档位',
    anchorSlotLabel: '锚点档位',
    anchorSlotAuto: '自动',
    resetTuning: '重置微调',
    chromaBoost: '色度饱和增益',
    hueDrift: '冷暖色相偏移',
    neutralGrayHint: '中性灰（无色相）',
    useOklch: '导出 OKLCH 色值（关闭则导出 HEX）',
    invalidColor: '请输入有效的 3/6 位 HEX（如 #2563eb）或 rgb(r, g, b)。',
    scaleEyebrow: '11 级感知均匀色阶',
    scaleTitle: '生成色卡与 WCAG 对比度',
    clickToCopyHex: '点击任意色块即可复制 HEX',
    clickToCopyOklch: '点击任意色块即可复制 OKLCH',
    copiedHex: '已复制',
    anchor: '主色',
    locked: '已锁定',
    unlocked: '未锁定',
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
    lockAnchor: '入力 HEX を基準スロットに厳密固定',
    anchorSlotLabel: '基準スロット',
    anchorSlotAuto: '自動',
    resetTuning: '調整リセット',
    chromaBoost: '彩度（クロマ）補正',
    hueDrift: '寒暖・明暗の色相シフト',
    neutralGrayHint: '無彩色（彩度 0）',
    useOklch: 'OKLCH 形式で出力（OFF で HEX）',
    invalidColor: '有効な 3/6 桁 HEX（例: #2563eb）または rgb(r, g, b) を入力してください。',
    scaleEyebrow: '11 段階スケール',
    scaleTitle: '生成スウォッチ & WCAG コントラスト',
    clickToCopyHex: 'スウォッチをクリックして HEX をコピー',
    clickToCopyOklch: 'スウォッチをクリックして OKLCH をコピー',
    copiedHex: 'コピー済',
    anchor: '基準',
    locked: '固定',
    unlocked: '解除',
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
  const [anchorSlot, setAnchorSlot] = useState<AnchorSlot>('auto')
  const [chromaScale, setChromaScale] = useState(1.0)
  const [hueShift, setHueShift] = useState(0)
  const [useOklch, setUseOklch] = useState(false)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('tailwind-v4')
  const [copiedStep, setCopiedStep] = useState<number | null>(null)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const parsedRgb = useMemo(() => parseHexColor(colorInput), [colorInput])
  const effectiveRgb = parsedRgb ?? { r: 37, g: 99, b: 235 }
  const pickerHex = useMemo(() => rgbToHex(effectiveRgb), [effectiveRgb])
  const tokenName = useMemo(() => sanitizeTokenName(paletteName), [paletteName])

  const baseOklch = useMemo(() => rgbToOklch(effectiveRgb), [effectiveRgb])
  const autoClosestStep = useMemo(() => findClosestShadeStep(baseOklch.l), [baseOklch.l])
  const isAchromatic = baseOklch.c < 0.002

  const shades = useMemo(
    () => generateScale(effectiveRgb, lockAnchor, anchorSlot, chromaScale, hueShift),
    [effectiveRgb, lockAnchor, anchorSlot, chromaScale, hueShift],
  )

  const shadeMap = useMemo(() => {
    const map: Record<number, ShadeStep> = {}
    for (const s of shades) map[s.step] = s
    return map
  }, [shades])

  const anchorShade = shades.find((s) => s.isAnchor) ?? shades[5]
  const anchorStep = anchorShade.step
  const aaWhiteSteps = shades.filter((s) => s.contrastWhite >= 4.5).map((s) => s.step)
  const aaBlackSteps = shades.filter((s) => s.contrastBlack >= 4.5).map((s) => s.step)
  const isTuningModified =
    !lockAnchor || anchorSlot !== 'auto' || chromaScale !== 1.0 || hueShift !== 0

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
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedStep((prev) => (prev === step.step ? null : prev))
        copyTimerRef.current = null
      }, 1300)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleResetTuning = () => {
    setLockAnchor(true)
    setAnchorSlot('auto')
    setChromaScale(1.0)
    setHueShift(0)
  }

  const handleDownloadSvg = () => {
    const svg = buildSvgStrip(tokenName, shades)
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${tokenName}-tailwind-scale.svg`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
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
              min={0}
              max={1.5}
              step={0.05}
              value={chromaScale}
              onChange={(e) => setChromaScale(Number(e.target.value))}
              aria-label={c.chromaBoost}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
            <div className="pt-mono flex items-center justify-between text-[0.75rem] text-[var(--pt-ink-muted)]">
              <span>0%</span>
              <span>100%</span>
              <span>150%</span>
            </div>
          </ToolField>

          <ToolField
            label={c.hueDrift}
            hint={isAchromatic ? c.neutralGrayHint : `${hueShift > 0 ? '+' : ''}${hueShift}°`}
          >
            <input
              type="range"
              min={-25}
              max={25}
              step={1}
              value={hueShift}
              onChange={(e) => setHueShift(Number(e.target.value))}
              aria-label={c.hueDrift}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
            <div className="pt-mono flex items-center justify-between gap-2 text-[0.75rem] text-[var(--pt-ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: shadeMap[200].hex }}
                />
                {isAchromatic ? '50' : `50:${Math.round(shadeMap[50].oklch.h)}°`}
              </span>
              <span>0°</span>
              <span className="inline-flex items-center gap-1">
                {isAchromatic ? '950' : `950:${Math.round(shadeMap[950].oklch.h)}°`}
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: shadeMap[800].hex }}
                />
              </span>
            </div>
          </ToolField>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border)] pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <ToolToggle checked={lockAnchor} onChange={setLockAnchor} label={c.lockAnchor} />
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--pt-ink)]">
              <span className="pt-label">{c.anchorSlotLabel}</span>
              <ToolSelect
                size="sm"
                className="pt-mono w-auto max-w-full"
                aria-label={c.anchorSlotLabel}
                value={String(anchorSlot)}
                onChange={(e) => {
                  const val = e.target.value
                  setAnchorSlot(val === 'auto' ? 'auto' : (Number(val) as ShadeNumber))
                }}
              >
                <option value="auto">
                  {c.anchorSlotAuto} ({autoClosestStep})
                </option>
                {SHADE_STEPS.map((step) => (
                  <option key={step} value={String(step)}>
                    {step}
                  </option>
                ))}
              </ToolSelect>
            </label>
            <ToolToggle checked={useOklch} onChange={setUseOklch} label={c.useOklch} />
          </div>
          {isTuningModified && (
            <ToolButton variant="ghost" size="sm" onClick={handleResetTuning}>
              <RotateCcw className="h-3.5 w-3.5" />
              {c.resetTuning}
            </ToolButton>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile
            label={c.statBase}
            value={`${(baseOklch.l * 100).toFixed(0)}% / ${baseOklch.c.toFixed(2)} / ${isAchromatic ? '—' : `${baseOklch.h.toFixed(0)}°`}`}
          />
          <StatTile
            label={c.statAnchor}
            value={`${tokenName}-${anchorStep}`}
            sub={`${anchorShade.hex.toUpperCase()} · ${anchorShade.isLocked ? c.locked : c.unlocked}`}
          />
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
            {useOklch ? c.clickToCopyOklch : c.clickToCopyHex}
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
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="pt-mono text-xs font-bold">{s.step}</span>
                      {s.isLocked && (
                        <Lock className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
                      )}
                    </div>
                    {s.isAnchor && (
                      <span
                        className="inline-flex items-center rounded px-1 py-0.5 pt-mono text-[0.75rem] leading-none font-bold"
                        style={{
                          backgroundColor:
                            textOnSwatch === '#ffffff' ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.14)',
                        }}
                      >
                        {s.isLocked ? c.locked : c.anchor}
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
