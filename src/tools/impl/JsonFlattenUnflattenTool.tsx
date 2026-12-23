import { ArrowLeftRight, Download, Layers, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Direction = 'flatten' | 'unflatten'
type ArrayMode = 'dot-index' | 'bracket' | 'keep'
type ExportFormat = 'json' | 'env' | 'csv' | 'ts-keys'

const SAMPLE_NESTED = JSON.stringify(
  {
    app: {
      name: 'PaneTool',
      version: '2.0',
      nav: {
        home: 'Home',
        saved: 'Saved Tools',
        settings: 'Settings',
      },
    },
    auth: {
      login: {
        title: 'Sign in',
        submit: 'Continue',
        errors: ['Invalid email', 'Password too short'],
      },
    },
    meta: {
      locales: ['en', 'zh-CN', 'ja'],
      privacyFirst: true,
    },
  },
  null,
  2,
)

const SAMPLE_FLAT = JSON.stringify(
  {
    'app.name': 'PaneTool',
    'app.nav.home': 'Home',
    'app.nav.saved': 'Saved Tools',
    'auth.login.title': 'Sign in',
    'auth.login.errors.0': 'Invalid email',
    'auth.login.errors.1': 'Password too short',
    'meta.privacyFirst': true,
  },
  null,
  2,
)

function defineOwnProp(obj: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(obj, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  })
}

function flattenObject(
  input: unknown,
  delimiter: string,
  arrayMode: ArrayMode,
  maxDepth: number,
): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null)

  const walk = (val: unknown, prefix: string, depth: number) => {
    const isArray = Array.isArray(val)
    const isPlainObj = val !== null && typeof val === 'object' && !isArray

    if (depth >= maxDepth || (!isPlainObj && !(isArray && arrayMode !== 'keep'))) {
      if (depth > 0) defineOwnProp(out, prefix, val)
      return
    }

    if (isArray) {
      if (val.length === 0) {
        if (depth > 0) defineOwnProp(out, prefix, [])
        return
      }
      val.forEach((item, idx) => {
        const nextKey =
          arrayMode === 'bracket'
            ? `${prefix}[${idx}]`
            : depth > 0
              ? `${prefix}${delimiter}${idx}`
              : String(idx)
        walk(item, nextKey, depth + 1)
      })
      return
    }

    const entries = Object.entries(val as Record<string, unknown>)
    if (entries.length === 0) {
      if (depth > 0) defineOwnProp(out, prefix, {})
      return
    }
    for (const [k, v] of entries) {
      const nextKey = depth > 0 ? `${prefix}${delimiter}${k}` : k
      walk(v, nextKey, depth + 1)
    }
  }

  if (Array.isArray(input) && arrayMode === 'keep') {
    defineOwnProp(out, 'value', input)
  } else if (input !== null && typeof input === 'object') {
    walk(input, '', 0)
  } else {
    defineOwnProp(out, 'value', input)
  }
  return out
}

const MAX_SAFE_ARRAY_INDEX = 100_000
const MAX_SAFE_ARRAY_GAPS = 1_000

function splitPathSegments(key: string, delimiter: string): string[] {
  if (key === '') return ['']
  // Support both delimiter and bracket syntax like a[0].b
  const normalized = key.replace(/\[(\d+)\]/g, (_, idx: string) => `${delimiter}${idx}`)
  const rawParts = delimiter ? normalized.split(delimiter) : [normalized]
  return rawParts.filter((p) => p.length > 0)
}

function unflattenObject(flat: Record<string, unknown>, delimiter: string): unknown {
  const entries = Object.entries(flat)
  if (entries.length === 0) return {}

  const createdContainers = new WeakSet<object>()
  const root: Record<string, unknown> = Object.create(null)
  createdContainers.add(root)

  for (const [rawKey, value] of entries) {
    const segs = splitPathSegments(rawKey, delimiter)
    if (segs.length === 0) continue
    let curr: Record<string, unknown> = root

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i]
      const isLast = i === segs.length - 1
      if (isLast) {
        defineOwnProp(curr, seg, value)
      } else {
        const existing = Object.prototype.hasOwnProperty.call(curr, seg) ? curr[seg] : undefined
        if (
          existing === undefined ||
          existing === null ||
          typeof existing !== 'object' ||
          !createdContainers.has(existing)
        ) {
          const nextObj: Record<string, unknown> = Object.create(null)
          createdContainers.add(nextObj)
          defineOwnProp(curr, seg, nextObj)
          curr = nextObj
        } else {
          curr = existing as Record<string, unknown>
        }
      }
    }
  }

  const finalize = (node: unknown): unknown => {
    if (node === null || typeof node !== 'object' || !createdContainers.has(node)) {
      return node
    }
    const rec = node as Record<string, unknown>
    const keys = Object.keys(rec)
    for (const k of keys) {
      defineOwnProp(rec, k, finalize(rec[k]))
    }

    if (keys.length === 0) return rec

    let allIndices = true
    let maxIdx = -1
    for (const k of keys) {
      if (!/^(?:0|[1-9]\d*)$/.test(k)) {
        allIndices = false
        break
      }
      const idx = Number(k)
      if (!Number.isSafeInteger(idx) || idx >= MAX_SAFE_ARRAY_INDEX) {
        allIndices = false
        break
      }
      if (idx > maxIdx) maxIdx = idx
    }

    if (allIndices && maxIdx >= 0 && maxIdx + 1 - keys.length <= MAX_SAFE_ARRAY_GAPS) {
      const arr: unknown[] = new Array(maxIdx + 1).fill(null)
      for (const k of keys) {
        arr[Number(k)] = rec[k]
      }
      return arr
    }

    return rec
  }

  return finalize(root)
}

const COPY: Record<
  LocaleId,
  {
    modeFlatten: string
    modeUnflatten: string
    swapIo: string
    inputTitle: string
    optionsTitle: string
    outputTitle: string
    delimiterLabel: string
    arrayModeLabel: string
    arrayDot: string
    arrayBracket: string
    arrayKeep: string
    maxDepthLabel: string
    sortKeys: string
    keyFilterLabel: string
    keyFilterPlaceholder: string
    exportFormat: string
    fmtJson: string
    fmtEnv: string
    fmtCsv: string
    fmtTs: string
    invalidJson: string
    statKeys: string
    statBytes: string
    downloadBtn: string
    loadNested: string
    loadFlat: string
  }
> = {
  en: {
    modeFlatten: 'Flatten Nested JSON',
    modeUnflatten: 'Unflatten to Nested JSON',
    swapIo: 'Use Output as Input',
    inputTitle: 'Input JSON',
    optionsTitle: 'Transform Options',
    outputTitle: 'Result',
    delimiterLabel: 'Key Delimiter',
    arrayModeLabel: 'Array Handling',
    arrayDot: 'Index Path (items.0.name)',
    arrayBracket: 'Bracket Path (items[0].name)',
    arrayKeep: 'Keep Arrays Intact',
    maxDepthLabel: 'Max Depth',
    sortKeys: 'Sort Output Keys (A–Z)',
    keyFilterLabel: 'Filter Keys by Substring',
    keyFilterPlaceholder: 'e.g. auth.login',
    exportFormat: 'Output Format',
    fmtJson: 'JSON',
    fmtEnv: '.env (UPPER_SNAKE)',
    fmtCsv: 'CSV (key,value)',
    fmtTs: 'TypeScript Key Union',
    invalidJson: 'Invalid JSON input',
    statKeys: 'Output Keys',
    statBytes: 'Output Size',
    downloadBtn: 'Download',
    loadNested: 'Nested Sample',
    loadFlat: 'Flat Sample',
  },
  'zh-CN': {
    modeFlatten: '扁平化展开 (Flatten)',
    modeUnflatten: '还原嵌套结构 (Unflatten)',
    swapIo: '结果回填到输入',
    inputTitle: '输入 JSON',
    optionsTitle: '转换参数设置',
    outputTitle: '转换结果',
    delimiterLabel: '路径分隔符',
    arrayModeLabel: '数组处理方式',
    arrayDot: '下标路径 (items.0.name)',
    arrayBracket: '方括号路径 (items[0].name)',
    arrayKeep: '保留数组不展开',
    maxDepthLabel: '最大展开深度',
    sortKeys: '按键名字母排序',
    keyFilterLabel: '按前缀/关键字筛选键名',
    keyFilterPlaceholder: '例如：auth.login',
    exportFormat: '导出格式',
    fmtJson: 'JSON',
    fmtEnv: '.env 环境变量',
    fmtCsv: 'CSV (key,value)',
    fmtTs: 'TypeScript 键名联合类型',
    invalidJson: 'JSON 格式错误',
    statKeys: '键数量',
    statBytes: '输出体积',
    downloadBtn: '下载文件',
    loadNested: '嵌套示例',
    loadFlat: '扁平示例',
  },
  ja: {
    modeFlatten: 'フラット化 (Flatten)',
    modeUnflatten: 'ネスト復元 (Unflatten)',
    swapIo: '出力を入力へ戻す',
    inputTitle: '入力 JSON',
    optionsTitle: '変換オプション',
    outputTitle: '変換結果',
    delimiterLabel: '区切り文字',
    arrayModeLabel: '配列の扱い',
    arrayDot: 'インデックス表記 (items.0.name)',
    arrayBracket: 'ブラケット表記 (items[0].name)',
    arrayKeep: '配列をそのまま保持',
    maxDepthLabel: '最大展開階層',
    sortKeys: 'キーを昇順ソート',
    keyFilterLabel: 'キー絞り込み',
    keyFilterPlaceholder: '例: auth.login',
    exportFormat: '出力形式',
    fmtJson: 'JSON',
    fmtEnv: '.env 形式',
    fmtCsv: 'CSV (key,value)',
    fmtTs: 'TypeScript キー Union 型',
    invalidJson: 'JSON 構文エラー',
    statKeys: '出力キー数',
    statBytes: '出力サイズ',
    downloadBtn: '保存',
    loadNested: 'ネスト例',
    loadFlat: 'フラット例',
  },
}

export function JsonFlattenUnflattenTool() {
  const copy = useLocalizedCopy(COPY)

  const [direction, setDirection] = useState<Direction>('flatten')
  const [input, setInput] = useState('')
  const [delimiter, setDelimiter] = useState('.')
  const [arrayMode, setArrayMode] = useState<ArrayMode>('dot-index')
  const [maxDepth, setMaxDepth] = useState(20)
  const [sortKeys, setSortKeys] = useState(false)
  const [keyFilter, setKeyFilter] = useState('')
  const [exportFormat, setExportFormat] = useState<ExportFormat>('json')

  const result = useMemo(() => {
    if (!input.trim()) {
      return { ok: true as const, text: '', keyCount: 0, jsonText: '', error: '' }
    }
    try {
      const parsed = JSON.parse(input)
      if (direction === 'flatten') {
        let flat = flattenObject(parsed, delimiter || '.', arrayMode, maxDepth)
        let entries = Object.entries(flat)
        const q = keyFilter.trim().toLowerCase()
        if (q) {
          entries = entries.filter(([k]) => k.toLowerCase().includes(q))
        }
        if (sortKeys) {
          entries.sort(([a], [b]) => a.localeCompare(b))
        }
        flat = Object.fromEntries(entries)

        let text = ''
        if (exportFormat === 'json') {
          text = JSON.stringify(flat, null, 2)
        } else if (exportFormat === 'env') {
          text = entries
            .map(([k, v]) => {
              const envKey = k.replace(/[^a-zA-Z0-9]+/g, '_').toUpperCase()
              const rawVal = typeof v === 'string' ? v : JSON.stringify(v)
              return `${envKey}=${JSON.stringify(rawVal)}`
            })
            .join('\n')
        } else if (exportFormat === 'csv') {
          const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
          text = ['key,value', ...entries.map(([k, v]) => `${esc(k)},${esc(typeof v === 'string' ? v : JSON.stringify(v))}`)].join('\n')
        } else {
          text =
            entries.length === 0
              ? 'export type I18nKey = never;'
              : `export type I18nKey =\n${entries.map(([k]) => `  | ${JSON.stringify(k)}`).join('\n')};`
        }

        return { ok: true as const, text, keyCount: entries.length, jsonText: JSON.stringify(flat, null, 2), error: '' }
      }

      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false as const, text: '', keyCount: 0, jsonText: '', error: 'Unflatten expects a flat JSON object { "a.b": 1 }' }
      }
      const nested = unflattenObject(parsed as Record<string, unknown>, delimiter || '.')
      const jsonText = JSON.stringify(nested, null, 2)
      return {
        ok: true as const,
        text: jsonText,
        keyCount: Object.keys(parsed as Record<string, unknown>).length,
        jsonText,
        error: '',
      }
    } catch (err) {
      return {
        ok: false as const,
        text: '',
        keyCount: 0,
        jsonText: '',
        error: err instanceof Error ? err.message : copy.invalidJson,
      }
    }
  }, [input, direction, delimiter, arrayMode, maxDepth, sortKeys, keyFilter, exportFormat, copy.invalidJson])

  const swapIo = () => {
    if (!result.ok || !result.jsonText) return
    setInput(result.jsonText)
    setDirection((d) => (d === 'flatten' ? 'unflatten' : 'flatten'))
  }

  const downloadFile = () => {
    if (!result.ok || !result.text) return
    const ext = direction === 'unflatten' || exportFormat === 'json' ? 'json' : exportFormat === 'env' ? 'env' : exportFormat === 'csv' ? 'csv' : 'ts'
    const blob = new Blob([result.text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `panetool-${direction}.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <ToolButton
            variant={direction === 'flatten' ? 'primary' : 'secondary'}
            onClick={() => setDirection('flatten')}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{copy.modeFlatten}</span>
          </ToolButton>
          <ToolButton
            variant={direction === 'unflatten' ? 'primary' : 'secondary'}
            onClick={() => setDirection('unflatten')}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{copy.modeUnflatten}</span>
          </ToolButton>
        </div>

        <ToolButton variant="ghost" size="sm" onClick={swapIo} disabled={!result.ok || !result.jsonText}>
          <ArrowLeftRight className="h-3.5 w-3.5" />
          <span>{copy.swapIo}</span>
        </ToolButton>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile label={copy.statKeys} value={result.keyCount} />
        <StatTile label={copy.statBytes} value={`${new Blob([result.text]).size.toLocaleString()} B`} />
      </div>

      <ToolPanel title={copy.optionsTitle}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ToolField label={copy.delimiterLabel}>
            <div className="flex gap-1.5">
              <ToolInput
                value={delimiter}
                onChange={(e) => setDelimiter(e.target.value)}
                className="pt-mono w-16 text-center font-bold"
              />
              {['.', '_', '/', ':'].map((d) => (
                <ToolButton
                  key={d}
                  variant={delimiter === d ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setDelimiter(d)}
                >
                  {d}
                </ToolButton>
              ))}
            </div>
          </ToolField>

          {direction === 'flatten' && (
            <>
              <ToolField label={copy.arrayModeLabel}>
                <ToolSelect
                  value={arrayMode}
                  onChange={(e) => setArrayMode(e.target.value as ArrayMode)}
                >
                  <option value="dot-index">{copy.arrayDot}</option>
                  <option value="bracket">{copy.arrayBracket}</option>
                  <option value="keep">{copy.arrayKeep}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.exportFormat}>
                <ToolSelect
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                >
                  <option value="json">{copy.fmtJson}</option>
                  <option value="env">{copy.fmtEnv}</option>
                  <option value="csv">{copy.fmtCsv}</option>
                  <option value="ts-keys">{copy.fmtTs}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.keyFilterLabel}>
                <ToolInput
                  value={keyFilter}
                  onChange={(e) => setKeyFilter(e.target.value)}
                  placeholder={copy.keyFilterPlaceholder}
                />
              </ToolField>
            </>
          )}
        </div>

        {direction === 'flatten' && (
          <div className="mt-3 flex flex-wrap items-center gap-6">
            <ToolToggle checked={sortKeys} onChange={setSortKeys} label={copy.sortKeys} />
            <div className="flex items-center gap-2 text-xs">
              <span className="pt-label">{copy.maxDepthLabel}:</span>
              <input
                type="number"
                min={1}
                max={50}
                value={maxDepth}
                onChange={(e) => setMaxDepth(Math.max(1, Number(e.target.value) || 1))}
                className="pt-input pt-mono w-16 px-2 py-1 text-xs"
              />
            </div>
          </div>
        )}
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-2">
        <ToolPanel
          title={copy.inputTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setInput(SAMPLE_NESTED)
                  setDirection('flatten')
                }}
              >
                <Sparkles className="h-3 w-3" />
                <span>{copy.loadNested}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setInput(SAMPLE_FLAT)
                  setDirection('unflatten')
                }}
              >
                <Sparkles className="h-3 w-3" />
                <span>{copy.loadFlat}</span>
              </ToolButton>
            </div>
          }
        >
          <ToolTextarea
            rows={15}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={direction === 'flatten' ? SAMPLE_NESTED : SAMPLE_FLAT}
            className="pt-mono text-xs"
            spellCheck={false}
          />
          {!result.ok && (
            <div className="mt-2 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 pt-mono text-xs text-[var(--pt-danger)]">
              {result.error}
            </div>
          )}
        </ToolPanel>

        <ToolPanel
          title={copy.outputTitle}
          actions={
            <div className="flex items-center gap-2">
              <CopyButton value={result.text} />
              <ToolButton variant="secondary" size="sm" onClick={downloadFile} disabled={!result.text}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadBtn}</span>
              </ToolButton>
            </div>
          }
        >
          <CodeOutput value={result.text} copyable={false} className="min-h-[340px] max-h-[480px] overflow-auto" />
        </ToolPanel>
      </div>
    </div>
  )
}
