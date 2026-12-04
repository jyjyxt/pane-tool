import { useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'

const SAMPLE_JSON = `{"name":"PaneTool","version":"1.0.0","themes":["ukiyoe","doujin"],"features":{"offline":true,"zeroTelemetry":true,"toolsCount":21},"meta":{"framework":"TanStack Start","license":"MIT"}}`

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep)
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    return Object.keys(obj)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortKeysDeep(obj[key])
        return acc
      }, {})
  }
  return value
}

function measureJson(val: unknown): { keys: number; depth: number } {
  if (val === null || typeof val !== 'object') return { keys: 0, depth: 0 }
  if (Array.isArray(val)) {
    let keys = 0
    let maxD = 0
    for (const item of val) {
      const m = measureJson(item)
      keys += m.keys
      maxD = Math.max(maxD, m.depth)
    }
    return { keys, depth: maxD + 1 }
  }
  const entries = Object.entries(val as Record<string, unknown>)
  let keys = entries.length
  let maxD = 0
  for (const [, v] of entries) {
    const m = measureJson(v)
    keys += m.keys
    maxD = Math.max(maxD, m.depth)
  }
  return { keys, depth: maxD + 1 }
}

export function JsonFormatter() {
  const [raw, setRaw] = useState(SAMPLE_JSON)
  const [indent, setIndent] = useState<'2' | '4' | '0'>('2')
  const [sortKeys, setSortKeys] = useState(false)

  const parsed = useMemo(() => {
    if (!raw.trim()) return { output: '', error: null, stats: null }
    try {
      const obj = JSON.parse(raw)
      const normalized = sortKeys ? sortKeysDeep(obj) : obj
      const spaces = Number(indent)
      const output = JSON.stringify(normalized, null, spaces)
      const metrics = measureJson(obj)
      return {
        output,
        error: null,
        stats: {
          bytes: new TextEncoder().encode(output).length,
          keys: metrics.keys,
          depth: metrics.depth,
        },
      }
    } catch (err) {
      return {
        output: '',
        error: err instanceof Error ? err.message : 'Invalid JSON',
        stats: null,
      }
    }
  }, [raw, indent, sortKeys])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="Formatter Controls"
        title="JSON Prettifier & Minifier"
        actions={
          <>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setRaw(SAMPLE_JSON)}
            >
              Sample
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setRaw('')}>
              Clear
            </ToolButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-52">
              <ToolField label="Indentation">
                <ToolSelect
                  value={indent}
                  onChange={(e) => setIndent(e.target.value as '2' | '4' | '0')}
                >
                  <option value="2">2 Spaces (Pretty)</option>
                  <option value="4">4 Spaces (Wide)</option>
                  <option value="0">Minified (Compact)</option>
                </ToolSelect>
              </ToolField>
            </div>
            <div className="pt-4">
              <ToolToggle
                checked={sortKeys}
                onChange={setSortKeys}
                label="Sort object keys alphabetically"
              />
            </div>
          </div>

          {parsed.stats && (
            <div className="grid grid-cols-3 gap-3">
              <StatTile label="Output Size" value={`${parsed.stats.bytes} B`} />
              <StatTile label="Total Keys" value={parsed.stats.keys} />
              <StatTile label="Max Depth" value={parsed.stats.depth} />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolField label="Raw JSON Input">
              <ToolTextarea
                rows={13}
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                placeholder='{"key": "value"}'
              />
            </ToolField>

            <ToolField label="Formatted Output">
              {parsed.error ? (
                <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] p-3.5 pt-mono text-xs text-[var(--pt-danger)]">
                  <strong>Syntax Error:</strong> {parsed.error}
                </div>
              ) : (
                <CodeOutput
                  value={parsed.output}
                  className="max-h-[340px] min-h-[296px] overflow-y-auto"
                />
              )}
            </ToolField>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
