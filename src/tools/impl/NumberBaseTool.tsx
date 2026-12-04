import { useMemo, useState } from 'react'
import {
  CopyButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'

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

export function NumberBaseTool() {
  const [input, setInput] = useState('4096')
  const [inputBase, setInputBase] = useState(10)
  const [customBase, setCustomBase] = useState(36)

  const parsed = useMemo(
    () => parseBigIntRadix(input, inputBase),
    [input, inputBase],
  )

  const outputs = useMemo(() => {
    if (parsed === null) return null
    return [
      { label: 'Binary (Base 2)', value: parsed.toString(2) },
      { label: 'Octal (Base 8)', value: parsed.toString(8) },
      { label: 'Decimal (Base 10)', value: parsed.toString(10) },
      { label: 'Hexadecimal (Base 16)', value: parsed.toString(16).toUpperCase() },
      {
        label: `Custom (Base ${customBase})`,
        value: parsed.toString(Math.min(36, Math.max(2, customBase))).toUpperCase(),
      },
    ]
  }, [parsed, customBase])

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="Arbitrary Precision (BigInt)" title="Input Number">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ToolField label="Value" className="sm:col-span-1">
            <ToolInput
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter integer…"
            />
          </ToolField>
          <ToolField label="Input Radix">
            <ToolSelect
              value={inputBase}
              onChange={(e) => setInputBase(Number(e.target.value))}
            >
              <option value={2}>Binary (2)</option>
              <option value={8}>Octal (8)</option>
              <option value={10}>Decimal (10)</option>
              <option value={16}>Hexadecimal (16)</option>
              <option value={32}>Base 32</option>
              <option value={36}>Base 36</option>
            </ToolSelect>
          </ToolField>
          <ToolField label="Custom Output Radix (2–36)">
            <ToolInput
              type="number"
              min={2}
              max={36}
              value={customBase}
              onChange={(e) =>
                setCustomBase(Math.min(36, Math.max(2, Number(e.target.value) || 2)))
              }
            />
          </ToolField>
        </div>

        {input.trim() !== '' && parsed === null && (
          <p className="mt-2 pt-mono text-xs text-[var(--pt-danger)]">
            Invalid digits for base {inputBase}.
          </p>
        )}
      </ToolPanel>

      <ToolPanel eyebrow="Conversions" title="Converted Bases">
        <div className="space-y-2.5">
          {outputs ? (
            outputs.map((row) => (
              <div
                key={row.label}
                className="flex flex-col gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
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
              Enter a valid integer above to convert across bases.
            </p>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
