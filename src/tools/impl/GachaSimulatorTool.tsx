import { Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  StatTile,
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

interface DropTier {
  id: number
  name: string
  weight: number
  isTopTier: boolean
}

const COPY: Record<
  LocaleId,
  {
    tableEyebrow: string
    tableTitle: string
    simEyebrow: string
    simTitle: string
    resultsEyebrow: string
    resultsTitle: string
    addTier: string
    tierName: string
    tierWeight: string
    tierProb: string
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
    latestBatch: string
    emptyLatest: string
    presetGacha: string
    presetLoot: string
  }
> = {
  en: {
    tableEyebrow: 'Drop Table & Weights',
    tableTitle: 'Probability Pool',
    simEyebrow: 'Pulls & Monte Carlo',
    simTitle: 'Gacha & Drop Simulator',
    resultsEyebrow: 'Empirical vs Theoretical',
    resultsTitle: 'Distribution Breakdown',
    addTier: 'Add Item',
    tierName: 'Item / Rarity',
    tierWeight: 'Weight',
    tierProb: 'Rate',
    pityToggle: 'Enable hard pity for top tier (#1)',
    pityLimitLabel: 'Guarantee after N pulls',
    pull1: '1× Pull',
    pull10: '10× Pull',
    sim1000: 'Simulate 1,000×',
    sim10000: 'Simulate 10,000×',
    resetStats: 'Reset Stats',
    totalPulls: 'Total Pulls',
    pityCounter: 'Since Last Top',
    topHits: 'Top Tier Hits',
    expectedCol: 'Expected %',
    actualCol: 'Actual %',
    countCol: 'Hits',
    latestBatch: 'Latest Pulls',
    emptyLatest: 'Click 1× Pull, 10× Pull, or run a 10,000× simulation to verify your drop rates.',
    presetGacha: 'Classic Gacha (SSR/SR/R)',
    presetLoot: 'RPG Loot Table',
  },
  'zh-CN': {
    tableEyebrow: '掉落表与权重配置',
    tableTitle: '概率池设置',
    simEyebrow: '单抽 / 十连 / 万次模拟',
    simTitle: '抽卡与概率模拟器',
    resultsEyebrow: '理论 vs 实测分布',
    resultsTitle: '概率统计校验',
    addTier: '添加项',
    tierName: '稀有度 / 物品名',
    tierWeight: '权重',
    tierProb: '概率',
    pityToggle: '为第 1 项开启硬保底机制',
    pityLimitLabel: '多少抽必出保底',
    pull1: '单抽 1×',
    pull10: '十连 10×',
    sim1000: '模拟 1,000 抽',
    sim10000: '模拟 10,000 抽',
    resetStats: '清空统计',
    totalPulls: '累计抽数',
    pityCounter: '距上次保底',
    topHits: '最高稀有命中',
    expectedCol: '理论概率',
    actualCol: '实测占比',
    countCol: '命中次数',
    latestBatch: '最近一次抽取',
    emptyLatest: '点击单抽、十连或万次蒙特卡洛模拟，直观验证真实出货分布。',
    presetGacha: '经典抽卡 (SSR/SR/R)',
    presetLoot: 'RPG 掉落表',
  },
  ja: {
    tableEyebrow: 'ドロップテーブル設定',
    tableTitle: '確率プール',
    simEyebrow: '単発・10連・大量検証',
    simTitle: 'ガチャ・確率シミュレーター',
    resultsEyebrow: '理論値 vs 実測値',
    resultsTitle: '出現率の統計',
    addTier: '項目を追加',
    tierName: 'レアリティ / 項目名',
    tierWeight: '重み',
    tierProb: '確率',
    pityToggle: '最上位 (#1) の天井（確定枠）を有効化',
    pityLimitLabel: '天井までの回数',
    pull1: '1回引く',
    pull10: '10連',
    sim1000: '1,000回検証',
    sim10000: '10,000回検証',
    resetStats: '統計リセット',
    totalPulls: '総試行回数',
    pityCounter: '天井カウント',
    topHits: '最上位獲得数',
    expectedCol: '理論確率',
    actualCol: '実測確率',
    countCol: '回数',
    latestBatch: '直近の結果',
    emptyLatest: '1回・10連または10,000回シミュレーションを実行してください。',
    presetGacha: '定番ガチャ (SSR/SR/R)',
    presetLoot: 'RPG ドロップ表',
  },
}

const DEFAULT_GACHA: DropTier[] = [
  { id: 1, name: 'SSR ★5', weight: 1.5, isTopTier: true },
  { id: 2, name: 'SR ★4', weight: 12.5, isTopTier: false },
  { id: 3, name: 'R ★3', weight: 86, isTopTier: false },
]

const PRESET_LOOT: DropTier[] = [
  { id: 1, name: 'Mythic Relic', weight: 0.5, isTopTier: true },
  { id: 2, name: 'Legendary Gear', weight: 3.5, isTopTier: false },
  { id: 3, name: 'Epic Material', weight: 16, isTopTier: false },
  { id: 4, name: 'Rare Shard', weight: 30, isTopTier: false },
  { id: 5, name: 'Common Coin', weight: 50, isTopTier: false },
]

export function GachaSimulatorTool() {
  const copy = useLocalizedCopy(COPY)
  const [tiers, setTiers] = useState<DropTier[]>(DEFAULT_GACHA)
  const [enablePity, setEnablePity] = useState(true)
  const [pityLimit, setPityLimit] = useState(80)
  const [pityCount, setPityCount] = useState(0)
  const [totalPulls, setTotalPulls] = useState(0)
  const [countsById, setCountsById] = useState<Record<number, number>>({})
  const [latest, setLatest] = useState<Array<{ name: string; isTop: boolean; viaPity: boolean }>>([])
  const nextIdRef = useRef(10)

  const totalWeight = useMemo(
    () => tiers.reduce((acc, t) => acc + (Number.isFinite(t.weight) && t.weight > 0 ? t.weight : 0), 0),
    [tiers],
  )

  const safePity = Math.max(
    1,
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

  const topHits = tiers[0] ? (countsById[tiers[0].id] ?? 0) : 0

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)]">
        {/* Drop Table */}
        <ToolPanel
          eyebrow={copy.tableEyebrow}
          title={copy.tableTitle}
          actions={
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() =>
                setTiers((prev) => [
                  ...prev,
                  { id: nextIdRef.current++, name: `Tier ${prev.length + 1}`, weight: 10, isTopTier: false },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{copy.addTier}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTiers(DEFAULT_GACHA)
                  resetStats()
                }}
              >
                {copy.presetGacha}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTiers(PRESET_LOOT)
                  resetStats()
                }}
              >
                {copy.presetLoot}
              </ToolButton>
            </div>

            <div className="space-y-2">
              {tiers.map((tier, idx) => {
                const pct = totalWeight > 0 ? ((Math.max(0, tier.weight) / totalWeight) * 100).toFixed(2) : '0.00'
                return (
                  <div
                    key={tier.id}
                    className="grid grid-cols-[minmax(0,1fr)_96px_68px_32px] items-center gap-2"
                  >
                    <ToolInput
                      value={tier.name}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((t) => (t.id === tier.id ? { ...t, name: e.target.value } : t)),
                        )
                      }
                      aria-label={copy.tierName}
                    />
                    <ToolInput
                      type="number"
                      min={0}
                      step="0.5"
                      value={tier.weight}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((t) =>
                            t.id === tier.id
                              ? { ...t, weight: Math.max(0, Number(e.target.value) || 0) }
                              : t,
                          ),
                        )
                      }
                      aria-label={copy.tierWeight}
                    />
                    <span className="pt-mono text-right text-xs font-semibold text-[var(--pt-ink-soft)]">
                      {pct}%
                    </span>
                    <button
                      type="button"
                      disabled={tiers.length <= 2}
                      onClick={() => {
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

            <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle
                checked={enablePity}
                onChange={setEnablePity}
                label={copy.pityToggle}
              />
              {enablePity && (
                <ToolField label={copy.pityLimitLabel}>
                  <ToolInput
                    type="number"
                    min={2}
                    max={1000}
                    value={pityLimit}
                    onChange={(e) => setPityLimit(Number(e.target.value))}
                  />
                </ToolField>
              )}
            </div>
          </div>
        </ToolPanel>

        {/* Controls & Latest Pulls */}
        <ToolPanel
          eyebrow={copy.simEyebrow}
          title={copy.simTitle}
          actions={
            totalPulls > 0 && (
              <ToolButton variant="ghost" size="sm" onClick={resetStats}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.resetStats}</span>
              </ToolButton>
            )
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <StatTile label={copy.totalPulls} value={totalPulls.toLocaleString()} />
              <StatTile label={copy.topHits} value={topHits.toLocaleString()} />
              <StatTile
                label={copy.pityCounter}
                value={enablePity ? `${pityCount}/${safePity}` : '—'}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <ToolButton variant="primary" onClick={() => simulate(1)}>
                <Sparkles className="h-4 w-4" />
                <span>{copy.pull1}</span>
              </ToolButton>
              <ToolButton variant="primary" onClick={() => simulate(10)}>
                <Sparkles className="h-4 w-4" />
                <span>{copy.pull10}</span>
              </ToolButton>
              <ToolButton variant="secondary" onClick={() => simulate(1000)}>
                {copy.sim1000}
              </ToolButton>
              <ToolButton variant="secondary" onClick={() => simulate(10000)}>
                {copy.sim10000}
              </ToolButton>
            </div>

            <div>
              <div className="pt-label mb-2">{copy.latestBatch}</div>
              {latest.length === 0 ? (
                <div className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-5 text-center text-xs text-[var(--pt-ink-muted)]">
                  {copy.emptyLatest}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                  {latest.map((item, idx) => (
                    <ToolBadge
                      key={idx}
                      tone={item.isTop ? 'accent' : 'neutral'}
                      className={cn(item.isTop && 'ring-1 ring-[var(--pt-accent)]')}
                    >
                      <span>{item.name}</span>
                      {item.viaPity && <span>(PITY)</span>}
                    </ToolBadge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ToolPanel>
      </div>

      {/* Distribution Table */}
      <ToolPanel eyebrow={copy.resultsEyebrow} title={copy.resultsTitle}>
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
                    <td className="pt-mono px-3 py-2 text-right text-[var(--pt-ink-soft)]">
                      {expected.toFixed(2)}%
                    </td>
                    <td className="pt-mono px-3 py-2 text-right font-bold text-[var(--pt-ink)]">
                      {actual.toFixed(2)}%
                    </td>
                    <td className="pt-mono px-3 py-2 text-right text-[var(--pt-ink)]">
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
    </div>
  )
}
