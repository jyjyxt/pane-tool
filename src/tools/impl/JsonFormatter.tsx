import { Download, LocateFixed } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadText } from '#/lib/download'
import {
  JsonSyntaxError,
  getErrorExcerpt,
  inspectJsonNode,
  parseLosslessJson,
  stringifyLosslessJson,
} from '#/tools/json/losslessJson'
import { useRelayedText } from '#/tools/omni/payloadRelay'

type IndentMode = '2' | '4' | 'tab' | '0'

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
    indentTab: string
    indent0: string
    sortKeys: string
    outputSize: string
    totalKeys: string
    maxDepth: string
    rawInput: string
    formattedOutput: string
    validBadge: string
    invalidBadge: string
    download: string
    syntaxError: string
    invalidJson: string
    jumpToError: (line: number, column: number) => string
    losslessBadge: string
    unsafeNumbersNote: (count: number) => string
    duplicateKeysNote: (count: number) => string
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
    indentTab: 'Tab (Indent)',
    indent0: 'Minified (Compact)',
    sortKeys: 'Sort object keys alphabetically',
    outputSize: 'Output Size',
    totalKeys: 'Total Keys',
    maxDepth: 'Max Depth',
    rawInput: 'Raw JSON Input',
    formattedOutput: 'Formatted Output',
    validBadge: 'Valid JSON',
    invalidBadge: 'Invalid',
    download: 'Download',
    syntaxError: 'Syntax Error:',
    invalidJson: 'Invalid JSON',
    jumpToError: (line, column) => `Jump to line ${line}, col ${column}`,
    losslessBadge: 'Lossless',
    unsafeNumbersNote: (count) =>
      `${count} ${count === 1 ? 'number exceeds' : 'numbers exceed'} JS IEEE-754 safe precision or range — preserved verbatim.`,
    duplicateKeysNote: (count) =>
      `${count} duplicate object ${count === 1 ? 'key' : 'keys'} preserved verbatim (RFC 8259 recommends unique keys).`,
  },
  'zh-CN': {
    eyebrow: '格式化选项',
    title: 'JSON 格式化与压缩',
    sample: '示例',
    clear: '清空',
    indentation: '缩进',
    indent2: '2 空格（标准）',
    indent4: '4 空格（宽松）',
    indentTab: 'Tab 制表符',
    indent0: '压缩（单行紧凑）',
    sortKeys: '按字母顺序排列对象键名',
    outputSize: '输出大小',
    totalKeys: '键总数',
    maxDepth: '最大深度',
    rawInput: '原始 JSON 输入',
    formattedOutput: '格式化输出',
    validBadge: 'JSON 有效',
    invalidBadge: '语法错误',
    download: '下载',
    syntaxError: '语法错误：',
    invalidJson: '无效的 JSON',
    jumpToError: (line, column) => `定位到第 ${line} 行第 ${column} 列`,
    losslessBadge: '无损保留',
    unsafeNumbersNote: (count) =>
      `检测到 ${count} 个超出 JS IEEE-754 安全精度或范围的数值，已按原始字面量完整保留。`,
    duplicateKeysNote: (count) =>
      `检测到 ${count} 个重复对象键名并已完整保留（RFC 8259 建议键名保持唯一）。`,
  },
  ja: {
    eyebrow: 'フォーマット設定',
    title: 'JSON 整形・圧縮',
    sample: 'サンプル',
    clear: 'クリア',
    indentation: 'インデント',
    indent2: 'スペース 2 文字（標準）',
    indent4: 'スペース 4 文字（広め）',
    indentTab: 'タブ文字',
    indent0: '圧縮（ミニファイ）',
    sortKeys: 'オブジェクトのキーをアルファベット順に並び替え',
    outputSize: '出力サイズ',
    totalKeys: 'キー総数',
    maxDepth: '最大ネスト深度',
    rawInput: '入力 JSON',
    formattedOutput: '整形後の出力',
    validBadge: '有効な JSON',
    invalidBadge: '構文エラー',
    download: 'ダウンロード',
    syntaxError: '構文エラー:',
    invalidJson: '無効な JSON です',
    jumpToError: (line, column) => `${line} 行目 ${column} 列目へ移動`,
    losslessBadge: 'ロスレス保持',
    unsafeNumbersNote: (count) =>
      `JS の IEEE-754 安全精度・範囲を超える数値 ${count} 件を元の表記のまま保持しました。`,
    duplicateKeysNote: (count) =>
      `重複したオブジェクトキー ${count} 件をそのまま保持しました（RFC 8259 では一意のキーを推奨）。`,
  },
}

const SAMPLE_JSON = `{"name":"PaneTool","version":"1.0.0","themes":["ukiyoe","doujin"],"features":{"offline":true,"zeroTelemetry":true,"toolsCount":21},"meta":{"framework":"TanStack Start","license":"MIT"}}`

function formatByteDisplay(bytes: number): { value: string; sub?: string } {
  if (bytes < 1024) {
    return { value: `${bytes} B` }
  }
  if (bytes < 1024 * 1024) {
    return {
      value: `${(bytes / 1024).toFixed(1)} KB`,
      sub: `${bytes.toLocaleString()} B`,
    }
  }
  return {
    value: `${(bytes / (1024 * 1024)).toFixed(2)} MB`,
    sub: `${bytes.toLocaleString()} B`,
  }
}

function resolveIndentOption(mode: IndentMode): number | string {
  if (mode === 'tab') return '\t'
  return Number(mode)
}

export function JsonFormatter() {
  const copy = useLocalizedCopy(JSON_FORMATTER_COPY)
  const [raw, setRaw] = useState('')
  useRelayedText('json-formatter', setRaw)
  const [indent, setIndent] = useState<IndentMode>('2')
  const [sortKeys, setSortKeys] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const parseState = useMemo(() => {
    if (!raw.trim()) {
      return { ast: null, inspection: null, error: null }
    }
    try {
      const ast = parseLosslessJson(raw)
      const inspection = inspectJsonNode(ast)
      return { ast, inspection, error: null }
    } catch (err) {
      if (err instanceof JsonSyntaxError) {
        return {
          ast: null,
          inspection: null,
          error: {
            message: err.message,
            position: err.position,
            excerpt: getErrorExcerpt(raw, err.position),
          },
        }
      }
      return {
        ast: null,
        inspection: null,
        error: {
          message: err instanceof Error ? err.message : copy.invalidJson,
          position: null,
          excerpt: null,
        },
      }
    }
  }, [raw, copy.invalidJson])

  const formatted = useMemo(() => {
    if (!parseState.ast) {
      return { output: '', bytes: 0 }
    }
    const output = stringifyLosslessJson(parseState.ast, {
      indent: resolveIndentOption(indent),
      sortKeys,
    })
    return {
      output,
      bytes: new TextEncoder().encode(output).length,
    }
  }, [parseState.ast, indent, sortKeys])

  const sizeDisplay = useMemo(
    () => formatByteDisplay(formatted.bytes),
    [formatted.bytes],
  )

  const handleJumpToError = () => {
    const el = inputRef.current
    const pos = parseState.error?.position
    if (!el || pos === null || pos === undefined) return
    const clamped = Math.max(0, Math.min(pos, raw.length))
    const cp = raw.codePointAt(clamped)
    const step = cp !== undefined && cp > 0xffff ? 2 : 1
    el.focus()
    el.setSelectionRange(clamped, Math.min(clamped + step, raw.length))
  }

  const handleDownload = () => {
    if (!formatted.output) return
    downloadText(
      formatted.output,
      indent === '0' ? 'minified.json' : 'formatted.json',
      'application/json;charset=utf-8',
      { brand: true },
    )
  }

  const hasPreservationNotices =
    parseState.inspection !== null &&
    (parseState.inspection.unsafeNumbers > 0 ||
      parseState.inspection.duplicateKeys > 0)

  return (
    <div className="flex flex-1 flex-col">
      <ToolPanel
        className="flex flex-1 flex-col"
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
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setRaw('')}
              disabled={!raw}
            >
              {copy.clear}
            </ToolButton>
          </>
        }
      >
        <div className="flex flex-1 flex-col gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-44 max-w-full">
              <ToolField label={copy.indentation}>
                <ToolSelect
                  className="w-auto max-w-full"
                  value={indent}
                  onChange={(e) => setIndent(e.target.value as IndentMode)}
                >
                  <option value="2">{copy.indent2}</option>
                  <option value="4">{copy.indent4}</option>
                  <option value="tab">{copy.indentTab}</option>
                  <option value="0">{copy.indent0}</option>
                </ToolSelect>
              </ToolField>
            </div>
            <div className="pb-2">
              <ToolToggle
                checked={sortKeys}
                onChange={setSortKeys}
                label={copy.sortKeys}
              />
            </div>
          </div>

          {parseState.inspection && (
            <div className="grid grid-cols-3 gap-3">
              <StatTile
                label={copy.outputSize}
                value={sizeDisplay.value}
                sub={sizeDisplay.sub}
              />
              <StatTile
                label={copy.totalKeys}
                value={parseState.inspection.keys.toLocaleString()}
              />
              <StatTile
                label={copy.maxDepth}
                value={parseState.inspection.depth}
              />
            </div>
          )}

          {hasPreservationNotices && parseState.inspection && (
            <div className="flex flex-wrap items-start gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink-soft)]">
              <ToolBadge tone="accent" className="shrink-0">
                {copy.losslessBadge}
              </ToolBadge>
              <div className="min-w-0 space-y-0.5 leading-relaxed">
                {parseState.inspection.unsafeNumbers > 0 && (
                  <div>
                    {copy.unsafeNumbersNote(parseState.inspection.unsafeNumbers)}
                  </div>
                )}
                {parseState.inspection.duplicateKeys > 0 && (
                  <div>
                    {copy.duplicateKeysNote(parseState.inspection.duplicateKeys)}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolField label={copy.rawInput} className="lg:min-h-0">
              <ToolTextarea
                ref={inputRef}
                rows={12}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                placeholder={SAMPLE_JSON}
                className="lg:flex-1 lg:min-h-[360px] lg:resize-none"
              />
            </ToolField>

            <ToolField
              label={copy.formattedOutput}
              className="lg:min-h-0"
              actions={
                parseState.error ? (
                  <ToolBadge tone="danger">{copy.invalidBadge}</ToolBadge>
                ) : formatted.output ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolBadge tone="success">{copy.validBadge}</ToolBadge>
                    <CopyButton value={formatted.output} size="sm" />
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={handleDownload}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.download}</span>
                    </ToolButton>
                  </div>
                ) : null
              }
            >
              {parseState.error ? (
                <div className="space-y-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] p-3.5 text-xs">
                  <div className="pt-mono text-[var(--pt-danger)]">
                    <strong>{copy.syntaxError}</strong> {parseState.error.message}
                  </div>
                  {parseState.error.excerpt && (
                    <pre className="overflow-x-auto border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5 pt-mono text-xs leading-relaxed text-[var(--pt-ink)]">
                      <code>
                        <span>{parseState.error.excerpt.before}</span>
                        <span className="bg-[var(--pt-danger)] px-0.5 font-bold text-[#f5f2ea]">
                          {parseState.error.excerpt.at || '↵'}
                        </span>
                        <span>{parseState.error.excerpt.after}</span>
                      </code>
                    </pre>
                  )}
                  {parseState.error.excerpt && parseState.error.position !== null && (
                    <div>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={handleJumpToError}
                      >
                        <LocateFixed className="h-3.5 w-3.5" />
                        <span>
                          {copy.jumpToError(
                            parseState.error.excerpt.line,
                            parseState.error.excerpt.column,
                          )}
                        </span>
                      </ToolButton>
                    </div>
                  )}
                </div>
              ) : (
                <CodeOutput
                  value={formatted.output}
                  copyable={false}
                  className="min-h-[280px] overflow-y-auto lg:flex-1 lg:min-h-[360px] lg:max-h-[calc(100svh-22rem)]"
                />
              )}
            </ToolField>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
