import { load as loadYaml } from 'js-yaml'
import {
  AlertTriangle,
  Braces,
  CheckCircle2,
  Code2,
  Search,
  Sparkles,
  Terminal,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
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
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS'
const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']

interface OpenApiObject {
  openapi?: string
  swagger?: string
  info?: { title?: string; version?: string; description?: string }
  servers?: Array<{ url: string; description?: string }>
  host?: string
  basePath?: string
  schemes?: string[]
  consumes?: string[]
  security?: Array<Record<string, string[]>>
  paths?: Record<string, Record<string, unknown>>
  components?: {
    schemas?: Record<string, unknown>
    securitySchemes?: Record<string, unknown>
  }
  definitions?: Record<string, unknown>
  securityDefinitions?: Record<string, unknown>
}

interface ParsedParam {
  name: string
  in: string
  required: boolean
  type: string
  description: string
  example?: unknown
}

interface ParsedEndpoint {
  key: string
  method: HttpMethod
  path: string
  operationId: string
  summary: string
  description: string
  tags: string[]
  deprecated: boolean
  parameters: ParsedParam[]
  requestBodySchema?: Record<string, unknown>
  requestContentType?: string
  responses: Array<{ status: string; description: string; schemaSummary: string }>
  hasSecurity: boolean
}

interface LintIssue {
  severity: 'error' | 'warn'
  code: string
  message: string
}

const SAMPLE_YAML = `openapi: 3.0.3
info:
  title: PaneStore Commerce API
  version: 2.1.0
  description: Local-first e-commerce order & inventory service
servers:
  - url: https://api.panestore.example/v2
security:
  - BearerAuth: []
paths:
  /orders:
    get:
      operationId: listOrders
      summary: List customer orders
      tags: [Orders]
      parameters:
        - name: status
          in: query
          required: false
          description: Filter by fulfillment status
          schema:
            type: string
            enum: [pending, paid, shipped, cancelled]
        - name: limit
          in: query
          schema:
            type: integer
            default: 20
      responses:
        '200':
          description: Paginated list of orders
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Order'
        '401':
          description: Unauthorized
    post:
      operationId: createOrder
      summary: Create a new order
      tags: [Orders]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreateOrderInput'
      responses:
        '201':
          description: Order created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Order'
        '400':
          description: Invalid order payload
  /orders/{orderId}:
    get:
      operationId: getOrderById
      summary: Fetch single order by ID
      tags: [Orders]
      parameters:
        - name: orderId
          in: path
          required: true
          description: Unique order identifier
          schema:
            type: string
            example: ord_9f2a81c
      responses:
        '200':
          description: Order details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Order'
        '404':
          description: Order not found
    delete:
      operationId: cancelOrder
      summary: Cancel an unpaid order
      tags: [Orders]
      parameters:
        - name: orderId
          in: path
          required: true
          schema:
            type: string
      responses:
        '204':
          description: Order cancelled
        '409':
          description: Order already shipped
components:
  securitySchemes:
    BearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
  schemas:
    Order:
      type: object
      required: [id, customerEmail, totalCents, status]
      properties:
        id:
          type: string
          example: ord_9f2a81c
        customerEmail:
          type: string
          format: email
          example: ada@example.com
        totalCents:
          type: integer
          example: 4900
        status:
          type: string
          enum: [pending, paid, shipped, cancelled]
        notes:
          type: string
          nullable: true
    CreateOrderInput:
      type: object
      required: [customerEmail, items]
      properties:
        customerEmail:
          type: string
          example: ada@example.com
        couponCode:
          type: string
          example: SAVE15
        items:
          type: array
          items:
            $ref: '#/components/schemas/OrderLineItem'
    OrderLineItem:
      type: object
      required: [sku, qty]
      properties:
        sku:
          type: string
          example: SKU-MECH-87
        qty:
          type: integer
          example: 2
`

const SAMPLE_AI_JSON = JSON.stringify(
  {
    openapi: '3.1.0',
    info: { title: 'Inference Gateway API', version: '1.0.0' },
    servers: [{ url: 'https://inference.local/v1' }],
    paths: {
      '/chat/completions': {
        post: {
          operationId: 'createChatCompletion',
          summary: 'Generate a chat completion',
          tags: ['Chat'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ChatRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Model completion response',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ChatResponse' },
                },
              },
            },
            '429': { description: 'Rate limit exceeded' },
          },
        },
      },
      '/models': {
        get: {
          operationId: 'listModels',
          summary: 'List deployed local models',
          tags: ['Models'],
          responses: {
            '200': { description: 'Model catalog' },
          },
        },
      },
    },
    components: {
      schemas: {
        ChatMessage: {
          type: 'object',
          required: ['role', 'content'],
          properties: {
            role: { type: 'string', enum: ['system', 'user', 'assistant'] },
            content: { type: 'string', example: 'Summarize this architecture.' },
          },
        },
        ChatRequest: {
          type: 'object',
          required: ['model', 'messages'],
          properties: {
            model: { type: 'string', example: 'qwen-32b-instruct' },
            temperature: { type: 'number', example: 0.2 },
            stream: { type: 'boolean', example: false },
            messages: { type: 'array', items: { $ref: '#/components/schemas/ChatMessage' } },
          },
        },
        ChatResponse: {
          type: 'object',
          required: ['id', 'model', 'output'],
          properties: {
            id: { type: 'string', example: 'cmpl_8412' },
            model: { type: 'string', example: 'qwen-32b-instruct' },
            output: { type: 'string' },
            usageTokens: { type: 'integer', example: 256 },
          },
        },
      },
    },
  },
  null,
  2,
)

function resolveRef(root: Record<string, unknown>, ref: string): Record<string, unknown> | undefined {
  if (!ref.startsWith('#/')) return undefined
  const parts = ref
    .slice(2)
    .split('/')
    .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'))
  let cur: unknown = root
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return cur && typeof cur === 'object' ? (cur as Record<string, unknown>) : undefined
}

function summarizeSchema(schema: Record<string, unknown> | undefined): string {
  if (!schema) return 'any'
  if (typeof schema.$ref === 'string') return schema.$ref.split('/').pop() || 'ref'
  if (schema.type === 'array') {
    const item = schema.items as Record<string, unknown> | undefined
    return `${summarizeSchema(item)}[]`
  }
  if (Array.isArray(schema.enum)) {
    return schema.enum.map((v) => JSON.stringify(v)).join(' | ')
  }
  if (typeof schema.type === 'string') {
    return schema.format ? `${schema.type}(${schema.format})` : schema.type
  }
  if (Array.isArray(schema.oneOf)) return 'oneOf'
  if (Array.isArray(schema.allOf)) return 'allOf'
  return 'object'
}

function synthesizeExample(
  root: Record<string, unknown>,
  schema: Record<string, unknown> | undefined,
  depth = 0,
): unknown {
  if (!schema || depth > 5) return {}
  if (typeof schema.$ref === 'string') {
    return synthesizeExample(root, resolveRef(root, schema.$ref), depth + 1)
  }
  if (schema.example !== undefined) return schema.example
  if (schema.default !== undefined) return schema.default
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0]
  if (schema.type === 'array') {
    return [synthesizeExample(root, schema.items as Record<string, unknown> | undefined, depth + 1)]
  }
  if (schema.type === 'object' || schema.properties) {
    const props =
      schema.properties && typeof schema.properties === 'object' && !Array.isArray(schema.properties)
        ? (schema.properties as Record<string, Record<string, unknown>>)
        : {}
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(props)) {
      out[k] = synthesizeExample(root, v, depth + 1)
    }
    return out
  }
  if (schema.type === 'integer' || schema.type === 'number') return 0
  if (schema.type === 'boolean') return true
  if (schema.format === 'email') return 'user@example.com'
  if (schema.format === 'date-time') return '2026-01-01T00:00:00Z'
  if (schema.format === 'uuid') return '550e8400-e29b-41d4-a716-446655440000'
  return 'string'
}

function schemaToTsType(schema: Record<string, unknown> | undefined, indent = 0): string {
  if (!schema || typeof schema !== 'object') return 'unknown'
  if (typeof schema.$ref === 'string') {
    return schema.$ref.split('/').pop() || 'unknown'
  }
  const nullable = schema.nullable === true ? ' | null' : ''
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    return `(${schema.enum.map((v) => JSON.stringify(v)).join(' | ')})${nullable}`
  }
  if (Array.isArray(schema.allOf)) {
    return (
      schema.allOf
        .map((s) => schemaToTsType(s as Record<string, unknown>, indent))
        .join(' & ') + nullable
    )
  }
  if (Array.isArray(schema.oneOf) || Array.isArray(schema.anyOf)) {
    const list = (schema.oneOf || schema.anyOf) as Array<Record<string, unknown>>
    return `(${list.map((s) => schemaToTsType(s, indent)).join(' | ')})${nullable}`
  }
  if (schema.type === 'array') {
    const inner = schemaToTsType(schema.items as Record<string, unknown> | undefined, indent)
    return `${inner.includes('|') || inner.includes('&') ? `(${inner})` : inner}[]${nullable}`
  }
  if (schema.type === 'integer' || schema.type === 'number') return `number${nullable}`
  if (schema.type === 'boolean') return `boolean${nullable}`
  if (schema.type === 'string') return `string${nullable}`
  if (schema.type === 'object' || schema.properties) {
    const props =
      schema.properties && typeof schema.properties === 'object' && !Array.isArray(schema.properties)
        ? (schema.properties as Record<string, Record<string, unknown>>)
        : {}
    const req = new Set(Array.isArray(schema.required) ? (schema.required as string[]) : [])
    const pad = '  '.repeat(indent + 1)
    const closePad = '  '.repeat(indent)
    const entries = Object.entries(props)
    if (entries.length === 0) return `Record<string, unknown>${nullable}`
    const lines = entries.map(([k, v]) => {
      const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k)
      const opt = req.has(k) ? '' : '?'
      return `${pad}${safeKey}${opt}: ${schemaToTsType(v, indent + 1)}`
    })
    return `{\n${lines.join('\n')}\n${closePad}}${nullable}`
  }
  return `unknown${nullable}`
}

function collectRefs(node: unknown, out: Set<string>) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) collectRefs(item, out)
    return
  }
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === '$ref' && typeof v === 'string') out.add(v)
    else collectRefs(v, out)
  }
}

interface CopyBundle {
  inputTitle: string
  inputEyebrow: string
  sampleYaml: string
  sampleJson: string
  uploadFile: string
  statSpecVer: string
  statEndpoints: string
  statSchemas: string
  statLintScore: string
  tabEndpoints: string
  tabLint: string
  tabTypes: string
  searchPlaceholder: string
  allMethods: string
  noEndpointMatch: string
  paramsTitle: string
  noParams: string
  bodyTitle: string
  responsesTitle: string
  snippetsTitle: string
  curlTab: string
  fetchTab: string
  lintTitle: string
  lintClean: string
  tsTitle: string
  tsEmpty: string
  parseError: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    inputTitle: 'OpenAPI 3.x / Swagger 2.0 Specification (YAML or JSON)',
    inputEyebrow: '100% LOCAL PARSER · NEVER UPLOADS INTERNAL API SPECS',
    sampleYaml: 'Load E-Commerce YAML',
    sampleJson: 'Load AI Gateway JSON',
    uploadFile: 'Import .yaml / .json',
    statSpecVer: 'Spec Version',
    statEndpoints: 'Endpoints',
    statSchemas: 'Schemas',
    statLintScore: 'Audit Health',
    tabEndpoints: 'Endpoint Explorer',
    tabLint: 'Spec Linter',
    tabTypes: 'TypeScript Interfaces',
    searchPlaceholder: 'Filter by path, tag, summary, or operationId...',
    allMethods: 'All Methods',
    noEndpointMatch: 'No endpoints match your filter.',
    paramsTitle: 'Parameters',
    noParams: 'No path, query, or header parameters.',
    bodyTitle: 'Request Body Example',
    responsesTitle: 'Responses',
    snippetsTitle: 'Ready-to-Run Request Snippet',
    curlTab: 'cURL',
    fetchTab: 'TypeScript fetch()',
    lintTitle: 'OpenAPI Quality & Security Audit',
    lintClean: 'Zero lint issues found — this specification looks clean and well-documented!',
    tsTitle: 'Generated TypeScript Schema Definitions',
    tsEmpty: 'No schemas found under components.schemas or definitions.',
    parseError: 'Failed to parse OpenAPI YAML/JSON',
  },
  'zh-CN': {
    inputTitle: 'OpenAPI 3.x / Swagger 2.0 规范文档（支持 YAML / JSON）',
    inputEyebrow: '100% 纯本地解析 · 内部接口文档绝不上传云端',
    sampleYaml: '载入电商 API (YAML)',
    sampleJson: '载入 AI 推理 API (JSON)',
    uploadFile: '导入 .yaml / .json',
    statSpecVer: '规范版本',
    statEndpoints: '接口总数',
    statSchemas: '数据模型数',
    statLintScore: '规范健康分',
    tabEndpoints: '接口浏览器与调试代码',
    tabLint: '规范质量与安全审计',
    tabTypes: 'TypeScript 类型生成',
    searchPlaceholder: '按路径、Tag、摘要或 operationId 搜索接口...',
    allMethods: '全部方法',
    noEndpointMatch: '没有符合筛选条件的接口。',
    paramsTitle: '请求参数（Path / Query / Header）',
    noParams: '该接口无显式请求参数。',
    bodyTitle: '自动推导 Request Body 示例',
    responsesTitle: '响应状态码与返回结构',
    snippetsTitle: '一键生成请求调用代码',
    curlTab: 'cURL 命令',
    fetchTab: 'TypeScript fetch()',
    lintTitle: 'OpenAPI 完整性与安全审计报告',
    lintClean: '未发现结构错误或规范隐患，文档完整度优秀！',
    tsTitle: '自动生成的 TypeScript Schema 类型定义',
    tsEmpty: '文档中未定义 components.schemas 或 definitions 模型。',
    parseError: 'YAML / JSON 解析失败',
  },
  ja: {
    inputTitle: 'OpenAPI 3.x / Swagger 2.0 仕様書（YAML / JSON）',
    inputEyebrow: '100% ローカル解析 · 社内 API 仕様書を外部送信ゼロで検査',
    sampleYaml: 'EC API (YAML) 読込',
    sampleJson: 'AI Gateway (JSON) 読込',
    uploadFile: '.yaml / .json 読込',
    statSpecVer: '仕様バージョン',
    statEndpoints: 'エンドポイント',
    statSchemas: 'スキーマ数',
    statLintScore: '品質スコア',
    tabEndpoints: 'エンドポイント探索',
    tabLint: '仕様 Linter 監査',
    tabTypes: 'TypeScript 型生成',
    searchPlaceholder: 'パス・タグ・概要・operationId で検索...',
    allMethods: '全メソッド',
    noEndpointMatch: '条件に一致するエンドポイントがありません。',
    paramsTitle: 'パラメータ',
    noParams: 'パラメータ定義はありません。',
    bodyTitle: 'リクエストボディ例（自動合成）',
    responsesTitle: 'レスポンス定義',
    snippetsTitle: '実行可能なリクエストスニペット',
    curlTab: 'cURL',
    fetchTab: 'TypeScript fetch()',
    lintTitle: 'OpenAPI 品質＆セキュリティ診断',
    lintClean: '指摘事項ゼロ！非常に整った API 仕様書です。',
    tsTitle: '生成された TypeScript インターフェース',
    tsEmpty: 'components.schemas または definitions が見つかりません。',
    parseError: 'YAML / JSON のパースに失敗しました',
  },
}

export function OpenApiSpecInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const [rawSpec, setRawSpec] = useState('')
  const [activeTab, setActiveTab] = useState<'endpoints' | 'lint' | 'types'>('endpoints')
  const [methodFilter, setMethodFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [selectedKey, setSelectedKey] = useState<string>('')
  const [snippetKind, setSnippetKind] = useState<'curl' | 'fetch'>('curl')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const parsed = useMemo(() => {
    if (!rawSpec.trim()) {
      return { empty: true as const, error: '' }
    }
    try {
      const obj = loadYaml(rawSpec) as OpenApiObject | null
      if (!obj || typeof obj !== 'object') {
        return { empty: false as const, error: 'Document must be a YAML or JSON object.' }
      }
      const rootRecord = obj as unknown as Record<string, unknown>
      const specVersion = obj.openapi
        ? `OpenAPI ${obj.openapi}`
        : obj.swagger
          ? `Swagger ${obj.swagger}`
          : 'Unknown'

      const rawBaseUrl =
        (Array.isArray(obj.servers) ? obj.servers[0]?.url : undefined) ||
        (obj.host ? `${obj.schemes?.[0] || 'https'}://${obj.host}${obj.basePath || ''}` : 'https://api.example.com')
      const baseUrl =
        typeof rawBaseUrl === 'string' ? rawBaseUrl : String(rawBaseUrl ?? 'https://api.example.com')

      const endpoints: ParsedEndpoint[] = []
      const opIdCounts = new Map<string, number>()
      const issues: LintIssue[] = []

      if (!obj.openapi && !obj.swagger) {
        issues.push({
          severity: 'error',
          code: 'MISSING_VERSION',
          message: 'Missing top-level "openapi" or "swagger" version field.',
        })
      }
      if (!obj.info?.title || !obj.info?.version) {
        issues.push({
          severity: 'warn',
          code: 'INCOMPLETE_INFO',
          message: 'Missing info.title or info.version metadata.',
        })
      }
      if (!obj.servers?.length && !obj.host) {
        issues.push({
          severity: 'warn',
          code: 'NO_SERVERS',
          message: 'No servers[] (OpenAPI 3) or host (Swagger 2) configured.',
        })
      }

      const pathsObj = obj.paths || {}
      for (const [pathStr, pathItem] of Object.entries(pathsObj)) {
        if (!pathItem || typeof pathItem !== 'object') continue
        const pathLevelParams = Array.isArray(pathItem.parameters) ? pathItem.parameters : []

        for (const method of HTTP_METHODS) {
          const op = pathItem[method.toLowerCase()] as Record<string, unknown> | undefined
          if (!op || typeof op !== 'object') continue

          const opId = typeof op.operationId === 'string' ? op.operationId : ''
          if (!opId) {
            issues.push({
              severity: 'warn',
              code: 'MISSING_OPERATION_ID',
              message: `${method} ${pathStr} is missing an operationId (recommended for SDK codegen).`,
            })
          } else {
            opIdCounts.set(opId, (opIdCounts.get(opId) ?? 0) + 1)
          }

          if (!op.summary && !op.description) {
            issues.push({
              severity: 'warn',
              code: 'MISSING_SUMMARY',
              message: `${method} ${pathStr} has neither summary nor description.`,
            })
          }

          const rawParams = [...pathLevelParams, ...(Array.isArray(op.parameters) ? op.parameters : [])]
          const resolvedParams = rawParams
            .map((rawP): Record<string, unknown> | null => {
              const pObj =
                rawP && typeof rawP === 'object' && typeof (rawP as Record<string, unknown>).$ref === 'string'
                  ? resolveRef(rootRecord, (rawP as Record<string, unknown>).$ref as string)
                  : (rawP as Record<string, unknown>)
              return pObj && typeof pObj === 'object' ? pObj : null
            })
            .filter((x): x is Record<string, unknown> => Boolean(x))

          const parameters: ParsedParam[] = resolvedParams
            .filter((pObj) => pObj.in !== 'body')
            .map((pObj): ParsedParam => {
              const schema = (pObj.schema as Record<string, unknown> | undefined) || pObj
              return {
                name: String(pObj.name || ''),
                in: String(pObj.in || 'query'),
                required: Boolean(pObj.required || pObj.in === 'path'),
                type: summarizeSchema(schema),
                description: String(pObj.description || ''),
                example: pObj.example ?? schema.example ?? schema.default,
              }
            })
            .filter((x) => Boolean(x.name))

          // Extract Request Body (OpenAPI 3 or Swagger 2 body param)
          let requestBodySchema: Record<string, unknown> | undefined
          let requestContentType: string | undefined
          if (op.requestBody && typeof op.requestBody === 'object') {
            const rb =
              typeof (op.requestBody as Record<string, unknown>).$ref === 'string'
                ? resolveRef(rootRecord, (op.requestBody as Record<string, unknown>).$ref as string)
                : (op.requestBody as Record<string, unknown>)
            const content = rb?.content as Record<string, Record<string, unknown>> | undefined
            if (content) {
              const firstMime = content['application/json']
                ? 'application/json'
                : Object.keys(content)[0]
              if (firstMime) {
                requestContentType = firstMime
                requestBodySchema = content[firstMime]?.schema as Record<string, unknown> | undefined
              }
            }
          } else {
            const bodyParam = [...resolvedParams].reverse().find((pObj) => pObj.in === 'body')
            if (bodyParam && bodyParam.schema && typeof bodyParam.schema === 'object') {
              requestBodySchema = bodyParam.schema as Record<string, unknown>
              const consumes = Array.isArray(op.consumes)
                ? op.consumes
                : Array.isArray(obj.consumes)
                  ? obj.consumes
                  : []
              requestContentType = consumes.includes('application/json')
                ? 'application/json'
                : typeof consumes[0] === 'string'
                  ? consumes[0]
                  : 'application/json'
            }
          }

          const responsesObj = (op.responses as Record<string, Record<string, unknown>>) || {}
          const responses = Object.entries(responsesObj).map(([status, resp]) => {
            const content = resp?.content as Record<string, Record<string, unknown>> | undefined
            const jsonSchema =
              (content?.['application/json']?.schema as Record<string, unknown> | undefined) ||
              (resp?.schema as Record<string, unknown> | undefined)
            return {
              status,
              description: String(resp?.description || ''),
              schemaSummary: jsonSchema ? summarizeSchema(jsonSchema) : '—',
            }
          })

          if (!responses.some((r) => r.status.startsWith('4') || r.status.startsWith('5') || r.status === 'default')) {
            issues.push({
              severity: 'warn',
              code: 'NO_ERROR_RESPONSE',
              message: `${method} ${pathStr} does not document any 4xx/5xx error response.`,
            })
          }

          const effectiveSecurity = Array.isArray(op.security)
            ? op.security
            : Array.isArray(obj.security)
              ? obj.security
              : []
          const hasSecurity =
            effectiveSecurity.length > 0 &&
            effectiveSecurity.some(
              (item) =>
                item !== null &&
                typeof item === 'object' &&
                !Array.isArray(item) &&
                Object.keys(item as Record<string, unknown>).length > 0,
            )

          endpoints.push({
            key: `${method} ${pathStr}`,
            method,
            path: pathStr,
            operationId: opId,
            summary: String(op.summary || ''),
            description: String(op.description || ''),
            tags: Array.isArray(op.tags)
              ? op.tags.map((t) => (typeof t === 'string' ? t : t != null ? String(t) : ''))
              : ['Default'],
            deprecated: Boolean(op.deprecated),
            parameters,
            requestBodySchema,
            requestContentType,
            responses,
            hasSecurity,
          })
        }
      }

      for (const [opId, count] of opIdCounts) {
        if (count > 1) {
          issues.push({
            severity: 'error',
            code: 'DUPLICATE_OPERATION_ID',
            message: `Duplicate operationId "${opId}" appears ${count} times.`,
          })
        }
      }

      // Check all $refs exist
      const allRefs = new Set<string>()
      collectRefs(obj, allRefs)
      for (const ref of allRefs) {
        if (ref.startsWith('#/') && !resolveRef(rootRecord, ref)) {
          issues.push({
            severity: 'error',
            code: 'BROKEN_REF',
            message: `Unresolved local $ref pointer: "${ref}".`,
          })
        }
      }

      const schemas = obj.components?.schemas || obj.definitions || {}
      const schemaEntries = Object.entries(schemas)
      const secSchemes = obj.components?.securitySchemes || obj.securityDefinitions || {}
      if (Object.keys(secSchemes).length === 0) {
        issues.push({
          severity: 'warn',
          code: 'NO_SECURITY_SCHEME',
          message: 'No securitySchemes defined (ensure authentication is documented if API is non-public).',
        })
      }

      // Generate TypeScript interfaces
      const tsBlocks = schemaEntries.map(([name, rawSchema]) => {
        if (!rawSchema || typeof rawSchema !== 'object' || Array.isArray(rawSchema)) {
          return `export type ${name} = unknown`
        }
        const s = rawSchema as Record<string, unknown>
        const props =
          s.properties && typeof s.properties === 'object' && !Array.isArray(s.properties)
            ? (s.properties as Record<string, unknown>)
            : null
        const canBeInterface =
          Boolean(props && Object.keys(props).length > 0) &&
          (s.type === undefined || s.type === 'object') &&
          typeof s.$ref !== 'string' &&
          s.nullable !== true &&
          !s.allOf &&
          !s.oneOf &&
          !s.anyOf &&
          !s.enum
        if (canBeInterface) {
          return `export interface ${name} ${schemaToTsType(s, 0)}`
        }
        return `export type ${name} = ${schemaToTsType(s, 0)}`
      })

      const errCount = issues.filter((i) => i.severity === 'error').length
      const warnCount = issues.filter((i) => i.severity === 'warn').length
      const score = Math.max(0, 100 - errCount * 20 - warnCount * 6)

      return {
        empty: false as const,
        error: '',
        rootRecord,
        specVersion,
        title:
          typeof obj.info?.title === 'string'
            ? obj.info.title || 'Untitled API'
            : obj.info?.title != null
              ? String(obj.info.title)
              : 'Untitled API',
        version:
          typeof obj.info?.version === 'string'
            ? obj.info.version
            : obj.info?.version != null
              ? String(obj.info.version)
              : '',
        baseUrl: baseUrl.replace(/\/$/, ''),
        endpoints,
        schemaCount: schemaEntries.length,
        issues,
        score,
        tsCode: tsBlocks.join('\n\n'),
      }
    } catch (e) {
      return {
        empty: false as const,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }, [rawSpec])

  const filteredEndpoints = useMemo(() => {
    if (!parsed.endpoints) return []
    const q = searchQuery.trim().toLowerCase()
    return parsed.endpoints.filter((ep) => {
      if (methodFilter !== 'ALL' && ep.method !== methodFilter) return false
      if (!q) return true
      return (
        ep.path.toLowerCase().includes(q) ||
        ep.summary.toLowerCase().includes(q) ||
        ep.operationId.toLowerCase().includes(q) ||
        ep.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [parsed.endpoints, methodFilter, searchQuery])

  const activeEndpoint = useMemo(() => {
    if (filteredEndpoints.length === 0) return undefined
    return filteredEndpoints.find((e) => e.key === selectedKey) || filteredEndpoints[0]
  }, [filteredEndpoints, selectedKey])

  const generatedSnippets = useMemo(() => {
    if (!activeEndpoint || !parsed.rootRecord) return { curl: '', fetch: '', exampleJson: '' }
    let resolvedPath = activeEndpoint.path
    const queryPairs: string[] = []
    const headers: Array<[string, string]> = []

    if (activeEndpoint.hasSecurity) {
      headers.push(['Authorization', 'Bearer <YOUR_TOKEN>'])
    }
    for (const p of activeEndpoint.parameters) {
      const sampleVal = p.example !== undefined ? String(p.example) : p.type.includes('int') ? '1' : `sample_${p.name}`
      if (p.in === 'path') {
        resolvedPath = resolvedPath.replace(`{${p.name}}`, encodeURIComponent(sampleVal))
      } else if (p.in === 'query') {
        queryPairs.push(`${encodeURIComponent(p.name)}=${encodeURIComponent(sampleVal)}`)
      } else if (p.in === 'header') {
        headers.push([p.name, sampleVal])
      }
    }

    const fullUrl = `${parsed.baseUrl}${resolvedPath}${queryPairs.length ? `?${queryPairs.join('&')}` : ''}`
    const exampleObj = activeEndpoint.requestBodySchema
      ? synthesizeExample(parsed.rootRecord, activeEndpoint.requestBodySchema)
      : undefined
    const exampleJson = exampleObj !== undefined ? JSON.stringify(exampleObj, null, 2) : ''

    if (exampleJson) {
      headers.push(['Content-Type', activeEndpoint.requestContentType || 'application/json'])
    }

    const curlLines = [`curl -X ${activeEndpoint.method} "${fullUrl}"`]
    for (const [hk, hv] of headers) {
      curlLines.push(`  -H "${hk}: ${hv}"`)
    }
    if (exampleJson) {
      curlLines.push(`  -d '${JSON.stringify(exampleObj)}'`)
    }

    const headerLines = headers.map(([k, v]) => `    '${k}': '${v}',`).join('\n')
    const fetchLines = [
      `const response = await fetch('${fullUrl}', {`,
      `  method: '${activeEndpoint.method}',`,
      ...(headers.length ? [`  headers: {\n${headerLines}\n  },`] : []),
      ...(exampleJson ? [`  body: JSON.stringify(${exampleJson.replace(/\n/g, '\n  ')}),`] : []),
      `})`,
      `if (!response.ok) throw new Error(\`HTTP \${response.status}\`)`,
      `const data = await response.json()`,
    ]

    return {
      curl: curlLines.join(' \\\n'),
      fetch: fetchLines.join('\n'),
      exampleJson,
    }
  }, [activeEndpoint, parsed.baseUrl, parsed.rootRecord])

  const methodBadgeTone = (m: HttpMethod) => {
    if (m === 'GET') return 'success' as const
    if (m === 'POST') return 'accent' as const
    if (m === 'PUT' || m === 'PATCH') return 'accent2' as const
    if (m === 'DELETE') return 'danger' as const
    return 'neutral' as const
  }

  return (
    <div className="space-y-4">
      {/* Input Panel */}
      <ToolPanel
        title={copy.inputTitle}
        eyebrow={copy.inputEyebrow}
        actions={
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".yaml,.yml,.json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (f) setRawSpec(await f.text())
                e.target.value = ''
              }}
            />
            <ToolButton variant="secondary" size="sm" onClick={() => setRawSpec(SAMPLE_YAML)}>
              <Sparkles className="h-3.5 w-3.5" />
              {copy.sampleYaml}
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={() => setRawSpec(SAMPLE_AI_JSON)}>
              <Braces className="h-3.5 w-3.5" />
              {copy.sampleJson}
            </ToolButton>
            <ToolButton variant="primary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {copy.uploadFile}
            </ToolButton>
          </div>
        }
      >
        <ToolTextarea
          rows={9}
          value={rawSpec}
          onChange={(e) => setRawSpec(e.target.value)}
          placeholder={SAMPLE_YAML}
          className="w-full pt-mono text-xs"
        />

        {parsed.error ? (
          <div className="mt-3 rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
            <strong>{copy.parseError}:</strong> {parsed.error}
          </div>
        ) : !parsed.empty ? (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <StatTile label={copy.statSpecVer} value={parsed.specVersion || '—'} sub={parsed.title} />
            <StatTile label={copy.statEndpoints} value={parsed.endpoints?.length ?? 0} sub={parsed.baseUrl} />
            <StatTile label={copy.statSchemas} value={parsed.schemaCount ?? 0} />
            <StatTile
              label={copy.statLintScore}
              value={`${parsed.score ?? 0}/100`}
              sub={`${parsed.issues?.length ?? 0} finding(s)`}
            />
          </div>
        ) : null}
      </ToolPanel>

      {/* Workspace Tabs */}
      {!parsed.error && !parsed.empty && (
        <ToolPanel
          actions={
            <div className="flex flex-wrap gap-1.5">
              <ToolButton
                size="sm"
                variant={activeTab === 'endpoints' ? 'primary' : 'secondary'}
                onClick={() => setActiveTab('endpoints')}
              >
                <Terminal className="h-3.5 w-3.5" />
                {copy.tabEndpoints} ({parsed.endpoints?.length ?? 0})
              </ToolButton>
              <ToolButton
                size="sm"
                variant={activeTab === 'lint' ? 'primary' : 'secondary'}
                onClick={() => setActiveTab('lint')}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {copy.tabLint} ({parsed.issues?.length ?? 0})
              </ToolButton>
              <ToolButton
                size="sm"
                variant={activeTab === 'types' ? 'primary' : 'secondary'}
                onClick={() => setActiveTab('types')}
              >
                <Code2 className="h-3.5 w-3.5" />
                {copy.tabTypes} ({parsed.schemaCount ?? 0})
              </ToolButton>
            </div>
          }
        >
          {activeTab === 'endpoints' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-wrap gap-2">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--pt-ink-muted)]" />
                  <ToolInput
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={copy.searchPlaceholder}
                    className="w-full pl-9"
                  />
                </div>
                <ToolSelect
                  value={methodFilter}
                  onChange={(e) => setMethodFilter(e.target.value)}
                  className="w-36"
                >
                  <option value="ALL">{copy.allMethods}</option>
                  {HTTP_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </ToolSelect>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Endpoint List */}
                <div className="max-h-[520px] space-y-1.5 overflow-y-auto lg:col-span-5">
                  {filteredEndpoints.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">
                      {copy.noEndpointMatch}
                    </p>
                  ) : (
                    filteredEndpoints.map((ep) => {
                      const active = activeEndpoint?.key === ep.key
                      return (
                        <button
                          key={ep.key}
                          type="button"
                          onClick={() => setSelectedKey(ep.key)}
                          className={`w-full cursor-pointer rounded-[var(--pt-radius-input)] border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <ToolBadge tone={methodBadgeTone(ep.method)}>{ep.method}</ToolBadge>
                            <span className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                              {ep.path}
                            </span>
                          </div>
                          {ep.summary && (
                            <div className="mt-1 truncate text-xs text-[var(--pt-ink-muted)]">
                              {ep.summary}
                            </div>
                          )}
                        </button>
                      )
                    })
                  )}
                </div>

                {/* Endpoint Details + Live Request Snippets */}
                <div className="space-y-4 lg:col-span-7">
                  {activeEndpoint && (
                    <>
                      <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <ToolBadge tone={methodBadgeTone(activeEndpoint.method)}>
                            {activeEndpoint.method}
                          </ToolBadge>
                          <span className="pt-mono text-sm font-bold text-[var(--pt-ink)]">
                            {activeEndpoint.path}
                          </span>
                          {activeEndpoint.operationId && (
                            <ToolBadge tone="neutral">{activeEndpoint.operationId}</ToolBadge>
                          )}
                        </div>
                        {activeEndpoint.summary && (
                          <p className="mt-2 text-xs text-[var(--pt-ink-soft)]">
                            {activeEndpoint.summary}
                          </p>
                        )}
                      </div>

                      {/* Parameters */}
                      <ToolField label={copy.paramsTitle}>
                        {activeEndpoint.parameters.length === 0 ? (
                          <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noParams}</p>
                        ) : (
                          <div className="overflow-x-auto rounded-[var(--pt-radius-input)] border border-[var(--pt-border)]">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[var(--pt-surface-alt)]">
                                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                                  <th className="px-2.5 py-1.5">Name</th>
                                  <th className="px-2.5 py-1.5">In</th>
                                  <th className="px-2.5 py-1.5">Type</th>
                                  <th className="px-2.5 py-1.5">Description</th>
                                </tr>
                              </thead>
                              <tbody>
                                {activeEndpoint.parameters.map((p) => (
                                  <tr
                                    key={`${p.in}-${p.name}`}
                                    className="border-b border-[var(--pt-border-subtle)]"
                                  >
                                    <td className="px-2.5 py-1.5 pt-mono font-semibold text-[var(--pt-ink)]">
                                      {p.name}
                                      {p.required && (
                                        <span className="ml-1 text-[var(--pt-danger)]">*</span>
                                      )}
                                    </td>
                                    <td className="px-2.5 py-1.5 pt-mono text-[var(--pt-ink-muted)]">
                                      {p.in}
                                    </td>
                                    <td className="px-2.5 py-1.5 pt-mono text-[var(--pt-accent-2)]">
                                      {p.type}
                                    </td>
                                    <td className="px-2.5 py-1.5 text-[var(--pt-ink-soft)]">
                                      {p.description || '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </ToolField>

                      {/* Request Body */}
                      {generatedSnippets.exampleJson && (
                        <ToolField label={copy.bodyTitle}>
                          <CodeOutput value={generatedSnippets.exampleJson} />
                        </ToolField>
                      )}

                      {/* Responses */}
                      <ToolField label={copy.responsesTitle}>
                        <div className="space-y-1.5">
                          {activeEndpoint.responses.map((r) => (
                            <div
                              key={r.status}
                              className="flex items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1.5 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <ToolBadge
                                  tone={
                                    r.status.startsWith('2')
                                      ? 'success'
                                      : r.status.startsWith('4') || r.status.startsWith('5')
                                        ? 'danger'
                                        : 'neutral'
                                  }
                                >
                                  {r.status}
                                </ToolBadge>
                                <span className="text-[var(--pt-ink)]">{r.description}</span>
                              </div>
                              <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                                {r.schemaSummary}
                              </span>
                            </div>
                          ))}
                        </div>
                      </ToolField>

                      {/* cURL / fetch Snippet */}
                      <ToolField
                        label={copy.snippetsTitle}
                        actions={
                          <div className="flex gap-1.5">
                            <ToolButton
                              size="sm"
                              variant={snippetKind === 'curl' ? 'primary' : 'ghost'}
                              onClick={() => setSnippetKind('curl')}
                            >
                              {copy.curlTab}
                            </ToolButton>
                            <ToolButton
                              size="sm"
                              variant={snippetKind === 'fetch' ? 'primary' : 'ghost'}
                              onClick={() => setSnippetKind('fetch')}
                            >
                              {copy.fetchTab}
                            </ToolButton>
                          </div>
                        }
                      >
                        <CodeOutput
                          value={
                            snippetKind === 'curl' ? generatedSnippets.curl : generatedSnippets.fetch
                          }
                        />
                      </ToolField>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'lint' && (
            <div className="space-y-3">
              <h3 className="pt-display text-sm font-bold text-[var(--pt-ink)]">{copy.lintTitle}</h3>
              {!parsed.issues || parsed.issues.length === 0 ? (
                <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-success)] bg-[var(--pt-success)]/10 p-4 text-xs text-[var(--pt-success)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{copy.lintClean}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {parsed.issues.map((issue, idx) => (
                    <div
                      key={`${issue.code}-${idx}`}
                      className="flex items-start gap-2.5 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 text-xs"
                    >
                      <ToolBadge tone={issue.severity === 'error' ? 'danger' : 'accent2'}>
                        {issue.severity}
                      </ToolBadge>
                      <div>
                        <div className="pt-mono font-bold text-[var(--pt-ink)]">{issue.code}</div>
                        <div className="mt-0.5 text-[var(--pt-ink-soft)]">{issue.message}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'types' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="pt-display text-sm font-bold text-[var(--pt-ink)]">{copy.tsTitle}</h3>
                {parsed.tsCode && <CopyButton value={parsed.tsCode} />}
              </div>
              {parsed.tsCode ? (
                <CodeOutput value={parsed.tsCode} copyable={false} />
              ) : (
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.tsEmpty}</p>
              )}
            </div>
          )}
        </ToolPanel>
      )}
    </div>
  )
}
