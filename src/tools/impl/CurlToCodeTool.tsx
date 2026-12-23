import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

type TargetLang = 'fetch' | 'axios' | 'python' | 'go' | 'php' | 'http'

interface ParsedCurl {
  method: string
  url: string
  headers: Array<[string, string]>
  body: string | null
  formFields: Array<{ name: string; value: string; isFile: boolean }>
  basicAuth: { user: string; pass: string } | null
  insecure: boolean
  followRedirects: boolean
  queryParams: Array<[string, string]>
}

const PRESETS: Array<{ id: string; label: string; cmd: string }> = [
  {
    id: 'json-post',
    label: 'JSON POST',
    cmd: `curl -X POST 'https://api.example.com/v1/projects?env=prod' \\
  -H 'Authorization: Bearer sk_live_demo_987654' \\
  -H 'Content-Type: application/json' \\
  -H 'X-Request-Id: req_01hx' \\
  -d '{"name":"PaneTool","public":true,"tags":["local","privacy"]}'`,
  },
  {
    id: 'get-auth',
    label: 'Basic Auth GET',
    cmd: `curl -L -u 'admin:secret123' \\
  -H 'Accept: application/json' \\
  -A 'PaneToolClient/1.0' \\
  'https://api.example.com/v2/users?page=2&limit=50'`,
  },
  {
    id: 'multipart',
    label: 'Multipart Upload',
    cmd: `curl -X POST https://api.example.com/v1/upload \\
  -H 'Authorization: Bearer token_xyz' \\
  -F 'title=Quarterly Report' \\
  -F 'file=@./report.pdf'`,
  },
  {
    id: 'get-data',
    label: 'GET + --data-urlencode',
    cmd: `curl -G 'https://api.example.com/search' \\
  --data-urlencode 'q=local browser tools' \\
  --data-urlencode 'lang=zh-CN'`,
  },
]

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    inputLabel: string
    presets: string
    targetLabel: string
    outputEyebrow: string
    outputTitle: string
    inspectorEyebrow: string
    inspectorTitle: string
    headersTitle: string
    queryTitle: string
    bodyTitle: string
    noHeaders: string
    noQuery: string
    parseError: string
    insecureFlag: string
    redirectsFlag: string
    basicAuthBadge: string
  }
> = {
  en: {
    eyebrow: 'HTTP Request Converter',
    title: 'cURL to Fetch / Axios / Python / Go / PHP',
    inputLabel: 'Paste cURL Command (supports multiline \\ continuations)',
    presets: 'Presets',
    targetLabel: 'Target Language',
    outputEyebrow: 'Generated Code',
    outputTitle: 'Ready-to-Run Client Snippet',
    inspectorEyebrow: 'Parsed Request',
    inspectorTitle: 'Request Breakdown',
    headersTitle: 'Headers',
    queryTitle: 'Query Parameters',
    bodyTitle: 'Body / Form Payload',
    noHeaders: 'No custom headers',
    noQuery: 'No query parameters',
    parseError: 'Could not find a valid HTTP(S) URL in the cURL command.',
    insecureFlag: 'Skip TLS Verify (-k)',
    redirectsFlag: 'Follow Redirects (-L)',
    basicAuthBadge: 'Basic Auth',
  },
  'zh-CN': {
    eyebrow: 'HTTP 请求代码转换',
    title: 'cURL 转 Fetch / Axios / Python / Go / PHP',
    inputLabel: '粘贴 cURL 命令（支持浏览器 DevTools 复制的多行 \\ 命令）',
    presets: '示例命令',
    targetLabel: '目标语言 / 库',
    outputEyebrow: '生成代码',
    outputTitle: '可直接运行的请求代码',
    inspectorEyebrow: '请求剖析',
    inspectorTitle: '解析出的请求结构',
    headersTitle: '请求头 (Headers)',
    queryTitle: '查询参数 (Query)',
    bodyTitle: '请求体 / 表单数据',
    noHeaders: '无自定义请求头',
    noQuery: '无 URL 查询参数',
    parseError: '未在 cURL 命令中识别到有效的 HTTP(S) URL。',
    insecureFlag: '跳过 TLS 校验 (-k)',
    redirectsFlag: '跟随重定向 (-L)',
    basicAuthBadge: 'Basic 认证',
  },
  ja: {
    eyebrow: 'HTTP リクエスト変換',
    title: 'cURL → Fetch / Axios / Python / Go / PHP 変換',
    inputLabel: 'cURL コマンドを貼り付け（複数行の \\ 継続に対応）',
    presets: 'プリセット',
    targetLabel: '出力言語・ライブラリ',
    outputEyebrow: '生成コード',
    outputTitle: '実行可能なクライアントコード',
    inspectorEyebrow: '解析結果',
    inspectorTitle: 'リクエスト内訳',
    headersTitle: 'ヘッダー',
    queryTitle: 'クエリパラメータ',
    bodyTitle: 'ボディ / フォーム',
    noHeaders: 'カスタムヘッダーなし',
    noQuery: 'クエリパラメータなし',
    parseError: 'cURL コマンドから有効な URL を検出できませんでした。',
    insecureFlag: 'TLS 検証スキップ (-k)',
    redirectsFlag: 'リダイレクト追従 (-L)',
    basicAuthBadge: 'Basic 認証',
  },
}

function tokenizeShell(raw: string): string[] {
  const normalized = raw.replace(/\\\r?\n/g, ' ').trim()
  const tokens: string[] = []
  let current = ''
  let quote: "'" | '"' | null = null
  let inToken = false

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]
    if (quote === "'") {
      if (ch === "'") {
        quote = null
      } else {
        current += ch
      }
      continue
    }
    if (quote === '"') {
      if (ch === '\\' && i + 1 < normalized.length) {
        const next = normalized[i + 1]
        if (next === '"' || next === '\\' || next === '$' || next === '`') {
          current += next
          i++
        } else if (next === '\n') {
          i++
        } else if (next === '\r' && normalized[i + 2] === '\n') {
          i += 2
        } else {
          current += '\\'
        }
      } else if (ch === '"') {
        quote = null
      } else {
        current += ch
      }
      continue
    }

    if (/\s/.test(ch)) {
      if (inToken) {
        tokens.push(current)
        current = ''
        inToken = false
      }
      continue
    }

    inToken = true
    if (ch === '$' && normalized[i + 1] === "'") {
      i += 2
      while (i < normalized.length && normalized[i] !== "'") {
        if (normalized[i] === '\\' && i + 1 < normalized.length) {
          const esc = normalized[++i]
          if (esc === 'n') current += '\n'
          else if (esc === 'r') current += '\r'
          else if (esc === 't') current += '\t'
          else current += esc
        } else {
          current += normalized[i]
        }
        i++
      }
      continue
    }

    if (ch === "'" || ch === '"') {
      quote = ch
      continue
    }
    if (ch === '\\' && i + 1 < normalized.length) {
      current += normalized[++i]
      continue
    }
    current += ch
  }

  if (inToken) tokens.push(current)
  return tokens
}

function parseCurlCommand(raw: string): ParsedCurl | null {
  const tokens = tokenizeShell(raw)
  if (tokens.length === 0) return null

  let start = 0
  if (tokens[0] === 'curl' || tokens[0] === 'curl.exe') start = 1

  let method: string | null = null
  let url = ''
  const headers: Array<[string, string]> = []
  const dataParts: string[] = []
  const urlencodedParts: string[] = []
  const formFields: Array<{ name: string; value: string; isFile: boolean }> = []
  let basicAuth: { user: string; pass: string } | null = null
  let insecure = false
  let followRedirects = false
  let forceGet = false
  let isJsonFlag = false

  for (let i = start; i < tokens.length; i++) {
    const tok = tokens[i]
    const next = () => (i + 1 < tokens.length ? tokens[++i] : '')

    if (tok === '-X' || tok === '--request') {
      method = next().toUpperCase()
    } else if (tok.startsWith('-X') && tok.length > 2) {
      method = tok.slice(2).toUpperCase()
    } else if (tok === '-H' || tok === '--header') {
      const h = next()
      const idx = h.indexOf(':')
      if (idx > 0) headers.push([h.slice(0, idx).trim(), h.slice(idx + 1).trim()])
    } else if (
      tok === '-d' ||
      tok === '--data' ||
      tok === '--data-raw' ||
      tok === '--data-binary' ||
      tok === '--data-ascii'
    ) {
      dataParts.push(next())
    } else if (tok === '--json') {
      dataParts.push(next())
      isJsonFlag = true
    } else if (tok === '--data-urlencode') {
      urlencodedParts.push(next())
    } else if (tok === '-F' || tok === '--form') {
      const f = next()
      const eq = f.indexOf('=')
      if (eq > 0) {
        const name = f.slice(0, eq)
        const val = f.slice(eq + 1)
        formFields.push({ name, value: val.startsWith('@') ? val.slice(1) : val, isFile: val.startsWith('@') })
      }
    } else if (tok === '-u' || tok === '--user') {
      const pair = next()
      const sep = pair.indexOf(':')
      basicAuth =
        sep >= 0
          ? { user: pair.slice(0, sep), pass: pair.slice(sep + 1) }
          : { user: pair, pass: '' }
    } else if (tok === '-A' || tok === '--user-agent') {
      headers.push(['User-Agent', next()])
    } else if (tok === '-e' || tok === '--referer') {
      headers.push(['Referer', next()])
    } else if (tok === '-b' || tok === '--cookie') {
      headers.push(['Cookie', next()])
    } else if (tok === '-k' || tok === '--insecure') {
      insecure = true
    } else if (tok === '-L' || tok === '--location') {
      followRedirects = true
    } else if (tok === '-I' || tok === '--head') {
      method = 'HEAD'
    } else if (tok === '-G' || tok === '--get') {
      forceGet = true
    } else if (tok === '--url') {
      url = next()
    } else if (
      tok === '-o' ||
      tok === '--output' ||
      tok === '-m' ||
      tok === '--max-time' ||
      tok === '--connect-timeout' ||
      tok === '-x' ||
      tok === '--proxy'
    ) {
      next()
    } else if (tok.startsWith('-')) {
      continue
    } else if (!url) {
      url = tok
    }
  }

  if (!url) return null
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`

  if (isJsonFlag) {
    if (!headers.some(([k]) => k.toLowerCase() === 'content-type')) {
      headers.push(['Content-Type', 'application/json'])
    }
    if (!headers.some(([k]) => k.toLowerCase() === 'accept')) {
      headers.push(['Accept', 'application/json'])
    }
  }

  let body: string | null = null
  const encodedUrlData = urlencodedParts.map((part) => {
    const eq = part.indexOf('=')
    if (eq >= 0) {
      return `${encodeURIComponent(part.slice(0, eq))}=${encodeURIComponent(part.slice(eq + 1))}`
    }
    return encodeURIComponent(part)
  })

  if (forceGet) {
    const allQuery = [...dataParts, ...encodedUrlData].filter(Boolean).join('&')
    if (allQuery) {
      url += (url.includes('?') ? '&' : '?') + allQuery
    }
    method = method || 'GET'
  } else {
    const allBody = [...dataParts, ...encodedUrlData].filter(Boolean)
    if (allBody.length > 0) body = allBody.join('&')
    if (!method) {
      method = body !== null || formFields.length > 0 ? 'POST' : 'GET'
    }
  }

  let queryParams: Array<[string, string]> = []
  try {
    const parsedUrl = new URL(url)
    queryParams = Array.from(parsedUrl.searchParams.entries())
  } catch {
    return null
  }

  return {
    method,
    url,
    headers,
    body,
    formFields,
    basicAuth,
    insecure,
    followRedirects,
    queryParams,
  }
}

function tryParseJson(text: string | null): unknown | null {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function generateFetch(req: ParsedCurl): string {
  const lines: string[] = []
  const headers: Record<string, string> = {}
  for (const [k, v] of req.headers) headers[k] = v
  if (req.basicAuth) {
    headers.Authorization = `Basic ${encodeBase64Utf8(`${req.basicAuth.user}:${req.basicAuth.pass}`)}`
  }

  if (req.formFields.length > 0) {
    lines.push('const formData = new FormData();')
    for (const f of req.formFields) {
      if (f.isFile) {
        lines.push(`// Attach file for "${f.name}": ${f.value}`)
        lines.push(`formData.append(${JSON.stringify(f.name)}, fileBlob, ${JSON.stringify(f.value.split('/').pop() || 'file')});`)
      } else {
        lines.push(`formData.append(${JSON.stringify(f.name)}, ${JSON.stringify(f.value)});`)
      }
    }
    lines.push('')
  }

  const opts: string[] = []
  if (req.method !== 'GET') opts.push(`  method: ${JSON.stringify(req.method)},`)
  if (Object.keys(headers).length > 0) {
    const headerLines = Object.entries(headers)
      .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
      .join('\n')
    opts.push(`  headers: {\n${headerLines}\n  },`)
  }
  if (req.formFields.length > 0) {
    opts.push('  body: formData,')
  } else if (req.body !== null) {
    const parsed = tryParseJson(req.body)
    if (parsed !== null) {
      opts.push(`  body: JSON.stringify(${JSON.stringify(parsed, null, 2).replace(/\n/g, '\n  ')}),`)
    } else {
      opts.push(`  body: ${JSON.stringify(req.body)},`)
    }
  }

  if (opts.length === 0) {
    lines.push(`const response = await fetch(${JSON.stringify(req.url)});`)
  } else {
    lines.push(`const response = await fetch(${JSON.stringify(req.url)}, {\n${opts.join('\n')}\n});`)
  }
  lines.push('const data = await response.json();')
  lines.push('console.log(data);')
  return lines.join('\n')
}

function generateAxios(req: ParsedCurl): string {
  const lines: string[] = ["import axios from 'axios';", '']
  const headers: Record<string, string> = {}
  for (const [k, v] of req.headers) headers[k] = v

  if (req.formFields.length > 0) {
    lines.push('const formData = new FormData();')
    for (const f of req.formFields) {
      lines.push(
        f.isFile
          ? `formData.append(${JSON.stringify(f.name)}, fileBlob, ${JSON.stringify(f.value)});`
          : `formData.append(${JSON.stringify(f.name)}, ${JSON.stringify(f.value)});`,
      )
    }
    lines.push('')
  }

  const cfg: string[] = [
    `  method: ${JSON.stringify(req.method.toLowerCase())},`,
    `  url: ${JSON.stringify(req.url)},`,
  ]
  if (Object.keys(headers).length > 0) {
    const h = Object.entries(headers)
      .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
      .join('\n')
    cfg.push(`  headers: {\n${h}\n  },`)
  }
  if (req.basicAuth) {
    cfg.push(
      `  auth: {\n    username: ${JSON.stringify(req.basicAuth.user)},\n    password: ${JSON.stringify(req.basicAuth.pass)},\n  },`,
    )
  }
  if (req.formFields.length > 0) {
    cfg.push('  data: formData,')
  } else if (req.body !== null) {
    const parsed = tryParseJson(req.body)
    cfg.push(
      parsed !== null
        ? `  data: ${JSON.stringify(parsed, null, 2).replace(/\n/g, '\n  ')},`
        : `  data: ${JSON.stringify(req.body)},`,
    )
  }

  lines.push(`const { data } = await axios({\n${cfg.join('\n')}\n});`)
  lines.push('console.log(data);')
  return lines.join('\n')
}

const PYTHON_REQUESTS_METHODS = new Set([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
])

function toPythonLiteral(val: unknown, level = 0): string {
  if (val === null) return 'None'
  if (typeof val === 'boolean') return val ? 'True' : 'False'
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'None'
  if (typeof val === 'string') return JSON.stringify(val)
  const pad = '    '.repeat(level)
  const childPad = '    '.repeat(level + 1)
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]'
    const items = val.map((item) => `${childPad}${toPythonLiteral(item, level + 1)}`)
    return `[\n${items.join(',\n')}\n${pad}]`
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>)
    if (entries.length === 0) return '{}'
    const pairs = entries.map(
      ([k, v]) => `${childPad}${JSON.stringify(k)}: ${toPythonLiteral(v, level + 1)}`,
    )
    return `{\n${pairs.join(',\n')}\n${pad}}`
  }
  return 'None'
}

function phpString(val: string): string {
  if (!/[\x00-\x1f\x7f]/.test(val)) {
    return `'${val.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  }
  let out = '"'
  for (let i = 0; i < val.length; i++) {
    const ch = val[i]
    const code = val.charCodeAt(i)
    if (ch === '\\') out += '\\\\'
    else if (ch === '"') out += '\\"'
    else if (ch === '$') out += '\\$'
    else if (ch === '\n') out += '\\n'
    else if (ch === '\r') out += '\\r'
    else if (ch === '\t') out += '\\t'
    else if (code < 0x20 || code === 0x7f) out += `\\x${code.toString(16).padStart(2, '0')}`
    else out += ch
  }
  return `${out}"`
}

function generatePython(req: ParsedCurl): string {
  const lines: string[] = ['import requests', '']
  const parsedUrl = new URL(req.url)
  const baseUrl = `${parsedUrl.origin}${parsedUrl.pathname}`

  const args: string[] = [JSON.stringify(baseUrl)]
  if (req.queryParams.length > 0) {
    lines.push('params = {')
    for (const [k, v] of req.queryParams) {
      lines.push(`    ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    }
    lines.push('}')
    args.push('params=params')
  }
  if (req.headers.length > 0) {
    lines.push('headers = {')
    for (const [k, v] of req.headers) {
      lines.push(`    ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    }
    lines.push('}')
    args.push('headers=headers')
  }
  if (req.basicAuth) {
    args.push(`auth=(${JSON.stringify(req.basicAuth.user)}, ${JSON.stringify(req.basicAuth.pass)})`)
  }
  if (req.formFields.length > 0) {
    const textFields = req.formFields.filter((f) => !f.isFile)
    const fileFields = req.formFields.filter((f) => f.isFile)
    if (textFields.length > 0) {
      lines.push('data = {')
      for (const f of textFields) lines.push(`    ${JSON.stringify(f.name)}: ${JSON.stringify(f.value)},`)
      lines.push('}')
      args.push('data=data')
    }
    if (fileFields.length > 0) {
      lines.push('files = {')
      for (const f of fileFields) {
        lines.push(`    ${JSON.stringify(f.name)}: open(${JSON.stringify(f.value)}, "rb"),`)
      }
      lines.push('}')
      args.push('files=files')
    }
  } else if (req.body !== null) {
    const parsed = tryParseJson(req.body)
    if (parsed !== null) {
      const pyJson = toPythonLiteral(parsed)
      lines.push(`json_payload = ${pyJson}`)
      args.push('json=json_payload')
    } else {
      lines.push(`data = ${JSON.stringify(req.body)}`)
      args.push('data=data')
    }
  }
  if (req.insecure) args.push('verify=False')
  if (req.followRedirects) args.push('allow_redirects=True')

  const lowerMethod = req.method.toLowerCase()
  lines.push('')
  if (PYTHON_REQUESTS_METHODS.has(lowerMethod)) {
    lines.push(`response = requests.${lowerMethod}(`)
  } else {
    lines.push('response = requests.request(')
    lines.push(`    ${JSON.stringify(req.method)},`)
  }
  for (const a of args) lines.push(`    ${a},`)
  lines.push(')')
  lines.push('print(response.status_code, response.text)')
  return lines.join('\n')
}

function generateGo(req: ParsedCurl): string {
  const hasForm = req.formFields.length > 0
  const hasFiles = req.formFields.some((f) => f.isFile)
  const hasBody = !hasForm && req.body !== null
  const imports = ['"fmt"', '"io"', '"net/http"']
  if (hasForm) {
    imports.push('"bytes"', '"mime/multipart"')
    if (hasFiles) imports.push('"os"', '"path/filepath"')
  } else if (hasBody) {
    imports.push('"strings"')
  }
  imports.sort()

  const lines: string[] = [
    'package main',
    '',
    'import (',
    ...imports.map((imp) => `\t${imp}`),
    ')',
    '',
    'func main() {',
  ]
  if (hasForm) {
    lines.push('\tvar body bytes.Buffer')
    lines.push('\twriter := multipart.NewWriter(&body)')
    let fileIdx = 0
    for (const f of req.formFields) {
      if (f.isFile) {
        const fVar = `file${fileIdx}`
        const pVar = `part${fileIdx}`
        fileIdx++
        lines.push(`\t${fVar}, err := os.Open(${JSON.stringify(f.value)})`)
        lines.push('\tif err != nil {', '\t\tpanic(err)', '\t}')
        lines.push(`\tdefer ${fVar}.Close()`)
        lines.push(
          `\t${pVar}, err := writer.CreateFormFile(${JSON.stringify(f.name)}, filepath.Base(${JSON.stringify(f.value)}))`,
        )
        lines.push('\tif err != nil {', '\t\tpanic(err)', '\t}')
        lines.push(`\tif _, err := io.Copy(${pVar}, ${fVar}); err != nil {`, '\t\tpanic(err)', '\t}')
      } else {
        lines.push(
          `\tif err := writer.WriteField(${JSON.stringify(f.name)}, ${JSON.stringify(f.value)}); err != nil {`,
          '\t\tpanic(err)',
          '\t}',
        )
      }
    }
    lines.push('\tif err := writer.Close(); err != nil {', '\t\tpanic(err)', '\t}')
    lines.push('')
    lines.push(`\treq, err := http.NewRequest(${JSON.stringify(req.method)}, ${JSON.stringify(req.url)}, &body)`)
  } else if (hasBody) {
    lines.push(`\tbody := strings.NewReader(${JSON.stringify(req.body)})`)
    lines.push(`\treq, err := http.NewRequest(${JSON.stringify(req.method)}, ${JSON.stringify(req.url)}, body)`)
  } else {
    lines.push(`\treq, err := http.NewRequest(${JSON.stringify(req.method)}, ${JSON.stringify(req.url)}, nil)`)
  }
  lines.push('\tif err != nil {', '\t\tpanic(err)', '\t}')
  for (const [k, v] of req.headers) {
    if (hasForm && k.toLowerCase() === 'content-type') continue
    lines.push(`\treq.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`)
  }
  if (hasForm) {
    lines.push('\treq.Header.Set("Content-Type", writer.FormDataContentType())')
  }
  if (req.basicAuth) {
    lines.push(
      `\treq.SetBasicAuth(${JSON.stringify(req.basicAuth.user)}, ${JSON.stringify(req.basicAuth.pass)})`,
    )
  }
  lines.push(
    '',
    '\tresp, err := http.DefaultClient.Do(req)',
    '\tif err != nil {',
    '\t\tpanic(err)',
    '\t}',
    '\tdefer resp.Body.Close()',
    '\tdata, _ := io.ReadAll(resp.Body)',
    '\tfmt.Println(resp.Status, string(data))',
    '}',
  )
  return lines.join('\n')
}

function generatePhp(req: ParsedCurl): string {
  const lines: string[] = ['<?php', `$ch = curl_init(${phpString(req.url)});`, '']
  lines.push('curl_setopt_array($ch, [')
  lines.push('    CURLOPT_RETURNTRANSFER => true,')
  lines.push(`    CURLOPT_CUSTOMREQUEST => ${phpString(req.method)},`)
  if (req.followRedirects) lines.push('    CURLOPT_FOLLOWLOCATION => true,')
  if (req.insecure) {
    lines.push('    CURLOPT_SSL_VERIFYPEER => false,')
    lines.push('    CURLOPT_SSL_VERIFYHOST => false,')
  }
  if (req.headers.length > 0) {
    lines.push('    CURLOPT_HTTPHEADER => [')
    for (const [k, v] of req.headers) {
      lines.push(`        ${phpString(`${k}: ${v}`)},`)
    }
    lines.push('    ],')
  }
  if (req.basicAuth) {
    lines.push(
      `    CURLOPT_USERPWD => ${phpString(`${req.basicAuth.user}:${req.basicAuth.pass}`)},`,
    )
  }
  if (req.formFields.length > 0) {
    lines.push('    CURLOPT_POSTFIELDS => [')
    for (const f of req.formFields) {
      lines.push(
        f.isFile
          ? `        ${phpString(f.name)} => new CURLFile(${phpString(f.value)}),`
          : `        ${phpString(f.name)} => ${phpString(f.value)},`,
      )
    }
    lines.push('    ],')
  } else if (req.body !== null) {
    lines.push(`    CURLOPT_POSTFIELDS => ${phpString(req.body)},`)
  }
  lines.push(']);', '', '$response = curl_exec($ch);', 'curl_close($ch);', 'echo $response;')
  return lines.join('\n')
}

function generateRawHttp(req: ParsedCurl): string {
  const parsed = new URL(req.url)
  const lines: string[] = [
    `${req.method} ${parsed.pathname}${parsed.search} HTTP/1.1`,
    `Host: ${parsed.host}`,
  ]
  const hasForm = req.formFields.length > 0
  for (const [k, v] of req.headers) {
    if (hasForm && k.toLowerCase() === 'content-type') continue
    lines.push(`${k}: ${v}`)
  }
  if (req.basicAuth) {
    lines.push(`Authorization: Basic ${encodeBase64Utf8(`${req.basicAuth.user}:${req.basicAuth.pass}`)}`)
  }
  if (hasForm) {
    const boundary = '----PaneToolFormBoundary7MA4YWxkTrZu0gW'
    lines.push(`Content-Type: multipart/form-data; boundary=${boundary}`)
    lines.push('')
    for (const f of req.formFields) {
      lines.push(`--${boundary}`)
      const safeName = f.name.replace(/["\r\n]/g, '_')
      if (f.isFile) {
        const filename = (f.value.split(/[\\/]/).pop() || 'file').replace(/["\r\n]/g, '_')
        lines.push(`Content-Disposition: form-data; name="${safeName}"; filename="${filename}"`)
        lines.push('Content-Type: application/octet-stream')
        lines.push('')
        lines.push(`<binary content of ${f.value}>`)
      } else {
        lines.push(`Content-Disposition: form-data; name="${safeName}"`)
        lines.push('')
        lines.push(f.value)
      }
    }
    lines.push(`--${boundary}--`)
  } else if (req.body !== null) {
    lines.push('', req.body)
  }
  return lines.join('\n')
}

export function CurlToCodeTool() {
  const copy = useLocalizedCopy(COPY)
  const [curlInput, setCurlInput] = useState('')
  useRelayedText('curl-to-code', setCurlInput)
  const [target, setTarget] = useState<TargetLang>('fetch')

  const parsed = useMemo(() => parseCurlCommand(curlInput), [curlInput])

  const generatedCode = useMemo(() => {
    if (!parsed) return ''
    switch (target) {
      case 'fetch':
        return generateFetch(parsed)
      case 'axios':
        return generateAxios(parsed)
      case 'python':
        return generatePython(parsed)
      case 'go':
        return generateGo(parsed)
      case 'php':
        return generatePhp(parsed)
      case 'http':
        return generateRawHttp(parsed)
    }
  }, [parsed, target])

  const langs: Array<{ id: TargetLang; label: string }> = [
    { id: 'fetch', label: 'JS fetch' },
    { id: 'axios', label: 'Axios' },
    { id: 'python', label: 'Python requests' },
    { id: 'go', label: 'Go net/http' },
    { id: 'php', label: 'PHP cURL' },
    { id: 'http', label: 'Raw HTTP' },
  ]

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow={copy.eyebrow} title={copy.title}>
        <div className="space-y-4">
          <ToolField label={copy.presets}>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <ToolButton
                  key={preset.id}
                  size="sm"
                  variant="ghost"
                  onClick={() => setCurlInput(preset.cmd)}
                >
                  {preset.label}
                </ToolButton>
              ))}
            </div>
          </ToolField>

          <ToolField label={copy.inputLabel}>
            <ToolTextarea
              rows={7}
              value={curlInput}
              onChange={(e) => setCurlInput(e.target.value)}
              placeholder={PRESETS[0].cmd}
              className="pt-mono text-xs"
              spellCheck={false}
            />
          </ToolField>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={copy.outputTitle}
        actions={<CopyButton value={generatedCode} />}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {langs.map((item) => (
              <ToolButton
                key={item.id}
                size="sm"
                variant={target === item.id ? 'primary' : 'secondary'}
                onClick={() => setTarget(item.id)}
              >
                {item.label}
              </ToolButton>
            ))}
          </div>

          {!curlInput.trim() ? (
            <CodeOutput value="" copyable={false} className="overflow-x-auto whitespace-pre" />
          ) : !parsed ? (
            <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
              {copy.parseError}
            </div>
          ) : (
            <CodeOutput value={generatedCode} copyable={false} className="overflow-x-auto whitespace-pre" />
          )}
        </div>
      </ToolPanel>

      {parsed && (
        <ToolPanel eyebrow={copy.inspectorEyebrow} title={copy.inspectorTitle}>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone="accent">{parsed.method}</ToolBadge>
              <span className="pt-mono break-all text-xs text-[var(--pt-ink)]">{parsed.url}</span>
              {parsed.basicAuth && <ToolBadge tone="accent2">{copy.basicAuthBadge}</ToolBadge>}
              {parsed.followRedirects && <ToolBadge tone="neutral">{copy.redirectsFlag}</ToolBadge>}
              {parsed.insecure && <ToolBadge tone="danger">{copy.insecureFlag}</ToolBadge>}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="pt-label mb-2">
                  {copy.headersTitle} ({parsed.headers.length})
                </div>
                {parsed.headers.length === 0 ? (
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noHeaders}</p>
                ) : (
                  <div className="space-y-1.5 pt-mono text-xs">
                    {parsed.headers.map(([k, v], idx) => (
                      <div key={`${k}-${idx}`} className="flex gap-2 break-all">
                        <span className="shrink-0 font-semibold text-[var(--pt-accent)]">{k}:</span>
                        <span className="text-[var(--pt-ink)]">{v}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="pt-label mb-2">
                  {copy.queryTitle} ({parsed.queryParams.length})
                </div>
                {parsed.queryParams.length === 0 ? (
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noQuery}</p>
                ) : (
                  <div className="space-y-1.5 pt-mono text-xs">
                    {parsed.queryParams.map(([k, v], idx) => (
                      <div key={`${k}-${idx}`} className="flex gap-2 break-all">
                        <span className="shrink-0 font-semibold text-[var(--pt-accent-2)]">{k}</span>
                        <span className="text-[var(--pt-ink-muted)]">=</span>
                        <span className="text-[var(--pt-ink)]">{v}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {(parsed.body || parsed.formFields.length > 0) && (
              <ToolField label={copy.bodyTitle}>
                <CodeOutput
                  value={
                    parsed.formFields.length > 0
                      ? parsed.formFields
                          .map((f) => `${f.name} = ${f.isFile ? `@${f.value} (file)` : f.value}`)
                          .join('\n')
                      : (() => {
                          const j = tryParseJson(parsed.body)
                          return j !== null ? JSON.stringify(j, null, 2) : (parsed.body ?? '')
                        })()
                  }
                />
              </ToolField>
            )}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
