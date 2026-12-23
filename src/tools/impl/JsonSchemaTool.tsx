import { AlertCircle, CheckCircle2, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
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

type SchemaDraft = '2020-12' | 'draft-07'
type JsonSchema = Record<string, unknown>
type JsonSchemaValue = JsonSchema | boolean

interface ValidationIssue {
  path: string
  message: string
}

const FORMAT_REGEXES: Record<string, RegExp> = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  'date-time': /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:[Zz]|([+-])(\d{2}):(\d{2}))$/,
  date: /^(\d{4})-(\d{2})-(\d{2})$/,
  uri: /^https?:\/\/[^\s/$.?#].[^\s]*$/i,
  ipv4: /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/,
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const daysInMonth = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return day <= daysInMonth[month - 1]
}

function matchesFormat(fmt: string, str: string): boolean {
  if (!Object.prototype.hasOwnProperty.call(FORMAT_REGEXES, fmt)) return true
  const rx = FORMAT_REGEXES[fmt]
  const match = rx.exec(str)
  if (!match) return false
  if (fmt === 'date') {
    return isValidCalendarDate(Number(match[1]), Number(match[2]), Number(match[3]))
  }
  if (fmt === 'date-time') {
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    const hour = Number(match[4])
    const minute = Number(match[5])
    const second = Number(match[6])
    if (!isValidCalendarDate(year, month, day)) return false
    if (hour > 23 || minute > 59 || second > 59) return false
    if (match[7]) {
      const tzHour = Number(match[8])
      const tzMinute = Number(match[9])
      if (tzHour > 23 || tzMinute > 59) return false
    }
  }
  return true
}

function canonicalJson(val: unknown): string {
  if (val === null || typeof val !== 'object') {
    return JSON.stringify(val)
  }
  if (Array.isArray(val)) {
    return `[${val.map(canonicalJson).join(',')}]`
  }
  const obj = val as Record<string, unknown>
  const keys = Object.keys(obj).sort()
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`
}

function detectFormat(str: string): string | undefined {
  for (const fmt of Object.keys(FORMAT_REGEXES)) {
    if (matchesFormat(fmt, str)) return fmt
  }
  return undefined
}

function inferSchema(
  value: unknown,
  opts: { markRequired: boolean; noAdditional: boolean; detectFormats: boolean },
): JsonSchema {
  if (value === null) return { type: 'null' }
  if (typeof value === 'boolean') return { type: 'boolean' }
  if (typeof value === 'number') {
    return { type: Number.isInteger(value) ? 'integer' : 'number' }
  }
  if (typeof value === 'string') {
    const out: JsonSchema = { type: 'string' }
    if (opts.detectFormats) {
      const fmt = detectFormat(value)
      if (fmt) out.format = fmt
    }
    return out
  }
  if (Array.isArray(value)) {
    const out: JsonSchema = { type: 'array' }
    if (value.length > 0) {
      const itemSchemas = value.map((item) => inferSchema(item, opts))
      out.items = mergeSchemas(itemSchemas, opts)
    }
    return out
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>
    const keys = Object.keys(obj)
    const properties: Record<string, JsonSchema> = {}
    for (const k of keys) {
      properties[k] = inferSchema(obj[k], opts)
    }
    const out: JsonSchema = {
      type: 'object',
      properties,
    }
    if (opts.markRequired && keys.length > 0) {
      out.required = keys
    }
    if (opts.noAdditional) {
      out.additionalProperties = false
    }
    return out
  }
  return {}
}

function mergeSchemas(
  schemas: JsonSchema[],
  opts: { markRequired: boolean; noAdditional: boolean; detectFormats: boolean },
): JsonSchema {
  if (schemas.length === 1) return schemas[0]
  const allObjects = schemas.every((s) => s.type === 'object')
  if (allObjects) {
    const propMap = new Map<string, JsonSchema[]>()
    const keyCounts = new Map<string, number>()
    for (const s of schemas) {
      const props = (s.properties as Record<string, JsonSchema>) || {}
      for (const [k, v] of Object.entries(props)) {
        const list = propMap.get(k) ?? []
        list.push(v)
        propMap.set(k, list)
        keyCounts.set(k, (keyCounts.get(k) ?? 0) + 1)
      }
    }
    const mergedProps: Record<string, JsonSchema> = {}
    const required: string[] = []
    for (const [k, list] of propMap.entries()) {
      mergedProps[k] = mergeSchemas(list, opts)
      if (opts.markRequired && keyCounts.get(k) === schemas.length) {
        required.push(k)
      }
    }
    const out: JsonSchema = { type: 'object', properties: mergedProps }
    if (required.length > 0) out.required = required
    if (opts.noAdditional) out.additionalProperties = false
    return out
  }

  const types = new Set<string>()
  for (const s of schemas) {
    if (typeof s.type === 'string') types.add(s.type)
    else if (Array.isArray(s.type)) for (const t of s.type) types.add(String(t))
  }
  if (types.has('integer') && types.has('number')) types.delete('integer')
  if (types.size === 1) {
    const [only] = [...types]
    if (only === 'string') {
      const fmts = new Set(schemas.map((s) => s.format).filter(Boolean))
      return fmts.size === 1 && schemas.every((s) => s.format)
        ? { type: 'string', format: [...fmts][0] }
        : { type: 'string' }
    }
    if (only === 'array') {
      const innerItems = schemas
        .map((s) => s.items)
        .filter((item): item is JsonSchema => isPlainObject(item))
      return innerItems.length > 0
        ? { type: 'array', items: mergeSchemas(innerItems, opts) }
        : { type: 'array' }
    }
    return { type: only }
  }
  return { type: [...types] }
}

function getJsonType(val: unknown): string {
  if (val === null) return 'null'
  if (Array.isArray(val)) return 'array'
  if (typeof val === 'number') return Number.isInteger(val) ? 'integer' : 'number'
  return typeof val
}

function matchesType(val: unknown, expected: string): boolean {
  const actual = getJsonType(val)
  if (expected === 'number') return actual === 'number' || actual === 'integer'
  return actual === expected
}

function validateAgainstSchema(
  data: unknown,
  schema: JsonSchemaValue | unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  if (schema === false) {
    issues.push({ path, message: 'Value is rejected by false schema' })
    return
  }
  if (schema === true || !isPlainObject(schema)) return

  if (
    Object.prototype.hasOwnProperty.call(schema, 'const') &&
    canonicalJson(data) !== canonicalJson(schema.const)
  ) {
    issues.push({ path, message: `Expected constant ${JSON.stringify(schema.const)}` })
  }

  if (Array.isArray(schema.enum)) {
    const dataCanonical = canonicalJson(data)
    const ok = schema.enum.some((v) => canonicalJson(v) === dataCanonical)
    if (!ok) {
      issues.push({ path, message: `Value must be one of: ${schema.enum.map((v) => JSON.stringify(v)).join(', ')}` })
    }
  }

  if (schema.type) {
    const allowed = Array.isArray(schema.type) ? schema.type.map(String) : [String(schema.type)]
    if (!allowed.some((t) => matchesType(data, t))) {
      issues.push({ path, message: `Expected type ${allowed.join(' | ')}, got ${getJsonType(data)}` })
      return
    }
  }

  if (typeof data === 'string') {
    const charLen = Array.from(data).length
    if (typeof schema.minLength === 'number' && charLen < schema.minLength) {
      issues.push({ path, message: `Length ${charLen} < minLength ${schema.minLength}` })
    }
    if (typeof schema.maxLength === 'number' && charLen > schema.maxLength) {
      issues.push({ path, message: `Length ${charLen} > maxLength ${schema.maxLength}` })
    }
    if (typeof schema.pattern === 'string') {
      try {
        if (!new RegExp(schema.pattern).test(data)) {
          issues.push({ path, message: `Does not match pattern /${schema.pattern}/` })
        }
      } catch {
        // invalid regex in schema
      }
    }
    if (
      typeof schema.format === 'string' &&
      Object.prototype.hasOwnProperty.call(FORMAT_REGEXES, schema.format)
    ) {
      if (!matchesFormat(schema.format, data)) {
        issues.push({ path, message: `Invalid format "${schema.format}"` })
      }
    }
  }

  if (typeof data === 'number') {
    if (typeof schema.minimum === 'number' && data < schema.minimum) {
      issues.push({ path, message: `${data} < minimum ${schema.minimum}` })
    }
    if (typeof schema.maximum === 'number' && data > schema.maximum) {
      issues.push({ path, message: `${data} > maximum ${schema.maximum}` })
    }
    if (typeof schema.exclusiveMinimum === 'number' && data <= schema.exclusiveMinimum) {
      issues.push({ path, message: `${data} <= exclusiveMinimum ${schema.exclusiveMinimum}` })
    }
    if (typeof schema.exclusiveMaximum === 'number' && data >= schema.exclusiveMaximum) {
      issues.push({ path, message: `${data} >= exclusiveMaximum ${schema.exclusiveMaximum}` })
    }
    if (typeof schema.multipleOf === 'number' && schema.multipleOf > 0) {
      const ratio = data / schema.multipleOf
      if (Math.abs(ratio - Math.round(ratio)) > 1e-9) {
        issues.push({ path, message: `${data} is not a multiple of ${schema.multipleOf}` })
      }
    }
  }

  if (Array.isArray(data)) {
    if (typeof schema.minItems === 'number' && data.length < schema.minItems) {
      issues.push({ path, message: `Array has ${data.length} items < minItems ${schema.minItems}` })
    }
    if (typeof schema.maxItems === 'number' && data.length > schema.maxItems) {
      issues.push({ path, message: `Array has ${data.length} items > maxItems ${schema.maxItems}` })
    }
    if (schema.uniqueItems === true) {
      const seen = new Set(data.map((x) => canonicalJson(x)))
      if (seen.size !== data.length) {
        issues.push({ path, message: 'Array items must be unique' })
      }
    }
    if (schema.items === false || isPlainObject(schema.items)) {
      data.forEach((item, idx) =>
        validateAgainstSchema(item, schema.items, `${path}[${idx}]`, issues),
      )
    }
  }

  if (isPlainObject(data)) {
    const obj = data
    if (Array.isArray(schema.required)) {
      for (const reqKey of schema.required) {
        const key = String(reqKey)
        if (!Object.prototype.hasOwnProperty.call(obj, key)) {
          issues.push({ path: `${path}.${key}`, message: `Missing required property "${key}"` })
        }
      }
    }
    const props = isPlainObject(schema.properties) ? schema.properties : {}
    for (const [k, v] of Object.entries(obj)) {
      if (Object.prototype.hasOwnProperty.call(props, k)) {
        validateAgainstSchema(v, props[k], `${path}.${k}`, issues)
      } else if (schema.additionalProperties === false) {
        issues.push({ path: `${path}.${k}`, message: `Additional property "${k}" is not allowed` })
      } else if (isPlainObject(schema.additionalProperties)) {
        validateAgainstSchema(v, schema.additionalProperties, `${path}.${k}`, issues)
      }
    }
  }

  if (Array.isArray(schema.allOf)) {
    for (const sub of schema.allOf) {
      validateAgainstSchema(data, sub, path, issues)
    }
  }
  if (Array.isArray(schema.anyOf)) {
    const matched = schema.anyOf.some((sub) => {
      const subIssues: ValidationIssue[] = []
      validateAgainstSchema(data, sub, path, subIssues)
      return subIssues.length === 0
    })
    if (!matched) {
      issues.push({ path, message: 'Value did not match any schema in anyOf' })
    }
  }
  if (Array.isArray(schema.oneOf)) {
    let matches = 0
    for (const sub of schema.oneOf) {
      const subIssues: ValidationIssue[] = []
      validateAgainstSchema(data, sub, path, subIssues)
      if (subIssues.length === 0) matches += 1
    }
    if (matches !== 1) {
      issues.push({ path, message: `Expected exactly 1 match in oneOf, got ${matches}` })
    }
  }
}

const SAMPLE_JSON = `{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "dev@panetool.com",
  "createdAt": "2026-12-09T08:30:00Z",
  "role": "admin",
  "active": true,
  "tags": ["local", "privacy"],
  "profile": {
    "website": "https://panetool.com",
    "score": 98.5
  }
}`

const SAMPLE_SCHEMA = JSON.stringify(
  {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    ...inferSchema(JSON.parse(SAMPLE_JSON), {
      markRequired: true,
      noAdditional: false,
      detectFormats: true,
    }),
  },
  null,
  2,
)

const COPY: Record<
  LocaleId,
  {
    title: string
    inferBtn: string
    draftLabel: string
    reqToggle: string
    noAddToggle: string
    fmtToggle: string
    jsonLabel: string
    schemaLabel: string
    resultTitle: string
    validMsg: string
    invalidCount: string
    copySchema: string
    breakSample: string
    sampleBtn: string
    clearBtn: string
    emptyHint: string
  }
> = {
  en: {
    title: 'JSON Schema Generator & Local Validator',
    inferBtn: 'Infer Schema from JSON',
    draftLabel: 'Schema Draft',
    reqToggle: 'Mark fields required',
    noAddToggle: 'additionalProperties: false',
    fmtToggle: 'Detect formats (email/uuid/uri/date)',
    jsonLabel: 'JSON Data Payload',
    schemaLabel: 'JSON Schema (Editable)',
    resultTitle: 'Validation Diagnostics',
    validMsg: 'JSON payload conforms to the schema with 0 errors.',
    invalidCount: 'validation error(s)',
    copySchema: 'Copy Schema',
    breakSample: 'Demo Invalid Data',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    emptyHint: 'Paste JSON data and a JSON Schema above (or click Sample) to validate.',
  },
  'zh-CN': {
    title: 'JSON Schema 自动推导与本地校验器',
    inferBtn: '从 JSON 一键推导 Schema',
    draftLabel: 'Schema 草案版本',
    reqToggle: '自动标记 required 必填字段',
    noAddToggle: '禁止额外字段 (additionalProperties: false)',
    fmtToggle: '自动识别 format (email/uuid/uri/date-time)',
    jsonLabel: 'JSON 数据样本',
    schemaLabel: 'JSON Schema（可直接编辑用于校验）',
    resultTitle: '实时校验诊断结果',
    validMsg: '校验通过：JSON 数据完全符合当前 Schema 约束（0 错误）。',
    invalidCount: '处校验错误',
    copySchema: '复制 Schema',
    breakSample: '注入错误示例',
    sampleBtn: '示例',
    clearBtn: '清空',
    emptyHint: '在上方粘贴 JSON 数据与 JSON Schema（或点击示例）即可实时校验。',
  },
  ja: {
    title: 'JSON Schema 自動推論＆ローカルバリデーター',
    inferBtn: 'JSON から Schema を推論',
    draftLabel: 'Schema ドラフト',
    reqToggle: 'required を自動付与',
    noAddToggle: 'additionalProperties: false',
    fmtToggle: 'format 自動検出 (email/uuid/uri/date)',
    jsonLabel: 'JSON データ',
    schemaLabel: 'JSON Schema（編集可能）',
    resultTitle: 'バリデーション診断',
    validMsg: '検証成功：エラー 0 件でスキーマに適合しています。',
    invalidCount: '件のエラー',
    copySchema: 'Schema をコピー',
    breakSample: '不正データ例を試す',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    emptyHint: '上に JSON データと JSON Schema を入力（またはサンプルを読込）して検証します。',
  },
}

export function JsonSchemaTool() {
  const copy = useLocalizedCopy(COPY)
  const [draft, setDraft] = useState<SchemaDraft>('2020-12')
  const [markRequired, setMarkRequired] = useState(true)
  const [noAdditional, setNoAdditional] = useState(false)
  const [detectFormats, setDetectFormats] = useState(true)
  const [jsonText, setJsonText] = useState('')
  const [schemaText, setSchemaText] = useState('')

  const handleInfer = () => {
    try {
      const parsed = JSON.parse(jsonText)
      const inferred = inferSchema(parsed, {
        markRequired,
        noAdditional,
        detectFormats,
      })
      const $schema =
        draft === '2020-12'
          ? 'https://json-schema.org/draft/2020-12/schema'
          : 'http://json-schema.org/draft-07/schema#'
      setSchemaText(JSON.stringify({ $schema, ...inferred }, null, 2))
    } catch {
      // handled in diagnostics
    }
  }

  const validation = useMemo(() => {
    const hasJson = jsonText.trim().length > 0
    const hasSchema = schemaText.trim().length > 0
    if (!hasJson && !hasSchema) {
      return { empty: true, parseError: null, issues: [] as ValidationIssue[] }
    }
    let parsedJson: unknown
    let parsedSchema: unknown
    if (hasJson) {
      try {
        parsedJson = JSON.parse(jsonText)
      } catch (err) {
        return {
          empty: false,
          parseError: `JSON syntax error: ${err instanceof Error ? err.message : String(err)}`,
          issues: [] as ValidationIssue[],
        }
      }
    }
    if (hasSchema) {
      try {
        parsedSchema = JSON.parse(schemaText)
      } catch (err) {
        return {
          empty: false,
          parseError: `Schema syntax error: ${err instanceof Error ? err.message : String(err)}`,
          issues: [] as ValidationIssue[],
        }
      }
    }
    if (!hasJson || !hasSchema) {
      return { empty: true, parseError: null, issues: [] as ValidationIssue[] }
    }
    const issues: ValidationIssue[] = []
    try {
      validateAgainstSchema(parsedJson, parsedSchema, '$', issues)
    } catch (err) {
      return {
        empty: false,
        parseError: `Validation error: ${err instanceof Error ? err.message : String(err)}`,
        issues: [] as ValidationIssue[],
      }
    }
    return { empty: false, parseError: null, issues }
  }, [jsonText, schemaText])

  const isValid = !validation.empty && !validation.parseError && validation.issues.length === 0

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="JSON SCHEMA STUDIO"
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton size="sm" variant="primary" onClick={handleInfer}>
              <Sparkles className="h-3.5 w-3.5" />
              {copy.inferBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setJsonText(SAMPLE_JSON)
                setSchemaText(SAMPLE_SCHEMA)
              }}
            >
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setJsonText('')
                setSchemaText('')
              }}
            >
              {copy.clearBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!schemaText.trim()) setSchemaText(SAMPLE_SCHEMA)
                setJsonText(
                  JSON.stringify(
                    {
                      id: 'not-a-uuid',
                      email: 'invalid-email',
                      createdAt: '2026-12-09T08:30:00Z',
                      active: 'yes',
                      tags: ['local', 123],
                      profile: { website: 'panetool.com', score: 'high' },
                    },
                    null,
                    2,
                  ),
                )
              }}
            >
              {copy.breakSample}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <div className="w-44">
            <ToolSelect
              value={draft}
              onChange={(e) => setDraft(e.target.value as SchemaDraft)}
              aria-label={copy.draftLabel}
            >
              <option value="2020-12">Draft 2020-12</option>
              <option value="draft-07">Draft-07</option>
            </ToolSelect>
          </div>
          <ToolToggle checked={markRequired} onChange={setMarkRequired} label={copy.reqToggle} />
          <ToolToggle checked={noAdditional} onChange={setNoAdditional} label={copy.noAddToggle} />
          <ToolToggle checked={detectFormats} onChange={setDetectFormats} label={copy.fmtToggle} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <ToolField label={copy.jsonLabel} actions={<CopyButton value={jsonText} />}>
            <ToolTextarea
              rows={15}
              className="pt-mono text-xs"
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder={SAMPLE_JSON}
            />
          </ToolField>
          <ToolField
            label={copy.schemaLabel}
            actions={<CopyButton value={schemaText} label={copy.copySchema} />}
          >
            <ToolTextarea
              rows={15}
              className="pt-mono text-xs"
              value={schemaText}
              onChange={(e) => setSchemaText(e.target.value)}
              placeholder={SAMPLE_SCHEMA}
            />
          </ToolField>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="VALIDATION"
        title={copy.resultTitle}
        actions={
          !validation.empty && (
            <ToolBadge tone={isValid ? 'success' : 'danger'}>
              {isValid ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" />
              )}
              {isValid
                ? 'PASS'
                : validation.parseError
                  ? 'SYNTAX'
                  : `${validation.issues.length} ${copy.invalidCount}`}
            </ToolBadge>
          )
        }
      >
        {validation.empty ? (
          <p className="text-xs text-[var(--pt-ink-muted)]">{copy.emptyHint}</p>
        ) : validation.parseError ? (
          <CodeOutput value={validation.parseError} copyable={false} />
        ) : isValid ? (
          <p className="text-sm font-medium text-[var(--pt-success)]">{copy.validMsg}</p>
        ) : (
          <div className="space-y-2">
            {validation.issues.map((issue, idx) => (
              <div
                key={`${issue.path}-${idx}`}
                className="flex flex-wrap items-baseline gap-2 rounded-lg border border-[var(--pt-danger)]/35 bg-[var(--pt-danger)]/8 px-3 py-2 text-xs"
              >
                <span className="pt-mono font-bold text-[var(--pt-danger)]">{issue.path}</span>
                <span className="text-[var(--pt-ink)]">{issue.message}</span>
              </div>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
