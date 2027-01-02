import { dump as dumpYaml, load as loadYaml } from 'js-yaml'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

type ConvertMode = 'json-to-yaml' | 'yaml-to-json' | 'json-to-csv'

const JSON_YAML_CSV_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    direction: string
    modes: Record<ConvertMode, string>
    source: string
    convertedOutput: string
    csvExpectsArray: string
    csvExpectsKeys: string
    conversionFailed: string
    sample: string
    clear: string
  }
> = {
  en: {
    eyebrow: 'Structured Data',
    title: 'JSON ↔ YAML & CSV Converter',
    direction: 'Conversion Direction',
    modes: {
      'json-to-yaml': 'JSON → YAML',
      'yaml-to-json': 'YAML → JSON',
      'json-to-csv': 'JSON Array → CSV',
    },
    source: 'Source',
    convertedOutput: 'Converted Output',
    csvExpectsArray: 'JSON → CSV expects a non-empty array of objects.',
    csvExpectsKeys: 'Array items must be JSON objects with keys.',
    conversionFailed: 'Conversion failed',
    sample: 'Sample',
    clear: 'Clear',
  },
  'zh-CN': {
    eyebrow: '结构化数据',
    title: 'JSON ↔ YAML 与 CSV 转换器',
    direction: '转换方向',
    modes: {
      'json-to-yaml': 'JSON → YAML',
      'yaml-to-json': 'YAML → JSON',
      'json-to-csv': 'JSON 数组 → CSV',
    },
    source: '源数据',
    convertedOutput: '转换输出',
    csvExpectsArray: 'JSON → CSV 需要一个非空的对象数组。',
    csvExpectsKeys: '数组元素必须是包含键名的 JSON 对象。',
    conversionFailed: '转换失败',
    sample: '示例',
    clear: '清空',
  },
  ja: {
    eyebrow: '構造化データ',
    title: 'JSON ↔ YAML・CSV 変換',
    direction: '変換方向',
    modes: {
      'json-to-yaml': 'JSON → YAML',
      'yaml-to-json': 'YAML → JSON',
      'json-to-csv': 'JSON 配列 → CSV',
    },
    source: '入力データ',
    convertedOutput: '変換結果',
    csvExpectsArray: 'JSON → CSV には空でないオブジェクト配列が必要です。',
    csvExpectsKeys: '配列の各要素はキーを持つ JSON オブジェクトである必要があります。',
    conversionFailed: '変換に失敗しました',
    sample: 'サンプル',
    clear: 'クリア',
  },
}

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
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
}

function jsonArrayToCsv(
  data: unknown,
  errors: { csvExpectsArray: string; csvExpectsKeys: string },
): string {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(errors.csvExpectsArray)
  }
  const headers = Array.from(
    new Set(data.flatMap((row) => (isPlainRecord(row) ? Object.keys(row) : []))),
  )
  if (headers.length === 0) {
    throw new Error(errors.csvExpectsKeys)
  }
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...data.map((row) => {
      const rec = isPlainRecord(row) ? row : null
      return headers
        .map((h) =>
          escapeCsvCell(rec && Object.prototype.hasOwnProperty.call(rec, h) ? rec[h] : ''),
        )
        .join(',')
    }),
  ]
  return lines.join('\n')
}

export function JsonYamlCsvTool() {
  const copy = useLocalizedCopy(JSON_YAML_CSV_COPY)
  const [mode, setMode] = useState<ConvertMode>('json-to-yaml')
  const [input, setInput] = useState('')

  useRelayedText('json-yaml-csv', (text) => {
    const trimmed = text.trim()
    if (trimmed.startsWith('[')) {
      setMode('json-to-csv')
    } else if (trimmed.startsWith('{')) {
      setMode('json-to-yaml')
    } else {
      setMode('yaml-to-json')
    }
    setInput(text)
  })

  const handleModeChange = (next: ConvertMode) => {
    if (input === SAMPLES[mode]) {
      setInput(SAMPLES[next])
    }
    setMode(next)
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
      return { output: jsonArrayToCsv(arr, copy), error: null }
    } catch (err) {
      return {
        output: '',
        error: err instanceof Error ? err.message : copy.conversionFailed,
      }
    }
  }, [input, mode, copy])

  return (
    <ToolPanel
      className="flex flex-1 flex-col"
      eyebrow={copy.eyebrow}
      title={copy.title}
      actions={
        <div className="flex items-center gap-1.5">
          <ToolButton variant="ghost" size="sm" onClick={() => setInput(SAMPLES[mode])}>
            {copy.sample}
          </ToolButton>
          <ToolButton variant="ghost" size="sm" onClick={() => setInput('')}>
            {copy.clear}
          </ToolButton>
        </div>
      }
    >
      <div className="flex flex-1 flex-col gap-4">
        <div className="max-w-xs">
          <ToolField label={copy.direction}>
            <ToolSelect
              value={mode}
              onChange={(e) => handleModeChange(e.target.value as ConvertMode)}
            >
              <option value="json-to-yaml">{copy.modes['json-to-yaml']}</option>
              <option value="yaml-to-json">{copy.modes['yaml-to-json']}</option>
              <option value="json-to-csv">{copy.modes['json-to-csv']}</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.source} className="lg:min-h-0">
            <ToolTextarea
              rows={12}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLES[mode]}
              className="lg:flex-1 lg:min-h-[360px] lg:resize-none"
            />
          </ToolField>

          <ToolField label={copy.convertedOutput} className="lg:min-h-0">
            {result.error ? (
              <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs text-[var(--pt-danger)] lg:flex-1">
                {result.error}
              </div>
            ) : (
              <CodeOutput
                value={result.output}
                className="min-h-[272px] overflow-y-auto lg:flex-1 lg:min-h-[360px] lg:max-h-[calc(100svh-22rem)]"
              />
            )}
          </ToolField>
        </div>
      </div>
    </ToolPanel>
  )
}
