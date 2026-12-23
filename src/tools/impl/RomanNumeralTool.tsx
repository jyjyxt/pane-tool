import { AlertTriangle, ArrowLeftRight, CheckCircle2, Sparkles } from 'lucide-react'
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
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface BreakdownStep {
  symbol: string
  value: number
  isSubtractive: boolean
  runningTotal: number
}

const ROMAN_PAIRS: ReadonlyArray<[string, number, boolean]> = [
  ['M', 1000, false],
  ['CM', 900, true],
  ['D', 500, false],
  ['CD', 400, true],
  ['C', 100, false],
  ['XC', 90, true],
  ['L', 50, false],
  ['XL', 40, true],
  ['X', 10, false],
  ['IX', 9, true],
  ['V', 5, false],
  ['IV', 4, true],
  ['I', 1, false],
]

const SINGLE_VALS: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
}

const CANONICAL_ROMAN_RE = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/

function intToRoman(num: number): { roman: string; steps: BreakdownStep[] } | null {
  if (!Number.isInteger(num) || num < 1 || num > 3999) return null
  let remaining = num
  let total = 0
  const symbols: string[] = []
  const steps: BreakdownStep[] = []

  for (const [sym, val, isSub] of ROMAN_PAIRS) {
    while (remaining >= val) {
      symbols.push(sym)
      remaining -= val
      total += val
      steps.push({ symbol: sym, value: val, isSubtractive: isSub, runningTotal: total })
    }
  }
  return { roman: symbols.join(''), steps }
}

function romanToInt(raw: string): {
  value: number | null
  canonical: string | null
  isCanonical: boolean
  error: string | null
  outOfRange: boolean
  steps: BreakdownStep[]
} {
  const s = raw.trim().toUpperCase()
  if (!s) {
    return { value: null, canonical: null, isCanonical: false, error: null, outOfRange: false, steps: [] }
  }
  if (!/^[IVXLCDM]+$/.test(s)) {
    return {
      value: null,
      canonical: null,
      isCanonical: false,
      error: 'Only Roman numeral characters I, V, X, L, C, D, M are allowed.',
      outOfRange: false,
      steps: [],
    }
  }

  let total = 0
  const steps: BreakdownStep[] = []
  let i = 0
  while (i < s.length) {
    const cur = SINGLE_VALS[s[i]]
    const next = i + 1 < s.length ? SINGLE_VALS[s[i + 1]] : 0
    if (next > cur) {
      const val = next - cur
      total += val
      steps.push({ symbol: s.slice(i, i + 2), value: val, isSubtractive: true, runningTotal: total })
      i += 2
    } else {
      total += cur
      steps.push({ symbol: s[i], value: cur, isSubtractive: false, runningTotal: total })
      i += 1
    }
  }

  if (total < 1 || total > 3999) {
    return {
      value: null,
      canonical: null,
      isCanonical: false,
      error: 'Roman numeral value must be between 1 and 3,999 (I – MMMCMXCIX).',
      outOfRange: true,
      steps: [],
    }
  }

  const isCanonical = CANONICAL_ROMAN_RE.test(s)
  const canonical = intToRoman(total)?.roman ?? null
  return { value: total, canonical, isCanonical, error: null, outOfRange: false, steps }
}

const SAMPLE_BATCH = `1984
1999
2026
42
MMXXV
MCMXCIX
CDXLIV
XLII`

const QUICK_EXAMPLES = [
  { num: 4, label: 'IV (4)' },
  { num: 42, label: 'XLII (42)' },
  { num: 99, label: 'XCIX (99)' },
  { num: 444, label: 'CDXLIV (444)' },
  { num: 1999, label: 'MCMXCIX (1999)' },
  { num: 2026, label: 'MMXXVI (2026)' },
  { num: 3999, label: 'MMMCMXCIX (3999)' },
]

const REFERENCE_SYMBOLS = [
  { sym: 'I', val: 1, sub: 'IV = 4, IX = 9' },
  { sym: 'V', val: 5, sub: 'Never repeated' },
  { sym: 'X', val: 10, sub: 'XL = 40, XC = 90' },
  { sym: 'L', val: 50, sub: 'Never repeated' },
  { sym: 'C', val: 100, sub: 'CD = 400, CM = 900' },
  { sym: 'D', val: 500, sub: 'Never repeated' },
  { sym: 'M', val: 1000, sub: 'Up to MMM (3000)' },
]

const COPY: Record<
  LocaleId,
  {
    converterTitle: string
    breakdownTitle: string
    batchTitle: string
    refTitle: string
    arabicLabel: string
    romanLabel: string
    arabicRange: string
    canonicalBadge: string
    nonCanonicalWarn: string
    useCanonical: string
    stepSymbol: string
    stepRule: string
    stepValue: string
    stepRunning: string
    ruleAdd: string
    ruleSub: string
    batchInput: string
    batchOutput: string
    loadSample: string
    invalidRange: string
    statArabic: string
    statRoman: string
    statTokens: string
  }
> = {
  en: {
    converterTitle: 'Arabic ↔ Roman Numeral Converter',
    breakdownTitle: 'Step-by-Step Decomposition',
    batchTitle: 'Bulk Line-by-Line Converter',
    refTitle: 'Roman Numeral Reference',
    arabicLabel: 'Arabic Integer (1 – 3999)',
    romanLabel: 'Roman Numeral (I – MMMCMXCIX)',
    arabicRange: 'Standard classical range: 1 to 3,999',
    canonicalBadge: 'Canonical Standard',
    nonCanonicalWarn: 'Non-standard Roman form detected. Standard canonical notation is:',
    useCanonical: 'Fix to Canonical',
    stepSymbol: 'Token',
    stepRule: 'Rule',
    stepValue: 'Value',
    stepRunning: 'Running Total',
    ruleAdd: 'Additive',
    ruleSub: 'Subtractive',
    batchInput: 'Mixed Arabic & Roman Lines',
    batchOutput: 'Converted Results',
    loadSample: 'Sample List',
    invalidRange: 'Enter a whole number between 1 and 3,999.',
    statArabic: 'Arabic Value',
    statRoman: 'Roman Numeral',
    statTokens: 'Additive / Subtractive Steps',
  },
  'zh-CN': {
    converterTitle: '阿拉伯数字 ↔ 罗马数字实时互转',
    breakdownTitle: '逐位构词与加减法则拆解',
    batchTitle: '批量多行混合转换',
    refTitle: '罗马数字基数速查表',
    arabicLabel: '阿拉伯整数 (1 – 3999)',
    romanLabel: '罗马数字 (I – MMMCMXCIX)',
    arabicRange: '标准罗马数字范围：1 至 3,999',
    canonicalBadge: '符合标准写法',
    nonCanonicalWarn: '检测到非标准写法，规范的罗马数字应为：',
    useCanonical: '一键规范化',
    stepSymbol: '符号段',
    stepRule: '组合规则',
    stepValue: '分项数值',
    stepRunning: '累计结果',
    ruleAdd: '加法叠加',
    ruleSub: '左减右加',
    batchInput: '每行输入阿拉伯或罗马数字',
    batchOutput: '批量转换结果',
    loadSample: '载入示例',
    invalidRange: '请输入 1 到 3,999 之间的正整数。',
    statArabic: '阿拉伯数值',
    statRoman: '罗马数字',
    statTokens: '拆解步骤数',
  },
  ja: {
    converterTitle: 'アラビア数字 ↔ ローマ数字 双方向変換',
    breakdownTitle: 'ステップ別分解（加算・減算則）',
    batchTitle: '複数行の一括変換',
    refTitle: 'ローマ数字リファレンス',
    arabicLabel: 'アラビア数字 (1 – 3999)',
    romanLabel: 'ローマ数字 (I – MMMCMXCIX)',
    arabicRange: '標準範囲: 1 〜 3,999',
    canonicalBadge: '標準表記',
    nonCanonicalWarn: '非標準表記が検出されました。標準のローマ数字表記:',
    useCanonical: '標準表記に修正',
    stepSymbol: '記号',
    stepRule: '規則',
    stepValue: '値',
    stepRunning: '累計',
    ruleAdd: '加算則',
    ruleSub: '減算則',
    batchInput: '数字またはローマ数字を1行ずつ入力',
    batchOutput: '一括変換結果',
    loadSample: 'サンプル',
    invalidRange: '1 〜 3,999 の整数を入力してください。',
    statArabic: 'アラビア数字',
    statRoman: 'ローマ数字',
    statTokens: '構成トークン数',
  },
}

export function RomanNumeralTool() {
  const copy = useLocalizedCopy(COPY)

  const [arabicInput, setArabicInput] = useState('')
  const [romanInput, setRomanInput] = useState('')
  const [lastEdited, setLastEdited] = useState<'arabic' | 'roman'>('arabic')
  const [batchText, setBatchText] = useState('')

  const activeResult = useMemo(() => {
    if (lastEdited === 'arabic') {
      const n = Number(arabicInput.trim())
      const res = intToRoman(n)
      if (!res) {
        return {
          arabic: null as number | null,
          roman: null as string | null,
          canonical: null as string | null,
          isCanonical: false,
          error: arabicInput.trim() ? copy.invalidRange : null,
          steps: [] as BreakdownStep[],
        }
      }
      return {
        arabic: n,
        roman: res.roman,
        canonical: res.roman,
        isCanonical: true,
        error: null,
        steps: res.steps,
      }
    }

    const parsed = romanToInt(romanInput)
    return {
      arabic: parsed.value,
      roman: parsed.value !== null ? romanInput.trim().toUpperCase() : null,
      canonical: parsed.canonical,
      isCanonical: parsed.isCanonical,
      error: parsed.outOfRange ? copy.invalidRange : parsed.error,
      steps: parsed.steps,
    }
  }, [lastEdited, arabicInput, romanInput, copy.invalidRange])

  const handleArabicChange = (val: string) => {
    setLastEdited('arabic')
    setArabicInput(val)
    const trimmed = val.trim()
    if (!trimmed) {
      setRomanInput('')
      return
    }
    const n = Number(trimmed)
    const res = intToRoman(n)
    setRomanInput(res ? res.roman : '')
  }

  const handleRomanChange = (val: string) => {
    setLastEdited('roman')
    const upper = val.toUpperCase()
    setRomanInput(upper)
    const parsed = romanToInt(upper)
    setArabicInput(parsed.value !== null ? String(parsed.value) : '')
  }

  const batchOutput = useMemo(() => {
    return batchText
      .split(/\r?\n/)
      .map((line) => {
        const trimmed = line.trim()
        if (!trimmed) return ''
        if (/^\d+$/.test(trimmed)) {
          const n = Number(trimmed)
          const res = intToRoman(n)
          return res ? `${trimmed} → ${res.roman}` : `${trimmed} → [out of range 1..3999]`
        }
        const parsed = romanToInt(trimmed)
        if (parsed.value !== null) {
          const note = !parsed.isCanonical && parsed.canonical ? ` (canonical: ${parsed.canonical})` : ''
          return `${trimmed.toUpperCase()} → ${parsed.value}${note}`
        }
        if (parsed.outOfRange) {
          return `${trimmed.toUpperCase()} → [out of range 1..3999]`
        }
        return `${trimmed} → [invalid]`
      })
      .join('\n')
  }, [batchText])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <StatTile label={copy.statArabic} value={activeResult.arabic ?? '—'} />
        <StatTile label={copy.statRoman} value={activeResult.canonical ?? activeResult.roman ?? '—'} />
        <StatTile label={copy.statTokens} value={activeResult.steps.length} />
      </div>

      <ToolPanel
        title={copy.converterTitle}
        actions={
          <div className="flex items-center gap-2">
            {activeResult.roman && <CopyButton value={activeResult.canonical ?? activeResult.roman} />}
          </div>
        }
      >
        <div className="grid items-end gap-3 md:grid-cols-11">
          <ToolField label={copy.arabicLabel} hint={copy.arabicRange} className="md:col-span-5">
            <ToolInput
              type="text"
              inputMode="numeric"
              value={arabicInput}
              onChange={(e) => handleArabicChange(e.target.value)}
              placeholder="2026"
              className="pt-mono text-base font-bold"
            />
          </ToolField>

          <div className="flex justify-center pb-2 md:col-span-1">
            <ArrowLeftRight className="h-5 w-5 text-[var(--pt-ink-muted)]" />
          </div>

          <ToolField label={copy.romanLabel} className="md:col-span-5">
            <ToolInput
              value={romanInput}
              onChange={(e) => handleRomanChange(e.target.value)}
              placeholder="MMXXVI"
              className="pt-mono text-base font-bold tracking-wider uppercase"
            />
          </ToolField>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_EXAMPLES.map((ex) => (
            <ToolButton
              key={ex.num}
              variant="secondary"
              size="sm"
              onClick={() => handleArabicChange(String(ex.num))}
            >
              {ex.label}
            </ToolButton>
          ))}
        </div>

        {activeResult.error && (
          <div className="mt-3 flex items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{activeResult.error}</span>
          </div>
        )}

        {!activeResult.error && activeResult.arabic !== null && (
          <div className="mt-3">
            {activeResult.isCanonical ? (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--pt-success)]">
                <CheckCircle2 className="h-4 w-4" />
                <span>{copy.canonicalBadge}</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.nonCanonicalWarn}</span>
                  <strong className="pt-mono">{activeResult.canonical}</strong>
                </div>
                {activeResult.canonical && (
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => handleRomanChange(activeResult.canonical!)}
                  >
                    {copy.useCanonical}
                  </ToolButton>
                )}
              </div>
            )}
          </div>
        )}
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel title={copy.breakdownTitle} className="lg:col-span-7">
          {activeResult.steps.length > 0 ? (
            <div className="overflow-x-auto border border-[var(--pt-border)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[var(--pt-surface-alt)]">
                  <tr>
                    <th className="border-b border-[var(--pt-border)] px-3 py-2">{copy.stepSymbol}</th>
                    <th className="border-b border-[var(--pt-border)] px-3 py-2">{copy.stepRule}</th>
                    <th className="border-b border-[var(--pt-border)] px-3 py-2 text-right">{copy.stepValue}</th>
                    <th className="border-b border-[var(--pt-border)] px-3 py-2 text-right">{copy.stepRunning}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeResult.steps.map((st, idx) => (
                    <tr key={idx} className="border-b border-[var(--pt-border)] last:border-b-0">
                      <td className="px-3 py-2 pt-mono text-sm font-bold text-[var(--pt-ink)]">
                        {st.symbol}
                      </td>
                      <td className="px-3 py-2">
                        <ToolBadge tone={st.isSubtractive ? 'accent' : 'neutral'}>
                          {st.isSubtractive ? copy.ruleSub : copy.ruleAdd}
                        </ToolBadge>
                      </td>
                      <td className="px-3 py-2 text-right pt-mono font-semibold text-[var(--pt-ink)]">
                        {`+${st.value}`}
                      </td>
                      <td className="px-3 py-2 text-right pt-mono text-[var(--pt-ink-muted)]">
                        {st.runningTotal}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.invalidRange}</p>
          )}
        </ToolPanel>

        <ToolPanel title={copy.refTitle} className="lg:col-span-5">
          <div className="grid grid-cols-1 gap-1.5">
            {REFERENCE_SYMBOLS.map((item) => (
              <div
                key={item.sym}
                className="flex items-center justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1.5 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="pt-mono w-6 text-center text-sm font-black text-[var(--pt-accent)]">
                    {item.sym}
                  </span>
                  <span className="pt-mono font-bold text-[var(--pt-ink)]">{item.val}</span>
                </div>
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">{item.sub}</span>
              </div>
            ))}
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        title={copy.batchTitle}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton variant="ghost" size="sm" onClick={() => setBatchText(SAMPLE_BATCH)}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.loadSample}</span>
            </ToolButton>
            <CopyButton value={batchOutput} />
          </div>
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          <ToolField label={copy.batchInput}>
            <ToolTextarea
              rows={7}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder={SAMPLE_BATCH}
              spellCheck={false}
              className="pt-mono text-xs"
            />
          </ToolField>
          <ToolField label={copy.batchOutput}>
            <CodeOutput value={batchOutput} copyable={false} className="min-h-[168px]" />
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
