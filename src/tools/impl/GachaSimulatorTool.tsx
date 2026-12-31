import { Plus, RotateCcw, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { weightedPickIndex } from '#/tools/random/randomEngine'
import { isTypingTarget } from '#/tools/time/timeFormat'

interface DropTier {
  id: number
  name: string
  weight: number
  weightDraft: string
  isTopTier: boolean
}

const COPY: Record<
  LocaleId,
  {
    tableTitle: string
    editPoolBtn: string
    resultsTitle: string
    addTier: string
    tierName: string
    tierWeight: string
    pityToggle: string
    pityLimitLabel: string
    pull1: string
    pull10: string
    sim1000: string
    sim10000: string
    resetStats: string
    totalPulls: string
    pityCounter: string
    topHits: string
    expectedCol: string
    actualCol: string
    countCol: string
    emptyLatest: string
    presetGacha: string
    presetLoot: string
    shortcutHint: string
  }
> = {
  en: {
    tableTitle: 'Drop Table, Weights & Pity',
    editPoolBtn: 'Edit Rates',
    resultsTitle: 'Empirical vs Theoretical Distribution',
    addTier: 'Add Item',
    tierName: 'Item / Rarity',
    tierWeight: 'Weight',
    pityToggle: 'Enable hard pity for top tier (#1)',
    pityLimitLabel: 'Guarantee after N pulls',
    pull1: '1× Pull',
    pull10: '10× Pull',
    sim1000: 'Sim 1,000×',
    sim10000: 'Sim 10,000×',
    resetStats: 'Reset',
    totalPulls: 'Pulls',
    pityCounter: 'Pity',
    topHits: 'Top',
    expectedCol: 'Expected %',
    actualCol: 'Actual %',
    countCol: 'Hits',
    emptyLatest: 'Press 1× Pull, 10× Pull, or run a 10,000× simulation to test your drop rates.',
    presetGacha: 'Gacha (SSR/SR/R)',
    presetLoot: 'RPG Loot',
    shortcutHint: 'Space = 1× Pull · T = 10× Pull',
  },
  'zh-CN': {
    tableTitle: '掉落表、权重与保底设置',
    editPoolBtn: '概率设置',
    resultsTitle: '理论 vs 实测分布校验',
    addTier: '添加项',
    tierName: '稀有度 / 物品名',
    tierWeight: '权重',
    pityToggle: '为第 1 项开启硬保底机制',
    pityLimitLabel: '多少抽必出保底',
    pull1: '单抽 1×',
    pull10: '十连 10×',
    sim1000: '模拟 1,000 抽',
    sim10000: '模拟 10,000 抽',
    resetStats: '清空',
    totalPulls: '抽数',
    pityCounter: '保底',
    topHits: '最高稀有',
    expectedCol: '理论概率',
    actualCol: '实测占比',
    countCol: '命中次数',
    emptyLatest: '点击单抽、十连或万次蒙特卡洛模拟，直观验证真实出货分布。',
    presetGacha: '经典抽卡',
    presetLoot: 'RPG 掉落表',
    shortcutHint: 'Space = 单抽 1× · T = 十连 10×',
  },
  ja: {
    tableTitle: 'ドロップテーブル・重み・天井設定',
    editPoolBtn: '確率編集',
    resultsTitle: '理論値 vs 実測値の統計',
    addTier: '項目を追加',
    tierName: 'レアリティ / 項目名',
    tierWeight: '重み',
    pityToggle: '最上位 (#1) の天井（確定枠）を有効化',
    pityLimitLabel: '天井までの回数',
    pull1: '1回引く',
    pull10: '10連',
    sim1000: '1,000回検証',
    sim10000: '10,000回検証',
    resetStats: 'リセット',
    totalPulls: '回数',
    pityCounter: '天井',
    topHits: '最上位',
    expectedCol: '理論確率',
    actualCol: '実測確率',
    countCol: '回数',
    emptyLatest: '1回・10連または10,000回シミュレーションを実行してください。',
    presetGacha: '定番ガチャ',
    presetLoot: 'RPG ドロップ',
    shortcutHint: 'Space = 1回引く · T = 10連',
  },
}

const DEFAULT_GACHA: DropTier[] = [
  { id: 1, name: 'SSR ★5', weight: 1.5, weightDraft: '1.5', isTopTier: true },
  { id: 2, name: 'SR ★4', weight: 12.5, weightDraft: '12.5', isTopTier: false },
  { id: 3, name: 'R ★3', weight: 86, weightDraft: '86', isTopTier: false },
]

const PRESET_LOOT: DropTier[] = [
  { id: 1, name: 'Mythic Relic', weight: 0.5, weightDraft: '0.5', isTopTier: true },
  { id: 2, name: 'Legendary Gear', weight: 3.5, weightDraft: '3.5', isTopTier: false },
  { id: 3, name: 'Epic Material', weight: 16, weightDraft: '16', isTopTier: false },
  { id: 4, name: 'Rare Shard', weight: 30, weightDraft: '30', isTopTier: false },
  { id: 5, name: 'Common Coin', weight: 50, weightDraft: '50', isTopTier: false },
]

export function GachaSimulatorTool() {
  const copy = useLocalizedCopy(COPY)
  const [activePreset, setActivePreset] = useState<'gacha' | 'loot' | 'custom'>('gacha')
  const [tiers, setTiers] = useState<DropTier[]>(DEFAULT_GACHA)
  const [enablePity, setEnablePity] = useState(true)
  const [pityLimit, setPityLimit] = useState(80)
  const [pityLimitDraft, setPityLimitDraft] = useState('80')
  const [pityCount, setPityCount] = useState(0)
  const [totalPulls, setTotalPulls] = useState(0)
  const [countsById, setCountsById] = useState<Record<number, number>>({})
  const [latest, setLatest] = useState<Array<{ name: string; isTop: boolean; viaPity: boolean }>>([])
  const [poolOpen, setPoolOpen] = useState(false)
  const nextIdRef = useRef(10)

  const totalWeight = useMemo(
    () => tiers.reduce((acc, t) => acc + (Number.isFinite(t.weight) && t.weight > 0 ? t.weight : 0), 0),
    [tiers],
  )

  const safePity = Math.max(
    2,
    Math.min(1000, Math.floor(Number.isFinite(pityLimit) ? pityLimit : 80) || 80),
  )

  const expectedRates = useMemo(() => {
    if (tiers.length === 0 || totalWeight <= 0) {
      return tiers.map(() => 0)
    }
    const cleanWeights = tiers.map((t) => (Number.isFinite(t.weight) && t.weight > 0 ? t.weight : 0))
    if (!enablePity) {
      return cleanWeights.map((w) => (w / totalWeight) * 100)
    }
    const w0 = cleanWeights[0]
    const pBase = w0 / totalWeight
    const expectedPullsPerCycle =
      pBase > 1e-12 ? Math.max(1, (1 - (1 - pBase) ** safePity) / pBase) : safePity
    const pTop = Math.min(1, Math.max(0, 1 / expectedPullsPerCycle))
    const nonTopWeight = totalWeight - w0

    return cleanWeights.map((w, idx) => {
      if (idx === 0) return pTop * 100
      return nonTopWeight > 0 ? (1 - pTop) * (w / nonTopWeight) * 100 : 0
    })
  }, [enablePity, safePity, tiers, totalWeight])

  const resetStats = useCallback(() => {
    setTotalPulls(0)
    setPityCount(0)
    setCountsById({})
    setLatest([])
  }, [])

  const simulate = useCallback(
    (pulls: number) => {
      if (tiers.length === 0 || totalWeight <= 0) return
      const weights = tiers.map((t) => (Number.isFinite(t.weight) && t.weight > 0 ? t.weight : 0))

      let currentPity = pityCount
      const delta: Record<number, number> = {}
      const recentBatch: Array<{ name: string; isTop: boolean; viaPity: boolean }> = []

      for (let i = 0; i < pulls; i++) {
        let pickedIdx: number
        let viaPity = false

        if (enablePity && currentPity + 1 >= safePity) {
          pickedIdx = 0
          viaPity = true
        } else {
          pickedIdx = weightedPickIndex(weights)
          if (pickedIdx < 0) pickedIdx = 0
        }

        const tier = tiers[pickedIdx]
        delta[tier.id] = (delta[tier.id] ?? 0) + 1
        if (pickedIdx === 0) {
          currentPity = 0
        } else {
          currentPity++
        }

        if (pulls <= 20 || i >= pulls - 20) {
          recentBatch.push({
            name: tier.name,
            isTop: pickedIdx === 0,
            viaPity,
          })
        }
      }

      setPityCount(currentPity)
      setTotalPulls((prev) => prev + pulls)
      setCountsById((prev) => {
        const next = { ...prev }
        for (const [idStr, inc] of Object.entries(delta)) {
          const id = Number(idStr)
          next[id] = (next[id] ?? 0) + inc
        }
        return next
      })
      setLatest(recentBatch)
    },
    [enablePity, pityCount, safePity, tiers, totalWeight],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        simulate(1)
      } else if (event.key.toLowerCase() === 't') {
        event.preventDefault()
        simulate(10)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [simulate])

  const topHits = tiers[0] ? (countsById[tiers[0].id] ?? 0) : 0
  const pityPct = enablePity ? Math.min(100, (pityCount / safePity) * 100) : 0

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        {/* Compact Single-Row Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  ['gacha', copy.presetGacha, DEFAULT_GACHA],
                  ['loot', copy.presetLoot, PRESET_LOOT],
                ] as const
              ).map(([key, label, data]) => {
                const active = activePreset === key
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setActivePreset(key)
                      setTiers(data)
                      resetStats()
                    }}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
              {copy.totalPulls}: <strong className="text-[var(--pt-ink)]">{totalPulls.toLocaleString()}</strong>
              {' · '}
              {copy.topHits}: <strong className="text-[var(--pt-accent)]">{topHits.toLocaleString()}</strong>
              {enablePity && (
                <>
                  {' · '}
                  {copy.pityCounter}: <strong className="text-[var(--pt-ink)]">{pityCount}/{safePity}</strong>
                </>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {totalPulls > 0 && (
              <ToolButton variant="ghost" size="sm" onClick={resetStats}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.resetStats}</span>
              </ToolButton>
            )}
            <ToolButton
              variant={poolOpen ? 'secondary' : 'ghost'}
              size="sm"
              aria-expanded={poolOpen}
              onClick={() => setPoolOpen((o) => !o)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{copy.editPoolBtn}</span>
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Drop Table & Pity Drawer */}
        {poolOpen && (
          <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.tableTitle}</span>
              <div className="flex items-center gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setActivePreset('custom')
                    setTiers((prev) => [
                      ...prev,
                      {
                        id: nextIdRef.current++,
                        name: `Tier ${prev.length + 1}`,
                        weight: 10,
                        weightDraft: '10',
                        isTopTier: false,
                      },
                    ])
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.addTier}</span>
                </ToolButton>
                <button
                  type="button"
                  aria-label={copy.editPoolBtn}
                  onClick={() => setPoolOpen(false)}
                  className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {tiers.map((tier, idx) => {
                const pct =
                  totalWeight > 0
                    ? ((Math.max(0, tier.weight) / totalWeight) * 100).toFixed(2)
                    : '0.00'
                return (
                  <div
                    key={tier.id}
                    className="grid grid-cols-[minmax(0,1fr)_96px_64px_32px] items-center gap-2"
                  >
                    <ToolInput
                      size="sm"
                      value={tier.name}
                      onChange={(e) => {
                        setActivePreset('custom')
                        setTiers((prev) =>
                          prev.map((t) => (t.id === tier.id ? { ...t, name: e.target.value } : t)),
                        )
                      }}
                      aria-label={copy.tierName}
                    />
                    <ToolInput
                      size="sm"
                      type="number"
                      min={0}
                      step="0.5"
                      value={tier.weightDraft}
                      onChange={(e) => {
                        const raw = e.target.value
                        setActivePreset('custom')
                        const parsed = Number(raw)
                        setTiers((prev) =>
                          prev.map((t) =>
                            t.id === tier.id
                              ? {
                                  ...t,
                                  weightDraft: raw,
                                  weight:
                                    raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 0
                                      ? parsed
                                      : t.weight,
                                }
                              : t,
                          ),
                        )
                      }}
                      onBlur={() => {
                        setTiers((prev) =>
                          prev.map((t) => {
                            if (t.id !== tier.id) return t
                            const parsed = Number(t.weightDraft)
                            const safe = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
                            return { ...t, weight: safe, weightDraft: String(safe) }
                          }),
                        )
                      }}
                      aria-label={copy.tierWeight}
                    />
                    <span className="pt-mono text-right text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
                      {pct}%
                    </span>
                    <button
                      type="button"
                      disabled={tiers.length <= 2}
                      onClick={() => {
                        setActivePreset('custom')
                        setTiers((prev) => prev.filter((t) => t.id !== tier.id))
                        resetStats()
                      }}
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[var(--pt-border-subtle)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)] disabled:opacity-35"
                      title={idx === 0 ? 'Top Tier' : 'Remove'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle
                checked={enablePity}
                onChange={setEnablePity}
                label={copy.pityToggle}
              />
              {enablePity && (
                <ToolField label={copy.pityLimitLabel} className="w-40">
                  <ToolInput
                    size="sm"
                    type="number"
                    min={2}
                    max={1000}
                    step={1}
                    value={pityLimitDraft}
                    onChange={(e) => {
                      const raw = e.target.value
                      setPityLimitDraft(raw)
                      const parsed = Math.trunc(Number(raw))
                      if (Number.isFinite(parsed) && parsed >= 2 && parsed <= 1000) {
                        setPityLimit(parsed)
                      }
                    }}
                    onBlur={() => {
                      const parsed = Math.trunc(Number(pityLimitDraft))
                      const next = Number.isFinite(parsed)
                        ? Math.max(2, Math.min(1000, parsed))
                        : 80
                      setPityLimit(next)
                      setPityLimitDraft(String(next))
                    }}
                  />
                </ToolField>
              )}
            </div>
          </div>
        )}

        {/* Centered Pull Reveal Stage */}
        <div className="flex w-full flex-col items-center py-2 lg:my-auto">
          <div
            className={cn(
              'flex w-full max-w-3xl flex-col items-center justify-center rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-5 py-6 text-center',
              'min-h-[clamp(185px,calc(100svh-31rem),265px)]',
            )}
          >
            {latest.length === 0 ? (
              <div className="flex flex-col items-center gap-3.5">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {tiers.map((tier, idx) => (
                    <ToolBadge key={tier.id} tone={idx === 0 ? 'accent' : 'neutral'}>
                      {tier.name} · {(expectedRates[idx] ?? 0).toFixed(2)}%
                    </ToolBadge>
                  ))}
                </div>
                <p className="max-w-md text-xs text-[var(--pt-ink-muted)]">{copy.emptyLatest}</p>
              </div>
            ) : latest.length === 1 ? (
              <div
                className={cn(
                  'flex min-w-[200px] flex-col items-center gap-2 rounded-[var(--pt-radius-card)] border-2 bg-[var(--pt-surface-elevated)] px-7 py-5',
                  latest[0].isTop
                    ? 'border-[var(--pt-accent)] shadow-sm'
                    : 'border-[var(--pt-border)]',
                )}
              >
                {latest[0].viaPity && <ToolBadge tone="accent">PITY</ToolBadge>}
                <span
                  className={cn(
                    'pt-display text-3xl font-extrabold sm:text-4xl',
                    latest[0].isTop ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink)]',
                  )}
                >
                  {latest[0].name}
                </span>
              </div>
            ) : (
              <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-5">
                {latest.map((item, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      'flex flex-col items-center justify-center gap-1 rounded-[var(--pt-radius-input)] border px-2.5 py-2.5 text-center',
                      item.isTop
                        ? 'border-2 border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]',
                    )}
                  >
                    <span className="truncate text-xs font-bold">{item.name}</span>
                    {item.viaPity && (
                      <span className="pt-mono text-[0.75rem] font-bold uppercase tracking-wider">
                        PITY
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Slim Live Pity Bar */}
          {enablePity && (
            <div className="mt-3.5 w-full max-w-md space-y-1">
              <div className="flex justify-between pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-muted)]">
                <span>
                  {copy.pityCounter} ({tiers[0]?.name ?? '#1'})
                </span>
                <span>
                  {pityCount} / {safePity}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                <div
                  className="h-full bg-[var(--pt-accent)] transition-all duration-300"
                  style={{ width: `${pityPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Primary Pull Actions + Monte Carlo Batch Pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              onClick={() => simulate(1)}
              className="min-w-[136px]"
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.pull1}</span>
            </ToolButton>
            <ToolButton
              variant="primary"
              onClick={() => simulate(10)}
              className="min-w-[136px]"
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.pull10}</span>
            </ToolButton>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => simulate(1000)}
              className="pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3 py-1 text-xs font-semibold text-[var(--pt-ink-soft)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-95"
            >
              {copy.sim1000}
            </button>
            <button
              type="button"
              onClick={() => simulate(10000)}
              className="pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3 py-1 text-xs font-semibold text-[var(--pt-ink-soft)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-95"
            >
              {copy.sim10000}
            </button>
          </div>
        </div>
      </ToolPanel>

      {/* Shortcut Hint (outside primary ToolPanel) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Empirical vs Theoretical Distribution Table (shown once pulls begin) */}
      {totalPulls > 0 && (
        <ToolPanel
          title={copy.resultsTitle}
          actions={
            <ToolButton variant="ghost" size="sm" onClick={resetStats}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetStats}</span>
            </ToolButton>
          }
        >
          <div className="overflow-x-auto border border-[var(--pt-border-subtle)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)] pt-mono text-[0.75rem] uppercase tracking-wider text-[var(--pt-ink-muted)]">
                  <th className="px-3 py-2">{copy.tierName}</th>
                  <th className="px-3 py-2 text-right">{copy.expectedCol}</th>
                  <th className="px-3 py-2 text-right">{copy.actualCol}</th>
                  <th className="px-3 py-2 text-right">{copy.countCol}</th>
                  <th className="w-1/3 px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pt-border-subtle)]">
                {tiers.map((tier, idx) => {
                  const expected = expectedRates[idx] ?? 0
                  const count = countsById[tier.id] ?? 0
                  const actual = totalPulls > 0 ? (count / totalPulls) * 100 : 0
                  return (
                    <tr key={tier.id}>
                      <td className="px-3 py-2 font-semibold text-[var(--pt-ink)]">
                        <span className="inline-flex items-center gap-1.5">
                          {idx === 0 && <ToolBadge tone="accent">#1</ToolBadge>}
                          <span>{tier.name}</span>
                        </span>
                      </td>
                      <td className="pt-mono px-3 py-2 text-right tabular-nums text-[var(--pt-ink-soft)]">
                        {expected.toFixed(2)}%
                      </td>
                      <td className="pt-mono px-3 py-2 text-right font-bold tabular-nums text-[var(--pt-ink)]">
                        {actual.toFixed(2)}%
                      </td>
                      <td className="pt-mono px-3 py-2 text-right tabular-nums text-[var(--pt-ink)]">
                        {count.toLocaleString()}
                      </td>
                      <td className="px-3 py-2">
                        <div className="h-2.5 w-full bg-[var(--pt-surface-alt)]">
                          <div
                            className="h-full transition-all duration-300"
                            style={{
                              width: `${Math.min(100, actual)}%`,
                              backgroundColor: idx === 0 ? 'var(--pt-accent)' : 'var(--pt-accent-2)',
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
