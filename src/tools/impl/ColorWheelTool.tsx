import {
  Check,
  Copy,
  Download,
  Eye,
  Palette,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sliders,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type WheelMode = 'rgb' | 'ryb'
type HarmonyId =
  | 'complementary'
  | 'monochromatic'
  | 'analogous'
  | 'triadic'
  | 'tetradic'
  | 'split-complementary'
  | 'square'
type ExportFormat = 'css' | 'tailwind' | 'json' | 'svg'
type VisionMode = 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia'

interface RgbColor {
  r: number
  g: number
  b: number
}

interface HsvColor {
  h: number // 0..360 in active wheel hue space (or RGB hue space)
  s: number // 0..1
  v: number // 0..1
}

interface PaletteSwatch {
  id: string
  role: string
  isPrimary: boolean
  wheelHue: number // 0..360 in active wheel mode
  rgbHue: number // 0..360 in RGB hue space
  s: number // 0..1
  v: number // 0..1
  hueOffset: number // offset from primary in wheel degrees
  rgb: RgbColor
  hex: string
  hsl: { h: number; s: number; l: number }
  cmyk: { c: number; m: number; y: number; k: number }
  oklch: { l: number; c: number; h: number }
  contrastWhite: number
  contrastBlack: number
}

interface HarmonyMeta {
  id: HarmonyId
  offsets: number[]
}

const HARMONY_LIST: HarmonyMeta[] = [
  { id: 'complementary', offsets: [0, 180] },
  { id: 'monochromatic', offsets: [0, 0, 0, 0] },
  { id: 'analogous', offsets: [0, -30, 30] },
  { id: 'triadic', offsets: [0, 120, 240] },
  { id: 'tetradic', offsets: [0, 60, 180, 240] },
  { id: 'split-complementary', offsets: [0, 150, 210] },
  { id: 'square', offsets: [0, 90, 180, 270] },
]

// Piecewise linear RYB painter's hue wheel <-> RGB digital hue wheel
// Ensures exact classic artistic complements: Red↔Green, Orange↔Blue, Yellow↔Purple
const RYB_STOPS: Array<[number, number]> = [
  [0, 0],
  [60, 30],
  [120, 60],
  [180, 120],
  [240, 240],
  [300, 275],
  [360, 360],
]

function normalizeHue(deg: number): number {
  const m = deg % 360
  return m < 0 ? m + 360 : m
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val))
}

function rybToRgbHue(rybDeg: number): number {
  const h = normalizeHue(rybDeg)
  for (let i = 0; i < RYB_STOPS.length - 1; i++) {
    const [ryb0, rgb0] = RYB_STOPS[i]
    const [ryb1, rgb1] = RYB_STOPS[i + 1]
    if (h >= ryb0 && h <= ryb1) {
      const t = (h - ryb0) / (ryb1 - ryb0)
      return normalizeHue(rgb0 + t * (rgb1 - rgb0))
    }
  }
  return h
}

function rgbToRybHue(rgbDeg: number): number {
  const h = normalizeHue(rgbDeg)
  for (let i = 0; i < RYB_STOPS.length - 1; i++) {
    const [ryb0, rgb0] = RYB_STOPS[i]
    const [ryb1, rgb1] = RYB_STOPS[i + 1]
    if (h >= rgb0 && h <= rgb1) {
      const t = (h - rgb0) / (rgb1 - rgb0)
      return normalizeHue(ryb0 + t * (ryb1 - ryb0))
    }
  }
  return h
}

function hsvToRgb(h: number, s: number, v: number): RgbColor {
  const hue = normalizeHue(h)
  const sat = clamp(s, 0, 1)
  const val = clamp(v, 0, 1)
  const c = val * sat
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = val - c
  let r1 = 0
  let g1 = 0
  let b1 = 0

  if (hue < 60) {
    r1 = c
    g1 = x
  } else if (hue < 120) {
    r1 = x
    g1 = c
  } else if (hue < 180) {
    g1 = c
    b1 = x
  } else if (hue < 240) {
    g1 = x
    b1 = c
  } else if (hue < 300) {
    r1 = x
    b1 = c
  } else {
    r1 = c
    b1 = x
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  }
}

function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === rn) {
      h = 60 * (((gn - bn) / d) % 6)
    } else if (max === gn) {
      h = 60 * ((bn - rn) / d + 2)
    } else {
      h = 60 * ((rn - gn) / d + 4)
    }
  }
  const s = max === 0 ? 0 : d / max
  return { h: normalizeHue(h), s, v: max }
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

function parseHex(raw: string): RgbColor | null {
  const clean = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    }
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    }
  }
  return null
}

function rgbToHsl({ r, g, b }: RgbColor): { h: number; s: number; l: number } {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  const d = max - min
  let h = 0
  let s = 0
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === rn) h = 60 * (((gn - bn) / d) % 6)
    else if (max === gn) h = 60 * ((bn - rn) / d + 2)
    else h = 60 * ((rn - gn) / d + 4)
  }
  return {
    h: Math.round(normalizeHue(h)),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  }
}

function rgbToCmyk({ r, g, b }: RgbColor): { c: number; m: number; y: number; k: number } {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const k = 1 - Math.max(rn, gn, bn)
  if (k >= 0.9999) return { c: 0, m: 0, y: 0, k: 100 }
  return {
    c: Math.round(((1 - rn - k) / (1 - k)) * 100),
    m: Math.round(((1 - gn - k) / (1 - k)) * 100),
    y: Math.round(((1 - bn - k) / (1 - k)) * 100),
    k: Math.round(k * 100),
  }
}

function srgbToLinear(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

function linearToSrgb(c: number): number {
  const v = clamp(c, 0, 1)
  return v <= 0.0031308 ? Math.round(v * 12.92 * 255) : Math.round((1.055 * v ** (1 / 2.4) - 0.055) * 255)
}

function rgbToOklch({ r, g, b }: RgbColor): { l: number; c: number; h: number } {
  const rl = srgbToLinear(r)
  const gl = srgbToLinear(g)
  const bl = srgbToLinear(b)

  const l = Math.cbrt(0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl)
  const m = Math.cbrt(0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl)
  const s = Math.cbrt(0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl)

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bv = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s

  const C = Math.hypot(a, bv)
  const H = C < 0.0001 ? 0 : normalizeHue((Math.atan2(bv, a) * 180) / Math.PI)
  return {
    l: Number(L.toFixed(3)),
    c: Number(C.toFixed(3)),
    h: Math.round(H),
  }
}

function relativeLuminance({ r, g, b }: RgbColor): number {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b)
}

function contrastRatio(a: RgbColor, b: RgbColor): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const lighter = Math.max(la, lb)
  const darker = Math.min(la, lb)
  return (lighter + 0.05) / (darker + 0.05)
}

function simulateVision(rgb: RgbColor, mode: VisionMode): RgbColor {
  if (mode === 'normal') return rgb
  const r = srgbToLinear(rgb.r)
  const g = srgbToLinear(rgb.g)
  const b = srgbToLinear(rgb.b)

  // Viénot 1999 linear-RGB CVD simulation matrices
  let nr = r
  let ng = g
  let nb = b
  if (mode === 'protanopia') {
    nr = 0.152286 * r + 1.052583 * g - 0.204868 * b
    ng = 0.114503 * r + 0.786281 * g + 0.099216 * b
    nb = -0.003882 * r - 0.048116 * g + 1.051998 * b
  } else if (mode === 'deuteranopia') {
    nr = 0.367322 * r + 0.860646 * g - 0.227968 * b
    ng = 0.280085 * r + 0.672501 * g + 0.047413 * b
    nb = -0.01182 * r + 0.04294 * g + 0.968881 * b
  } else {
    nr = 1.255528 * r - 0.076749 * g - 0.178779 * b
    ng = -0.078411 * r + 0.930809 * g + 0.147602 * b
    nb = 0.004733 * r + 0.691367 * g + 0.3039 * b
  }

  return {
    r: linearToSrgb(nr),
    g: linearToSrgb(ng),
    b: linearToSrgb(nb),
  }
}

function mixRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t),
  }
}

function buildSwatch(
  id: string,
  role: string,
  isPrimary: boolean,
  wheelHue: number,
  s: number,
  v: number,
  hueOffset: number,
  wheelMode: WheelMode,
): PaletteSwatch {
  const wh = normalizeHue(wheelHue)
  const rgbHue = wheelMode === 'ryb' ? rybToRgbHue(wh) : wh
  const rgb = hsvToRgb(rgbHue, s, v)
  const hex = rgbToHex(rgb)
  return {
    id,
    role,
    isPrimary,
    wheelHue: wh,
    rgbHue,
    s,
    v,
    hueOffset,
    rgb,
    hex,
    hsl: rgbToHsl(rgb),
    cmyk: rgbToCmyk(rgb),
    oklch: rgbToOklch(rgb),
    contrastWhite: contrastRatio(rgb, { r: 255, g: 255, b: 255 }),
    contrastBlack: contrastRatio(rgb, { r: 0, g: 0, b: 0 }),
  }
}

const QUICK_SWATCHES = [
  '#E63946',
  '#F97316',
  '#EAB308',
  '#10B981',
  '#06B6D4',
  '#3B82F6',
  '#6366F1',
  '#EC4899',
]

const COPY: Record<
  LocaleId,
  {
    step1Eyebrow: string
    step1Title: string
    step2Eyebrow: string
    step2Title: string
    step3Eyebrow: string
    step3Title: string
    wheelHint: string
    pickHexLabel: string
    brightnessLabel: string
    saturationLabel: string
    spreadLabel: string
    wheelModeLabel: string
    wheelRgb: string
    wheelRyb: string
    wheelRgbHint: string
    wheelRybHint: string
    randomize: string
    reset: string
    harmonies: Record<HarmonyId, { name: string; desc: string }>
    visionLabel: string
    visionNormal: string
    visionProtan: string
    visionDeutan: string
    visionTritan: string
    clickToCopy: string
    copied: string
    setAsBase: string
    primaryTag: string
    statHarmony: string
    statBaseHex: string
    statWheelModel: string
    statBestContrast: string
    variationsEyebrow: string
    variationsTitle: string
    tintsLabel: string
    shadesLabel: string
    tonesLabel: string
    previewEyebrow: string
    previewTitle: string
    rotateRoles: string
    previewBadge: string
    previewHeadline: string
    previewSub: string
    previewCtaPrimary: string
    previewCtaSecondary: string
    previewStatA: string
    previewStatB: string
    exportEyebrow: string
    exportTitle: string
    exportCss: string
    exportTailwind: string
    exportJson: string
    exportSvg: string
    downloadPng: string
    downloadSvg: string
    contrastOnWhite: string
    contrastOnBlack: string
  }
> = {
  en: {
    step1Eyebrow: 'Step 1 · Pick a Color',
    step1Title: 'Interactive Color Wheel',
    step2Eyebrow: 'Step 2 · Color Theory Harmony',
    step2Title: 'Choose a Color Combination',
    step3Eyebrow: 'Step 3 · Palette & Values',
    step3Title: 'Your Color Combination',
    wheelHint: 'Drag any handle directly on the wheel to explore hues & saturation',
    pickHexLabel: 'Base Color (HEX)',
    brightnessLabel: 'Brightness / Luminance',
    saturationLabel: 'Saturation',
    spreadLabel: 'Harmony Spread Angle',
    wheelModeLabel: 'Color Wheel Model',
    wheelRgb: 'RGB (Digital)',
    wheelRyb: 'RYB (Painter)',
    wheelRgbHint: 'Screen additive wheel (Red ↔ Cyan, Blue ↔ Yellow)',
    wheelRybHint: 'Traditional artist wheel (Red ↔ Green, Blue ↔ Orange, Yellow ↔ Purple)',
    randomize: 'Randomize',
    reset: 'Reset',
    harmonies: {
      complementary: {
        name: 'Complementary',
        desc: 'Two colors directly opposite on the wheel — maximum contrast and visual pop.',
      },
      monochromatic: {
        name: 'Monochromatic',
        desc: 'Shades, tones, and tints of one hue — clean, cohesive, and effortless to balance.',
      },
      analogous: {
        name: 'Analogous',
        desc: 'Three neighboring hues side-by-side — serene, natural, and harmonious.',
      },
      triadic: {
        name: 'Triadic',
        desc: 'Three hues evenly spaced 120° apart — vibrant, dynamic, and balanced.',
      },
      tetradic: {
        name: 'Tetradic',
        desc: 'Four colors forming two complementary pairs — rich palette with one dominant anchor.',
      },
      'split-complementary': {
        name: 'Split-Comp',
        desc: 'Base hue plus the two neighbors of its complement — strong contrast with less tension.',
      },
      square: {
        name: 'Square',
        desc: 'Four hues spaced evenly 90° apart — bold editorial contrast across all four roles.',
      },
    },
    visionLabel: 'Vision Simulation',
    visionNormal: 'Normal',
    visionProtan: 'Protanopia',
    visionDeutan: 'Deuteranopia',
    visionTritan: 'Tritanopia',
    clickToCopy: 'Click to copy',
    copied: 'Copied!',
    setAsBase: 'Use as Base',
    primaryTag: 'BASE',
    statHarmony: 'Harmony Rule',
    statBaseHex: 'Primary HEX',
    statWheelModel: 'Wheel Space',
    statBestContrast: 'Peak Contrast',
    variationsEyebrow: 'Tints · Shades · Tones',
    variationsTitle: 'Base Color Scale Explorer',
    tintsLabel: 'Tints (+ White)',
    shadesLabel: 'Shades (+ Black)',
    tonesLabel: 'Tones (+ Neutral Gray)',
    previewEyebrow: 'Live Design Context',
    previewTitle: 'UI & Poster Harmony Preview',
    rotateRoles: 'Swap Roles',
    previewBadge: 'LIVE PALETTE',
    previewHeadline: 'Color harmony in real UI context.',
    previewSub: 'Test contrast, focal hierarchy, and surface balance before exporting tokens.',
    previewCtaPrimary: 'Primary Action',
    previewCtaSecondary: 'Secondary',
    previewStatA: 'Harmony',
    previewStatB: 'Swatches',
    exportEyebrow: 'Export & Handoff',
    exportTitle: 'Code Tokens & Palette Card',
    exportCss: 'CSS Vars',
    exportTailwind: 'Tailwind v4',
    exportJson: 'JSON',
    exportSvg: 'SVG',
    downloadPng: 'Download PNG Card',
    downloadSvg: 'Download SVG',
    contrastOnWhite: 'vs White',
    contrastOnBlack: 'vs Black',
  },
  'zh-CN': {
    step1Eyebrow: '第一步 · 选取主色',
    step1Title: '交互式色轮取色器',
    step2Eyebrow: '第二步 · 色彩理论规则',
    step2Title: '选择配色和谐组合',
    step3Eyebrow: '第三步 · 配色方案与色值',
    step3Title: '生成的配色组合',
    wheelHint: '直接在色轮上拖拽任意圆点即可实时调节色相与饱和度',
    pickHexLabel: '主色 HEX 色值',
    brightnessLabel: '明度 / 亮度',
    saturationLabel: '饱和度',
    spreadLabel: '夹角展开度',
    wheelModeLabel: '色轮模型',
    wheelRgb: 'RGB（屏幕数字）',
    wheelRyb: 'RYB（美术颜料）',
    wheelRgbHint: '光学数字色轮（红↔青、蓝↔黄），适用于网页与 UI 设计',
    wheelRybHint: '传统伊顿绘画色轮（红↔绿、蓝↔橙、黄↔紫），贴合经典平面与艺术直觉',
    randomize: '随机灵感',
    reset: '重置',
    harmonies: {
      complementary: {
        name: '互补色',
        desc: '色轮上正对 180° 的双色组合，视觉对比强烈、极具冲击力。',
      },
      monochromatic: {
        name: '单色系',
        desc: '同一色相的明暗与饱和度梯度，统一克制、极易把控画面质感。',
      },
      analogous: {
        name: '邻近色',
        desc: '色轮上彼此相邻的三种色相，柔和自然、层次流畅和谐。',
      },
      triadic: {
        name: '三等分色',
        desc: '色轮上间隔 120° 的三角配色，明快活泼且视觉均衡。',
      },
      tetradic: {
        name: '四色矩形',
        desc: '两组互补色构成的丰富四色调板，适合确立一主三辅层次。',
      },
      'split-complementary': {
        name: '分裂互补',
        desc: '主色搭配其互补色两侧邻近色，保留高对比同时避免生硬冲突。',
      },
      square: {
        name: '四方等距',
        desc: '色轮上每 90° 均匀分布的四色组合，极具视觉张力与多元表现力。',
      },
    },
    visionLabel: '色觉无障碍模拟',
    visionNormal: '正常视觉',
    visionProtan: '红色盲',
    visionDeutan: '绿色盲',
    visionTritan: '蓝色盲',
    clickToCopy: '点击复制',
    copied: '已复制',
    setAsBase: '设为主色',
    primaryTag: '主色',
    statHarmony: '配色规则',
    statBaseHex: '主色 HEX',
    statWheelModel: '色轮空间',
    statBestContrast: '最高对比度',
    variationsEyebrow: '浅色 · 深色 · 灰度调',
    variationsTitle: '主色阶梯扩展（Tints / Shades / Tones）',
    tintsLabel: '浅色阶 (+ 白)',
    shadesLabel: '深色阶 (+ 黑)',
    tonesLabel: '柔和灰调 (+ 中性灰)',
    previewEyebrow: '真实界面预览',
    previewTitle: 'UI 与海报配色效果实时预览',
    rotateRoles: '轮换角色',
    previewBadge: '实时配色',
    previewHeadline: '在真实界面语境中感受色彩和谐。',
    previewSub: '导出色板代码前，先直观检验主次层级、按钮高亮与背景对比是否舒服。',
    previewCtaPrimary: '主操作按钮',
    previewCtaSecondary: '次要按钮',
    previewStatA: '和谐规则',
    previewStatB: '色块数量',
    exportEyebrow: '导出与交付',
    exportTitle: '代码变量与高清色卡导出',
    exportCss: 'CSS 变量',
    exportTailwind: 'Tailwind v4',
    exportJson: 'JSON',
    exportSvg: 'SVG',
    downloadPng: '下载 PNG 色卡',
    downloadSvg: '下载 SVG',
    contrastOnWhite: '配白底',
    contrastOnBlack: '配黑底',
  },
  ja: {
    step1Eyebrow: 'Step 1 · ベース色を選ぶ',
    step1Title: 'インタラクティブ・カラーホイール',
    step2Eyebrow: 'Step 2 · 色彩調和ルール',
    step2Title: '配色の組み合わせを選択',
    step3Eyebrow: 'Step 3 · パレット＆色コード',
    step3Title: '生成されたカラーパレット',
    wheelHint: 'ホイール上の任意のハンドルをドラッグして色相と彩度を直感的に調整',
    pickHexLabel: 'ベースカラー (HEX)',
    brightnessLabel: '明度 (Brightness)',
    saturationLabel: '彩度 (Saturation)',
    spreadLabel: '調和の開き角度',
    wheelModeLabel: '色相環モデル',
    wheelRgb: 'RGB（デジタル）',
    wheelRyb: 'RYB（絵画・伝統）',
    wheelRgbHint: 'デジタル光の三原色環（赤↔シアン、青↔黄）',
    wheelRybHint: 'イッテン伝統絵画環（赤↔緑、青↔オレンジ、黄↔紫）',
    randomize: 'ランダム',
    reset: 'リセット',
    harmonies: {
      complementary: {
        name: '補色',
        desc: '色相環の正反対 180° に位置する2色。強いコントラストと高い視認性を生みます。',
      },
      monochromatic: {
        name: 'モノクロマチック',
        desc: '単一色相の明暗・彩度バリエーション。統一感があり洗練された印象に。',
      },
      analogous: {
        name: '類似色',
        desc: '色相環で隣り合う3色。穏やかで自然なグラデーション調和を作ります。',
      },
      triadic: {
        name: 'トライアド',
        desc: '120° 間隔で均等配置された3色。鮮やかでバランスの良い躍動感。',
      },
      tetradic: {
        name: 'テトラード',
        desc: '2組の補色からなる4色パレット。主役の色を決めると豊かな表現が可能。',
      },
      'split-complementary': {
        name: '分裂補色',
        desc: 'ベース色と補色の両隣を組み合わせ、高い対比を保ちつつ調和しやすい配色。',
      },
      square: {
        name: 'スクエア',
        desc: '90° 間隔で均等配置された4色。エディトリアルや多彩なアクセントに最適。',
      },
    },
    visionLabel: '色覚シミュレーション',
    visionNormal: '一般色覚',
    visionProtan: '1型 (P型)',
    visionDeutan: '2型 (D型)',
    visionTritan: '3型 (T型)',
    clickToCopy: 'クリックでコピー',
    copied: 'コピー済',
    setAsBase: 'ベースに設定',
    primaryTag: 'ベース',
    statHarmony: '配色ルール',
    statBaseHex: 'ベース HEX',
    statWheelModel: 'ホイール空間',
    statBestContrast: '最大コントラスト',
    variationsEyebrow: 'ティント・シェード・トーン',
    variationsTitle: 'ベース色の階調エクスプローラー',
    tintsLabel: 'ティント (+ 白)',
    shadesLabel: 'シェード (+ 黒)',
    tonesLabel: 'トーン (+ グレー)',
    previewEyebrow: 'ライブデザイン検証',
    previewTitle: 'UI＆ポスター配色プレビュー',
    rotateRoles: '役割を切替',
    previewBadge: 'ライブ配色',
    previewHeadline: '実際のUIで配色の調和を確認。',
    previewSub: 'トークンを書き出す前に、コントラスト・視認性・主従バランスを直感的に検証できます。',
    previewCtaPrimary: 'メインアクション',
    previewCtaSecondary: 'サブボタン',
    previewStatA: '調和ルール',
    previewStatB: '色数',
    exportEyebrow: '書き出し＆共有',
    exportTitle: 'コードトークン＆パレット画像',
    exportCss: 'CSS 変数',
    exportTailwind: 'Tailwind v4',
    exportJson: 'JSON',
    exportSvg: 'SVG',
    downloadPng: 'PNG カード保存',
    downloadSvg: 'SVG 保存',
    contrastOnWhite: '白背景比',
    contrastOnBlack: '黒背景比',
  },
}

const WHEEL_SIZE = 300
const WHEEL_RADIUS = 134
const WHEEL_CENTER = WHEEL_SIZE / 2
const MONO_SAT_SCALES = [1, 0.62, 1.08, 0.35] as const

export function ColorWheelTool() {
  const t = useLocalizedCopy(COPY)

  // State stored in active wheel space so dragging stays smooth & deterministic
  const [wheelMode, setWheelMode] = useState<WheelMode>('rgb')
  const [wheelHue, setWheelHue] = useState<number>(218) // Crisp Canva-ish cobalt/blue default
  const [sat, setSat] = useState<number>(0.78)
  const [val, setVal] = useState<number>(0.92)
  const [harmony, setHarmony] = useState<HarmonyId>('complementary')
  const [analogousSpread, setAnalogousSpread] = useState<number>(30)
  const [tetradicSpread, setTetradicSpread] = useState<number>(60)
  const [visionMode, setVisionMode] = useState<VisionMode>('normal')
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css')
  const [roleShift, setRoleShift] = useState<number>(0)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [hexDraft, setHexDraft] = useState<string>('#337AE8')

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wheelBoxRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef<{ index: number; hueOffset: number; satScale: number } | null>(null)
  const hexInputFocusedRef = useRef<boolean>(false)

  // Build active palette swatches based on harmony rule
  const swatches = useMemo<PaletteSwatch[]>(() => {
    const out: PaletteSwatch[] = []
    if (harmony === 'monochromatic') {
      const steps: Array<{ s: number; v: number; role: string; primary?: boolean }> = [
        { s: sat, v: val, role: 'Base', primary: true },
        { s: clamp(sat * MONO_SAT_SCALES[1], 0.08, 1), v: clamp(val + (1 - val) * 0.55, 0.25, 0.99), role: 'Tint' },
        { s: clamp(sat * MONO_SAT_SCALES[2], 0.15, 1), v: clamp(val * 0.68, 0.12, 0.95), role: 'Shade' },
        { s: clamp(sat * MONO_SAT_SCALES[3], 0.05, 0.9), v: clamp(val * 0.38 + 0.12, 0.14, 0.85), role: 'Deep' },
      ]
      steps.forEach((st, idx) => {
        out.push(
          buildSwatch(`c-${idx + 1}`, st.role, Boolean(st.primary), wheelHue, st.s, st.v, 0, wheelMode),
        )
      })
      return out
    }

    let offsets: number[] = [0, 180]
    let roles: string[] = ['Base', 'Complement']
    if (harmony === 'analogous') {
      offsets = [0, -analogousSpread, analogousSpread]
      roles = ['Base', 'Analogous -', 'Analogous +']
    } else if (harmony === 'triadic') {
      offsets = [0, 120, 240]
      roles = ['Base', 'Triad II', 'Triad III']
    } else if (harmony === 'tetradic') {
      offsets = [0, tetradicSpread, 180, 180 + tetradicSpread]
      roles = ['Base', 'Accent II', 'Complement', 'Accent IV']
    } else if (harmony === 'split-complementary') {
      offsets = [0, 180 - analogousSpread, 180 + analogousSpread]
      roles = ['Base', 'Split I', 'Split II']
    } else if (harmony === 'square') {
      offsets = [0, 90, 180, 270]
      roles = ['Base', 'Quarter II', 'Opposite', 'Quarter IV']
    }

    offsets.forEach((off, idx) => {
      out.push(
        buildSwatch(
          `c-${idx + 1}`,
          roles[idx] ?? `Color ${idx + 1}`,
          idx === 0,
          wheelHue + off,
          sat,
          val,
          off,
          wheelMode,
        ),
      )
    })
    return out
  }, [harmony, wheelHue, sat, val, analogousSpread, tetradicSpread, wheelMode])

  const primarySwatch = swatches[0]

  // Keep HEX draft synced when wheel / sliders change
  useEffect(() => {
    if (!hexInputFocusedRef.current) {
      setHexDraft(primarySwatch.hex)
    }
  }, [primarySwatch.hex])

  // Draw the smooth HiDPI HSV color wheel canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof window === 'undefined') return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const pxSize = Math.round(WHEEL_SIZE * dpr)
    if (canvas.width !== pxSize || canvas.height !== pxSize) {
      canvas.width = pxSize
      canvas.height = pxSize
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const img = ctx.createImageData(pxSize, pxSize)
    const data = img.data
    const cx = pxSize / 2
    const cy = pxSize / 2
    const rMax = WHEEL_RADIUS * dpr
    const aaWidth = Math.max(1.25, dpr)

    for (let y = 0; y < pxSize; y++) {
      const dy = y - cy
      for (let x = 0; x < pxSize; x++) {
        const dx = x - cx
        const dist = Math.hypot(dx, dy)
        if (dist > rMax + aaWidth) continue

        const idx = (y * pxSize + x) * 4
        const wheelAngle = normalizeHue((Math.atan2(dy, dx) * 180) / Math.PI + 90)
        const rgbHue = wheelMode === 'ryb' ? rybToRgbHue(wheelAngle) : wheelAngle
        const sNorm = clamp(dist / rMax, 0, 1)
        const rgb = hsvToRgb(rgbHue, sNorm, val)
        const sim = visionMode === 'normal' ? rgb : simulateVision(rgb, visionMode)

        let alpha = 255
        if (dist > rMax - aaWidth) {
          alpha = Math.round(clamp((rMax + aaWidth - dist) / (aaWidth * 2), 0, 1) * 255)
        }
        data[idx] = sim.r
        data[idx + 1] = sim.g
        data[idx + 2] = sim.b
        data[idx + 3] = alpha
      }
    }

    ctx.putImageData(img, 0, 0)
  }, [val, wheelMode, visionMode])

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number, hueOffset: number, satScale = 1) => {
      const el = wheelBoxRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const scaleRadius = (WHEEL_RADIUS / WHEEL_SIZE) * rect.width
      if (scaleRadius <= 0) return
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = clientX - cx
      const dy = clientY - cy
      const dist = Math.hypot(dx, dy)
      const angle = normalizeHue((Math.atan2(dy, dx) * 180) / Math.PI + 90)
      const safeScale = satScale > 0 ? satScale : 1
      const nextSat = clamp(dist / scaleRadius / safeScale, 0, 1)
      setWheelHue(normalizeHue(angle - hueOffset))
      setSat(nextSat)
    },
    [],
  )

  const handleWheelPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    const handleAttr = target.closest('[data-handle-index]')?.getAttribute('data-handle-index')
    const handleIdx = handleAttr !== null && handleAttr !== undefined ? Number(handleAttr) : 0
    const sw = swatches[handleIdx] ?? swatches[0]
    const satScale = harmony === 'monochromatic' ? (MONO_SAT_SCALES[handleIdx] ?? 1) : 1
    draggingRef.current = { index: handleIdx, hueOffset: sw.hueOffset, satScale }
    e.currentTarget.setPointerCapture(e.pointerId)
    updateFromPointer(e.clientX, e.clientY, sw.hueOffset, satScale)
  }

  const handleWheelPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    updateFromPointer(
      e.clientX,
      e.clientY,
      draggingRef.current.hueOffset,
      draggingRef.current.satScale,
    )
  }

  const handleWheelPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    draggingRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const applyHexColor = useCallback(
    (rawHex: string) => {
      const rgb = parseHex(rawHex)
      if (!rgb) return
      const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b)
      const nextWheelHue = wheelMode === 'ryb' ? rgbToRybHue(hsv.h) : hsv.h
      setWheelHue(nextWheelHue)
      setSat(hsv.s)
      setVal(hsv.v)
    },
    [wheelMode],
  )

  const handleSwitchWheelMode = (nextMode: WheelMode) => {
    if (nextMode === wheelMode) return
    // Preserve exact current primary RGB color while switching wheel coordinates
    const currentRgbHue = wheelMode === 'ryb' ? rybToRgbHue(wheelHue) : wheelHue
    const mappedHue = nextMode === 'ryb' ? rgbToRybHue(currentRgbHue) : currentRgbHue
    setWheelMode(nextMode)
    setWheelHue(mappedHue)
  }

  const handleRandomize = () => {
    const nextHue = Math.floor(Math.random() * 360)
    const nextSat = Number((0.48 + Math.random() * 0.48).toFixed(2))
    const nextVal = Number((0.68 + Math.random() * 0.28).toFixed(2))
    setWheelHue(nextHue)
    setSat(nextSat)
    setVal(nextVal)
  }

  const handleReset = () => {
    setWheelMode('rgb')
    setWheelHue(218)
    setSat(0.78)
    setVal(0.92)
    setHarmony('complementary')
    setAnalogousSpread(30)
    setTetradicSpread(60)
    setVisionMode('normal')
    setRoleShift(0)
  }

  const copyInline = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1300)
    } catch {
      // ignore clipboard errors
    }
  }

  // Tints (+white), Shades (+black), Tones (+50% gray) of primary color
  const scaleVariations = useMemo(() => {
    const base = primarySwatch.rgb
    const steps = [0.15, 0.3, 0.45, 0.6, 0.75, 0.88]
    return {
      tints: steps.map((k) => rgbToHex(mixRgb(base, { r: 255, g: 255, b: 255 }, k))),
      shades: steps.map((k) => rgbToHex(mixRgb(base, { r: 0, g: 0, b: 0 }, k))),
      tones: steps.map((k) => rgbToHex(mixRgb(base, { r: 128, g: 128, b: 128 }, k))),
    }
  }, [primarySwatch.rgb])

  // Simulated display hexes for Vision Simulation mode
  const displaySwatches = useMemo(() => {
    return swatches.map((sw) => {
      const simRgb = simulateVision(sw.rgb, visionMode)
      const simHex = rgbToHex(simRgb)
      const textOnSwatch = contrastRatio(simRgb, { r: 255, g: 255, b: 255 }) >= 4.5 ? '#FFFFFF' : '#111827'
      return { ...sw, simRgb, simHex, textOnSwatch }
    })
  }, [swatches, visionMode])

  // Coordinates of handles on SVG overlay
  const handlePoints = useMemo(() => {
    return displaySwatches.map((sw) => {
      const rad = ((sw.wheelHue - 90) * Math.PI) / 180
      const dist = sw.s * WHEEL_RADIUS
      return {
        x: WHEEL_CENTER + Math.cos(rad) * dist,
        y: WHEEL_CENTER + Math.sin(rad) * dist,
        sw,
      }
    })
  }, [displaySwatches])

  // Export code output
  const exportCode = useMemo(() => {
    if (exportFormat === 'css') {
      const lines = swatches.map(
        (sw, i) =>
          `  --palette-${i + 1}: ${sw.hex}; /* ${sw.role} · hsl(${sw.hsl.h} ${sw.hsl.s}% ${sw.hsl.l}%) */`,
      )
      return `:root {\n${lines.join('\n')}\n}`
    }
    if (exportFormat === 'tailwind') {
      const lines = swatches.map((sw, i) => `  --color-harmony-${i + 1}: ${sw.hex};`)
      return `@theme {\n${lines.join('\n')}\n}`
    }
    if (exportFormat === 'json') {
      return JSON.stringify(
        {
          harmony,
          wheelModel: wheelMode.toUpperCase(),
          colors: swatches.map((sw) => ({
            role: sw.role,
            hex: sw.hex,
            rgb: `rgb(${sw.rgb.r}, ${sw.rgb.g}, ${sw.rgb.b})`,
            hsl: `hsl(${sw.hsl.h}, ${sw.hsl.s}%, ${sw.hsl.l}%)`,
            oklch: `oklch(${sw.oklch.l} ${sw.oklch.c} ${sw.oklch.h})`,
          })),
        },
        null,
        2,
      )
    }
    // SVG palette card
    const w = 800
    const h = 320
    const colW = w / swatches.length
    const rects = swatches
      .map((sw, idx) => {
        const x = idx * colW
        const ink = sw.contrastWhite >= 4.5 ? '#FFFFFF' : '#111827'
        return [
          `  <rect x="${x.toFixed(1)}" y="0" width="${colW.toFixed(1)}" height="${h}" fill="${sw.hex}" />`,
          `  <text x="${(x + colW / 2).toFixed(1)}" y="${h - 46}" text-anchor="middle" fill="${ink}" font-family="ui-monospace, monospace" font-size="20" font-weight="700">${sw.hex}</text>`,
          `  <text x="${(x + colW / 2).toFixed(1)}" y="${h - 22}" text-anchor="middle" fill="${ink}" opacity="0.8" font-family="system-ui, sans-serif" font-size="13">${sw.role}</text>`,
        ].join('\n')
      })
      .join('\n')
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n${rects}\n</svg>`
  }, [exportFormat, swatches, harmony, wheelMode])

  const handleDownloadSvg = () => {
    const svgText =
      exportFormat === 'svg'
        ? exportCode
        : (() => {
            const w = 800
            const h = 320
            const colW = w / swatches.length
            const rects = swatches
              .map((sw, idx) => {
                const x = idx * colW
                const ink = sw.contrastWhite >= 4.5 ? '#FFFFFF' : '#111827'
                return `<rect x="${x}" y="0" width="${colW}" height="${h}" fill="${sw.hex}"/><text x="${x + colW / 2}" y="${h - 46}" text-anchor="middle" fill="${ink}" font-family="monospace" font-size="20" font-weight="700">${sw.hex}</text><text x="${x + colW / 2}" y="${h - 22}" text-anchor="middle" fill="${ink}" opacity="0.8" font-family="sans-serif" font-size="13">${sw.role}</text>`
              })
              .join('')
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${rects}</svg>`
          })()

    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `color-wheel-${harmony}-${primarySwatch.hex.slice(1).toLowerCase()}.svg`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 640
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#0F172A'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // Header
    ctx.fillStyle = '#F8FAFC'
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif'
    ctx.fillText(`PaneTool Color Wheel · ${t.harmonies[harmony].name}`, 44, 58)
    ctx.fillStyle = '#94A3B8'
    ctx.font = '16px ui-monospace, monospace'
    ctx.fillText(
      `${wheelMode.toUpperCase()} Model · Base ${primarySwatch.hex} · ${swatches.length} Swatches`,
      44,
      88,
    )

    // Swatch columns
    const padX = 44
    const topY = 120
    const gap = 18
    const totalW = canvas.width - padX * 2 - gap * (swatches.length - 1)
    const cardW = totalW / swatches.length
    const cardH = 468

    swatches.forEach((sw, i) => {
      const x = padX + i * (cardW + gap)
      ctx.fillStyle = sw.hex
      ctx.beginPath()
      ctx.roundRect(x, topY, cardW, cardH - 96, [14, 14, 0, 0])
      ctx.fill()

      ctx.fillStyle = '#1E293B'
      ctx.beginPath()
      ctx.roundRect(x, topY + cardH - 96, cardW, 96, [0, 0, 14, 14])
      ctx.fill()

      ctx.fillStyle = '#F8FAFC'
      ctx.font = 'bold 22px ui-monospace, monospace'
      ctx.fillText(sw.hex, x + 18, topY + cardH - 54)

      ctx.fillStyle = '#CBD5E1'
      ctx.font = '14px ui-monospace, monospace'
      ctx.fillText(`RGB ${sw.rgb.r}, ${sw.rgb.g}, ${sw.rgb.b}`, x + 18, topY + cardH - 26)
    })

    const url = canvas.toDataURL('image/png')
    const a = document.createElement('a')
    a.href = url
    a.download = `color-wheel-${harmony}-${primarySwatch.hex.slice(1).toLowerCase()}.png`
    a.click()
  }

  // Live UI Preview role mapping (can be rotated by user)
  const previewColors = useMemo(() => {
    const list = displaySwatches
    const get = (idx: number) => list[(idx + roleShift) % list.length]
    const bgSwatch = get(0)
    const accentSwatch = get(1 % list.length)
    const secondarySwatch = get(2 % list.length)
    const accent2Swatch = get(3 % list.length)

    // Choose dark or light card surface tinted subtly by bgSwatch
    const bgIsLight = relativeLuminance(bgSwatch.simRgb) > 0.45
    const cardBg = bgIsLight
      ? rgbToHex(mixRgb(bgSwatch.simRgb, { r: 255, g: 255, b: 255 }, 0.86))
      : rgbToHex(mixRgb(bgSwatch.simRgb, { r: 15, g: 23, b: 42 }, 0.82))
    const cardInk = bgIsLight ? '#0F172A' : '#F8FAFC'
    const cardMuted = bgIsLight ? '#475569' : '#CBD5E1'

    return {
      cardBg,
      cardInk,
      cardMuted,
      primary: bgSwatch,
      accent: accentSwatch,
      secondary: secondarySwatch,
      fourth: accent2Swatch,
    }
  }, [displaySwatches, roleShift])

  const fullBrightHex = useMemo(() => {
    const rgbHue = wheelMode === 'ryb' ? rybToRgbHue(wheelHue) : wheelHue
    return rgbToHex(hsvToRgb(rgbHue, sat, 1))
  }, [wheelMode, wheelHue, sat])

  const peakContrast = useMemo(() => {
    let best = 1
    for (let i = 0; i < swatches.length; i++) {
      for (let j = i + 1; j < swatches.length; j++) {
        best = Math.max(best, contrastRatio(swatches[i].rgb, swatches[j].rgb))
      }
    }
    return best
  }, [swatches])

  return (
    <div className="space-y-5">
      {/* Top KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={t.statHarmony} value={t.harmonies[harmony].name} sub={`${swatches.length} colors`} />
        <StatTile
          label={t.statBaseHex}
          value={primarySwatch.hex}
          sub={`HSL ${primarySwatch.hsl.h}° ${primarySwatch.hsl.s}% ${primarySwatch.hsl.l}%`}
        />
        <StatTile
          label={t.statWheelModel}
          value={wheelMode.toUpperCase()}
          sub={wheelMode === 'rgb' ? 'Digital HSV' : 'Artist RYB'}
        />
        <StatTile
          label={t.statBestContrast}
          value={`${peakContrast.toFixed(2)}:1`}
          sub={peakContrast >= 4.5 ? 'WCAG AA Pair' : peakContrast >= 3 ? 'Large Text Pair' : 'Tonal / Soft'}
        />
      </div>

      {/* Main 2-column Canva-style Wheel + Controls */}
      <div className="grid gap-5 lg:grid-cols-[minmax(320px,420px)_1fr]">
        {/* Step 1: Interactive Color Wheel */}
        <ToolPanel
          eyebrow={t.step1Eyebrow}
          title={t.step1Title}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton size="sm" variant="secondary" onClick={handleRandomize}>
                <Sparkles className="h-3.5 w-3.5" />
                {t.randomize}
              </ToolButton>
              <ToolButton size="sm" variant="ghost" onClick={handleReset} title={t.reset}>
                <RotateCcw className="h-3.5 w-3.5" />
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-4">
            {/* Base HEX input + quick presets */}
            <div className="flex items-end gap-2.5">
              <ToolField label={t.pickHexLabel} className="flex-1">
                <div className="flex items-center gap-2">
                  <label className="relative h-9 w-11 shrink-0 cursor-pointer overflow-hidden border border-[var(--pt-border)]">
                    <input
                      type="color"
                      value={primarySwatch.hex}
                      onChange={(e) => applyHexColor(e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      aria-label={t.pickHexLabel}
                    />
                    <span
                      className="block h-full w-full"
                      style={{ backgroundColor: displaySwatches[0].simHex }}
                    />
                  </label>
                  <ToolInput
                    value={hexDraft}
                    onFocus={() => {
                      hexInputFocusedRef.current = true
                    }}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase()
                      setHexDraft(next)
                      if (/^#?[0-9A-F]{6}$/.test(next.trim())) {
                        applyHexColor(next)
                      }
                    }}
                    onBlur={() => {
                      hexInputFocusedRef.current = false
                      const parsed = parseHex(hexDraft)
                      if (parsed) {
                        applyHexColor(hexDraft)
                        setHexDraft(rgbToHex(parsed))
                      } else {
                        setHexDraft(primarySwatch.hex)
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const parsed = parseHex(hexDraft)
                        if (parsed) {
                          applyHexColor(hexDraft)
                          setHexDraft(rgbToHex(parsed))
                        } else {
                          setHexDraft(primarySwatch.hex)
                        }
                      }
                    }}
                    maxLength={7}
                    className="pt-mono w-full uppercase"
                    spellCheck={false}
                  />
                  <CopyButton value={primarySwatch.hex} />
                </div>
              </ToolField>
            </div>

            {/* Quick base color dots */}
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => applyHexColor(hex)}
                  className={cn(
                    'h-6 w-6 cursor-pointer rounded-full border-2 transition-transform hover:scale-110',
                    primarySwatch.hex === hex
                      ? 'border-[var(--pt-ink)] scale-110'
                      : 'border-[var(--pt-surface-elevated)]',
                  )}
                  style={{ backgroundColor: hex }}
                  title={hex}
                  aria-label={hex}
                />
              ))}
            </div>

            {/* Interactive Canvas + SVG Handles Color Wheel */}
            <div className="flex flex-col items-center">
              <div
                ref={wheelBoxRef}
                onPointerDown={handleWheelPointerDown}
                onPointerMove={handleWheelPointerMove}
                onPointerUp={handleWheelPointerUp}
                onPointerCancel={handleWheelPointerUp}
                className="relative aspect-square w-full max-w-[300px] touch-none select-none cursor-crosshair"
              >
                <canvas
                  ref={canvasRef}
                  width={WHEEL_SIZE}
                  height={WHEEL_SIZE}
                  className="h-full w-full rounded-full"
                />

                {/* SVG geometry connectors & draggable handles */}
                <svg
                  viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  {/* Subtle outer guide ring */}
                  <circle
                    cx={WHEEL_CENTER}
                    cy={WHEEL_CENTER}
                    r={WHEEL_RADIUS}
                    fill="none"
                    stroke="rgba(128,128,128,0.28)"
                    strokeWidth="1.5"
                  />

                  {/* Connecting polygon for 3+ distinct hues */}
                  {harmony !== 'monochromatic' && handlePoints.length >= 3 && (
                    <polygon
                      points={handlePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                      fill="rgba(255,255,255,0.08)"
                      stroke="rgba(255,255,255,0.65)"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                  )}

                  {/* Spokes from center to each handle */}
                  {handlePoints.map((pt, idx) => (
                    <line
                      key={pt.sw.id}
                      x1={WHEEL_CENTER}
                      y1={WHEEL_CENTER}
                      x2={pt.x}
                      y2={pt.y}
                      stroke={idx === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.6)'}
                      strokeWidth={idx === 0 ? 2 : 1.4}
                    />
                  ))}

                  {/* Center pin */}
                  <circle
                    cx={WHEEL_CENTER}
                    cy={WHEEL_CENTER}
                    r="3.5"
                    fill="#FFFFFF"
                    stroke="rgba(0,0,0,0.45)"
                    strokeWidth="1.2"
                  />
                </svg>

                {/* Draggable handle buttons */}
                {handlePoints.map((pt, idx) => {
                  const leftPct = (pt.x / WHEEL_SIZE) * 100
                  const topPct = (pt.y / WHEEL_SIZE) * 100
                  const size = idx === 0 ? 26 : 20
                  return (
                    <div
                      key={pt.sw.id}
                      data-handle-index={idx}
                      style={{
                        left: `${leftPct}%`,
                        top: `${topPct}%`,
                        width: `${size}px`,
                        height: `${size}px`,
                        backgroundColor: pt.sw.simHex,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className={cn(
                        'absolute rounded-full border-[3px] border-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-shadow',
                        idx === 0
                          ? 'z-20 ring-2 ring-black/40 cursor-grab active:cursor-grabbing'
                          : 'z-10 ring-1 ring-black/30 cursor-grab active:cursor-grabbing',
                      )}
                      title={`${pt.sw.role}: ${pt.sw.hex}`}
                    />
                  )
                })}
              </div>
              <p className="mt-2 text-center text-xs text-[var(--pt-ink-muted)]">
                {t.wheelHint}
              </p>
            </div>

            {/* Canva-signature Brightness / Value bar directly beneath wheel */}
            <div className="space-y-3 border-t border-[var(--pt-border)] pt-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="pt-label">{t.brightnessLabel}</span>
                  <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                    {Math.round(val * 100)}%
                  </span>
                </div>
                <div
                  className="relative flex h-6 items-center rounded-full border border-[var(--pt-border)] px-2"
                  style={{
                    background: `linear-gradient(90deg, #000000 0%, ${fullBrightHex} 100%)`,
                  }}
                >
                  <input
                    type="range"
                    min={0.08}
                    max={1}
                    step={0.01}
                    value={val}
                    onChange={(e) => setVal(Number(e.target.value))}
                    className="h-full w-full cursor-pointer accent-white"
                    aria-label={t.brightnessLabel}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="pt-label">{t.saturationLabel}</span>
                  <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                    {Math.round(sat * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={sat}
                  onChange={(e) => setSat(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[var(--pt-accent)]"
                  aria-label={t.saturationLabel}
                />
              </div>

              {/* RGB vs RYB Wheel Model toggle */}
              <div className="space-y-1.5 pt-1">
                <span className="pt-label block">{t.wheelModeLabel}</span>
                <div className="grid grid-cols-2 gap-2">
                  <ToolButton
                    size="sm"
                    variant={wheelMode === 'rgb' ? 'primary' : 'secondary'}
                    onClick={() => handleSwitchWheelMode('rgb')}
                  >
                    {t.wheelRgb}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={wheelMode === 'ryb' ? 'primary' : 'secondary'}
                    onClick={() => handleSwitchWheelMode('ryb')}
                  >
                    {t.wheelRyb}
                  </ToolButton>
                </div>
                <p className="text-xs text-[var(--pt-ink-muted)]">
                  {wheelMode === 'rgb' ? t.wheelRgbHint : t.wheelRybHint}
                </p>
              </div>
            </div>
          </div>
        </ToolPanel>

        {/* Right column: Step 2 (Harmony Selector) + Step 3 (Big Canva Palette Strip) */}
        <div className="space-y-5">
          {/* Step 2: Color Combination / Harmony Selector */}
          <ToolPanel
            eyebrow={t.step2Eyebrow}
            title={t.step2Title}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                {(['normal', 'protanopia', 'deuteranopia', 'tritanopia'] as VisionMode[]).map((vm) => (
                  <button
                    key={vm}
                    type="button"
                    onClick={() => setVisionMode(vm)}
                    className={cn(
                      'cursor-pointer border px-2 py-0.5 text-xs font-medium transition-colors',
                      visionMode === vm
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {vm === 'normal'
                      ? t.visionNormal
                      : vm === 'protanopia'
                        ? t.visionProtan
                        : vm === 'deuteranopia'
                          ? t.visionDeutan
                          : t.visionTritan}
                  </button>
                ))}
              </div>
            }
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
              {HARMONY_LIST.map((item) => {
                const active = harmony === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setHarmony(item.id)}
                    className={cn(
                      'flex cursor-pointer flex-col items-center gap-1.5 border px-2.5 py-2.5 text-center transition-all',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-ink-muted)]',
                    )}
                  >
                    {/* Tiny geometric harmony icon */}
                    <svg viewBox="0 0 28 28" className="h-6 w-6">
                      <circle
                        cx="14"
                        cy="14"
                        r="11"
                        fill="none"
                        stroke="currentColor"
                        strokeOpacity="0.35"
                        strokeWidth="1.5"
                      />
                      {item.id === 'monochromatic' ? (
                        <>
                          <circle cx="14" cy="5" r="2.2" fill="currentColor" />
                          <circle cx="14" cy="9.5" r="1.9" fill="currentColor" fillOpacity="0.7" />
                          <circle cx="14" cy="14" r="1.6" fill="currentColor" fillOpacity="0.45" />
                        </>
                      ) : (
                        item.offsets.map((off, idx) => {
                          const rad = ((off - 90) * Math.PI) / 180
                          const px = 14 + Math.cos(rad) * 10
                          const py = 14 + Math.sin(rad) * 10
                          return (
                            <g key={idx}>
                              <line
                                x1="14"
                                y1="14"
                                x2={px}
                                y2={py}
                                stroke="currentColor"
                                strokeOpacity="0.55"
                                strokeWidth="1.2"
                              />
                              <circle cx={px} cy={py} r={idx === 0 ? 2.5 : 2} fill="currentColor" />
                            </g>
                          )
                        })
                      )}
                    </svg>
                    <span className="text-xs font-semibold leading-tight">
                      {t.harmonies[item.id].name}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border)] pt-3">
              <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                <Palette className="mr-1.5 inline h-3.5 w-3.5 text-[var(--pt-accent)]" />
                {t.harmonies[harmony].desc}
              </p>

              {(harmony === 'analogous' || harmony === 'split-complementary' || harmony === 'tetradic') && (
                <div className="flex items-center gap-2">
                  <Sliders className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                  <span className="pt-label whitespace-nowrap">{t.spreadLabel}</span>
                  <input
                    type="range"
                    min={harmony === 'tetradic' ? 30 : 15}
                    max={harmony === 'tetradic' ? 85 : 50}
                    step={1}
                    value={harmony === 'tetradic' ? tetradicSpread : analogousSpread}
                    onChange={(e) => {
                      const v = Number(e.target.value)
                      if (harmony === 'tetradic') setTetradicSpread(v)
                      else setAnalogousSpread(v)
                    }}
                    className="w-24 cursor-pointer accent-[var(--pt-accent)]"
                    aria-label={t.spreadLabel}
                  />
                  <span className="pt-mono w-8 text-right text-xs font-semibold text-[var(--pt-ink)]">
                    {harmony === 'tetradic' ? tetradicSpread : analogousSpread}°
                  </span>
                </div>
              )}
            </div>
          </ToolPanel>

          {/* Step 3: Tall Canva-style Palette Strip */}
          <ToolPanel
            eyebrow={t.step3Eyebrow}
            title={t.step3Title}
            actions={
              <CopyButton
                value={swatches.map((s) => s.hex).join(', ')}
                label="HEX List"
              />
            }
          >
            <div
              className={cn(
                'grid gap-3',
                displaySwatches.length === 2 && 'grid-cols-1 sm:grid-cols-2',
                displaySwatches.length === 3 && 'grid-cols-1 sm:grid-cols-3',
                displaySwatches.length >= 4 && 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4',
              )}
            >
              {displaySwatches.map((sw) => {
                const isCopied = copiedKey === sw.id
                return (
                  <div
                    key={sw.id}
                    className="flex flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]"
                  >
                    {/* Tall clickable color swatch */}
                    <button
                      type="button"
                      onClick={() => copyInline(sw.id, sw.hex)}
                      style={{
                        backgroundColor: sw.simHex,
                        color: sw.textOnSwatch,
                      }}
                      className="group relative flex min-h-[124px] w-full cursor-pointer flex-col justify-between p-3 text-left transition-opacity hover:opacity-95"
                      title={t.clickToCopy}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="pt-mono rounded px-1.5 py-0.5 text-[0.75rem] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor:
                              sw.textOnSwatch === '#FFFFFF'
                                ? 'rgba(0,0,0,0.28)'
                                : 'rgba(255,255,255,0.45)',
                          }}
                        >
                          {sw.isPrimary ? t.primaryTag : sw.role}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold opacity-90">
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              {t.copied}
                            </>
                          ) : (
                            <Copy className="h-3.5 w-3.5 opacity-75 group-hover:opacity-100" />
                          )}
                        </span>
                      </div>

                      <div>
                        <div className="pt-mono text-lg font-bold tracking-tight">{sw.hex}</div>
                        <div className="pt-mono text-xs opacity-85">
                          rgb({sw.rgb.r}, {sw.rgb.g}, {sw.rgb.b})
                        </div>
                      </div>
                    </button>

                    {/* Technical color readout & contrast badges */}
                    <div className="space-y-1.5 p-2.5 text-xs">
                      <div className="flex items-center justify-between text-[var(--pt-ink-soft)]">
                        <span className="pt-mono">HSL</span>
                        <span className="pt-mono font-medium text-[var(--pt-ink)]">
                          {sw.hsl.h}° {sw.hsl.s}% {sw.hsl.l}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[var(--pt-ink-soft)]">
                        <span className="pt-mono">OKLCH</span>
                        <span className="pt-mono font-medium text-[var(--pt-ink)]">
                          {sw.oklch.l} {sw.oklch.c} {sw.oklch.h}°
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[var(--pt-ink-soft)]">
                        <span className="pt-mono">CMYK</span>
                        <span className="pt-mono font-medium text-[var(--pt-ink)]">
                          {sw.cmyk.c}/{sw.cmyk.m}/{sw.cmyk.y}/{sw.cmyk.k}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-[var(--pt-border)] pt-1.5">
                        <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {t.contrastOnWhite}:{' '}
                          <strong className="text-[var(--pt-ink)]">
                            {sw.contrastWhite.toFixed(1)}:1
                          </strong>
                        </span>
                        <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {t.contrastOnBlack}:{' '}
                          <strong className="text-[var(--pt-ink)]">
                            {sw.contrastBlack.toFixed(1)}:1
                          </strong>
                        </span>
                      </div>
                      {!sw.isPrimary && (
                        <button
                          type="button"
                          onClick={() => applyHexColor(sw.hex)}
                          className="mt-1 inline-flex w-full cursor-pointer items-center justify-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] py-1 text-xs font-medium text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          {t.setAsBase}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </ToolPanel>
        </div>
      </div>

      {/* Tints / Shades / Tones scale explorer for base color */}
      <ToolPanel eyebrow={t.variationsEyebrow} title={t.variationsTitle}>
        <div className="space-y-3">
          {(
            [
              { label: t.tintsLabel, list: scaleVariations.tints, prefix: 'tint' },
              { label: t.shadesLabel, list: scaleVariations.shades, prefix: 'shade' },
              { label: t.tonesLabel, list: scaleVariations.tones, prefix: 'tone' },
            ] as const
          ).map((row) => (
            <div key={row.prefix} className="space-y-1.5">
              <div className="pt-label">{row.label}</div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {row.list.map((hex, idx) => {
                  const rgb = parseHex(hex) ?? primarySwatch.rgb
                  const sim = simulateVision(rgb, visionMode)
                  const simHex = rgbToHex(sim)
                  const ink =
                    contrastRatio(sim, { r: 255, g: 255, b: 255 }) >= 4.5 ? '#FFFFFF' : '#111827'
                  const key = `${row.prefix}-${idx}`
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => copyInline(key, hex)}
                      style={{ backgroundColor: simHex, color: ink }}
                      className="flex h-11 cursor-pointer items-center justify-center border border-black/10 px-2 pt-mono text-xs font-semibold transition-transform hover:scale-[1.02]"
                      title={t.clickToCopy}
                    >
                      {copiedKey === key ? t.copied : hex}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>

      {/* Bottom 2-column: Live UI Preview + Export Tokens & PNG/SVG Card */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Live Design / UI Harmony Preview */}
        <ToolPanel
          eyebrow={t.previewEyebrow}
          title={t.previewTitle}
          actions={
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => setRoleShift((prev) => (prev + 1) % swatches.length)}
            >
              <Shuffle className="h-3.5 w-3.5" />
              {t.rotateRoles}
            </ToolButton>
          }
        >
          <div
            className="overflow-hidden border border-[var(--pt-border)] p-5 transition-colors"
            style={{ backgroundColor: previewColors.cardBg, color: previewColors.cardInk }}
          >
            {/* Top accent ribbon */}
            <div className="mb-4 flex items-center justify-between gap-2">
              <span
                className="pt-mono inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-bold tracking-wider uppercase"
                style={{
                  backgroundColor: previewColors.primary.simHex,
                  color: previewColors.primary.textOnSwatch,
                }}
              >
                {t.previewBadge} · {t.harmonies[harmony].name}
              </span>
              <div className="flex items-center gap-1">
                {displaySwatches.map((sw) => (
                  <span
                    key={sw.id}
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: sw.simHex }}
                  />
                ))}
              </div>
            </div>

            <h3 className="text-xl font-bold leading-snug tracking-tight">
              {t.previewHeadline}
            </h3>
            <p className="mt-2 text-xs leading-relaxed" style={{ color: previewColors.cardMuted }}>
              {t.previewSub}
            </p>

            {/* Sample Buttons */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <span
                className="inline-flex items-center rounded px-3.5 py-2 text-xs font-bold shadow-sm"
                style={{
                  backgroundColor: previewColors.accent.simHex,
                  color: previewColors.accent.textOnSwatch,
                }}
              >
                {t.previewCtaPrimary}
              </span>
              <span
                className="inline-flex items-center rounded border-2 px-3.5 py-1.5 text-xs font-semibold"
                style={{
                  borderColor: previewColors.secondary.simHex,
                  color: previewColors.cardInk,
                }}
              >
                {t.previewCtaSecondary}
              </span>
            </div>

            {/* Mini Bar Chart / Metric Blocks */}
            <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-black/10 pt-4">
              {displaySwatches.slice(0, 3).map((sw, idx) => (
                <div
                  key={sw.id}
                  className="rounded p-2.5"
                  style={{
                    backgroundColor:
                      previewColors.cardInk === '#0F172A'
                        ? 'rgba(15,23,42,0.06)'
                        : 'rgba(255,255,255,0.08)',
                  }}
                >
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/15">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${[86, 68, 54][idx] ?? 60}%`,
                        backgroundColor: sw.simHex,
                      }}
                    />
                  </div>
                  <div className="pt-mono mt-2 text-xs font-bold">{sw.hex}</div>
                  <div className="text-[0.75rem] opacity-75">{sw.role}</div>
                </div>
              ))}
            </div>
          </div>
        </ToolPanel>

        {/* Export Panel */}
        <ToolPanel
          eyebrow={t.exportEyebrow}
          title={t.exportTitle}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton size="sm" variant="primary" onClick={handleDownloadPng}>
                <Download className="h-3.5 w-3.5" />
                {t.downloadPng}
              </ToolButton>
              <ToolButton size="sm" variant="secondary" onClick={handleDownloadSvg}>
                <Download className="h-3.5 w-3.5" />
                {t.downloadSvg}
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'css', label: t.exportCss },
                  { id: 'tailwind', label: t.exportTailwind },
                  { id: 'json', label: t.exportJson },
                  { id: 'svg', label: t.exportSvg },
                ] as const
              ).map((tab) => (
                <ToolButton
                  key={tab.id}
                  size="sm"
                  variant={exportFormat === tab.id ? 'primary' : 'secondary'}
                  onClick={() => setExportFormat(tab.id)}
                >
                  {tab.label}
                </ToolButton>
              ))}
              <ToolBadge tone="neutral" className="ml-auto">
                {swatches.length} Tokens
              </ToolBadge>
            </div>

            <CodeOutput value={exportCode} className="max-h-[250px] overflow-auto" />
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
