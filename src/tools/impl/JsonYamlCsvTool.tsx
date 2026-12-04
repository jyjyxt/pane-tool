import { dump as dumpYaml, load as loadYaml } from 'js-yaml'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'

type ConvertMode = 'json-to-yaml' | 'yaml-to-json' | 'json-to-csv'

const SAMPLES: Record<ConvertMode, string> = {
  'json-to-yaml': JSON.stringify(
    {
      service: 'panetool-api',
      replicas: 3,
      ports: [80, 443],
      env: { NODE_ENV: 'production', LOG_LEVEL: 'info' },
    },
    null,
    2,
  ),
  'yaml-to-json': `service: panetool-api
replicas: 3
ports:
  - 80
  - 443
env:
  NODE_ENV: production
  LOG_LEVEL: info`,
  'json-to-csv': JSON.stringify(
    [
      { code: 'A-01', tool: 'Hash Generator', category: 'Crypto' },
      { code: 'B-01', tool: 'Base64 Codec', category: 'Encoders' },
      { code: 'C-01', tool: 'JSON Formatter', category: 'Data' },
    ],
    null,
    2,
  ),
}

function escapeCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val)
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function jsonArrayToCsv(data: unknown): string {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('JSON → CSV expects a non-empty array of objects.')
  }
  const headers = Array.from(
    new Set(
      data.flatMap((row) =>
        row && typeof row === 'object' ? Object.keys(row as Record<string, unknown>) : [],
      ),
    ),
  )
  if (headers.length === 0) {
    throw new Error('Array items must be JSON objects with keys.')
  }
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...data.map((row) => {
      const rec = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>
      return headers.map((h) => escapeCsvCell(rec[h])).join(',')
    }),
  ]
  return lines.join('\n')
}

export function JsonYamlCsvTool() {
  const [mode, setMode] = useState<ConvertMode>('json-to-yaml')
  const [input, setInput] = useState(SAMPLES['json-to-yaml'])

  const handleModeChange = (next: ConvertMode) => {
    setMode(next)
    setInput(SAMPLES[next])
  }

  const result = useMemo(() => {
    if (!input.trim()) return { output: '', error: null }
    try {
      if (mode === 'json-to-yaml') {
        const obj = JSON.parse(input)
        return { output: dumpYaml(obj, { indent: 2, lineWidth: 100 }), error: null }
      }
      if (mode === 'yaml-to-json') {
        const obj = loadYaml(input)
        return { output: JSON.stringify(obj, null, 2), error: null }
      }
      const arr = JSON.parse(input)
      return { output: jsonArrayToCsv(arr), error: null }
    } catch (err) {
      return {
        output: '',
        error: err instanceof Error ? err.message : 'Conversion failed',
      }
    }
  }, [input, mode])

  return (
    <ToolPanel eyebrow="Structured Data" title="JSON ↔ YAML & CSV Converter">
      <div className="space-y-4">
        <div className="max-w-xs">
          <ToolField label="Conversion Direction">
            <ToolSelect
              value={mode}
              onChange={(e) => handleModeChange(e.target.value as ConvertMode)}
            >
              <option value="json-to-yaml">JSON → YAML</option>
              <option value="yaml-to-json">YAML → JSON</option>
              <option value="json-to-csv">JSON Array → CSV</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label="Source">
            <ToolTextarea
              rows={12}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </ToolField>

          <ToolField label="Converted Output">
            {result.error ? (
              <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs text-[var(--pt-danger)]">
                {result.error}
              </div>
            ) : (
              <CodeOutput
                value={result.output}
                className="max-h-[320px] min-h-[272px] overflow-y-auto"
              />
            )}
          </ToolField>
        </div>
      </div>
    </ToolPanel>
  )
}
