import {
  Dices,
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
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
import {
  type DiceExpressionResult,
  type DiceRollDie,
  rollDiceExpression,
} from '#/tools/random/randomEngine'
import { playDiceRollSound } from '#/tools/random/randomSound'
import { isTypingTarget } from '#/tools/time/timeFormat'
import { useFullscreenStage } from '#/tools/time/useFullscreenWakeLock'

interface HistoryEntry {
  id: number
  timestamp: string
  result: DiceExpressionResult
}

const STANDARD_DICE = [4, 6, 8, 10, 12, 20, 100] as const

const QUICK_PRESETS = [
  { label: '1d6', expr: '1d6' },
  { label: '2d6', expr: '2d6' },
  { label: '1d20', expr: '1d20' },
  { label: '2d20kh1 (Adv)', expr: '2d20kh1' },
  { label: '2d20kl1 (Dis)', expr: '2d20kl1' },
  { label: '4d6kh3 (Stat)', expr: '4d6kh3' },
  { label: '2d6+3', expr: '2d6+3' },
  { label: '1d100', expr: '1d100' },
] as const

const COPY: Record<
  LocaleId,
  {
    builderTitle: string
    settingsBtn: string
    historyTitle: string
    rollNow: string
    rolling: string
    clearHistory: string
    soundOn: string
    soundOff: string
    fullscreen: string
    exitFullscreen: string
    expressionLabel: string
    expressionHint: string
    diceCount: string
    modifier: string
    advantage: string
    disadvantage: string
    normalMode: string
    totalLabel: string
    rollsCount: string
    avgResult: string
    maxResult: string
    minResult: string
    critMax: string
    critMin: string
    emptyPrompt: string
    shortcutsHint: string
    copyLast: string
  }
> = {
  en: {
    builderTitle: 'Polyhedral Builder & Modifiers',
    settingsBtn: 'Configure Roll',
    historyTitle: 'Roll History & Stats',
    rollNow: 'Roll Dice',
    rolling: 'Rolling…',
    clearHistory: 'Clear Log',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    expressionLabel: 'Dice Formula',
    expressionHint: 'Supports 2d6+3, 4d6kh3, 2d20kl1, 1d8+1d6',
    diceCount: 'Count',
    modifier: 'Modifier',
    advantage: 'Advantage (kh1)',
    disadvantage: 'Disadvantage (kl1)',
    normalMode: 'Standard',
    totalLabel: 'Total',
    rollsCount: 'Rolls',
    avgResult: 'Avg',
    maxResult: 'Highest',
    minResult: 'Lowest',
    critMax: 'MAX',
    critMin: 'MIN',
    emptyPrompt: 'Pick a die or press Roll Dice (Space) to cast your first roll.',
    shortcutsHint: 'Space = Roll Dice · F = Fullscreen',
    copyLast: 'Copy',
  },
  'zh-CN': {
    builderTitle: '骰子数量、修正与优势模式',
    settingsBtn: '配置骰子',
    historyTitle: '掷骰历史与统计',
    rollNow: '开始掷骰',
    rolling: '滚动中…',
    clearHistory: '清空记录',
    soundOn: '音效开',
    soundOff: '静音',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    expressionLabel: '骰子表达式',
    expressionHint: '支持 2d6+3、4d6kh3（取高3）、2d20kl1（劣势）、1d8+1d6',
    diceCount: '骰子数量',
    modifier: '加值修正',
    advantage: '优势 (2取高)',
    disadvantage: '劣势 (2取低)',
    normalMode: '普通',
    totalLabel: '总点数',
    rollsCount: '次数',
    avgResult: '均值',
    maxResult: '最高',
    minResult: '最低',
    critMax: '大成功',
    critMin: '大失败',
    emptyPrompt: '选择骰子或点击「开始掷骰」（空格键）开始。',
    shortcutsHint: 'Space = 重新掷骰 · F = 全屏',
    copyLast: '复制',
  },
  ja: {
    builderTitle: '個数・修正値・有利/不利設定',
    settingsBtn: 'ロール設定',
    historyTitle: 'ロール履歴と統計',
    rollNow: 'ダイスを振る',
    rolling: 'ロール中…',
    clearHistory: '履歴をクリア',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    expressionLabel: 'ダイス式',
    expressionHint: '2d6+3, 4d6kh3, 2d20kl1, 1d8+1d6 に対応',
    diceCount: '個数',
    modifier: '修正値',
    advantage: '有利 (kh1)',
    disadvantage: '不利 (kl1)',
    normalMode: '通常',
    totalLabel: '合計',
    rollsCount: '回数',
    avgResult: '平均',
    maxResult: '最大',
    minResult: '最小',
    critMax: 'MAX',
    critMin: 'MIN',
    emptyPrompt: 'ダイスを選ぶか「ダイスを振る」（Space）を押してください。',
    shortcutsHint: 'Space = ロール · F = 全画面',
    copyLast: 'コピー',
  },
}

const D6_PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
}

function DieFaceVisual({ die, rolling }: { die: DiceRollDie; rolling: boolean }) {
  const isD6 = die.sides === 6 && die.value >= 1 && die.value <= 6
  const pips = isD6 ? D6_PIPS[die.value] : null

  return (
    <div
      className={cn(
        'relative flex flex-col items-center justify-center border-2 px-3 py-2.5 transition-all duration-150',
        rolling && 'scale-95 opacity-75',
        !die.kept && 'opacity-40 line-through',
        die.kept && die.isCritMax && 'border-[var(--pt-success)] bg-[var(--pt-surface-elevated)]',
        die.kept && die.isCritMin && 'border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)]',
        (!die.kept || (!die.isCritMax && !die.isCritMin)) &&
          'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]',
      )}
      style={{ minWidth: 74, minHeight: 74 }}
    >
      <span className="pt-mono absolute top-1 left-1.5 text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-muted)] uppercase">
        d{die.sides}
      </span>

      {pips ? (
        <svg viewBox="0 0 100 100" className="mt-1 h-11 w-11" aria-hidden="true">
          {pips.map(([cx, cy], idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={die.value === 1 ? 11 : 8.5}
              fill={
                die.value === 1
                  ? 'var(--pt-accent)'
                  : die.isCritMax
                    ? 'var(--pt-success)'
                    : 'var(--pt-ink)'
              }
            />
          ))}
        </svg>
      ) : (
        <span
          className={cn(
            'pt-display mt-2 text-2xl font-bold tabular-nums',
            die.isCritMax
              ? 'text-[var(--pt-success)]'
              : die.isCritMin
                ? 'text-[var(--pt-danger)]'
                : 'text-[var(--pt-ink)]',
          )}
        >
          {die.value}
        </span>
      )}
    </div>
  )
}

export function DiceRollerTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const fullscreen = useFullscreenStage(stageRef)

  const [expression, setExpression] = useState('2d6')
  const [selectedSides, setSelectedSides] = useState<number>(6)
  const [count, setCount] = useState<number>(2)
  const [countDraft, setCountDraft] = useState('2')
  const [modifier, setModifier] = useState<number>(0)
  const [modifierDraft, setModifierDraft] = useState('0')
  const [rollMode, setRollMode] = useState<'normal' | 'adv' | 'dis'>('normal')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [muted, setMuted] = useState(false)
  const [rolling, setRolling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [current, setCurrent] = useState<DiceExpressionResult | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const nextIdRef = useRef(1)
  const timerRef = useRef<number | null>(null)

  const syncExpressionFromBuilder = useCallback(
    (nextCount: number, nextSides: number, nextMod: number, nextMode: 'normal' | 'adv' | 'dis') => {
      let base = `${nextCount}d${nextSides}`
      if (nextMode === 'adv') {
        base = `${Math.max(2, nextCount)}d${nextSides}kh1`
      } else if (nextMode === 'dis') {
        base = `${Math.max(2, nextCount)}d${nextSides}kl1`
      }
      const modStr = nextMod > 0 ? `+${nextMod}` : nextMod < 0 ? `${nextMod}` : ''
      setExpression(`${base}${modStr}`)
    },
    [],
  )

  const executeRoll = useCallback(
    (overrideExpr?: string) => {
      const targetExpr = (overrideExpr ?? expression).trim()
      const outcome = rollDiceExpression(targetExpr)
      if ('error' in outcome) {
        setError(outcome.error)
        return
      }
      setError(null)
      playDiceRollSound(muted)
      setRolling(true)
      if (timerRef.current) window.clearTimeout(timerRef.current)

      timerRef.current = window.setTimeout(() => {
        setCurrent(outcome)
        setRolling(false)
        const now = new Date()
        const ts = now.toTimeString().slice(0, 8)
        setHistory((prev) => [
          { id: nextIdRef.current++, timestamp: ts, result: outcome },
          ...prev.slice(0, 49),
        ])
      }, 170)
    },
    [expression, muted],
  )

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        executeRoll()
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        fullscreen.toggle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [executeRoll, fullscreen])

  const stats = useMemo(() => {
    if (history.length === 0) return null
    const totals = history.map((h) => h.result.total)
    const sum = totals.reduce((a, b) => a + b, 0)
    return {
      count: history.length,
      avg: (sum / history.length).toFixed(2),
      max: Math.max(...totals),
      min: Math.min(...totals),
    }
  }, [history])

  const lastSummaryText = current
    ? `${current.expression} = ${current.total} [${current.allDice.map((d) => (d.kept ? d.value : `(${d.value})`)).join(', ')}]`
    : ''

  const diceCenterpiece = (
    <div className="flex w-full max-w-3xl flex-col items-center py-2">
      <div
        className={cn(
          'flex w-full flex-col items-center justify-center rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-5 py-7 sm:py-9',
          fullscreen.isFullscreen ? 'min-h-[340px] max-w-2xl' : 'min-h-[260px] sm:min-h-[300px]',
        )}
      >
        {current ? (
          <>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <ToolBadge tone="accent">{current.expression}</ToolBadge>
              {current.allDice.some((d) => d.kept && d.isCritMax && d.sides === 20) && (
                <ToolBadge tone="success">NAT 20 · {copy.critMax}</ToolBadge>
              )}
              {current.allDice.some((d) => d.kept && d.isCritMin && d.sides === 20) && (
                <ToolBadge tone="danger">NAT 1 · {copy.critMin}</ToolBadge>
              )}
            </div>

            <div className="my-5 text-center">
              <div className="pt-label">{copy.totalLabel}</div>
              <div
                className={cn(
                  'pt-display mt-1 font-extrabold leading-none tabular-nums text-[var(--pt-ink)] transition-transform duration-150',
                  fullscreen.isFullscreen
                    ? 'text-[clamp(4.5rem,14svh,8.5rem)]'
                    : 'text-6xl sm:text-7xl lg:text-8xl',
                  rolling && 'scale-90 opacity-60',
                )}
              >
                {current.total}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {current.allDice.slice(0, 24).map((die, idx) => (
                <DieFaceVisual key={idx} die={die} rolling={rolling} />
              ))}
              {current.allDice.length > 24 && (
                <ToolBadge>+{current.allDice.length - 24}</ToolBadge>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
              {current.terms.map((term, idx) => (
                <span key={idx} className="inline-flex items-center gap-1">
                  {idx > 0 && <span>{term.sign === -1 ? '−' : '+'}</span>}
                  {idx === 0 && term.sign === -1 && <span>−</span>}
                  <span className="rounded border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-1.5 py-0.5 text-[var(--pt-ink)]">
                    {term.kind === 'dice'
                      ? `${term.label} (${term.dice?.map((d) => (d.kept ? d.value : `~${d.value}~`)).join(', ')})`
                      : term.label}
                  </span>
                </span>
              ))}
            </div>
          </>
        ) : (
          <div className="my-auto flex flex-col items-center gap-3 py-8 text-center">
            <Dices className="h-14 w-14 text-[var(--pt-accent)] opacity-75" />
            <p className="max-w-sm text-sm text-[var(--pt-ink-soft)]">
              {copy.emptyPrompt}
            </p>
          </div>
        )}
      </div>

      {/* Primary Formula Input + Roll Button */}
      <div className="mt-5 flex w-full max-w-md flex-wrap items-center justify-center gap-2.5">
        <ToolInput
          size="sm"
          aria-label={copy.expressionLabel}
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') executeRoll(e.currentTarget.value)
          }}
          placeholder="2d6+3"
          className="pt-mono w-36 text-center font-bold sm:w-44"
        />
        <ToolButton
          variant="primary"
          onClick={() => executeRoll()}
          disabled={rolling}
          className="min-w-[152px]"
        >
          <Dices className="h-4 w-4" />
          <span>{rolling ? copy.rolling : copy.rollNow}</span>
        </ToolButton>
      </div>

      {error && (
        <div className="mt-2 pt-mono text-xs text-[var(--pt-danger)]">{error}</div>
      )}

      {/* Single Compact Row of Quick RPG Presets */}
      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
        {QUICK_PRESETS.map((preset) => {
          const active = expression.trim().toLowerCase() === preset.expr.toLowerCase()
          return (
            <button
              key={preset.expr}
              type="button"
              onClick={() => {
                setExpression(preset.expr)
                executeRoll(preset.expr)
              }}
              className={cn(
                'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-all active:scale-95',
                active
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                  : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
              )}
            >
              {preset.label}
            </button>
          )
        })}
      </div>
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
            'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            <div className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? copy.soundOff : copy.soundOn}
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={fullscreen.toggle}>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>{copy.exitFullscreen}</span>
              </ToolButton>
            </div>
            {diceCenterpiece}
          </>
        ) : (
          <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
            {/* Compact Single-Row Control Bar */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex flex-wrap items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  {STANDARD_DICE.map((sides) => {
                    const active = selectedSides === sides
                    return (
                      <button
                        key={sides}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSelectedSides(sides)
                          syncExpressionFromBuilder(count, sides, modifier, rollMode)
                        }}
                        className={cn(
                          'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                          active
                            ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                            : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        d{sides}
                      </button>
                    )
                  })}
                </div>

                {stats && (
                  <span className="hidden pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)] xl:inline">
                    {copy.rollsCount}: <strong className="text-[var(--pt-ink)]">{stats.count}</strong>
                    {' · '}
                    {copy.avgResult}: <strong className="text-[var(--pt-ink)]">{stats.avg}</strong>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {current && <CopyButton value={lastSummaryText} label={copy.copyLast} />}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? copy.soundOff : copy.soundOn}
                  title={muted ? copy.soundOff : copy.soundOn}
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </ToolButton>
                <ToolButton
                  variant={settingsOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-expanded={settingsOpen}
                  aria-label={copy.settingsBtn}
                  title={copy.settingsBtn}
                  onClick={() => setSettingsOpen((o) => !o)}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={fullscreen.toggle}>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{copy.fullscreen}</span>
                </ToolButton>
              </div>
            </div>

            {/* Progressive Builder Tray (Count, Modifier, Advantage / Disadvantage) */}
            {settingsOpen && (
              <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.builderTitle}
                  </span>
                  <button
                    type="button"
                    aria-label={copy.settingsBtn}
                    onClick={() => setSettingsOpen(false)}
                    className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                  <ToolField label={copy.diceCount}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={1}
                      max={50}
                      step={1}
                      value={countDraft}
                      onChange={(e) => {
                        const rawStr = e.target.value
                        setCountDraft(rawStr)
                        const parsed = Math.trunc(Number(rawStr))
                        if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 50) {
                          setCount(parsed)
                          syncExpressionFromBuilder(parsed, selectedSides, modifier, rollMode)
                        }
                      }}
                      onBlur={() => {
                        const parsed = Math.trunc(Number(countDraft))
                        const next = Number.isFinite(parsed)
                          ? Math.max(1, Math.min(50, parsed))
                          : 1
                        setCount(next)
                        setCountDraft(String(next))
                        syncExpressionFromBuilder(next, selectedSides, modifier, rollMode)
                      }}
                    />
                  </ToolField>

                  <ToolField label={copy.modifier}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={-100}
                      max={100}
                      step={1}
                      value={modifierDraft}
                      onChange={(e) => {
                        const rawStr = e.target.value
                        setModifierDraft(rawStr)
                        if (rawStr.trim() === '' || rawStr === '-') return
                        const parsed = Math.trunc(Number(rawStr))
                        if (Number.isFinite(parsed) && parsed >= -100 && parsed <= 100) {
                          setModifier(parsed)
                          syncExpressionFromBuilder(count, selectedSides, parsed, rollMode)
                        }
                      }}
                      onBlur={() => {
                        const parsed = Math.trunc(Number(modifierDraft))
                        const next = Number.isFinite(parsed)
                          ? Math.max(-100, Math.min(100, parsed))
                          : 0
                        setModifier(next)
                        setModifierDraft(String(next))
                        syncExpressionFromBuilder(count, selectedSides, next, rollMode)
                      }}
                    />
                  </ToolField>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['normal', copy.normalMode],
                        ['adv', copy.advantage],
                        ['dis', copy.disadvantage],
                      ] as const
                    ).map(([mode, label]) => (
                      <ToolButton
                        key={mode}
                        variant={rollMode === mode ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={() => {
                          setRollMode(mode)
                          const nextCount = mode === 'normal' ? count : Math.max(2, count)
                          if (nextCount !== count) {
                            setCount(nextCount)
                            setCountDraft(String(nextCount))
                          }
                          syncExpressionFromBuilder(nextCount, selectedSides, modifier, mode)
                        }}
                      >
                        {label}
                      </ToolButton>
                    ))}
                  </div>
                </div>

                <p className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                  {copy.expressionHint}
                </p>
              </div>
            )}

            {/* Centered Dice Tray Stage */}
            <div className="flex flex-col items-center lg:my-auto">
              {diceCenterpiece}
            </div>
          </ToolPanel>
        )}
      </div>

      {/* Shortcut Hint (outside the tool panel for a distraction-free first screen) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutsHint}
      </p>

      {/* Roll History & Stats (shown once rolling begins; zero empty placeholder clutter) */}
      {history.length > 0 && (
        <ToolPanel
          title={copy.historyTitle}
          actions={
            <ToolButton variant="ghost" size="sm" onClick={() => setHistory([])}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.clearHistory}</span>
            </ToolButton>
          }
        >
          {stats && (
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label={copy.rollsCount} value={stats.count} />
              <StatTile label={copy.avgResult} value={stats.avg} />
              <StatTile label={copy.maxResult} value={stats.max} />
              <StatTile label={copy.minResult} value={stats.min} />
            </div>
          )}

          <div className="max-h-64 divide-y divide-[var(--pt-border-subtle)] overflow-y-auto border border-[var(--pt-border-subtle)]">
            {history.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {entry.timestamp}
                  </span>
                  <ToolBadge>{entry.result.expression}</ToolBadge>
                  <span className="pt-mono text-[var(--pt-ink-soft)]">
                    [
                    {entry.result.allDice
                      .map((d) => (d.kept ? d.value : `(${d.value})`))
                      .join(', ')}
                    ]
                  </span>
                </div>
                <span className="pt-mono text-sm font-bold text-[var(--pt-ink)]">
                  = {entry.result.total}
                </span>
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
