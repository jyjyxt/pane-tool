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
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const JSON_FORMATTER_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    sample: string
    clear: string
    indentation: string
    indent2: string
    indent4: string
    indent0: string
    sortKeys: string
    outputSize: string
    totalKeys: string
    maxDepth: string
    rawInput: string
    formattedOutput: string
    syntaxError: string
    invalidJson: string
  }
> = {
  en: {
    eyebrow: 'Formatter Controls',
    title: 'JSON Prettifier & Minifier',
    sample: 'Sample',
    clear: 'Clear',
    indentation: 'Indentation',
    indent2: '2 Spaces (Pretty)',
    indent4: '4 Spaces (Wide)',
    indent0: 'Minified (Compact)',
    sortKeys: 'Sort object keys alphabetically',
    outputSize: 'Output Size',
    totalKeys: 'Total Keys',
    maxDepth: 'Max Depth',
    rawInput: 'Raw JSON Input',
    formattedOutput: 'Formatted Output',
    syntaxError: 'Syntax Error:',
    invalidJson: 'Invalid JSON',
  },
  'zh-CN': {
    eyebrow: '格式化选项',
    title: 'JSON 格式化与压缩',
    sample: '示例',
    clear: '清空',
    indentation: '缩进',
    indent2: '2 空格（标准）',
    indent4: '4 空格（宽松）',
    indent0: '压缩（单行紧凑）',
    sortKeys: '按字母顺序排列对象键名',
    outputSize: '输出大小',
    totalKeys: '键总数',
    maxDepth: '最大深度',
    rawInput: '原始 JSON 输入',
    formattedOutput: '格式化输出',
    syntaxError: '语法错误：',
    invalidJson: '无效的 JSON',
  },
  ja: {
    eyebrow: 'フォーマット設定',
    title: 'JSON 整形・圧縮',
    sample: 'サンプル',
    clear: 'クリア',
    indentation: 'インデント',
    indent2: 'スペース 2 文字（標準）',
    indent4: 'スペース 4 文字（広め）',
    indent0: '圧縮（ミニファイ）',
    sortKeys: 'オブジェクトのキーをアルファベット順に並び替え',
    outputSize: '出力サイズ',
    totalKeys: 'キー総数',
    maxDepth: '最大ネスト深度',
    rawInput: '入力 JSON',
    formattedOutput: '整形後の出力',
    syntaxError: '構文エラー:',
    invalidJson: '無効な JSON です',
  },
}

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
  const copy = useLocalizedCopy(JSON_FORMATTER_COPY)
  const [raw, setRaw] = useState(SAMPLE_JSON)
  useRelayedText('json-formatter', setRaw)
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
        error: err instanceof Error ? err.message : copy.invalidJson,
        stats: null,
      }
    }
  }, [raw, indent, sortKeys, copy.invalidJson])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setRaw(SAMPLE_JSON)}
            >
              {copy.sample}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setRaw('')}>
              {copy.clear}
            </ToolButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-52">
              <ToolField label={copy.indentation}>
                <ToolSelect
                  value={indent}
                  onChange={(e) => setIndent(e.target.value as '2' | '4' | '0')}
                >
                  <option value="2">{copy.indent2}</option>
                  <option value="4">{copy.indent4}</option>
                  <option value="0">{copy.indent0}</option>
                </ToolSelect>
              </ToolField>
            </div>
            <div className="pt-4">
              <ToolToggle
                checked={sortKeys}
                onChange={setSortKeys}
                label={copy.sortKeys}
              />
            </div>
          </div>

          {parsed.stats && (
            <div className="grid grid-cols-3 gap-3">
              <StatTile label={copy.outputSize} value={`${parsed.stats.bytes} B`} />
              <StatTile label={copy.totalKeys} value={parsed.stats.keys} />
              <StatTile label={copy.maxDepth} value={parsed.stats.depth} />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolField label={copy.rawInput}>
              <ToolTextarea
                rows={13}
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                placeholder='{"key": "value"}'
              />
            </ToolField>

            <ToolField label={copy.formattedOutput}>
              {parsed.error ? (
                <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] p-3.5 pt-mono text-xs text-[var(--pt-danger)]">
                  <strong>{copy.syntaxError}</strong> {parsed.error}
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
