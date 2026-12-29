import { AlertTriangle, CheckCircle2, HelpCircle, Sparkles, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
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

function erf(x: number): number {
  const sign = x < 0 ? -1 : 1
  const ax = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * ax)
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax)
  return sign * y
}

function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2))
}

function normalPdf(x: number, mean: number, sd: number): number {
  const s = Math.max(1e-9, sd)
  const u = (x - mean) / s
  return Math.exp(-0.5 * u * u) / (s * Math.sqrt(2 * Math.PI))
}

// Acklam inverse standard normal CDF
function normalInv(p: number): number {
  const clamped = Math.max(1e-12, Math.min(1 - 1e-12, p))
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ]
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ]
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ]
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ]
  const plow = 0.02425
  const phigh = 1 - plow
  if (clamped < plow) {
    const q = Math.sqrt(-2 * Math.log(clamped))
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    )
  }
  if (clamped > phigh) {
    const q = Math.sqrt(-2 * Math.log(1 - clamped))
    return -(
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    )
  }
  const q = clamped - 0.5
  const r = q * q
  return (
    ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  )
}

function calcSampleSizePerVariant(
  baselineRate: number,
  relMde: number,
  alpha: number,
  power: number,
): number {
  const p1 = Math.max(0.0001, Math.min(0.999, baselineRate))
  const p2 = Math.max(0.0001, Math.min(0.9999, p1 * (1 + relMde)))
  const diff = Math.abs(p2 - p1)
  if (diff < 1e-7) return 0
  const pBar = (p1 + p2) / 2
  const zAlpha = normalInv(1 - alpha / 2)
  const zBeta = normalInv(power)
  const num =
    (zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) +
      zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) **
    2
  return Math.ceil(num / (diff * diff))
}

const EXPERIMENT_PRESETS = [
  { id: 'checkout', label: 'Checkout CTA (+14%)', vA: 5200, cA: 260, vB: 5180, cB: 296 },
  { id: 'pricing', label: 'Pricing Page (+22%)', vA: 2400, cA: 84, vB: 2450, cB: 105 },
  { id: 'inconclusive', label: 'Early / Noisy (+5%)', vA: 900, cA: 45, vB: 910, cB: 48 },
  { id: 'regression', label: 'Regression (-16%)', vA: 4000, cA: 320, vB: 4020, cB: 269 },
]

const COPY: Record<
  LocaleId,
  {
    analyzeTitle: string
    analyzeEyebrow: string
    plannerTitle: string
    plannerEyebrow: string
    controlTitle: string
    variantTitle: string
    visitorsLabel: string
    conversionsLabel: string
    alphaLabel: string
    tailedLabel: string
    twoTailed: string
    oneTailed: string
    statLift: string
    statPValue: string
    statZScore: string
    statPower: string
    verdictSigWin: string
    verdictSigLoss: string
    verdictNotSig: string
    verdictInvalidInput: string
    errorExceedsVisitors: (conversions: number, visitors: number) => string
    errorInvalidVisitors: string
    errorInvalidConversions: string
    chartInvalidHint: string
    chartTitle: string
    ciLabel: string
    copyReport: string
    baselineLabel: string
    mdeLabel: string
    powerTargetLabel: string
    dailyTrafficLabel: string
    perVariantStat: string
    totalSampleStat: string
    estDaysStat: string
    mdeTableTitle: string
    colMde: string
    colTargetCr: string
    colPerVar: string
    colDays: string
    daysUnit: string
  }
> = {
  en: {
    analyzeTitle: 'A/B Test Significance Analyzer (Z-Test)',
    analyzeEyebrow: 'CONVERSION LIFT · P-VALUE · CONFIDENCE INTERVAL',
    plannerTitle: 'Pre-Test Sample Size & Duration Planner',
    plannerEyebrow: 'MINIMUM DETECTABLE EFFECT (MDE) · POWER ANALYSIS',
    controlTitle: 'Control (Variant A)',
    variantTitle: 'Treatment (Variant B)',
    visitorsLabel: 'Visitors (n)',
    conversionsLabel: 'Conversions',
    alphaLabel: 'Significance Level (α)',
    tailedLabel: 'Hypothesis Test',
    twoTailed: 'Two-Tailed (Recommended)',
    oneTailed: 'One-Tailed (B > A)',
    statLift: 'Relative Lift',
    statPValue: 'p-value',
    statZScore: 'Z-Score',
    statPower: 'Observed Power',
    verdictSigWin: 'Statistically Significant Winner (Variant B outperforms Control A)',
    verdictSigLoss: 'Statistically Significant Regression (Variant B underperforms Control A)',
    verdictNotSig: 'Not Statistically Significant — Keep running or collect more samples',
    verdictInvalidInput:
      'Invalid Input — Fix the highlighted fields (conversions cannot exceed visitors)',
    errorExceedsVisitors: (c, v) =>
      `Conversions (${c.toLocaleString()}) cannot exceed visitors (${v.toLocaleString()}).`,
    errorInvalidVisitors: 'Visitors must be a whole number ≥ 1.',
    errorInvalidConversions: 'Conversions must be a whole number ≥ 0.',
    chartInvalidHint: 'Fix the highlighted variant inputs to view the sampling distribution.',
    chartTitle: 'Sampling Distribution Curves (Control A vs Variant B)',
    ciLabel: 'Confidence Interval (Absolute Diff)',
    copyReport: 'Copy Markdown Report',
    baselineLabel: 'Baseline Conversion Rate (%)',
    mdeLabel: 'Relative MDE (%)',
    powerTargetLabel: 'Statistical Power (1 − β)',
    dailyTrafficLabel: 'Total Daily Visitors (A + B)',
    perVariantStat: 'Sample / Variant',
    totalSampleStat: 'Total Visitors Needed',
    estDaysStat: 'Estimated Duration',
    mdeTableTitle: 'MDE Sensitivity Reference',
    colMde: 'Relative MDE',
    colTargetCr: 'Target CR',
    colPerVar: 'Per Variant',
    colDays: 'Est. Days',
    daysUnit: 'days',
  },
  'zh-CN': {
    analyzeTitle: 'A/B 实验统计显著性分析（双比例 Z 检验）',
    analyzeEyebrow: '转化率提升 · P-VALUE · 置信区间 · 检验功效',
    plannerTitle: '实验前样本量与测试天数规划器',
    plannerEyebrow: '最小可检测效应（MDE）· 统计功效计算',
    controlTitle: '对照组（Control A）',
    variantTitle: '实验组（Variant B）',
    visitorsLabel: '曝光 / 访客数 (n)',
    conversionsLabel: '转化人数',
    alphaLabel: '显著性水平 (α)',
    tailedLabel: '假设检验方向',
    twoTailed: '双尾检验（推荐标准）',
    oneTailed: '单尾检验 (B > A)',
    statLift: '相对提升 (Lift)',
    statPValue: 'p 值 (p-value)',
    statZScore: 'Z 统计量',
    statPower: '观测统计功效',
    verdictSigWin: '统计显著正向胜出 — 实验组 B 显著优于对照组 A',
    verdictSigLoss: '统计显著负向回退 — 实验组 B 显著劣于对照组 A',
    verdictNotSig: '暂未达到统计显著 — 差异可能源于随机波动，建议继续积累样本',
    verdictInvalidInput: '输入有误 — 请先修正标红字段（转化人数不能大于访客数）',
    errorExceedsVisitors: (c, v) =>
      `转化人数（${c.toLocaleString()}）不能大于访客数（${v.toLocaleString()}）。`,
    errorInvalidVisitors: '访客数需为不小于 1 的整数。',
    errorInvalidConversions: '转化人数需为不小于 0 的整数。',
    chartInvalidHint: '请先修正标红分组的访客或转化数值，即可恢复正态分布曲线计算。',
    chartTitle: '对照组 A 与实验组 B 转化率抽样正态分布曲线',
    ciLabel: '绝对差值置信区间',
    copyReport: '复制 Markdown 实验结论',
    baselineLabel: '基准转化率 Baseline (%)',
    mdeLabel: '最小可检测相对提升 MDE (%)',
    powerTargetLabel: '目标统计功效 (1 − β)',
    dailyTrafficLabel: '每日总实验流量 (A + B)',
    perVariantStat: '单组所需样本量',
    totalSampleStat: '双组总样本量',
    estDaysStat: '预计所需天数',
    mdeTableTitle: '不同 MDE 所需样本量敏感度表',
    colMde: '相对 MDE',
    colTargetCr: '目标转化率',
    colPerVar: '单组样本',
    colDays: '预计天数',
    daysUnit: '天',
  },
  ja: {
    analyzeTitle: 'A/B テスト統計的有意差分析（Z 検定）',
    analyzeEyebrow: 'リフト率・P値・信頼区間・検出力',
    plannerTitle: '必要サンプルサイズ＆実施日数プランナー',
    plannerEyebrow: '最小検出効果（MDE）・検出力設計',
    controlTitle: 'コントロール群 (A)',
    variantTitle: 'テスト群 (B)',
    visitorsLabel: '訪問数 (n)',
    conversionsLabel: 'コンバージョン数',
    alphaLabel: '有意水準 (α)',
    tailedLabel: '検定方式',
    twoTailed: '両側検定（推奨）',
    oneTailed: '片側検定 (B > A)',
    statLift: '相対リフト',
    statPValue: 'p 値',
    statZScore: 'Z スコア',
    statPower: '観測検出力',
    verdictSigWin: '統計的に有意な改善 — テスト群 B が A を有意に上回っています',
    verdictSigLoss: '統計的に有意な悪化 — テスト群 B が A を有意に下回っています',
    verdictNotSig: '有意差なし — 偶然誤差の範囲内のため継続計測を推奨',
    verdictInvalidInput: '入力エラー — 赤枠の項目を修正してください（コンバージョン数は訪問数以下）',
    errorExceedsVisitors: (c, v) =>
      `コンバージョン数（${c.toLocaleString()}）が訪問数（${v.toLocaleString()}）を超えています。`,
    errorInvalidVisitors: '訪問数は 1 以上の整数を入力してください。',
    errorInvalidConversions: 'コンバージョン数は 0 以上の整数を入力してください。',
    chartInvalidHint: '赤枠の入力値を修正すると標本分布グラフが表示されます。',
    chartTitle: 'コンバージョン率の標本分布（A vs B）',
    ciLabel: '絶対差の信頼区間',
    copyReport: 'Markdown レポートをコピー',
    baselineLabel: 'ベースライン CVR (%)',
    mdeLabel: '相対 MDE (%)',
    powerTargetLabel: '目標検出力 (1 − β)',
    dailyTrafficLabel: '1日あたりの合計トラフィック',
    perVariantStat: '1群あたり必要数',
    totalSampleStat: '合計必要サンプル',
    estDaysStat: '推定テスト期間',
    mdeTableTitle: 'MDE 別サンプルサイズ早見表',
    colMde: '相対 MDE',
    colTargetCr: '目標 CVR',
    colPerVar: '1群あたり',
    colDays: '推定日数',
    daysUnit: '日',
  },
}

type VariantValidation =
  | { ok: true; visitors: number; conversions: number; rate: number }
  | {
      ok: false
      error: 'invalidVisitors' | 'invalidConversions' | 'exceedsVisitors'
      visitors: number | null
      conversions: number | null
    }

function parseCountDraft(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return null
  return n
}

function validateVariant(visitorsRaw: string, conversionsRaw: string): VariantValidation {
  const visitors = parseCountDraft(visitorsRaw)
  const conversions = parseCountDraft(conversionsRaw)
  if (visitors === null || !Number.isSafeInteger(visitors) || visitors < 1) {
    return { ok: false, error: 'invalidVisitors', visitors, conversions }
  }
  if (conversions === null || !Number.isSafeInteger(conversions) || conversions < 0) {
    return { ok: false, error: 'invalidConversions', visitors, conversions }
  }
  if (conversions > visitors) {
    return { ok: false, error: 'exceedsVisitors', visitors, conversions }
  }
  return { ok: true, visitors, conversions, rate: conversions / visitors }
}

export function AbTestSignificanceCalcTool() {
  const copy = useLocalizedCopy(COPY)
  const [vAText, setVAText] = useState<string>('5200')
  const [cAText, setCAText] = useState<string>('260')
  const [vBText, setVBText] = useState<string>('5180')
  const [cBText, setCBText] = useState<string>('296')
  const [alpha, setAlpha] = useState<number>(0.05)
  const [twoTailed, setTwoTailed] = useState<boolean>(true)

  // Planner inputs
  const [baselinePct, setBaselinePct] = useState<number>(5.0)
  const [mdePct, setMdePct] = useState<number>(10.0)
  const [targetPower, setTargetPower] = useState<number>(0.8)
  const [dailyTraffic, setDailyTraffic] = useState<number>(2500)

  const variantA = useMemo(() => validateVariant(vAText, cAText), [vAText, cAText])
  const variantB = useMemo(() => validateVariant(vBText, cBText), [vBText, cBText])

  const formatVariantError = (v: VariantValidation): string | null => {
    if (v.ok) return null
    if (v.error === 'exceedsVisitors' && v.conversions !== null && v.visitors !== null) {
      return copy.errorExceedsVisitors(v.conversions, v.visitors)
    }
    if (v.error === 'invalidVisitors') return copy.errorInvalidVisitors
    return copy.errorInvalidConversions
  }

  const errorA = formatVariantError(variantA)
  const errorB = formatVariantError(variantB)

  const analysis = useMemo(() => {
    if (!variantA.ok || !variantB.ok) return null

    const nA = variantA.visitors
    const nB = variantB.visitors
    const kA = variantA.conversions
    const kB = variantB.conversions
    const pA = variantA.rate
    const pB = variantB.rate
    const absDiff = pB - pA
    const relLift = pA > 0 ? absDiff / pA : 0

    const pPool = (kA + kB) / (nA + nB)
    const sePool = Math.sqrt(Math.max(1e-12, pPool * (1 - pPool) * (1 / nA + 1 / nB)))
    const z = absDiff / sePool
    const pTwo = 2 * (1 - normalCdf(Math.abs(z)))
    const pOne = 1 - normalCdf(z)
    const pValue = twoTailed ? pTwo : pOne
    const significant = twoTailed ? pTwo < alpha : z > 0 && pOne < alpha

    const seA = Math.sqrt(Math.max(1e-12, (pA * (1 - pA)) / nA))
    const seB = Math.sqrt(Math.max(1e-12, (pB * (1 - pB)) / nB))
    const seDiff = Math.sqrt(seA * seA + seB * seB)
    const zTestCrit = normalInv(1 - (twoTailed ? alpha / 2 : alpha))
    const zCi = normalInv(1 - alpha / 2)
    const ciLow = absDiff - zCi * seDiff
    const ciHigh = absDiff + zCi * seDiff
    const safeSeDiff = Math.max(1e-12, seDiff)
    const observedPower = twoTailed
      ? 1 -
        normalCdf(zTestCrit - Math.abs(absDiff) / safeSeDiff) +
        normalCdf(-zTestCrit - Math.abs(absDiff) / safeSeDiff)
      : 1 - normalCdf(zTestCrit - absDiff / safeSeDiff)

    return {
      nA,
      nB,
      kA,
      kB,
      pA,
      pB,
      seA,
      seB,
      absDiff,
      relLift,
      z,
      pValue,
      significant,
      ciLow,
      ciHigh,
      observedPower,
    }
  }, [variantA, variantB, alpha, twoTailed])

  const planner = useMemo(() => {
    const perVariant = calcSampleSizePerVariant(
      baselinePct / 100,
      mdePct / 100,
      alpha,
      targetPower,
    )
    const total = perVariant * 2
    const days = dailyTraffic > 0 ? Math.ceil(total / dailyTraffic) : 0
    const sensitivity = [5, 10, 15, 20, 25].map((m) => {
      const pv = calcSampleSizePerVariant(baselinePct / 100, m / 100, alpha, targetPower)
      return {
        mde: m,
        targetCr: baselinePct * (1 + m / 100),
        perVariant: pv,
        days: dailyTraffic > 0 ? Math.ceil((pv * 2) / dailyTraffic) : 0,
      }
    })
    return { perVariant, total, days, sensitivity }
  }, [baselinePct, mdePct, alpha, targetPower, dailyTraffic])

  // Build SVG bell curves for Control A and Variant B
  const curveSvg = useMemo(() => {
    if (!analysis) return null
    const minX = Math.max(
      0,
      Math.min(analysis.pA - 4 * analysis.seA, analysis.pB - 4 * analysis.seB),
    )
    const maxX = Math.min(
      1,
      Math.max(analysis.pA + 4 * analysis.seA, analysis.pB + 4 * analysis.seB),
    )
    const span = Math.max(1e-5, maxX - minX)
    const peak = Math.max(
      normalPdf(analysis.pA, analysis.pA, analysis.seA),
      normalPdf(analysis.pB, analysis.pB, analysis.seB),
      1,
    )
    const W = 560
    const H = 160
    const padL = 16
    const padR = 16
    const padT = 16
    const padB = 26
    const plotW = W - padL - padR
    const plotH = H - padT - padB

    const buildPath = (mean: number, sd: number) => {
      const pts: string[] = []
      const steps = 80
      for (let i = 0; i <= steps; i++) {
        const xVal = minX + (span * i) / steps
        const yVal = normalPdf(xVal, mean, sd)
        const sx = padL + (i / steps) * plotW
        const sy = padT + plotH - (yVal / peak) * plotH
        pts.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`)
      }
      const fill = `${pts.join(' ')} L ${(padL + plotW).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      return { line: pts.join(' '), fill }
    }

    const xToSvg = (val: number) => padL + ((val - minX) / span) * plotW
    return {
      W,
      H,
      padT,
      plotH,
      curveA: buildPath(analysis.pA, analysis.seA),
      curveB: buildPath(analysis.pB, analysis.seB),
      xA: xToSvg(analysis.pA),
      xB: xToSvg(analysis.pB),
      minX,
      maxX,
    }
  }, [analysis])

  const markdownReport = useMemo(() => {
    if (!analysis) return ''
    const verdict = analysis.significant
      ? analysis.absDiff >= 0
        ? 'Significant Win (B > A)'
        : 'Significant Regression (B < A)'
      : 'Not Statistically Significant'
    return [
      '### A/B Experiment Statistical Report',
      `- **Control A**: ${analysis.kA.toLocaleString()} / ${analysis.nA.toLocaleString()} (**${(analysis.pA * 100).toFixed(2)}%**)`,
      `- **Variant B**: ${analysis.kB.toLocaleString()} / ${analysis.nB.toLocaleString()} (**${(analysis.pB * 100).toFixed(2)}%**)`,
      `- **Relative Lift**: ${(analysis.relLift * 100).toFixed(2)}% (${(analysis.absDiff * 100).toFixed(2)} pp)`,
      `- **Z-Score / p-value**: z = ${analysis.z.toFixed(3)}, p = ${analysis.pValue.toFixed(4)} (${twoTailed ? 'two-tailed' : 'one-tailed, B > A'}, α = ${alpha})`,
      `- **${Math.round((1 - alpha) * 100)}% CI (Abs Diff)**: [${(analysis.ciLow * 100).toFixed(2)}%, ${(analysis.ciHigh * 100).toFixed(2)}%]`,
      `- **Observed Power**: ${(analysis.observedPower * 100).toFixed(1)}%`,
      `- **Verdict**: **${verdict}**`,
    ].join('\n')
  }, [analysis, twoTailed, alpha])

  return (
    <div className="space-y-4">
      {/* KPI Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statLift}
          value={
            analysis
              ? `${analysis.relLift >= 0 ? '+' : ''}${(analysis.relLift * 100).toFixed(2)}%`
              : '—'
          }
          sub={
            analysis
              ? `${analysis.absDiff >= 0 ? '+' : ''}${(analysis.absDiff * 100).toFixed(2)} pp`
              : undefined
          }
        />
        <StatTile
          label={copy.statPValue}
          value={
            analysis
              ? analysis.pValue < 0.0001
                ? '< 0.0001'
                : analysis.pValue.toFixed(4)
              : '—'
          }
          sub={`α = ${alpha}`}
        />
        <StatTile label={copy.statZScore} value={analysis ? analysis.z.toFixed(3) : '—'} />
        <StatTile
          label={copy.statPower}
          value={analysis ? `${(analysis.observedPower * 100).toFixed(1)}%` : '—'}
        />
      </div>

      {/* Verdict Banner */}
      <div
        role={!analysis ? 'alert' : undefined}
        className={`flex flex-wrap items-center justify-between gap-3 rounded-[var(--pt-radius-card)] border px-4 py-3 ${
          !analysis
            ? 'border-[var(--pt-danger)]/50 bg-[var(--pt-danger)]/12'
            : analysis.significant
              ? analysis.absDiff >= 0
                ? 'border-[var(--pt-success)]/50 bg-[var(--pt-success)]/12'
                : 'border-[var(--pt-danger)]/50 bg-[var(--pt-danger)]/12'
              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--pt-ink)]">
          {!analysis ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--pt-danger)]" />
          ) : analysis.significant ? (
            analysis.absDiff >= 0 ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--pt-success)]" />
            ) : (
              <TrendingUp className="h-5 w-5 shrink-0 rotate-180 text-[var(--pt-danger)]" />
            )
          ) : (
            <HelpCircle className="h-5 w-5 shrink-0 text-[var(--pt-ink-muted)]" />
          )}
          <span>
            {!analysis
              ? copy.verdictInvalidInput
              : analysis.significant
                ? analysis.absDiff >= 0
                  ? copy.verdictSigWin
                  : copy.verdictSigLoss
                : copy.verdictNotSig}
          </span>
        </div>
        {analysis && <CopyButton value={markdownReport} label={copy.copyReport} />}
      </div>

      {/* Significance Analyzer */}
      <ToolPanel
        eyebrow={copy.analyzeEyebrow}
        title={copy.analyzeTitle}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {EXPERIMENT_PRESETS.map((p) => (
              <ToolButton
                key={p.id}
                size="sm"
                variant="ghost"
                onClick={() => {
                  setVAText(String(p.vA))
                  setCAText(String(p.cA))
                  setVBText(String(p.vB))
                  setCBText(String(p.cB))
                }}
              >
                <Sparkles className="h-3 w-3" />
                {p.label}
              </ToolButton>
            ))}
          </div>
        }
      >
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {/* Control A */}
            <div
              className={`rounded-[var(--pt-radius-input)] border bg-[var(--pt-surface-alt)] p-3 ${
                errorA ? 'border-[var(--pt-danger)]/60' : 'border-[var(--pt-border)]'
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-[#10A8CB]">{copy.controlTitle}</span>
                <ToolBadge tone={variantA.ok ? 'neutral' : 'danger'}>
                  {variantA.ok ? `${(variantA.rate * 100).toFixed(2)}%` : '—'}
                </ToolBadge>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <ToolField label={copy.visitorsLabel}>
                  <ToolInput
                    type="number"
                    min={1}
                    step={1}
                    value={vAText}
                    aria-invalid={!variantA.ok && variantA.error === 'invalidVisitors'}
                    onChange={(e) => setVAText(e.target.value)}
                    className={`w-full pt-mono text-xs ${
                      !variantA.ok && variantA.error === 'invalidVisitors'
                        ? 'border-[var(--pt-danger)]'
                        : ''
                    }`}
                  />
                </ToolField>
                <ToolField label={copy.conversionsLabel}>
                  <ToolInput
                    type="number"
                    min={0}
                    step={1}
                    value={cAText}
                    aria-invalid={
                      !variantA.ok &&
                      (variantA.error === 'exceedsVisitors' ||
                        variantA.error === 'invalidConversions')
                    }
                    onChange={(e) => setCAText(e.target.value)}
                    className={`w-full pt-mono text-xs ${
                      !variantA.ok &&
                      (variantA.error === 'exceedsVisitors' ||
                        variantA.error === 'invalidConversions')
                        ? 'border-[var(--pt-danger)]'
                        : ''
                    }`}
                  />
                </ToolField>
              </div>
              {errorA && (
                <div
                  role="alert"
                  className="mt-2 flex items-start gap-1.5 text-xs font-medium text-[var(--pt-danger)]"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{errorA}</span>
                </div>
              )}
            </div>

            {/* Variant B */}
            <div
              className={`rounded-[var(--pt-radius-input)] border bg-[var(--pt-surface-alt)] p-3 ${
                errorB ? 'border-[var(--pt-danger)]/60' : 'border-[var(--pt-border)]'
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-[#F5326F]">{copy.variantTitle}</span>
                <ToolBadge tone={variantB.ok ? 'accent' : 'danger'}>
                  {variantB.ok ? `${(variantB.rate * 100).toFixed(2)}%` : '—'}
                </ToolBadge>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <ToolField label={copy.visitorsLabel}>
                  <ToolInput
                    type="number"
                    min={1}
                    step={1}
                    value={vBText}
                    aria-invalid={!variantB.ok && variantB.error === 'invalidVisitors'}
                    onChange={(e) => setVBText(e.target.value)}
                    className={`w-full pt-mono text-xs ${
                      !variantB.ok && variantB.error === 'invalidVisitors'
                        ? 'border-[var(--pt-danger)]'
                        : ''
                    }`}
                  />
                </ToolField>
                <ToolField label={copy.conversionsLabel}>
                  <ToolInput
                    type="number"
                    min={0}
                    step={1}
                    value={cBText}
                    aria-invalid={
                      !variantB.ok &&
                      (variantB.error === 'exceedsVisitors' ||
                        variantB.error === 'invalidConversions')
                    }
                    onChange={(e) => setCBText(e.target.value)}
                    className={`w-full pt-mono text-xs ${
                      !variantB.ok &&
                      (variantB.error === 'exceedsVisitors' ||
                        variantB.error === 'invalidConversions')
                        ? 'border-[var(--pt-danger)]'
                        : ''
                    }`}
                  />
                </ToolField>
              </div>
              {errorB && (
                <div
                  role="alert"
                  className="mt-2 flex items-start gap-1.5 text-xs font-medium text-[var(--pt-danger)]"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{errorB}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <ToolField label={copy.alphaLabel}>
                <ToolSelect value={alpha} onChange={(e) => setAlpha(Number(e.target.value))}>
                  <option value={0.1}>0.10 (90% Conf.)</option>
                  <option value={0.05}>0.05 (95% Conf.)</option>
                  <option value={0.01}>0.01 (99% Conf.)</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.tailedLabel}>
                <ToolSelect
                  value={twoTailed ? 'two' : 'one'}
                  onChange={(e) => setTwoTailed(e.target.value === 'two')}
                >
                  <option value="two">{copy.twoTailed}</option>
                  <option value="one">{copy.oneTailed}</option>
                </ToolSelect>
              </ToolField>
            </div>
          </div>

          {/* Normal Distribution Chart + CI */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-7">
            <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="pt-label">{copy.chartTitle}</span>
                <div className="flex items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#10A8CB]" /> A (
                    {variantA.ok ? `${(variantA.rate * 100).toFixed(2)}%` : '—'})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F5326F]" /> B (
                    {variantB.ok ? `${(variantB.rate * 100).toFixed(2)}%` : '—'})
                  </span>
                </div>
              </div>

              {curveSvg ? (
                <svg
                  viewBox={`0 0 ${curveSvg.W} ${curveSvg.H}`}
                  className="h-44 w-full overflow-visible"
                >
                  <path d={curveSvg.curveA.fill} fill="rgba(16, 168, 203, 0.22)" />
                  <path d={curveSvg.curveB.fill} fill="rgba(245, 50, 111, 0.22)" />
                  <path d={curveSvg.curveA.line} fill="none" stroke="#10A8CB" strokeWidth="2.2" />
                  <path d={curveSvg.curveB.line} fill="none" stroke="#F5326F" strokeWidth="2.2" />
                  <line
                    x1={curveSvg.xA}
                    y1={curveSvg.padT}
                    x2={curveSvg.xA}
                    y2={curveSvg.padT + curveSvg.plotH}
                    stroke="#10A8CB"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                  <line
                    x1={curveSvg.xB}
                    y1={curveSvg.padT}
                    x2={curveSvg.xB}
                    y2={curveSvg.padT + curveSvg.plotH}
                    stroke="#F5326F"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                  <text
                    x={16}
                    y={curveSvg.H - 6}
                    fill="currentColor"
                    opacity="0.6"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {(curveSvg.minX * 100).toFixed(2)}%
                  </text>
                  <text
                    x={curveSvg.W - 58}
                    y={curveSvg.H - 6}
                    fill="currentColor"
                    opacity="0.6"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {(curveSvg.maxX * 100).toFixed(2)}%
                  </text>
                </svg>
              ) : (
                <div className="flex h-44 flex-col items-center justify-center gap-2 text-center text-xs text-[var(--pt-ink-muted)]">
                  <AlertTriangle className="h-5 w-5 text-[var(--pt-danger)]" />
                  <span className="max-w-xs">{copy.chartInvalidHint}</span>
                </div>
              )}
            </div>

            <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="pt-label">
                  {Math.round((1 - alpha) * 100)}% {copy.ciLabel}
                </span>
                <span className="pt-mono font-bold text-[var(--pt-ink)]">
                  {analysis
                    ? `[${analysis.ciLow >= 0 ? '+' : ''}${(analysis.ciLow * 100).toFixed(2)}%, ${analysis.ciHigh >= 0 ? '+' : ''}${(analysis.ciHigh * 100).toFixed(2)}%]`
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Pre-Experiment Sample Size Planner */}
      <ToolPanel eyebrow={copy.plannerEyebrow} title={copy.plannerTitle}>
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.baselineLabel}>
                <ToolInput
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={95}
                  value={baselinePct}
                  onChange={(e) => setBaselinePct(Math.max(0.1, Number(e.target.value) || 1))}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
              <ToolField label={copy.mdeLabel}>
                <ToolInput
                  type="number"
                  step="1"
                  min={1}
                  max={200}
                  value={mdePct}
                  onChange={(e) => setMdePct(Math.max(1, Number(e.target.value) || 5))}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.powerTargetLabel}>
                <ToolSelect
                  value={targetPower}
                  onChange={(e) => setTargetPower(Number(e.target.value))}
                >
                  <option value={0.8}>80% (Standard)</option>
                  <option value={0.9}>90% (High)</option>
                  <option value={0.95}>95% (Strict)</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.dailyTrafficLabel}>
                <ToolInput
                  type="number"
                  min={10}
                  step={100}
                  value={dailyTraffic}
                  onChange={(e) => setDailyTraffic(Math.max(10, Number(e.target.value) || 100))}
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <StatTile label={copy.perVariantStat} value={planner.perVariant.toLocaleString()} />
              <StatTile label={copy.totalSampleStat} value={planner.total.toLocaleString()} />
              <StatTile label={copy.estDaysStat} value={`${planner.days} ${copy.daysUnit}`} />
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="mb-2 pt-label">{copy.mdeTableTitle}</div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--pt-border)] text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                    <th className="py-2 pr-3">{copy.colMde}</th>
                    <th className="py-2 pr-3">{copy.colTargetCr}</th>
                    <th className="py-2 pr-3">{copy.colPerVar}</th>
                    <th className="py-2 text-right">{copy.colDays}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono">
                  {planner.sensitivity.map((row) => (
                    <tr
                      key={row.mde}
                      onClick={() => setMdePct(row.mde)}
                      className={`cursor-pointer hover:bg-[var(--pt-surface-alt)] ${
                        row.mde === mdePct ? 'bg-[var(--pt-accent-soft)] font-bold' : ''
                      }`}
                    >
                      <td className="py-2 pr-3 text-[var(--pt-accent)]">+{row.mde}%</td>
                      <td className="py-2 pr-3 text-[var(--pt-ink-soft)]">
                        {row.targetCr.toFixed(2)}%
                      </td>
                      <td className="py-2 pr-3 text-[var(--pt-ink)]">
                        {row.perVariant.toLocaleString()}
                      </td>
                      <td className="py-2 text-right text-[var(--pt-ink)]">
                        {row.days} {copy.daysUnit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
