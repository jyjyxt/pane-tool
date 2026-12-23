import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Gauge,
  Layers,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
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
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type TopologyKind = 'serial' | 'parallel'
type BudgetMode = 'time' | 'requests'

interface DependencyNode {
  id: string
  name: string
  slaPct: number
  topology: TopologyKind
  replicas: number
}

const SLA_PRESETS = [99, 99.5, 99.9, 99.95, 99.99, 99.995, 99.999]

const WINDOWS = {
  day: 86_400,
  week: 604_800,
  month: 2_592_000, // 30 days
  quarter: 7_776_000, // 90 days
  year: 31_536_000, // 365 days
}

function clampSla(pct: number): number {
  if (!Number.isFinite(pct)) return 99.9
  return Math.max(0, Math.min(99.99999, pct))
}

function formatDurationSeconds(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0s'
  if (totalSeconds < 0.9995) {
    const ms = Math.round(totalSeconds * 1000)
    return ms > 0 ? `${ms}ms` : '<1ms'
  }
  if (totalSeconds < 59.95) return `${totalSeconds.toFixed(1)}s`
  const rounded = Math.round(totalSeconds)
  const days = Math.floor(rounded / 86400)
  const hrs = Math.floor((rounded % 86400) / 3600)
  const mins = Math.floor((rounded % 3600) / 60)
  const secs = rounded % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days}d`)
  if (hrs > 0) parts.push(`${hrs}h`)
  if (mins > 0) parts.push(`${mins}m`)
  if (days === 0 && secs > 0) parts.push(`${secs}s`)
  return parts.join(' ') || '0s'
}

function clampParallelReplicas(replicas: number): number {
  if (!Number.isFinite(replicas)) return 2
  return Math.max(2, Math.min(16, Math.round(replicas)))
}

function effectiveNodeAvailability(node: DependencyNode): number {
  const a = clampSla(node.slaPct) / 100
  if (node.topology === 'parallel') {
    const r = clampParallelReplicas(node.replicas)
    return 1 - (1 - a) ** r
  }
  return a
}

function buildPrometheusBurnYaml(serviceName: string, slaPct: number): string {
  const safe = serviceName.replace(/[^A-Za-z0-9_-]/g, '') || 'checkout-api'
  const errBudget = Math.max(1e-7, (100 - clampSla(slaPct)) / 100)
  const fastThreshold = (14.4 * errBudget).toExponential(3)
  const slowThreshold = (6.0 * errBudget).toExponential(3)
  const ticketThreshold = (1.0 * errBudget).toExponential(3)

  return `groups:
  - name: ${safe}-slo-burn-rate
    rules:
      # SLO Target: ${slaPct}% (Error Budget = ${(errBudget * 100).toFixed(4)}%)
      - alert: ${safe}_FastBurn_Page
        expr: |
          (
            job:http_errors:ratio_rate5m{service="${safe}"} > ${fastThreshold}
            and
            job:http_errors:ratio_rate1h{service="${safe}"} > ${fastThreshold}
          )
        for: 2m
        labels:
          severity: page
          slo: "${slaPct}%"
        annotations:
          summary: "${safe} burning 2% of 30d error budget in 1h (14.4x burn rate)"

      - alert: ${safe}_MediumBurn_Page
        expr: |
          (
            job:http_errors:ratio_rate30m{service="${safe}"} > ${slowThreshold}
            and
            job:http_errors:ratio_rate6h{service="${safe}"} > ${slowThreshold}
          )
        for: 15m
        labels:
          severity: page
          slo: "${slaPct}%"
        annotations:
          summary: "${safe} burning 5% of 30d error budget in 6h (6x burn rate)"

      - alert: ${safe}_SlowBurn_Ticket
        expr: |
          (
            job:http_errors:ratio_rate6h{service="${safe}"} > ${ticketThreshold}
            and
            job:http_errors:ratio_rate3d{service="${safe}"} > ${ticketThreshold}
          )
        for: 1h
        labels:
          severity: ticket
          slo: "${slaPct}%"
        annotations:
          summary: "${safe} burning 10% of 30d error budget in 3d (1x burn rate)"`
}

const COPY: Record<
  LocaleId,
  {
    targetTitle: string
    targetEyebrow: string
    slaTargetLabel: string
    reverseMinLabel: string
    reverseHint: string
    day: string
    week: string
    month: string
    quarter: string
    year: string
    compositeTitle: string
    compositeEyebrow: string
    addNode: string
    bottleneckLabel: string
    serialOpt: string
    parallelOpt: string
    budgetTitle: string
    budgetModeTime: string
    budgetModeReq: string
    windowDays: string
    downtimeUsedMin: string
    totalRequests: string
    failedRequests: string
    budgetRemaining: string
    budgetConsumed: string
    budgetExhausted: string
    budgetHealthy: string
    burnRateTitle: string
    burnRateSubtitle: string
    serviceName: string
    statMonthlyDown: string
    statYearlyDown: string
    statComposite: string
    statBudgetLeft: string
    ninesTableTitle: string
  }
> = {
  en: {
    targetTitle: 'SLA Availability ↔ Downtime Budget',
    targetEyebrow: 'Exact Multi-Window Allowance',
    slaTargetLabel: 'Target Availability (%)',
    reverseMinLabel: 'Or Max Monthly Downtime (min)',
    reverseHint: 'Typing minutes auto-computes the required SLA %',
    day: 'Daily (24h)',
    week: 'Weekly (7d)',
    month: 'Monthly (30d)',
    quarter: 'Quarterly (90d)',
    year: 'Yearly (365d)',
    compositeTitle: 'Composite System SLA Modeler',
    compositeEyebrow: 'Serial & Active-Active Redundant Chains',
    addNode: 'Add Dependency',
    bottleneckLabel: 'Primary Bottleneck',
    serialOpt: 'Serial (Single)',
    parallelOpt: 'Parallel (Redundant)',
    budgetTitle: 'SLO Error Budget & Burn Tracker',
    budgetModeTime: 'Downtime Minutes',
    budgetModeReq: 'Failed Requests',
    windowDays: 'SLO Window (Days)',
    downtimeUsedMin: 'Downtime Incurred (minutes)',
    totalRequests: 'Total Requests in Window',
    failedRequests: 'Failed Requests (5xx)',
    budgetRemaining: 'Budget Remaining',
    budgetConsumed: 'Consumed',
    budgetExhausted: 'Error Budget Exhausted — Freeze Risky Releases',
    budgetHealthy: 'Error Budget Within Safe Threshold',
    burnRateTitle: 'Google SRE Multi-Window Burn-Rate Alerts (Prometheus YAML)',
    burnRateSubtitle: '14.4x fast-burn (1h/5m), 6x medium-burn (6h/30m), and 1x slow-burn (3d/6h) alerting rules',
    serviceName: 'Service Name',
    statMonthlyDown: '30d Max Downtime',
    statYearlyDown: 'Annual Downtime',
    statComposite: 'Composite SLA',
    statBudgetLeft: 'Error Budget Left',
    ninesTableTitle: 'Classic Nines Cheat Sheet',
  },
  'zh-CN': {
    targetTitle: 'SLA 可用性 ↔ 允许停机时长换算',
    targetEyebrow: '多时间窗口精确计算',
    slaTargetLabel: '目标可用性 (%)',
    reverseMinLabel: '或按月最大停机分钟反推 SLA',
    reverseHint: '修改月停机分钟数将自动反算所需 SLA 百分比',
    day: '每日 (24h)',
    week: '每周 (7d)',
    month: '每月 (30d)',
    quarter: '每季 (90d)',
    year: '每年 (365d)',
    compositeTitle: '分布式链路复合 SLA 建模器',
    compositeEyebrow: '串联依赖 × 多活冗余自动推算',
    addNode: '添加依赖组件',
    bottleneckLabel: '首要可用性瓶颈',
    serialOpt: '串联依赖',
    parallelOpt: '多活并联冗余',
    budgetTitle: 'SLO 错误预算消耗追踪器',
    budgetModeTime: '按停机分钟核算',
    budgetModeReq: '按请求失败率核算',
    windowDays: 'SLO 统计窗口（天）',
    downtimeUsedMin: '本周期累计停机（分钟）',
    totalRequests: '周期总请求数',
    failedRequests: '失败请求数 (5xx)',
    budgetRemaining: '剩余错误预算',
    budgetConsumed: '已消耗',
    budgetExhausted: '错误预算已耗尽 — 建议暂停非紧急发布',
    budgetHealthy: '错误预算处于安全水位',
    burnRateTitle: 'Google SRE 多窗口燃烧率告警规则 (Prometheus YAML)',
    burnRateSubtitle: '自动生成 14.4x 急剧燃烧（1h/5m）、6x 中速燃烧（6h/30m）与 1x 慢速工单告警',
    serviceName: '服务名称',
    statMonthlyDown: '月度允许停机',
    statYearlyDown: '年度允许停机',
    statComposite: '复合系统 SLA',
    statBudgetLeft: '剩余错误预算',
    ninesTableTitle: '常见“几个 9”速查表',
  },
  ja: {
    targetTitle: 'SLA 稼働率 ↔ 許容ダウンタイム換算',
    targetEyebrow: '日・週・月・四半期・年次を同時計算',
    slaTargetLabel: '目標稼働率 (%)',
    reverseMinLabel: '月間許容ダウンタイム（分）から逆算',
    reverseHint: '分数を入力すると必要な SLA % を自動逆算します',
    day: '日次 (24h)',
    week: '週次 (7d)',
    month: '月次 (30d)',
    quarter: '四半期 (90d)',
    year: '年次 (365d)',
    compositeTitle: '複合システム SLA シミュレーター',
    compositeEyebrow: '直列依存＆冗長並列構成を自動算出',
    addNode: '依存コンポーネント追加',
    bottleneckLabel: '最大ボトルネック',
    serialOpt: '直列（単一依存）',
    parallelOpt: '並列（冗長構成）',
    budgetTitle: 'SLO エラーバジェット消費トラッカー',
    budgetModeTime: 'ダウンタイム分数ベース',
    budgetModeReq: '失敗リクエスト数ベース',
    windowDays: 'SLO 集計期間（日）',
    downtimeUsedMin: '発生済みダウンタイム（分）',
    totalRequests: '期間内の総リクエスト数',
    failedRequests: '失敗リクエスト数 (5xx)',
    budgetRemaining: '残エラーバジェット',
    budgetConsumed: '消費率',
    budgetExhausted: 'エラーバジェット枯渇 — リリース凍結を推奨',
    budgetHealthy: 'エラーバジェットは健全範囲内',
    burnRateTitle: 'Google SRE マルチウィンドウ・バーンレート警告 (Prometheus YAML)',
    burnRateSubtitle: '14.4x 急速消費・6x 中速消費・1x 緩速チケット化の標準アラート定義を自動出力',
    serviceName: 'サービス名',
    statMonthlyDown: '30日許容停止',
    statYearlyDown: '年間許容停止',
    statComposite: '複合システム SLA',
    statBudgetLeft: '残エラーバジェット',
    ninesTableTitle: '定番「ナイン」早見表',
  },
}

export function SlaSloBudgetCalculatorTool() {
  const c = useLocalizedCopy(COPY)

  const [slaPct, setSlaPct] = useState(99.95)
  const [serviceName, setServiceName] = useState('checkout-api')

  // Composite nodes
  const [nodes, setNodes] = useState<DependencyNode[]>([
    { id: 'n1', name: 'Edge CDN / WAF', slaPct: 99.99, topology: 'serial', replicas: 1 },
    { id: 'n2', name: 'App Cluster (Multi-AZ)', slaPct: 99.9, topology: 'parallel', replicas: 2 },
    { id: 'n3', name: 'Managed PostgreSQL', slaPct: 99.95, topology: 'serial', replicas: 1 },
    { id: 'n4', name: 'Payment Gateway', slaPct: 99.9, topology: 'serial', replicas: 1 },
  ])

  // Error budget tracker
  const [budgetMode, setBudgetMode] = useState<BudgetMode>('time')
  const [windowDays, setWindowDays] = useState(30)
  const [downtimeUsedMin, setDowntimeUsedMin] = useState(7.5)
  const [totalRequests, setTotalRequests] = useState(12_000_000)
  const [failedRequests, setFailedRequests] = useState(2_150)

  const safeSla = clampSla(slaPct)
  const unavailRatio = (100 - safeSla) / 100

  const allowances = useMemo(
    () => ({
      day: WINDOWS.day * unavailRatio,
      week: WINDOWS.week * unavailRatio,
      month: WINDOWS.month * unavailRatio,
      quarter: WINDOWS.quarter * unavailRatio,
      year: WINDOWS.year * unavailRatio,
    }),
    [unavailRatio],
  )

  const composite = useMemo(() => {
    if (nodes.length === 0) return { combinedPct: 100, bottleneck: null as DependencyNode | null }
    let product = 1
    let worstNode = nodes[0]
    let worstEff = 1
    for (const node of nodes) {
      const eff = effectiveNodeAvailability(node)
      product *= eff
      if (eff < worstEff) {
        worstEff = eff
        worstNode = node
      }
    }
    return {
      combinedPct: product * 100,
      bottleneck: worstNode,
    }
  }, [nodes])

  const budget = useMemo(() => {
    const windowSec = Math.max(1, windowDays) * 86_400
    if (budgetMode === 'time') {
      const allowedMin = (windowSec * unavailRatio) / 60
      const consumedPct =
        allowedMin > 0 ? (downtimeUsedMin / allowedMin) * 100 : downtimeUsedMin > 0 ? 100 : 0
      const remainMin = allowedMin - downtimeUsedMin
      return {
        consumedPct,
        remainPct: 100 - consumedPct,
        allowedLabel: `${allowedMin.toFixed(2)} min`,
        remainLabel: remainMin >= 0 ? `${remainMin.toFixed(2)} min` : `-${Math.abs(remainMin).toFixed(2)} min`,
      }
    }
    const allowedErr = totalRequests * unavailRatio
    const consumedPct =
      allowedErr > 0 ? (failedRequests / allowedErr) * 100 : failedRequests > 0 ? 100 : 0
    const remainErr = allowedErr - failedRequests
    const formatReq = (val: number) => {
      if (val === 0) return '0'
      if (allowedErr > 0 && allowedErr < 0.01) return val.toFixed(4)
      if (allowedErr < 100 && !Number.isInteger(Number(allowedErr.toFixed(2)))) {
        return val.toFixed(2)
      }
      return Math.round(val).toLocaleString()
    }
    return {
      consumedPct,
      remainPct: 100 - consumedPct,
      allowedLabel: `${formatReq(allowedErr)} req`,
      remainLabel: `${formatReq(remainErr)} req`,
    }
  }, [budgetMode, windowDays, unavailRatio, downtimeUsedMin, totalRequests, failedRequests])

  const promYaml = useMemo(
    () => buildPrometheusBurnYaml(serviceName, safeSla),
    [serviceName, safeSla],
  )

  const summaryMarkdown = useMemo(() => {
    return [
      `## SLA & SLO Budget Summary (${serviceName})`,
      `- Target SLA: **${safeSla}%**`,
      `- Allowed Downtime: Daily \`${formatDurationSeconds(allowances.day)}\` · Monthly \`${formatDurationSeconds(allowances.month)}\` · Yearly \`${formatDurationSeconds(allowances.year)}\``,
      `- Composite Architecture SLA: **${composite.combinedPct.toFixed(4)}%** (${formatDurationSeconds(WINDOWS.year * (1 - composite.combinedPct / 100))} / yr)`,
      `- ${windowDays}d Error Budget Remaining: **${budget.remainPct.toFixed(1)}%** (${budget.remainLabel})`,
    ].join('\n')
  }, [serviceName, safeSla, allowances, composite, windowDays, budget])

  const updateNode = (id: string, patch: Partial<DependencyNode>) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)))
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatTile label={c.statMonthlyDown} value={formatDurationSeconds(allowances.month)} />
        <StatTile label={c.statYearlyDown} value={formatDurationSeconds(allowances.year)} />
        <StatTile
          label={c.statComposite}
          value={`${composite.combinedPct.toFixed(4)}%`}
          sub={formatDurationSeconds(WINDOWS.year * (1 - composite.combinedPct / 100)) + '/yr'}
        />
        <StatTile
          label={c.statBudgetLeft}
          value={`${Math.max(0, budget.remainPct).toFixed(1)}%`}
          sub={budget.remainLabel}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 1. Target SLA Converter + Nines Cheat Sheet */}
        <ToolPanel
          title={c.targetTitle}
          eyebrow={c.targetEyebrow}
          actions={<CopyButton value={summaryMarkdown} label="MD" />}
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            {SLA_PRESETS.map((preset) => (
              <ToolButton
                key={preset}
                size="sm"
                variant={Math.abs(safeSla - preset) < 1e-6 ? 'primary' : 'ghost'}
                onClick={() => setSlaPct(preset)}
              >
                {preset}%
              </ToolButton>
            ))}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <ToolField label={c.slaTargetLabel}>
              <ToolInput
                type="number"
                step="0.001"
                min={0}
                max={99.9999}
                value={slaPct}
                onChange={(e) => setSlaPct(Number(e.target.value))}
                className="pt-mono font-bold"
              />
            </ToolField>
            <ToolField label={c.reverseMinLabel} hint={c.reverseHint}>
              <ToolInput
                type="number"
                step="0.5"
                min={0}
                max={43200}
                value={Number((allowances.month / 60).toFixed(2))}
                onChange={(e) => {
                  const mins = Math.max(0, Number(e.target.value) || 0)
                  const computed = Math.max(0, (1 - (mins * 60) / WINDOWS.month) * 100)
                  setSlaPct(Number(computed.toFixed(5)))
                }}
                className="pt-mono"
              />
            </ToolField>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              { label: c.day, sec: allowances.day },
              { label: c.week, sec: allowances.week },
              { label: c.month, sec: allowances.month },
              { label: c.quarter, sec: allowances.quarter },
              { label: c.year, sec: allowances.year },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-2"
              >
                <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">{item.label}</div>
                <div className="pt-mono mt-0.5 text-xs font-bold text-[var(--pt-ink)]">
                  {formatDurationSeconds(item.sec)}
                </div>
              </div>
            ))}
          </div>

          {/* Nines Cheat Sheet */}
          <div className="mt-4">
            <div className="pt-label mb-1.5">{c.ninesTableTitle}</div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--pt-border)] text-left text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                    <th className="py-1 pr-2">SLA</th>
                    <th className="py-1 pr-2">{c.month}</th>
                    <th className="py-1 text-right">{c.year}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono text-xs">
                  {[99, 99.5, 99.9, 99.95, 99.99, 99.999].map((tier) => {
                    const u = (100 - tier) / 100
                    return (
                      <tr
                        key={tier}
                        onClick={() => setSlaPct(tier)}
                        className="cursor-pointer hover:bg-[var(--pt-surface-alt)]"
                      >
                        <td className="py-1 pr-2 font-bold text-[var(--pt-accent)]">{tier}%</td>
                        <td className="py-1 pr-2">{formatDurationSeconds(WINDOWS.month * u)}</td>
                        <td className="py-1 text-right">{formatDurationSeconds(WINDOWS.year * u)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </ToolPanel>

        {/* 2. SLO Error Budget & Burn Tracker */}
        <ToolPanel
          title={c.budgetTitle}
          actions={
            <div className="flex items-center gap-1">
              <ToolButton
                size="sm"
                variant={budgetMode === 'time' ? 'primary' : 'ghost'}
                onClick={() => setBudgetMode('time')}
              >
                {c.budgetModeTime}
              </ToolButton>
              <ToolButton
                size="sm"
                variant={budgetMode === 'requests' ? 'primary' : 'ghost'}
                onClick={() => setBudgetMode('requests')}
              >
                {c.budgetModeReq}
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <ToolField label={c.windowDays}>
                <ToolSelect
                  value={windowDays}
                  onChange={(e) => setWindowDays(Number(e.target.value))}
                >
                  <option value={7}>7 days</option>
                  <option value={28}>28 days (4w)</option>
                  <option value={30}>30 days</option>
                  <option value={90}>90 days (Quarter)</option>
                </ToolSelect>
              </ToolField>

              {budgetMode === 'time' ? (
                <ToolField label={c.downtimeUsedMin}>
                  <ToolInput
                    type="number"
                    min={0}
                    step="0.5"
                    value={downtimeUsedMin}
                    onChange={(e) => setDowntimeUsedMin(Math.max(0, Number(e.target.value) || 0))}
                    className="pt-mono"
                  />
                </ToolField>
              ) : (
                <ToolField label={c.totalRequests}>
                  <ToolInput
                    type="number"
                    min={1}
                    step={100000}
                    value={totalRequests}
                    onChange={(e) => setTotalRequests(Math.max(1, Number(e.target.value) || 1))}
                    className="pt-mono"
                  />
                </ToolField>
              )}
            </div>

            {budgetMode === 'requests' && (
              <ToolField label={c.failedRequests}>
                <ToolInput
                  type="number"
                  min={0}
                  step={50}
                  value={failedRequests}
                  onChange={(e) => setFailedRequests(Math.max(0, Number(e.target.value) || 0))}
                  className="pt-mono"
                />
              </ToolField>
            )}

            {/* Budget Gauge Bar */}
            <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--pt-ink)]">
                  {c.budgetConsumed}: {budget.consumedPct.toFixed(1)}%
                </span>
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  Max {budget.allowedLabel}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--pt-surface)]">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(0, budget.consumedPct))}%`,
                    backgroundColor:
                      budget.consumedPct >= 100
                        ? 'var(--pt-danger)'
                        : budget.consumedPct >= 75
                          ? '#f59e0b'
                          : 'var(--pt-success)',
                  }}
                />
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 text-xs">
                {budget.consumedPct >= 100 ? (
                  <>
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
                    <span className="font-semibold text-[var(--pt-danger)]">
                      {c.budgetExhausted}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                    <span className="text-[var(--pt-ink-soft)]">
                      {c.budgetHealthy} ({c.budgetRemaining}: {budget.remainLabel})
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </ToolPanel>
      </div>

      {/* 3. Composite System SLA Modeler */}
      <ToolPanel
        title={c.compositeTitle}
        eyebrow={c.compositeEyebrow}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {composite.bottleneck && (
              <ToolBadge tone="danger">
                <ShieldCheck className="h-3 w-3" />
                {c.bottleneckLabel}: {composite.bottleneck.name}
              </ToolBadge>
            )}
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() =>
                setNodes((prev) => [
                  ...prev,
                  {
                    id: `n-${Date.now()}`,
                    name: `Service ${prev.length + 1}`,
                    slaPct: 99.9,
                    topology: 'serial',
                    replicas: 2,
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{c.addNode}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-2">
          {nodes.map((node) => {
            const effPct = effectiveNodeAvailability(node) * 100
            const isBottleneck = composite.bottleneck?.id === node.id
            return (
              <div
                key={node.id}
                className={`grid items-center gap-2 rounded-xl border p-2.5 sm:grid-cols-[minmax(140px,1.4fr)_110px_145px_80px_110px_36px] ${
                  isBottleneck
                    ? 'border-[var(--pt-danger)]/65 bg-[var(--pt-surface-elevated)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                }`}
              >
                <ToolInput
                  value={node.name}
                  onChange={(e) => updateNode(node.id, { name: e.target.value })}
                  className="py-1.5 text-xs"
                />
                <ToolInput
                  type="number"
                  step="0.01"
                  min={50}
                  max={99.9999}
                  value={node.slaPct}
                  onChange={(e) => updateNode(node.id, { slaPct: Number(e.target.value) })}
                  className="py-1.5 text-xs pt-mono"
                />
                <ToolSelect
                  value={node.topology}
                  onChange={(e) => {
                    const nextTopology = e.target.value as TopologyKind
                    updateNode(
                      node.id,
                      nextTopology === 'parallel'
                        ? { topology: nextTopology, replicas: clampParallelReplicas(node.replicas) }
                        : { topology: nextTopology },
                    )
                  }}
                  className="py-1.5 text-xs"
                >
                  <option value="serial">{c.serialOpt}</option>
                  <option value="parallel">{c.parallelOpt}</option>
                </ToolSelect>
                {node.topology === 'parallel' ? (
                  <ToolInput
                    type="number"
                    min={2}
                    max={16}
                    value={node.replicas}
                    onChange={(e) =>
                      updateNode(node.id, { replicas: clampParallelReplicas(Number(e.target.value)) })
                    }
                    className="py-1.5 text-xs pt-mono"
                    title="Replicas"
                  />
                ) : (
                  <div className="text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
                    ×1
                  </div>
                )}
                <div className="text-right pt-mono text-xs font-bold text-[var(--pt-ink)]">
                  {effPct.toFixed(4)}%
                </div>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  disabled={nodes.length <= 1}
                  onClick={() => setNodes((prev) => prev.filter((n) => n.id !== node.id))}
                  className="px-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </ToolButton>
              </div>
            )
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[var(--pt-ink)]">
            <Layers className="h-4 w-4 text-[var(--pt-accent)]" />
            <span>
              {c.statComposite}: <strong className="pt-mono">{composite.combinedPct.toFixed(5)}%</strong>
            </span>
          </div>
          <span className="pt-mono text-[var(--pt-ink-soft)]">
            {c.month}: {formatDurationSeconds(WINDOWS.month * (1 - composite.combinedPct / 100))} ·{' '}
            {c.year}: {formatDurationSeconds(WINDOWS.year * (1 - composite.combinedPct / 100))}
          </span>
        </div>
      </ToolPanel>

      {/* 4. Multi-Window Burn Rate Prometheus Rules */}
      <ToolPanel
        title={c.burnRateTitle}
        eyebrow={c.burnRateSubtitle}
        actions={
          <div className="flex items-center gap-2">
            <ToolInput
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              placeholder="checkout-api"
              className="w-36 py-1 text-xs pt-mono"
              aria-label={c.serviceName}
            />
            <ToolBadge tone="accent">
              <BellRing className="h-3 w-3" />
              <Gauge className="h-3 w-3" />
              {safeSla}%
            </ToolBadge>
          </div>
        }
      >
        <CodeOutput value={promYaml} />
      </ToolPanel>
    </div>
  )
}
