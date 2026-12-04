import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'

export function PasswordGenerator() {
  const [length, setLength] = useState(24)
  const [upper, setUpper] = useState(true)
  const [lower, setLower] = useState(true)
  const [digits, setDigits] = useState(true)
  const [symbols, setSymbols] = useState(true)
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true)
  const [tokens, setTokens] = useState<string[]>([])

  const charset = useMemo(() => {
    let s = ''
    if (upper) s += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    if (lower) s += 'abcdefghijklmnopqrstuvwxyz'
    if (digits) s += '0123456789'
    if (symbols) s += '!@#$%^&*()-_=+[]{}|;:,.<>?'
    if (excludeAmbiguous) {
      s = s.replace(/[Il1O0o]/g, '')
    }
    return s
  }, [upper, lower, digits, symbols, excludeAmbiguous])

  const entropyBits = useMemo(() => {
    if (!charset.length) return 0
    return Math.round(length * Math.log2(charset.length))
  }, [length, charset.length])

  const strength =
    entropyBits >= 100
      ? { label: 'Very Strong', tone: 'success' as const }
      : entropyBits >= 64
        ? { label: 'Strong', tone: 'accent2' as const }
        : entropyBits >= 40
          ? { label: 'Moderate', tone: 'accent' as const }
          : { label: 'Weak', tone: 'danger' as const }

  const generate = useCallback(() => {
    if (!charset.length) {
      setTokens([])
      return
    }
    const batch: string[] = []
    for (let n = 0; n < 4; n++) {
      const rand = new Uint32Array(length)
      crypto.getRandomValues(rand)
      let out = ''
      for (let i = 0; i < length; i++) {
        out += charset[rand[i] % charset.length]
      }
      batch.push(out)
    }
    setTokens(batch)
  }, [charset, length])

  useEffect(() => {
    generate()
  }, [generate])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="Generator"
        title="Token & Password Rules"
        actions={
          <ToolButton variant="primary" size="sm" onClick={generate}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Generate New</span>
          </ToolButton>
        }
      >
        <div className="space-y-4">
          <ToolField label={`Length: ${length} characters`}>
            <input
              type="range"
              min={6}
              max={96}
              value={length}
              onChange={(e) => setLength(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <div className="flex flex-wrap gap-4">
            <ToolToggle checked={upper} onChange={setUpper} label="Uppercase (A-Z)" />
            <ToolToggle checked={lower} onChange={setLower} label="Lowercase (a-z)" />
            <ToolToggle checked={digits} onChange={setDigits} label="Digits (0-9)" />
            <ToolToggle checked={symbols} onChange={setSymbols} label="Symbols (!@#…)" />
            <ToolToggle
              checked={excludeAmbiguous}
              onChange={setExcludeAmbiguous}
              label="Exclude ambiguous (Il1O0)"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label="Charset Size" value={`${charset.length} chars`} />
            <StatTile label="Entropy" value={`${entropyBits} bits`} />
            <div
              className="flex flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span className="pt-label">Strength</span>
              <div className="mt-1">
                <ToolBadge tone={strength.tone}>{strength.label}</ToolBadge>
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="Output"
        title="Generated Secrets"
        actions={<CopyButton value={tokens.join('\n')} label="Copy All" />}
      >
        {tokens.length === 0 ? (
          <p className="text-xs text-[var(--pt-danger)]">
            Enable at least one character group to generate secrets.
          </p>
        ) : (
          <div className="space-y-2.5">
            {tokens.map((tok, i) => (
              <div
                key={`${tok}-${i}`}
                className="flex items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <span className="pt-mono text-sm font-semibold break-all text-[var(--pt-ink)]">
                  {tok}
                </span>
                <CopyButton value={tok} />
              </div>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
