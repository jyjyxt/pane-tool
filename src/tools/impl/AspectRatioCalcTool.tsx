import { ArrowLeftRight, Lock, Unlock } from 'lucide-react'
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
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { gcdInt } from '#/tools/image/imageUtils'

interface RatioPreset {
  id: string
  label: string
  w: number
  h: number
  note: Record<LocaleId, string>
}

const PRESETS: readonly RatioPreset[] = [
  { id: '16:9', label: '16:9', w: 1920, h: 1080, note: { en: 'Full HD / 4K / YouTube', 'zh-CN': '高清视频 / B站 / YouTube', ja: 'フルHD・4K・YouTube' } },
  { id: '9:16', label: '9:16', w: 1080, h: 1920, note: { en: 'Shorts / Reels / TikTok', 'zh-CN': '竖屏短视频 / 抖音', ja: '縦型ショート・Reels' } },
  { id: '3:4', label: '3:4', w: 1200, h: 1600, note: { en: 'RedNote / Portrait Cover', 'zh-CN': '小红书竖图封面', ja: '縦長SNSカバー' } },
  { id: '4:5', label: '4:5', w: 1080, h: 1350, note: { en: 'Instagram Feed Portrait', 'zh-CN': 'Instagram 竖版主图', ja: 'Instagram 縦長投稿' } },
  { id: '1:1', label: '1:1', w: 1080, h: 1080, note: { en: 'Square Avatar / Feed', 'zh-CN': '正方形头像 / 电商主图', ja: '正方形アイコン・投稿' } },
  { id: '4:3', label: '4:3', w: 1600, h: 1200, note: { en: 'Classic Photo / iPad', 'zh-CN': '经典相片 / 平板画幅', ja: 'クラシック写真・iPad' } },
  { id: '3:2', label: '3:2', w: 1800, h: 1200, note: { en: 'Full-Frame DSLR / 35mm', 'zh-CN': '单反全画幅 / 35mm', ja: '一眼レフ・35mmフィルム' } },
  { id: '21:9', label: '21:9', w: 2560, h: 1080, note: { en: 'Ultrawide Monitor', 'zh-CN': '带鱼屏 / 超宽画幅', ja: 'ウルトラワイド画面' } },
  { id: '2.39:1', label: '2.39:1', w: 2390, h: 1000, note: { en: 'Anamorphic Cinema', 'zh-CN': '电影宽银幕', ja: 'シネマスコープ' } },
  { id: '1.91:1', label: '1.91:1', w: 1200, h: 630, note: { en: 'Open Graph / Social Card', 'zh-CN': 'OG 分享卡片 (1200×630)', ja: 'OGP シェア画像' } },
  { id: 'a4', label: 'A4 (1:√2)', w: 2480, h: 3508, note: { en: 'ISO A-Series Print', 'zh-CN': 'A4 印刷纸比例', ja: 'A4 用紙比率' } },
  { id: 'golden', label: '1.618:1', w: 1618, h: 1000, note: { en: 'Golden Ratio', 'zh-CN': '黄金分割比例', ja: '黄金比' } },
]

const STANDARD_RATIOS: ReadonlyArray<{ label: string; value: number }> = [
  { label: '1:1', value: 1 },
  { label: '4:3', value: 4 / 3 },
  { label: '3:4', value: 3 / 4 },
  { label: '3:2', value: 3 / 2 },
  { label: '2:3', value: 2 / 3 },
  { label: '16:10', value: 16 / 10 },
  { label: '10:16', value: 10 / 16 },
  { label: '16:9', value: 16 / 9 },
  { label: '9:16', value: 9 / 16 },
  { label: '4:5', value: 4 / 5 },
  { label: '5:4', value: 5 / 4 },
  { label: '21:9', value: 21 / 9 },
  { label: '9:21', value: 9 / 21 },
  { label: '1.85:1', value: 1.85 },
  { label: '1.91:1', value: 1.91 },
  { label: '2.39:1', value: 2.39 },
  { label: '1:√2', value: 1 / Math.SQRT2 },
  { label: '√2:1', value: Math.SQRT2 },
  { label: '1.618:1', value: 1.61803398875 },
]

const STANDARD_STEPS = [360, 480, 640, 720, 768, 1080, 1280, 1440, 1920, 2160, 2560, 3840]
const MAX_DIMENSION = 1_000_000

function clampDimension(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1
  if (value >= MAX_DIMENSION) return MAX_DIMENSION
  return Math.max(1, Math.round(value))
}

function parsePositiveNumber(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const num = Number(trimmed)
  if (!Number.isFinite(num) || num <= 0) return null
  return num
}

/**
 * Converts a pair of positive numbers (possibly decimals like 2.39 and 1) into a
 * reduced integer ratio pair without rounding drift.
 */
function simplifyRatioPair(a: number, b: number): { rw: number; rh: number } {
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
    return { rw: 1, rh: 1 }
  }
  // Scale decimals up to integers (up to 4 decimal places) before gcd
  let scale = 1
  while (
    scale < 10_000 &&
    (Math.abs(a * scale - Math.round(a * scale)) > 1e-6 ||
      Math.abs(b * scale - Math.round(b * scale)) > 1e-6)
  ) {
    scale *= 10
  }
  const iw = Math.max(1, Math.round(a * scale))
  const ih = Math.max(1, Math.round(b * scale))
  const g = gcdInt(iw, ih)
  return { rw: iw / g, rh: ih / g }
}

function parseCustomRatio(raw: string): { w: number; h: number } | null {
  const cleaned = raw.trim().replace(/\s+/g, '')
  const match = /^(\d+(?:\.\d+)?)[:/](\d+(?:\.\d+)?)$/.exec(cleaned)
  if (!match) return null
  const rw = Number(match[1])
  const rh = Number(match[2])
  if (!Number.isFinite(rw) || !Number.isFinite(rh) || rw <= 0 || rh <= 0) return null
  if (rw > MAX_DIMENSION || rh > MAX_DIMENSION) return null
  const { rw: sw, rh: sh } = simplifyRatioPair(rw, rh)
  return { w: sw, h: sh }
}

function findNearestStandardRatio(
  ratio: number,
  currentLabel: string,
): { label: string; diffPct: number } | null {
  if (!Number.isFinite(ratio) || ratio <= 0) return null
  let best: { label: string; diffPct: number; absPct: number } | null = null
  for (const cand of STANDARD_RATIOS) {
    const diffPct = ((ratio - cand.value) / cand.value) * 100
    const absPct = Math.abs(diffPct)
    if (!best || absPct < best.absPct) {
      best = { label: cand.label, diffPct, absPct }
    }
  }
  if (!best || best.absPct > 15) return null
  if (best.label === currentLabel && best.absPct < 0.005) return null
  return { label: best.label, diffPct: best.diffPct }
}

function formatMegapixels(w: number, h: number): string {
  const total = w * h
  if (!Number.isFinite(total)) return '—'
  if (total < 100_000) return `${total.toLocaleString()} px`
  const mp = total / 1_000_000
  if (mp >= 1000) return `${(mp / 1000).toFixed(2)} GP`
  return `${mp.toFixed(2)} MP`
}

interface AspectRatioCopy {
  inputTitle: string
  presetsTitle: string
  previewTitle: string
  tableTitle: string
  cssTitle: string
  widthLabel: string
  heightLabel: string
  customRatioLabel: string
  customRatioPlaceholder: string
  applyRatioBtn: string
  invalidRatioHint: string
  swapBtn: string
  lockRatio: string
  unlockRatio: string
  statRatio: string
  statDecimal: string
  statMegapixels: string
  statOrientation: string
  landscape: string
  portrait: string
  square: string
  nearestBadge: (label: string, diff: string) => string
  codecCheck: string
  snapMod2: string
  snapMod16: string
  copyRatio: string
  copyDimensions: string
  copyTailwind: string
  axisByWidth: string
  axisByHeight: string
  colWidth: string
  colHeight: string
  colExact: string
  badgeExact: string
  badgeRounded: string
}

const COPY: Record<LocaleId, AspectRatioCopy> = {
  en: {
    inputTitle: 'Dimensions & Locked Scaling',
    presetsTitle: 'Common Aspect Ratio Presets',
    previewTitle: 'Visual Frame Preview',
    tableTitle: 'Responsive Size Ladder',
    cssTitle: 'CSS Aspect-Ratio Snippets',
    widthLabel: 'Width (px)',
    heightLabel: 'Height (px)',
    customRatioLabel: 'Custom Ratio (W:H or W/H)',
    customRatioPlaceholder: 'e.g. 16:9, 2.39:1, 4:5',
    applyRatioBtn: 'Apply',
    invalidRatioHint: 'Enter a valid ratio like 16:9 or 2.39:1',
    swapBtn: 'Swap W ↔ H',
    lockRatio: 'Ratio Locked',
    unlockRatio: 'Lock Ratio to Scale',
    statRatio: 'Simplified Ratio',
    statDecimal: 'Decimal Ratio',
    statMegapixels: 'Megapixels',
    statOrientation: 'Orientation',
    landscape: 'Landscape',
    portrait: 'Portrait',
    square: 'Square',
    nearestBadge: (label, diff) => `≈ ${label} (${diff})`,
    codecCheck: 'Video Codec Alignment',
    snapMod2: 'Snap mod 2',
    snapMod16: 'Snap mod 16',
    copyRatio: 'Ratio',
    copyDimensions: 'W×H',
    copyTailwind: 'Tailwind',
    axisByWidth: 'By Width',
    axisByHeight: 'By Height',
    colWidth: 'Width',
    colHeight: 'Height',
    colExact: 'Integer Pixel',
    badgeExact: 'Exact',
    badgeRounded: '~Rounded',
  },
  'zh-CN': {
    inputTitle: '分辨率输入与锁比缩放',
    presetsTitle: '常用画幅比例预设',
    previewTitle: '画幅比例可视化预览',
    tableTitle: '常用响应式尺寸阶梯表',
    cssTitle: 'CSS aspect-ratio 代码片段',
    widthLabel: '宽度 (px)',
    heightLabel: '高度 (px)',
    customRatioLabel: '自定义比例（宽:高 或 宽/高）',
    customRatioPlaceholder: '例如 16:9、2.39:1、4:5',
    applyRatioBtn: '应用比例',
    invalidRatioHint: '请输入有效比例，如 16:9 或 2.39:1',
    swapBtn: '宽高互换',
    lockRatio: '已锁定比例',
    unlockRatio: '锁定比例联动缩放',
    statRatio: '最简宽高比',
    statDecimal: '小数比例值',
    statMegapixels: '总像素',
    statOrientation: '画面方向',
    landscape: '横屏 (Landscape)',
    portrait: '竖屏 (Portrait)',
    square: '正方形 (Square)',
    nearestBadge: (label, diff) => `≈ ${label} (${diff})`,
    codecCheck: '视频编码整除校验',
    snapMod2: '对齐 mod 2',
    snapMod16: '对齐 mod 16',
    copyRatio: '复制比例',
    copyDimensions: '复制尺寸',
    copyTailwind: 'Tailwind 类名',
    axisByWidth: '按宽度推算',
    axisByHeight: '按高度推算',
    colWidth: '宽度',
    colHeight: '高度',
    colExact: '像素整除',
    badgeExact: '整数',
    badgeRounded: '约整',
  },
  ja: {
    inputTitle: 'サイズ入力＆比率固定リサイズ',
    presetsTitle: '定番アスペクト比プリセット',
    previewTitle: '比率プレビュー',
    tableTitle: 'レスポンシブ解像度早見表',
    cssTitle: 'CSS aspect-ratio スニペット',
    widthLabel: '幅 (px)',
    heightLabel: '高さ (px)',
    customRatioLabel: 'カスタム比率 (W:H または W/H)',
    customRatioPlaceholder: '例: 16:9, 2.39:1, 4:5',
    applyRatioBtn: '適用',
    invalidRatioHint: '16:9 や 2.39:1 の形式で入力してください',
    swapBtn: '縦横入替',
    lockRatio: '比率ロック中',
    unlockRatio: '比率をロックして連動',
    statRatio: '最簡比率',
    statDecimal: '小数比',
    statMegapixels: '画素数',
    statOrientation: '向き',
    landscape: '横長',
    portrait: '縦長',
    square: '正方形',
    nearestBadge: (label, diff) => `≈ ${label} (${diff})`,
    codecCheck: '動画コーデック割り切り判定',
    snapMod2: 'mod 2 に揃える',
    snapMod16: 'mod 16 に揃える',
    copyRatio: '比率',
    copyDimensions: 'W×H',
    copyTailwind: 'Tailwind',
    axisByWidth: '幅から算出',
    axisByHeight: '高さから算出',
    colWidth: '幅',
    colHeight: '高さ',
    colExact: '整数ピクセル',
    badgeExact: '整数',
    badgeRounded: '近似',
  },
}

export function AspectRatioCalcTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [width, setWidth] = useState(1920)
  const [height, setHeight] = useState(1080)
  const [widthDraft, setWidthDraft] = useState('1920')
  const [heightDraft, setHeightDraft] = useState('1080')
  const [locked, setLocked] = useState(true)
  const [lockedPair, setLockedPair] = useState<{ w: number; h: number }>({ w: 16, h: 9 })
  const [customRatioDraft, setCustomRatioDraft] = useState('16:9')
  const [customRatioError, setCustomRatioError] = useState(false)
  const [ladderAxis, setLadderAxis] = useState<'width' | 'height'>('width')

  const syncDimensions = (nextW: number, nextH: number, nextPair?: { w: number; h: number }) => {
    const safeW = clampDimension(nextW)
    const safeH = clampDimension(nextH)
    setWidth(safeW)
    setHeight(safeH)
    setWidthDraft(String(safeW))
    setHeightDraft(String(safeH))
    if (nextPair) {
      setLockedPair(nextPair)
      setCustomRatioDraft(`${nextPair.w}:${nextPair.h}`)
    } else if (!locked) {
      const { rw, rh } = simplifyRatioPair(safeW, safeH)
      setLockedPair({ w: rw, h: rh })
      setCustomRatioDraft(`${rw}:${rh}`)
    }
    setCustomRatioError(false)
  }

  const handleWidthDraftChange = (raw: string) => {
    setWidthDraft(raw)
    const parsed = parsePositiveNumber(raw)
    if (parsed === null) return
    const safeW = clampDimension(parsed)
    setWidth(safeW)
    if (locked) {
      const computedH = clampDimension((safeW * lockedPair.h) / lockedPair.w)
      setHeight(computedH)
      setHeightDraft(String(computedH))
    } else {
      const { rw, rh } = simplifyRatioPair(safeW, height)
      setLockedPair({ w: rw, h: rh })
      setCustomRatioDraft(`${rw}:${rh}`)
    }
  }

  const handleHeightDraftChange = (raw: string) => {
    setHeightDraft(raw)
    const parsed = parsePositiveNumber(raw)
    if (parsed === null) return
    const safeH = clampDimension(parsed)
    setHeight(safeH)
    if (locked) {
      const computedW = clampDimension((safeH * lockedPair.w) / lockedPair.h)
      setWidth(computedW)
      setWidthDraft(String(computedW))
    } else {
      const { rw, rh } = simplifyRatioPair(width, safeH)
      setLockedPair({ w: rw, h: rh })
      setCustomRatioDraft(`${rw}:${rh}`)
    }
  }

  const normalizeWidthOnBlur = () => {
    const parsed = parsePositiveNumber(widthDraft)
    if (parsed === null) {
      setWidthDraft(String(width))
      return
    }
    const safeW = clampDimension(parsed)
    setWidth(safeW)
    setWidthDraft(String(safeW))
    if (locked) {
      const computedH = clampDimension((safeW * lockedPair.h) / lockedPair.w)
      setHeight(computedH)
      setHeightDraft(String(computedH))
    } else {
      const { rw, rh } = simplifyRatioPair(safeW, height)
      setLockedPair({ w: rw, h: rh })
      setCustomRatioDraft(`${rw}:${rh}`)
    }
  }

  const normalizeHeightOnBlur = () => {
    const parsed = parsePositiveNumber(heightDraft)
    if (parsed === null) {
      setHeightDraft(String(height))
      return
    }
    const safeH = clampDimension(parsed)
    setHeight(safeH)
    setHeightDraft(String(safeH))
    if (locked) {
      const computedW = clampDimension((safeH * lockedPair.w) / lockedPair.h)
      setWidth(computedW)
      setWidthDraft(String(computedW))
    } else {
      const { rw, rh } = simplifyRatioPair(width, safeH)
      setLockedPair({ w: rw, h: rh })
      setCustomRatioDraft(`${rw}:${rh}`)
    }
  }

  const toggleLock = () => {
    if (!locked) {
      const { rw, rh } = simplifyRatioPair(width, height)
      setLockedPair({ w: rw, h: rh })
      setCustomRatioDraft(`${rw}:${rh}`)
    }
    setLocked((l) => !l)
  }

  const applyPreset = (p: RatioPreset) => {
    const { rw, rh } = simplifyRatioPair(p.w, p.h)
    syncDimensions(p.w, p.h, { w: rw, h: rh })
    setLadderAxis(p.h > p.w ? 'height' : 'width')
  }

  const handleApplyCustomRatio = () => {
    const parsed = parseCustomRatio(customRatioDraft)
    if (!parsed) {
      setCustomRatioError(true)
      return
    }
    setCustomRatioError(false)
    const baseW = Math.max(1, width)
    const nextH = clampDimension((baseW * parsed.h) / parsed.w)
    setLocked(true)
    syncDimensions(baseW, nextH, parsed)
    setLadderAxis(parsed.h > parsed.w ? 'height' : 'width')
  }

  const swapDimensions = () => {
    const nextPair = { w: lockedPair.h, h: lockedPair.w }
    syncDimensions(height, width, nextPair)
    setLadderAxis((prev) => (prev === 'width' ? 'height' : 'width'))
  }

  const snapToMod = (mod: number) => {
    const snappedW = clampDimension(Math.max(mod, Math.round(width / mod) * mod))
    const snappedH = clampDimension(Math.max(mod, Math.round(height / mod) * mod))
    setWidth(snappedW)
    setHeight(snappedH)
    setWidthDraft(String(snappedW))
    setHeightDraft(String(snappedH))
    if (!locked) {
      const { rw, rh } = simplifyRatioPair(snappedW, snappedH)
      setLockedPair({ w: rw, h: rh })
      setCustomRatioDraft(`${rw}:${rh}`)
    }
  }

  const metrics = useMemo(() => {
    const w = clampDimension(width)
    const h = clampDimension(height)
    const { rw, rh } = locked
      ? simplifyRatioPair(lockedPair.w, lockedPair.h)
      : simplifyRatioPair(w, h)
    const dec = rw / rh
    const orient = w === h ? copy.square : w > h ? copy.landscape : copy.portrait
    const paddingPct = ((rh / rw) * 100).toFixed(4).replace(/\.?0+$/, '')
    const ratioStr = `${rw}:${rh}`
    const tailwindClass = `aspect-[${rw}/${rh}]`
    const nearest = findNearestStandardRatio(w / h, ratioStr)

    return {
      w,
      h,
      rw,
      rh,
      dec,
      ratioStr,
      dimensionsStr: `${w}×${h}`,
      tailwindClass,
      decStr: `${dec.toFixed(3).replace(/\.?0+$/, '')}:1`,
      mpStr: formatMegapixels(w, h),
      orient,
      nearest,
      mod2: w % 2 === 0 && h % 2 === 0,
      mod8: w % 8 === 0 && h % 8 === 0,
      mod16: w % 16 === 0 && h % 16 === 0,
      css: `.media-box {\n  aspect-ratio: ${rw} / ${rh};\n  width: 100%;\n}\n\n/* Legacy padding-top fallback */\n.media-box-legacy {\n  position: relative;\n  padding-top: ${paddingPct}%;\n}\n\n/* Tailwind CSS */\n/* ${tailwindClass} */`,
    }
  }, [width, height, locked, lockedPair, copy])

  const ladder = useMemo(() => {
    const ratio = metrics.rw / metrics.rh
    return STANDARD_STEPS.map((step) => {
      if (ladderAxis === 'width') {
        const exactH = step / ratio
        const roundedH = clampDimension(exactH)
        const isExact = Math.abs(exactH - roundedH) < 0.005
        return { w: step, h: roundedH, isExact }
      }
      const exactW = step * ratio
      const roundedW = clampDimension(exactW)
      const isExact = Math.abs(exactW - roundedW) < 0.005
      return { w: roundedW, h: step, isExact }
    })
  }, [metrics.rw, metrics.rh, ladderAxis])

  const previewBox = useMemo(() => {
    const ratio = metrics.rw / metrics.rh
    const maxW = 280
    const maxH = 190
    if (ratio >= maxW / maxH) {
      return { w: maxW, h: Math.max(24, Math.round(maxW / ratio)) }
    }
    return { w: Math.max(24, Math.round(maxH * ratio)), h: maxH }
  }, [metrics.rw, metrics.rh])

  const showLabelInsideBox = previewBox.w >= 110 && previewBox.h >= 58

  const formatDiffPct = (diffPct: number): string => {
    const sign = diffPct >= 0 ? '+' : ''
    return `${sign}${diffPct.toFixed(2)}%`
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={copy.statRatio}
          value={metrics.ratioStr}
          sub={
            metrics.nearest
              ? copy.nearestBadge(
                  metrics.nearest.label,
                  formatDiffPct(metrics.nearest.diffPct),
                )
              : undefined
          }
        />
        <StatTile label={copy.statDecimal} value={metrics.decStr} />
        <StatTile label={copy.statMegapixels} value={metrics.mpStr} />
        <StatTile label={copy.statOrientation} value={metrics.orient} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
        {/* Left: Input + Presets + CSS */}
        <div className="flex flex-col gap-5">
          <ToolPanel
            title={copy.inputTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant={locked ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={toggleLock}
                >
                  {locked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                  <span>{locked ? copy.lockRatio : copy.unlockRatio}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={swapDimensions}>
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>{copy.swapBtn}</span>
                </ToolButton>
              </div>
            }
          >
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={copy.widthLabel}>
                  <ToolInput
                    type="text"
                    inputMode="decimal"
                    value={widthDraft}
                    onChange={(e) => handleWidthDraftChange(e.target.value)}
                    onBlur={normalizeWidthOnBlur}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') normalizeWidthOnBlur()
                    }}
                    className="pt-mono text-base font-bold"
                  />
                </ToolField>
                <ToolField label={copy.heightLabel}>
                  <ToolInput
                    type="text"
                    inputMode="decimal"
                    value={heightDraft}
                    onChange={(e) => handleHeightDraftChange(e.target.value)}
                    onBlur={normalizeHeightOnBlur}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') normalizeHeightOnBlur()
                    }}
                    className="pt-mono text-base font-bold"
                  />
                </ToolField>
              </div>

              <ToolField label={copy.customRatioLabel}>
                <div className="flex gap-2">
                  <ToolInput
                    type="text"
                    size="sm"
                    value={customRatioDraft}
                    placeholder={copy.customRatioPlaceholder}
                    onChange={(e) => {
                      setCustomRatioDraft(e.target.value)
                      if (customRatioError) setCustomRatioError(false)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleApplyCustomRatio()
                    }}
                    className="flex-1 pt-mono font-semibold"
                  />
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={handleApplyCustomRatio}
                  >
                    <span>{copy.applyRatioBtn}</span>
                  </ToolButton>
                </div>
                {customRatioError && (
                  <span className="text-xs text-[var(--pt-danger)]">
                    {copy.invalidRatioHint}
                  </span>
                )}
              </ToolField>

              <div className="flex flex-wrap items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs">
                <span className="pt-label">{copy.codecCheck}:</span>
                <ToolBadge tone={metrics.mod2 ? 'success' : 'danger'}>
                  mod 2 {metrics.mod2 ? '✓' : '×'}
                </ToolBadge>
                <ToolBadge tone={metrics.mod8 ? 'success' : 'neutral'}>
                  mod 8 {metrics.mod8 ? '✓' : '×'}
                </ToolBadge>
                <ToolBadge tone={metrics.mod16 ? 'success' : 'neutral'}>
                  mod 16 {metrics.mod16 ? '✓' : '×'}
                </ToolBadge>
                {!metrics.mod2 && (
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => snapToMod(2)}
                    className="ml-auto px-2 py-0.5 text-[0.75rem]"
                  >
                    {copy.snapMod2}
                  </ToolButton>
                )}
                {!metrics.mod16 && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => snapToMod(16)}
                    className={`px-2 py-0.5 text-[0.75rem] ${metrics.mod2 ? 'ml-auto' : ''}`}
                  >
                    {copy.snapMod16}
                  </ToolButton>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <CopyButton value={metrics.ratioStr} label={copy.copyRatio} />
                <CopyButton value={metrics.dimensionsStr} label={copy.copyDimensions} />
                <CopyButton value={metrics.tailwindClass} label={copy.copyTailwind} />
              </div>
            </div>
          </ToolPanel>

          <ToolPanel title={copy.presetsTitle}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PRESETS.map((p) => {
                const isActive =
                  Math.abs(metrics.dec - p.w / p.h) < 0.002 &&
                  metrics.w === p.w &&
                  metrics.h === p.h
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => applyPreset(p)}
                    className={`flex cursor-pointer flex-col border px-3 py-2 text-left transition-colors ${
                      isActive
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] ring-1 ring-[var(--pt-accent)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-accent)]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="pt-mono text-sm font-bold text-[var(--pt-ink)]">
                        {p.label}
                      </span>
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {p.w}×{p.h}
                      </span>
                    </div>
                    <span className="mt-0.5 truncate text-xs text-[var(--pt-ink-muted)]">
                      {p.note[locale]}
                    </span>
                  </button>
                )
              })}
            </div>
          </ToolPanel>

          <ToolPanel title={copy.cssTitle} actions={<CopyButton value={metrics.css} />}>
            <CodeOutput value={metrics.css} copyable={false} />
          </ToolPanel>
        </div>

        {/* Right: Visual Frame Preview + Responsive Ladder */}
        <div className="flex flex-col gap-5">
          <ToolPanel title={copy.previewTitle}>
            <div className="flex min-h-[250px] flex-col items-center justify-center gap-3 bg-[var(--pt-surface-alt)] p-6">
              <div
                className="flex flex-col items-center justify-center overflow-hidden border-2 border-[var(--pt-accent)] bg-[var(--pt-accent)]/12 transition-all duration-150"
                style={{ width: previewBox.w, height: previewBox.h }}
              >
                {showLabelInsideBox && (
                  <span className="truncate px-2 pt-mono text-base font-bold text-[var(--pt-ink)]">
                    {metrics.ratioStr}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="font-bold text-[var(--pt-ink)]">{metrics.ratioStr}</span>
                <span>·</span>
                <span>
                  {metrics.w} × {metrics.h} px
                </span>
                {metrics.nearest && (
                  <ToolBadge tone="neutral">
                    {copy.nearestBadge(
                      metrics.nearest.label,
                      formatDiffPct(metrics.nearest.diffPct),
                    )}
                  </ToolBadge>
                )}
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            title={copy.tableTitle}
            actions={
              <div className="flex gap-1">
                <button
                  type="button"
                  data-active={ladderAxis === 'width'}
                  onClick={() => setLadderAxis('width')}
                  className="pt-tab cursor-pointer px-2 py-0.5 text-xs"
                >
                  {copy.axisByWidth}
                </button>
                <button
                  type="button"
                  data-active={ladderAxis === 'height'}
                  onClick={() => setLadderAxis('height')}
                  className="pt-tab cursor-pointer px-2 py-0.5 text-xs"
                >
                  {copy.axisByHeight}
                </button>
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--pt-border)] text-left">
                    <th className="py-2 pr-2 pt-label">{copy.colWidth}</th>
                    <th className="px-2 py-2 pt-label">{copy.colHeight}</th>
                    <th className="py-2 pl-2 text-right pt-label">{copy.colExact}</th>
                  </tr>
                </thead>
                <tbody>
                  {ladder.map((row) => {
                    const isCurrent = row.w === metrics.w && row.h === metrics.h
                    const selectRow = () => {
                      syncDimensions(row.w, row.h)
                    }
                    return (
                      <tr
                        key={`${ladderAxis}-${row.w}-${row.h}`}
                        role="button"
                        tabIndex={0}
                        aria-current={isCurrent ? 'true' : undefined}
                        onClick={selectRow}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            selectRow()
                          }
                        }}
                        className={`cursor-pointer border-b border-[var(--pt-border)]/50 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--pt-accent)] ${
                          isCurrent
                            ? 'bg-[var(--pt-accent)]/12 font-bold'
                            : 'hover:bg-[var(--pt-surface-alt)]'
                        }`}
                      >
                        <td className="py-1.5 pr-2 pt-mono font-semibold text-[var(--pt-ink)]">
                          {row.w} px
                        </td>
                        <td className="px-2 py-1.5 pt-mono text-[var(--pt-ink)]">
                          {row.h} px
                        </td>
                        <td className="py-1.5 pl-2 text-right">
                          <ToolBadge tone={row.isExact ? 'success' : 'neutral'}>
                            {row.isExact ? copy.badgeExact : copy.badgeRounded}
                          </ToolBadge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
