import { BarChart3, Download, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface StatsSummary {
  n: number
  sum: number
  mean: number
  median: number
  modes: number[]
  modeFreq: number
  min: number
  max: number
  range: number
  q1: number
  q3: number
  iqr: number
  p10: number
  p90: number
  p95: number
  p99: number
  varianceSample: number
  variancePop: number
  stdSample: number
  stdPop: number
  cv: number | null
  skewness: number | null
  kurtosis: number | null
  lowerFence: number
  upperFence: number
  whiskerLow: number
  whiskerHigh: number
  outliers: number[]
  sorted: number[]
}

const SAMPLE_DATASETS: Array<{
  id: string
  label: Record<LocaleId, string>
  values: string
}> = [
  {
    id: 'latency',
    label: {
      en: 'API Latency (ms)',
      'zh-CN': 'API 响应耗时 (ms)',
      ja: 'API レイテンシ (ms)',
    },
    values:
      '42, 48, 51, 53, 55, 57, 58, 60, 61, 63, 64, 66, 68, 70, 72, 74, 79, 83, 88, 95, 112, 134, 185, 240',
  },
  {
    id: 'scores',
    label: {
      en: 'Exam Scores',
      'zh-CN': '考试成绩分布',
      ja: 'テスト点数分布',
    },
    values:
      '58, 64, 67, 70, 72, 74, 75, 76, 77, 78, 78, 80, 81, 82, 83, 84, 85, 86, 88, 90, 91, 93, 95, 98, 41',
  },
  {
    id: 'sales',
    label: {
      en: 'Daily Orders',
      'zh-CN': '日订单量统计',
      ja: '日次注文件数',
    },
    values:
      '120, 132, 128, 145, 139, 151, 148, 162, 155, 149, 171, 166, 158, 142, 136, 180, 175, 169, 194, 210, 164, 153',
  },
  {
    id: 'bimodal',
    label: {
      en: 'Bimodal Sample',
      'zh-CN': '双峰分布样本',
      ja: '二峰性サンプル',
    },
    values:
      '12, 14, 15, 16, 16, 17, 18, 19, 20, 21, 22, 30, 48, 50, 52, 53, 54, 54, 55, 56, 58, 59, 61',
  },
]

function parseNumbers(raw: string): number[] {
  const matches = raw.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)
  if (!matches) return []
  return matches.map(Number).filter((v) => Number.isFinite(v))
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  if (sorted.length === 1) return sorted[0]
  const pos = (sorted.length - 1) * p
  const base = Math.floor(pos)
  const rest = pos - base
  const next = sorted[base + 1]
  if (next === undefined || next === sorted[base]) return sorted[base]
  const diff = next - sorted[base]
  return Number.isFinite(diff)
    ? sorted[base] + rest * diff
    : (1 - rest) * sorted[base] + rest * next
}

function computeStats(values: number[]): StatsSummary | null {
  const n = values.length
  if (n === 0) return null

  const sorted = [...values].sort((a, b) => a - b)
  const sum = sorted.reduce((acc, v) => acc + v, 0)
  const mean = sum / n
  const median = quantile(sorted, 0.5)
  const q1 = quantile(sorted, 0.25)
  const q3 = quantile(sorted, 0.75)
  const iqr = q3 - q1

  const freqMap = new Map<number, number>()
  let maxFreq = 0
  for (const v of sorted) {
    const f = (freqMap.get(v) ?? 0) + 1
    freqMap.set(v, f)
    if (f > maxFreq) maxFreq = f
  }
  const modes =
    maxFreq > 1
      ? Array.from(freqMap.entries())
          .filter(([, f]) => f === maxFreq)
          .map(([v]) => v)
      : []

  let m2 = 0
  let m3 = 0
  let m4 = 0
  for (const v of sorted) {
    const d = v - mean
    const d2 = d * d
    m2 += d2
    m3 += d2 * d
    m4 += d2 * d2
  }
  const variancePop = m2 / n
  const varianceSample = n > 1 ? m2 / (n - 1) : 0
  const stdPop = Math.sqrt(variancePop)
  const stdSample = Math.sqrt(varianceSample)
  const cv = mean !== 0 ? (stdSample / Math.abs(mean)) * 100 : null

  const skewness = stdPop > 0 && n >= 3 ? m3 / n / stdPop ** 3 : null
  const kurtosis = stdPop > 0 && n >= 4 ? m4 / n / stdPop ** 4 - 3 : null

  const lowerFence = q1 - 1.5 * iqr
  const upperFence = q3 + 1.5 * iqr
  const outliers = sorted.filter((v) => v < lowerFence || v > upperFence)
  const inliers = sorted.filter((v) => v >= lowerFence && v <= upperFence)
  const whiskerLow = inliers.length > 0 ? inliers[0] : sorted[0]
  const whiskerHigh = inliers.length > 0 ? inliers[inliers.length - 1] : sorted[n - 1]

  return {
    n,
    sum,
    mean,
    median,
    modes,
    modeFreq: maxFreq,
    min: sorted[0],
    max: sorted[n - 1],
    range: sorted[n - 1] - sorted[0],
    q1,
    q3,
    iqr,
    p10: quantile(sorted, 0.1),
    p90: quantile(sorted, 0.9),
    p95: quantile(sorted, 0.95),
    p99: quantile(sorted, 0.99),
    varianceSample,
    variancePop,
    stdSample,
    stdPop,
    cv,
    skewness,
    kurtosis,
    lowerFence,
    upperFence,
    whiskerLow,
    whiskerHigh,
    outliers,
    sorted,
  }
}

function fmt(n: number | null | undefined, digits = 4): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return Number(n.toFixed(digits)).toLocaleString(undefined, { maximumFractionDigits: digits })
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    inputPlaceholder: string
    samplesLabel: string
    clearBtn: string
    statCount: string
    statMean: string
    statMedian: string
    statStd: string
    chartTitle: string
    binsLabel: string
    autoBins: string
    downloadPng: string
    boxPlotTitle: string
    metricsTitle: string
    outliersTitle: string
    noOutliers: string
    reportTitle: string
    noData: string
    labelSum: string
    labelMinMax: string
    labelRange: string
    labelMode: string
    labelNoMode: string
    labelQ1Q3: string
    labelIqr: string
    labelP90P95: string
    labelP99: string
    labelVarSample: string
    labelStdPop: string
    labelCv: string
    labelSkew: string
    labelKurt: string
    labelFences: string
  }
> = {
  en: {
    inputTitle: 'Dataset Input (CSV, Lines, Spaces, or Mixed Numbers)',
    inputPlaceholder: 'Paste numbers separated by commas, tabs, spaces, or newlines...',
    samplesLabel: 'Sample Datasets',
    clearBtn: 'Clear',
    statCount: 'Sample Size (N)',
    statMean: 'Mean (Average)',
    statMedian: 'Median (P50)',
    statStd: 'Sample Std Dev (s)',
    chartTitle: 'Frequency Histogram & Box Plot',
    binsLabel: 'Histogram Bins',
    autoBins: 'Auto (Sturges)',
    downloadPng: 'Export Chart PNG',
    boxPlotTitle: 'Box-and-Whisker Plot (Tukey 1.5×IQR)',
    metricsTitle: 'Complete Statistical Breakdown',
    outliersTitle: 'Detected Outliers (Outside 1.5×IQR)',
    noOutliers: 'No Tukey outliers detected.',
    reportTitle: 'Markdown & JSON Summary Export',
    noData: 'Enter at least 1 numeric value to compute descriptive statistics.',
    labelSum: 'Sum (Σx)',
    labelMinMax: 'Min / Max',
    labelRange: 'Range',
    labelMode: 'Mode(s)',
    labelNoMode: 'None (all unique)',
    labelQ1Q3: 'Q1 (25%) / Q3 (75%)',
    labelIqr: 'Interquartile Range (IQR)',
    labelP90P95: 'P90 / P95',
    labelP99: 'P10 / P99',
    labelVarSample: 'Sample Variance (s²)',
    labelStdPop: 'Population Std Dev (σ)',
    labelCv: 'Coeff. of Variation (CV)',
    labelSkew: 'Skewness',
    labelKurt: 'Excess Kurtosis',
    labelFences: 'Tukey Fences (Low / High)',
  },
  'zh-CN': {
    inputTitle: '输入数值序列（支持逗号 / 换行 / 空格 / 表格列粘贴）',
    inputPlaceholder: '直接粘贴一列数字，支持逗号、制表符、空格或换行分隔...',
    samplesLabel: '示例数据集',
    clearBtn: '清空',
    statCount: '样本量 (N)',
    statMean: '算术均值 (Mean)',
    statMedian: '中位数 (P50)',
    statStd: '样本标准差 (s)',
    chartTitle: '频率分布直方图与箱线图',
    binsLabel: '直方图分箱数',
    autoBins: '自动 (Sturges)',
    downloadPng: '导出高清图表 PNG',
    boxPlotTitle: '箱线图 (Tukey 1.5×IQR 离群值检测)',
    metricsTitle: '完整描述性统计指标表',
    outliersTitle: '异常离群值检测（超出 1.5×IQR 围栏）',
    noOutliers: '未检测到超出 Tukey 围栏的离群异常值。',
    reportTitle: 'Markdown 统计摘要导出',
    noData: '请输入至少 1 个有效数字以开始统计分析。',
    labelSum: '总和 (Σx)',
    labelMinMax: '最小值 / 最大值',
    labelRange: '极差 (Range)',
    labelMode: '众数 (Mode)',
    labelNoMode: '无重复众数',
    labelQ1Q3: '四分位数 Q1 / Q3',
    labelIqr: '四分位距 (IQR)',
    labelP90P95: 'P90 / P95 分位',
    labelP99: 'P10 / P99 分位',
    labelVarSample: '样本方差 (s²)',
    labelStdPop: '总体标准差 (σ)',
    labelCv: '变异系数 (CV)',
    labelSkew: '偏度 (Skewness)',
    labelKurt: '超额峰度 (Kurtosis)',
    labelFences: 'Tukey 正常区间上下限',
  },
  ja: {
    inputTitle: '数値データ入力（CSV・改行・空白・表の列ペースト対応）',
    inputPlaceholder: 'カンマ・タブ・スペース・改行区切りで数値を貼り付けてください...',
    samplesLabel: 'サンプルデータ',
    clearBtn: 'クリア',
    statCount: 'サンプル数 (N)',
    statMean: '平均値 (Mean)',
    statMedian: '中央値 (P50)',
    statStd: '標本標準偏差 (s)',
    chartTitle: 'ヒストグラム＆箱ひげ図',
    binsLabel: '階級数 (Bins)',
    autoBins: '自動 (Sturges)',
    downloadPng: 'PNG 画像を保存',
    boxPlotTitle: '箱ひげ図 (Tukey 1.5×IQR)',
    metricsTitle: '記述統計サマリー一覧',
    outliersTitle: '外れ値検出 (1.5×IQR 範囲外)',
    noOutliers: '外れ値は検出されませんでした。',
    reportTitle: 'Markdown 統計レポート出力',
    noData: '統計を計算するには 1 つ以上の数値を入力してください。',
    labelSum: '合計 (Σx)',
    labelMinMax: '最小 / 最大',
    labelRange: '範囲 (Range)',
    labelMode: '最頻値 (Mode)',
    labelNoMode: 'なし（全て一意）',
    labelQ1Q3: '第1 / 第3 四分位数',
    labelIqr: '四分位範囲 (IQR)',
    labelP90P95: 'P90 / P95',
    labelP99: 'P10 / P99',
    labelVarSample: '標本分散 (s²)',
    labelStdPop: '母標準偏差 (σ)',
    labelCv: '変動係数 (CV)',
    labelSkew: '歪度 (Skewness)',
    labelKurt: '尖度 (Excess Kurtosis)',
    labelFences: 'Tukey フェンス (下限/上限)',
  },
}

export function StatisticsDescriptiveCalcTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const [rawInput, setRawInput] = useState('')
  const [manualBins, setManualBins] = useState<number>(0) // 0 = auto Sturges

  const values = useMemo(() => parseNumbers(rawInput), [rawInput])
  const stats = useMemo(() => computeStats(values), [values])

  const histogram = useMemo(() => {
    if (!stats) return { bins: [], maxCount: 0, binCount: 0 }
    const autoCount = Math.max(3, Math.min(20, Math.ceil(Math.log2(stats.n) + 1)))
    const binCount = manualBins > 0 ? manualBins : autoCount
    const span = stats.max - stats.min
    const singleBin = {
      bins: [{ start: stats.min, end: stats.max, count: stats.n }],
      maxCount: stats.n,
      binCount: 1,
    }
    if (span === 0 || binCount <= 1) {
      return singleBin
    }

    const useHalfScale = !Number.isFinite(span)
    const halfSpan = useHalfScale ? stats.max / 2 - stats.min / 2 : 0
    const step = useHalfScale ? (halfSpan / binCount) * 2 : span / binCount
    if (!Number.isFinite(step) || step <= 0 || (useHalfScale && (!Number.isFinite(halfSpan) || halfSpan <= 0))) {
      return singleBin
    }

    const halfStep = useHalfScale ? halfSpan / binCount : 0
    const bins = Array.from({ length: binCount }, (_, i) => ({
      start: useHalfScale ? (stats.min / 2 + i * halfStep) * 2 : stats.min + i * step,
      end: useHalfScale ? (stats.min / 2 + (i + 1) * halfStep) * 2 : stats.min + (i + 1) * step,
      count: 0,
    }))
    for (const v of stats.sorted) {
      const rawIdx = useHalfScale
        ? Math.floor(((v / 2 - stats.min / 2) / halfSpan) * binCount)
        : Math.floor((v - stats.min) / step)
      const idx = Number.isFinite(rawIdx) ? Math.max(0, Math.min(binCount - 1, rawIdx)) : binCount - 1
      bins[idx].count++
    }
    const maxCount = Math.max(...bins.map((b) => b.count), 1)
    return { bins, maxCount, binCount }
  }, [stats, manualBins])

  const markdownReport = useMemo(() => {
    if (!stats) return ''
    return [
      '| Metric | Value |',
      '| :--- | ---: |',
      `| Count (N) | ${stats.n} |`,
      `| Sum | ${fmt(stats.sum)} |`,
      `| Mean | ${fmt(stats.mean)} |`,
      `| Median (P50) | ${fmt(stats.median)} |`,
      `| Sample Std Dev (s) | ${fmt(stats.stdSample)} |`,
      `| Population Std Dev (σ) | ${fmt(stats.stdPop)} |`,
      `| Min / Max | ${fmt(stats.min)} / ${fmt(stats.max)} |`,
      `| Q1 / Q3 (IQR) | ${fmt(stats.q1)} / ${fmt(stats.q3)} (${fmt(stats.iqr)}) |`,
      `| P90 / P95 / P99 | ${fmt(stats.p90)} / ${fmt(stats.p95)} / ${fmt(stats.p99)} |`,
      `| Skewness / Kurtosis | ${fmt(stats.skewness, 3)} / ${fmt(stats.kurtosis, 3)} |`,
      `| Outliers (1.5×IQR) | ${stats.outliers.length > 0 ? stats.outliers.map((o) => fmt(o)).join(', ') : 'None'} |`,
    ].join('\n')
  }, [stats])

  const handleDownloadPng = () => {
    const svgEl = svgRef.current
    if (!svgEl) return
    const serializer = new XMLSerializer()
    const clone = svgEl.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', '1400')
    clone.setAttribute('height', '680')
    const svgStr = serializer.serializeToString(clone)
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = 1400
      canvas.height = 680
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#121214'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        canvas.toBlob((png) => {
          if (!png) return
          const a = document.createElement('a')
          const dlUrl = URL.createObjectURL(png)
          a.href = dlUrl
          a.download = 'descriptive-statistics-chart.png'
          document.body.appendChild(a)
          a.click()
          a.remove()
          setTimeout(() => URL.revokeObjectURL(dlUrl), 1000)
        }, 'image/png')
      }
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  // Coordinate helper for SVG Box Plot (x from 60 to 660)
  const mapX = (val: number): number => {
    if (!stats || !Number.isFinite(val) || stats.max === stats.min) return 360
    const span = stats.max - stats.min
    const ratio = Number.isFinite(span)
      ? (val - stats.min) / span
      : (val / 2 - stats.min / 2) / (stats.max / 2 - stats.min / 2)
    if (!Number.isFinite(ratio)) return 360
    return 60 + Math.max(0, Math.min(1, ratio)) * 600
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={copy.statCount} value={stats ? stats.n : 0} />
        <StatTile label={copy.statMean} value={stats ? fmt(stats.mean, 3) : '—'} />
        <StatTile label={copy.statMedian} value={stats ? fmt(stats.median, 3) : '—'} />
        <StatTile label={copy.statStd} value={stats ? fmt(stats.stdSample, 3) : '—'} />
      </div>

      <ToolPanel
        title={copy.inputTitle}
        actions={
          rawInput ? (
            <ToolButton variant="ghost" size="sm" onClick={() => setRawInput('')}>
              <Trash2 className="h-3.5 w-3.5" />
              {copy.clearBtn}
            </ToolButton>
          ) : undefined
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-[var(--pt-ink-muted)]">
              {copy.samplesLabel}:
            </span>
            {SAMPLE_DATASETS.map((ds) => (
              <ToolButton
                key={ds.id}
                variant="secondary"
                size="sm"
                onClick={() => setRawInput(ds.values)}
              >
                <Sparkles className="h-3 w-3" />
                {ds.label[locale]}
              </ToolButton>
            ))}
          </div>

          <ToolTextarea
            rows={4}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={SAMPLE_DATASETS[0].values}
            className="pt-mono text-xs"
          />
        </div>
      </ToolPanel>

      {!stats ? (
        <ToolPanel>
          <div className="py-8 text-center text-xs text-[var(--pt-ink-muted)]">{copy.noData}</div>
        </ToolPanel>
      ) : (
        <>
          <ToolPanel
            title={copy.chartTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="secondary" size="sm" onClick={handleDownloadPng}>
                  <Download className="h-3.5 w-3.5" />
                  {copy.downloadPng}
                </ToolButton>
              </div>
            }
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <ToolField
                label={`${copy.binsLabel}: ${manualBins === 0 ? `${copy.autoBins} (${histogram.binCount})` : manualBins}`}
                className="w-64"
              >
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={manualBins}
                  onChange={(e) => setManualBins(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <div className="flex flex-wrap gap-2 text-xs text-[var(--pt-ink-muted)]">
                <span className="inline-flex items-center gap-1">
                  <BarChart3 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  Mean: {fmt(stats.mean, 2)}
                </span>
                <span>Median: {fmt(stats.median, 2)}</span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-dark)] p-3">
              <svg
                ref={svgRef}
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 700 340"
                className="mx-auto w-full max-w-[700px]"
              >
                {/* Histogram region: y 24..210 */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = 210 - ratio * 176
                  const val = Math.round(histogram.maxCount * ratio)
                  return (
                    <g key={ratio}>
                      <line
                        x1={60}
                        y1={y}
                        x2={660}
                        y2={y}
                        stroke="rgba(255,255,255,0.12)"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={52}
                        y={y + 4}
                        textAnchor="end"
                        fill="rgba(255,255,255,0.55)"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {val}
                      </text>
                    </g>
                  )
                })}

                {histogram.bins.map((bin, idx) => {
                  const barW = 600 / histogram.bins.length
                  const x = 60 + idx * barW + 2
                  const h = (bin.count / histogram.maxCount) * 176
                  const y = 210 - h
                  return (
                    <g key={idx}>
                      <rect
                        x={x}
                        y={y}
                        width={Math.max(4, barW - 4)}
                        height={Math.max(0, h)}
                        rx={3}
                        fill="#f5326f"
                        fillOpacity={0.82}
                      />
                      {bin.count > 0 && barW >= 26 && (
                        <text
                          x={x + (barW - 4) / 2}
                          y={y - 4}
                          textAnchor="middle"
                          fill="#f5f5f7"
                          fontSize="10"
                          fontFamily="monospace"
                        >
                          {bin.count}
                        </text>
                      )}
                    </g>
                  )
                })}

                {/* Mean vertical dashed marker */}
                <line
                  x1={mapX(stats.mean)}
                  y1={24}
                  x2={mapX(stats.mean)}
                  y2={214}
                  stroke="#b8e62d"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                />
                <text
                  x={Math.min(640, Math.max(80, mapX(stats.mean)))}
                  y={16}
                  textAnchor="middle"
                  fill="#b8e62d"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  μ={fmt(stats.mean, 2)}
                </text>

                {/* X-axis ticks */}
                <line x1={60} y1={210} x2={660} y2={210} stroke="rgba(255,255,255,0.3)" />
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const span = stats.max - stats.min
                  const v = Number.isFinite(span)
                    ? stats.min + span * t
                    : stats.min * (1 - t) + stats.max * t
                  const x = 60 + t * 600
                  return (
                    <text
                      key={t}
                      x={x}
                      y={226}
                      textAnchor="middle"
                      fill="rgba(255,255,255,0.65)"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {fmt(v, 2)}
                    </text>
                  )
                })}

                {/* Box Plot region: y 260..320 */}
                <text
                  x={60}
                  y={254}
                  fill="rgba(255,255,255,0.65)"
                  fontSize="10"
                  fontFamily="sans-serif"
                >
                  {copy.boxPlotTitle}
                </text>

                {/* Whiskers */}
                <line
                  x1={mapX(stats.whiskerLow)}
                  y1={288}
                  x2={mapX(stats.whiskerHigh)}
                  y2={288}
                  stroke="#10a8cb"
                  strokeWidth={2}
                />
                <line
                  x1={mapX(stats.whiskerLow)}
                  y1={276}
                  x2={mapX(stats.whiskerLow)}
                  y2={300}
                  stroke="#10a8cb"
                  strokeWidth={2}
                />
                <line
                  x1={mapX(stats.whiskerHigh)}
                  y1={276}
                  x2={mapX(stats.whiskerHigh)}
                  y2={300}
                  stroke="#10a8cb"
                  strokeWidth={2}
                />

                {/* IQR Box */}
                <rect
                  x={mapX(stats.q1)}
                  y={270}
                  width={Math.max(4, mapX(stats.q3) - mapX(stats.q1))}
                  height={36}
                  rx={4}
                  fill="#8457ea"
                  fillOpacity={0.55}
                  stroke="#8457ea"
                  strokeWidth={2}
                />

                {/* Median line */}
                <line
                  x1={mapX(stats.median)}
                  y1={268}
                  x2={mapX(stats.median)}
                  y2={308}
                  stroke="#f5e648"
                  strokeWidth={3}
                />

                {/* Outlier dots */}
                {stats.outliers.map((out, idx) => (
                  <circle
                    key={idx}
                    cx={mapX(out)}
                    cy={288}
                    r={4.5}
                    fill="#ff473c"
                    stroke="#ffffff"
                    strokeWidth={1.2}
                  />
                ))}

                {/* Q1 / Med / Q3 labels */}
                <text
                  x={mapX(stats.q1)}
                  y={324}
                  textAnchor="middle"
                  fill="rgba(255,255,255,0.7)"
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  Q1:{fmt(stats.q1, 1)}
                </text>
                <text
                  x={mapX(stats.median)}
                  y={324}
                  textAnchor="middle"
                  fill="#f5e648"
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  Med:{fmt(stats.median, 1)}
                </text>
                <text
                  x={mapX(stats.q3)}
                  y={324}
                  textAnchor="middle"
                  fill="rgba(255,255,255,0.7)"
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  Q3:{fmt(stats.q3, 1)}
                </text>
              </svg>
            </div>
          </ToolPanel>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel title={copy.metricsTitle}>
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                {[
                  [copy.labelSum, fmt(stats.sum)],
                  [copy.labelMinMax, `${fmt(stats.min)} / ${fmt(stats.max)}`],
                  [copy.labelRange, fmt(stats.range)],
                  [
                    copy.labelMode,
                    stats.modes.length > 0
                      ? `${stats.modes.slice(0, 4).map((m) => fmt(m)).join(', ')} (×${stats.modeFreq})`
                      : copy.labelNoMode,
                  ],
                  [copy.labelQ1Q3, `${fmt(stats.q1)} / ${fmt(stats.q3)}`],
                  [copy.labelIqr, fmt(stats.iqr)],
                  [copy.labelP90P95, `${fmt(stats.p90)} / ${fmt(stats.p95)}`],
                  [copy.labelP99, `${fmt(stats.p10)} / ${fmt(stats.p99)}`],
                  [copy.labelVarSample, fmt(stats.varianceSample)],
                  [copy.labelStdPop, fmt(stats.stdPop)],
                  [copy.labelCv, stats.cv !== null ? `${fmt(stats.cv, 2)}%` : '—'],
                  [copy.labelSkew, fmt(stats.skewness, 4)],
                  [copy.labelKurt, fmt(stats.kurtosis, 4)],
                  [copy.labelFences, `${fmt(stats.lowerFence, 2)} .. ${fmt(stats.upperFence, 2)}`],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[var(--pt-surface-alt)] px-3 py-2"
                  >
                    <span className="text-[var(--pt-ink-muted)]">{label}</span>
                    <span className="pt-mono font-semibold text-[var(--pt-ink)]">{val}</span>
                  </div>
                ))}
              </div>
            </ToolPanel>

            <div className="space-y-4">
              <ToolPanel title={copy.outliersTitle}>
                {stats.outliers.length === 0 ? (
                  <div className="text-xs text-[var(--pt-success)]">{copy.noOutliers}</div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {stats.outliers.map((o, idx) => (
                      <ToolBadge key={idx} tone="accent">
                        {fmt(o)}
                      </ToolBadge>
                    ))}
                  </div>
                )}
              </ToolPanel>

              <ToolPanel
                title={copy.reportTitle}
                actions={<CopyButton value={markdownReport} />}
              >
                <CodeOutput value={markdownReport} className="max-h-[220px]" />
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
