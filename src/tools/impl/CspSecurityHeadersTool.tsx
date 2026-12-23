import { AlertTriangle, CheckCircle2, Plus, ShieldAlert, ShieldCheck, X } from 'lucide-react'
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

type ExportTarget = 'http' | 'nginx' | 'caddy' | 'apache' | 'vercel' | 'netlify' | 'meta'

const DIRECTIVES = [
  'default-src',
  'script-src',
  'style-src',
  'img-src',
  'font-src',
  'connect-src',
  'media-src',
  'frame-src',
  'frame-ancestors',
  'object-src',
  'base-uri',
  'form-action',
  'worker-src',
] as const

type DirectiveName = (typeof DIRECTIVES)[number]

const QUICK_TOKENS = [
  "'self'",
  "'none'",
  "'strict-dynamic'",
  "'unsafe-inline'",
  "'unsafe-eval'",
  'https:',
  'data:',
  'blob:',
  'wss:',
] as const

interface SecurityConfig {
  directives: Record<DirectiveName, string[]>
  upgradeInsecure: boolean
  reportOnly: boolean
  hsts: boolean
  hstsMaxAge: number
  hstsPreload: boolean
  noSniff: boolean
  referrerPolicy: string
  frameOptions: string
  coop: string
  permissionsPolicy: string
}

const PRESETS: Record<string, { label: string; config: SecurityConfig }> = {
  strictSpa: {
    label: 'Strict SPA',
    config: {
      directives: {
        'default-src': ["'none'"],
        'script-src': ["'self'"],
        'style-src': ["'self'"],
        'img-src': ["'self'", 'data:', 'blob:'],
        'font-src': ["'self'"],
        'connect-src': ["'self'", 'https:'],
        'media-src': ["'self'"],
        'frame-src': ["'none'"],
        'frame-ancestors': ["'none'"],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'worker-src': ["'self'", 'blob:'],
      },
      upgradeInsecure: true,
      reportOnly: false,
      hsts: true,
      hstsMaxAge: 63072000,
      hstsPreload: true,
      noSniff: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
      frameOptions: 'DENY',
      coop: 'same-origin',
      permissionsPolicy: 'camera=(), microphone=(), geolocation=()',
    },
  },
  modernApp: {
    label: 'React / Vite + CDN',
    config: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'img-src': ["'self'", 'data:', 'blob:', 'https:'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'connect-src': ["'self'", 'https:', 'wss:'],
        'media-src': ["'self'", 'blob:'],
        'frame-src': ["'self'"],
        'frame-ancestors': ["'self'"],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'worker-src': ["'self'", 'blob:'],
      },
      upgradeInsecure: true,
      reportOnly: false,
      hsts: true,
      hstsMaxAge: 31536000,
      hstsPreload: false,
      noSniff: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
      frameOptions: 'SAMEORIGIN',
      coop: 'same-origin-allow-popups',
      permissionsPolicy: 'camera=(), microphone=(), geolocation=()',
    },
  },
  staticDocs: {
    label: 'Static Docs / Blog',
    config: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'https:'],
        'font-src': ["'self'", 'data:'],
        'connect-src': ["'self'"],
        'media-src': [],
        'frame-src': [],
        'frame-ancestors': ["'none'"],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'worker-src': [],
      },
      upgradeInsecure: true,
      reportOnly: false,
      hsts: true,
      hstsMaxAge: 31536000,
      hstsPreload: false,
      noSniff: true,
      referrerPolicy: 'no-referrer-when-downgrade',
      frameOptions: 'DENY',
      coop: 'same-origin',
      permissionsPolicy: 'geolocation=(), microphone=(), camera=()',
    },
  },
}

interface AuditFinding {
  severity: 'pass' | 'warn' | 'fail'
  code: string
  detail: string
}

const CSP_KEYWORDS = new Set([
  "'self'",
  "'none'",
  "'unsafe-inline'",
  "'unsafe-eval'",
  "'strict-dynamic'",
  "'unsafe-hashes'",
  "'report-sample'",
  "'wasm-unsafe-eval'",
  "'unsafe-allow-redirects'",
])

const META_UNSUPPORTED_DIRECTIVES = new Set(['frame-ancestors', 'report-uri', 'sandbox'])

function normalizeCspToken(tok: string): string {
  const lower = tok.toLowerCase()
  if (CSP_KEYWORDS.has(lower)) return lower
  const hashOrNonce = tok.match(/^'(nonce|sha256|sha384|sha512)-([^']+)'$/i)
  if (hashOrNonce) {
    return `'${hashOrNonce[1].toLowerCase()}-${hashOrNonce[2]}'`
  }
  return tok
}

function escapeDoubleQuoted(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

function parseCspString(raw: string): {
  directives: Record<DirectiveName, string[]>
  upgradeInsecure: boolean
  reportOnly?: boolean
} {
  const directives = Object.fromEntries(DIRECTIVES.map((d) => [d, [] as string[]])) as Record<
    DirectiveName,
    string[]
  >
  let upgradeInsecure = false
  const trimmed = raw.trim()
  const headerMatch = trimmed.match(/^Content-Security-Policy(-Report-Only)?\s*:\s*/i)
  const reportOnly = headerMatch ? Boolean(headerMatch[1]) : undefined
  const cleaned = headerMatch ? trimmed.slice(headerMatch[0].length).trim() : trimmed
  const seen = new Set<string>()
  for (const part of cleaned.split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean)
    if (!tokens.length) continue
    const name = tokens[0].toLowerCase()
    if (seen.has(name)) continue
    seen.add(name)
    if (name === 'upgrade-insecure-requests') {
      upgradeInsecure = true
    } else if ((DIRECTIVES as readonly string[]).includes(name)) {
      directives[name as DirectiveName] = tokens.slice(1).map(normalizeCspToken)
    }
  }
  return { directives, upgradeInsecure, reportOnly }
}

function buildCspValue(cfg: SecurityConfig): string {
  const parts: string[] = []
  for (const d of DIRECTIVES) {
    const vals = cfg.directives[d]
    if (vals && vals.length > 0) {
      parts.push(`${d} ${vals.join(' ')}`)
    }
  }
  if (cfg.upgradeInsecure) parts.push('upgrade-insecure-requests')
  return parts.join('; ')
}

function buildHeadersList(cfg: SecurityConfig): Array<{ name: string; value: string }> {
  const headers: Array<{ name: string; value: string }> = []
  const csp = buildCspValue(cfg)
  if (csp) {
    headers.push({
      name: cfg.reportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy',
      value: csp,
    })
  }
  if (cfg.hsts) {
    headers.push({
      name: 'Strict-Transport-Security',
      value: `max-age=${cfg.hstsMaxAge}; includeSubDomains${cfg.hstsPreload ? '; preload' : ''}`,
    })
  }
  if (cfg.noSniff) {
    headers.push({ name: 'X-Content-Type-Options', value: 'nosniff' })
  }
  if (cfg.frameOptions && cfg.frameOptions !== 'OFF') {
    headers.push({ name: 'X-Frame-Options', value: cfg.frameOptions })
  }
  if (cfg.referrerPolicy && cfg.referrerPolicy !== 'OFF') {
    headers.push({ name: 'Referrer-Policy', value: cfg.referrerPolicy })
  }
  if (cfg.coop && cfg.coop !== 'OFF') {
    headers.push({ name: 'Cross-Origin-Opener-Policy', value: cfg.coop })
  }
  if (cfg.permissionsPolicy.trim()) {
    headers.push({ name: 'Permissions-Policy', value: cfg.permissionsPolicy.trim() })
  }
  return headers
}

function runAudit(cfg: SecurityConfig): { score: number; grade: string; findings: AuditFinding[] } {
  const findings: AuditFinding[] = []
  let score = 100

  const scriptSrc = cfg.directives['script-src'].length
    ? cfg.directives['script-src']
    : cfg.directives['default-src']
  const scriptSrcLower = scriptSrc.map((t) => t.toLowerCase())
  const objectSrc = cfg.directives['object-src']
  const objectSrcLower = objectSrc.map((t) => t.toLowerCase())
  const baseUri = cfg.directives['base-uri']
  const frameAncestors = cfg.directives['frame-ancestors']

  if (!cfg.directives['default-src'].length) {
    score -= 20
    findings.push({ severity: 'fail', code: 'default-src', detail: 'Missing default-src fallback directive.' })
  } else {
    findings.push({ severity: 'pass', code: 'default-src', detail: `Fallback locked to ${cfg.directives['default-src'].join(' ')}.` })
  }

  if (scriptSrcLower.includes("'unsafe-eval'")) {
    score -= 22
    findings.push({ severity: 'fail', code: 'script-src', detail: "'unsafe-eval' allows eval()/Function() code execution." })
  }
  if (scriptSrcLower.includes("'unsafe-inline'") && !scriptSrcLower.includes("'strict-dynamic'")) {
    score -= 20
    findings.push({ severity: 'fail', code: 'script-src', detail: "'unsafe-inline' weakens XSS script protection." })
  }
  if (scriptSrcLower.includes('*')) {
    score -= 20
    findings.push({ severity: 'fail', code: 'script-src', detail: 'Wildcard "*" permits loading scripts from any origin.' })
  }
  if (
    scriptSrcLower.length > 0 &&
    !scriptSrcLower.includes("'unsafe-inline'") &&
    !scriptSrcLower.includes("'unsafe-eval'") &&
    !scriptSrcLower.includes('*')
  ) {
    findings.push({ severity: 'pass', code: 'script-src', detail: 'Strict script execution policy (no unsafe-inline / unsafe-eval / *).' })
  }

  if (objectSrcLower.includes("'none'")) {
    findings.push({ severity: 'pass', code: 'object-src', detail: "Legacy plugins blocked via object-src 'none'." })
  } else {
    score -= 10
    findings.push({ severity: 'warn', code: 'object-src', detail: "Recommend setting object-src 'none' to block Flash/plugin payloads." })
  }

  if (baseUri.length > 0) {
    findings.push({ severity: 'pass', code: 'base-uri', detail: `Base URL hijacking restricted (${baseUri.join(' ')}).` })
  } else {
    score -= 8
    findings.push({ severity: 'warn', code: 'base-uri', detail: "Add base-uri 'self' or 'none' to prevent <base> injection." })
  }

  if (frameAncestors.length > 0) {
    findings.push({ severity: 'pass', code: 'frame-ancestors', detail: `Clickjacking mitigated (${frameAncestors.join(' ')}).` })
  } else {
    score -= 8
    findings.push({ severity: 'warn', code: 'frame-ancestors', detail: "Set frame-ancestors 'none' or 'self' to block clickjacking." })
  }

  if (cfg.reportOnly) {
    score -= 5
    findings.push({ severity: 'warn', code: 'report-only', detail: 'Report-Only mode observes violations without blocking attacks.' })
  }

  if (cfg.hsts && cfg.noSniff) {
    findings.push({ severity: 'pass', code: 'headers', detail: 'HSTS and X-Content-Type-Options: nosniff enabled.' })
  } else {
    score -= 6
    findings.push({ severity: 'warn', code: 'headers', detail: 'Enable HSTS and X-Content-Type-Options: nosniff for defense in depth.' })
  }

  const clamped = Math.max(0, Math.min(100, score))
  const grade =
    clamped >= 95 ? 'A+' : clamped >= 85 ? 'A' : clamped >= 72 ? 'B' : clamped >= 55 ? 'C' : 'D'
  return { score: clamped, grade, findings }
}

function formatExport(
  target: ExportTarget,
  headers: Array<{ name: string; value: string }>,
  cspValue: string,
  reportOnly: boolean,
): string {
  if (target === 'http') {
    return headers.map((h) => `${h.name}: ${h.value}`).join('\n')
  }
  if (target === 'nginx') {
    return headers
      .map((h) => `add_header ${h.name} "${escapeDoubleQuoted(h.value)}" always;`)
      .join('\n')
  }
  if (target === 'caddy') {
    return `header {\n${headers
      .map((h) => `    ${h.name} "${escapeDoubleQuoted(h.value)}"`)
      .join('\n')}\n}`
  }
  if (target === 'apache') {
    return `<IfModule mod_headers.c>\n${headers
      .map((h) => `    Header always set ${h.name} "${escapeDoubleQuoted(h.value)}"`)
      .join('\n')}\n</IfModule>`
  }
  if (target === 'vercel') {
    return JSON.stringify(
      {
        headers: [
          {
            source: '/(.*)',
            headers: headers.map((h) => ({ key: h.name, value: h.value })),
          },
        ],
      },
      null,
      2,
    )
  }
  if (target === 'netlify') {
    return `/*\n${headers.map((h) => `  ${h.name}: ${h.value}`).join('\n')}`
  }
  if (reportOnly) {
    return '<!-- Content-Security-Policy-Report-Only is not supported in HTML <meta> tags (W3C CSP3 §3.3). Deliver it via an HTTP response header instead, or disable Report-Only mode to emit an enforcing <meta> tag. -->'
  }
  const strippedDirectives: string[] = []
  const metaParts: string[] = []
  for (const rawPart of cspValue.split(';')) {
    const part = rawPart.trim()
    if (!part) continue
    const name = part.split(/\s+/)[0]?.toLowerCase() ?? ''
    if (META_UNSUPPORTED_DIRECTIVES.has(name)) {
      strippedDirectives.push(name)
    } else {
      metaParts.push(part)
    }
  }
  const metaCsp = metaParts.join('; ')
  const omittedNote =
    strippedDirectives.length > 0
      ? `<!-- Omitted unsupported <meta> directive(s): ${strippedDirectives.join(', ')} (deliver via HTTP header instead) -->\n`
      : ''
  if (!metaCsp) {
    return `${omittedNote}<!-- No <meta>-compatible CSP directives configured. -->`
  }
  return `${omittedNote}<meta http-equiv="Content-Security-Policy" content="${metaCsp.replace(/"/g, '&quot;')}">`
}

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    presets: string
    importCsp: string
    importPlaceholder: string
    importBtn: string
    directivesTitle: string
    addSourcePlaceholder: string
    addBtn: string
    companionTitle: string
    upgradeInsecure: string
    reportOnly: string
    enableHsts: string
    hstsPreload: string
    enableNoSniff: string
    referrerPolicy: string
    frameOptions: string
    coopLabel: string
    permissionsPolicy: string
    auditEyebrow: string
    auditTitle: string
    exportEyebrow: string
    exportTitle: string
    statGrade: string
    statScore: string
    statDirectives: string
    statHeaders: string
  }
> = {
  en: {
    eyebrow: 'Web Security Headers Studio',
    title: 'CSP & HTTP Security Headers Builder',
    presets: 'Policy Presets',
    importCsp: 'Import / Audit Existing CSP Header',
    importPlaceholder: "Paste existing Content-Security-Policy header (e.g. default-src 'self'; script-src 'self' https://cdn.example.com)",
    importBtn: 'Parse into Builder',
    directivesTitle: 'CSP Directives & Allowlists',
    addSourcePlaceholder: 'Add domain or hash (e.g. https://api.example.com)',
    addBtn: 'Add',
    companionTitle: 'Companion HTTP Security Headers',
    upgradeInsecure: 'upgrade-insecure-requests',
    reportOnly: 'Report-Only mode (enforce off)',
    enableHsts: 'Strict-Transport-Security (HSTS)',
    hstsPreload: 'Include preload',
    enableNoSniff: 'X-Content-Type-Options: nosniff',
    referrerPolicy: 'Referrer-Policy',
    frameOptions: 'X-Frame-Options',
    coopLabel: 'Cross-Origin-Opener-Policy',
    permissionsPolicy: 'Permissions-Policy',
    auditEyebrow: 'Policy Risk Check',
    auditTitle: 'Security Audit',
    exportEyebrow: 'Deployment Config',
    exportTitle: 'Export Headers',
    statGrade: 'Security Grade',
    statScore: 'Audit Score',
    statDirectives: 'Active Directives',
    statHeaders: 'Total Headers',
  },
  'zh-CN': {
    eyebrow: 'Web 安全响应头工坊',
    title: 'CSP 与 HTTP 安全响应头生成器',
    presets: '安全预设模板',
    importCsp: '导入并审计现有 CSP 策略',
    importPlaceholder: "粘贴已有 Content-Security-Policy 字符串（如 default-src 'self'; script-src 'self' https://cdn.example.com）",
    importBtn: '解析到编辑器',
    directivesTitle: 'CSP 指令与白名单来源',
    addSourcePlaceholder: '添加域名或来源（如 https://api.example.com）',
    addBtn: '添加',
    companionTitle: '配套 HTTP 安全响应头',
    upgradeInsecure: '自动升级 HTTPS (upgrade-insecure-requests)',
    reportOnly: '仅上报模式 (Report-Only，不拦截)',
    enableHsts: '启用 HSTS 强制 HTTPS',
    hstsPreload: '附加 preload 标志',
    enableNoSniff: '启用 X-Content-Type-Options: nosniff',
    referrerPolicy: 'Referrer-Policy 来源策略',
    frameOptions: 'X-Frame-Options 防嵌入',
    coopLabel: 'Cross-Origin-Opener-Policy',
    permissionsPolicy: 'Permissions-Policy 权限策略',
    auditEyebrow: '策略风险评估',
    auditTitle: '实时安全审计',
    exportEyebrow: '服务器部署片段',
    exportTitle: '多平台配置导出',
    statGrade: '安全评级',
    statScore: '审计得分',
    statDirectives: '已配指令数',
    statHeaders: '输出响应头数',
  },
  ja: {
    eyebrow: 'Web セキュリティヘッダ工房',
    title: 'CSP & HTTP セキュリティヘッダ生成',
    presets: 'プリセット',
    importCsp: '既存 CSP の解析・インポート',
    importPlaceholder: "既存の Content-Security-Policy ヘッダを貼り付け（例: default-src 'self'; script-src 'self'）",
    importBtn: 'エディタへ読込',
    directivesTitle: 'CSP ディレクティブ設定',
    addSourcePlaceholder: '許可ドメインやオリジンを追加（例: https://api.example.com）',
    addBtn: '追加',
    companionTitle: '関連セキュリティヘッダ',
    upgradeInsecure: 'upgrade-insecure-requests',
    reportOnly: 'Report-Only モード（ブロックしない）',
    enableHsts: 'Strict-Transport-Security (HSTS)',
    hstsPreload: 'preload を含める',
    enableNoSniff: 'X-Content-Type-Options: nosniff',
    referrerPolicy: 'Referrer-Policy',
    frameOptions: 'X-Frame-Options',
    coopLabel: 'Cross-Origin-Opener-Policy',
    permissionsPolicy: 'Permissions-Policy',
    auditEyebrow: 'リスク診断',
    auditTitle: 'セキュリティ監査',
    exportEyebrow: 'サーバー設定出力',
    exportTitle: '設定コードのエクスポート',
    statGrade: '評価ランク',
    statScore: 'スコア',
    statDirectives: '有効ディレクティブ',
    statHeaders: '出力ヘッダ数',
  },
}

export function CspSecurityHeadersTool() {
  const c = useLocalizedCopy(COPY)
  const [config, setConfig] = useState<SecurityConfig>(() => PRESETS.strictSpa.config)
  const [activeDirective, setActiveDirective] = useState<DirectiveName>('script-src')
  const [customSource, setCustomSource] = useState('')
  const [importText, setImportText] = useState('')
  const [exportTarget, setExportTarget] = useState<ExportTarget>('nginx')

  const cspValue = useMemo(() => buildCspValue(config), [config])
  const headersList = useMemo(() => buildHeadersList(config), [config])
  const audit = useMemo(() => runAudit(config), [config])
  const exported = useMemo(
    () => formatExport(exportTarget, headersList, cspValue, config.reportOnly),
    [exportTarget, headersList, cspValue, config.reportOnly],
  )

  const activeDirectiveCount = useMemo(
    () =>
      DIRECTIVES.filter((d) => config.directives[d].length > 0).length +
      (config.upgradeInsecure ? 1 : 0),
    [config],
  )

  const toggleToken = (directive: DirectiveName, token: string) => {
    setConfig((prev) => {
      const current = prev.directives[directive]
      const exists = current.includes(token)
      let next: string[]
      if (exists) {
        next = current.filter((t) => t !== token)
      } else if (token === "'none'") {
        next = ["'none'"]
      } else {
        next = [...current.filter((t) => t !== "'none'"), token]
      }
      return {
        ...prev,
        directives: { ...prev.directives, [directive]: next },
      }
    })
  }

  const handleAddSource = () => {
    const tokens = customSource.trim().split(/\s+/).filter(Boolean).map(normalizeCspToken)
    if (!tokens.length) return
    setConfig((prev) => {
      const merged = Array.from(
        new Set([...prev.directives[activeDirective].filter((t) => t !== "'none'"), ...tokens]),
      )
      return {
        ...prev,
        directives: { ...prev.directives, [activeDirective]: merged },
      }
    })
    setCustomSource('')
  }

  const handleParseImport = () => {
    if (!importText.trim()) return
    const parsed = parseCspString(importText)
    setConfig((prev) => ({
      ...prev,
      directives: parsed.directives,
      upgradeInsecure: parsed.upgradeInsecure,
      ...(parsed.reportOnly !== undefined ? { reportOnly: parsed.reportOnly } : {}),
    }))
  }

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={c.eyebrow}
        title={c.title}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(PRESETS).map(([key, p]) => (
              <ToolButton
                key={key}
                size="sm"
                variant="secondary"
                onClick={() => setConfig(p.config)}
              >
                {p.label}
              </ToolButton>
            ))}
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={c.statGrade} value={audit.grade} />
          <StatTile label={c.statScore} value={`${audit.score} / 100`} />
          <StatTile label={c.statDirectives} value={activeDirectiveCount} />
          <StatTile label={c.statHeaders} value={headersList.length} />
        </div>

        <div className="mt-4">
          <ToolField
            label={c.importCsp}
            actions={
              <ToolButton size="sm" variant="ghost" onClick={handleParseImport} disabled={!importText.trim()}>
                {c.importBtn}
              </ToolButton>
            }
          >
            <ToolTextarea
              rows={2}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={c.importPlaceholder}
              className="pt-mono text-xs"
            />
          </ToolField>
        </div>
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-12">
        <ToolPanel title={c.directivesTitle} className="lg:col-span-7">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {DIRECTIVES.map((d) => {
              const count = config.directives[d].length
              return (
                <ToolButton
                  key={d}
                  size="sm"
                  variant={activeDirective === d ? 'primary' : 'ghost'}
                  onClick={() => setActiveDirective(d)}
                >
                  <span className="pt-mono">{d}</span>
                  {count > 0 && (
                    <span className="ml-1 rounded bg-black/15 px-1 text-[0.75rem]">{count}</span>
                  )}
                </ToolButton>
              )
            })}
          </div>

          <div className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="pt-mono text-sm font-bold text-[var(--pt-ink)]">
                {activeDirective}
              </span>
              <div className="flex flex-wrap gap-1">
                {QUICK_TOKENS.map((tok) => {
                  const active = config.directives[activeDirective].includes(tok)
                  return (
                    <button
                      key={tok}
                      type="button"
                      onClick={() => toggleToken(activeDirective, tok)}
                      className={
                        active
                          ? 'cursor-pointer border border-[var(--pt-accent)] bg-[var(--pt-accent)] px-2 py-0.5 pt-mono text-xs font-semibold text-[var(--pt-accent-ink)]'
                          : 'cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-xs text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                      }
                    >
                      {tok}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex gap-2">
              <ToolInput
                value={customSource}
                onChange={(e) => setCustomSource(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddSource()
                  }
                }}
                placeholder={c.addSourcePlaceholder}
                className="pt-mono w-full text-xs"
              />
              <ToolButton size="sm" variant="primary" onClick={handleAddSource}>
                <Plus className="h-3.5 w-3.5" />
                {c.addBtn}
              </ToolButton>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {config.directives[activeDirective].length === 0 ? (
                <span className="text-xs italic text-[var(--pt-ink-muted)]">—</span>
              ) : (
                config.directives[activeDirective].map((src) => (
                  <span
                    key={src}
                    className="inline-flex items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-xs text-[var(--pt-ink)]"
                  >
                    {src}
                    <button
                      type="button"
                      onClick={() => toggleToken(activeDirective, src)}
                      className="cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                      aria-label={`Remove ${src}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 space-y-3 border-t border-[var(--pt-border)] pt-4">
            <div className="pt-label">{c.companionTitle}</div>
            <div className="flex flex-wrap gap-4">
              <ToolToggle
                checked={config.upgradeInsecure}
                onChange={(v) => setConfig((p) => ({ ...p, upgradeInsecure: v }))}
                label={c.upgradeInsecure}
              />
              <ToolToggle
                checked={config.reportOnly}
                onChange={(v) => setConfig((p) => ({ ...p, reportOnly: v }))}
                label={c.reportOnly}
              />
              <ToolToggle
                checked={config.hsts}
                onChange={(v) => setConfig((p) => ({ ...p, hsts: v }))}
                label={c.enableHsts}
              />
              {config.hsts && (
                <ToolToggle
                  checked={config.hstsPreload}
                  onChange={(v) => setConfig((p) => ({ ...p, hstsPreload: v }))}
                  label={c.hstsPreload}
                />
              )}
              <ToolToggle
                checked={config.noSniff}
                onChange={(v) => setConfig((p) => ({ ...p, noSniff: v }))}
                label={c.enableNoSniff}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={c.referrerPolicy}>
                <ToolSelect
                  value={config.referrerPolicy}
                  onChange={(e) => setConfig((p) => ({ ...p, referrerPolicy: e.target.value }))}
                >
                  <option value="strict-origin-when-cross-origin">strict-origin-when-cross-origin</option>
                  <option value="no-referrer">no-referrer</option>
                  <option value="same-origin">same-origin</option>
                  <option value="no-referrer-when-downgrade">no-referrer-when-downgrade</option>
                  <option value="OFF">Disabled</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={c.frameOptions}>
                <ToolSelect
                  value={config.frameOptions}
                  onChange={(e) => setConfig((p) => ({ ...p, frameOptions: e.target.value }))}
                >
                  <option value="DENY">DENY</option>
                  <option value="SAMEORIGIN">SAMEORIGIN</option>
                  <option value="OFF">Disabled</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={c.coopLabel}>
                <ToolSelect
                  value={config.coop}
                  onChange={(e) => setConfig((p) => ({ ...p, coop: e.target.value }))}
                >
                  <option value="same-origin">same-origin</option>
                  <option value="same-origin-allow-popups">same-origin-allow-popups</option>
                  <option value="unsafe-none">unsafe-none</option>
                  <option value="OFF">Disabled</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={c.permissionsPolicy}>
                <ToolInput
                  value={config.permissionsPolicy}
                  onChange={(e) => setConfig((p) => ({ ...p, permissionsPolicy: e.target.value }))}
                  className="pt-mono text-xs"
                />
              </ToolField>
            </div>
          </div>
        </ToolPanel>

        <div className="space-y-5 lg:col-span-5">
          <ToolPanel
            eyebrow={c.auditEyebrow}
            title={c.auditTitle}
            actions={
              <ToolBadge tone={audit.score >= 85 ? 'success' : audit.score >= 70 ? 'accent' : 'danger'}>
                {audit.grade} · {audit.score}
              </ToolBadge>
            }
          >
            <div className="space-y-2">
              {audit.findings.map((f, idx) => (
                <div
                  key={`${f.code}-${idx}`}
                  className="flex items-start gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-2.5 text-xs"
                >
                  {f.severity === 'pass' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                  ) : f.severity === 'warn' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  ) : (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
                  )}
                  <div>
                    <span className="pt-mono font-bold text-[var(--pt-ink)]">{f.code}: </span>
                    <span className="text-[var(--pt-ink-muted)]">{f.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={c.exportEyebrow}
            title={c.exportTitle}
            actions={<CopyButton value={exported} />}
          >
            <div className="mb-3 flex flex-wrap gap-1.5">
              {(
                [
                  ['nginx', 'Nginx'],
                  ['caddy', 'Caddy'],
                  ['vercel', 'vercel.json'],
                  ['netlify', 'Netlify'],
                  ['apache', 'Apache'],
                  ['http', 'Raw HTTP'],
                  ['meta', 'HTML <meta>'],
                ] as const
              ).map(([id, label]) => (
                <ToolButton
                  key={id}
                  size="sm"
                  variant={exportTarget === id ? 'primary' : 'ghost'}
                  onClick={() => setExportTarget(id)}
                >
                  {label}
                </ToolButton>
              ))}
            </div>
            <CodeOutput value={exported} copyable={false} className="max-h-72 overflow-auto" />
            <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--pt-ink-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--pt-success)]" />
              <span>{headersList.length} headers ready</span>
            </div>
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
