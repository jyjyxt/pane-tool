import { useMemo, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'
const SAMPLE_NUMBER = '4096'

const NUMBER_BASE_COPY: Record<
  LocaleId,
  {
    inputEyebrow: string
    inputTitle: string
    sample: string
    clear: string
    valueLabel: string
    valuePlaceholder: string
    inputRadixLabel: string
    optBinary: string
    optOctal: string
    optDecimal: string
    optHex: string
    optBase32: string
    optBase36: string
    customRadixLabel: string
    invalidDigits: (base: number) => string
    conversionsEyebrow: string
    conversionsTitle: string
    outBinary: string
    outOctal: string
    outDecimal: string
    outHex: string
    outCustom: (base: number) => string
    emptyPrompt: string
  }
> = {
  en: {
    inputEyebrow: 'Arbitrary Precision (BigInt)',
    inputTitle: 'Input Number',
    sample: 'Sample',
    clear: 'Clear',
    valueLabel: 'Value',
    valuePlaceholder: 'Enter integer…',
    inputRadixLabel: 'Input Radix',
    optBinary: 'Binary (2)',
    optOctal: 'Octal (8)',
    optDecimal: 'Decimal (10)',
    optHex: 'Hexadecimal (16)',
    optBase32: 'Base 32',
    optBase36: 'Base 36',
    customRadixLabel: 'Custom Output Radix (2–36)',
    invalidDigits: (base) => `Invalid digits for base ${base}.`,
    conversionsEyebrow: 'Conversions',
    conversionsTitle: 'Converted Bases',
    outBinary: 'Binary (Base 2)',
    outOctal: 'Octal (Base 8)',
    outDecimal: 'Decimal (Base 10)',
    outHex: 'Hexadecimal (Base 16)',
    outCustom: (base) => `Custom (Base ${base})`,
    emptyPrompt: 'Enter a valid integer above to convert across bases.',
  },
  'zh-CN': {
    inputEyebrow: '任意精度 (BigInt)',
    inputTitle: '输入数值',
    sample: '示例',
    clear: '清空',
    valueLabel: '数值',
    valuePlaceholder: '输入整数…',
    inputRadixLabel: '输入进制',
    optBinary: '二进制 (2)',
    optOctal: '八进制 (8)',
    optDecimal: '十进制 (10)',
    optHex: '十六进制 (16)',
    optBase32: '32 进制',
    optBase36: '36 进制',
    customRadixLabel: '自定义输出进制 (2–36)',
    invalidDigits: (base) => `包含 ${base} 进制中无效的数字字符。`,
    conversionsEyebrow: '转换结果',
    conversionsTitle: '多进制结果',
    outBinary: '二进制 (Base 2)',
    outOctal: '八进制 (Base 8)',
    outDecimal: '十进制 (Base 10)',
    outHex: '十六进制 (Base 16)',
    outCustom: (base) => `自定义进制 (Base ${base})`,
    emptyPrompt: '在上方输入有效的整数，即可跨进制实时转换。',
  },
  ja: {
    inputEyebrow: '任意精度 (BigInt)',
    inputTitle: '入力数値',
    sample: 'サンプル',
    clear: 'クリア',
    valueLabel: '値',
    valuePlaceholder: '整数を入力…',
    inputRadixLabel: '入力基数',
    optBinary: '2進数 (2)',
    optOctal: '8進数 (8)',
    optDecimal: '10進数 (10)',
    optHex: '16進数 (16)',
    optBase32: '32進数',
    optBase36: '36進数',
    customRadixLabel: 'カスタム出力基数 (2–36)',
    invalidDigits: (base) => `${base}進数として無効な文字が含まれています。`,
    conversionsEyebrow: '変換結果',
    conversionsTitle: '各進数への変換結果',
    outBinary: '2進数 (Base 2)',
    outOctal: '8進数 (Base 8)',
    outDecimal: '10進数 (Base 10)',
    outHex: '16進数 (Base 16)',
    outCustom: (base) => `カスタム (Base ${base})`,
    emptyPrompt: '上に有効な整数を入力すると、各進数へ変換されます。',
  },
}

function parseBigIntRadix(raw: string, radix: number): bigint | null {
  const s = raw.trim().toLowerCase().replace(/_/g, '')
  if (!s) return null
  const negative = s.startsWith('-')
  const body = negative ? s.slice(1) : s
  if (!body) return null
  let acc = 0n
  const base = BigInt(radix)
  for (const ch of body) {
    const val = DIGITS.indexOf(ch)
    if (val < 0 || val >= radix) return null
    acc = acc * base + BigInt(val)
  }
  return negative ? -acc : acc
}

function parseCustomRadix(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const num = Number(trimmed)
  if (!Number.isFinite(num)) return null
  return Math.min(36, Math.max(2, Math.trunc(num)))
}

export function NumberBaseTool() {
  const copy = useLocalizedCopy(NUMBER_BASE_COPY)
  const [input, setInput] = useState('')
  const [inputBase, setInputBase] = useState(10)
  const [customBaseInput, setCustomBaseInput] = useState('36')

  const effectiveCustomBase = useMemo(
    () => parseCustomRadix(customBaseInput) ?? 2,
    [customBaseInput],
  )

  const parsed = useMemo(
    () => parseBigIntRadix(input, inputBase),
    [input, inputBase],
  )

  const outputs = useMemo(() => {
    if (parsed === null) return null
    return [
      { id: 'bin', label: copy.outBinary, value: parsed.toString(2) },
      { id: 'oct', label: copy.outOctal, value: parsed.toString(8) },
      { id: 'dec', label: copy.outDecimal, value: parsed.toString(10) },
      { id: 'hex', label: copy.outHex, value: parsed.toString(16).toUpperCase() },
      {
        id: 'custom',
        label: copy.outCustom(effectiveCustomBase),
        value: parsed.toString(effectiveCustomBase).toUpperCase(),
      },
    ]
  }, [parsed, effectiveCustomBase, copy])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.inputEyebrow}
        title={copy.inputTitle}
        actions={
          <>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setInputBase(10)
                setInput(SAMPLE_NUMBER)
              }}
            >
              {copy.sample}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setInput('')}>
              {copy.clear}
            </ToolButton>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ToolField label={copy.valueLabel} className="sm:col-span-1">
            <ToolInput
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLE_NUMBER}
            />
          </ToolField>
          <ToolField label={copy.inputRadixLabel}>
            <ToolSelect
              value={inputBase}
              onChange={(e) => setInputBase(Number(e.target.value))}
            >
              <option value={2}>{copy.optBinary}</option>
              <option value={8}>{copy.optOctal}</option>
              <option value={10}>{copy.optDecimal}</option>
              <option value={16}>{copy.optHex}</option>
              <option value={32}>{copy.optBase32}</option>
              <option value={36}>{copy.optBase36}</option>
            </ToolSelect>
          </ToolField>
          <ToolField label={copy.customRadixLabel}>
            <ToolInput
              type="number"
              min={2}
              max={36}
              step={1}
              value={customBaseInput}
              onChange={(e) => setCustomBaseInput(e.target.value)}
              onBlur={() => setCustomBaseInput(String(effectiveCustomBase))}
            />
          </ToolField>
        </div>

        {input.trim() !== '' && parsed === null && (
          <p className="mt-2 pt-mono text-xs text-[var(--pt-danger)]">
            {copy.invalidDigits(inputBase)}
          </p>
        )}
      </ToolPanel>

      <ToolPanel eyebrow={copy.conversionsEyebrow} title={copy.conversionsTitle}>
        <div className="space-y-2.5">
          {outputs ? (
            outputs.map((row) => (
              <div
                key={row.id}
                className="pt-row-card flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="pt-label">{row.label}</div>
                  <div className="pt-mono mt-0.5 text-sm font-bold break-all">
                    {row.value}
                  </div>
                </div>
                <CopyButton value={row.value} />
              </div>
            ))
          ) : (
            <p className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              {copy.emptyPrompt}
            </p>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
