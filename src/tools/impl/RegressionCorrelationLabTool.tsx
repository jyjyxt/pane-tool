import {
  Activity,
  Calculator,
  Download,
  Sparkles,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ModelKind = 'linear' | 'quadratic' | 'cubic' | 'exponential' | 'logarithmic' | 'power'

interface DataPoint {
  index: number
  x: number
  y: number
}

interface FittedModel {
  kind: ModelKind
  valid: boolean
  reason?: string
  formula: string
  r2: number
  adjR2: number
  rmse: number
  mae: number
  predict: (x: number) => number
  residuals: number[]
}

const PRESETS: Record<string, { raw: string }> = {
  revenue: {
    raw: `AdSpend_kUSD, Revenue_kUSD
2.0, 18.4
3.5, 26.2
5.0, 34.8
6.5, 41.5
8.0, 52.0
9.5, 58.6
11.0, 68.1
13.0, 79.4
15.0, 88.9
17.5, 102.5
20.0, 114.8`,
  },
  latency: {
    raw: `QPS, P99_Latency_ms
100, 14.2
250, 17.5
400, 23.1
550, 31.4
700, 44.0
850, 61.8
1000, 84.5
1150, 114.2
1300, 152.0
1450, 198.4`,
  },
  growth: {
    raw: `Month, ActiveUsers
1, 120
2, 168
3, 245
4, 340
5, 495
6, 710
7, 1030
8, 1490
9, 2120
10, 3080`,
  },
  diminishing: {
    raw: `CacheMB, HitRatePct
16, 48.2
32, 58.6
64, 67.4
128, 75.8
256, 82.9
512, 88.7
1024, 93.1
2048, 96.4`,
  },
}

function fmtNum(v: number, digits = 4): string {
  if (!Number.isFinite(v)) return '—'
  if (Math.abs(v) >= 10000 || (Math.abs(v) > 0 && Math.abs(v) < 0.001)) {
    return v.toExponential(3)
  }
  return Number(v.toFixed(digits)).toString()
}

function parseXYInput(raw: string): { xLabel: string; yLabel: string; points: DataPoint[] } {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  let xLabel = 'X'
  let yLabel = 'Y'
  const points: DataPoint[] = []

  lines.forEach((line, idx) => {
    const tokens = line.split(/[\t,;]+|\s+/).filter(Boolean)
    if (tokens.length < 2) return
    const x = Number(tokens[0])
    const y = Number(tokens[1])
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      if (idx === 0 && points.length === 0) {
        xLabel = tokens[0]
        yLabel = tokens[1]
      }
      return
    }
    points.push({ index: points.length + 1, x, y })
  })

  return { xLabel, yLabel, points }
}

function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = A.length
  const M = A.map((row, i) => [...row, b[i]])

  for (let col = 0; col < n; col++) {
    let pivotRow = col
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) pivotRow = r
    }
    if (Math.abs(M[pivotRow][col]) < 1e-12) return null
    if (pivotRow !== col) {
      const tmp = M[col]
      M[col] = M[pivotRow]
      M[pivotRow] = tmp
    }

    const pivot = M[col][col]
    for (let j = col; j <= n; j++) M[col][j] /= pivot
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const factor = M[r][col]
      for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j]
    }
  }

  return M.map((row) => row[n])
}

function fitPolynomial(points: DataPoint[], degree: number): number[] | null {
  if (points.length <= degree) return null
  const m = degree + 1
  const A: number[][] = Array.from({ length: m }, () => Array(m).fill(0))
  const b: number[] = Array(m).fill(0)

  for (const p of points) {
    const xPows: number[] = [1]
    for (let k = 1; k <= degree * 2; k++) xPows.push(xPows[k - 1] * p.x)
    for (let r = 0; r < m; r++) {
      b[r] += p.y * xPows[r]
      for (let c = 0; c < m; c++) {
        A[r][c] += xPows[r + c]
      }
    }
  }

  return solveLinearSystem(A, b)
}

function evaluateModel(
  kind: ModelKind,
  points: DataPoint[],
  numParams: number,
  formula: string,
  predict: (x: number) => number,
): FittedModel {
  const n = points.length
  const yMean = points.reduce((s, p) => s + p.y, 0) / n
  let ssTot = 0
  let ssRes = 0
  let absErr = 0
  const residuals: number[] = []

  for (const p of points) {
    const yHat = predict(p.x)
    const err = p.y - yHat
    residuals.push(err)
    ssRes += err * err
    ssTot += (p.y - yMean) ** 2
    absErr += Math.abs(err)
  }

  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 1
  const adjR2 = n > numParams ? 1 - ((1 - r2) * (n - 1)) / (n - numParams) : r2
  const rmse = Math.sqrt(ssRes / n)
  const mae = absErr / n

  return {
    kind,
    valid: Number.isFinite(r2) && Number.isFinite(rmse),
    formula,
    r2,
    adjR2,
    rmse,
    mae,
    predict,
    residuals,
  }
}

function rankArray(values: number[]): number[] {
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v)
  const ranks = new Array<number>(values.length)
  let i = 0
  while (i < indexed.length) {
    let j = i
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++
    const avgRank = (i + j) / 2 + 1
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank
    i = j + 1
  }
  return ranks
}

function pearsonR(xs: number[], ys: number[]): number {
  const n = xs.length
  if (n < 2) return Number.NaN
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let num = 0
  let dx2 = 0
  let dy2 = 0
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx
    const dy = ys[i] - my
    num += dx * dy
    dx2 += dx * dx
    dy2 += dy * dy
  }
  if (dx2 === 0 || dy2 === 0) return Number.NaN
  return num / Math.sqrt(dx2 * dy2)
}

// Lanczos approximation for ln(Gamma(z))
function logGamma(z: number): number {
  const g = 7
  const p = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ]
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z)
  }
  const zm = z - 1
  let x = p[0]
  for (let i = 1; i < p.length; i++) {
    x += p[i] / (zm + i)
  }
  const t = zm + g + 0.5
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x)
}

// Continued fraction for regularized incomplete beta I_x(a, b) (Modified Lentz)
function betacf(a: number, b: number, x: number): number {
  const MAXIT = 200
  const EPS = 3e-12
  const FPMIN = 1e-300
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < FPMIN) d = FPMIN
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < EPS) break
  }
  return h
}

// Exact two-tailed p-value for Student's t via regularized incomplete beta I_{df/(df+t^2)}(df/2, 1/2)
function twoTailedPFromT(tStat: number, df: number): number {
  if (Number.isNaN(tStat) || df < 1) return Number.NaN
  if (!Number.isFinite(tStat)) return 0
  const absT = Math.abs(tStat)
  if (absT === 0) return 1
  if (df === 1) return Math.max(0, Math.min(1, (2 * Math.atan(1 / absT)) / Math.PI))
  if (df === 2) {
    const h = Math.hypot(absT, Math.SQRT2)
    return Math.max(0, Math.min(1, 2 / (h * (h + absT))))
  }
  const t2 = absT * absT
  if (!Number.isFinite(t2)) return 0
  const denom = df + t2
  const x = df / denom
  const oneMinusX = t2 / denom
  if (x <= 0) return 0
  if (oneMinusX <= 0) return 1
  const a = df / 2
  const b = 0.5
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(oneMinusX),
  )
  const p =
    x < (a + 1) / (a + b + 2)
      ? (bt * betacf(a, b, x)) / a
      : 1 - (bt * betacf(b, a, oneMinusX)) / b
  return Math.max(0, Math.min(1, p))
}

function fitAllModels(points: DataPoint[]): FittedModel[] {
  const out: FittedModel[] = []
  if (points.length < 2) return out

  // 1. Linear
  const lin = fitPolynomial(points, 1)
  if (lin) {
    const [b, a] = lin
    out.push(
      evaluateModel(
        'linear',
        points,
        2,
        `y = ${fmtNum(a)}x ${b >= 0 ? '+' : '-'} ${fmtNum(Math.abs(b))}`,
        (x) => a * x + b,
      ),
    )
  }

  // 2. Quadratic
  const quad = fitPolynomial(points, 2)
  if (quad) {
    const [c0, c1, c2] = quad
    out.push(
      evaluateModel(
        'quadratic',
        points,
        3,
        `y = ${fmtNum(c2)}x² ${c1 >= 0 ? '+' : '-'} ${fmtNum(Math.abs(c1))}x ${c0 >= 0 ? '+' : '-'} ${fmtNum(Math.abs(c0))}`,
        (x) => c2 * x * x + c1 * x + c0,
      ),
    )
  }

  // 3. Cubic
  const cub = fitPolynomial(points, 3)
  if (cub) {
    const [c0, c1, c2, c3] = cub
    out.push(
      evaluateModel(
        'cubic',
        points,
        4,
        `y = ${fmtNum(c3)}x³ ${c2 >= 0 ? '+' : '-'} ${fmtNum(Math.abs(c2))}x² ${c1 >= 0 ? '+' : '-'} ${fmtNum(Math.abs(c1))}x ${c0 >= 0 ? '+' : '-'} ${fmtNum(Math.abs(c0))}`,
        (x) => ((c3 * x + c2) * x + c1) * x + c0,
      ),
    )
  }

  // 4. Exponential: y = a * e^(b*x)
  if (points.every((p) => p.y > 0)) {
    const logPts = points.map((p) => ({ ...p, y: Math.log(p.y) }))
    const coeffs = fitPolynomial(logPts, 1)
    if (coeffs) {
      const a = Math.exp(coeffs[0])
      const b = coeffs[1]
      out.push(
        evaluateModel(
          'exponential',
          points,
          2,
          `y = ${fmtNum(a)} · e^(${fmtNum(b)}x)`,
          (x) => a * Math.exp(b * x),
        ),
      )
    }
  } else {
    out.push({
      kind: 'exponential',
      valid: false,
      reason: 'Requires all y > 0',
      formula: '—',
      r2: Number.NEGATIVE_INFINITY,
      adjR2: Number.NEGATIVE_INFINITY,
      rmse: Number.POSITIVE_INFINITY,
      mae: Number.POSITIVE_INFINITY,
      predict: () => Number.NaN,
      residuals: [],
    })
  }

  // 5. Logarithmic: y = a * ln(x) + b
  if (points.every((p) => p.x > 0)) {
    const logX = points.map((p) => ({ ...p, x: Math.log(p.x) }))
    const coeffs = fitPolynomial(logX, 1)
    if (coeffs) {
      const [b, a] = coeffs
      out.push(
        evaluateModel(
          'logarithmic',
          points,
          2,
          `y = ${fmtNum(a)}·ln(x) ${b >= 0 ? '+' : '-'} ${fmtNum(Math.abs(b))}`,
          (x) => (x > 0 ? a * Math.log(x) + b : Number.NaN),
        ),
      )
    }
  } else {
    out.push({
      kind: 'logarithmic',
      valid: false,
      reason: 'Requires all x > 0',
      formula: '—',
      r2: Number.NEGATIVE_INFINITY,
      adjR2: Number.NEGATIVE_INFINITY,
      rmse: Number.POSITIVE_INFINITY,
      mae: Number.POSITIVE_INFINITY,
      predict: () => Number.NaN,
      residuals: [],
    })
  }

  // 6. Power: y = a * x^b
  if (points.every((p) => p.x > 0 && p.y > 0)) {
    const logXY = points.map((p) => ({ ...p, x: Math.log(p.x), y: Math.log(p.y) }))
    const coeffs = fitPolynomial(logXY, 1)
    if (coeffs) {
      const a = Math.exp(coeffs[0])
      const b = coeffs[1]
      out.push(
        evaluateModel(
          'power',
          points,
          2,
          `y = ${fmtNum(a)} · x^(${fmtNum(b)})`,
          (x) => (x > 0 ? a * x ** b : Number.NaN),
        ),
      )
    }
  } else {
    out.push({
      kind: 'power',
      valid: false,
      reason: 'Requires x > 0 and y > 0',
      formula: '—',
      r2: Number.NEGATIVE_INFINITY,
      adjR2: Number.NEGATIVE_INFINITY,
      rmse: Number.POSITIVE_INFINITY,
      mae: Number.POSITIVE_INFINITY,
      predict: () => Number.NaN,
      residuals: [],
    })
  }

  return out
}

const MODEL_NAMES: Record<LocaleId, Record<ModelKind, string>> = {
  en: {
    linear: 'Linear',
    quadratic: 'Quadratic (2°)',
    cubic: 'Cubic (3°)',
    exponential: 'Exponential',
    logarithmic: 'Logarithmic',
    power: 'Power Law',
  },
  'zh-CN': {
    linear: '线性回归',
    quadratic: '二次多项式',
    cubic: '三次多项式',
    exponential: '指数拟合',
    logarithmic: '对数拟合',
    power: '幂函数拟合',
  },
  ja: {
    linear: '線形回帰',
    quadratic: '2次多項式',
    cubic: '3次多項式',
    exponential: '指数近似',
    logarithmic: '対数近似',
    power: '累乗近似',
  },
}

const COPY: Record<
  LocaleId,
  {
    dataTitle: string
    dataHint: string
    presetRevenue: string
    presetLatency: string
    presetGrowth: string
    presetDiminishing: string
    chartTitle: string
    showBand: string
    showResiduals: string
    downloadSvg: string
    downloadPng: string
    modelsTitle: string
    bestFit: string
    predictTitle: string
    predictInput: string
    predictedY: string
    predInterval: string
    residualsTitle: string
    outlierBadge: string
    statPearson: string
    statSpearman: string
    statR2: string
    statRmse: string
    needMorePoints: string
  }
> = {
  en: {
    dataTitle: 'XY Dataset Input (CSV / TSV / Pairs)',
    dataHint: 'Two numeric columns per line; optional first header line sets axis labels',
    presetRevenue: 'Ad Spend vs Revenue',
    presetLatency: 'QPS vs Latency',
    presetGrowth: 'Exponential Growth',
    presetDiminishing: 'Cache Hit Rate',
    chartTitle: 'Interactive Scatter Plot & Fitted Curve',
    showBand: '±1.96 RMSE Band',
    showResiduals: 'Residual Lines',
    downloadSvg: 'SVG',
    downloadPng: 'PNG',
    modelsTitle: 'Model Comparison & Automatic Ranking',
    bestFit: 'Best Fit',
    predictTitle: 'Live Forecast Calculator',
    predictInput: 'Enter X to predict Ŷ',
    predictedY: 'Predicted Ŷ',
    predInterval: 'Approx 95% Interval',
    residualsTitle: 'Residual & Outlier Table',
    outlierBadge: 'Outlier',
    statPearson: 'Pearson r',
    statSpearman: 'Spearman ρ',
    statR2: 'Active R²',
    statRmse: 'Active RMSE',
    needMorePoints: 'Enter at least 3 valid numeric (x, y) pairs to fit curves.',
  },
  'zh-CN': {
    dataTitle: 'XY 数据输入（CSV / TSV / 两列数值）',
    dataHint: '每行输入一对 x, y 数值；首行可写列名作为坐标轴标题',
    presetRevenue: '投放与营收（线性）',
    presetLatency: 'QPS 与延迟（二次）',
    presetGrowth: '用户增长（指数）',
    presetDiminishing: '缓存命中率（对数）',
    chartTitle: '交互式散点图与回归拟合曲线',
    showBand: '±1.96 RMSE 区间带',
    showResiduals: '显示残差连线',
    downloadSvg: '导出 SVG',
    downloadPng: '导出 PNG',
    modelsTitle: '6 种回归模型同屏对比与最优排名',
    bestFit: '最佳拟合',
    predictTitle: '实时预测计算器 (X → Ŷ)',
    predictInput: '输入任意 X 值预测 Ŷ',
    predictedY: '预测值 Ŷ',
    predInterval: '参考 95% 区间',
    residualsTitle: '逐点残差与异常值检查表',
    outlierBadge: '离群点',
    statPearson: '皮尔逊 r',
    statSpearman: '斯皮尔曼 ρ',
    statR2: '当前模型 R²',
    statRmse: '当前 RMSE',
    needMorePoints: '请至少输入 3 组有效的 (x, y) 数值对以进行回归拟合。',
  },
  ja: {
    dataTitle: 'XY データ入力（CSV / TSV / 数値ペア）',
    dataHint: '1行に x, y の2列を入力。先頭行が文字なら軸ラベルとして自動認識します',
    presetRevenue: '広告費 vs 売上（線形）',
    presetLatency: 'QPS vs 遅延（2次）',
    presetGrowth: 'ユーザー成長（指数）',
    presetDiminishing: 'キャッシュ率（対数）',
    chartTitle: '散布図＆近似曲線ビジュアライザ',
    showBand: '±1.96 RMSE 帯',
    showResiduals: '残差ライン表示',
    downloadSvg: 'SVG 保存',
    downloadPng: 'PNG 保存',
    modelsTitle: '6 モデル同時フィッティング比較',
    bestFit: '最適モデル',
    predictTitle: 'リアルタイム予測計算 (X → Ŷ)',
    predictInput: '予測したい X を入力',
    predictedY: '予測値 Ŷ',
    predInterval: '目安 95% 予測帯',
    residualsTitle: '残差テーブル＆外れ値チェック',
    outlierBadge: '外れ値',
    statPearson: 'ピアソン r',
    statSpearman: 'スピアマン ρ',
    statR2: '選択中 R²',
    statRmse: '選択中 RMSE',
    needMorePoints: '曲線フィットには3点以上の数値ペア (x, y) が必要です。',
  },
}

export function RegressionCorrelationLabTool() {
  const c = useLocalizedCopy(COPY)
  const modelNames = useLocalizedCopy(MODEL_NAMES)

  const [rawInput, setRawInput] = useState('')
  const [selectedKind, setSelectedKind] = useState<ModelKind>('linear')
  const [showBand, setShowBand] = useState(true)
  const [showResiduals, setShowResiduals] = useState(true)
  const [predictX, setPredictX] = useState('25')
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const { xLabel, yLabel, points } = useMemo(() => parseXYInput(rawInput), [rawInput])
  const models = useMemo(() => fitAllModels(points), [points])

  const bestModel = useMemo(() => {
    const valid = models.filter((m) => m.valid)
    if (valid.length === 0) return null
    return [...valid].sort((a, b) => b.adjR2 - a.adjR2)[0]
  }, [models])

  const activeModel = useMemo(() => {
    const picked = models.find((m) => m.kind === selectedKind && m.valid)
    return picked ?? bestModel
  }, [models, selectedKind, bestModel])

  const corrStats = useMemo(() => {
    if (points.length < 3) {
      return { r: Number.NaN, rho: Number.NaN, pVal: Number.NaN }
    }
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const r = pearsonR(xs, ys)
    const rho = pearsonR(rankArray(xs), rankArray(ys))
    const df = points.length - 2
    const tStat = Math.abs(r) >= 1 ? Number.POSITIVE_INFINITY : (r * Math.sqrt(df)) / Math.sqrt(1 - r * r)
    const pVal = twoTailedPFromT(tStat, df)
    return { r, rho, pVal }
  }, [points])

  const prediction = useMemo(() => {
    if (!activeModel) return null
    const xVal = Number(predictX)
    if (!Number.isFinite(xVal)) return null
    const yHat = activeModel.predict(xVal)
    if (!Number.isFinite(yHat)) return null
    const margin = 1.96 * activeModel.rmse
    return { xVal, yHat, low: yHat - margin, high: yHat + margin }
  }, [activeModel, predictX])

  // SVG Chart Geometry
  const chart = useMemo(() => {
    const W = 640
    const H = 360
    const padL = 56
    const padR = 24
    const padT = 22
    const padB = 42
    if (points.length < 2) return null

    let minX = Math.min(...points.map((p) => p.x))
    let maxX = Math.max(...points.map((p) => p.x))
    let minY = Math.min(...points.map((p) => p.y))
    let maxY = Math.max(...points.map((p) => p.y))
    if (minX === maxX) {
      minX -= 1
      maxX += 1
    }
    if (minY === maxY) {
      minY -= 1
      maxY += 1
    }
    const dx = (maxX - minX) * 0.08
    const dy = (maxY - minY) * 0.12
    minX -= dx
    maxX += dx
    minY -= dy
    maxY += dy

    const toSvgX = (x: number) => padL + ((x - minX) / (maxX - minX)) * (W - padL - padR)
    const toSvgY = (y: number) => H - padB - ((y - minY) / (maxY - minY)) * (H - padT - padB)

    let curvePath = ''
    let bandPath = ''
    if (activeModel) {
      const samples = 90
      const upper: string[] = []
      const lower: string[] = []
      const linePts: string[] = []
      const bandHalf = 1.96 * activeModel.rmse

      for (let i = 0; i <= samples; i++) {
        const xv = minX + ((maxX - minX) * i) / samples
        const yv = activeModel.predict(xv)
        if (!Number.isFinite(yv)) continue
        const sx = toSvgX(xv)
        const sy = Math.max(padT, Math.min(H - padB, toSvgY(yv)))
        linePts.push(`${linePts.length === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`)
        const syUp = Math.max(padT, Math.min(H - padB, toSvgY(yv + bandHalf)))
        const syLo = Math.max(padT, Math.min(H - padB, toSvgY(yv - bandHalf)))
        upper.push(`${sx.toFixed(1)},${syUp.toFixed(1)}`)
        lower.unshift(`${sx.toFixed(1)},${syLo.toFixed(1)}`)
      }
      curvePath = linePts.join(' ')
      if (upper.length > 1) {
        bandPath = `M${upper.join(' L')} L${lower.join(' L')} Z`
      }
    }

    const xTicks = Array.from({ length: 5 }, (_, i) => minX + ((maxX - minX) * i) / 4)
    const yTicks = Array.from({ length: 5 }, (_, i) => minY + ((maxY - minY) * i) / 4)

    return { W, H, padL, padR, padT, padB, toSvgX, toSvgY, curvePath, bandPath, xTicks, yTicks }
  }, [points, activeModel])

  const reportMarkdown = useMemo(() => {
    if (!activeModel) return ''
    const pText = !Number.isFinite(corrStats.pVal)
      ? '—'
      : corrStats.pVal < 0.0001
        ? '<0.0001'
        : fmtNum(corrStats.pVal)
    return [
      `## Regression Report (${modelNames[activeModel.kind]})`,
      `- Formula: \`${activeModel.formula}\``,
      `- R²: ${activeModel.r2.toFixed(5)} | Adjusted R²: ${activeModel.adjR2.toFixed(5)}`,
      `- RMSE: ${fmtNum(activeModel.rmse)} | MAE: ${fmtNum(activeModel.mae)}`,
      `- Pearson r: ${fmtNum(corrStats.r)} | Spearman ρ: ${fmtNum(corrStats.rho)} | p-value: ${pText}`,
    ].join('\n')
  }, [activeModel, modelNames, corrStats])

  const buildExportSvg = (svg: SVGSVGElement): { serialized: string; backgroundColor: string } => {
    const computed = window.getComputedStyle(svg)
    const fallbackByVar: Record<string, string> = {
      '--pt-ink': computed.color || '#e4e4e7',
      '--pt-surface': '#18181b',
      '--pt-surface-alt': '#121214',
      '--pt-surface-dark': '#09090b',
      '--pt-accent': '#f97316',
      '--pt-accent-2': '#38bdf8',
    }

    const resolveCssValue = (raw: string): string => {
      let current = raw.trim()
      for (let depth = 0; depth < 4; depth++) {
        if (current === 'currentColor') {
          current = computed.getPropertyValue('--pt-ink').trim() || fallbackByVar['--pt-ink']
          continue
        }
        const match = current.match(/^var\((--[^,)]+)(?:,\s*([^)]+))?\)$/)
        if (!match) break
        const varName = match[1].trim()
        const inlineFallback = match[2]?.trim()
        const resolved = computed.getPropertyValue(varName).trim()
        current = resolved || inlineFallback || fallbackByVar[varName] || fallbackByVar['--pt-ink']
      }
      return current
    }

    const backgroundColor = resolveCssValue('var(--pt-surface-alt)')
    const inkColor = resolveCssValue('currentColor')
    const clone = svg.cloneNode(true) as SVGSVGElement
    const viewBoxParts = (clone.getAttribute('viewBox') ?? '0 0 640 360').trim().split(/\s+/)
    const width = viewBoxParts[2] || '640'
    const height = viewBoxParts[3] || '360'

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', width)
    clone.setAttribute('height', height)
    clone.setAttribute('color', inkColor)

    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    bgRect.setAttribute('x', '0')
    bgRect.setAttribute('y', '0')
    bgRect.setAttribute('width', width)
    bgRect.setAttribute('height', height)
    bgRect.setAttribute('fill', backgroundColor)
    clone.insertBefore(bgRect, clone.firstChild)

    const nodes = [clone, ...Array.from(clone.querySelectorAll('*'))]
    for (const node of nodes) {
      for (const attr of ['fill', 'stroke', 'color']) {
        const val = node.getAttribute(attr)
        if (val && (val === 'currentColor' || val.includes('var('))) {
          node.setAttribute(attr, resolveCssValue(val))
        }
      }
    }

    return {
      serialized: new XMLSerializer().serializeToString(clone),
      backgroundColor,
    }
  }

  const handleDownloadSvg = () => {
    const svg = svgRef.current
    if (!svg) return
    const { serialized } = buildExportSvg(svg)
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `regression-${activeModel?.kind ?? 'plot'}.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDownloadPng = () => {
    const svg = svgRef.current
    if (!svg) return
    const { serialized, backgroundColor } = buildExportSvg(svg)
    const img = new Image()
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 720
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = backgroundColor
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const a = document.createElement('a')
        a.href = canvas.toDataURL('image/png')
        a.download = `regression-${activeModel?.kind ?? 'plot'}.png`
        a.click()
      }
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatTile
          label={c.statPearson}
          value={Number.isFinite(corrStats.r) ? corrStats.r.toFixed(4) : '—'}
          sub={Number.isFinite(corrStats.pVal) ? `p = ${corrStats.pVal < 0.0001 ? '<0.0001' : corrStats.pVal.toFixed(4)}` : undefined}
        />
        <StatTile
          label={c.statSpearman}
          value={Number.isFinite(corrStats.rho) ? corrStats.rho.toFixed(4) : '—'}
          sub={`n = ${points.length}`}
        />
        <StatTile
          label={c.statR2}
          value={activeModel ? activeModel.r2.toFixed(4) : '—'}
          sub={activeModel ? `Adj R² ${activeModel.adjR2.toFixed(4)}` : undefined}
        />
        <StatTile
          label={c.statRmse}
          value={activeModel ? fmtNum(activeModel.rmse) : '—'}
          sub={activeModel ? `MAE ${fmtNum(activeModel.mae)}` : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(310px,1fr)]">
        {/* Left: SVG Scatter Plot + Models Comparison */}
        <div className="space-y-4">
          <ToolPanel
            title={c.chartTitle}
            eyebrow={activeModel?.formula}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolToggle checked={showBand} onChange={setShowBand} label={c.showBand} />
                <ToolToggle checked={showResiduals} onChange={setShowResiduals} label={c.showResiduals} />
                <ToolButton size="sm" variant="ghost" disabled={!chart} onClick={handleDownloadSvg}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{c.downloadSvg}</span>
                </ToolButton>
                <ToolButton size="sm" variant="ghost" disabled={!chart} onClick={handleDownloadPng}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{c.downloadPng}</span>
                </ToolButton>
              </div>
            }
          >
            {!chart || !activeModel ? (
              <div className="py-10 text-center text-xs text-[var(--pt-ink-muted)]">
                {c.needMorePoints}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${chart.W} ${chart.H}`}
                  className="block h-auto w-full select-none"
                >
                  {/* Gridlines & Axis Ticks */}
                  {chart.yTicks.map((yt, i) => {
                    const y = chart.toSvgY(yt)
                    return (
                      <g key={`yt-${i}`}>
                        <line
                          x1={chart.padL}
                          y1={y}
                          x2={chart.W - chart.padR}
                          y2={y}
                          stroke="currentColor"
                          strokeOpacity="0.12"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={chart.padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fill="currentColor"
                          fillOpacity="0.65"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {fmtNum(yt, 2)}
                        </text>
                      </g>
                    )
                  })}
                  {chart.xTicks.map((xt, i) => {
                    const x = chart.toSvgX(xt)
                    return (
                      <g key={`xt-${i}`}>
                        <line
                          x1={x}
                          y1={chart.padT}
                          x2={x}
                          y2={chart.H - chart.padB}
                          stroke="currentColor"
                          strokeOpacity="0.12"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={x}
                          y={chart.H - chart.padB + 16}
                          textAnchor="middle"
                          fill="currentColor"
                          fillOpacity="0.65"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {fmtNum(xt, 2)}
                        </text>
                      </g>
                    )
                  })}

                  {/* Axes */}
                  <line
                    x1={chart.padL}
                    y1={chart.H - chart.padB}
                    x2={chart.W - chart.padR}
                    y2={chart.H - chart.padB}
                    stroke="currentColor"
                    strokeOpacity="0.45"
                  />
                  <line
                    x1={chart.padL}
                    y1={chart.padT}
                    x2={chart.padL}
                    y2={chart.H - chart.padB}
                    stroke="currentColor"
                    strokeOpacity="0.45"
                  />

                  {/* Axis Labels */}
                  <text
                    x={(chart.padL + chart.W - chart.padR) / 2}
                    y={chart.H - 6}
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.8"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {xLabel}
                  </text>
                  <text
                    x={14}
                    y={(chart.padT + chart.H - chart.padB) / 2}
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.8"
                    fontSize="11"
                    fontWeight="600"
                    transform={`rotate(-90, 14, ${(chart.padT + chart.H - chart.padB) / 2})`}
                  >
                    {yLabel}
                  </text>

                  {/* 95% Band */}
                  {showBand && chart.bandPath && (
                    <path d={chart.bandPath} fill="var(--pt-accent)" fillOpacity="0.14" />
                  )}

                  {/* Residual drop lines */}
                  {showResiduals &&
                    points.map((p, i) => {
                      const sx = chart.toSvgX(p.x)
                      const sy = chart.toSvgY(p.y)
                      const syHat = chart.toSvgY(activeModel.predict(p.x))
                      return (
                        <line
                          key={`res-${i}`}
                          x1={sx}
                          y1={sy}
                          x2={sx}
                          y2={Math.max(chart.padT, Math.min(chart.H - chart.padB, syHat))}
                          stroke="var(--pt-accent-2)"
                          strokeWidth="1.4"
                          strokeDasharray="3 2"
                          strokeOpacity="0.7"
                        />
                      )
                    })}

                  {/* Fitted Curve */}
                  {chart.curvePath && (
                    <path
                      d={chart.curvePath}
                      fill="none"
                      stroke="var(--pt-accent)"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Scatter Points */}
                  {points.map((p, i) => {
                    const sx = chart.toSvgX(p.x)
                    const sy = chart.toSvgY(p.y)
                    const isHover = hoverIdx === i
                    return (
                      <circle
                        key={`pt-${i}`}
                        cx={sx}
                        cy={sy}
                        r={isHover ? 6.5 : 4.6}
                        fill="var(--pt-ink)"
                        stroke="var(--pt-surface)"
                        strokeWidth="1.8"
                        className="cursor-pointer transition-all"
                        onMouseEnter={() => setHoverIdx(i)}
                        onMouseLeave={() => setHoverIdx(null)}
                      />
                    )
                  })}

                  {/* Hover Tooltip */}
                  {hoverIdx !== null && points[hoverIdx] && (
                    <g>
                      <rect
                        x={chart.padL + 8}
                        y={chart.padT + 6}
                        width="230"
                        height="26"
                        rx="6"
                        fill="var(--pt-surface-dark)"
                        fillOpacity="0.92"
                      />
                      <text
                        x={chart.padL + 16}
                        y={chart.padT + 23}
                        fill="#f8fafc"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        #{points[hoverIdx].index} ({fmtNum(points[hoverIdx].x, 2)}, {fmtNum(points[hoverIdx].y, 2)}) · err {fmtNum(activeModel.residuals[hoverIdx], 2)}
                      </text>
                    </g>
                  )}
                </svg>
              </div>
            )}
          </ToolPanel>

          {/* Model Ranking Table */}
          <ToolPanel
            title={c.modelsTitle}
            actions={<CopyButton value={reportMarkdown} label="Report MD" />}
          >
            <div className="space-y-1.5">
              {models.map((m) => {
                const isBest = bestModel?.kind === m.kind
                const isSelected = activeModel?.kind === m.kind
                return (
                  <button
                    key={m.kind}
                    type="button"
                    disabled={!m.valid}
                    onClick={() => setSelectedKind(m.kind)}
                    className={`flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      isSelected
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[var(--pt-ink)]">
                          {modelNames[m.kind]}
                        </span>
                        {isBest && (
                          <ToolBadge tone="accent">
                            <Sparkles className="h-3 w-3" />
                            {c.bestFit}
                          </ToolBadge>
                        )}
                      </div>
                      <div className="pt-mono mt-0.5 truncate text-xs text-[var(--pt-ink-muted)]">
                        {m.valid ? m.formula : m.reason}
                      </div>
                    </div>
                    {m.valid && (
                      <div className="flex items-center gap-3 pt-mono text-xs">
                        <div>
                          <span className="text-[0.75rem] text-[var(--pt-ink-muted)]">R² </span>
                          <span className="font-bold text-[var(--pt-ink)]">{m.r2.toFixed(4)}</span>
                        </div>
                        <div>
                          <span className="text-[0.75rem] text-[var(--pt-ink-muted)]">RMSE </span>
                          <span className="font-semibold text-[var(--pt-ink-soft)]">
                            {fmtNum(m.rmse, 3)}
                          </span>
                        </div>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </ToolPanel>
        </div>

        {/* Right: Data Editor, Live Predictor, Residual Table */}
        <div className="space-y-4">
          <ToolPanel
            title={c.dataTitle}
            actions={
              <div className="flex flex-wrap gap-1">
                <ToolButton size="sm" variant="ghost" onClick={() => { setRawInput(PRESETS.revenue.raw); setSelectedKind('linear') }}>
                  {c.presetRevenue}
                </ToolButton>
                <ToolButton size="sm" variant="ghost" onClick={() => { setRawInput(PRESETS.latency.raw); setSelectedKind('quadratic') }}>
                  {c.presetLatency}
                </ToolButton>
                <ToolButton size="sm" variant="ghost" onClick={() => { setRawInput(PRESETS.growth.raw); setSelectedKind('exponential') }}>
                  {c.presetGrowth}
                </ToolButton>
                <ToolButton size="sm" variant="ghost" onClick={() => { setRawInput(PRESETS.diminishing.raw); setSelectedKind('logarithmic') }}>
                  {c.presetDiminishing}
                </ToolButton>
              </div>
            }
          >
            <ToolField label={`${xLabel} , ${yLabel}`} hint={c.dataHint}>
              <ToolTextarea
                rows={9}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder={PRESETS.revenue.raw}
                className="pt-mono text-xs"
              />
            </ToolField>
          </ToolPanel>

          {/* Forecast Predictor */}
          <ToolPanel
            title={c.predictTitle}
            actions={
              activeModel ? (
                <ToolBadge tone="accent2">
                  <Calculator className="h-3 w-3" />
                  {modelNames[activeModel.kind]}
                </ToolBadge>
              ) : undefined
            }
          >
            <div className="space-y-3">
              <ToolField label={`${c.predictInput} (${xLabel})`}>
                <ToolInput
                  type="number"
                  step="any"
                  value={predictX}
                  onChange={(e) => setPredictX(e.target.value)}
                  className="pt-mono"
                />
              </ToolField>
              {prediction && (
                <div className="grid grid-cols-2 gap-2">
                  <StatTile label={c.predictedY} value={fmtNum(prediction.yHat, 4)} />
                  <StatTile
                    label={c.predInterval}
                    value={`${fmtNum(prediction.low, 2)} .. ${fmtNum(prediction.high, 2)}`}
                  />
                </div>
              )}
            </div>
          </ToolPanel>

          {/* Residual Table */}
          {activeModel && points.length > 0 && (
            <ToolPanel
              title={c.residualsTitle}
              actions={
                <ToolBadge tone="neutral">
                  <Activity className="h-3 w-3" />
                  {points.length} pts
                </ToolBadge>
              }
            >
              <div className="max-h-60 overflow-y-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--pt-border)] text-left text-[0.75rem] uppercase text-[var(--pt-ink-muted)]">
                      <th className="py-1 pr-2">#</th>
                      <th className="py-1 pr-2">{xLabel}</th>
                      <th className="py-1 pr-2">{yLabel}</th>
                      <th className="py-1 pr-2">Ŷ</th>
                      <th className="py-1 text-right">Err</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono text-xs">
                    {points.map((p, i) => {
                      const err = activeModel.residuals[i] ?? 0
                      const yHat = p.y - err
                      const isOutlier = activeModel.rmse > 0 && Math.abs(err) > activeModel.rmse * 2
                      return (
                        <tr key={p.index}>
                          <td className="py-1 pr-2 text-[var(--pt-ink-muted)]">{p.index}</td>
                          <td className="py-1 pr-2">{fmtNum(p.x, 3)}</td>
                          <td className="py-1 pr-2">{fmtNum(p.y, 3)}</td>
                          <td className="py-1 pr-2 text-[var(--pt-ink-soft)]">{fmtNum(yHat, 3)}</td>
                          <td className="py-1 text-right">
                            <span className={isOutlier ? 'font-bold text-[var(--pt-danger)]' : ''}>
                              {err >= 0 ? '+' : ''}
                              {fmtNum(err, 3)}
                            </span>
                            {isOutlier && (
                              <span className="ml-1 rounded bg-[var(--pt-danger)] px-1 py-0.5 text-[0.75rem] text-white">
                                {c.outlierBadge}
                              </span>
                            )}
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
      </div>
    </div>
  )
}
