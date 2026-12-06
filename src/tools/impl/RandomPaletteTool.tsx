import { Lock, Palette, Shuffle, Unlock } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { randomInt } from '#/tools/random/randomEngine'
import { isTypingTarget } from '#/tools/time/timeFormat'

type HarmonyMode =
  | 'balanced'
  | 'analogous'
  | 'complementary'
  | 'triadic'
  | 'monochromatic'
  | 'pastel'
  | 'earthy'

type ExportFormat = 'css' | 'tailwind' | 'json' | 'hex'

interface Swatch {
  hex: string
  h: number
  s: number
  l: number
  locked: boolean
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100
  const ln = l / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const hp = (((h % 360) + 360) % 360) / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let r1 = 0
  let g1 = 0
  let b1 = 0
  if (hp < 1) [r1, g1, b1] = [c, x, 0]
  else if (hp < 2) [r1, g1, b1] = [x, c, 0]
  else if (hp < 3) [r1, g1, b1] = [0, c, x]
  else if (hp < 4) [r1, g1, b1] = [0, x, c]
  else if (hp < 5) [r1, g1, b1] = [x, 0, c]
  else [r1, g1, b1] = [c, 0, x]
  const m = ln - c / 2
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ]
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

function makeSwatch(h: number, s: number, l: number): Swatch {
  const hue = ((Math.round(h) % 360) + 360) % 360
  const sat = Math.max(0, Math.min(100, Math.round(s)))
  const lig = Math.max(0, Math.min(100, Math.round(l)))
  const [r, g, b] = hslToRgb(hue, sat, lig)
  return { hex: rgbToHex(r, g, b), h: hue, s: sat, l: lig, locked: false }
}

function contrastTextColor(hex: string): string {
  const r = Number.parseInt(hex.slice(1, 3), 16)
  const g = Number.parseInt(hex.slice(3, 5), 16)
  const b = Number.parseInt(hex.slice(5, 7), 16)
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luma > 0.58 ? '#18181b' : '#fafaf9'
}

function generatePaletteSwatches(
  count: number,
  harmony: HarmonyMode,
  prev: Swatch[],
): Swatch[] {
  const baseHue = randomInt(0, 359)
  const next: Swatch[] = []

  for (let i = 0; i < count; i++) {
    if (prev[i]?.locked) {
      next.push(prev[i])
      continue
    }

    let h = baseHue
    let s = randomInt(45, 78)
    let l = randomInt(32, 72)

    switch (harmony) {
      case 'balanced':
        h = (baseHue + i * Math.round(360 / count) + randomInt(-18, 18)) % 360
        l = 24 + Math.round((i / Math.max(1, count - 1)) * 54) + randomInt(-6, 6)
        break
      case 'analogous':
        h = (baseHue + (i - Math.floor(count / 2)) * 22 + randomInt(-6, 6)) % 360
        s = randomInt(48, 76)
        l = randomInt(30, 74)
        break
      case 'complementary':
        h = (baseHue + (i % 2 === 0 ? 0 : 180) + randomInt(-12, 12)) % 360
        s = randomInt(45, 80)
        l = 26 + ((i * 15) % 52)
        break
      case 'triadic':
        h = (baseHue + (i % 3) * 120 + randomInt(-10, 10)) % 360
        s = randomInt(50, 78)
        l = randomInt(34, 70)
        break
      case 'monochromatic':
        h = baseHue
        s = randomInt(38, 72)
        l = 18 + Math.round((i / Math.max(1, count - 1)) * 66)
        break
      case 'pastel':
        h = (baseHue + i * Math.round(360 / count) + randomInt(-15, 15)) % 360
        s = randomInt(48, 74)
        l = randomInt(74, 88)
        break
      case 'earthy':
        h = randomInt(14, 155)
        s = randomInt(20, 48)
        l = randomInt(26, 72)
        break
    }

    next.push(makeSwatch(h, s, l))
  }

  return next
}

const INITIAL_SWATCHES: Swatch[] = [
  makeSwatch(14, 62, 48),
  makeSwatch(204, 48, 34),
  makeSwatch(38, 66, 56),
  makeSwatch(148, 34, 42),
  makeSwatch(40, 32, 86),
]

const COPY: Record<
  LocaleId,
  {
    controlsEyebrow: string
    controlsTitle: string
    exportEyebrow: string
    exportTitle: string
    harmonyLabel: string
    countLabel: string
    generateBtn: string
    unlockAll: string
    locked: string
    unlocked: string
    shortcutHint: string
    harmonies: Record<HarmonyMode, string>
    exportFormats: Record<ExportFormat, string>
  }
> = {
  en: {
    controlsEyebrow: 'Color Harmony Generator',
    controlsTitle: 'Random Color Palette',
    exportEyebrow: 'Developer Snippets',
    exportTitle: 'Export Palette',
    harmonyLabel: 'Harmony Rule',
    countLabel: 'Swatches',
    generateBtn: 'Generate Palette',
    unlockAll: 'Unlock All',
    locked: 'Locked',
    unlocked: 'Lock',
    shortcutHint: 'Press Space to regenerate unlocked swatches.',
    harmonies: {
      balanced: 'Balanced Random',
      analogous: 'Analogous',
      complementary: 'Complementary',
      triadic: 'Triadic',
      monochromatic: 'Monochromatic',
      pastel: 'Soft Pastel',
      earthy: 'Earthy / Print',
    },
    exportFormats: {
      css: 'CSS Variables',
      tailwind: 'Tailwind Theme',
      json: 'JSON Array',
      hex: 'HEX List',
    },
  },
  'zh-CN': {
    controlsEyebrow: '和谐配色生成',
    controlsTitle: '随机配色方案',
    exportEyebrow: '代码导出',
    exportTitle: '导出色板',
    harmonyLabel: '配色规则',
    countLabel: '色块数量',
    generateBtn: '生成新配色',
    unlockAll: '全部解锁',
    locked: '已锁定',
    unlocked: '锁定',
    shortcutHint: '按空格键快速刷新未锁定的色块。',
    harmonies: {
      balanced: '均衡随机',
      analogous: '类似色',
      complementary: '互补色',
      triadic: '三角色',
      monochromatic: '单色阶',
      pastel: '柔和马卡龙',
      earthy: '大地 / 印刷风',
    },
    exportFormats: {
      css: 'CSS 变量',
      tailwind: 'Tailwind 配置',
      json: 'JSON 数组',
      hex: 'HEX 列表',
    },
  },
  ja: {
    controlsEyebrow: 'カラーハーモニー生成',
    controlsTitle: 'ランダム配色パレット',
    exportEyebrow: 'コード出力',
    exportTitle: 'パレットをエクスポート',
    harmonyLabel: '配色ルール',
    countLabel: '色数',
    generateBtn: 'パレット生成',
    unlockAll: 'すべて解除',
    locked: '固定中',
    unlocked: '固定',
    shortcutHint: 'Space キーで固定されていない色をすばやく再生成できます。',
    harmonies: {
      balanced: 'バランスランダム',
      analogous: '類似色',
      complementary: '補色',
      triadic: 'トライアド',
      monochromatic: 'モノクロマチック',
      pastel: 'パステル',
      earthy: 'アース・印刷調',
    },
    exportFormats: {
      css: 'CSS 変数',
      tailwind: 'Tailwind 設定',
      json: 'JSON 配列',
      hex: 'HEX リスト',
    },
  },
}

export function RandomPaletteTool() {
  const copy = useLocalizedCopy(COPY)
  const [harmony, setHarmony] = useState<HarmonyMode>('balanced')
  const [count, setCount] = useState(5)
  const [swatches, setSwatches] = useState<Swatch[]>(INITIAL_SWATCHES)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css')

  const regenerate = useCallback(
    (nextCount = count, nextHarmony = harmony) => {
      setSwatches((prev) => generatePaletteSwatches(nextCount, nextHarmony, prev))
    },
    [count, harmony],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return
      if (event.code === 'Space') {
        event.preventDefault()
        regenerate()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [regenerate])

  const exportSnippet = useMemo(() => {
    if (exportFormat === 'css') {
      return `:root {\n${swatches.map((s, i) => `  --palette-${i + 1}: ${s.hex};`).join('\n')}\n}`
    }
    if (exportFormat === 'tailwind') {
      return `colors: {\n${swatches.map((s, i) => `  'brand-${(i + 1) * 100}': '${s.hex}',`).join('\n')}\n}`
    }
    if (exportFormat === 'json') {
      return JSON.stringify(
        swatches.map((s) => {
          const [r, g, b] = hslToRgb(s.h, s.s, s.l)
          return {
            hex: s.hex,
            rgb: `rgb(${r}, ${g}, ${b})`,
            hsl: `hsl(${s.h}, ${s.s}%, ${s.l}%)`,
          }
        }),
        null,
        2,
      )
    }
    return swatches.map((s) => s.hex).join(', ')
  }, [exportFormat, swatches])

  const hasLocked = swatches.some((s) => s.locked)

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={copy.controlsEyebrow}
        title={copy.controlsTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {hasLocked && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() =>
                  setSwatches((prev) => prev.map((s) => ({ ...s, locked: false })))
                }
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>{copy.unlockAll}</span>
              </ToolButton>
            )}
            <ToolButton variant="primary" size="sm" onClick={() => regenerate()}>
              <Shuffle className="h-3.5 w-3.5" />
              <span>{copy.generateBtn}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
          <ToolField label={copy.harmonyLabel}>
            <ToolSelect
              value={harmony}
              onChange={(e) => {
                const next = e.target.value as HarmonyMode
                setHarmony(next)
                regenerate(count, next)
              }}
            >
              {(Object.keys(copy.harmonies) as HarmonyMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {copy.harmonies[mode]}
                </option>
              ))}
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.countLabel}>
            <ToolSelect
              value={count}
              onChange={(e) => {
                const next = Number(e.target.value)
                setCount(next)
                regenerate(next, harmony)
              }}
            >
              {[3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </ToolSelect>
          </ToolField>
        </div>

        {/* Swatch Grid */}
        <div
          className="grid gap-3"
          style={{ gridTemplateColumns: `repeat(auto-fit, minmax(150px, 1fr))` }}
        >
          {swatches.map((swatch, idx) => {
            const fg = contrastTextColor(swatch.hex)
            const [r, g, b] = hslToRgb(swatch.h, swatch.s, swatch.l)
            return (
              <div
                key={idx}
                className="flex flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]"
              >
                <div
                  className="flex min-h-[140px] flex-col justify-between p-3"
                  style={{ backgroundColor: swatch.hex, color: fg }}
                >
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setSwatches((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, locked: !s.locked } : s)),
                        )
                      }
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1 border px-2 py-0.5 pt-mono text-[10px] font-bold uppercase',
                      )}
                      style={{
                        borderColor: `${fg}55`,
                        backgroundColor: swatch.locked ? `${fg}22` : 'transparent',
                        color: fg,
                      }}
                    >
                      {swatch.locked ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <Unlock className="h-3 w-3" />
                      )}
                      <span>{swatch.locked ? copy.locked : copy.unlocked}</span>
                    </button>
                  </div>
                  <div className="pt-mono text-lg font-bold tracking-wide">{swatch.hex}</div>
                </div>

                <div className="space-y-1.5 p-2.5">
                  <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                    rgb({r}, {g}, {b})
                  </div>
                  <div className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                    hsl({swatch.h}°, {swatch.s}%, {swatch.l}%)
                  </div>
                  <CopyButton value={swatch.hex} label={swatch.hex} className="w-full" />
                </div>
              </div>
            )
          })}
        </div>

        <p className="mt-3 flex items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
          <Palette className="h-3.5 w-3.5" />
          <span>{copy.shortcutHint}</span>
        </p>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.exportEyebrow}
        title={copy.exportTitle}
        actions={
          <div className="flex flex-wrap gap-1">
            {(Object.keys(copy.exportFormats) as ExportFormat[]).map((fmt) => (
              <ToolButton
                key={fmt}
                variant={exportFormat === fmt ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setExportFormat(fmt)}
              >
                {copy.exportFormats[fmt]}
              </ToolButton>
            ))}
          </div>
        }
      >
        <CodeOutput value={exportSnippet} />
      </ToolPanel>
    </div>
  )
}
