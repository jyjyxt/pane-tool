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
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase() || 'field'
}

type SchemaNode =
  | { kind: 'primitive'; type: 'string' | 'int' | 'float' | 'boolean' | 'null' | 'any' }
  | { kind: 'array'; item: SchemaNode }
  | { kind: 'object'; fields: Record<string, { node: SchemaNode; optional: boolean }> }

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
    const fields: Record<string, { node: SchemaNode; optional: boolean }> = {}
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      fields[k] = { node: inferSchema(v), optional: false }
    }
    return { kind: 'object', fields }
  }
  return { kind: 'primitive', type: 'any' }
}

function mergeSchemas(a: SchemaNode, b: SchemaNode): SchemaNode {
  if (a.kind === 'primitive' && b.kind === 'primitive') {
    if (a.type === b.type) return a
    if ((a.type === 'int' && b.type === 'float') || (a.type === 'float' && b.type === 'int')) {
      return { kind: 'primitive', type: 'float' }
    }
    if (a.type === 'null') return b
    if (b.type === 'null') return a
    return { kind: 'primitive', type: 'any' }
  }
  if (a.kind === 'array' && b.kind === 'array') {
    return { kind: 'array', item: mergeSchemas(a.item, b.item) }
  }
  if (a.kind === 'object' && b.kind === 'object') {
    const allKeys = new Set([...Object.keys(a.fields), ...Object.keys(b.fields)])
    const fields: Record<string, { node: SchemaNode; optional: boolean }> = {}
    for (const key of allKeys) {
      const fa = a.fields[key]
      const fb = b.fields[key]
      if (fa && fb) {
        fields[key] = {
          node: mergeSchemas(fa.node, fb.node),
          optional: fa.optional || fb.optional,
        }
      } else if (fa) {
        fields[key] = { node: fa.node, optional: true }
      } else if (fb) {
        fields[key] = { node: fb.node, optional: true }
      }
    }
    return { kind: 'object', fields }
  }
  return { kind: 'primitive', type: 'any' }
}

function generateCode(data: unknown, lang: TargetLang, rootNameRaw: string): string {
  const rootName = toPascalCase(rootNameRaw || 'Root')
  const schema = inferSchema(data)

  if (lang === 'typescript') {
    const blocks: string[] = []
    const emit = (node: SchemaNode, name: string): string => {
      if (node.kind === 'primitive') {
        if (node.type === 'int' || node.type === 'float') return 'number'
        if (node.type === 'any') return 'unknown'
        return node.type
      }
      if (node.kind === 'array') {
        const inner = emit(node.item, `${name}Item`)
        return `${inner}[]`
      }
      const lines = [`export interface ${name} {`]
      for (const [key, field] of Object.entries(node.fields)) {
        const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : JSON.stringify(key)
        const childType = emit(field.node, toPascalCase(key))
        lines.push(`  ${safeKey}${field.optional ? '?' : ''}: ${childType}`)
      }
      lines.push('}')
      blocks.push(lines.join('\n'))
      return name
    }
    const rootType = emit(schema, rootName)
    if (schema.kind !== 'object') {
      blocks.push(`export type ${rootName} = ${rootType}`)
    }
    return blocks.join('\n\n')
  }

  if (lang === 'zod') {
    const emit = (node: SchemaNode, indent: string): string => {
      if (node.kind === 'primitive') {
        if (node.type === 'string') return 'z.string()'
        if (node.type === 'int') return 'z.number().int()'
        if (node.type === 'float') return 'z.number()'
        if (node.type === 'boolean') return 'z.boolean()'
        if (node.type === 'null') return 'z.null()'
        return 'z.unknown()'
      }
      if (node.kind === 'array') {
        return `z.array(${emit(node.item, indent)})`
      }
      const lines = ['z.object({']
      for (const [key, field] of Object.entries(node.fields)) {
        const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : JSON.stringify(key)
        const val = emit(field.node, `${indent}  `)
        lines.push(`${indent}  ${safeKey}: ${val}${field.optional ? '.optional()' : ''},`)
      }
      lines.push(`${indent}})`)
      return lines.join('\n')
    }
    return `import { z } from 'zod'\n\nexport const ${rootName}Schema = ${emit(schema, '')}\n\nexport type ${rootName} = z.infer<typeof ${rootName}Schema>`
  }

  if (lang === 'go') {
    const blocks: string[] = []
    const emit = (node: SchemaNode, name: string): string => {
      if (node.kind === 'primitive') {
        if (node.type === 'string') return 'string'
        if (node.type === 'int') return 'int64'
        if (node.type === 'float') return 'float64'
        if (node.type === 'boolean') return 'bool'
        return 'any'
      }
      if (node.kind === 'array') {
        return `[]${emit(node.item, `${name}Item`)}`
      }
      const lines = [`type ${name} struct {`]
      for (const [key, field] of Object.entries(node.fields)) {
        const goField = toPascalCase(key)
        const childType = emit(field.node, goField)
        const ptr = field.optional && !childType.startsWith('[]') && childType !== 'any' ? '*' : ''
        const omitempty = field.optional ? ',omitempty' : ''
        lines.push(`\t${goField} ${ptr}${childType} \`json:"${key}${omitempty}"\``)
      }
      lines.push('}')
      blocks.push(lines.join('\n'))
      return name
    }
    const rootType = emit(schema, rootName)
    if (schema.kind !== 'object') {
      blocks.push(`type ${rootName} ${rootType}`)
    }
    return blocks.join('\n\n')
  }

  if (lang === 'rust') {
    const blocks: string[] = ['use serde::{Deserialize, Serialize};']
    const emit = (node: SchemaNode, name: string): string => {
      if (node.kind === 'primitive') {
        if (node.type === 'string') return 'String'
        if (node.type === 'int') return 'i64'
        if (node.type === 'float') return 'f64'
        if (node.type === 'boolean') return 'bool'
        return 'Option<serde_json::Value>'
      }
      if (node.kind === 'array') {
        return `Vec<${emit(node.item, `${name}Item`)}>`
      }
      const lines = ['#[derive(Debug, Clone, Serialize, Deserialize)]', `pub struct ${name} {`]
      for (const [key, field] of Object.entries(node.fields)) {
        const rustField = toSnakeCase(key)
        const childType = emit(field.node, toPascalCase(key))
        const finalType =
          field.optional && !childType.startsWith('Option<') ? `Option<${childType}>` : childType
        if (rustField !== key) {
          lines.push(`    #[serde(rename = "${key}")]`)
        }
        lines.push(`    pub ${rustField}: ${finalType},`)
      }
      lines.push('}')
      blocks.push(lines.join('\n'))
      return name
    }
    const rootType = emit(schema, rootName)
    if (schema.kind !== 'object') {
      blocks.push(`pub type ${rootName} = ${rootType};`)
    }
    return blocks.join('\n\n')
  }

  // Python dataclass
  const blocks: string[] = [
    'from dataclasses import dataclass\nfrom typing import Any, List, Optional',
  ]
  const emit = (node: SchemaNode, name: string): string => {
    if (node.kind === 'primitive') {
      if (node.type === 'string') return 'str'
      if (node.type === 'int') return 'int'
      if (node.type === 'float') return 'float'
      if (node.type === 'boolean') return 'bool'
      return 'Optional[Any]'
    }
    if (node.kind === 'array') {
      return `List[${emit(node.item, `${name}Item`)}]`
    }
    const lines = ['@dataclass', `class ${name}:`]
    const entries = Object.entries(node.fields)
    if (entries.length === 0) {
      lines.push('    pass')
    } else {
      const req = entries.filter(([, f]) => !f.optional)
      const opt = entries.filter(([, f]) => f.optional)
      for (const [key, field] of req) {
        const childType = emit(field.node, toPascalCase(key))
        lines.push(`    ${toSnakeCase(key)}: ${childType}`)
      }
      for (const [key, field] of opt) {
        const childType = emit(field.node, toPascalCase(key))
        lines.push(`    ${toSnakeCase(key)}: Optional[${childType}] = None`)
      }
    }
    blocks.push(lines.join('\n'))
    return name
  }
  const rootType = emit(schema, rootName)
  if (schema.kind !== 'object') {
    blocks.push(`${rootName} = ${rootType}`)
  }
  return blocks.join('\n\n')
}

export function JsonToCodeTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState('')
  const [lang, setLang] = useState<TargetLang>('typescript')
  const [rootName, setRootName] = useState('ApiResponse')

  const result = useMemo(() => {
    if (!input.trim()) return { code: '', error: null as string | null }
    try {
      const parsed = JSON.parse(input) as unknown
      return { code: generateCode(parsed, lang, rootName), error: null }
    } catch (err) {
      return { code: '', error: err instanceof Error ? err.message : 'Invalid JSON' }
    }
  }, [input, lang, rootName])

  return (
    <div className="space-y-4">
      <ToolPanel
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
            {copy.invalidJson} {result.error}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.inputLabel}>
            <ToolTextarea
              rows={14}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={SAMPLE_JSON}
            />
          </ToolField>
          <ToolField label={copy.outputLabel}>
            <CodeOutput value={result.code} className="min-h-[320px]" />
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
