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

function parseEnvValue(rawVal: string): string {
  const val = rawVal.trim()
  if (val.length === 0) return ''
  const quote = val[0]
  if (quote === '"' || quote === "'") {
    if (val.length >= 2) {
      let closeIdx = -1
      for (let i = 1; i < val.length; i++) {
        if (quote === '"' && val[i] === '\\' && i + 1 < val.length) {
          i++
          continue
        }
        if (val[i] === quote) {
          closeIdx = i
          break
        }
      }
      if (closeIdx !== -1) {
        const trailing = val.slice(closeIdx + 1).trim()
        if (trailing === '' || trailing.startsWith('#') || trailing.startsWith(';')) {
          return val.slice(1, closeIdx)
        }
      }
    }
    return val
  }
  const inlineComment = val.search(/\s+#/)
  return inlineComment !== -1 ? val.slice(0, inlineComment).trim() : val
}

function parseEnvOrIni(raw: string): ParsedEnv {
  const flat: Record<string, string> = Object.create(null)
  const root: Record<string, string> = Object.create(null)
  const sections: Record<string, Record<string, string>> = Object.create(null)
  const duplicates: string[] = []
  const malformedLines: number[] = []
  let currentSection = ''

  const lines = raw.split(/\r?\n/)
  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim()
    if (!line || line.startsWith('#') || line.startsWith(';')) return

    const secMatch = line.match(/^\[([^\]]+)\]$/)
    if (secMatch) {
      const nextSection = secMatch[1].trim()
      if (!nextSection) {
        malformedLines.push(idx + 1)
        return
      }
      currentSection = nextSection
      if (!Object.prototype.hasOwnProperty.call(sections, currentSection)) {
        sections[currentSection] = Object.create(null)
      }
      return
    }

    const cleaned = line.startsWith('export ') ? line.slice(7).trim() : line
    const eqIdx = cleaned.indexOf('=')
    if (eqIdx <= 0) {
      malformedLines.push(idx + 1)
      return
    }

    const key = cleaned.slice(0, eqIdx).trim()
    const val = parseEnvValue(cleaned.slice(eqIdx + 1))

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
  })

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
    if (outFmt === 'json') return JSON.stringify(dataObj, null, 2)
    if (outFmt === 'yaml') return dumpYaml(dataObj, { indent: 2 })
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
    <div className="space-y-4">
      <ToolPanel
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
                  <div className="mt-1">Duplicate keys: {parsedLeft.duplicates.join(', ')}</div>
                )}
                {parsedLeft.malformedLines.length > 0 && (
                  <div className="mt-1">Malformed line numbers: {parsedLeft.malformedLines.join(', ')}</div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ToolField label={copy.envInputLabel}>
                <ToolTextarea
                  rows={12}
                  value={leftInput}
                  onChange={(e) => setLeftInput(e.target.value)}
                  placeholder={SAMPLE_ENV}
                />
              </ToolField>
              <ToolField label={copy.outputLabel}>
                <CodeOutput value={convertedOutput} className="min-h-[280px]" />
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
