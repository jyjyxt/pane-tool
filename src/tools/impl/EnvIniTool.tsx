import { dump as dumpYaml } from 'js-yaml'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SAMPLE_ENV = `# Application Config
NODE_ENV=production
PORT=5539
PUBLIC_SITE_URL="https://panetool.com"
DATABASE_URL=postgres://user:pass@localhost:5432/app
CACHE_TTL_SEC=3600
FEATURE_AI_OCR=true
EMPTY_KEY=
PORT=8080`

const SAMPLE_EXAMPLE = `NODE_ENV=development
PORT=3000
PUBLIC_SITE_URL=http://localhost:3000
DATABASE_URL=
SENTRY_DSN=
CACHE_TTL_SEC=60`

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    convertTab: string
    compareTab: string
    outputFormatLabel: string
    sampleBtn: string
    clearBtn: string
    envInputLabel: string
    compareRightLabel: string
    outputLabel: string
    totalKeys: string
    duplicateKeys: string
    emptyKeys: string
    warningsTitle: string
    noWarnings: string
    duplicateWarningLabel: string
    malformedWarningLabel: string
    missingInLeft: string
    extraInLeft: string
    sharedCount: string
  }
> = {
  en: {
    eyebrow: 'Config Inspector',
    title: '.env & INI Validator, Converter & Diff',
    convertTab: 'Inspect & Convert',
    compareTab: 'Compare (.env vs .env.example)',
    outputFormatLabel: 'Output Format',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    envInputLabel: '.env / INI Input',
    compareRightLabel: 'Reference (.env.example)',
    outputLabel: 'Converted Output',
    totalKeys: 'Unique Keys',
    duplicateKeys: 'Duplicate Keys',
    emptyKeys: 'Empty Values',
    warningsTitle: 'Diagnostics',
    noWarnings: 'No duplicate keys or syntax issues found.',
    duplicateWarningLabel: 'Duplicate keys',
    malformedWarningLabel: 'Malformed line numbers',
    missingInLeft: 'Missing in .env (present in .env.example)',
    extraInLeft: 'Extra in .env (not in .env.example)',
    sharedCount: 'Matched Keys',
  },
  'zh-CN': {
    eyebrow: '配置检查与转换',
    title: '.env / INI 配置解析、比对与互转',
    convertTab: '解析与格式互转',
    compareTab: '比对 (.env vs .env.example)',
    outputFormatLabel: '导出格式',
    sampleBtn: '示例',
    clearBtn: '清空',
    envInputLabel: '.env / INI 配置输入',
    compareRightLabel: '参照模板 (.env.example)',
    outputLabel: '转换结果',
    totalKeys: '有效键数',
    duplicateKeys: '重复定义键',
    emptyKeys: '空值键数',
    warningsTitle: '配置诊断提示',
    noWarnings: '未发现重复键或语法异常。',
    duplicateWarningLabel: '重复键',
    malformedWarningLabel: '格式异常行号',
    missingInLeft: '.env 缺失的变量（模板中存在）',
    extraInLeft: '.env 多出的变量（模板中未定义）',
    sharedCount: '已匹配变量',
  },
  ja: {
    eyebrow: '設定ファイル検証',
    title: '.env / INI 検証・変換・差分チェック',
    convertTab: '検証・変換',
    compareTab: '比較 (.env vs .env.example)',
    outputFormatLabel: '出力形式',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    envInputLabel: '.env / INI 入力',
    compareRightLabel: '基準テンプレート (.env.example)',
    outputLabel: '変換結果',
    totalKeys: 'キー数',
    duplicateKeys: '重複キー',
    emptyKeys: '空の値',
    warningsTitle: '診断結果',
    noWarnings: '重複キーや構文エラーは見つかりませんでした。',
    duplicateWarningLabel: '重複キー',
    malformedWarningLabel: '構文エラー行',
    missingInLeft: '.env に不足しているキー',
    extraInLeft: '.env のみに存在するキー',
    sharedCount: '一致キー数',
  },
}

interface ParsedEnv {
  flat: Record<string, string>
  root: Record<string, string>
  sections: Record<string, Record<string, string>>
  duplicates: string[]
  empties: string[]
  malformedLines: number[]
}

type QuoteChar = '"' | "'" | '`'

function decodeDoubleQuotedEscapes(raw: string): string {
  return raw.replace(/\\([\\nrt"])/g, (_, ch: string) => {
    switch (ch) {
      case 'n':
        return '\n'
      case 'r':
        return '\r'
      case 't':
        return '\t'
      case '"':
        return '"'
      case '\\':
        return '\\'
      default:
        return `\\${ch}`
    }
  })
}

function findClosingQuote(str: string, quote: QuoteChar, startIdx: number): number {
  for (let i = startIdx; i < str.length; i++) {
    if (quote === '"' && str[i] === '\\' && i + 1 < str.length) {
      i++
      continue
    }
    if (str[i] === quote) {
      return i
    }
  }
  return -1
}

function isValidQuotedTrailing(trailing: string): boolean {
  const trimmed = trailing.trim()
  return trimmed === '' || trimmed.startsWith('#') || trimmed.startsWith(';')
}

function parseQuotedValue(
  lines: string[],
  startIdx: number,
  rawValStart: string,
  quote: QuoteChar,
): { value: string; nextIdx: number; unclosed: boolean } {
  const sameLineClose = findClosingQuote(rawValStart, quote, 1)
  if (sameLineClose !== -1) {
    const trailing = rawValStart.slice(sameLineClose + 1)
    if (isValidQuotedTrailing(trailing)) {
      const inner = rawValStart.slice(1, sameLineClose)
      return {
        value: quote === '"' ? decodeDoubleQuotedEscapes(inner) : inner,
        nextIdx: startIdx + 1,
        unclosed: false,
      }
    }
    return {
      value: rawValStart.trimEnd(),
      nextIdx: startIdx + 1,
      unclosed: false,
    }
  }

  const chunks: string[] = [rawValStart.slice(1)]
  for (let j = startIdx + 1; j < lines.length; j++) {
    const line = lines[j]
    const closeIdx = findClosingQuote(line, quote, 0)
    if (closeIdx !== -1) {
      const trailing = line.slice(closeIdx + 1)
      if (isValidQuotedTrailing(trailing)) {
        chunks.push(line.slice(0, closeIdx))
        const inner = chunks.join('\n')
        return {
          value: quote === '"' ? decodeDoubleQuotedEscapes(inner) : inner,
          nextIdx: j + 1,
          unclosed: false,
        }
      }
      return {
        value: rawValStart.trimEnd(),
        nextIdx: startIdx + 1,
        unclosed: true,
      }
    }
    chunks.push(line)
  }

  return {
    value: rawValStart.trimEnd(),
    nextIdx: startIdx + 1,
    unclosed: true,
  }
}

function parseUnquotedValue(rawVal: string): string {
  const val = rawVal.trim()
  if (val.length === 0) return ''
  const inlineComment = val.search(/\s+#/)
  return inlineComment !== -1 ? val.slice(0, inlineComment).trim() : val
}

function findSeparatorIndex(line: string, allowColon: boolean): number {
  const eqIdx = line.indexOf('=')
  if (!allowColon) return eqIdx
  const colonIdx = line.indexOf(':')
  const validColon =
    colonIdx > 0 &&
    line.slice(colonIdx, colonIdx + 3) !== '://' &&
    !(colonIdx === 1 && line[2] === '\\')
  if (!validColon) return eqIdx
  if (eqIdx === -1) return colonIdx
  return Math.min(eqIdx, colonIdx)
}

function parseEnvOrIni(raw: string): ParsedEnv {
  const flat: Record<string, string> = Object.create(null)
  const root: Record<string, string> = Object.create(null)
  const sections: Record<string, Record<string, string>> = Object.create(null)
  const duplicates: string[] = []
  const malformedLines: number[] = []
  let currentSection = ''

  const normalized = raw.startsWith('\uFEFF') ? raw.slice(1) : raw
  const lines = normalized.split(/\r\n|\r|\n/)
  let idx = 0
  while (idx < lines.length) {
    const rawLine = lines[idx]
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) {
      idx++
      continue
    }

    const secMatch = trimmed.match(/^\[([^\]]+)\]$/)
    if (secMatch) {
      const nextSection = secMatch[1].trim()
      if (!nextSection) {
        malformedLines.push(idx + 1)
        idx++
        continue
      }
      currentSection = nextSection
      if (!Object.prototype.hasOwnProperty.call(sections, currentSection)) {
        sections[currentSection] = Object.create(null)
      }
      idx++
      continue
    }

    const leftTrimmed = rawLine.trimStart()
    const cleaned = /^export\s+[^=:\s]/.test(leftTrimmed)
      ? leftTrimmed.replace(/^export\s+/, '')
      : leftTrimmed
    const sepIdx = findSeparatorIndex(cleaned, currentSection !== '')
    if (sepIdx <= 0) {
      malformedLines.push(idx + 1)
      idx++
      continue
    }

    const key = cleaned.slice(0, sepIdx).trim()
    if (!key) {
      malformedLines.push(idx + 1)
      idx++
      continue
    }

    const rawValStart = cleaned.slice(sepIdx + 1).trimStart()
    const firstChar = rawValStart[0]
    let val: string
    if (firstChar === '"' || firstChar === "'" || firstChar === '`') {
      const quoted = parseQuotedValue(lines, idx, rawValStart, firstChar)
      val = quoted.value
      if (quoted.unclosed) {
        malformedLines.push(idx + 1)
      }
      idx = quoted.nextIdx
    } else {
      val = parseUnquotedValue(rawValStart)
      idx++
    }

    const fullKey = currentSection ? `${currentSection}.${key}` : key
    if (Object.prototype.hasOwnProperty.call(flat, fullKey) && !duplicates.includes(fullKey)) {
      duplicates.push(fullKey)
    }
    flat[fullKey] = val
    if (currentSection) {
      sections[currentSection][key] = val
    } else {
      root[key] = val
    }
  }

  const empties = Object.entries(flat)
    .filter(([, v]) => v === '')
    .map(([k]) => k)

  return { flat, root, sections, duplicates, empties, malformedLines }
}

export function EnvIniTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<'convert' | 'compare'>('convert')
  const [outFmt, setOutFmt] = useState<'json' | 'yaml' | 'example'>('json')
  const [leftInput, setLeftInput] = useState('')
  const [rightInput, setRightInput] = useState('')

  const parsedLeft = useMemo(() => parseEnvOrIni(leftInput), [leftInput])
  const parsedRight = useMemo(() => parseEnvOrIni(rightInput), [rightInput])

  const convertedOutput = useMemo(() => {
    if (!leftInput.trim()) return ''
    const hasSections = Object.keys(parsedLeft.sections).length > 0
    let dataObj: Record<string, unknown>
    if (hasSections) {
      dataObj = Object.create(null)
      for (const [k, v] of Object.entries(parsedLeft.root)) {
        dataObj[k] = v
      }
      for (const [sec, vals] of Object.entries(parsedLeft.sections)) {
        dataObj[sec] = vals
      }
    } else {
      dataObj = parsedLeft.flat
    }
    try {
      if (outFmt === 'json') return JSON.stringify(dataObj, null, 2)
      if (outFmt === 'yaml') return dumpYaml(dataObj, { indent: 2 })
    } catch {
      return ''
    }
    return Object.keys(parsedLeft.flat)
      .map((k) => `${k}=`)
      .join('\n')
  }, [leftInput, parsedLeft, outFmt])

  const diffReport = useMemo(() => {
    const leftKeys = new Set(Object.keys(parsedLeft.flat))
    const rightKeys = new Set(Object.keys(parsedRight.flat))
    const missing = [...rightKeys].filter((k) => !leftKeys.has(k))
    const extra = [...leftKeys].filter((k) => !rightKeys.has(k))
    const shared = [...leftKeys].filter((k) => rightKeys.has(k))
    return { missing, extra, shared }
  }, [parsedLeft, parsedRight])

  return (
    <div className="flex flex-1 flex-col">
      <ToolPanel
        className="flex flex-1 flex-col"
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant={tab === 'convert' ? 'primary' : 'ghost'}
              onClick={() => setTab('convert')}
            >
              {copy.convertTab}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={tab === 'compare' ? 'primary' : 'ghost'}
              onClick={() => setTab('compare')}
            >
              {copy.compareTab}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => {
                setLeftInput(SAMPLE_ENV)
                setRightInput(SAMPLE_EXAMPLE)
              }}
            >
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setLeftInput('')
                setRightInput('')
              }}
            >
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        {tab === 'convert' ? (
          <>
            <div className="mb-4 max-w-xs">
              <ToolField label={copy.outputFormatLabel}>
                <ToolSelect
                  value={outFmt}
                  onChange={(e) => setOutFmt(e.target.value as 'json' | 'yaml' | 'example')}
                >
                  <option value="json">JSON</option>
                  <option value="yaml">YAML</option>
                  <option value="example">.env.example (Strip Values)</option>
                </ToolSelect>
              </ToolField>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatTile label={copy.totalKeys} value={String(Object.keys(parsedLeft.flat).length)} />
              <StatTile label={copy.duplicateKeys} value={String(parsedLeft.duplicates.length)} />
              <StatTile label={copy.emptyKeys} value={String(parsedLeft.empties.length)} />
            </div>

            {(parsedLeft.duplicates.length > 0 || parsedLeft.malformedLines.length > 0) && (
              <div className="mb-4 border border-amber-500/50 bg-amber-500/10 p-3 pt-mono text-xs text-amber-800 dark:text-amber-300">
                <div className="font-bold">{copy.warningsTitle}</div>
                {parsedLeft.duplicates.length > 0 && (
                  <div className="mt-1">
                    {copy.duplicateWarningLabel}: {parsedLeft.duplicates.join(', ')}
                  </div>
                )}
                {parsedLeft.malformedLines.length > 0 && (
                  <div className="mt-1">
                    {copy.malformedWarningLabel}: {parsedLeft.malformedLines.join(', ')}
                  </div>
                )}
              </div>
            )}

            <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
              <ToolField label={copy.envInputLabel} className="lg:min-h-0">
                <ToolTextarea
                  rows={12}
                  value={leftInput}
                  onChange={(e) => setLeftInput(e.target.value)}
                  placeholder={SAMPLE_ENV}
                  className="lg:flex-1 lg:min-h-[320px] lg:resize-none"
                />
              </ToolField>
              <ToolField label={copy.outputLabel} className="lg:min-h-0">
                <CodeOutput
                  value={convertedOutput}
                  className="min-h-[280px] overflow-y-auto lg:flex-1 lg:min-h-[320px] lg:max-h-[calc(100svh-24rem)]"
                />
              </ToolField>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ToolField label={copy.envInputLabel}>
                <ToolTextarea
                  rows={10}
                  value={leftInput}
                  onChange={(e) => setLeftInput(e.target.value)}
                  placeholder={SAMPLE_ENV}
                />
              </ToolField>
              <ToolField label={copy.compareRightLabel}>
                <ToolTextarea
                  rows={10}
                  value={rightInput}
                  onChange={(e) => setRightInput(e.target.value)}
                  placeholder={SAMPLE_EXAMPLE}
                />
              </ToolField>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatTile label={copy.sharedCount} value={String(diffReport.shared.length)} />
              <StatTile label={copy.missingInLeft} value={String(diffReport.missing.length)} />
              <StatTile label={copy.extraInLeft} value={String(diffReport.extra.length)} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ToolField label={copy.missingInLeft}>
                <CodeOutput value={diffReport.missing.map((k) => `${k}=`).join('\n')} />
              </ToolField>
              <ToolField label={copy.extraInLeft}>
                <CodeOutput value={diffReport.extra.join('\n')} />
              </ToolField>
            </div>
          </>
        )}
      </ToolPanel>
    </div>
  )
}
