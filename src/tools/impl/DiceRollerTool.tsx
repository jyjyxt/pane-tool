import { Dices, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react'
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
    trayEyebrow: string
    trayTitle: string
    builderEyebrow: string
    builderTitle: string
    historyEyebrow: string
    historyTitle: string
    rollNow: string
    rolling: string
    clearHistory: string
    soundOn: string
    soundOff: string
    expressionLabel: string
    expressionHint: string
    quickDice: string
    presets: string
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
    dropped: string
    emptyPrompt: string
    emptyHistory: string
    shortcutsHint: string
    copyLast: string
  }
> = {
  en: {
    trayEyebrow: 'CSPRNG Dice Tray',
    trayTitle: 'Dice Roller',
    builderEyebrow: 'Polyhedral Builder & Notation',
    builderTitle: 'Configure Roll',
    historyEyebrow: 'Session Log',
    historyTitle: 'Roll History',
    rollNow: 'Roll Dice',
    rolling: 'Rolling…',
    clearHistory: 'Clear Log',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    expressionLabel: 'Dice Formula',
    expressionHint: 'Supports 2d6+3, 4d6kh3, 2d20kl1, 1d8+1d6',
    quickDice: 'Standard Polyhedral Dice',
    presets: 'Quick Presets',
    diceCount: 'Count',
    modifier: 'Modifier',
    advantage: 'Advantage (kh1)',
    disadvantage: 'Disadvantage (kl1)',
    normalMode: 'Standard',
    totalLabel: 'Total',
    rollsCount: 'Rolls',
    avgResult: 'Average',
    maxResult: 'Highest',
    minResult: 'Lowest',
    critMax: 'MAX',
    critMin: 'MIN',
    dropped: 'dropped',
    emptyPrompt: 'Pick a die or press Roll Dice (Space) to cast your first roll.',
    emptyHistory: 'No rolls yet. Your roll history and session statistics will appear here.',
    shortcutsHint: 'Shortcut: Space or Enter = Roll',
    copyLast: 'Copy Result',
  },
  'zh-CN': {
    trayEyebrow: '真随机骰盘',
    trayTitle: '多面骰子与 TRPG 掷骰',
    builderEyebrow: '多面骰与表达式',
    builderTitle: '配置骰子',
    historyEyebrow: '本次记录',
    historyTitle: '掷骰历史',
    rollNow: '开始掷骰',
    rolling: '滚动中…',
    clearHistory: '清空记录',
    soundOn: '音效开',
    soundOff: '静音',
    expressionLabel: '骰子表达式',
    expressionHint: '支持 2d6+3、4d6kh3（取高3）、2d20kl1（劣势）、1d8+1d6',
    quickDice: '常用多面骰',
    presets: '快捷预设',
    diceCount: '骰子数量',
    modifier: '加值修正',
    advantage: '优势 (2取高)',
    disadvantage: '劣势 (2取低)',
    normalMode: '普通',
    totalLabel: '总点数',
    rollsCount: '掷骰次数',
    avgResult: '平均值',
    maxResult: '最高',
    minResult: '最低',
    critMax: '大成功',
    critMin: '大失败',
    dropped: '舍弃',
    emptyPrompt: '选择骰子或点击「开始掷骰」（空格键）开始。',
    emptyHistory: '暂无记录，掷骰后将自动统计历史与分布。',
    shortcutsHint: '快捷键：空格键 = 重新掷骰',
    copyLast: '复制结果',
  },
  ja: {
    trayEyebrow: 'CSPRNG ダイストレイ',
    trayTitle: 'ダイスローラー',
    builderEyebrow: '多面体ダイス・式ビルダー',
    builderTitle: 'ロール設定',
    historyEyebrow: 'セッション履歴',
    historyTitle: 'ロール履歴',
    rollNow: 'ダイスを振る',
    rolling: 'ロール中…',
    clearHistory: '履歴をクリア',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    expressionLabel: 'ダイス式',
    expressionHint: '2d6+3, 4d6kh3, 2d20kl1, 1d8+1d6 に対応',
    quickDice: '標準多面体ダイス',
    presets: 'クイックプリセット',
    diceCount: '個数',
    modifier: '修正値',
    advantage: '有利 (kh1)',
    disadvantage: '不利 (kl1)',
    normalMode: '通常',
    totalLabel: '合計',
    rollsCount: 'ロール数',
    avgResult: '平均値',
    maxResult: '最大',
    minResult: '最小',
    critMax: 'MAX',
    critMin: 'MIN',
    dropped: '除外',
    emptyPrompt: 'ダイスを選ぶか「ダイスを振る」（Space）を押してください。',
    emptyHistory: 'まだ履歴がありません。ロール結果と統計がここに表示されます。',
    shortcutsHint: 'ショートカット: Space = ロール',
    copyLast: '結果をコピー',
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
  const [expression, setExpression] = useState('2d6')
  const [selectedSides, setSelectedSides] = useState<number>(6)
  const [count, setCount] = useState<number>(2)
  const [modifier, setModifier] = useState<number>(0)
  const [rollMode, setRollMode] = useState<'normal' | 'adv' | 'dis'>('normal')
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
      if (isTypingTarget(event.target)) return
      if (event.code === 'Space') {
        event.preventDefault()
        executeRoll()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [executeRoll])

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

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* Left: Dice Tray Stage */}
        <ToolPanel
          eyebrow={copy.trayEyebrow}
          title={copy.trayTitle}
          actions={
            <div className="flex items-center gap-2">
              {current && <CopyButton value={lastSummaryText} label={copy.copyLast} />}
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setMuted((m) => !m)}
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{muted ? copy.soundOff : copy.soundOn}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="flex min-h-[260px] flex-col items-center justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-5">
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
                      'pt-display mt-1 text-6xl font-bold leading-none tabular-nums text-[var(--pt-ink)] transition-transform duration-150 sm:text-7xl',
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

                {/* Term breakdown */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {current.terms.map((term, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1">
                      {idx > 0 && <span>{term.sign === -1 ? '−' : '+'}</span>}
                      {idx === 0 && term.sign === -1 && <span>−</span>}
                      <span className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-1.5 py-0.5 text-[var(--pt-ink)]">
                        {term.kind === 'dice'
                          ? `${term.label} (${term.dice?.map((d) => (d.kept ? d.value : `~${d.value}~`)).join(', ')})`
                          : term.label}
                      </span>
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="my-auto flex flex-col items-center gap-3 py-10 text-center">
                <Dices className="h-12 w-12 text-[var(--pt-ink-muted)] opacity-60" />
                <p className="max-w-sm text-sm text-[var(--pt-ink-soft)]">
                  {copy.emptyPrompt}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              {copy.shortcutsHint}
            </span>
            <ToolButton
              variant="primary"
              size="md"
              onClick={() => executeRoll()}
              disabled={rolling}
              className="min-w-[150px]"
            >
              <Dices className="h-4 w-4" />
              <span>{rolling ? copy.rolling : copy.rollNow}</span>
            </ToolButton>
          </div>
        </ToolPanel>

        {/* Right: Builder & Formula */}
        <ToolPanel eyebrow={copy.builderEyebrow} title={copy.builderTitle}>
          <div className="space-y-4">
            <ToolField label={copy.expressionLabel} hint={copy.expressionHint}>
              <div className="flex gap-2">
                <ToolInput
                  value={expression}
                  onChange={(e) => setExpression(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') executeRoll(e.currentTarget.value)
                  }}
                  placeholder="2d6+3"
                  className="pt-mono flex-1"
                />
                <ToolButton variant="secondary" onClick={() => executeRoll()}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.rollNow}</span>
                </ToolButton>
              </div>
              {error && (
                <div className="pt-mono text-xs text-[var(--pt-danger)]">{error}</div>
              )}
            </ToolField>

            <ToolField label={copy.quickDice}>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
                {STANDARD_DICE.map((sides) => {
                  const active = selectedSides === sides
                  return (
                    <ToolButton
                      key={sides}
                      variant={active ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => {
                        setSelectedSides(sides)
                        syncExpressionFromBuilder(count, sides, modifier, rollMode)
                      }}
                    >
                      d{sides}
                    </ToolButton>
                  )
                })}
              </div>
            </ToolField>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.diceCount}>
                <ToolInput
                  type="number"
                  min={1}
                  max={50}
                  step={1}
                  value={count}
                  onChange={(e) => {
                    const raw = Math.trunc(Number(e.target.value))
                    const next = Number.isFinite(raw) ? Math.max(1, Math.min(50, raw)) : 1
                    setCount(next)
                    syncExpressionFromBuilder(next, selectedSides, modifier, rollMode)
                  }}
                />
              </ToolField>
              <ToolField label={copy.modifier}>
                <ToolInput
                  type="number"
                  min={-100}
                  max={100}
                  step={1}
                  value={modifier}
                  onChange={(e) => {
                    const raw = Math.trunc(Number(e.target.value))
                    const next = Number.isFinite(raw) ? Math.max(-100, Math.min(100, raw)) || 0 : 0
                    setModifier(next)
                    syncExpressionFromBuilder(count, selectedSides, next, rollMode)
                  }}
                />
              </ToolField>
            </div>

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
                  variant={rollMode === mode ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    setRollMode(mode)
                    const nextCount = mode === 'normal' ? count : Math.max(2, count)
                    if (nextCount !== count) setCount(nextCount)
                    syncExpressionFromBuilder(nextCount, selectedSides, modifier, mode)
                  }}
                >
                  {label}
                </ToolButton>
              ))}
            </div>

            <ToolField label={copy.presets}>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PRESETS.map((preset) => (
                  <ToolButton
                    key={preset.expr}
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setExpression(preset.expr)
                      executeRoll(preset.expr)
                    }}
                  >
                    {preset.label}
                  </ToolButton>
                ))}
              </div>
            </ToolField>
          </div>
        </ToolPanel>
      </div>

      {/* Bottom: Stats & History */}
      <ToolPanel
        eyebrow={copy.historyEyebrow}
        title={copy.historyTitle}
        actions={
          history.length > 0 && (
            <ToolButton variant="ghost" size="sm" onClick={() => setHistory([])}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.clearHistory}</span>
            </ToolButton>
          )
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

        {history.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--pt-ink-muted)]">
            {copy.emptyHistory}
          </p>
        ) : (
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
                    [{entry.result.allDice.map((d) => (d.kept ? d.value : `(${d.value})`)).join(', ')}]
                  </span>
                </div>
                <span className="pt-mono text-sm font-bold text-[var(--pt-ink)]">
                  = {entry.result.total}
                </span>
              </div>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
