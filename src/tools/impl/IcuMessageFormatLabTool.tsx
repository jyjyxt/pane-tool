import {
  AlertTriangle,
  CheckCircle2,
  Globe2,
  Languages,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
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
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type AstNode =
  | { type: 'literal'; value: string }
  | { type: 'pound' }
  | { type: 'arg'; name: string; format?: string; style?: string }
  | {
      type: 'branch'
      name: string
      kind: 'plural' | 'selectordinal' | 'select'
      offset: number
      cases: Array<{ key: string; nodes: AstNode[] }>
    }

interface ParseResult {
  nodes: AstNode[]
  error?: string
}

interface VariableSchema {
  name: string
  kind: 'string' | 'number' | 'date' | 'time' | 'select'
  options?: string[]
  pluralKind?: 'plural' | 'selectordinal'
  pluralOffset?: number
}

interface LintWarning {
  severity: 'error' | 'warn'
  message: string
}

const TEST_LOCALES = [
  { code: 'en-US', label: 'English (en-US)' },
  { code: 'zh-CN', label: '中文 (zh-CN)' },
  { code: 'ja-JP', label: '日本語 (ja-JP)' },
  { code: 'fr-FR', label: 'Français (fr-FR)' },
  { code: 'de-DE', label: 'Deutsch (de-DE)' },
  { code: 'es-ES', label: 'Español (es-ES)' },
  { code: 'ru-RU', label: 'Русский (ru-RU)' },
  { code: 'pl-PL', label: 'Polski (pl-PL)' },
  { code: 'ar-EG', label: 'العربية (ar-EG)' },
  { code: 'ko-KR', label: '한국어 (ko-KR)' },
]

function parseIcuMessage(source: string): ParseResult {
  let pos = 0
  const len = source.length

  function parseNodes(stopAtBrace: boolean, inPlural: boolean): AstNode[] {
    const nodes: AstNode[] = []
    let buf = ''

    const flush = () => {
      if (buf) {
        nodes.push({ type: 'literal', value: buf })
        buf = ''
      }
    }

    while (pos < len) {
      const ch = source[pos]
      if (ch === "'") {
        if (pos + 1 < len && source[pos + 1] === "'") {
          buf += "'"
          pos += 2
          continue
        }
        if (
          pos + 1 < len &&
          (source[pos + 1] === '{' ||
            source[pos + 1] === '}' ||
            (inPlural && source[pos + 1] === '#'))
        ) {
          pos++
          while (pos < len) {
            if (source[pos] === "'") {
              if (pos + 1 < len && source[pos + 1] === "'") {
                buf += "'"
                pos += 2
              } else {
                pos++
                break
              }
            } else {
              buf += source[pos++]
            }
          }
          continue
        }
        buf += source[pos++]
        continue
      }

      if (ch === '}') {
        if (stopAtBrace) {
          flush()
          return nodes
        }
        throw new Error(`Unexpected closing brace '}' at position ${pos}`)
      }

      if (ch === '#' && inPlural) {
        flush()
        nodes.push({ type: 'pound' })
        pos++
        continue
      }

      if (ch === '{') {
        flush()
        nodes.push(parsePlaceholder())
        continue
      }

      buf += source[pos++]
    }

    if (stopAtBrace) {
      throw new Error(`Unclosed '{' block — expected '}' before end of message`)
    }
    flush()
    return nodes
  }

  function skipWs() {
    while (pos < len && /\s/.test(source[pos])) pos++
  }

  function readToken(delimiters: string): string {
    skipWs()
    const start = pos
    while (pos < len && !delimiters.includes(source[pos])) pos++
    return source.slice(start, pos).trim()
  }

  function parsePlaceholder(): AstNode {
    pos++ // consume '{'
    const name = readToken(',}')
    if (!name) throw new Error(`Empty placeholder at position ${pos}`)

    if (pos >= len) throw new Error(`Unclosed placeholder '{${name}'`)
    if (source[pos] === '}') {
      pos++
      return { type: 'arg', name }
    }

    pos++ // consume ','
    const format = readToken(',}').toLowerCase()
    if (!format) throw new Error(`Missing format type after '{${name},'`)

    if (format === 'plural' || format === 'selectordinal' || format === 'select') {
      if (source[pos] !== ',') {
        throw new Error(`Expected ',' after '${format}' in '{${name}, ${format}'`)
      }
      pos++ // consume ','
      let offset = 0
      const cases: Array<{ key: string; nodes: AstNode[] }> = []

      while (pos < len) {
        skipWs()
        if (source[pos] === '}') {
          pos++
          return { type: 'branch', name, kind: format, offset, cases }
        }
        const keyStart = pos
        while (pos < len && !/[\s{}]/.test(source[pos])) pos++
        const key = source.slice(keyStart, pos)
        if (!key) throw new Error(`Expected branch selector at position ${pos}`)

        if (key.startsWith('offset:') && (format === 'plural' || format === 'selectordinal')) {
          const n = Number(key.slice('offset:'.length))
          if (!Number.isFinite(n) || n < 0) {
            throw new Error(`Invalid plural offset '${key}'`)
          }
          offset = n
          continue
        }

        skipWs()
        if (source[pos] !== '{') {
          throw new Error(`Expected '{' after selector '${key}' at position ${pos}`)
        }
        pos++ // consume '{'
        const branchNodes = parseNodes(true, format === 'plural' || format === 'selectordinal')
        if (source[pos] !== '}') {
          throw new Error(`Unclosed branch '${key}' in '${name}'`)
        }
        pos++ // consume '}'
        cases.push({ key, nodes: branchNodes })
      }
      throw new Error(`Unclosed '${format}' block for '${name}'`)
    }

    // Simple formatted argument: number / date / time
    let style: string | undefined
    if (source[pos] === ',') {
      pos++
      style = readToken('}')
    }
    if (source[pos] !== '}') {
      throw new Error(`Expected '}' to close '{${name}, ${format}' at position ${pos}`)
    }
    pos++
    return { type: 'arg', name, format, style }
  }

  try {
    const nodes = parseNodes(false, false)
    return { nodes }
  } catch (err) {
    return { nodes: [], error: err instanceof Error ? err.message : String(err) }
  }
}

function collectVariables(nodes: AstNode[]): VariableSchema[] {
  const map = new Map<string, VariableSchema>()
  const walk = (list: AstNode[]) => {
    for (const node of list) {
      if (node.type === 'arg') {
        const prev = map.get(node.name)
        const nextKind: VariableSchema['kind'] =
          node.format === 'number'
            ? 'number'
            : node.format === 'date'
              ? 'date'
              : node.format === 'time'
                ? 'time'
                : 'string'
        if (!prev || prev.kind === 'string') {
          map.set(node.name, { name: node.name, kind: nextKind })
        }
      } else if (node.type === 'branch') {
        if (node.kind === 'plural' || node.kind === 'selectordinal') {
          const prev = map.get(node.name)
          map.set(node.name, {
            name: node.name,
            kind: 'number',
            pluralKind: prev?.pluralKind ?? node.kind,
            pluralOffset: prev?.pluralOffset ?? node.offset,
          })
        } else {
          const opts = node.cases.map((c) => c.key)
          const prev = map.get(node.name)
          const merged = Array.from(new Set([...(prev?.options || []), ...opts]))
          map.set(node.name, { name: node.name, kind: 'select', options: merged })
        }
        for (const c of node.cases) walk(c.nodes)
      }
    }
  }
  walk(nodes)
  return [...map.values()]
}

function lintAst(nodes: AstNode[], targetLocale: string): LintWarning[] {
  const warnings: LintWarning[] = []
  let expectedCardinals: string[] = ['one', 'other']
  let expectedOrdinals: string[] = ['one', 'two', 'few', 'other']
  try {
    expectedCardinals = new Intl.PluralRules(targetLocale, { type: 'cardinal' }).resolvedOptions()
      .pluralCategories
    expectedOrdinals = new Intl.PluralRules(targetLocale, { type: 'ordinal' }).resolvedOptions()
      .pluralCategories
  } catch {
    // fallback
  }

  const walk = (list: AstNode[]) => {
    for (const node of list) {
      if (node.type === 'branch') {
        const keys = new Set(node.cases.map((c) => c.key))
        if (!keys.has('other')) {
          warnings.push({
            severity: 'error',
            message: `{${node.name}, ${node.kind}} is missing the mandatory 'other' fallback branch.`,
          })
        }
        if (node.kind === 'plural' || node.kind === 'selectordinal') {
          const expected = node.kind === 'plural' ? expectedCardinals : expectedOrdinals
          const missing = expected.filter((cat) => !keys.has(cat))
          if (missing.length > 0) {
            warnings.push({
              severity: 'warn',
              message: `For ${targetLocale} (${node.kind}), CLDR expects categories [${expected.join(', ')}] — missing: ${missing.join(', ')} on {${node.name}}.`,
            })
          }
        }
        for (const c of node.cases) walk(c.nodes)
      }
    }
  }
  walk(nodes)
  return warnings
}

function formatIcuAst(
  nodes: AstNode[],
  values: Record<string, string>,
  targetLocale: string,
  poundValue?: number,
): string {
  const cardinalRules = new Intl.PluralRules(targetLocale, { type: 'cardinal' })
  const ordinalRules = new Intl.PluralRules(targetLocale, { type: 'ordinal' })

  const render = (list: AstNode[], activePound?: number): string => {
    return list
      .map((node) => {
        if (node.type === 'literal') return node.value
        if (node.type === 'pound') {
          return activePound !== undefined
            ? new Intl.NumberFormat(targetLocale).format(activePound)
            : '#'
        }
        if (node.type === 'arg') {
          const raw = values[node.name] ?? ''
          if (!node.format) return raw || `{${node.name}}`
          if (node.format === 'number') {
            const num = Number(raw)
            if (!Number.isFinite(num)) return raw
            if (node.style === 'percent') {
              return new Intl.NumberFormat(targetLocale, { style: 'percent' }).format(num)
            }
            if (node.style === 'integer') {
              return new Intl.NumberFormat(targetLocale, { maximumFractionDigits: 0 }).format(num)
            }
            if (node.style?.startsWith('currency')) {
              const curr = (node.style.split('/')[1] || 'USD').trim()
              if (!/^[A-Za-z]{3}$/.test(curr)) {
                return new Intl.NumberFormat(targetLocale).format(num)
              }
              return new Intl.NumberFormat(targetLocale, {
                style: 'currency',
                currency: curr.toUpperCase(),
              }).format(num)
            }
            return new Intl.NumberFormat(targetLocale).format(num)
          }
          if (node.format === 'date' || node.format === 'time') {
            const trimmed = raw.trim()
            let d: Date
            if (!trimmed) {
              d = new Date()
            } else {
              const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
              const timeOnlyMatch = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed)
              if (dateOnlyMatch) {
                const year = Number(dateOnlyMatch[1])
                const month = Number(dateOnlyMatch[2])
                const day = Number(dateOnlyMatch[3])
                d = new Date(0)
                d.setFullYear(year, month - 1, day)
                d.setHours(0, 0, 0, 0)
              } else if (timeOnlyMatch) {
                const hh = Number(timeOnlyMatch[1])
                const mm = Number(timeOnlyMatch[2])
                const ss = timeOnlyMatch[3] ? Number(timeOnlyMatch[3]) : 0
                if (hh > 23 || mm > 59 || ss > 59) return raw
                d = new Date()
                d.setHours(hh, mm, ss, 0)
              } else {
                d = new Date(trimmed)
              }
            }
            if (Number.isNaN(d.getTime())) return raw
            const style = (['short', 'medium', 'long', 'full'].includes(node.style || '')
              ? node.style
              : 'medium') as 'short' | 'medium' | 'long' | 'full'
            return new Intl.DateTimeFormat(
              targetLocale,
              node.format === 'date' ? { dateStyle: style } : { timeStyle: style },
            ).format(d)
          }
          return raw
        }

        // Branch node: plural / selectordinal / select
        if (node.kind === 'select') {
          const raw = values[node.name] ?? 'other'
          const picked =
            node.cases.find((c) => c.key === raw) ||
            node.cases.find((c) => c.key === 'other')
          return picked ? render(picked.nodes, activePound) : ''
        }

        const num = Number(values[node.name] ?? 0)
        const safeNum = Number.isFinite(num) ? num : 0
        const exactMatch = node.cases.find((c) => c.key === `=${safeNum}`)
        const adjusted = safeNum - node.offset
        if (exactMatch) {
          return render(exactMatch.nodes, adjusted)
        }
        const category =
          node.kind === 'plural'
            ? cardinalRules.select(adjusted)
            : ordinalRules.select(adjusted)
        const picked =
          node.cases.find((c) => c.key === category) ||
          node.cases.find((c) => c.key === 'other')
        return picked ? render(picked.nodes, adjusted) : ''
      })
      .join('')
  }

  return render(nodes, poundValue)
}

const PRESETS: Array<{
  id: string
  label: Record<LocaleId, string>
  locale: string
  template: string
  values: Record<string, string>
}> = [
  {
    id: 'nested-invite',
    label: {
      en: 'Nested Select + Plural + Offset',
      'zh-CN': '嵌套 Select + Plural + Offset',
      ja: 'ネスト Select + Plural + Offset',
    },
    locale: 'en-US',
    template: `{gender, select,
  female {{host} invited {count, plural, offset:1
    =0 {nobody to her workspace}
    =1 {{guest} to her workspace}
    one {{guest} and # other teammate to her workspace}
    other {{guest} and # other teammates to her workspace}
  }.}
  male {{host} invited {count, plural, offset:1
    =0 {nobody to his workspace}
    =1 {{guest} to his workspace}
    one {{guest} and # other teammate to his workspace}
    other {{guest} and # other teammates to his workspace}
  }.}
  other {{host} invited {count, plural, offset:1
    =0 {nobody to their workspace}
    =1 {{guest} to their workspace}
    one {{guest} and # other teammate to their workspace}
    other {{guest} and # other teammates to their workspace}
  }.}
}`,
    values: { gender: 'female', host: 'Maya', guest: 'Kenji', count: '4' },
  },
  {
    id: 'ordinal-rank',
    label: {
      en: 'Ordinal Ranking (1st / 2nd / 3rd)',
      'zh-CN': '序数词规则 (1st / 2nd / 3rd)',
      ja: '序数フォーマット (1st / 2nd / 3rd)',
    },
    locale: 'en-US',
    template: `{player} finished in {rank, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} place with {score, number, integer} pts ({accuracy, number, percent}).`,
    values: { player: 'Alex', rank: '2', score: '14850', accuracy: '0.94' },
  },
  {
    id: 'russian-plural',
    label: {
      en: 'Russian 4-Form CLDR Plural (one/few/many/other)',
      'zh-CN': '俄语四态 CLDR 复数（one/few/many/other）',
      ja: 'ロシア語 CLDR 複数形（one/few/many/other）',
    },
    locale: 'ru-RU',
    template: `В корзине {items, plural, =0 {нет товаров} one {# товар} few {# товара} many {# товаров} other {# товара}} на сумму {total, number, currency/RUB}.`,
    values: { items: '23', total: '4590' },
  },
  {
    id: 'cjk-order',
    label: {
      en: 'Order Status & Date/Currency Format',
      'zh-CN': '订单通知（日期 + 货币 + 条件分支）',
      ja: '注文通知（日付・通貨・条件分岐）',
    },
    locale: 'zh-CN',
    template: `{status, select, paid {已支付 {amount, number, currency/CNY}，预计 {eta, date, medium} 送达，共 {count, plural, =0 {0 件商品} other {# 件商品}}。} shipped {订单已发货，共 {count, plural, other {# 件包裹}}，预计 {eta, date, short} 抵达。} other {订单状态更新：{status}。}}`,
    values: { status: 'paid', amount: '299.5', eta: '2026-12-22', count: '3' },
  },
]

const COPY: Record<
  LocaleId,
  {
    editorEyebrow: string
    editorTitle: string
    presetLabel: string
    localeLabel: string
    templateLabel: string
    varsEyebrow: string
    varsTitle: string
    noVars: string
    previewEyebrow: string
    previewTitle: string
    lintEyebrow: string
    lintTitle: string
    lintClean: string
    matrixEyebrow: string
    matrixTitle: string
    matrixHint: string
    cldrLabel: string
    statVars: string
    statSyntax: string
    statCldr: string
    statWarnings: string
    validText: string
    invalidText: string
    copyJsonEntry: string
    sampleBtn: string
  }
> = {
  en: {
    editorEyebrow: 'ICU MessageFormat Parser',
    editorTitle: 'Template & Locale Workbench',
    presetLabel: 'Load Preset',
    localeLabel: 'Target CLDR Locale',
    templateLabel: 'ICU Message Template',
    varsEyebrow: 'Auto-Detected Arguments',
    varsTitle: 'Interactive Variable Controls',
    noVars: 'No placeholders detected yet. Add {name} or {count, plural, ...} in the template.',
    previewEyebrow: 'Live Rendered Output',
    previewTitle: 'Formatted String Preview',
    lintEyebrow: 'CLDR Plural Auditor',
    lintTitle: 'Syntax & Missing-Branch Diagnostics',
    lintClean: 'Syntax is valid and all CLDR plural categories for this locale are covered.',
    matrixEyebrow: 'Plural Stress Test',
    matrixTitle: 'Auto-Sweep Matrix Across Key Numbers (0, 1, 2, 3, 5, 11, 21, 102)',
    matrixHint: 'Verifies how your numeric placeholder resolves across edge-case cardinal/ordinal numbers.',
    cldrLabel: 'CLDR Plural Categories',
    statVars: 'Variables',
    statSyntax: 'Syntax',
    statCldr: 'CLDR Forms',
    statWarnings: 'Audit Issues',
    validText: 'VALID',
    invalidText: 'ERROR',
    copyJsonEntry: 'Copy i18n JSON',
    sampleBtn: 'Sample',
  },
  'zh-CN': {
    editorEyebrow: 'ICU MessageFormat 解析引擎',
    editorTitle: '国际化文案模板与语言环境',
    presetLabel: '加载经典示例',
    localeLabel: '目标 CLDR 语言环境',
    templateLabel: 'ICU 文案模板（支持 plural / select / selectordinal / number / date）',
    varsEyebrow: '自动提取参数',
    varsTitle: '交互式变量调试面板',
    noVars: '尚未检测到占位符，可在模板中输入 {name} 或 {count, plural, ...}。',
    previewEyebrow: '实时渲染结果',
    previewTitle: '格式化输出预览',
    lintEyebrow: 'CLDR 复数分支审计',
    lintTitle: '语法校验与遗漏分支诊断',
    lintClean: 'ICU 语法完全正确，且已覆盖当前语言环境的全部 CLDR 复数形态。',
    matrixEyebrow: '复数边界全量测试',
    matrixTitle: '关键数值矩阵预览（0, 1, 2, 3, 5, 11, 21, 102）',
    matrixHint: '自动遍历边界数值，一眼确认单数、双数、少复数与大数值的翻译输出。',
    cldrLabel: '当前语言 CLDR 复数规则',
    statVars: '变量数量',
    statSyntax: '语法状态',
    statCldr: 'CLDR 复数态',
    statWarnings: '审计告警',
    validText: '通过',
    invalidText: '报错',
    copyJsonEntry: '复制 i18n JSON',
    sampleBtn: '示例',
  },
  ja: {
    editorEyebrow: 'ICU MessageFormat パーサー',
    editorTitle: 'テンプレート＆ロケール検証',
    presetLabel: 'プリセット読込',
    localeLabel: '対象 CLDR ロケール',
    templateLabel: 'ICU メッセージテンプレート',
    varsEyebrow: '自動抽出された引数',
    varsTitle: 'インタラクティブ変数コントロール',
    noVars: 'プレースホルダーが見つかりません。{name} や {count, plural, ...} を記述してください。',
    previewEyebrow: 'リアルタイム出力',
    previewTitle: 'フォーマット結果プレビュー',
    lintEyebrow: 'CLDR 複数形チェッカー',
    lintTitle: '構文・分岐漏れ診断',
    lintClean: '構文エラーはなく、このロケールの CLDR 複数形カテゴリをすべて網羅しています。',
    matrixEyebrow: '複数形境界テスト',
    matrixTitle: '代表数値マトリクス検証（0, 1, 2, 3, 5, 11, 21, 102）',
    matrixHint: '数値引数を境界値で一括評価し、単数・複数・序数の出力崩れを防ぎます。',
    cldrLabel: 'このロケールの CLDR 複数形',
    statVars: '変数数',
    statSyntax: '構文',
    statCldr: 'CLDR カテゴリ',
    statWarnings: '診断警告',
    validText: '正常',
    invalidText: 'エラー',
    copyJsonEntry: 'JSON 形式でコピー',
    sampleBtn: 'サンプル',
  },
}

const SWEEP_NUMBERS = [0, 1, 2, 3, 5, 11, 21, 102]

export function IcuMessageFormatLabTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [presetId, setPresetId] = useState(PRESETS[0].id)
  const [targetLocale, setTargetLocale] = useState(PRESETS[0].locale)
  const [template, setTemplate] = useState('')
  const [values, setValues] = useState<Record<string, string>>({})

  const parsed = useMemo(() => parseIcuMessage(template), [template])
  const variables = useMemo(() => collectVariables(parsed.nodes), [parsed.nodes])
  const lintWarnings = useMemo(
    () => (parsed.error ? [] : lintAst(parsed.nodes, targetLocale)),
    [parsed, targetLocale],
  )

  const cldrInfo = useMemo(() => {
    try {
      const cardinal = new Intl.PluralRules(targetLocale, { type: 'cardinal' }).resolvedOptions()
        .pluralCategories
      const ordinal = new Intl.PluralRules(targetLocale, { type: 'ordinal' }).resolvedOptions()
        .pluralCategories
      return { cardinal, ordinal }
    } catch {
      return { cardinal: ['other'], ordinal: ['other'] }
    }
  }, [targetLocale])

  const renderedOutput = useMemo(() => {
    if (parsed.error) return ''
    try {
      return formatIcuAst(parsed.nodes, values, targetLocale)
    } catch (err) {
      return `Format error: ${err instanceof Error ? err.message : String(err)}`
    }
  }, [parsed, values, targetLocale])

  const firstNumericVar = useMemo(
    () => variables.find((v) => v.kind === 'number'),
    [variables],
  )

  const sweepRows = useMemo(() => {
    if (parsed.error || !firstNumericVar) return []
    try {
      const pluralType = firstNumericVar.pluralKind === 'selectordinal' ? 'ordinal' : 'cardinal'
      const pluralOffset = firstNumericVar.pluralOffset ?? 0
      const rules = new Intl.PluralRules(targetLocale, { type: pluralType })
      return SWEEP_NUMBERS.map((n) => {
        let output: string
        try {
          output = formatIcuAst(
            parsed.nodes,
            { ...values, [firstNumericVar.name]: String(n) },
            targetLocale,
          )
        } catch (err) {
          output = `Format error: ${err instanceof Error ? err.message : String(err)}`
        }
        return {
          n,
          category: rules.select(n - pluralOffset),
          output,
        }
      })
    } catch {
      return []
    }
  }, [parsed, firstNumericVar, targetLocale, values])

  const applyPreset = (id: string) => {
    const found = PRESETS.find((p) => p.id === id)
    if (!found) return
    setPresetId(found.id)
    setTargetLocale(found.locale)
    setTemplate(found.template)
    setValues(found.values)
  }

  const jsonSnippet = useMemo(
    () =>
      template.trim()
        ? JSON.stringify({ [presetId.replace(/-/g, '_')]: template.replace(/\s*\n\s*/g, ' ').trim() }, null, 2)
        : '',
    [presetId, template],
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statVars} value={variables.length} />
        <StatTile
          label={copy.statSyntax}
          value={!template.trim() ? '—' : parsed.error ? copy.invalidText : copy.validText}
        />
        <StatTile
          label={copy.statCldr}
          value={cldrInfo.cardinal.length}
          sub={cldrInfo.cardinal.join(' · ')}
        />
        <StatTile
          label={copy.statWarnings}
          value={parsed.error ? 1 : lintWarnings.length}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Template Editor */}
        <ToolPanel
          eyebrow={copy.editorEyebrow}
          title={copy.editorTitle}
          className="lg:col-span-7"
          actions={
            <div className="flex items-center gap-1.5">
              <CopyButton value={jsonSnippet} label={copy.copyJsonEntry} />
              <ToolButton variant="ghost" size="sm" onClick={() => applyPreset(presetId)}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.sampleBtn}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToolField label={copy.presetLabel}>
                <ToolSelect value={presetId} onChange={(e) => applyPreset(e.target.value)}>
                  {PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label[locale]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.localeLabel}>
                <ToolSelect value={targetLocale} onChange={(e) => setTargetLocale(e.target.value)}>
                  {TEST_LOCALES.map((loc) => (
                    <option key={loc.code} value={loc.code}>
                      {loc.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>

            <ToolField label={copy.templateLabel}>
              <ToolTextarea
                rows={8}
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                placeholder={PRESETS[0].template}
                className="pt-mono text-xs leading-relaxed"
                spellCheck={false}
              />
            </ToolField>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--pt-ink-muted)]">
              <Languages className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              <span>{copy.cldrLabel}:</span>
              {cldrInfo.cardinal.map((cat) => (
                <ToolBadge key={cat} tone="neutral">
                  {cat}
                </ToolBadge>
              ))}
            </div>
          </div>
        </ToolPanel>

        {/* Auto-detected Variables */}
        <ToolPanel eyebrow={copy.varsEyebrow} title={copy.varsTitle} className="lg:col-span-5">
          {variables.length === 0 ? (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noVars}</p>
          ) : (
            <div className="space-y-3">
              {variables.map((v) => {
                const val = values[v.name] ?? ''
                return (
                  <ToolField
                    key={v.name}
                    label={`{${v.name}}`}
                    hint={v.kind}
                  >
                    {v.kind === 'select' && v.options ? (
                      <ToolSelect
                        value={val || (v.options.includes('other') ? 'other' : (v.options[0] ?? ''))}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [v.name]: e.target.value }))
                        }
                      >
                        {v.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </ToolSelect>
                    ) : v.kind === 'number' ? (
                      <div className="flex items-center gap-2">
                        <ToolInput
                          type="number"
                          value={val}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [v.name]: e.target.value }))
                          }
                          className="pt-mono w-28"
                        />
                        <input
                          type="range"
                          min={0}
                          max={30}
                          step={1}
                          value={Math.max(0, Math.min(30, Number(val) || 0))}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [v.name]: e.target.value }))
                          }
                          className="flex-1 accent-[var(--pt-accent)]"
                        />
                      </div>
                    ) : v.kind === 'date' ? (
                      <ToolInput
                        type="date"
                        value={val}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [v.name]: e.target.value }))
                        }
                      />
                    ) : v.kind === 'time' ? (
                      <ToolInput
                        type="time"
                        value={val}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [v.name]: e.target.value }))
                        }
                      />
                    ) : (
                      <ToolInput
                        value={val}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [v.name]: e.target.value }))
                        }
                      />
                    )}
                  </ToolField>
                )
              })}
            </div>
          )}
        </ToolPanel>
      </div>

      {/* Live Preview + Diagnostics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ToolPanel
          eyebrow={copy.previewEyebrow}
          title={copy.previewTitle}
          className="lg:col-span-7"
          actions={<CopyButton value={renderedOutput} />}
        >
          {parsed.error ? (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="pt-mono">{parsed.error}</span>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)] p-4 text-base font-medium leading-relaxed text-[var(--pt-ink)]">
              {renderedOutput || '—'}
            </div>
          )}
        </ToolPanel>

        <ToolPanel eyebrow={copy.lintEyebrow} title={copy.lintTitle} className="lg:col-span-5">
          {!template.trim() ? (
            <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noVars}</p>
          ) : parsed.error ? (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-ink)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
              <span>{parsed.error}</span>
            </div>
          ) : lintWarnings.length === 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 p-3 text-xs text-[var(--pt-ink)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-success)]" />
              <span>{copy.lintClean}</span>
            </div>
          ) : (
            <ul className="space-y-2">
              {lintWarnings.map((w, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-[var(--pt-danger)]/35 bg-[var(--pt-danger)]/10 p-2.5 text-xs text-[var(--pt-ink)]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
                  <span>{w.message}</span>
                </li>
              ))}
            </ul>
          )}
        </ToolPanel>
      </div>

      {/* Plural Sweep Matrix */}
      {firstNumericVar && sweepRows.length > 0 && (
        <ToolPanel
          eyebrow={copy.matrixEyebrow}
          title={copy.matrixTitle}
          actions={
            <ToolBadge tone="accent2">
              <Globe2 className="h-3 w-3" /> {targetLocale} · {`{${firstNumericVar.name}}`}
            </ToolBadge>
          }
        >
          <p className="mb-3 flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
            {copy.matrixHint}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-2 pr-3 font-semibold">{firstNumericVar.name}</th>
                  <th className="py-2 pr-3 font-semibold">CLDR</th>
                  <th className="py-2 font-semibold">Rendered Message</th>
                </tr>
              </thead>
              <tbody>
                {sweepRows.map((row) => (
                  <tr key={row.n} className="border-b border-[var(--pt-border)]/60">
                    <td className="pt-mono py-2 pr-3 font-bold text-[var(--pt-accent)]">
                      {row.n}
                    </td>
                    <td className="py-2 pr-3">
                      <ToolBadge tone="neutral">{row.category}</ToolBadge>
                    </td>
                    <td className="py-2 text-[var(--pt-ink)]">{row.output}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <CodeOutput value={jsonSnippet} />
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
