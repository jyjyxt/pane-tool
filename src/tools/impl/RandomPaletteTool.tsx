import {
  Check,
  Copy,
  Lock,
  Maximize2,
  Minimize2,
  Shuffle,
  Unlock,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolPanel,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { randomInt } from '#/tools/random/randomEngine'
import { isTypingTarget } from '#/tools/time/timeFormat'
import { useFullscreenStage } from '#/tools/time/useFullscreenWakeLock'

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
    exportEyebrow: string
    exportTitle: string
    harmonyLabel: string
    countLabel: string
    generateBtn: string
    unlockAll: string
    locked: string
    unlocked: string
    copiedHex: string
    copyHexTitle: string
    fullscreen: string
    exitFullscreen: string
    shortcutHint: string
    harmonies: Record<HarmonyMode, string>
    exportFormats: Record<ExportFormat, string>
  }
> = {
  en: {
    exportEyebrow: 'Developer Snippets',
    exportTitle: 'Export Palette',
    harmonyLabel: 'Harmony Rule',
    countLabel: 'Swatches',
    generateBtn: 'Generate',
    unlockAll: 'Unlock All',
    locked: 'Locked',
    unlocked: 'Lock',
    copiedHex: 'Copied',
    copyHexTitle: 'Click to copy HEX',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    shortcutHint: 'Space = Generate unlocked colors · Click HEX to copy · F = Fullscreen',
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
    exportEyebrow: '代码导出',
    exportTitle: '导出色板',
    harmonyLabel: '配色规则',
    countLabel: '色块数量',
    generateBtn: '换一批配色',
    unlockAll: '全部解锁',
    locked: '已锁定',
    unlocked: '锁定',
    copiedHex: '已复制',
    copyHexTitle: '点击复制 HEX',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    shortcutHint: 'Space = 刷新未锁定色块 · 点击色值直接复制 · F = 全屏',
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
    exportEyebrow: 'コード出力',
    exportTitle: 'パレットをエクスポート',
    harmonyLabel: '配色ルール',
    countLabel: '色数',
    generateBtn: 'パレット生成',
    unlockAll: 'すべて解除',
    locked: '固定中',
    unlocked: '固定',
    copiedHex: 'コピー済',
    copyHexTitle: 'クリックして HEX をコピー',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    shortcutHint: 'Space = 再生成 · HEX クリックでコピー · F = 全画面',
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

const SWATCH_COUNTS = [3, 4, 5, 6, 7, 8] as const

export function RandomPaletteTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const copyTimerRef = useRef<number | null>(null)
  const fullscreen = useFullscreenStage(stageRef)

  const [harmony, setHarmony] = useState<HarmonyMode>('balanced')
  const [count, setCount] = useState(5)
  const [swatches, setSwatches] = useState<Swatch[]>(INITIAL_SWATCHES)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css')
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)

  const regenerate = useCallback(
    (nextCount = count, nextHarmony = harmony) => {
      setSwatches((prev) => generatePaletteSwatches(nextCount, nextHarmony, prev))
    },
    [count, harmony],
  )

  const handleCopySwatch = useCallback((hex: string, idx: number) => {
    const markCopied = () => {
      setCopiedIdx(idx)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedIdx(null)
        copyTimerRef.current = null
      }, 1500)
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(hex).then(markCopied).catch(() => {})
    } else {
      try {
        const ta = document.createElement('textarea')
        ta.value = hex
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
        markCopied()
      } catch {
        // ignore
      }
    }
  }, [])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        regenerate()
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        fullscreen.toggle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [regenerate, fullscreen])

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

  const columnsStage = (
    <div
      className={cn(
        'flex flex-1 flex-col overflow-hidden border border-[var(--pt-border)] sm:flex-row',
        fullscreen.isFullscreen
          ? 'h-full w-full rounded-none border-0'
          : 'min-h-[380px] rounded-[var(--pt-radius-card)] sm:min-h-[420px]',
      )}
    >
      {swatches.map((swatch, idx) => {
        const fg = contrastTextColor(swatch.hex)
        const [r, g, b] = hslToRgb(swatch.h, swatch.s, swatch.l)
        const isCopied = copiedIdx === idx

        return (
          <div
            key={idx}
            className="group relative flex flex-1 flex-row items-center justify-between gap-2 px-4 py-4 transition-[flex-grow,background-color] duration-200 sm:flex-col sm:items-center sm:justify-between sm:px-3 sm:py-6 lg:hover:flex-[1.15]"
            style={{ backgroundColor: swatch.hex, color: fg }}
          >
            {/* Top: Lock Toggle */}
            <button
              type="button"
              aria-pressed={swatch.locked}
              onClick={() =>
                setSwatches((prev) =>
                  prev.map((s, i) => (i === idx ? { ...s, locked: !s.locked } : s)),
                )
              }
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] border px-2.5 py-1 pt-mono text-[11px] font-bold uppercase transition-opacity',
                swatch.locked
                  ? 'opacity-100'
                  : 'opacity-75 hover:opacity-100 sm:opacity-60 sm:group-hover:opacity-100',
              )}
              style={{
                borderColor: `${fg}45`,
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

            {/* Bottom / Center: Clickable HEX + Compact RGB/HSL */}
            <div className="flex flex-col items-end gap-1 sm:items-center sm:text-center">
              <button
                type="button"
                title={copy.copyHexTitle}
                onClick={() => handleCopySwatch(swatch.hex, idx)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 pt-mono text-lg font-extrabold tracking-wide transition-transform active:scale-95 sm:text-xl lg:text-2xl"
                style={{
                  backgroundColor: isCopied ? `${fg}22` : 'transparent',
                  color: fg,
                }}
              >
                <span>{isCopied ? copy.copiedHex : swatch.hex}</span>
                {isCopied ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-80" />
                )}
              </button>

              <div className="hidden flex-col items-center gap-0.5 pt-mono text-[11px] opacity-80 sm:flex">
                <span>
                  {r}, {g}, {b}
                </span>
                <span>
                  {swatch.h}° {swatch.s}% {swatch.l}%
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )

  return (
    <div className="space-y-3">
      <div
        ref={stageRef}
        className={cn(
          !fullscreen.isFullscreen &&
            'lg:flex lg:min-h-[calc(100svh-11rem)] lg:flex-col',
          fullscreen.isFullscreen &&
            'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col overflow-hidden bg-[var(--pt-bg)]',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            {columnsStage}
            <div className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center px-3">
              <div className="pt-panel flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5">
                <ToolButton variant="primary" size="sm" onClick={() => regenerate()}>
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>{copy.generateBtn}</span>
                </ToolButton>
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
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={fullscreen.toggle}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>{copy.exitFullscreen}</span>
                </ToolButton>
              </div>
            </div>
          </>
        ) : (
          <ToolPanel className="flex flex-col lg:flex-1">
            {/* Compact Single-Row Control Bar */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <ToolSelect
                  size="sm"
                  aria-label={copy.harmonyLabel}
                  value={harmony}
                  onChange={(e) => {
                    const next = e.target.value as HarmonyMode
                    setHarmony(next)
                    regenerate(count, next)
                  }}
                  className="w-auto max-w-full"
                >
                  {(Object.keys(copy.harmonies) as HarmonyMode[]).map((mode) => (
                    <option key={mode} value={mode}>
                      {copy.harmonies[mode]}
                    </option>
                  ))}
                </ToolSelect>

                <div
                  role="radiogroup"
                  aria-label={copy.countLabel}
                  className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5"
                >
                  {SWATCH_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={count === n}
                      onClick={() => {
                        setCount(n)
                        regenerate(n, harmony)
                      }}
                      className={cn(
                        'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] px-2 py-0.5 text-xs font-semibold transition-colors',
                        count === n
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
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
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={fullscreen.toggle}
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{copy.fullscreen}</span>
                </ToolButton>
              </div>
            </div>

            {/* Full-Height Interactive Color Columns */}
            {columnsStage}
          </ToolPanel>
        )}
      </div>

      {/* Shortcut Hint (outside the tool panel for a distraction-free first screen) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Export Code Panel (naturally below the first-screen fold) */}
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
