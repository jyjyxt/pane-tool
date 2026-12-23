import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Lock,
  ShieldAlert,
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
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface AuditFinding {
  severity: 'error' | 'warn' | 'pass'
  code: string
  message: string
}

interface ParsedCookie {
  name: string
  value: string
  path?: string
  domain?: string
  maxAge?: string
  expires?: string
  sameSite?: string
  priority?: string
  httpOnly: boolean
  secure: boolean
  partitioned: boolean
  byteSize: number
  findings: AuditFinding[]
  grade: 'A+' | 'A' | 'B' | 'C' | 'F'
}

const SAMPLE_HEADERS = `Set-Cookie: __Host-session=eyJhbGciOiJFUzI1NiJ9.token; Path=/; Max-Age=86400; Secure; HttpOnly; SameSite=Lax
Set-Cookie: prefs_theme=dark; Domain=example.com; Path=/; SameSite=None
Set-Cookie: legacy_id=9821734; Path=/admin; Expires=Wed, 21 Oct 2015 07:28:00 GMT`

const COPY: Record<
  LocaleId,
  {
    tabBuilder: string
    tabAuditor: string
    eyebrowBuild: string
    titleBuild: string
    eyebrowOutput: string
    titleOutput: string
    eyebrowAudit: string
    titleAudit: string
    nameLabel: string
    valueLabel: string
    pathLabel: string
    domainLabel: string
    maxAgeLabel: string
    sameSiteLabel: string
    priorityLabel: string
    httpOnlyLabel: string
    secureLabel: string
    partitionedLabel: string
    presetSession: string
    presetCrossSite: string
    presetHostPrefix: string
    statGrade: string
    statBytes: string
    statFlags: string
    statLifetime: string
    rawHeaderLabel: string
    expressLabel: string
    nextjsLabel: string
    nginxLabel: string
    auditInputLabel: string
    auditInputHint: string
    loadSamples: string
    findingsTitle: string
    sessionCookie: string
  }
> = {
  en: {
    tabBuilder: 'Set-Cookie Builder',
    tabAuditor: 'Header Parser & Security Auditor',
    eyebrowBuild: 'Visual Cookie Directive Builder',
    titleBuild: 'Attributes, Prefixes & Security Flags',
    eyebrowOutput: 'Generated Header & Framework Snippets',
    titleOutput: 'Set-Cookie Header, Express, Next.js & Nginx',
    eyebrowAudit: 'Raw Set-Cookie Security Linter',
    titleAudit: 'Parse & Audit Set-Cookie Headers',
    nameLabel: 'Cookie Name',
    valueLabel: 'Cookie Value',
    pathLabel: 'Path',
    domainLabel: 'Domain (omit for host-only)',
    maxAgeLabel: 'Max-Age (seconds, empty = session)',
    sameSiteLabel: 'SameSite Policy',
    priorityLabel: 'Priority Hint',
    httpOnlyLabel: 'HttpOnly (blocks document.cookie)',
    secureLabel: 'Secure (HTTPS only)',
    partitionedLabel: 'Partitioned (CHIPS)',
    presetSession: 'Hardened Session',
    presetCrossSite: 'Cross-Site Embed',
    presetHostPrefix: '__Host- Strict',
    statGrade: 'Security Grade',
    statBytes: 'Cookie Size',
    statFlags: 'Active Directives',
    statLifetime: 'Lifetime',
    rawHeaderLabel: 'HTTP Set-Cookie Header',
    expressLabel: 'Express / Node.js',
    nextjsLabel: 'Next.js App Router',
    nginxLabel: 'Nginx add_header',
    auditInputLabel: 'Paste one or more Set-Cookie header lines',
    auditInputHint: 'With or without leading "Set-Cookie:" prefix',
    loadSamples: 'Load Audit Samples',
    findingsTitle: 'RFC 6265bis & Security Findings',
    sessionCookie: 'Session',
  },
  'zh-CN': {
    tabBuilder: 'Set-Cookie 可视化构建',
    tabAuditor: '响应头解析与安全审计',
    eyebrowBuild: 'Cookie 属性可视化配置',
    titleBuild: '安全标志、前缀规范与作用域',
    eyebrowOutput: '响应头与主流框架代码',
    titleOutput: 'Set-Cookie、Express、Next.js 与 Nginx',
    eyebrowAudit: '原始 Set-Cookie 安全体检',
    titleAudit: '批量解析与审计 Set-Cookie 响应头',
    nameLabel: 'Cookie 名称',
    valueLabel: 'Cookie 值',
    pathLabel: '路径 Path',
    domainLabel: '作用域 Domain（留空为仅当前主机）',
    maxAgeLabel: '有效期 Max-Age（秒，留空为会话级）',
    sameSiteLabel: 'SameSite 跨站策略',
    priorityLabel: '浏览器优先级 Priority',
    httpOnlyLabel: 'HttpOnly（禁止前端 JS 读取）',
    secureLabel: 'Secure（仅限 HTTPS 传输）',
    partitionedLabel: 'Partitioned（CHIPS 独立分区）',
    presetSession: '高安全登录态',
    presetCrossSite: '跨站嵌入 (CHIPS)',
    presetHostPrefix: '__Host- 严格前缀',
    statGrade: '安全评级',
    statBytes: '字节大小',
    statFlags: '启用指令数',
    statLifetime: '生命周期',
    rawHeaderLabel: '标准 HTTP Set-Cookie 响应头',
    expressLabel: 'Express / Node.js 代码',
    nextjsLabel: 'Next.js App Router 代码',
    nginxLabel: 'Nginx 配置片段',
    auditInputLabel: '粘贴一条或多条 Set-Cookie 响应头',
    auditInputHint: '可带或不带开头的 "Set-Cookie:" 前缀，每行一条',
    loadSamples: '加载审计示例',
    findingsTitle: 'RFC 6265bis 规范与安全诊断',
    sessionCookie: '会话级',
  },
  ja: {
    tabBuilder: 'Set-Cookie ビルダー',
    tabAuditor: 'ヘッダー解析＆セキュリティ監査',
    eyebrowBuild: 'ビジュアル Cookie 属性設計',
    titleBuild: '属性・プレフィックス＆セキュリティフラグ',
    eyebrowOutput: '生成ヘッダー＆フレームワークコード',
    titleOutput: 'Set-Cookie・Express・Next.js・Nginx',
    eyebrowAudit: '生 Set-Cookie セキュリティ検査',
    titleAudit: 'Set-Cookie ヘッダー一括解析＆監査',
    nameLabel: 'Cookie 名',
    valueLabel: 'Cookie 値',
    pathLabel: 'Path 属性',
    domainLabel: 'Domain（空欄でホスト限定）',
    maxAgeLabel: 'Max-Age（秒・空欄でセッション）',
    sameSiteLabel: 'SameSite ポリシー',
    priorityLabel: 'Priority ヒント',
    httpOnlyLabel: 'HttpOnly (JS 参照を遮断)',
    secureLabel: 'Secure (HTTPS 限定)',
    partitionedLabel: 'Partitioned (CHIPS)',
    presetSession: '堅牢セッション',
    presetCrossSite: 'クロスサイト埋込',
    presetHostPrefix: '__Host- 厳格設定',
    statGrade: '安全ランク',
    statBytes: 'バイトサイズ',
    statFlags: '属性数',
    statLifetime: '有効期限',
    rawHeaderLabel: 'HTTP Set-Cookie ヘッダー',
    expressLabel: 'Express / Node.js',
    nextjsLabel: 'Next.js App Router',
    nginxLabel: 'Nginx add_header',
    auditInputLabel: 'Set-Cookie ヘッダー行を貼り付け（複数行可）',
    auditInputHint: '先頭の "Set-Cookie:" はあってもなくても解析できます',
    loadSamples: '監査サンプル読込',
    findingsTitle: 'RFC 6265bis ＆ セキュリティ診断結果',
    sessionCookie: 'セッション',
  },
}

const COOKIE_TOKEN_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/
const ILLEGAL_HEADER_CHARS_RE = /[;\r\n]/

function parseIntegerMaxAge(raw: string | undefined): number | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!/^-?\d+$/.test(trimmed)) return null
  const num = Number(trimmed)
  return Number.isSafeInteger(num) ? num : null
}

function auditCookieObject(
  c: Omit<ParsedCookie, 'findings' | 'grade'>,
  extraIssues: Array<{ finding: AuditFinding; penalty: number }> = [],
): ParsedCookie {
  const findings: AuditFinding[] = []
  let score = 100

  for (const issue of extraIssues) {
    findings.push(issue.finding)
    score -= issue.penalty
  }

  if (!c.secure) {
    findings.push({
      severity: 'warn',
      code: 'NO_SECURE',
      message: 'Missing Secure flag — cookie can be transmitted over plaintext HTTP.',
    })
    score -= 20
  }
  if (!c.httpOnly) {
    findings.push({
      severity: 'warn',
      code: 'NO_HTTPONLY',
      message: 'Missing HttpOnly flag — readable by JavaScript (XSS exposure if session token).',
    })
    score -= 15
  }
  const sameSiteLower = c.sameSite?.toLowerCase()
  if (!sameSiteLower) {
    findings.push({
      severity: 'warn',
      code: 'NO_SAMESITE',
      message: 'No explicit SameSite attribute — browsers default to Lax, but explicit Lax/Strict is recommended.',
    })
    score -= 10
  } else if (sameSiteLower !== 'strict' && sameSiteLower !== 'lax' && sameSiteLower !== 'none') {
    findings.push({
      severity: 'error',
      code: 'INVALID_SAMESITE',
      message: `Invalid SameSite value "${c.sameSite}" — must be Strict, Lax, or None.`,
    })
    score -= 25
  } else if (sameSiteLower === 'none' && !c.secure) {
    findings.push({
      severity: 'error',
      code: 'SAMESITE_NONE_INSECURE',
      message: 'SameSite=None requires the Secure attribute; modern browsers will reject this cookie.',
    })
    score -= 40
  }
  if (c.partitioned && !c.secure) {
    findings.push({
      severity: 'error',
      code: 'PARTITIONED_INSECURE',
      message: 'Partitioned (CHIPS) requires Secure.',
    })
    score -= 35
  }
  if (c.maxAge !== undefined && parseIntegerMaxAge(c.maxAge) === null) {
    findings.push({
      severity: 'error',
      code: 'INVALID_MAX_AGE',
      message: `Invalid Max-Age value "${c.maxAge}" — must be a finite integer in seconds.`,
    })
    score -= 25
  }
  const lowerName = c.name.toLowerCase()
  if (lowerName.startsWith('__host-')) {
    if (!c.secure || c.domain || c.path !== '/') {
      findings.push({
        severity: 'error',
        code: 'HOST_PREFIX_VIOLATION',
        message: '__Host- prefix requires Secure, Path=/, and NO Domain attribute.',
      })
      score -= 40
    } else {
      findings.push({
        severity: 'pass',
        code: 'HOST_PREFIX_OK',
        message: '__Host- prefix contract satisfied (host-locked, Path=/, Secure).',
      })
    }
  } else if (lowerName.startsWith('__secure-') && !c.secure) {
    findings.push({
      severity: 'error',
      code: 'SECURE_PREFIX_VIOLATION',
      message: '__Secure- prefix requires the Secure attribute.',
    })
    score -= 40
  }
  if (c.byteSize > 4096) {
    findings.push({
      severity: 'error',
      code: 'SIZE_OVERFLOW',
      message: `Cookie size (${c.byteSize} B) exceeds RFC 6265 4096-byte browser limit.`,
    })
    score -= 35
  }
  if (c.expires) {
    const parsedTime = Date.parse(c.expires)
    if (!Number.isNaN(parsedTime) && parsedTime < Date.now()) {
      findings.push({
        severity: 'warn',
        code: 'EXPIRED_DATE',
        message: 'Expires timestamp is in the past — browsers will immediately delete this cookie.',
      })
    }
  }
  if (findings.every((f) => f.severity === 'pass')) {
    findings.push({
      severity: 'pass',
      code: 'HARDENED',
      message: 'All core cookie security attributes (Secure, HttpOnly, SameSite, size) pass.',
    })
  }

  const grade: ParsedCookie['grade'] =
    score >= 95 ? 'A+' : score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : 'F'
  return { ...c, findings, grade }
}

function parseSetCookieLine(rawLine: string): ParsedCookie | null {
  const clean = rawLine.trim().replace(/^set-cookie\s*:\s*/i, '')
  if (!clean) return null
  const parts = clean.split(';').map((p) => p.trim()).filter(Boolean)
  if (parts.length === 0) return null
  const eqIdx = parts[0].indexOf('=')
  const name = eqIdx >= 0 ? parts[0].slice(0, eqIdx).trim() : parts[0]
  const value = eqIdx >= 0 ? parts[0].slice(eqIdx + 1).trim() : ''

  let path: string | undefined
  let domain: string | undefined
  let maxAge: string | undefined
  let expires: string | undefined
  let sameSite: string | undefined
  let priority: string | undefined
  let httpOnly = false
  let secure = false
  let partitioned = false

  for (const attr of parts.slice(1)) {
    const idx = attr.indexOf('=')
    const k = (idx >= 0 ? attr.slice(0, idx) : attr).trim().toLowerCase()
    const v = idx >= 0 ? attr.slice(idx + 1).trim() : ''
    if (k === 'path') path = v
    else if (k === 'domain') domain = v
    else if (k === 'max-age') maxAge = v
    else if (k === 'expires') expires = v
    else if (k === 'samesite') sameSite = v
    else if (k === 'priority') priority = v
    else if (k === 'httponly') httpOnly = true
    else if (k === 'secure') secure = true
    else if (k === 'partitioned') partitioned = true
  }

  const byteSize = new TextEncoder().encode(`${name}=${value}`).length
  return auditCookieObject({
    name,
    value,
    path,
    domain,
    maxAge,
    expires,
    sameSite,
    priority,
    httpOnly,
    secure,
    partitioned,
    byteSize,
  })
}

export function HttpCookieHeaderLabTool() {
  const t = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<'builder' | 'auditor'>('builder')

  // Builder state
  const [name, setName] = useState('__Host-session')
  const [value, setValue] = useState('sess_01J9xK82mPqR7vWz')
  const [path, setPath] = useState('/')
  const [domain, setDomain] = useState('')
  const [maxAge, setMaxAge] = useState('604800')
  const [sameSite, setSameSite] = useState<'Strict' | 'Lax' | 'None' | ''>('Lax')
  const [priority, setPriority] = useState<'' | 'Low' | 'Medium' | 'High'>('High')
  const [httpOnly, setHttpOnly] = useState(true)
  const [secure, setSecure] = useState(true)
  const [partitioned, setPartitioned] = useState(false)

  // Auditor state
  const [rawHeaders, setRawHeaders] = useState('')

  const normalizedName = name.trim() || 'cookie'
  const trimmedPath = path.trim()
  const trimmedDomain = domain.trim()
  const trimmedMaxAge = maxAge.trim()
  const validMaxAge = parseIntegerMaxAge(trimmedMaxAge)

  const builtHeader = useMemo(() => {
    const sanitizePart = (s: string) => s.replace(/[\r\n]/g, '')
    const parts = [`${sanitizePart(normalizedName)}=${sanitizePart(value)}`]
    if (trimmedPath) parts.push(`Path=${sanitizePart(trimmedPath)}`)
    if (trimmedDomain) parts.push(`Domain=${sanitizePart(trimmedDomain)}`)
    if (validMaxAge !== null) parts.push(`Max-Age=${validMaxAge}`)
    if (httpOnly) parts.push('HttpOnly')
    if (secure) parts.push('Secure')
    if (sameSite) parts.push(`SameSite=${sameSite}`)
    if (partitioned) parts.push('Partitioned')
    if (priority) parts.push(`Priority=${priority}`)
    return `Set-Cookie: ${parts.join('; ')}`
  }, [
    normalizedName,
    value,
    trimmedPath,
    trimmedDomain,
    validMaxAge,
    httpOnly,
    secure,
    sameSite,
    partitioned,
    priority,
  ])

  const builderAudit = useMemo(() => {
    const extraIssues: Array<{ finding: AuditFinding; penalty: number }> = []
    if (!COOKIE_TOKEN_RE.test(normalizedName)) {
      extraIssues.push({
        finding: {
          severity: 'error',
          code: 'INVALID_COOKIE_NAME',
          message:
            'Cookie name contains illegal RFC 6265 characters (such as ";", "=", whitespace, or CR/LF).',
        },
        penalty: 40,
      })
    }
    if (ILLEGAL_HEADER_CHARS_RE.test(value)) {
      extraIssues.push({
        finding: {
          severity: 'error',
          code: 'ILLEGAL_VALUE_CHARS',
          message:
            'Cookie value contains illegal characters (";", CR, or LF) that break Set-Cookie directive boundaries.',
        },
        penalty: 40,
      })
    }
    if (ILLEGAL_HEADER_CHARS_RE.test(trimmedPath) || ILLEGAL_HEADER_CHARS_RE.test(trimmedDomain)) {
      extraIssues.push({
        finding: {
          severity: 'error',
          code: 'ILLEGAL_ATTR_CHARS',
          message: 'Path or Domain contains illegal characters (";", CR, or LF).',
        },
        penalty: 40,
      })
    }
    const byteSize = new TextEncoder().encode(`${normalizedName}=${value}`).length
    return auditCookieObject(
      {
        name: normalizedName,
        value,
        path: trimmedPath || undefined,
        domain: trimmedDomain || undefined,
        maxAge: trimmedMaxAge || undefined,
        sameSite: sameSite || undefined,
        priority: priority || undefined,
        httpOnly,
        secure,
        partitioned,
        byteSize,
      },
      extraIssues,
    )
  }, [
    normalizedName,
    value,
    trimmedPath,
    trimmedDomain,
    trimmedMaxAge,
    sameSite,
    priority,
    httpOnly,
    secure,
    partitioned,
  ])

  const expressSnippet = useMemo(() => {
    const opts: string[] = []
    if (trimmedPath) opts.push(`  path: ${JSON.stringify(trimmedPath)},`)
    if (trimmedDomain) opts.push(`  domain: ${JSON.stringify(trimmedDomain)},`)
    if (validMaxAge !== null) {
      const ms = validMaxAge * 1000
      if (Number.isFinite(ms)) opts.push(`  maxAge: ${ms},`)
    }
    opts.push(`  httpOnly: ${httpOnly},`)
    opts.push(`  secure: ${secure},`)
    if (sameSite) opts.push(`  sameSite: ${JSON.stringify(sameSite.toLowerCase())},`)
    if (partitioned) opts.push(`  partitioned: true,`)
    return `res.cookie(${JSON.stringify(normalizedName)}, ${JSON.stringify(value)}, {\n${opts.join('\n')}\n});`
  }, [normalizedName, value, trimmedPath, trimmedDomain, validMaxAge, httpOnly, secure, sameSite, partitioned])

  const nextjsSnippet = useMemo(() => {
    const opts: string[] = []
    if (trimmedPath) opts.push(`  path: ${JSON.stringify(trimmedPath)},`)
    if (trimmedDomain) opts.push(`  domain: ${JSON.stringify(trimmedDomain)},`)
    if (validMaxAge !== null) opts.push(`  maxAge: ${validMaxAge},`)
    opts.push(`  httpOnly: ${httpOnly},`)
    opts.push(`  secure: ${secure},`)
    if (sameSite) opts.push(`  sameSite: ${JSON.stringify(sameSite.toLowerCase())},`)
    if (partitioned) opts.push(`  partitioned: true,`)
    return `const cookieStore = await cookies();\ncookieStore.set(${JSON.stringify(normalizedName)}, ${JSON.stringify(value)}, {\n${opts.join('\n')}\n});`
  }, [normalizedName, value, trimmedPath, trimmedDomain, validMaxAge, httpOnly, secure, sameSite, partitioned])

  const nginxSnippet = useMemo(() => {
    const valOnly = builtHeader
      .replace(/^Set-Cookie:\s*/, '')
      .replaceAll('\\', '\\\\')
      .replaceAll('"', '\\"')
    return `add_header Set-Cookie "${valOnly}" always;`
  }, [builtHeader])

  const auditedList = useMemo(() => {
    return rawHeaders
      .split(/\r?\n/)
      .map((line) => parseSetCookieLine(line))
      .filter((x): x is ParsedCookie => x !== null)
  }, [rawHeaders])

  const lifetimeDisplay = useMemo(() => {
    if (validMaxAge === null) return t.sessionCookie
    if (validMaxAge >= 86400) return `${(validMaxAge / 86400).toFixed(1)}d`
    if (validMaxAge >= 3600) return `${(validMaxAge / 3600).toFixed(1)}h`
    return `${validMaxAge}s`
  }, [validMaxAge, t.sessionCookie])

  const gradeTone = (g: ParsedCookie['grade']) =>
    g === 'A+' || g === 'A' ? 'success' : g === 'B' ? 'accent2' : 'danger'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ToolButton
          variant={tab === 'builder' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('builder')}
        >
          <Lock className="h-3.5 w-3.5" />
          <span>{t.tabBuilder}</span>
        </ToolButton>
        <ToolButton
          variant={tab === 'auditor' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('auditor')}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>{t.tabAuditor}</span>
        </ToolButton>
      </div>

      {tab === 'builder' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label={t.statGrade} value={builderAudit.grade} />
            <StatTile label={t.statBytes} value={`${builderAudit.byteSize} B`} sub="/ 4096 B max" />
            <StatTile
              label={t.statFlags}
              value={
                [httpOnly, secure, Boolean(sameSite), partitioned, Boolean(priority)].filter(Boolean)
                  .length
              }
            />
            <StatTile label={t.statLifetime} value={lifetimeDisplay} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel
              eyebrow={t.eyebrowBuild}
              title={t.titleBuild}
              actions={
                <div className="flex flex-wrap gap-1.5">
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setName('__Host-session')
                      setPath('/')
                      setDomain('')
                      setMaxAge('604800')
                      setHttpOnly(true)
                      setSecure(true)
                      setSameSite('Lax')
                      setPartitioned(false)
                    }}
                  >
                    {t.presetHostPrefix}
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setName('embed_state')
                      setPath('/')
                      setDomain('')
                      setMaxAge('86400')
                      setHttpOnly(true)
                      setSecure(true)
                      setSameSite('None')
                      setPartitioned(true)
                    }}
                  >
                    {t.presetCrossSite}
                  </ToolButton>
                </div>
              }
            >
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={t.nameLabel}>
                    <ToolInput
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <ToolField label={t.valueLabel}>
                    <ToolInput
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <ToolField label={t.pathLabel}>
                    <ToolInput
                      value={path}
                      onChange={(e) => setPath(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <ToolField label={t.domainLabel}>
                    <ToolInput
                      value={domain}
                      onChange={(e) => setDomain(e.target.value)}
                      placeholder="example.com"
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <ToolField label={t.maxAgeLabel}>
                    <ToolInput
                      value={maxAge}
                      onChange={(e) => setMaxAge(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={t.sameSiteLabel}>
                    <ToolSelect
                      value={sameSite}
                      onChange={(e) => setSameSite(e.target.value as 'Strict' | 'Lax' | 'None' | '')}
                    >
                      <option value="Strict">Strict</option>
                      <option value="Lax">Lax</option>
                      <option value="None">None (requires Secure)</option>
                      <option value="">(Omit)</option>
                    </ToolSelect>
                  </ToolField>
                  <ToolField label={t.priorityLabel}>
                    <ToolSelect
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as '' | 'Low' | 'Medium' | 'High')}
                    >
                      <option value="">(Default)</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </ToolSelect>
                  </ToolField>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <ToolToggle checked={httpOnly} onChange={setHttpOnly} label={t.httpOnlyLabel} />
                  <ToolToggle checked={secure} onChange={setSecure} label={t.secureLabel} />
                  <ToolToggle
                    checked={partitioned}
                    onChange={setPartitioned}
                    label={t.partitionedLabel}
                  />
                </div>

                <div className="space-y-1.5 pt-2">
                  <div className="pt-label">{t.findingsTitle}</div>
                  {builderAudit.findings.map((f) => (
                    <div
                      key={f.code}
                      className="flex items-start gap-2 rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
                    >
                      {f.severity === 'pass' ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-success)]" />
                      ) : (
                        <AlertTriangle
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            f.severity === 'error'
                              ? 'text-[var(--pt-danger)]'
                              : 'text-[var(--pt-accent)]'
                          }`}
                        />
                      )}
                      <span className="text-[var(--pt-ink)]">{f.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            </ToolPanel>

            <ToolPanel
              eyebrow={t.eyebrowOutput}
              title={t.titleOutput}
              actions={<CopyButton value={builtHeader} />}
            >
              <div className="space-y-3">
                <ToolField label={t.rawHeaderLabel}>
                  <CodeOutput value={builtHeader} />
                </ToolField>
                <ToolField
                  label={t.expressLabel}
                  actions={<Code2 className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />}
                >
                  <CodeOutput value={expressSnippet} />
                </ToolField>
                <ToolField label={t.nextjsLabel}>
                  <CodeOutput value={nextjsSnippet} />
                </ToolField>
                <ToolField label={t.nginxLabel}>
                  <CodeOutput value={nginxSnippet} />
                </ToolField>
              </div>
            </ToolPanel>
          </div>
        </div>
      )}

      {tab === 'auditor' && (
        <div className="space-y-4">
          <ToolPanel
            eyebrow={t.eyebrowAudit}
            title={t.titleAudit}
            actions={
              <ToolButton variant="ghost" size="sm" onClick={() => setRawHeaders(SAMPLE_HEADERS)}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.loadSamples}</span>
              </ToolButton>
            }
          >
            <ToolField label={t.auditInputLabel} hint={t.auditInputHint}>
              <ToolTextarea
                rows={5}
                value={rawHeaders}
                onChange={(e) => setRawHeaders(e.target.value)}
                placeholder={SAMPLE_HEADERS}
                className="pt-mono text-xs"
              />
            </ToolField>
          </ToolPanel>

          <div className="grid gap-4 md:grid-cols-2">
            {auditedList.map((cookie, idx) => (
              <ToolPanel
                key={`${cookie.name}-${idx}`}
                eyebrow={`${cookie.byteSize} B`}
                title={cookie.name}
                actions={<ToolBadge tone={gradeTone(cookie.grade)}>Grade {cookie.grade}</ToolBadge>}
              >
                <div className="space-y-2.5 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    <ToolBadge tone={cookie.secure ? 'success' : 'danger'}>
                      Secure: {cookie.secure ? 'Yes' : 'No'}
                    </ToolBadge>
                    <ToolBadge tone={cookie.httpOnly ? 'success' : 'neutral'}>
                      HttpOnly: {cookie.httpOnly ? 'Yes' : 'No'}
                    </ToolBadge>
                    <ToolBadge tone="accent2">SameSite: {cookie.sameSite || 'Unset'}</ToolBadge>
                    {cookie.partitioned && <ToolBadge tone="accent">Partitioned</ToolBadge>}
                  </div>

                  <div className="pt-mono text-xs text-[var(--pt-ink-soft)]">
                    Path: {cookie.path || '(default)'} · Domain: {cookie.domain || '(host-only)'} ·
                    Max-Age: {cookie.maxAge || '—'}
                  </div>

                  <div className="space-y-1.5">
                    {cookie.findings.map((f) => (
                      <div
                        key={f.code}
                        className="flex items-start gap-2 rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5"
                      >
                        {f.severity === 'pass' ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pt-success)]" />
                        ) : (
                          <AlertTriangle
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              f.severity === 'error'
                                ? 'text-[var(--pt-danger)]'
                                : 'text-[var(--pt-accent)]'
                            }`}
                          />
                        )}
                        <span className="text-[var(--pt-ink)]">{f.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </ToolPanel>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
