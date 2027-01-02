import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

type XmlAction = 'format' | 'minify' | 'xml-to-json' | 'json-to-xml'

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<catalog edition="2026"><tool id="A-01" featured="true"><name>Image Compressor</name><category>images</category><local>true</local></tool><tool id="B-06"><name>AES-GCM Cipher</name><category>crypto</category><local>true</local></tool></catalog>`

const SAMPLE_JSON = `{
  "catalog": {
    "@edition": "2026",
    "tool": [
      { "@id": "A-01", "name": "Image Compressor", "local": true },
      { "@id": "B-06", "name": "AES-GCM Cipher", "local": true }
    ]
  }
}`

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    actionLabel: string
    actFormat: string
    actMinify: string
    actToJson: string
    actToXml: string
    indentLabel: string
    sampleBtn: string
    clearBtn: string
    inputLabel: string
    outputLabel: string
    validBadge: string
    errorPrefix: string
  }
> = {
  en: {
    eyebrow: 'XML Workbench',
    title: 'XML Formatter, Validator & JSON Converter',
    actionLabel: 'Operation',
    actFormat: 'Format XML (Pretty)',
    actMinify: 'Minify XML',
    actToJson: 'XML → JSON',
    actToXml: 'JSON → XML',
    indentLabel: 'Indentation',
    sampleBtn: 'Load Sample',
    clearBtn: 'Clear',
    inputLabel: 'Source Input',
    outputLabel: 'Result Output',
    validBadge: 'Valid syntax',
    errorPrefix: 'Parse Error:',
  },
  'zh-CN': {
    eyebrow: 'XML 工作台',
    title: 'XML 格式化、校验与 JSON 互转',
    actionLabel: '操作模式',
    actFormat: 'XML 格式化美化',
    actMinify: 'XML 单行压缩',
    actToJson: 'XML → JSON',
    actToXml: 'JSON → XML',
    indentLabel: '缩进',
    sampleBtn: '加载示例',
    clearBtn: '清空',
    inputLabel: '输入内容',
    outputLabel: '输出结果',
    validBadge: '语法校验通过',
    errorPrefix: '解析错误：',
  },
  ja: {
    eyebrow: 'XML ワークベンチ',
    title: 'XML 整形・検証・JSON 変換',
    actionLabel: 'モード',
    actFormat: 'XML 整形（プリティ）',
    actMinify: 'XML 圧縮',
    actToJson: 'XML → JSON',
    actToXml: 'JSON → XML',
    indentLabel: 'インデント',
    sampleBtn: 'サンプル読込',
    clearBtn: 'クリア',
    inputLabel: '入力',
    outputLabel: '出力',
    validBadge: '構文は正常です',
    errorPrefix: '解析エラー:',
  },
}

function escapeXmlText(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function isValidXmlTagName(name: string): boolean {
  return /^[\p{L}_][\p{L}\p{N}._-]*(?::[\p{L}_][\p{L}\p{N}._-]*)?$/u.test(name)
}

function serializeNodePretty(node: Node, level: number, indentStr: string, compact = false): string {
  const pad = compact ? '' : indentStr.repeat(level)
  if (node.nodeType === 3) {
    const t = node.textContent?.trim() ?? ''
    return t ? `${pad}${escapeXmlText(t)}` : ''
  }
  if (node.nodeType === 4) {
    return `${pad}<![CDATA[${node.textContent ?? ''}]]>`
  }
  if (node.nodeType === 8) {
    return `${pad}<!--${node.textContent ?? ''}-->`
  }
  if (node.nodeType !== 1) return ''

  const el = node as Element
  const attrs = Array.from(el.attributes)
    .map((a) => ` ${a.name}="${escapeXmlText(a.value)}"`)
    .join('')

  const children = Array.from(el.childNodes).filter(
    (c) => c.nodeType !== 3 || (c.textContent ?? '').trim().length > 0,
  )

  if (children.length === 0) {
    return `${pad}<${el.tagName}${attrs} />`
  }
  if (children.length === 1 && children[0].nodeType === 3) {
    return `${pad}<${el.tagName}${attrs}>${escapeXmlText((children[0].textContent ?? '').trim())}</${el.tagName}>`
  }

  const inner = children
    .map((c) => serializeNodePretty(c, level + 1, indentStr, compact))
    .filter(Boolean)
    .join(compact ? '' : '\n')
  if (compact) {
    return `<${el.tagName}${attrs}>${inner}</${el.tagName}>`
  }
  return `${pad}<${el.tagName}${attrs}>\n${inner}\n${pad}</${el.tagName}>`
}

function elementToJson(el: Element): unknown {
  const obj: Record<string, unknown> = Object.create(null)
  for (const attr of Array.from(el.attributes)) {
    obj[`@${attr.name}`] = attr.value
  }
  const childElements = Array.from(el.children)
  const textContent = Array.from(el.childNodes)
    .filter((n) => n.nodeType === 3 || n.nodeType === 4)
    .map((n) => n.textContent ?? '')
    .join('')
    .trim()

  if (childElements.length === 0) {
    if (Object.keys(obj).length === 0) {
      if (textContent === 'true') return true
      if (textContent === 'false') return false
      if (textContent !== '' && !Number.isNaN(Number(textContent)) && /^-?\d+(\.\d+)?$/.test(textContent)) {
        return Number(textContent)
      }
      return textContent
    }
    if (textContent) obj['#text'] = textContent
    return obj
  }

  for (const child of childElements) {
    const val = elementToJson(child)
    if (Object.prototype.hasOwnProperty.call(obj, child.tagName)) {
      const existing = obj[child.tagName]
      if (Array.isArray(existing)) existing.push(val)
      else obj[child.tagName] = [existing, val]
    } else {
      obj[child.tagName] = val
    }
  }
  if (textContent) obj['#text'] = textContent
  return obj
}

function jsonToXml(value: unknown, tagName: string, level: number, indentStr: string): string {
  const pad = indentStr.repeat(level)
  if (value === null || value === undefined) {
    return `${pad}<${tagName} />`
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => jsonToXml(item, tagName, level, indentStr))
      .filter(Boolean)
      .join('\n')
  }
  if (typeof value !== 'object') {
    return `${pad}<${tagName}>${escapeXmlText(String(value))}</${tagName}>`
  }
  const rec = value as Record<string, unknown>
  const attrs: string[] = []
  const children: string[] = []
  let textVal = ''

  for (const [k, v] of Object.entries(rec)) {
    if (k.startsWith('@')) {
      attrs.push(` ${k.slice(1)}="${escapeXmlText(String(v ?? ''))}"`)
    } else if (k === '#text') {
      textVal = escapeXmlText(String(v ?? ''))
    } else {
      const childXml = jsonToXml(v, k, level + 1, indentStr)
      if (childXml) children.push(childXml)
    }
  }

  const attrStr = attrs.join('')
  if (children.length === 0 && !textVal) {
    return `${pad}<${tagName}${attrStr} />`
  }
  if (children.length === 0) {
    return `${pad}<${tagName}${attrStr}>${textVal}</${tagName}>`
  }
  return `${pad}<${tagName}${attrStr}>\n${children.join('\n')}${textVal ? `\n${indentStr.repeat(level + 1)}${textVal}` : ''}\n${pad}</${tagName}>`
}

export function XmlFormatterTool() {
  const copy = useLocalizedCopy(COPY)
  const [action, setAction] = useState<XmlAction>('format')
  const [indent, setIndent] = useState(2)
  const [input, setInput] = useState('')
  useRelayedText('xml-formatter-converter', setInput)

  const handleActionChange = (next: XmlAction) => {
    setAction(next)
    if (next === 'json-to-xml' && input === SAMPLE_XML) {
      setInput(SAMPLE_JSON)
    } else if (next !== 'json-to-xml' && input === SAMPLE_JSON) {
      setInput(SAMPLE_XML)
    }
  }

  const result = useMemo(() => {
    const trimmed = input.trim()
    if (!trimmed) return { output: '', error: null as string | null }
    const indentStr = ' '.repeat(indent)

    if (action === 'json-to-xml') {
      try {
        const parsed = JSON.parse(trimmed) as unknown
        if (Array.isArray(parsed)) {
          return {
            output: `<?xml version="1.0" encoding="UTF-8"?>\n${jsonToXml({ item: parsed }, 'root', 0, indentStr)}`,
            error: null,
          }
        }
        if (parsed && typeof parsed === 'object') {
          const rec = parsed as Record<string, unknown>
          const keys = Object.keys(rec)
          if (keys.length === 1) {
            const rootKey = keys[0]
            const rootVal = rec[rootKey]
            if (!Array.isArray(rootVal) && isValidXmlTagName(rootKey)) {
              return {
                output: `<?xml version="1.0" encoding="UTF-8"?>\n${jsonToXml(rootVal, rootKey, 0, indentStr)}`,
                error: null,
              }
            }
          }
        }
        return {
          output: `<?xml version="1.0" encoding="UTF-8"?>\n${jsonToXml(parsed, 'root', 0, indentStr)}`,
          error: null,
        }
      } catch (err) {
        return { output: '', error: err instanceof Error ? err.message : 'Invalid JSON' }
      }
    }

    if (typeof DOMParser === 'undefined') {
      return { output: trimmed, error: null }
    }

    const parser = new DOMParser()
    const doc = parser.parseFromString(trimmed, 'application/xml')
    const parseErr = doc.querySelector('parsererror')
    if (parseErr) {
      return { output: '', error: parseErr.textContent?.trim() || 'Malformed XML document' }
    }

    const root = doc.documentElement
    const hasProlog = trimmed.startsWith('<?xml')
    const prolog = hasProlog ? trimmed.slice(0, trimmed.indexOf('?>') + 2) : ''

    if (action === 'format') {
      const pretty = serializeNodePretty(root, 0, indentStr)
      return { output: prolog ? `${prolog}\n${pretty}` : pretty, error: null }
    }
    if (action === 'minify') {
      const compact = serializeNodePretty(root, 0, '', true)
      return { output: prolog ? `${prolog}${compact}` : compact, error: null }
    }
    // xml-to-json
    const jsonObj: Record<string, unknown> = Object.create(null)
    jsonObj[root.tagName] = elementToJson(root)
    return { output: JSON.stringify(jsonObj, null, indent), error: null }
  }, [input, action, indent])

  return (
    <div className="flex flex-1 flex-col">
      <ToolPanel
        className="flex flex-1 flex-col"
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => setInput(action === 'json-to-xml' ? SAMPLE_JSON : SAMPLE_XML)}
            >
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setInput('')}>
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ToolField label={copy.actionLabel}>
            <ToolSelect
              value={action}
              onChange={(e) => handleActionChange(e.target.value as XmlAction)}
            >
              <option value="format">{copy.actFormat}</option>
              <option value="minify">{copy.actMinify}</option>
              <option value="xml-to-json">{copy.actToJson}</option>
              <option value="json-to-xml">{copy.actToXml}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.indentLabel}>
            <ToolSelect
              value={indent}
              disabled={action === 'minify'}
              onChange={(e) => setIndent(Number(e.target.value))}
            >
              <option value={2}>2 Spaces</option>
              <option value={4}>4 Spaces</option>
            </ToolSelect>
          </ToolField>
        </div>

        {result.error ? (
          <p className="mb-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3 py-2 pt-mono text-xs text-[var(--pt-danger)]">
            {copy.errorPrefix} {result.error}
          </p>
        ) : (
          input.trim() && (
            <p className="mb-3 pt-mono text-xs text-emerald-600 dark:text-emerald-400">
              ✓ {copy.validBadge}
            </p>
          )
        )}

        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField label={copy.inputLabel} className="lg:min-h-0">
            <ToolTextarea
              rows={12}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={action === 'json-to-xml' ? SAMPLE_JSON : SAMPLE_XML}
              className="lg:flex-1 lg:min-h-[360px] lg:resize-none"
            />
          </ToolField>
          <ToolField label={copy.outputLabel} className="lg:min-h-0">
            <CodeOutput
              value={result.output}
              className="min-h-[280px] overflow-y-auto lg:flex-1 lg:min-h-[360px] lg:max-h-[calc(100svh-22rem)]"
            />
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
