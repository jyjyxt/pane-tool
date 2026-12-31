import { Download, Hash, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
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
import {
  exportTextFile,
  randomFloat,
  randomGaussian,
  randomInt,
} from '#/tools/random/randomEngine'
import { isTypingTarget } from '#/tools/time/timeFormat'

type NumberKind = 'integer' | 'decimal'
type Distribution = 'uniform' | 'gaussian'
type SortOrder = 'none' | 'asc' | 'desc'
type SeparatorKind = 'comma' | 'newline' | 'space'

const COPY: Record<
  LocaleId,
  {
    settingsTitle: string
    settingsBtn: string
    distTitle: string
    kindInt: string
    kindDec: string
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
    statMean: string
    uniqueCapWarning: (maxPossible: number) => string
    noIntegerInRange: (lo: number, hi: number) => string
    invalidRangeWarning: string
    emptyPrompt: string
    shortcutHint: string
    moreOverflow: (n: number) => string
    presetSingle: string
    presetDecimal: string
  }
> = {
  en: {
    settingsTitle: 'Output Format & Sampling Rules',
    settingsBtn: 'Options',
    distTitle: 'Distribution Histogram',
    kindInt: 'Integer',
    kindDec: 'Decimal',
    distUniform: 'Uniform',
    distGaussian: 'Gaussian',
    minLabel: 'Min',
    maxLabel: 'Max',
    meanLabel: 'Mean (μ)',
    stdDevLabel: 'Std Dev (σ)',
    decimalsLabel: 'Decimals (1–8)',
    countLabel: 'Count',
    sortLabel: 'Sort Order',
    sortNone: 'Random',
    sortAsc: 'Asc',
    sortDesc: 'Desc',
    sepLabel: 'Copy Separator',
    sepComma: 'Comma (, )',
    sepNewline: 'New Line',
    sepSpace: 'Space',
    allowDupLabel: 'Allow duplicate values',
    generateBtn: 'Generate',
    copyBtn: 'Copy',
    exportCsv: 'CSV',
    statMean: 'μ',
    uniqueCapWarning: (n) => `Range only contains ${n} unique integers — capped to ${n}.`,
    noIntegerInRange: (lo, hi) => `No integers exist within [${lo}, ${hi}].`,
    invalidRangeWarning:
      'Range must use finite numbers within safe integer bounds (±9,007,199,254,740,991).',
    emptyPrompt: 'Configure your range and press Generate (Space).',
    shortcutHint: 'Space = Generate Numbers',
    moreOverflow: (n) => `+${n} more (use Copy / CSV)`,
    presetSingle: '1–100 (×1)',
    presetDecimal: '0–1 (0.00)',
  },
  'zh-CN': {
    settingsTitle: '输出格式与采样规则',
    settingsBtn: '更多选项',
    distTitle: '分布直方图',
    kindInt: '整数',
    kindDec: '小数',
    distUniform: '均匀分布',
    distGaussian: '正态分布',
    minLabel: '最小值',
    maxLabel: '最大值',
    meanLabel: '均值 (μ)',
    stdDevLabel: '标准差 (σ)',
    decimalsLabel: '小数位 (1–8)',
    countLabel: '数量',
    sortLabel: '排序方式',
    sortNone: '随机顺序',
    sortAsc: '升序',
    sortDesc: '降序',
    sepLabel: '复制分隔符',
    sepComma: '逗号 (, )',
    sepNewline: '换行符',
    sepSpace: '空格',
    allowDupLabel: '允许重复数字',
    generateBtn: '生成随机数',
    copyBtn: '复制',
    exportCsv: 'CSV',
    statMean: '均值',
    uniqueCapWarning: (n) => `当前区间仅有 ${n} 个不重复整数，已自动限制为 ${n} 个。`,
    noIntegerInRange: (lo, hi) => `区间 [${lo}, ${hi}] 内不包含任何整数。`,
    invalidRangeWarning:
      '请输入有限数值，且整数范围需在安全整数范围内（±9,007,199,254,740,991）。',
    emptyPrompt: '设置区间后点击「生成随机数」或按空格键。',
    shortcutHint: 'Space = 重新生成随机数',
    moreOverflow: (n) => `+${n} 项未展开（请复制或导出 CSV）`,
    presetSingle: '1–100 (单个)',
    presetDecimal: '0–1 小数',
  },
  ja: {
    settingsTitle: '出力形式・サンプリング設定',
    settingsBtn: '設定',
    distTitle: '度数分布ヒストグラム',
    kindInt: '整数',
    kindDec: '小数',
    distUniform: '一様分布',
    distGaussian: '正規分布',
    minLabel: '最小',
    maxLabel: '最大',
    meanLabel: '平均 (μ)',
    stdDevLabel: '標準偏差 (σ)',
    decimalsLabel: '小数桁 (1–8)',
    countLabel: '個数',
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
    copyBtn: 'コピー',
    exportCsv: 'CSV',
    statMean: '平均',
    uniqueCapWarning: (n) => `範囲内のユニーク整数は最大 ${n} 個のため自動調整しました。`,
    noIntegerInRange: (lo, hi) => `範囲 [${lo}, ${hi}] 内に整数が存在しません。`,
    invalidRangeWarning:
      '有効な有限数（整数モードでは安全な整数範囲 ±9,007,199,254,740,991 以内）を入力してください。',
    emptyPrompt: '範囲を設定して「乱数を生成」（Space）を押してください。',
    shortcutHint: 'Space = 乱数を生成',
    moreOverflow: (n) => `+${n} 件（コピーまたは CSV 出力を利用）`,
    presetSingle: '1–100 (1個)',
    presetDecimal: '0–1 小数',
  },
}

interface GenerateParams {
  kind: NumberKind
  distribution: Distribution
  minVal: number
  maxVal: number
  mean: number
  stdDev: number
  decimals: number
  count: number
  allowDuplicates: boolean
  sortOrder: SortOrder
}

function parseFinite(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '-' || trimmed === '.' || trimmed === '-.') return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}

export function RandomNumberTool() {
  const copy = useLocalizedCopy(COPY)
  const [kind, setKind] = useState<NumberKind>('integer')
  const [distribution, setDistribution] = useState<Distribution>('uniform')
  const [minVal, setMinVal] = useState(1)
  const [minDraft, setMinDraft] = useState('1')
  const [maxVal, setMaxVal] = useState(100)
  const [maxDraft, setMaxDraft] = useState('100')
  const [mean, setMean] = useState(50)
  const [meanDraft, setMeanDraft] = useState('50')
  const [stdDev, setStdDev] = useState(15)
  const [stdDevDraft, setStdDevDraft] = useState('15')
  const [decimals, setDecimals] = useState(2)
  const [decimalsDraft, setDecimalsDraft] = useState('2')
  const [count, setCount] = useState(10)
  const [countDraft, setCountDraft] = useState('10')
  const [allowDuplicates, setAllowDuplicates] = useState(true)
  const [sortOrder, setSortOrder] = useState<SortOrder>('none')
  const [separator, setSeparator] = useState<SeparatorKind>('comma')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)
  const [results, setResults] = useState<number[]>([])

  const safeDecimals = Math.max(
    1,
    Math.min(8, Math.floor(Number.isFinite(decimals) ? decimals : 2) || 2),
  )

  const runGenerate = useCallback(
    (params: GenerateParams) => {
      const qty = Math.max(
        1,
        Math.min(5000, Math.floor(Number.isFinite(params.count) ? params.count : 1) || 1),
      )
      const dec = Math.max(
        1,
        Math.min(8, Math.floor(Number.isFinite(params.decimals) ? params.decimals : 2) || 2),
      )
      const factor = 10 ** dec
      setWarning(null)

      let out: number[] = []

      if (params.distribution === 'uniform') {
        if (!Number.isFinite(params.minVal) || !Number.isFinite(params.maxVal)) {
          setWarning(copy.invalidRangeWarning)
          setResults([])
          return
        }
        const lo = Math.min(params.minVal, params.maxVal)
        const hi = Math.max(params.minVal, params.maxVal)

        if (params.kind === 'integer') {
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

          if (!params.allowDuplicates) {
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
            if (!params.allowDuplicates) {
              if (seen.has(rounded)) continue
              seen.add(rounded)
            }
            out.push(rounded)
          }
        }
      } else {
        // Gaussian
        if (!Number.isFinite(params.mean) || !Number.isFinite(params.stdDev)) {
          setWarning(copy.invalidRangeWarning)
          setResults([])
          return
        }
        const sd = Math.max(0.0001, Math.abs(params.stdDev) || 1)
        const seen = new Set<number>()
        let attempts = 0
        while (out.length < qty && attempts < qty * 20) {
          attempts++
          const g = randomGaussian(params.mean, sd)
          const val =
            params.kind === 'integer'
              ? Math.round(g) || 0
              : Math.round(g * factor) / factor || 0
          if (!params.allowDuplicates) {
            if (seen.has(val)) continue
            seen.add(val)
          }
          out.push(val)
        }
      }

      if (params.sortOrder === 'asc') out.sort((a, b) => a - b)
      else if (params.sortOrder === 'desc') out.sort((a, b) => b - a)

      setResults(out)
    },
    [copy],
  )

  const generate = useCallback(() => {
    runGenerate({
      kind,
      distribution,
      minVal,
      maxVal,
      mean,
      stdDev,
      decimals: safeDecimals,
      count,
      allowDuplicates,
      sortOrder,
    })
  }, [
    allowDuplicates,
    count,
    distribution,
    kind,
    maxVal,
    mean,
    minVal,
    runGenerate,
    safeDecimals,
    sortOrder,
    stdDev,
  ])

  // Auto-generate initial numbers on client mount so stage opens alive (hydration-safe)
  useEffect(() => {
    runGenerate({
      kind: 'integer',
      distribution: 'uniform',
      minVal: 1,
      maxVal: 100,
      mean: 50,
      stdDev: 15,
      decimals: 2,
      count: 10,
      allowDuplicates: true,
      sortOrder: 'none',
    })
  }, [runGenerate])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        generate()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [generate])

  const applyPreset = (preset: {
    kind: NumberKind
    min: number
    max: number
    qty: number
    dec?: number
  }) => {
    const nextDec = preset.dec ?? safeDecimals
    setKind(preset.kind)
    setDistribution('uniform')
    setMinVal(preset.min)
    setMinDraft(String(preset.min))
    setMaxVal(preset.max)
    setMaxDraft(String(preset.max))
    setCount(preset.qty)
    setCountDraft(String(preset.qty))
    if (preset.dec) {
      setDecimals(preset.dec)
      setDecimalsDraft(String(preset.dec))
    }
    runGenerate({
      kind: preset.kind,
      distribution: 'uniform',
      minVal: preset.min,
      maxVal: preset.max,
      mean,
      stdDev,
      decimals: nextDec,
      count: preset.qty,
      allowDuplicates,
      sortOrder,
    })
  }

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
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        {/* Compact Single-Row Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Number Kind Segmented Control */}
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  ['integer', copy.kindInt],
                  ['decimal', copy.kindDec],
                ] as const
              ).map(([k, label]) => {
                const active = kind === k
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setKind(k)}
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

            {/* Distribution Segmented Control */}
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  ['uniform', copy.distUniform],
                  ['gaussian', copy.distGaussian],
                ] as const
              ).map(([d, label]) => {
                const active = distribution === d
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDistribution(d)}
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

            {stats && (
              <span className="hidden pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)] xl:inline">
                {stats.count} · {copy.statMean} <strong className="text-[var(--pt-ink)]">{stats.mean}</strong> · [{stats.min}..{stats.max}]
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {results.length > 0 && (
              <>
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
              </>
            )}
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
          </div>
        </div>

        {/* Collapsible Format & Sampling Options Drawer */}
        {settingsOpen && (
          <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.settingsTitle}</span>
              <button
                type="button"
                aria-label={copy.settingsBtn}
                onClick={() => setSettingsOpen(false)}
                className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:items-end">
              <ToolField label={copy.sortLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['none', copy.sortNone],
                      ['asc', copy.sortAsc],
                      ['desc', copy.sortDesc],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={sortOrder === val}
                      onClick={() => setSortOrder(val)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-colors',
                        sortOrder === val
                          ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.sepLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['comma', copy.sepComma],
                      ['newline', copy.sepNewline],
                      ['space', copy.sepSpace],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={separator === val}
                      onClick={() => setSeparator(val)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-colors',
                        separator === val
                          ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </ToolField>

              {kind === 'decimal' && (
                <ToolField label={copy.decimalsLabel}>
                  <ToolInput
                    size="sm"
                    type="number"
                    min={1}
                    max={8}
                    step={1}
                    value={decimalsDraft}
                    onChange={(e) => {
                      const raw = e.target.value
                      setDecimalsDraft(raw)
                      const parsed = parseFinite(raw)
                      if (parsed !== null && parsed >= 1 && parsed <= 8) {
                        setDecimals(Math.trunc(parsed))
                      }
                    }}
                    onBlur={() => {
                      const parsed = parseFinite(decimalsDraft)
                      const next = parsed !== null ? Math.max(1, Math.min(8, Math.trunc(parsed))) : 2
                      setDecimals(next)
                      setDecimalsDraft(String(next))
                    }}
                  />
                </ToolField>
              )}
            </div>

            <ToolToggle
              checked={allowDuplicates}
              onChange={setAllowDuplicates}
              label={copy.allowDupLabel}
            />
          </div>
        )}

        {/* Centered Output Stage + Inline Core Range Bar */}
        <div className="flex w-full flex-col items-center py-2 lg:my-auto">
          {warning && (
            <div className="mb-3 w-full max-w-3xl rounded-[var(--pt-radius-input)] border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-2 text-center text-xs text-[var(--pt-ink)]">
              {warning}
            </div>
          )}

          <div
            className={cn(
              'flex w-full max-w-3xl flex-col items-center justify-center overflow-y-auto rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-5 py-6',
              'min-h-[clamp(175px,calc(100svh-32rem),255px)] max-h-[calc(100svh-24rem)]',
            )}
          >
            {results.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-4 text-center">
                <Hash className="h-10 w-10 text-[var(--pt-ink-muted)] opacity-60" />
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.emptyPrompt}</p>
              </div>
            ) : results.length === 1 ? (
              <span className="pt-display text-6xl font-extrabold tabular-nums text-[var(--pt-accent)] sm:text-7xl lg:text-8xl">
                {formattedValues[0]}
              </span>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {formattedValues.slice(0, 400).map((val, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      'pt-mono inline-flex items-center rounded-[var(--pt-radius-input)] border px-3 py-1.5 text-sm font-bold tabular-nums',
                      idx === 0
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]',
                    )}
                  >
                    {val}
                  </span>
                ))}
                {formattedValues.length > 400 && (
                  <ToolBadge tone="accent2">
                    {copy.moreOverflow(formattedValues.length - 400)}
                  </ToolBadge>
                )}
              </div>
            )}
          </div>

          {/* Inline Core Parameter Controls + Generate Button */}
          <div className="mt-5 flex w-full max-w-3xl flex-wrap items-end justify-center gap-2.5">
            {distribution === 'uniform' ? (
              <>
                <ToolField label={copy.minLabel} className="w-24 sm:w-28">
                  <ToolInput
                    size="sm"
                    type="number"
                    value={minDraft}
                    onChange={(e) => {
                      const raw = e.target.value
                      setMinDraft(raw)
                      const parsed = parseFinite(raw)
                      if (parsed !== null) setMinVal(parsed)
                    }}
                    onBlur={() => {
                      const parsed = parseFinite(minDraft)
                      const next = parsed ?? 1
                      setMinVal(next)
                      setMinDraft(String(next))
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') generate()
                    }}
                    className="pt-mono text-center"
                  />
                </ToolField>
                <ToolField label={copy.maxLabel} className="w-24 sm:w-28">
                  <ToolInput
                    size="sm"
                    type="number"
                    value={maxDraft}
                    onChange={(e) => {
                      const raw = e.target.value
                      setMaxDraft(raw)
                      const parsed = parseFinite(raw)
                      if (parsed !== null) setMaxVal(parsed)
                    }}
                    onBlur={() => {
                      const parsed = parseFinite(maxDraft)
                      const next = parsed ?? 100
                      setMaxVal(next)
                      setMaxDraft(String(next))
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') generate()
                    }}
                    className="pt-mono text-center"
                  />
                </ToolField>
              </>
            ) : (
              <>
                <ToolField label={copy.meanLabel} className="w-24 sm:w-28">
                  <ToolInput
                    size="sm"
                    type="number"
                    value={meanDraft}
                    onChange={(e) => {
                      const raw = e.target.value
                      setMeanDraft(raw)
                      const parsed = parseFinite(raw)
                      if (parsed !== null) setMean(parsed)
                    }}
                    onBlur={() => {
                      const parsed = parseFinite(meanDraft)
                      const next = parsed ?? 50
                      setMean(next)
                      setMeanDraft(String(next))
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') generate()
                    }}
                    className="pt-mono text-center"
                  />
                </ToolField>
                <ToolField label={copy.stdDevLabel} className="w-24 sm:w-28">
                  <ToolInput
                    size="sm"
                    type="number"
                    step="0.5"
                    value={stdDevDraft}
                    onChange={(e) => {
                      const raw = e.target.value
                      setStdDevDraft(raw)
                      const parsed = parseFinite(raw)
                      if (parsed !== null) setStdDev(parsed)
                    }}
                    onBlur={() => {
                      const parsed = parseFinite(stdDevDraft)
                      const next = parsed !== null && parsed > 0 ? parsed : 15
                      setStdDev(next)
                      setStdDevDraft(String(next))
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') generate()
                    }}
                    className="pt-mono text-center"
                  />
                </ToolField>
              </>
            )}

            <ToolField label={copy.countLabel} className="w-24 sm:w-24">
              <ToolInput
                size="sm"
                type="number"
                min={1}
                max={5000}
                step={1}
                value={countDraft}
                onChange={(e) => {
                  const raw = e.target.value
                  setCountDraft(raw)
                  const parsed = parseFinite(raw)
                  if (parsed !== null && parsed >= 1 && parsed <= 5000) {
                    setCount(Math.trunc(parsed))
                  }
                }}
                onBlur={() => {
                  const parsed = parseFinite(countDraft)
                  const next = parsed !== null ? Math.max(1, Math.min(5000, Math.trunc(parsed))) : 1
                  setCount(next)
                  setCountDraft(String(next))
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') generate()
                }}
                className="pt-mono text-center"
              />
            </ToolField>

            <ToolButton variant="primary" onClick={generate} className="min-w-[144px]">
              <Sparkles className="h-4 w-4" />
              <span>{copy.generateBtn}</span>
            </ToolButton>
          </div>

          {/* Quick Range Presets */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {(
              [
                { label: copy.presetSingle, kind: 'integer', min: 1, max: 100, qty: 1 },
                { label: '1–100 (×10)', kind: 'integer', min: 1, max: 100, qty: 10 },
                { label: '1–1000 (×5)', kind: 'integer', min: 1, max: 1000, qty: 5 },
                { label: copy.presetDecimal, kind: 'decimal', min: 0, max: 1, qty: 10, dec: 2 },
              ] as const
            ).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--pt-ink-soft)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-95"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </ToolPanel>

      {/* Shortcut Hint (outside primary ToolPanel) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Distribution Histogram (below the fold once 5+ distinct values exist) */}
      {histogram.length > 0 && (
        <ToolPanel title={copy.distTitle}>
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
                <span className="pt-mono text-right text-xs font-bold tabular-nums text-[var(--pt-ink)]">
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
