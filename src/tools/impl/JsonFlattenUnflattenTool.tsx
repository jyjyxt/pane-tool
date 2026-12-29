import { AlertTriangle, ArrowLeftRight, Download, Layers, ShieldCheck, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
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
import {
  type AmbiguousKeyWarning,
  type ArrayMode,
  type FlattenCollision,
  type UnflattenCollision,
  defineOwnProp,
  flattenJson,
  unflattenJson,
} from '#/tools/json/jsonFlatten'

type Direction = 'flatten' | 'unflatten'
type ExportFormat = 'json' | 'env' | 'csv' | 'ts-keys'

const MAX_DISPLAY_WARNINGS = 20
const MAX_DISPLAY_AMBIGUOUS = 12
const MIN_DEPTH = 1
const MAX_DEPTH = 50
const DEFAULT_DEPTH = 20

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

function parseDepthValue(raw: string): number {
  const trimmed = raw.trim()
  if (!trimmed) return DEFAULT_DEPTH
  const parsed = Number.parseInt(trimmed, 10)
  if (!Number.isFinite(parsed)) return DEFAULT_DEPTH
  return Math.min(MAX_DEPTH, Math.max(MIN_DEPTH, parsed))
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
    escapeKeysFlatten: string
    escapeKeysUnflatten: string
    keyFilterLabel: string
    keyFilterPlaceholder: string
    exportFormat: string
    fmtJson: string
    fmtEnv: string
    fmtCsv: string
    fmtTs: string
    invalidJson: string
    unflattenObjectOnly: string
    statKeys: string
    statBytes: string
    statCollisions: string
    downloadBtn: string
    loadNested: string
    loadFlat: string
    collisionTitle: (count: number) => string
    collisionSubtitle: string
    enableEscapingBtn: string
    overwrittenTag: string
    keptTag: string
    ambiguousTitle: (count: number) => string
    ambiguousSubtitle: (esc: string, delim: string) => string
    unflattenCollisionTitle: (count: number) => string
    unflattenCollisionSubtitle: string
    moreItems: (count: number) => string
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
    escapeKeysFlatten: 'Escape delimiter & brackets (lossless)',
    escapeKeysUnflatten: 'Unescape escaped keys (lossless)',
    keyFilterLabel: 'Filter Keys by Substring',
    keyFilterPlaceholder: 'e.g. auth.login',
    exportFormat: 'Output Format',
    fmtJson: 'JSON',
    fmtEnv: '.env (UPPER_SNAKE)',
    fmtCsv: 'CSV (key,value)',
    fmtTs: 'TypeScript Key Union',
    invalidJson: 'Invalid JSON input',
    unflattenObjectOnly: 'Unflatten expects a flat JSON object { "a.b": 1 }',
    statKeys: 'Output Keys',
    statBytes: 'Output Size',
    statCollisions: 'Key Collisions',
    downloadBtn: 'Download',
    loadNested: 'Nested Sample',
    loadFlat: 'Flat Sample',
    collisionTitle: (n) =>
      n === 1
        ? '1 flattened-key collision detected — an earlier value was overwritten'
        : `${n} flattened-key collisions detected — earlier values were overwritten`,
    collisionSubtitle:
      'Multiple source paths resolved to the same output key. Enable key escaping to preserve every value losslessly.',
    enableEscapingBtn: 'Enable Key Escaping',
    overwrittenTag: 'overwritten',
    keptTag: 'kept',
    ambiguousTitle: (n) =>
      n === 1
        ? '1 key contains unescaped delimiter or bracket syntax'
        : `${n} keys contain unescaped delimiter or bracket syntax`,
    ambiguousSubtitle: (esc, delim) =>
      `Unflattening this output will split keys containing "${delim}" or "[n]" into nested objects/arrays. Enable key escaping (${esc}) for lossless round-trips.`,
    unflattenCollisionTitle: (n) =>
      n === 1
        ? '1 key path conflict detected during unflatten'
        : `${n} key path conflicts detected during unflatten`,
    unflattenCollisionSubtitle:
      'Multiple flat keys mapped to the same or overlapping nested path; later entries overwrote earlier values.',
    moreItems: (n) => `+${n} more`,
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
    escapeKeysFlatten: '转义键名中的分隔符与方括号（无损往返）',
    escapeKeysUnflatten: '解析转义键名（无损还原）',
    keyFilterLabel: '按前缀/关键字筛选键名',
    keyFilterPlaceholder: '例如：auth.login',
    exportFormat: '导出格式',
    fmtJson: 'JSON',
    fmtEnv: '.env 环境变量',
    fmtCsv: 'CSV (key,value)',
    fmtTs: 'TypeScript 键名联合类型',
    invalidJson: 'JSON 格式错误',
    unflattenObjectOnly: '还原嵌套结构需要输入扁平 JSON 对象，例如 { "a.b": 1 }',
    statKeys: '键数量',
    statBytes: '输出体积',
    statCollisions: '键名冲突',
    downloadBtn: '下载文件',
    loadNested: '嵌套示例',
    loadFlat: '扁平示例',
    collisionTitle: (n) => `检测到 ${n} 处扁平键名冲突——先前的键值已被覆盖`,
    collisionSubtitle: '多个源路径展开后生成了相同的键名。开启「键名转义」可避免数据丢失并支持无损还原。',
    enableEscapingBtn: '开启键名转义',
    overwrittenTag: '被覆盖',
    keptTag: '保留',
    ambiguousTitle: (n) => `有 ${n} 个键名包含未转义的分隔符或方括号下标`,
    ambiguousSubtitle: (esc, delim) =>
      `直接还原时，含 "${delim}" 或 "[n]" 的原始键名会被拆成嵌套对象/数组。开启转义（${esc}）可确保无损往返。`,
    unflattenCollisionTitle: (n) => `还原过程中检测到 ${n} 处路径冲突`,
    unflattenCollisionSubtitle: '多个扁平键指向相同或重叠的嵌套路径，后续条目覆盖了先前的值。',
    moreItems: (n) => `其余 ${n} 项未展开`,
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
    escapeKeysFlatten: '区切り文字・ブラケットをエスケープ（可逆）',
    escapeKeysUnflatten: 'エスケープ済みキーを復元（可逆）',
    keyFilterLabel: 'キー絞り込み',
    keyFilterPlaceholder: '例: auth.login',
    exportFormat: '出力形式',
    fmtJson: 'JSON',
    fmtEnv: '.env 形式',
    fmtCsv: 'CSV (key,value)',
    fmtTs: 'TypeScript キー Union 型',
    invalidJson: 'JSON 構文エラー',
    unflattenObjectOnly: 'ネスト復元にはフラットな JSON オブジェクト { "a.b": 1 } が必要です',
    statKeys: '出力キー数',
    statBytes: '出力サイズ',
    statCollisions: 'キー衝突',
    downloadBtn: '保存',
    loadNested: 'ネスト例',
    loadFlat: 'フラット例',
    collisionTitle: (n) => `フラット化キーの衝突を ${n} 件検出 — 先の値が上書きされました`,
    collisionSubtitle:
      '複数のパスが同一キーに展開されています。キーエスケープを有効にすると値を失わず可逆変換できます。',
    enableEscapingBtn: 'キーエスケープを有効化',
    overwrittenTag: '上書き',
    keptTag: '保持',
    ambiguousTitle: (n) => `未エスケープの区切り文字またはブラケットを含むキーが ${n} 件あります`,
    ambiguousSubtitle: (esc, delim) =>
      `復元時に "${delim}" や "[n]" がネスト構造として解釈されます。可逆変換にはエスケープ (${esc}) を有効にしてください。`,
    unflattenCollisionTitle: (n) => `ネスト復元時に ${n} 件のパス衝突を検出しました`,
    unflattenCollisionSubtitle:
      '複数のフラットキーが同一または重複するネストパスにマッピングされ、後のエントリが先の値を上書きしました。',
    moreItems: (n) => `他 ${n} 件`,
  },
}

interface ComputeResult {
  ok: boolean
  text: string
  keyCount: number
  jsonText: string
  error: string
  flattenCollisions: FlattenCollision[]
  ambiguousKeys: AmbiguousKeyWarning[]
  unflattenCollisions: UnflattenCollision[]
  escapeChar: string
}

export function JsonFlattenUnflattenTool() {
  const copy = useLocalizedCopy(COPY)

  const [direction, setDirection] = useState<Direction>('flatten')
  const [input, setInput] = useState('')
  const [delimiter, setDelimiter] = useState('.')
  const [arrayMode, setArrayMode] = useState<ArrayMode>('dot-index')
  const [maxDepthDraft, setMaxDepthDraft] = useState(String(DEFAULT_DEPTH))
  const [sortKeys, setSortKeys] = useState(false)
  const [escapeKeys, setEscapeKeys] = useState(false)
  const [keyFilter, setKeyFilter] = useState('')
  const [exportFormat, setExportFormat] = useState<ExportFormat>('json')

  const maxDepth = useMemo(() => parseDepthValue(maxDepthDraft), [maxDepthDraft])
  const effectiveDelimiter = delimiter || '.'

  const result: ComputeResult = useMemo(() => {
    if (!input.trim()) {
      return {
        ok: true,
        text: '',
        keyCount: 0,
        jsonText: '',
        error: '',
        flattenCollisions: [],
        ambiguousKeys: [],
        unflattenCollisions: [],
        escapeChar: '\\',
      }
    }
    try {
      const parsed = JSON.parse(input)
      if (direction === 'flatten') {
        const { flat: rawFlat, collisions, ambiguousKeys, escapeChar } = flattenJson(parsed, {
          delimiter: effectiveDelimiter,
          arrayMode,
          maxDepth,
          escapeKeys,
        })

        let entries = Object.entries(rawFlat)
        const q = keyFilter.trim().toLowerCase()
        if (q) {
          entries = entries.filter(([k]) => k.toLowerCase().includes(q))
        }
        if (sortKeys) {
          entries.sort(([a], [b]) => a.localeCompare(b))
        }

        const flat: Record<string, unknown> = Object.create(null)
        for (const [k, v] of entries) {
          defineOwnProp(flat, k, v)
        }

        const jsonText = JSON.stringify(flat, null, 2)
        let text = ''
        if (exportFormat === 'json') {
          text = jsonText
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
          text = [
            'key,value',
            ...entries.map(([k, v]) => `${esc(k)},${esc(typeof v === 'string' ? v : JSON.stringify(v))}`),
          ].join('\n')
        } else {
          text =
            entries.length === 0
              ? 'export type I18nKey = never;'
              : `export type I18nKey =\n${entries.map(([k]) => `  | ${JSON.stringify(k)}`).join('\n')};`
        }

        return {
          ok: true,
          text,
          keyCount: entries.length,
          jsonText,
          error: '',
          flattenCollisions: collisions,
          ambiguousKeys,
          unflattenCollisions: [],
          escapeChar,
        }
      }

      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          ok: false,
          text: '',
          keyCount: 0,
          jsonText: '',
          error: copy.unflattenObjectOnly,
          flattenCollisions: [],
          ambiguousKeys: [],
          unflattenCollisions: [],
          escapeChar: '\\',
        }
      }

      const { nested, collisions, escapeChar } = unflattenJson(parsed as Record<string, unknown>, {
        delimiter: effectiveDelimiter,
        unescapeKeys: escapeKeys,
      })
      const jsonText = JSON.stringify(nested, null, 2)
      return {
        ok: true,
        text: jsonText,
        keyCount: Object.keys(parsed as Record<string, unknown>).length,
        jsonText,
        error: '',
        flattenCollisions: [],
        ambiguousKeys: [],
        unflattenCollisions: collisions,
        escapeChar,
      }
    } catch (err) {
      return {
        ok: false,
        text: '',
        keyCount: 0,
        jsonText: '',
        error: err instanceof Error ? err.message : copy.invalidJson,
        flattenCollisions: [],
        ambiguousKeys: [],
        unflattenCollisions: [],
        escapeChar: '\\',
      }
    }
  }, [
    input,
    direction,
    effectiveDelimiter,
    arrayMode,
    maxDepth,
    sortKeys,
    escapeKeys,
    keyFilter,
    exportFormat,
    copy.invalidJson,
    copy.unflattenObjectOnly,
  ])

  const collisionCount =
    direction === 'flatten' ? result.flattenCollisions.length : result.unflattenCollisions.length

  const outputBytes = useMemo(() => new TextEncoder().encode(result.text).byteLength, [result.text])

  const swapIo = () => {
    if (!result.ok || !result.jsonText) return
    setInput(result.jsonText)
    setDirection((d) => (d === 'flatten' ? 'unflatten' : 'flatten'))
  }

  const downloadFile = () => {
    if (!result.ok || !result.text) return
    const ext =
      direction === 'unflatten' || exportFormat === 'json'
        ? 'json'
        : exportFormat === 'env'
          ? 'env'
          : exportFormat === 'csv'
            ? 'csv'
            : 'ts'
    const blob = new Blob([result.text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `panetool-${direction}.${ext}`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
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

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={copy.statKeys} value={result.keyCount} />
        <StatTile label={copy.statBytes} value={`${outputBytes.toLocaleString()} B`} />
        <StatTile
          label={copy.statCollisions}
          value={
            <span className={collisionCount > 0 ? 'text-[var(--pt-danger)]' : undefined}>
              {collisionCount}
            </span>
          }
        />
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

        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2.5">
          <ToolToggle
            checked={escapeKeys}
            onChange={setEscapeKeys}
            label={direction === 'flatten' ? copy.escapeKeysFlatten : copy.escapeKeysUnflatten}
          />
          {direction === 'flatten' && (
            <>
              <ToolToggle checked={sortKeys} onChange={setSortKeys} label={copy.sortKeys} />
              <div className="flex items-center gap-2 text-xs">
                <span className="pt-label">{copy.maxDepthLabel}:</span>
                <ToolInput
                  type="number"
                  size="sm"
                  min={MIN_DEPTH}
                  max={MAX_DEPTH}
                  value={maxDepthDraft}
                  onChange={(e) => setMaxDepthDraft(e.target.value)}
                  onBlur={() => setMaxDepthDraft(String(parseDepthValue(maxDepthDraft)))}
                  className="pt-mono w-16 text-center"
                />
              </div>
            </>
          )}
        </div>
      </ToolPanel>

      {result.ok && direction === 'flatten' && result.flattenCollisions.length > 0 && (
        <div
          role="alert"
          className="space-y-2.5 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 p-3.5 text-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
              <div>
                <div className="font-bold text-[var(--pt-danger)]">
                  {copy.collisionTitle(result.flattenCollisions.length)}
                </div>
                <div className="mt-0.5 text-[var(--pt-ink-soft)]">{copy.collisionSubtitle}</div>
              </div>
            </div>
            {!escapeKeys && (
              <ToolButton variant="secondary" size="sm" onClick={() => setEscapeKeys(true)}>
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{copy.enableEscapingBtn}</span>
              </ToolButton>
            )}
          </div>

          <ul className="max-h-44 space-y-1.5 overflow-auto border-t border-[var(--pt-danger)]/25 pt-2 pt-mono">
            {result.flattenCollisions.slice(0, MAX_DISPLAY_WARNINGS).map((item) => (
              <li
                key={item.flattenedKey}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--pt-ink)]"
              >
                <ToolBadge tone="danger" className="normal-case tracking-normal">
                  {JSON.stringify(item.flattenedKey)}
                </ToolBadge>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {item.entries.map((entry, idx) => {
                    const isKept = idx === item.entries.length - 1
                    return (
                      <span
                        key={`${entry.path}-${idx}`}
                        className="inline-flex items-center gap-1 text-[var(--pt-ink-soft)]"
                      >
                        {idx > 0 && <span className="text-[var(--pt-ink-muted)]">→</span>}
                        <span className="text-[var(--pt-ink)]">{entry.path}</span>
                        <span className="text-[var(--pt-ink-muted)]">= {entry.valuePreview}</span>
                        <span
                          className={
                            isKept
                              ? 'font-semibold text-[var(--pt-success)]'
                              : 'font-semibold text-[var(--pt-danger)]'
                          }
                        >
                          [{isKept ? copy.keptTag : copy.overwrittenTag}]
                        </span>
                      </span>
                    )
                  })}
                </div>
              </li>
            ))}
            {result.flattenCollisions.length > MAX_DISPLAY_WARNINGS && (
              <li className="text-[var(--pt-ink-muted)]">
                {copy.moreItems(result.flattenCollisions.length - MAX_DISPLAY_WARNINGS)}
              </li>
            )}
          </ul>
        </div>
      )}

      {result.ok && direction === 'flatten' && !escapeKeys && result.ambiguousKeys.length > 0 && (
        <div
          role="status"
          className="space-y-2 border border-[var(--pt-warning)] bg-[var(--pt-warning)]/10 p-3.5 text-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-warning)]" />
              <div>
                <div className="font-bold text-[var(--pt-warning)]">
                  {copy.ambiguousTitle(result.ambiguousKeys.length)}
                </div>
                <div className="mt-0.5 text-[var(--pt-ink-soft)]">
                  {copy.ambiguousSubtitle(result.escapeChar, effectiveDelimiter)}
                </div>
              </div>
            </div>
            {result.flattenCollisions.length === 0 && (
              <ToolButton variant="secondary" size="sm" onClick={() => setEscapeKeys(true)}>
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{copy.enableEscapingBtn}</span>
              </ToolButton>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-[var(--pt-warning)]/25 pt-2 pt-mono">
            {result.ambiguousKeys.slice(0, MAX_DISPLAY_AMBIGUOUS).map((item, idx) => (
              <span
                key={`${item.path}-${idx}`}
                className="border border-[var(--pt-warning)]/50 bg-[var(--pt-surface-elevated)] px-1.5 py-0.5 text-[var(--pt-ink)]"
              >
                {item.path}
              </span>
            ))}
            {result.ambiguousKeys.length > MAX_DISPLAY_AMBIGUOUS && (
              <span className="self-center text-[var(--pt-ink-muted)]">
                {copy.moreItems(result.ambiguousKeys.length - MAX_DISPLAY_AMBIGUOUS)}
              </span>
            )}
          </div>
        </div>
      )}

      {result.ok && direction === 'unflatten' && result.unflattenCollisions.length > 0 && (
        <div
          role="alert"
          className="space-y-2.5 border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 p-3.5 text-xs"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
            <div>
              <div className="font-bold text-[var(--pt-danger)]">
                {copy.unflattenCollisionTitle(result.unflattenCollisions.length)}
              </div>
              <div className="mt-0.5 text-[var(--pt-ink-soft)]">{copy.unflattenCollisionSubtitle}</div>
            </div>
          </div>

          <ul className="max-h-44 space-y-1.5 overflow-auto border-t border-[var(--pt-danger)]/25 pt-2 pt-mono">
            {result.unflattenCollisions.slice(0, MAX_DISPLAY_WARNINGS).map((item, idx) => (
              <li
                key={`${item.targetPath}-${idx}`}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--pt-ink)]"
              >
                <ToolBadge tone="danger" className="normal-case tracking-normal">
                  {item.targetPath}
                </ToolBadge>
                <span className="text-[var(--pt-ink-soft)]">
                  <span className="text-[var(--pt-ink)]">{JSON.stringify(item.previousKey)}</span>
                  <span className="text-[var(--pt-ink-muted)]"> = {item.previousPreview}</span>
                  <span className="ml-1 font-semibold text-[var(--pt-danger)]">
                    [{copy.overwrittenTag}]
                  </span>
                </span>
                <span className="text-[var(--pt-ink-muted)]">→</span>
                <span className="text-[var(--pt-ink-soft)]">
                  <span className="text-[var(--pt-ink)]">{JSON.stringify(item.overwritingKey)}</span>
                  <span className="text-[var(--pt-ink-muted)]"> = {item.overwritingPreview}</span>
                  <span className="ml-1 font-semibold text-[var(--pt-success)]">
                    [{copy.keptTag}]
                  </span>
                </span>
              </li>
            ))}
            {result.unflattenCollisions.length > MAX_DISPLAY_WARNINGS && (
              <li className="text-[var(--pt-ink-muted)]">
                {copy.moreItems(result.unflattenCollisions.length - MAX_DISPLAY_WARNINGS)}
              </li>
            )}
          </ul>
        </div>
      )}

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
