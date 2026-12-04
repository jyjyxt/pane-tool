import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'

function tokenizeWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-./]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

function capitalize(w: string): string {
  return w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''
}

export function CaseConverter() {
  const [text, setText] = useState('ukiyoeBlockRegistration_toolCard')

  const transforms = useMemo(() => {
    const words = tokenizeWords(text)
    const lower = words.map((w) => w.toLowerCase())
    return [
      {
        label: 'camelCase',
        value: lower.map((w, i) => (i === 0 ? w : capitalize(w))).join(''),
      },
      {
        label: 'PascalCase',
        value: lower.map(capitalize).join(''),
      },
      {
        label: 'snake_case',
        value: lower.join('_'),
      },
      {
        label: 'kebab-case',
        value: lower.join('-'),
      },
      {
        label: 'CONSTANT_CASE',
        value: lower.map((w) => w.toUpperCase()).join('_'),
      },
      {
        label: 'dot.case',
        value: lower.join('.'),
      },
      {
        label: 'Title Case',
        value: lower.map(capitalize).join(' '),
      },
      {
        label: 'UPPERCASE',
        value: text.toUpperCase(),
      },
    ]
  }, [text])

  const stats = useMemo(() => {
    const chars = text.length
    const bytes = new TextEncoder().encode(text).length
    const words = text.trim() ? text.trim().split(/\s+/).length : 0
    const lines = text ? text.split('\n').length : 0
    return { chars, bytes, words, lines }
  }, [text])

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="Text Input" title="Source & Metrics">
        <div className="space-y-4">
          <ToolField label="Text to Transform">
            <ToolTextarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter any identifier or sentence…"
            />
          </ToolField>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Characters" value={stats.chars} />
            <StatTile label="UTF-8 Bytes" value={stats.bytes} />
            <StatTile label="Words" value={stats.words} />
            <StatTile label="Lines" value={stats.lines} />
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="Identifier Cases" title="Converted Formats">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {transforms.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="min-w-0">
                <div className="pt-label">{item.label}</div>
                <div className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                  {item.value || '—'}
                </div>
              </div>
              <CopyButton value={item.value} />
            </div>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
