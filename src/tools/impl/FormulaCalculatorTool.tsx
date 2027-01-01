import { Check, Copy, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import type { ToolEngineProps } from '#/tools/types'

export interface FormulaInputSpec {
  key: string
  label: string
  defaultValue: number
  min?: number
  max?: number
  step?: number
  unit?: string
}

export interface FormulaOutputSpec {
  label: string
  formula: string
  unit?: string
  precision?: number
}

export interface FormulaCalculatorEngineConfig {
  inputs: FormulaInputSpec[]
  outputs: FormulaOutputSpec[]
  formulaNote?: string
}

const MATH_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  abs: Math.abs,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  sqrt: Math.sqrt,
  pow: Math.pow,
  min: Math.min,
  max: Math.max,
  log: Math.log,
  log10: Math.log10,
  exp: Math.exp,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
}

const MATH_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'comma' }

function tokenize(expr: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < expr.length) {
    const ch = expr[i]
    if (/\s/.test(ch)) {
      i++
      continue
    }
    if (/[0-9.]/.test(ch)) {
      let j = i
      while (j < expr.length && /[0-9.eE+-]/.test(expr[j])) {
        if ((expr[j] === '+' || expr[j] === '-') && expr[j - 1] !== 'e' && expr[j - 1] !== 'E') {
          break
        }
        j++
      }
      const num = Number(expr.slice(i, j))
      if (!Number.isFinite(num)) throw new Error('Invalid number')
      tokens.push({ type: 'num', value: num })
      i = j
      continue
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i
      while (j < expr.length && /[a-zA-Z0-9_]/.test(expr[j])) j++
      tokens.push({ type: 'ident', value: expr.slice(i, j) })
      i = j
      continue
    }
    if ('+-*/^%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch })
      i++
      continue
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch })
      i++
      continue
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' })
      i++
      continue
    }
    throw new Error(`Unexpected token: ${ch}`)
  }
  return tokens
}

/**
 * Safe recursive-descent math expression evaluator (no eval / no Function constructor).
 */
function evaluateFormula(expression: string, vars: Record<string, number>): number {
  const tokens = tokenize(expression)
  let pos = 0

  const peek = () => tokens[pos]
  const consume = () => tokens[pos++]

  function parseExpr(): number {
    let left = parseTerm()
    while (peek()?.type === 'op' && (peek() as { value: string }).value === '+' || peek()?.type === 'op' && (peek() as { value: string }).value === '-') {
      const op = (consume() as { value: string }).value
      const right = parseTerm()
      left = op === '+' ? left + right : left - right
    }
    return left
  }

  function parseTerm(): number {
    let left = parsePower()
    while (
      peek()?.type === 'op' &&
      ['*', '/', '%'].includes((peek() as { value: string }).value)
    ) {
      const op = (consume() as { value: string }).value
      const right = parsePower()
      if (op === '*') left *= right
      else if (op === '/') left = right === 0 ? Number.NaN : left / right
      else left = right === 0 ? Number.NaN : left % right
    }
    return left
  }

  function parsePower(): number {
    const base = parseUnary()
    if (peek()?.type === 'op' && (peek() as { value: string }).value === '^') {
      consume()
      return Math.pow(base, parsePower())
    }
    return base
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && ((peek() as { value: string }).value === '+' || (peek() as { value: string }).value === '-')) {
      const op = (consume() as { value: string }).value
      const val = parseUnary()
      return op === '-' ? -val : val
    }
    return parsePrimary()
  }

  function parsePrimary(): number {
    const tok = peek()
    if (!tok) return Number.NaN
    if (tok.type === 'num') {
      consume()
      return tok.value
    }
    if (tok.type === 'ident') {
      consume()
      const next = peek()
      if (next?.type === 'paren' && next.value === '(') {
        consume()
        const args: number[] = []
        if (!(peek()?.type === 'paren' && (peek() as { value: string }).value === ')')) {
          args.push(parseExpr())
          while (peek()?.type === 'comma') {
            consume()
            args.push(parseExpr())
          }
        }
        const close = consume()
        if (!close || close.type !== 'paren' || close.value !== ')') {
          throw new Error('Missing closing parenthesis')
        }
        const fn = MATH_FUNCTIONS[tok.value.toLowerCase()]
        if (!fn) throw new Error(`Unknown function: ${tok.value}`)
        return fn(...args)
      }
      if (tok.value in vars) return vars[tok.value]
      const constant = MATH_CONSTANTS[tok.value.toLowerCase()]
      if (constant !== undefined) return constant
      return Number.NaN
    }
    if (tok.type === 'paren' && tok.value === '(') {
      consume()
      const val = parseExpr()
      const close = consume()
      if (!close || close.type !== 'paren' || close.value !== ')') {
        throw new Error('Missing closing parenthesis')
      }
      return val
    }
    throw new Error('Unexpected token in expression')
  }

  const result = parseExpr()
  return Number.isFinite(result) ? result : Number.NaN
}

const DEFAULT_CONFIG: FormulaCalculatorEngineConfig = {
  inputs: [
    { key: 'a', label: 'Initial Value', defaultValue: 100 },
    { key: 'b', label: 'Final Value', defaultValue: 125 },
  ],
  outputs: [
    { label: 'Difference', formula: 'b - a', precision: 4 },
    { label: 'Percentage Change', formula: '((b - a) / a) * 100', unit: '%', precision: 2 },
  ],
  formulaNote: 'Percentage Change = ((Final - Initial) / Initial) × 100',
}

interface CopyStrings {
  inputsEyebrow: string
  inputsTitle: string
  resultsEyebrow: string
  resultsTitle: string
  reset: string
  copyAll: string
  copied: string
  formulaLabel: string
}

const COPY: Record<LocaleId, CopyStrings> = {
  en: {
    inputsEyebrow: 'PARAMETERS',
    inputsTitle: 'Inputs',
    resultsEyebrow: 'CALCULATED OUTPUT',
    resultsTitle: 'Results',
    reset: 'Reset',
    copyAll: 'Copy Results',
    copied: 'Copied',
    formulaLabel: 'Formula',
  },
  'zh-CN': {
    inputsEyebrow: '参数输入',
    inputsTitle: '计算参数',
    resultsEyebrow: '实时结果',
    resultsTitle: '计算输出',
    reset: '重置',
    copyAll: '复制结果',
    copied: '已复制',
    formulaLabel: '公式说明',
  },
  ja: {
    inputsEyebrow: 'パラメータ',
    inputsTitle: '入力値',
    resultsEyebrow: '計算結果',
    resultsTitle: '出力',
    reset: 'リセット',
    copyAll: '結果をコピー',
    copied: 'コピー済み',
    formulaLabel: '計算式',
  },
}

export function FormulaCalculatorTool({
  config,
}: ToolEngineProps<FormulaCalculatorEngineConfig> = {}) {
  const copy = useLocalizedCopy(COPY)
  const spec = config?.inputs?.length && config?.outputs?.length ? config : DEFAULT_CONFIG

  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(spec.inputs.map((inp) => [inp.key, String(inp.defaultValue)])),
  )
  const [copied, setCopied] = useState(false)

  const numericVars = useMemo(() => {
    const out: Record<string, number> = {}
    for (const inp of spec.inputs) {
      const n = Number(values[inp.key])
      out[inp.key] = Number.isFinite(n) ? n : Number.NaN
    }
    return out
  }, [spec.inputs, values])

  const computedOutputs = useMemo(
    () =>
      spec.outputs.map((outSpec) => {
        try {
          const val = evaluateFormula(outSpec.formula, numericVars)
          const formatted = Number.isFinite(val)
            ? Number(val.toFixed(outSpec.precision ?? 4)).toString()
            : '—'
          return { ...outSpec, formatted }
        } catch {
          return { ...outSpec, formatted: '—' }
        }
      }),
    [spec.outputs, numericVars],
  )

  const handleReset = () => {
    setValues(
      Object.fromEntries(spec.inputs.map((inp) => [inp.key, String(inp.defaultValue)])),
    )
  }

  const handleCopyAll = async () => {
    const lines = computedOutputs.map(
      (o) => `${o.label}: ${o.formatted}${o.unit ? ` ${o.unit}` : ''}`,
    )
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      trackToolOutput('copy')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.inputsEyebrow}
        title={copy.inputsTitle}
        actions={
          <ToolButton variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{copy.reset}</span>
          </ToolButton>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {spec.inputs.map((inp) => (
            <ToolField
              key={inp.key}
              label={inp.unit ? `${inp.label} (${inp.unit})` : inp.label}
            >
              <ToolInput
                type="number"
                min={inp.min}
                max={inp.max}
                step={inp.step ?? 'any'}
                value={values[inp.key] ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [inp.key]: e.target.value }))
                }
              />
            </ToolField>
          ))}
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.resultsEyebrow}
        title={copy.resultsTitle}
        actions={
          <ToolButton variant="primary" size="sm" onClick={handleCopyAll}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? copy.copied : copy.copyAll}</span>
          </ToolButton>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {computedOutputs.map((out) => (
            <StatTile
              key={out.label}
              label={out.label}
              value={out.unit ? `${out.formatted} ${out.unit}` : out.formatted}
            />
          ))}
        </div>
        {spec.formulaNote && (
          <p className="mt-4 border-t border-[var(--pt-border-subtle)] pt-3 pt-mono text-xs text-[var(--pt-ink-muted)]">
            {copy.formulaLabel}: {spec.formulaNote}
          </p>
        )}
      </ToolPanel>
    </div>
  )
}
