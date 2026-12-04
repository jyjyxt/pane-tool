import { useMemo, useState } from 'react'
import {
  ToolBadge,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'

const PRESETS = [
  { label: 'Booth Codes', pattern: '([A-F])-(\\d{2})', flags: 'g' },
  { label: 'Emails', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', flags: 'gi' },
  { label: 'HEX Colors', pattern: '#[0-9a-fA-F]{6}\\b', flags: 'g' },
  { label: 'ISO Dates', pattern: '(\\d{4})-(\\d{2})-(\\d{2})', flags: 'g' },
]

export function RegexTester() {
  const [pattern, setPattern] = useState('([A-F])-(\\d{2})')
  const [flags, setFlags] = useState('g')
  const [sample, setSample] = useState(
    'Booths A-01 (Hash), B-04 (Color #A83A26), C-01 (JSON), and F-02 (QR) open on 2026-12-04. Contact team@panetool.dev.',
  )
  const [replacement, setReplacement] = useState('[$1:$2]')

  const evaluation = useMemo(() => {
    if (!pattern) {
      return {
        error: null,
        matches: [] as Array<{ full: string; index: number; groups: string[] }>,
        segments: [{ text: sample, match: false }],
        replaced: sample,
      }
    }
    try {
      const safeFlags = flags.includes('g') ? flags : `${flags}g`
      const regex = new RegExp(pattern, safeFlags)
      const matches: Array<{ full: string; index: number; groups: string[] }> = []
      const segments: Array<{ text: string; match: boolean }> = []

      let lastIndex = 0
      let guard = 0
      let m: RegExpExecArray | null
      while ((m = regex.exec(sample)) !== null && guard < 500) {
        guard++
        const start = m.index
        const full = m[0]
        if (start > lastIndex) {
          segments.push({ text: sample.slice(lastIndex, start), match: false })
        }
        segments.push({ text: full, match: true })
        matches.push({ full, index: start, groups: m.slice(1) })
        lastIndex = start + full.length
        if (full.length === 0) {
          regex.lastIndex++
        }
        if (!flags.includes('g')) break
      }
      if (lastIndex < sample.length) {
        segments.push({ text: sample.slice(lastIndex), match: false })
      }
      const userRegex = new RegExp(pattern, flags)
      const replaced = sample.replace(userRegex, replacement)
      return { error: null, matches, segments, replaced }
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Invalid regular expression',
        matches: [],
        segments: [{ text: sample, match: false }],
        replaced: '',
      }
    }
  }, [pattern, flags, sample, replacement])

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="Pattern Engine" title="Regular Expression">
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_110px]">
            <ToolField label="Pattern">
              <ToolInput
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                placeholder="[a-z]+"
              />
            </ToolField>
            <ToolField label="Flags">
              <ToolInput
                value={flags}
                onChange={(e) => setFlags(e.target.value)}
                placeholder="gim"
              />
            </ToolField>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setPattern(p.pattern)
                  setFlags(p.flags)
                }}
                className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[11px] hover:border-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {p.label}
              </button>
            ))}
          </div>

          {evaluation.error && (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">
              {evaluation.error}
            </p>
          )}

          <ToolField label="Test String">
            <ToolTextarea
              rows={4}
              value={sample}
              onChange={(e) => setSample(e.target.value)}
            />
          </ToolField>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow="Live Preview"
          title="Highlighted Matches"
          actions={
            <ToolBadge tone={evaluation.matches.length > 0 ? 'accent' : 'neutral'}>
              {evaluation.matches.length} matches
            </ToolBadge>
          }
        >
          <div
            className="min-h-[120px] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs leading-relaxed whitespace-pre-wrap break-words"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            {evaluation.segments.map((seg, i) =>
              seg.match ? (
                <mark
                  key={i}
                  className="bg-[var(--pt-accent)] px-0.5 text-[var(--pt-accent-ink)]"
                >
                  {seg.text || '∅'}
                </mark>
              ) : (
                <span key={i}>{seg.text}</span>
              ),
            )}
          </div>
        </ToolPanel>

        <ToolPanel eyebrow="Substitution" title="Replace Preview">
          <div className="space-y-3">
            <ToolField label="Replacement Template ($1, $2…)">
              <ToolInput
                value={replacement}
                onChange={(e) => setReplacement(e.target.value)}
              />
            </ToolField>
            <div
              className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs leading-relaxed whitespace-pre-wrap break-words"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {evaluation.replaced}
            </div>
          </div>
        </ToolPanel>
      </div>

      {evaluation.matches.length > 0 && (
        <ToolPanel eyebrow="Inspect" title="Match & Capture Groups">
          <div className="divide-y divide-[var(--pt-border-subtle)] pt-mono text-xs">
            {evaluation.matches.map((m, i) => (
              <div key={i} className="flex flex-wrap items-center gap-3 py-2">
                <span className="font-bold text-[var(--pt-accent)]">#{i + 1}</span>
                <span className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2 py-0.5 font-semibold">
                  {m.full}
                </span>
                <span className="text-[var(--pt-ink-muted)]">@ index {m.index}</span>
                {m.groups.length > 0 && (
                  <span className="text-[var(--pt-ink-soft)]">
                    groups: [{m.groups.map((g) => `"${g}"`).join(', ')}]
                  </span>
                )}
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
