import { Download, Hash, Sparkles } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  exportTextFile,
  randomFloat,
  randomGaussian,
  randomInt,
} from '#/tools/random/randomEngine'

type NumberKind = 'integer' | 'decimal'
type Distribution = 'uniform' | 'gaussian'
type SortOrder = 'none' | 'asc' | 'desc'
type SeparatorKind = 'comma' | 'newline' | 'space'

const COPY: Record<
  LocaleId,
  {
    configEyebrow: string
    configTitle: string
    resultEyebrow: string
    resultTitle: string
    distEyebrow: string
    distTitle: string
    kindLabel: string
    kindInt: string
    kindDec: string
    distLabel: string
    distUniform: string
    distGaussian: string
    minLabel: string
    maxLabel: string
    meanLabel: string
    stdDevLabel: string
    decimalsLabel: string
    countLabel: string
    sortLabel: string
    sortNone: string
    sortAsc: string
    sortDesc: string
    sepLabel: string
    sepComma: string
    sepNewline: string
    sepSpace: string
    allowDupLabel: string
    generateBtn: string
    copyBtn: string
    exportCsv: string
    statCount: string
    statMean: string
    statMin: string
    statMax: string
    uniqueCapWarning: (maxPossible: number) => string
    noIntegerInRange: (lo: number, hi: number) => string
    invalidRangeWarning: string
    emptyPrompt: string
  }
> = {
  en: {
    configEyebrow: 'CSPRNG Parameters',
    configTitle: 'Random Number Settings',
    resultEyebrow: 'Generated Numbers',
    resultTitle: 'Output',
    distEyebrow: 'Frequency Buckets',
    distTitle: 'Distribution Histogram',
    kindLabel: 'Number Type',
    kindInt: 'Integer',
    kindDec: 'Decimal',
    distLabel: 'Distribution',
    distUniform: 'Uniform (Flat)',
    distGaussian: 'Normal (Gaussian)',
    minLabel: 'Minimum',
    maxLabel: 'Maximum',
    meanLabel: 'Mean (μ)',
    stdDevLabel: 'Std Dev (σ)',
    decimalsLabel: 'Decimal Places',
    countLabel: 'Quantity (1–5000)',
    sortLabel: 'Sort Order',
    sortNone: 'As Generated',
    sortAsc: 'Ascending',
    sortDesc: 'Descending',
    sepLabel: 'Copy Separator',
    sepComma: 'Comma (, )',
    sepNewline: 'New Line',
    sepSpace: 'Space',
    allowDupLabel: 'Allow duplicate values',
    generateBtn: 'Generate Numbers',
    copyBtn: 'Copy All',
    exportCsv: 'Export CSV',
    statCount: 'Count',
    statMean: 'Mean',
    statMin: 'Minimum',
    statMax: 'Maximum',
    uniqueCapWarning: (n) => `Range only contains ${n} unique integers — capped to ${n}.`,
    noIntegerInRange: (lo, hi) => `No integers exist within [${lo}, ${hi}].`,
    invalidRangeWarning:
      'Range must use finite numbers within safe integer bounds (±9,007,199,254,740,991).',
    emptyPrompt: 'Configure your range and press Generate Numbers.',
  },
  'zh-CN': {
    configEyebrow: '真随机参数配置',
    configTitle: '随机数生成器',
    resultEyebrow: '生成结果',
    resultTitle: '数值列表',
    distEyebrow: '区间直方图',
    distTitle: '分布统计',
    kindLabel: '数值类型',
    kindInt: '整数',
    kindDec: '小数',
    distLabel: '概率分布',
    distUniform: '均匀分布',
    distGaussian: '正态分布（高斯）',
    minLabel: '最小值',
    maxLabel: '最大值',
    meanLabel: '均值 (μ)',
    stdDevLabel: '标准差 (σ)',
    decimalsLabel: '小数位数',
    countLabel: '生成数量 (1–5000)',
    sortLabel: '排序方式',
    sortNone: '保持随机顺序',
    sortAsc: '升序排列',
    sortDesc: '降序排列',
    sepLabel: '复制分隔符',
    sepComma: '逗号 (, )',
    sepNewline: '换行符',
    sepSpace: '空格',
    allowDupLabel: '允许重复数字',
    generateBtn: '生成随机数',
    copyBtn: '复制全部',
    exportCsv: '导出 CSV',
    statCount: '数量',
    statMean: '平均值',
    statMin: '最小值',
    statMax: '最大值',
    uniqueCapWarning: (n) => `当前区间仅有 ${n} 个不重复整数，已自动限制为 ${n} 个。`,
    noIntegerInRange: (lo, hi) => `区间 [${lo}, ${hi}] 内不包含任何整数。`,
    invalidRangeWarning: '请输入有限数值，且整数范围需在安全整数范围内（±9,007,199,254,740,991）。',
    emptyPrompt: '设置区间与分布后点击「生成随机数」。',
  },
  ja: {
    configEyebrow: 'CSPRNG パラメータ',
    configTitle: '乱数ジェネレーター',
    resultEyebrow: '生成された乱数',
    resultTitle: '出力結果',
    distEyebrow: '度数分布',
    distTitle: 'ヒストグラム',
    kindLabel: '数値タイプ',
    kindInt: '整数',
    kindDec: '小数',
    distLabel: '確率分布',
    distUniform: '一様分布',
    distGaussian: '正規分布（ガウス）',
    minLabel: '最小値',
    maxLabel: '最大値',
    meanLabel: '平均 (μ)',
    stdDevLabel: '標準偏差 (σ)',
    decimalsLabel: '小数点以下の桁数',
    countLabel: '生成個数 (1–5000)',
    sortLabel: '並び替え',
    sortNone: '生成順',
    sortAsc: '昇順',
    sortDesc: '降順',
    sepLabel: 'コピー区切り',
    sepComma: 'カンマ (, )',
    sepNewline: '改行',
    sepSpace: 'スペース',
    allowDupLabel: '重複を許可する',
    generateBtn: '乱数を生成',
    copyBtn: 'すべてコピー',
    exportCsv: 'CSV 出力',
    statCount: '個数',
    statMean: '平均値',
    statMin: '最小',
    statMax: '最大',
    uniqueCapWarning: (n) => `範囲内のユニーク整数は最大 ${n} 個のため自動調整しました。`,
    noIntegerInRange: (lo, hi) => `範囲 [${lo}, ${hi}] 内に整数が存在しません。`,
    invalidRangeWarning:
      '有効な有限数（整数モードでは安全な整数範囲 ±9,007,199,254,740,991 以内）を入力してください。',
    emptyPrompt: '範囲を設定して「乱数を生成」を押してください。',
  },
}

export function RandomNumberTool() {
  const copy = useLocalizedCopy(COPY)
  const [kind, setKind] = useState<NumberKind>('integer')
  const [distribution, setDistribution] = useState<Distribution>('uniform')
  const [minVal, setMinVal] = useState(1)
  const [maxVal, setMaxVal] = useState(100)
  const [mean, setMean] = useState(50)
  const [stdDev, setStdDev] = useState(15)
  const [decimals, setDecimals] = useState(2)
  const [count, setCount] = useState(10)
  const [allowDuplicates, setAllowDuplicates] = useState(true)
  const [sortOrder, setSortOrder] = useState<SortOrder>('none')
  const [separator, setSeparator] = useState<SeparatorKind>('comma')
  const [warning, setWarning] = useState<string | null>(null)
  const [results, setResults] = useState<number[]>([])

  const safeDecimals = Math.max(
    1,
    Math.min(8, Math.floor(Number.isFinite(decimals) ? decimals : 2) || 2),
  )

  const generate = useCallback(() => {
    const qty = Math.max(1, Math.min(5000, Math.floor(Number.isFinite(count) ? count : 1) || 1))
    const factor = 10 ** safeDecimals
    setWarning(null)

    let out: number[] = []

    if (distribution === 'uniform') {
      if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
        setWarning(copy.invalidRangeWarning)
        setResults([])
        return
      }
      const lo = Math.min(minVal, maxVal)
      const hi = Math.max(minVal, maxVal)

      if (kind === 'integer') {
        if (lo < Number.MIN_SAFE_INTEGER || hi > Number.MAX_SAFE_INTEGER) {
          setWarning(copy.invalidRangeWarning)
          setResults([])
          return
        }
        const intLo = Math.ceil(lo) || 0
        const intHi = Math.floor(hi) || 0
        if (intLo > intHi) {
          setWarning(copy.noIntegerInRange(lo, hi))
          setResults([])
          return
        }
        const span = intHi - intLo + 1

        if (!allowDuplicates) {
          const target = Math.min(qty, span)
          if (qty > span) {
            setWarning(copy.uniqueCapWarning(span))
          }
          // Floyd's algorithm for unbiased unique sampling without allocating giant arrays
          const chosen = new Set<number>()
          const start = intHi - target + 1
          for (let k = 0; k < target; k++) {
            const j = start + k
            const t = randomInt(intLo, j)
            if (chosen.has(t)) chosen.add(j)
            else chosen.add(t)
          }
          out = Array.from(chosen)
          // Shuffle Floyd output so order is uniform
          for (let i = out.length - 1; i > 0; i--) {
            const j = randomInt(0, i)
            const tmp = out[i]
            out[i] = out[j]
            out[j] = tmp
          }
        } else {
          for (let i = 0; i < qty; i++) {
            out.push(randomInt(intLo, intHi))
          }
        }
      } else {
        if (!Number.isFinite(hi - lo)) {
          setWarning(copy.invalidRangeWarning)
          setResults([])
          return
        }
        const seen = new Set<number>()
        let attempts = 0
        while (out.length < qty && attempts < qty * 20) {
          attempts++
          const raw = lo + randomFloat() * (hi - lo)
          const rounded = Math.round(raw * factor) / factor || 0
          if (!allowDuplicates) {
            if (seen.has(rounded)) continue
            seen.add(rounded)
          }
          out.push(rounded)
        }
      }
    } else {
      // Gaussian
      if (!Number.isFinite(mean) || !Number.isFinite(stdDev)) {
        setWarning(copy.invalidRangeWarning)
        setResults([])
        return
      }
      const sd = Math.max(0.0001, Math.abs(stdDev) || 1)
      const seen = new Set<number>()
      let attempts = 0
      while (out.length < qty && attempts < qty * 20) {
        attempts++
        const g = randomGaussian(mean, sd)
        const val = kind === 'integer' ? Math.round(g) || 0 : Math.round(g * factor) / factor || 0
        if (!allowDuplicates) {
          if (seen.has(val)) continue
          seen.add(val)
        }
        out.push(val)
      }
    }

    if (sortOrder === 'asc') out.sort((a, b) => a - b)
    else if (sortOrder === 'desc') out.sort((a, b) => b - a)

    setResults(out)
  }, [allowDuplicates, copy, count, distribution, kind, maxVal, mean, minVal, safeDecimals, sortOrder, stdDev])

  const formattedValues = useMemo(
    () => results.map((n) => (kind === 'decimal' ? n.toFixed(safeDecimals) : String(n))),
    [kind, results, safeDecimals],
  )

  const copyPayload = useMemo(() => {
    const sep = separator === 'comma' ? ', ' : separator === 'newline' ? '\n' : ' '
    return formattedValues.join(sep)
  }, [formattedValues, separator])

  const stats = useMemo(() => {
    if (results.length === 0) return null
    let sum = 0
    let min = results[0]
    let max = results[0]
    for (const v of results) {
      sum += v
      if (v < min) min = v
      if (v > max) max = v
    }
    return {
      count: results.length,
      mean: (sum / results.length).toFixed(kind === 'decimal' ? safeDecimals : 2),
      min: kind === 'decimal' ? min.toFixed(safeDecimals) : String(min),
      max: kind === 'decimal' ? max.toFixed(safeDecimals) : String(max),
    }
  }, [kind, results, safeDecimals])

  const histogram = useMemo(() => {
    if (results.length < 5) return []
    const min = Math.min(...results)
    const max = Math.max(...results)
    if (min === max) return []
    const buckets = 10
    const counts = new Array<number>(buckets).fill(0)
    const step = (max - min) / buckets
    for (const v of results) {
      const idx = Math.min(buckets - 1, Math.floor((v - min) / step))
      counts[idx]++
    }
    const peak = Math.max(...counts, 1)
    return counts.map((c, idx) => ({
      range: `${(min + idx * step).toFixed(kind === 'integer' ? 0 : 1)}–${(min + (idx + 1) * step).toFixed(kind === 'integer' ? 0 : 1)}`,
      count: c,
      pct: Math.round((c / peak) * 100),
    }))
  }, [kind, results])

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <ToolPanel eyebrow={copy.configEyebrow} title={copy.configTitle}>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.kindLabel}>
                <ToolSelect
                  value={kind}
                  onChange={(e) => setKind(e.target.value as NumberKind)}
                >
                  <option value="integer">{copy.kindInt}</option>
                  <option value="decimal">{copy.kindDec}</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.distLabel}>
                <ToolSelect
                  value={distribution}
                  onChange={(e) => setDistribution(e.target.value as Distribution)}
                >
                  <option value="uniform">{copy.distUniform}</option>
                  <option value="gaussian">{copy.distGaussian}</option>
                </ToolSelect>
              </ToolField>
            </div>

            {distribution === 'uniform' ? (
              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.minLabel}>
                  <ToolInput
                    type="number"
                    value={minVal}
                    onChange={(e) => setMinVal(Number(e.target.value))}
                  />
                </ToolField>
                <ToolField label={copy.maxLabel}>
                  <ToolInput
                    type="number"
                    value={maxVal}
                    onChange={(e) => setMaxVal(Number(e.target.value))}
                  />
                </ToolField>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.meanLabel}>
                  <ToolInput
                    type="number"
                    value={mean}
                    onChange={(e) => setMean(Number(e.target.value))}
                  />
                </ToolField>
                <ToolField label={copy.stdDevLabel}>
                  <ToolInput
                    type="number"
                    step="0.5"
                    value={stdDev}
                    onChange={(e) => setStdDev(Number(e.target.value))}
                  />
                </ToolField>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.countLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={5000}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                />
              </ToolField>
              {kind === 'decimal' ? (
                <ToolField label={copy.decimalsLabel}>
                  <ToolInput
                    type="number"
                    min={1}
                    max={8}
                    value={decimals}
                    onChange={(e) => setDecimals(Number(e.target.value))}
                  />
                </ToolField>
              ) : (
                <ToolField label={copy.sortLabel}>
                  <ToolSelect
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                  >
                    <option value="none">{copy.sortNone}</option>
                    <option value="asc">{copy.sortAsc}</option>
                    <option value="desc">{copy.sortDesc}</option>
                  </ToolSelect>
                </ToolField>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {kind === 'decimal' && (
                <ToolField label={copy.sortLabel}>
                  <ToolSelect
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                  >
                    <option value="none">{copy.sortNone}</option>
                    <option value="asc">{copy.sortAsc}</option>
                    <option value="desc">{copy.sortDesc}</option>
                  </ToolSelect>
                </ToolField>
              )}
              <ToolField label={copy.sepLabel}>
                <ToolSelect
                  value={separator}
                  onChange={(e) => setSeparator(e.target.value as SeparatorKind)}
                >
                  <option value="comma">{copy.sepComma}</option>
                  <option value="newline">{copy.sepNewline}</option>
                  <option value="space">{copy.sepSpace}</option>
                </ToolSelect>
              </ToolField>
            </div>

            <ToolToggle
              checked={allowDuplicates}
              onChange={setAllowDuplicates}
              label={copy.allowDupLabel}
            />

            <ToolButton variant="primary" className="w-full" onClick={generate}>
              <Sparkles className="h-4 w-4" />
              <span>{copy.generateBtn}</span>
            </ToolButton>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.resultEyebrow}
          title={copy.resultTitle}
          actions={
            results.length > 0 && (
              <div className="flex items-center gap-2">
                <CopyButton value={copyPayload} label={copy.copyBtn} />
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    exportTextFile(
                      'random-numbers.csv',
                      `index,value\n${formattedValues.map((v, i) => `${i + 1},${v}`).join('\n')}`,
                      'text/csv;charset=utf-8',
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportCsv}</span>
                </ToolButton>
              </div>
            )
          }
        >
          {warning && (
            <div className="mb-3 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink)]">
              {warning}
            </div>
          )}

          {stats && (
            <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <StatTile label={copy.statCount} value={stats.count} />
              <StatTile label={copy.statMean} value={stats.mean} />
              <StatTile label={copy.statMin} value={stats.min} />
              <StatTile label={copy.statMax} value={stats.max} />
            </div>
          )}

          {results.length === 0 ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-6 text-center">
              <Hash className="h-9 w-9 text-[var(--pt-ink-muted)] opacity-60" />
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.emptyPrompt}</p>
            </div>
          ) : results.length === 1 ? (
            <div className="flex min-h-[200px] items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-6">
              <span className="pt-display text-6xl font-bold tabular-nums text-[var(--pt-accent)] sm:text-7xl">
                {formattedValues[0]}
              </span>
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
              <div className="flex flex-wrap gap-1.5">
                {formattedValues.slice(0, 400).map((val, idx) => (
                  <ToolBadge key={idx} tone={idx === 0 ? 'accent' : 'neutral'}>
                    {val}
                  </ToolBadge>
                ))}
                {formattedValues.length > 400 && (
                  <ToolBadge tone="accent2">
                    +{formattedValues.length - 400} more (use Copy / CSV)
                  </ToolBadge>
                )}
              </div>
            </div>
          )}
        </ToolPanel>
      </div>

      {histogram.length > 0 && (
        <ToolPanel eyebrow={copy.distEyebrow} title={copy.distTitle}>
          <div className="space-y-1.5">
            {histogram.map((bar, idx) => (
              <div key={idx} className="grid grid-cols-[110px_1fr_48px] items-center gap-2 text-xs">
                <span className="pt-mono truncate text-xs text-[var(--pt-ink-muted)]">
                  {bar.range}
                </span>
                <div className="h-4 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]">
                  <div
                    className="h-full bg-[var(--pt-accent)] transition-all duration-300"
                    style={{ width: `${bar.pct}%` }}
                  />
                </div>
                <span className="pt-mono text-right text-xs font-bold text-[var(--pt-ink)]">
                  {bar.count}
                </span>
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
