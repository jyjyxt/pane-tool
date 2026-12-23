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

const STANDARD_WIDTHS = [360, 480, 640, 768, 1080, 1280, 1440, 1920, 2560, 3840]
const MAX_DIMENSION = 1_000_000_000

function clampDimension(value: number): number {
  if (Number.isNaN(value) || value <= 0) return 1
  if (!Number.isFinite(value) || value >= MAX_DIMENSION) return MAX_DIMENSION
  return Math.max(1, Math.round(value))
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a))
  let y = Math.abs(Math.round(b))
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x === 0 ||
    y === 0 ||
    !Number.isSafeInteger(x) ||
    !Number.isSafeInteger(y)
  ) {
    return 1
  }
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    presetsTitle: string
    previewTitle: string
    tableTitle: string
    cssTitle: string
    widthLabel: string
    heightLabel: string
    swapBtn: string
    lockRatio: string
    unlockRatio: string
    scaleWidth: string
    scaleHeight: string
    statRatio: string
    statDecimal: string
    statMegapixels: string
    statOrientation: string
    landscape: string
    portrait: string
    square: string
    codecCheck: string
    colWidth: string
    colHeight: string
    colExact: string
  }
> = {
  en: {
    inputTitle: 'Dimensions & Locked Scaling',
    presetsTitle: 'Common Aspect Ratio Presets',
    previewTitle: 'Visual Frame Preview',
    tableTitle: 'Responsive Size Ladder',
    cssTitle: 'CSS Aspect-Ratio Snippets',
    widthLabel: 'Width (px)',
    heightLabel: 'Height (px)',
    swapBtn: 'Swap W ↔ H',
    lockRatio: 'Ratio Locked',
    unlockRatio: 'Lock Ratio to Scale',
    scaleWidth: 'Target Width → Calc Height',
    scaleHeight: 'Target Height → Calc Width',
    statRatio: 'Simplified Ratio',
    statDecimal: 'Decimal Ratio',
    statMegapixels: 'Megapixels',
    statOrientation: 'Orientation',
    landscape: 'Landscape',
    portrait: 'Portrait',
    square: 'Square',
    codecCheck: 'Video Codec Alignment (mod 2/8/16)',
    colWidth: 'Width',
    colHeight: 'Height',
    colExact: 'Integer Pixel',
  },
  'zh-CN': {
    inputTitle: '分辨率输入与锁比缩放',
    presetsTitle: '常用画幅比例预设',
    previewTitle: '画幅比例可视化预览',
    tableTitle: '常用响应式尺寸阶梯表',
    cssTitle: 'CSS aspect-ratio 代码片段',
    widthLabel: '宽度 (px)',
    heightLabel: '高度 (px)',
    swapBtn: '宽高互换',
    lockRatio: '已锁定比例',
    unlockRatio: '锁定比例联动缩放',
    scaleWidth: '输入目标宽度 → 算高度',
    scaleHeight: '输入目标高度 → 算宽度',
    statRatio: '最简宽高比',
    statDecimal: '小数比例值',
    statMegapixels: '总像素',
    statOrientation: '画面方向',
    landscape: '横屏 (Landscape)',
    portrait: '竖屏 (Portrait)',
    square: '正方形 (Square)',
    codecCheck: '视频编码整除校验 (mod 2/8/16)',
    colWidth: '宽度',
    colHeight: '高度',
    colExact: '像素整除',
  },
  ja: {
    inputTitle: 'サイズ入力＆比率固定リサイズ',
    presetsTitle: '定番アスペクト比プリセット',
    previewTitle: '比率プレビュー',
    tableTitle: 'レスポンシブ解像度早見表',
    cssTitle: 'CSS aspect-ratio スニペット',
    widthLabel: '幅 (px)',
    heightLabel: '高さ (px)',
    swapBtn: '縦横入替',
    lockRatio: '比率ロック中',
    unlockRatio: '比率をロックして連動',
    scaleWidth: '目標幅 → 高さを算出',
    scaleHeight: '目標高さ → 幅を算出',
    statRatio: '最簡比率',
    statDecimal: '小数比',
    statMegapixels: '画素数',
    statOrientation: '向き',
    landscape: '横長',
    portrait: '縦長',
    square: '正方形',
    codecCheck: '動画コーデック割り切り判定 (mod 2/8/16)',
    colWidth: '幅',
    colHeight: '高さ',
    colExact: '整数ピクセル',
  },
}

export function AspectRatioCalcTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [width, setWidth] = useState(1920)
  const [height, setHeight] = useState(1080)
  const [locked, setLocked] = useState(true)
  const [lockedRatio, setLockedRatio] = useState(1920 / 1080)

  const handleWidthChange = (nextW: number) => {
    const safeW = clampDimension(nextW)
    setWidth(safeW)
    if (locked) {
      const safeRatio = Number.isFinite(lockedRatio) && lockedRatio > 0 ? lockedRatio : 1
      setHeight(clampDimension(safeW / safeRatio))
    } else {
      setLockedRatio(safeW / clampDimension(height))
    }
  }

  const handleHeightChange = (nextH: number) => {
    const safeH = clampDimension(nextH)
    setHeight(safeH)
    if (locked) {
      const safeRatio = Number.isFinite(lockedRatio) && lockedRatio > 0 ? lockedRatio : 1
      setWidth(clampDimension(safeH * safeRatio))
    } else {
      setLockedRatio(clampDimension(width) / safeH)
    }
  }

  const toggleLock = () => {
    if (!locked) {
      setLockedRatio(clampDimension(width) / clampDimension(height))
    }
    setLocked((l) => !l)
  }

  const applyPreset = (p: RatioPreset) => {
    setWidth(p.w)
    setHeight(p.h)
    setLockedRatio(p.w / p.h)
  }

  const swapDimensions = () => {
    const safeW = clampDimension(width)
    const safeH = clampDimension(height)
    setWidth(safeH)
    setHeight(safeW)
    setLockedRatio(safeH / safeW)
  }

  const metrics = useMemo(() => {
    const w = clampDimension(width)
    const h = clampDimension(height)
    const divisor = gcd(w, h)
    const rw = w / divisor
    const rh = h / divisor
    const dec = w / h
    const mp = (w * h) / 1_000_000
    const orient = w === h ? copy.square : w > h ? copy.landscape : copy.portrait
    const paddingPct = ((h / w) * 100).toFixed(4).replace(/\.?0+$/, '')

    return {
      rw,
      rh,
      ratioStr: `${rw}:${rh}`,
      decStr: `${dec.toFixed(3).replace(/\.?0+$/, '')}:1`,
      mpStr: mp >= 0.1 ? `${mp.toFixed(2)} MP` : `${(w * h).toLocaleString()} px`,
      orient,
      mod2: w % 2 === 0 && h % 2 === 0,
      mod8: w % 8 === 0 && h % 8 === 0,
      mod16: w % 16 === 0 && h % 16 === 0,
      css: `.media-box {\n  aspect-ratio: ${rw} / ${rh};\n  width: 100%;\n}\n\n/* Legacy padding-top fallback */\n.media-box-legacy {\n  position: relative;\n  padding-top: ${paddingPct}%;\n}`,
    }
  }, [width, height, copy])

  const ladder = useMemo(() => {
    const ratio = clampDimension(width) / clampDimension(height)
    return STANDARD_WIDTHS.map((w) => {
      const exactH = w / ratio
      const roundedH = Math.max(1, Math.round(exactH))
      const isExact = Math.abs(exactH - roundedH) < 0.005
      return { w, h: roundedH, isExact }
    })
  }, [width, height])

  const previewBox = useMemo(() => {
    const ratio = clampDimension(width) / clampDimension(height)
    const maxW = 280
    const maxH = 200
    if (ratio >= maxW / maxH) {
      return { w: maxW, h: Math.max(32, Math.round(maxW / ratio)) }
    }
    return { w: Math.max(32, Math.round(maxH * ratio)), h: maxH }
  }, [width, height])

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={copy.statRatio} value={metrics.ratioStr} />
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
              <div className="flex items-center gap-1.5">
                <ToolButton variant={locked ? 'primary' : 'ghost'} size="sm" onClick={toggleLock}>
                  {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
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
                    type="number"
                    min={1}
                    value={width}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="pt-mono text-base font-bold"
                  />
                </ToolField>
                <ToolField label={copy.heightLabel}>
                  <ToolInput
                    type="number"
                    min={1}
                    value={height}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="pt-mono text-base font-bold"
                  />
                </ToolField>
              </div>

              <div className="flex flex-wrap items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs">
                <span className="pt-label">{copy.codecCheck}:</span>
                <ToolBadge tone={metrics.mod2 ? 'success' : 'danger'}>mod 2 {metrics.mod2 ? '✓' : '×'}</ToolBadge>
                <ToolBadge tone={metrics.mod8 ? 'success' : 'neutral'}>mod 8 {metrics.mod8 ? '✓' : '×'}</ToolBadge>
                <ToolBadge tone={metrics.mod16 ? 'success' : 'neutral'}>mod 16 {metrics.mod16 ? '✓' : '×'}</ToolBadge>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel title={copy.presetsTitle}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="flex flex-col border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-left transition-colors hover:border-[var(--pt-accent)]"
                >
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="pt-mono text-sm font-bold text-[var(--pt-ink)]">{p.label}</span>
                    <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {p.w}×{p.h}
                    </span>
                  </div>
                  <span className="mt-0.5 truncate text-xs text-[var(--pt-ink-muted)]">
                    {p.note[locale]}
                  </span>
                </button>
              ))}
            </div>
          </ToolPanel>

          <ToolPanel title={copy.cssTitle} actions={<CopyButton value={metrics.css} />}>
            <CodeOutput value={metrics.css} copyable={false} />
          </ToolPanel>
        </div>

        {/* Right: Visual Frame Preview + Responsive Ladder */}
        <div className="flex flex-col gap-5">
          <ToolPanel title={copy.previewTitle}>
            <div className="flex min-h-[240px] items-center justify-center bg-[var(--pt-surface-alt)] p-6">
              <div
                className="flex flex-col items-center justify-center border-2 border-[var(--pt-accent)] bg-[var(--pt-accent)]/12 transition-all duration-150"
                style={{ width: previewBox.w, height: previewBox.h }}
              >
                <span className="pt-mono text-lg font-bold text-[var(--pt-ink)]">
                  {metrics.ratioStr}
                </span>
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {width} × {height} px
                </span>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel title={copy.tableTitle}>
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
                  {ladder.map((row) => (
                    <tr
                      key={row.w}
                      onClick={() => {
                        const safeW = clampDimension(row.w)
                        const safeH = clampDimension(row.h)
                        setWidth(safeW)
                        setHeight(safeH)
                        if (!locked) {
                          setLockedRatio(safeW / safeH)
                        }
                      }}
                      className="cursor-pointer border-b border-[var(--pt-border)]/50 hover:bg-[var(--pt-surface-alt)]"
                    >
                      <td className="py-1.5 pr-2 pt-mono font-semibold text-[var(--pt-ink)]">
                        {row.w} px
                      </td>
                      <td className="px-2 py-1.5 pt-mono text-[var(--pt-ink)]">{row.h} px</td>
                      <td className="py-1.5 pl-2 text-right">
                        <ToolBadge tone={row.isExact ? 'success' : 'neutral'}>
                          {row.isExact ? 'Exact' : '~Rounded'}
                        </ToolBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
