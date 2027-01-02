import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type TargetLang = 'typescript' | 'zod' | 'go' | 'rust' | 'python'

const SAMPLE_JSON = `{
  "id": 1024,
  "slug": "panetool-studio",
  "active": true,
  "rating": 4.95,
  "tags": ["local", "privacy", "fast"],
  "author": {
    "name": "Aoi",
    "verified": true,
    "website": null
  },
  "items": [
    { "code": "A-01", "views": 1200, "featured": true },
    { "code": "B-06", "views": 860 }
  ]
}`

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    targetLabel: string
    rootNameLabel: string
    sampleBtn: string
    clearBtn: string
    inputLabel: string
    outputLabel: string
    invalidJson: string
  }
> = {
  en: {
    eyebrow: 'Schema Generator',
    title: 'JSON to TypeScript, Zod, Go, Rust & Python',
    targetLabel: 'Target Language',
    rootNameLabel: 'Root Type Name',
    sampleBtn: 'Sample',
    clearBtn: 'Clear',
    inputLabel: 'JSON Input',
    outputLabel: 'Generated Types / Schema',
    invalidJson: 'Invalid JSON syntax:',
  },
  'zh-CN': {
    eyebrow: '代码模型生成',
    title: 'JSON 转 TypeScript / Zod / Go / Rust / Python',
    targetLabel: '目标语言 / 框架',
    rootNameLabel: '根类型名称',
    sampleBtn: '示例',
    clearBtn: '清空',
    inputLabel: 'JSON 输入',
    outputLabel: '生成的类型 / 模型代码',
    invalidJson: 'JSON 语法错误：',
  },
  ja: {
    eyebrow: 'スキーマ生成',
    title: 'JSON → TypeScript / Zod / Go / Rust / Python',
    targetLabel: '出力言語',
    rootNameLabel: 'ルート型名',
    sampleBtn: 'サンプル',
    clearBtn: 'クリア',
    inputLabel: 'JSON 入力',
    outputLabel: '生成コード',
    invalidJson: 'JSON 構文エラー:',
  },
}

function toPascalCase(str: string): string {
  const cleaned = str.replace(/[^a-zA-Z0-9]+/g, ' ').trim()
  if (!cleaned) return 'Item'
  const out = cleaned
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
  return /^[0-9]/.test(out) ? `T${out}` : out
}

function toSnakeCase(str: string): string {
  const out =
    str
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase() || 'field'
  return /^[0-9]/.test(out) ? `f_${out}` : out
}

const RUST_NON_RAW_KEYWORDS = new Set(['crate', 'self', 'super', 'Self'])
const RUST_KEYWORDS = new Set([
  'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern',
  'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub',
  'ref', 'return', 'self', 'Self', 'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe',
  'use', 'where', 'while', 'abstract', 'become', 'box', 'do', 'final', 'macro', 'override', 'priv',
  'try', 'typeof', 'unsized', 'virtual', 'yield', 'gen',
])

const PYTHON_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue',
  'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in',
  'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with',
  'yield',
])

function makeUniqueGoField(key: string, used: Set<string>): string {
  const base = toPascalCase(key)
  if (!used.has(base)) {
    used.add(base)
    return base
  }
  let idx = 2
  while (used.has(`${base}${idx}`)) idx++
  const cand = `${base}${idx}`
  used.add(cand)
  return cand
}

function makeUniqueRustField(key: string, used: Set<string>): string {
  const base = toSnakeCase(key)
  const normalize = (cand: string): string => {
    if (RUST_NON_RAW_KEYWORDS.has(cand)) return `${cand}_`
    if (RUST_KEYWORDS.has(cand)) return `r#${cand}`
    return cand
  }
  let cand = normalize(base)
  if (!used.has(cand)) {
    used.add(cand)
    return cand
  }
  let idx = 2
  while (used.has(normalize(`${base}_${idx}`))) idx++
  cand = normalize(`${base}_${idx}`)
  used.add(cand)
  return cand
}

function makeUniquePythonField(key: string, used: Set<string>): string {
  const base = toSnakeCase(key)
  const normalize = (cand: string): string => (PYTHON_KEYWORDS.has(cand) ? `${cand}_` : cand)
  let cand = normalize(base)
  if (!used.has(cand)) {
    used.add(cand)
    return cand
  }
  let idx = 2
  while (used.has(normalize(`${base}_${idx}`))) idx++
  cand = normalize(`${base}_${idx}`)
  used.add(cand)
  return cand
}

function escapeRustString(str: string): string {
  let out = ''
  for (const ch of str) {
    const code = ch.codePointAt(0)!
    if (ch === '\\') out += '\\\\'
    else if (ch === '"') out += '\\"'
    else if (ch === '\n') out += '\\n'
    else if (ch === '\r') out += '\\r'
    else if (ch === '\t') out += '\\t'
    else if (code < 0x20 || code === 0x7f) out += `\\u{${code.toString(16)}}`
    else out += ch
  }
  return out
}

function escapeGoDoubleQuoted(str: string): string {
  let out = ''
  for (const ch of str) {
    const code = ch.codePointAt(0)!
    if (ch === '\\') out += '\\\\'
    else if (ch === '"') out += '\\"'
    else if (ch === '\n') out += '\\n'
    else if (ch === '\r') out += '\\r'
    else if (ch === '\t') out += '\\t'
    else if (code < 0x20 || code === 0x7f) out += `\\u${code.toString(16).padStart(4, '0')}`
    else out += ch
  }
  return out
}

function formatGoJsonTag(key: string, omitempty: string): string {
  const innerTag = `json:"${escapeGoDoubleQuoted(key)}${omitempty}"`
  if (!key.includes('`') && !key.includes('\n') && !key.includes('\r')) {
    return `\`${innerTag}\``
  }
  return `"${escapeGoDoubleQuoted(innerTag)}"`
}

interface SchemaField {
  node: SchemaNode
  optional: boolean
}

type SchemaNode =
  | {
      kind: 'primitive'
      type: 'string' | 'int' | 'float' | 'boolean' | 'null' | 'any'
      nullable?: boolean
    }
  | { kind: 'array'; item: SchemaNode; nullable?: boolean }
  | { kind: 'object'; fields: Map<string, SchemaField>; nullable?: boolean }

function isNullNode(node: SchemaNode): boolean {
  return node.kind === 'primitive' && node.type === 'null'
}

function makeNullable(node: SchemaNode): SchemaNode {
  if (isNullNode(node)) return node
  if (node.kind === 'primitive' && node.type === 'any') return node
  return { ...node, nullable: true }
}

function inferSchema(val: unknown): SchemaNode {
  if (val === null) return { kind: 'primitive', type: 'null' }
  if (typeof val === 'string') return { kind: 'primitive', type: 'string' }
  if (typeof val === 'boolean') return { kind: 'primitive', type: 'boolean' }
  if (typeof val === 'number') {
    return { kind: 'primitive', type: Number.isInteger(val) ? 'int' : 'float' }
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return { kind: 'array', item: { kind: 'primitive', type: 'any' } }
    let merged = inferSchema(val[0])
    for (let i = 1; i < val.length; i++) {
      merged = mergeSchemas(merged, inferSchema(val[i]))
    }
    return { kind: 'array', item: merged }
  }
  if (typeof val === 'object') {
    const fields = new Map<string, SchemaField>()
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      fields.set(k, { node: inferSchema(v), optional: false })
    }
    return { kind: 'object', fields }
  }
  return { kind: 'primitive', type: 'any' }
}

function mergeSchemas(a: SchemaNode, b: SchemaNode): SchemaNode {
  if (isNullNode(a) && isNullNode(b)) return a
  if (isNullNode(a)) return makeNullable(b)
  if (isNullNode(b)) return makeNullable(a)

  const nullable = Boolean(a.nullable || b.nullable)

  if (a.kind === 'primitive' && b.kind === 'primitive') {
    if (a.type === b.type) return nullable ? { ...a, nullable: true } : a
    if ((a.type === 'int' && b.type === 'float') || (a.type === 'float' && b.type === 'int')) {
      return nullable
        ? { kind: 'primitive', type: 'float', nullable: true }
        : { kind: 'primitive', type: 'float' }
    }
    return { kind: 'primitive', type: 'any' }
  }
  if (a.kind === 'array' && b.kind === 'array') {
    const item = mergeSchemas(a.item, b.item)
    return nullable ? { kind: 'array', item, nullable: true } : { kind: 'array', item }
  }
  if (a.kind === 'object' && b.kind === 'object') {
    const allKeys = new Set([...a.fields.keys(), ...b.fields.keys()])
    const fields = new Map<string, SchemaField>()
    for (const key of allKeys) {
      const fa = a.fields.get(key)
      const fb = b.fields.get(key)
      if (fa && fb) {
        fields.set(key, {
          node: mergeSchemas(fa.node, fb.node),
          optional: fa.optional || fb.optional,
        })
      } else if (fa) {
        fields.set(key, { node: fa.node, optional: true })
      } else if (fb) {
        fields.set(key, { node: fb.node, optional: true })
      }
    }
    return nullable ? { kind: 'object', fields, nullable: true } : { kind: 'object', fields }
  }
  return { kind: 'primitive', type: 'any' }
}

function createTypeNameAllocator(reserved: string[] = []) {
  const used = new Set<string>(reserved)
  return (preferred: string, parentName?: string): string => {
    const base = toPascalCase(preferred)
    if (!used.has(base)) {
      used.add(base)
      return base
    }
    if (parentName && parentName !== base) {
      const qualified = `${parentName}${base}`
      if (!used.has(qualified)) {
        used.add(qualified)
        return qualified
      }
      let idx = 2
      while (used.has(`${qualified}${idx}`)) idx++
      const unique = `${qualified}${idx}`
      used.add(unique)
      return unique
    }
    let idx = 2
    while (used.has(`${base}${idx}`)) idx++
    const unique = `${base}${idx}`
    used.add(unique)
    return unique
  }
}

function generateCode(data: unknown, lang: TargetLang, rootNameRaw: string): string {
  const rootName = toPascalCase(rootNameRaw || 'Root')
  const schema = inferSchema(data)

  if (lang === 'typescript') {
    const blocks: string[] = []
    const reserveTypeName = createTypeNameAllocator()
    const finalRootName = schema.kind === 'object' ? rootName : reserveTypeName(rootName)
    const emit = (node: SchemaNode, name: string, parentName?: string): string => {
      if (node.kind === 'primitive') {
        const base =
          node.type === 'int' || node.type === 'float'
            ? 'number'
            : node.type === 'any'
              ? 'unknown'
              : node.type
        return node.nullable && base !== 'null' && base !== 'unknown' ? `${base} | null` : base
      }
      if (node.kind === 'array') {
        const inner = emit(node.item, `${name}Item`, parentName)
        const arrType = inner.includes(' | ') ? `(${inner})[]` : `${inner}[]`
        return node.nullable ? `${arrType} | null` : arrType
      }
      const typeName = reserveTypeName(name, parentName)
      const lines = [`export interface ${typeName} {`]
      for (const [key, field] of node.fields.entries()) {
        const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : JSON.stringify(key)
        const childType = emit(field.node, toPascalCase(key), typeName)
        lines.push(`  ${safeKey}${field.optional ? '?' : ''}: ${childType}`)
      }
      lines.push('}')
      blocks.push(lines.join('\n'))
      return node.nullable ? `${typeName} | null` : typeName
    }
    const rootType = emit(schema, finalRootName)
    if (schema.kind !== 'object') {
      blocks.push(`export type ${finalRootName} = ${rootType}`)
    }
    return blocks.join('\n\n')
  }

  if (lang === 'zod') {
    const emit = (node: SchemaNode, indent: string): string => {
      if (node.kind === 'primitive') {
        const base =
          node.type === 'string'
            ? 'z.string()'
            : node.type === 'int'
              ? 'z.number().int()'
              : node.type === 'float'
                ? 'z.number()'
                : node.type === 'boolean'
                  ? 'z.boolean()'
                  : node.type === 'null'
                    ? 'z.null()'
                    : 'z.unknown()'
        return node.nullable && node.type !== 'null' && node.type !== 'any'
          ? `${base}.nullable()`
          : base
      }
      if (node.kind === 'array') {
        const arr = `z.array(${emit(node.item, indent)})`
        return node.nullable ? `${arr}.nullable()` : arr
      }
      const lines = ['z.object({']
      for (const [key, field] of node.fields.entries()) {
        const safeKey =
          key === '__proto__'
            ? '["__proto__"]'
            : /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)
              ? key
              : JSON.stringify(key)
        const val = emit(field.node, `${indent}  `)
        lines.push(`${indent}  ${safeKey}: ${val}${field.optional ? '.optional()' : ''},`)
      }
      lines.push(`${indent}})`)
      const obj = lines.join('\n')
      return node.nullable ? `${obj}.nullable()` : obj
    }
    return `import { z } from 'zod'\n\nexport const ${rootName}Schema = ${emit(schema, '')}\n\nexport type ${rootName} = z.infer<typeof ${rootName}Schema>`
  }

  if (lang === 'go') {
    const blocks: string[] = []
    const reserveTypeName = createTypeNameAllocator()
    const finalRootName = schema.kind === 'object' ? rootName : reserveTypeName(rootName)
    const emit = (node: SchemaNode, name: string, parentName?: string): string => {
      if (node.kind === 'primitive') {
        const base =
          node.type === 'string'
            ? 'string'
            : node.type === 'int'
              ? 'int64'
              : node.type === 'float'
                ? 'float64'
                : node.type === 'boolean'
                  ? 'bool'
                  : 'any'
        return node.nullable && base !== 'any' ? `*${base}` : base
      }
      if (node.kind === 'array') {
        return `[]${emit(node.item, `${name}Item`, parentName)}`
      }
      const typeName = reserveTypeName(name, parentName)
      const usedFields = new Set<string>()
      const lines = [`type ${typeName} struct {`]
      for (const [key, field] of node.fields.entries()) {
        const goField = makeUniqueGoField(key, usedFields)
        const childType = emit(field.node, toPascalCase(key), typeName)
        const ptr =
          field.optional &&
          !childType.startsWith('*') &&
          !childType.startsWith('[]') &&
          childType !== 'any'
            ? '*'
            : ''
        const omitempty = field.optional ? ',omitempty' : ''
        const tag = formatGoJsonTag(key, omitempty)
        lines.push(`\t${goField} ${ptr}${childType} ${tag}`)
      }
      lines.push('}')
      blocks.push(lines.join('\n'))
      return node.nullable ? `*${typeName}` : typeName
    }
    const rootType = emit(schema, finalRootName)
    if (schema.kind !== 'object') {
      blocks.push(`type ${finalRootName} ${rootType}`)
    }
    return blocks.join('\n\n')
  }

  if (lang === 'rust') {
    const blocks: string[] = ['use serde::{Deserialize, Serialize};']
    const reserveTypeName = createTypeNameAllocator(['Self', 'Option', 'Vec', 'String'])
    const finalRootName = schema.kind === 'object' ? rootName : reserveTypeName(rootName)
    const emit = (node: SchemaNode, name: string, parentName?: string): string => {
      if (node.kind === 'primitive') {
        const base =
          node.type === 'string'
            ? 'String'
            : node.type === 'int'
              ? 'i64'
              : node.type === 'float'
                ? 'f64'
                : node.type === 'boolean'
                  ? 'bool'
                  : 'Option<serde_json::Value>'
        return node.nullable && !base.startsWith('Option<') ? `Option<${base}>` : base
      }
      if (node.kind === 'array') {
        const vec = `Vec<${emit(node.item, `${name}Item`, parentName)}>`
        return node.nullable ? `Option<${vec}>` : vec
      }
      const typeName = reserveTypeName(name, parentName)
      const usedFields = new Set<string>()
      const lines = ['#[derive(Debug, Clone, Serialize, Deserialize)]', `pub struct ${typeName} {`]
      for (const [key, field] of node.fields.entries()) {
        const rustField = makeUniqueRustField(key, usedFields)
        const childType = emit(field.node, toPascalCase(key), typeName)
        const finalType =
          field.optional && !childType.startsWith('Option<') ? `Option<${childType}>` : childType
        if (rustField !== key) {
          lines.push(`    #[serde(rename = "${escapeRustString(key)}")]`)
        }
        lines.push(`    pub ${rustField}: ${finalType},`)
      }
      lines.push('}')
      blocks.push(lines.join('\n'))
      return node.nullable ? `Option<${typeName}>` : typeName
    }
    const rootType = emit(schema, finalRootName)
    if (schema.kind !== 'object') {
      blocks.push(`pub type ${finalRootName} = ${rootType};`)
    }
    return blocks.join('\n\n')
  }

  // Python dataclass
  const blocks: string[] = [
    'from dataclasses import dataclass\nfrom typing import Any, List, Optional',
  ]
  const reserveTypeName = createTypeNameAllocator([
    'None',
    'True',
    'False',
    'Any',
    'List',
    'Optional',
  ])
  const finalRootName = schema.kind === 'object' ? rootName : reserveTypeName(rootName)
  const emit = (node: SchemaNode, name: string, parentName?: string): string => {
    if (node.kind === 'primitive') {
      const base =
        node.type === 'string'
          ? 'str'
          : node.type === 'int'
            ? 'int'
            : node.type === 'float'
              ? 'float'
              : node.type === 'boolean'
                ? 'bool'
                : 'Optional[Any]'
      return node.nullable && !base.startsWith('Optional[') ? `Optional[${base}]` : base
    }
    if (node.kind === 'array') {
      const list = `List[${emit(node.item, `${name}Item`, parentName)}]`
      return node.nullable ? `Optional[${list}]` : list
    }
    const typeName = reserveTypeName(name, parentName)
    const usedFields = new Set<string>()
    const lines = ['@dataclass', `class ${typeName}:`]
    const entries = Array.from(node.fields.entries())
    if (entries.length === 0) {
      lines.push('    pass')
    } else {
      const req = entries.filter(([, f]) => !f.optional)
      const opt = entries.filter(([, f]) => f.optional)
      for (const [key, field] of req) {
        const pyField = makeUniquePythonField(key, usedFields)
        const childType = emit(field.node, toPascalCase(key), typeName)
        lines.push(`    ${pyField}: ${childType}`)
      }
      for (const [key, field] of opt) {
        const pyField = makeUniquePythonField(key, usedFields)
        const childType = emit(field.node, toPascalCase(key), typeName)
        const optType = childType.startsWith('Optional[') ? childType : `Optional[${childType}]`
        lines.push(`    ${pyField}: ${optType} = None`)
      }
    }
    blocks.push(lines.join('\n'))
    return node.nullable ? `Optional[${typeName}]` : typeName
  }
  const rootType = emit(schema, finalRootName)
  if (schema.kind !== 'object') {
    blocks.push(`${finalRootName} = ${rootType}`)
  }
  return blocks.join('\n\n')
}

export function JsonToCodeTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [lang, setLang] = useState<TargetLang>('typescript')
  const [rootName, setRootName] = useState('ApiResponse')

  const result = useMemo(() => {
    if (!input.trim()) return { code: '', error: null as string | null, isParseError: false }
    let parsed: unknown
    try {
      parsed = JSON.parse(input) as unknown
    } catch (err) {
      return {
        code: '',
        error: err instanceof Error ? err.message : 'Invalid JSON',
        isParseError: true,
      }
    }
    try {
      return { code: generateCode(parsed, lang, rootName), error: null, isParseError: false }
    } catch (err) {
      return {
        code: '',
        error: err instanceof Error ? err.message : 'Code generation failed',
        isParseError: false,
      }
    }
  }, [input, lang, rootName])

  return (
    <div className="flex flex-1 flex-col">
      <ToolPanel
        className="flex flex-1 flex-col"
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton size="sm" variant="secondary" onClick={() => setInput(SAMPLE_JSON)}>
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ToolField label={copy.targetLabel}>
            <ToolSelect value={lang} onChange={(e) => setLang(e.target.value as TargetLang)}>
              <option value="typescript">TypeScript Interface</option>
              <option value="zod">Zod Schema + Type</option>
              <option value="go">Go Struct (json tags)</option>
              <option value="rust">Rust Struct (serde)</option>
              <option value="python">Python Dataclass</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.rootNameLabel}>
            <ToolInput
              value={rootName}
              onChange={(e) => setRootName(e.target.value)}
              className="pt-mono"
            />
          </ToolField>
        </div>

        {result.error && (
          <p className="mb-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 pt-mono text-xs text-[var(--pt-danger)]">
            {result.isParseError ? `${copy.invalidJson} ` : ''}
            {result.error}
          </p>
        )}

        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.inputLabel} className="lg:min-h-0">
            <ToolTextarea
              rows={12}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLE_JSON}
              className="lg:flex-1 lg:min-h-[360px] lg:resize-none"
            />
          </ToolField>
          <ToolField label={copy.outputLabel} className="lg:min-h-0">
            <CodeOutput
              value={result.code}
              className="min-h-[280px] overflow-y-auto lg:flex-1 lg:min-h-[360px] lg:max-h-[calc(100svh-22rem)]"
            />
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
