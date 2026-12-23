import {
  AlertTriangle,
  CheckCircle2,
  Globe2,
  Layers,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ActiveTab = 'cache' | 'cors'
type SnippetTarget = 'http' | 'nginx' | 'caddy' | 'express' | 'workers'

const SIMPLE_METHODS = new Set(['GET', 'HEAD', 'POST'])
const SIMPLE_CONTENT_TYPES = new Set([
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
])
const SAFELISTED_HEADERS = new Set([
  'accept',
  'accept-language',
  'content-language',
  'content-type',
  'range',
])

function formatSecondsHuman(sec: number): string {
  if (sec <= 0) return '0s'
  if (sec < 60) return `${sec}s`
  if (sec < 3600) return `${(sec / 60).toFixed(sec % 60 === 0 ? 0 : 1)}m`
  if (sec < 86400) return `${(sec / 3600).toFixed(sec % 3600 === 0 ? 0 : 1)}h`
  return `${(sec / 86400).toFixed(sec % 86400 === 0 ? 0 : 1)}d`
}

interface CacheState {
  visibility: 'none' | 'public' | 'private'
  noCache: boolean
  noStore: boolean
  mustRevalidate: boolean
  immutable: boolean
  maxAge: string
  sMaxAge: string
  swr: string
  sie: string
}

const CACHE_PRESETS: Array<{ id: string; label: string; state: CacheState }> = [
  {
    id: 'static-immutable',
    label: 'Hashed Static Assets (1y)',
    state: {
      visibility: 'public',
      noCache: false,
      noStore: false,
      mustRevalidate: false,
      immutable: true,
      maxAge: '31536000',
      sMaxAge: '',
      swr: '',
      sie: '',
    },
  },
  {
    id: 'html-revalidate',
    label: 'HTML Entry (Revalidate)',
    state: {
      visibility: 'public',
      noCache: true,
      noStore: false,
      mustRevalidate: true,
      immutable: false,
      maxAge: '0',
      sMaxAge: '',
      swr: '',
      sie: '',
    },
  },
  {
    id: 'cdn-swr',
    label: 'CDN + SWR (60s / 1d)',
    state: {
      visibility: 'public',
      noCache: false,
      noStore: false,
      mustRevalidate: false,
      immutable: false,
      maxAge: '60',
      sMaxAge: '600',
      swr: '86400',
      sie: '86400',
    },
  },
  {
    id: 'private-api',
    label: 'Private User API (30s)',
    state: {
      visibility: 'private',
      noCache: false,
      noStore: false,
      mustRevalidate: true,
      immutable: false,
      maxAge: '30',
      sMaxAge: '',
      swr: '',
      sie: '',
    },
  },
  {
    id: 'zero-cache',
    label: 'Sensitive No-Store',
    state: {
      visibility: 'none',
      noCache: false,
      noStore: true,
      mustRevalidate: false,
      immutable: false,
      maxAge: '',
      sMaxAge: '',
      swr: '',
      sie: '',
    },
  },
]

function parseCacheHeader(raw: string): CacheState {
  const next: CacheState = {
    visibility: 'none',
    noCache: false,
    noStore: false,
    mustRevalidate: false,
    immutable: false,
    maxAge: '',
    sMaxAge: '',
    swr: '',
    sie: '',
  }
  const stripped = raw.trim().replace(/^cache-control\s*:\s*/i, '')
  for (const part of stripped.split(',')) {
    const clean = part.trim().toLowerCase()
    if (!clean) continue
    const eqIdx = clean.indexOf('=')
    const k = (eqIdx === -1 ? clean : clean.slice(0, eqIdx)).trim()
    const rawVal = eqIdx === -1 ? undefined : clean.slice(eqIdx + 1).trim()
    const v = rawVal !== undefined ? rawVal.replace(/^"(.*)"$/, '$1').trim() : undefined
    if (k === 'public') next.visibility = 'public'
    else if (k === 'private') next.visibility = 'private'
    else if (k === 'no-cache') next.noCache = true
    else if (k === 'no-store') next.noStore = true
    else if (k === 'must-revalidate') next.mustRevalidate = true
    else if (k === 'immutable') next.immutable = true
    else if (k === 'max-age' && v !== undefined) next.maxAge = v
    else if (k === 's-maxage' && v !== undefined) next.sMaxAge = v
    else if (k === 'stale-while-revalidate' && v !== undefined) next.swr = v
    else if (k === 'stale-if-error' && v !== undefined) next.sie = v
  }
  return next
}

const COPY: Record<
  LocaleId,
  {
    tabCache: string
    tabCors: string
    cacheBuilderTitle: string
    cacheBuilderEyebrow: string
    parsePlaceholder: string
    parseBtn: string
    visibilityLabel: string
    visNone: string
    maxAgeLabel: string
    sMaxAgeLabel: string
    swrLabel: string
    sieLabel: string
    headerOutputTitle: string
    headerOutputEyebrow: string
    auditTitle: string
    auditOk: string
    warnNoStoreMaxAge: string
    warnImmutableNoMaxAge: string
    warnPrivateSMaxAge: string
    warnNoCacheMaxAge: string
    statBrowserTtl: string
    statCdnTtl: string
    statSwr: string
    statStore: string
    corsReqTitle: string
    corsReqEyebrow: string
    corsServerTitle: string
    corsServerEyebrow: string
    reqOrigin: string
    reqMethod: string
    reqContentType: string
    reqHeaders: string
    reqCreds: string
    allowOrigin: string
    allowMethods: string
    allowHeaders: string
    exposeHeaders: string
    allowCreds: string
    preflightMaxAge: string
    simTitle: string
    simEyebrow: string
    simPass: string
    simFail: string
    preflightYes: string
    preflightNo: string
    reasonWildcardCreds: string
    reasonOriginMismatch: string
    reasonMethodDenied: string
    reasonHeaderDenied: string
    reasonPreflightMethod: (m: string) => string
    reasonPreflightCt: (ct: string) => string
    reasonPreflightHeader: (h: string) => string
    snippetTitle: string
    snippetEyebrow: string
  }
> = {
  en: {
    tabCache: 'Cache-Control Builder & Auditor',
    tabCors: 'CORS Preflight Simulator & Generator',
    cacheBuilderTitle: 'Cache-Control Directives & Presets',
    cacheBuilderEyebrow: 'RFC 9111 HTTP CACHING · BROWSER & CDN TTL PLANNER',
    parsePlaceholder: 'Paste existing header, e.g. public, max-age=60, s-maxage=600, stale-while-revalidate=3600',
    parseBtn: 'Parse Header',
    visibilityLabel: 'Cacheability Scope',
    visNone: 'Unspecified (default)',
    maxAgeLabel: 'max-age (Browser sec)',
    sMaxAgeLabel: 's-maxage (CDN / Shared sec)',
    swrLabel: 'stale-while-revalidate (sec)',
    sieLabel: 'stale-if-error (sec)',
    headerOutputTitle: 'Generated Cache-Control Header & Config',
    headerOutputEyebrow: 'READY FOR RAW HTTP · NGINX · CADDY · EXPRESS · CLOUDFLARE WORKERS',
    auditTitle: 'Directive Conflict & Best-Practice Audit',
    auditOk: 'No directive conflicts detected — valid RFC 9111 Cache-Control policy.',
    warnNoStoreMaxAge: 'no-store disables all caching; combining it with max-age or s-maxage is redundant.',
    warnImmutableNoMaxAge: 'immutable should be paired with a long max-age (e.g. 31536000) on versioned/hashed URLs.',
    warnPrivateSMaxAge: 'private forbids shared CDN caches, so s-maxage will be ignored by compliant CDNs.',
    warnNoCacheMaxAge: 'no-cache forces revalidation with ETag/Last-Modified before reuse, overriding fresh max-age hits.',
    statBrowserTtl: 'Browser Fresh TTL',
    statCdnTtl: 'CDN / Edge TTL',
    statSwr: 'SWR Grace Window',
    statStore: 'Storage Allowed',
    corsReqTitle: 'Simulated Browser Request',
    corsReqEyebrow: 'TEST WHETHER BROWSER TRIGGERS AN OPTIONS PREFLIGHT',
    corsServerTitle: 'Server CORS Response Policy',
    corsServerEyebrow: 'ACCESS-CONTROL-ALLOW-* HEADERS',
    reqOrigin: 'Request Origin',
    reqMethod: 'HTTP Method',
    reqContentType: 'Content-Type',
    reqHeaders: 'Custom Request Headers (comma-separated)',
    reqCreds: 'Send Cookies / Authorization Credentials (credentials: "include")',
    allowOrigin: 'Access-Control-Allow-Origin (* or origin)',
    allowMethods: 'Access-Control-Allow-Methods',
    allowHeaders: 'Access-Control-Allow-Headers',
    exposeHeaders: 'Access-Control-Expose-Headers',
    allowCreds: 'Access-Control-Allow-Credentials: true',
    preflightMaxAge: 'Access-Control-Max-Age (sec)',
    simTitle: 'Browser CORS & Preflight Verdict',
    simEyebrow: 'FETCH SPEC SIMPLE-REQUEST & PREFLIGHT EVALUATOR',
    simPass: 'CORS ALLOWED',
    simFail: 'BLOCKED BY BROWSER CORS',
    preflightYes: 'OPTIONS Preflight Required',
    preflightNo: 'Simple Request (No Preflight)',
    reasonWildcardCreds: 'Illegal combo: Access-Control-Allow-Origin cannot be "*" when credentials: "include" is enabled. Echo the exact Origin + Vary: Origin.',
    reasonOriginMismatch: 'Request Origin does not match Access-Control-Allow-Origin.',
    reasonMethodDenied: 'Request method is not listed in Access-Control-Allow-Methods.',
    reasonHeaderDenied: 'One or more non-safelisted request headers are missing from Access-Control-Allow-Headers.',
    reasonPreflightMethod: (m) => `Method "${m}" is not a CORS-safelisted simple method (GET/HEAD/POST).`,
    reasonPreflightCt: (ct) => `Content-Type "${ct}" triggers preflight (only text/plain, form-urlencoded, multipart/form-data are simple).`,
    reasonPreflightHeader: (h) => `Custom header "${h}" is not CORS-safelisted, triggering OPTIONS preflight.`,
    snippetTitle: 'Server Config Snippets',
    snippetEyebrow: 'COPY-PASTE READY FOR PRODUCTION',
  },
  'zh-CN': {
    tabCache: 'Cache-Control 缓存构建与诊断',
    tabCors: 'CORS 跨域预检模拟器与配置生成',
    cacheBuilderTitle: 'Cache-Control 指令与经典预设',
    cacheBuilderEyebrow: 'RFC 9111 HTTP 缓存规范 · 浏览器与 CDN TTL 规划',
    parsePlaceholder: '粘贴已有响应头直接反解析，如 public, max-age=60, s-maxage=600, stale-while-revalidate=3600',
    parseBtn: '解析响应头',
    visibilityLabel: '缓存可见范围',
    visNone: '未指定（默认）',
    maxAgeLabel: 'max-age（浏览器秒数）',
    sMaxAgeLabel: 's-maxage（CDN 共享秒数）',
    swrLabel: 'stale-while-revalidate（秒）',
    sieLabel: 'stale-if-error（秒）',
    headerOutputTitle: '生成的 Cache-Control 响应头与服务端片段',
    headerOutputEyebrow: '一键切换 RAW HTTP · NGINX · CADDY · EXPRESS · WORKERS',
    auditTitle: '指令冲突与最佳实践检查',
    auditOk: '未发现指令冲突，符合 RFC 9111 缓存规范。',
    warnNoStoreMaxAge: 'no-store 会彻底禁止任何缓存，同时设置 max-age 或 s-maxage 属于冗余冲突。',
    warnImmutableNoMaxAge: 'immutable 应配合较长的 max-age（如 31536000）并仅用于带内容哈希的文件 URL。',
    warnPrivateSMaxAge: 'private 禁止共享代理缓存，合规 CDN 将忽略 s-maxage。',
    warnNoCacheMaxAge: 'no-cache 要求每次复用前都向源站协商（ETag/Last-Modified），会使本地直接命中 max-age 失效。',
    statBrowserTtl: '浏览器强缓存',
    statCdnTtl: 'CDN 边缘缓存',
    statSwr: '后台更新宽限',
    statStore: '允许落盘存储',
    corsReqTitle: '模拟浏览器跨域请求',
    corsReqEyebrow: '自动判定是否触发 OPTIONS 预检请求',
    corsServerTitle: '服务端 CORS 响应策略',
    corsServerEyebrow: 'ACCESS-CONTROL-ALLOW-* 响应头配置',
    reqOrigin: '请求来源 Origin',
    reqMethod: '请求方法 Method',
    reqContentType: '请求 Content-Type',
    reqHeaders: '自定义请求头（逗号分隔）',
    reqCreds: '携带 Cookie / 凭据（credentials: "include"）',
    allowOrigin: 'Access-Control-Allow-Origin（* 或具体域名）',
    allowMethods: 'Access-Control-Allow-Methods',
    allowHeaders: 'Access-Control-Allow-Headers',
    exposeHeaders: 'Access-Control-Expose-Headers',
    allowCreds: 'Access-Control-Allow-Credentials: true',
    preflightMaxAge: 'Access-Control-Max-Age 预检缓存（秒）',
    simTitle: '浏览器 CORS 与预检判定结果',
    simEyebrow: '按 Fetch 规范实时推演简单请求 / 预检放行结果',
    simPass: '跨域请求放行',
    simFail: '将被浏览器 CORS 拦截',
    preflightYes: '会触发 OPTIONS 预检',
    preflightNo: '简单请求（无需预检）',
    reasonWildcardCreds: '非法组合：携带 Cookie/凭据（credentials: include）时，Allow-Origin 不能为 "*"，必须精确回显 Origin 并加上 Vary: Origin。',
    reasonOriginMismatch: '请求 Origin 与服务端 Access-Control-Allow-Origin 不匹配。',
    reasonMethodDenied: '请求方法未被包含在 Access-Control-Allow-Methods 中。',
    reasonHeaderDenied: '存在非安全列表自定义请求头未被 Access-Control-Allow-Headers 允许。',
    reasonPreflightMethod: (m) => `HTTP 方法 "${m}" 不属于简单请求方法（GET/HEAD/POST），触发预检。`,
    reasonPreflightCt: (ct) => `Content-Type "${ct}" 不属于简单类型（如 application/json 会触发预检）。`,
    reasonPreflightHeader: (h) => `自定义请求头 "${h}" 触发了 OPTIONS 预检。`,
    snippetTitle: '多平台服务端配置代码',
    snippetEyebrow: '直接复制用于生产部署',
  },
  ja: {
    tabCache: 'Cache-Control 設計＆診断',
    tabCors: 'CORS プリフライト診断＆設定生成',
    cacheBuilderTitle: 'Cache-Control ディレクティブ＆プリセット',
    cacheBuilderEyebrow: 'RFC 9111 キャッシュ設計 · ブラウザ＆CDN TTL',
    parsePlaceholder: '既存のヘッダーを貼り付けて解析 (例: public, max-age=60, s-maxage=600)',
    parseBtn: 'ヘッダー解析',
    visibilityLabel: 'キャッシュ公開範囲',
    visNone: '未指定（デフォルト）',
    maxAgeLabel: 'max-age（ブラウザ秒）',
    sMaxAgeLabel: 's-maxage（CDN 秒）',
    swrLabel: 'stale-while-revalidate（秒）',
    sieLabel: 'stale-if-error（秒）',
    headerOutputTitle: '生成ヘッダー＆サーバー設定',
    headerOutputEyebrow: 'RAW HTTP · NGINX · CADDY · EXPRESS · CLOUDFLARE WORKERS',
    auditTitle: 'ディレクティブ競合＆ベストプラクティス診断',
    auditOk: '競合はありません。RFC 9111 に準拠した有効なポリシーです。',
    warnNoStoreMaxAge: 'no-store はキャッシュ自体を禁止するため、max-age / s-maxage との併用は冗長です。',
    warnImmutableNoMaxAge: 'immutable はハッシュ付き URL に対して長い max-age（例: 31536000）と併用してください。',
    warnPrivateSMaxAge: 'private は共有キャッシュを禁止するため、CDN は s-maxage を無視します。',
    warnNoCacheMaxAge: 'no-cache は毎回オリジンへ再検証を行うため、max-age による即時ヒットは発生しません。',
    statBrowserTtl: 'ブラウザ TTL',
    statCdnTtl: 'CDN / Edge TTL',
    statSwr: 'SWR 猶予時間',
    statStore: '保存可否',
    corsReqTitle: 'ブラウザリクエスト条件',
    corsReqEyebrow: 'OPTIONS プリフライト発生条件を判定',
    corsServerTitle: 'サーバー CORS レスポンス設定',
    corsServerEyebrow: 'ACCESS-CONTROL-ALLOW-* ヘッダー',
    reqOrigin: 'リクエスト Origin',
    reqMethod: 'HTTP メソッド',
    reqContentType: 'Content-Type',
    reqHeaders: 'カスタムリクエストヘッダー（カンマ区切り）',
    reqCreds: 'Cookie / 認証情報を送信 (credentials: "include")',
    allowOrigin: 'Access-Control-Allow-Origin (* またはオリジン)',
    allowMethods: 'Access-Control-Allow-Methods',
    allowHeaders: 'Access-Control-Allow-Headers',
    exposeHeaders: 'Access-Control-Expose-Headers',
    allowCreds: 'Access-Control-Allow-Credentials: true',
    preflightMaxAge: 'Access-Control-Max-Age（秒）',
    simTitle: 'CORS ＆ プリフライト判定結果',
    simEyebrow: 'FETCH 仕様に基づくシミュレーション',
    simPass: 'CORS 許可 (PASS)',
    simFail: 'ブラウザによりブロック (FAIL)',
    preflightYes: 'OPTIONS プリフライト発生',
    preflightNo: '単純リクエスト（プリフライトなし）',
    reasonWildcardCreds: '禁止設定: credentials: "include" 有効時に Allow-Origin "*" は使用不可です。具体的な Origin と Vary: Origin を返してください。',
    reasonOriginMismatch: 'リクエスト Origin が Access-Control-Allow-Origin と一致しません。',
    reasonMethodDenied: 'メソッドが Access-Control-Allow-Methods に含まれていません。',
    reasonHeaderDenied: 'カスタムヘッダーが Access-Control-Allow-Headers に許可されていません。',
    reasonPreflightMethod: (m) => `メソッド "${m}" は単純リクエスト対象外のためプリフライトが発生します。`,
    reasonPreflightCt: (ct) => `Content-Type "${ct}" はプリフライトを発生させます。`,
    reasonPreflightHeader: (h) => `カスタムヘッダー "${h}" により OPTIONS プリフライトが発生します。`,
    snippetTitle: 'サーバー設定スニペット',
    snippetEyebrow: 'そのまま本番へコピー可能',
  },
}

export function HttpCacheCorsBuilderTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<ActiveTab>('cache')
  const [snippetTarget, setSnippetTarget] = useState<SnippetTarget>('http')

  // Cache-Control state
  const [cache, setCache] = useState<CacheState>(CACHE_PRESETS[2].state)
  const [rawCacheInput, setRawCacheInput] = useState('')

  // CORS state
  const [reqOrigin, setReqOrigin] = useState('https://app.example.com')
  const [reqMethod, setReqMethod] = useState('POST')
  const [reqContentType, setReqContentType] = useState('application/json')
  const [reqHeaders, setReqHeaders] = useState('Authorization, X-Request-Id')
  const [reqCreds, setReqCreds] = useState(true)

  const [allowOrigin, setAllowOrigin] = useState('https://app.example.com')
  const [allowMethods, setAllowMethods] = useState('GET, POST, PUT, DELETE, OPTIONS')
  const [allowHeaders, setAllowHeaders] = useState('Content-Type, Authorization, X-Request-Id')
  const [exposeHeaders, setExposeHeaders] = useState('X-RateLimit-Remaining')
  const [allowCreds, setAllowCreds] = useState(true)
  const [preflightMaxAge, setPreflightMaxAge] = useState('86400')

  const cacheHeaderValue = useMemo(() => {
    const parts: string[] = []
    if (cache.visibility !== 'none') parts.push(cache.visibility)
    if (cache.noStore) parts.push('no-store')
    if (cache.noCache) parts.push('no-cache')
    if (cache.maxAge.trim() !== '' && Number.isFinite(Number(cache.maxAge))) {
      parts.push(`max-age=${Math.max(0, Math.floor(Number(cache.maxAge)))}`)
    }
    if (cache.sMaxAge.trim() !== '' && Number.isFinite(Number(cache.sMaxAge))) {
      parts.push(`s-maxage=${Math.max(0, Math.floor(Number(cache.sMaxAge)))}`)
    }
    if (cache.swr.trim() !== '' && Number.isFinite(Number(cache.swr))) {
      parts.push(`stale-while-revalidate=${Math.max(0, Math.floor(Number(cache.swr)))}`)
    }
    if (cache.sie.trim() !== '' && Number.isFinite(Number(cache.sie))) {
      parts.push(`stale-if-error=${Math.max(0, Math.floor(Number(cache.sie)))}`)
    }
    if (cache.mustRevalidate) parts.push('must-revalidate')
    if (cache.immutable) parts.push('immutable')
    return parts.join(', ') || 'no-cache'
  }, [cache])

  const cacheWarnings = useMemo(() => {
    const warns: string[] = []
    if (cache.noStore && (cache.maxAge || cache.sMaxAge || cache.swr)) {
      warns.push(copy.warnNoStoreMaxAge)
    }
    if (cache.immutable && (!cache.maxAge || Number(cache.maxAge) < 3600)) {
      warns.push(copy.warnImmutableNoMaxAge)
    }
    if (cache.visibility === 'private' && cache.sMaxAge) {
      warns.push(copy.warnPrivateSMaxAge)
    }
    if (cache.noCache && cache.maxAge && Number(cache.maxAge) > 0) {
      warns.push(copy.warnNoCacheMaxAge)
    }
    return warns
  }, [cache, copy])

  const corsSim = useMemo(() => {
    const preflightReasons: string[] = []
    const methodUpper = reqMethod.trim().toUpperCase()
    if (!SIMPLE_METHODS.has(methodUpper)) {
      preflightReasons.push(copy.reasonPreflightMethod(methodUpper))
    }
    const ctBase = reqContentType.split(';')[0].trim().toLowerCase()
    if (ctBase && !SIMPLE_CONTENT_TYPES.has(ctBase)) {
      preflightReasons.push(copy.reasonPreflightCt(ctBase))
    }
    const customHeaders = reqHeaders
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean)
    const nonSafeHeaders = customHeaders.filter((h) => !SAFELISTED_HEADERS.has(h.toLowerCase()))
    for (const h of nonSafeHeaders) {
      preflightReasons.push(copy.reasonPreflightHeader(h))
    }

    const errors: string[] = []
    const ao = allowOrigin.trim()
    const ro = reqOrigin.trim()
    if (reqCreds) {
      if (ao === '*') {
        errors.push(copy.reasonWildcardCreds)
      } else if (ao !== ro) {
        errors.push(copy.reasonOriginMismatch)
      }
      if (!allowCreds) {
        errors.push('Access-Control-Allow-Credentials must be "true" when credentials: "include" is sent.')
      }
    } else if (ao !== '*' && ao !== ro) {
      errors.push(copy.reasonOriginMismatch)
    }

    if (preflightReasons.length > 0) {
      const allowedM = new Set(
        allowMethods
          .split(',')
          .map((m) => m.trim().toUpperCase())
          .filter(Boolean),
      )
      const methodAllowed =
        SIMPLE_METHODS.has(methodUpper) ||
        allowedM.has(methodUpper) ||
        (!reqCreds && allowedM.has('*'))
      if (!methodAllowed) {
        errors.push(copy.reasonMethodDenied)
      }

      const allowedH = new Set(
        allowHeaders
          .split(',')
          .map((h) => h.trim().toLowerCase())
          .filter(Boolean),
      )
      const neededHeaders = [...nonSafeHeaders.map((h) => h.toLowerCase())]
      if (ctBase && !SIMPLE_CONTENT_TYPES.has(ctBase)) neededHeaders.push('content-type')
      const headerAllowed = (h: string) =>
        allowedH.has(h) || (!reqCreds && allowedH.has('*') && h !== 'authorization')
      if (neededHeaders.some((h) => !headerAllowed(h))) {
        errors.push(copy.reasonHeaderDenied)
      }
    }

    return {
      needsPreflight: preflightReasons.length > 0,
      preflightReasons,
      allowed: errors.length === 0,
      errors,
    }
  }, [
    reqOrigin,
    reqMethod,
    reqContentType,
    reqHeaders,
    reqCreds,
    allowOrigin,
    allowMethods,
    allowHeaders,
    allowCreds,
    copy,
  ])

  const headerPairs = useMemo(() => {
    if (tab === 'cache') {
      return [['Cache-Control', cacheHeaderValue]] as Array<[string, string]>
    }
    const pairs: Array<[string, string]> = [
      ['Access-Control-Allow-Origin', allowOrigin.trim() || '*'],
      ['Access-Control-Allow-Methods', allowMethods.trim()],
      ['Access-Control-Allow-Headers', allowHeaders.trim()],
    ]
    if (exposeHeaders.trim()) {
      pairs.push(['Access-Control-Expose-Headers', exposeHeaders.trim()])
    }
    if (allowCreds) {
      pairs.push(['Access-Control-Allow-Credentials', 'true'])
    }
    if (preflightMaxAge.trim()) {
      pairs.push(['Access-Control-Max-Age', preflightMaxAge.trim()])
    }
    if (allowOrigin.trim() !== '*') {
      pairs.push(['Vary', 'Origin'])
    }
    return pairs.filter(([, v]) => Boolean(v))
  }, [tab, cacheHeaderValue, allowOrigin, allowMethods, allowHeaders, exposeHeaders, allowCreds, preflightMaxAge])

  const formattedSnippet = useMemo(() => {
    if (snippetTarget === 'http') {
      return headerPairs.map(([k, v]) => `${k}: ${v}`).join('\n')
    }
    if (snippetTarget === 'nginx') {
      return headerPairs.map(([k, v]) => `add_header ${k} "${v}" always;`).join('\n')
    }
    if (snippetTarget === 'caddy') {
      return ['header {', ...headerPairs.map(([k, v]) => `  ${k} "${v}"`), '}'].join('\n')
    }
    if (snippetTarget === 'express') {
      const lines = headerPairs.map(([k, v]) => `  res.setHeader('${k}', '${v}')`)
      const optionsLine =
        tab === 'cors' ? `\n  if (req.method === 'OPTIONS') return res.sendStatus(204)` : ''
      return `app.use((req, res, next) => {\n${lines.join('\n')}${optionsLine}\n  next()\n})`
    }
    // Cloudflare Workers
    const obj = headerPairs.map(([k, v]) => `  '${k}': '${v}',`).join('\n')
    return `const headers = new Headers({\n${obj}\n})`
  }, [headerPairs, snippetTarget, tab])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ToolButton
          variant={tab === 'cache' ? 'primary' : 'secondary'}
          onClick={() => setTab('cache')}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>{copy.tabCache}</span>
        </ToolButton>
        <ToolButton
          variant={tab === 'cors' ? 'primary' : 'secondary'}
          onClick={() => setTab('cors')}
        >
          <Globe2 className="h-3.5 w-3.5" />
          <span>{copy.tabCors}</span>
        </ToolButton>
      </div>

      {tab === 'cache' ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={copy.statBrowserTtl}
              value={cache.noStore ? '0s' : formatSecondsHuman(Number(cache.maxAge) || 0)}
            />
            <StatTile
              label={copy.statCdnTtl}
              value={
                cache.noStore || cache.visibility === 'private'
                  ? '0s'
                  : formatSecondsHuman(Number(cache.sMaxAge || cache.maxAge) || 0)
              }
            />
            <StatTile label={copy.statSwr} value={formatSecondsHuman(Number(cache.swr) || 0)} />
            <StatTile label={copy.statStore} value={cache.noStore ? 'NO' : 'YES'} />
          </div>

          <ToolPanel
            title={copy.cacheBuilderTitle}
            eyebrow={copy.cacheBuilderEyebrow}
          >
            <div className="mb-4 flex flex-wrap gap-1.5">
              {CACHE_PRESETS.map((p) => (
                <ToolButton
                  key={p.id}
                  variant="ghost"
                  size="sm"
                  onClick={() => setCache(p.state)}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{p.label}</span>
                </ToolButton>
              ))}
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              <ToolInput
                value={rawCacheInput}
                placeholder={copy.parsePlaceholder}
                onChange={(e) => setRawCacheInput(e.target.value)}
                className="min-w-[240px] flex-1 pt-mono text-xs"
              />
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (rawCacheInput.trim()) setCache(parseCacheHeader(rawCacheInput))
                }}
              >
                {copy.parseBtn}
              </ToolButton>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <ToolField label={copy.visibilityLabel}>
                <ToolSelect
                  value={cache.visibility}
                  onChange={(e) =>
                    setCache((c) => ({
                      ...c,
                      visibility: e.target.value as CacheState['visibility'],
                    }))
                  }
                >
                  <option value="none">{copy.visNone}</option>
                  <option value="public">public</option>
                  <option value="private">private</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.maxAgeLabel}>
                <ToolInput
                  type="number"
                  min={0}
                  value={cache.maxAge}
                  placeholder="60"
                  onChange={(e) => setCache((c) => ({ ...c, maxAge: e.target.value }))}
                />
              </ToolField>
              <ToolField label={copy.sMaxAgeLabel}>
                <ToolInput
                  type="number"
                  min={0}
                  value={cache.sMaxAge}
                  placeholder="600"
                  onChange={(e) => setCache((c) => ({ ...c, sMaxAge: e.target.value }))}
                />
              </ToolField>
              <ToolField label={copy.swrLabel}>
                <ToolInput
                  type="number"
                  min={0}
                  value={cache.swr}
                  placeholder="86400"
                  onChange={(e) => setCache((c) => ({ ...c, swr: e.target.value }))}
                />
              </ToolField>
              <ToolField label={copy.sieLabel}>
                <ToolInput
                  type="number"
                  min={0}
                  value={cache.sie}
                  placeholder="86400"
                  onChange={(e) => setCache((c) => ({ ...c, sie: e.target.value }))}
                />
              </ToolField>
            </div>

            <div className="mt-4 flex flex-wrap gap-5 border-t border-[var(--pt-border-subtle)] pt-4">
              <ToolToggle
                checked={cache.noCache}
                onChange={(v) => setCache((c) => ({ ...c, noCache: v }))}
                label="no-cache"
              />
              <ToolToggle
                checked={cache.noStore}
                onChange={(v) => setCache((c) => ({ ...c, noStore: v }))}
                label="no-store"
              />
              <ToolToggle
                checked={cache.mustRevalidate}
                onChange={(v) => setCache((c) => ({ ...c, mustRevalidate: v }))}
                label="must-revalidate"
              />
              <ToolToggle
                checked={cache.immutable}
                onChange={(v) => setCache((c) => ({ ...c, immutable: v }))}
                label="immutable"
              />
            </div>

            <div className="mt-4 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
              <div className="mb-1.5 text-xs font-bold text-[var(--pt-ink)]">{copy.auditTitle}</div>
              {cacheWarnings.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[var(--pt-success)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{copy.auditOk}</span>
                </div>
              ) : (
                <ul className="space-y-1.5 text-xs text-[var(--pt-danger)]">
                  {cacheWarnings.map((w, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </ToolPanel>
        </>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel title={copy.corsReqTitle} eyebrow={copy.corsReqEyebrow}>
              <div className="space-y-3">
                <ToolField label={copy.reqOrigin}>
                  <ToolInput
                    value={reqOrigin}
                    onChange={(e) => setReqOrigin(e.target.value)}
                    className="pt-mono text-xs"
                  />
                </ToolField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.reqMethod}>
                    <ToolSelect value={reqMethod} onChange={(e) => setReqMethod(e.target.value)}>
                      <option value="GET">GET</option>
                      <option value="HEAD">HEAD</option>
                      <option value="POST">POST</option>
                      <option value="PUT">PUT</option>
                      <option value="PATCH">PATCH</option>
                      <option value="DELETE">DELETE</option>
                    </ToolSelect>
                  </ToolField>
                  <ToolField label={copy.reqContentType}>
                    <ToolSelect
                      value={reqContentType}
                      onChange={(e) => setReqContentType(e.target.value)}
                    >
                      <option value="application/json">application/json</option>
                      <option value="text/plain">text/plain</option>
                      <option value="application/x-www-form-urlencoded">application/x-www-form-urlencoded</option>
                      <option value="multipart/form-data">multipart/form-data</option>
                    </ToolSelect>
                  </ToolField>
                </div>
                <ToolField label={copy.reqHeaders}>
                  <ToolInput
                    value={reqHeaders}
                    onChange={(e) => setReqHeaders(e.target.value)}
                    className="pt-mono text-xs"
                  />
                </ToolField>
                <ToolToggle checked={reqCreds} onChange={setReqCreds} label={copy.reqCreds} />
              </div>
            </ToolPanel>

            <ToolPanel title={copy.corsServerTitle} eyebrow={copy.corsServerEyebrow}>
              <div className="space-y-3">
                <ToolField label={copy.allowOrigin}>
                  <ToolInput
                    value={allowOrigin}
                    onChange={(e) => setAllowOrigin(e.target.value)}
                    className="pt-mono text-xs"
                  />
                </ToolField>
                <ToolField label={copy.allowMethods}>
                  <ToolInput
                    value={allowMethods}
                    onChange={(e) => setAllowMethods(e.target.value)}
                    className="pt-mono text-xs"
                  />
                </ToolField>
                <ToolField label={copy.allowHeaders}>
                  <ToolInput
                    value={allowHeaders}
                    onChange={(e) => setAllowHeaders(e.target.value)}
                    className="pt-mono text-xs"
                  />
                </ToolField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.exposeHeaders}>
                    <ToolInput
                      value={exposeHeaders}
                      onChange={(e) => setExposeHeaders(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <ToolField label={copy.preflightMaxAge}>
                    <ToolInput
                      type="number"
                      min={0}
                      value={preflightMaxAge}
                      onChange={(e) => setPreflightMaxAge(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                </div>
                <ToolToggle checked={allowCreds} onChange={setAllowCreds} label={copy.allowCreds} />
              </div>
            </ToolPanel>
          </div>

          <ToolPanel
            title={copy.simTitle}
            eyebrow={copy.simEyebrow}
            actions={
              <div className="flex flex-wrap gap-2">
                <ToolBadge tone={corsSim.needsPreflight ? 'accent2' : 'neutral'}>
                  {corsSim.needsPreflight ? copy.preflightYes : copy.preflightNo}
                </ToolBadge>
                <ToolBadge tone={corsSim.allowed ? 'success' : 'danger'}>
                  {corsSim.allowed ? copy.simPass : copy.simFail}
                </ToolBadge>
              </div>
            }
          >
            <div className="space-y-2.5 text-xs">
              {corsSim.preflightReasons.length > 0 && (
                <div className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                  <ul className="space-y-1 text-[var(--pt-ink-soft)]">
                    {corsSim.preflightReasons.map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {corsSim.errors.length > 0 ? (
                <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] p-3 text-[var(--pt-danger)]">
                  <ul className="space-y-1.5">
                    {corsSim.errors.map((err, i) => (
                      <li key={i} className="flex items-start gap-2 font-medium">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{err}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-[var(--pt-success)] bg-[var(--pt-surface-alt)] p-3 font-medium text-[var(--pt-success)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{copy.simPass}</span>
                </div>
              )}
            </div>
          </ToolPanel>
        </>
      )}

      <ToolPanel
        title={tab === 'cache' ? copy.headerOutputTitle : copy.snippetTitle}
        eyebrow={tab === 'cache' ? copy.headerOutputEyebrow : copy.snippetEyebrow}
        actions={
          <div className="flex flex-wrap gap-1">
            {(['http', 'nginx', 'caddy', 'express', 'workers'] as SnippetTarget[]).map((t) => (
              <ToolButton
                key={t}
                variant={snippetTarget === t ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setSnippetTarget(t)}
              >
                {t.toUpperCase()}
              </ToolButton>
            ))}
          </div>
        }
      >
        <CodeOutput value={formattedSnippet} />
      </ToolPanel>
    </div>
  )
}
