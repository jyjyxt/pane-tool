import { AlertTriangle, Download, Trash2 } from 'lucide-react'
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

type PlatformId = 'htaccess' | 'nginx' | 'vercel' | 'netlify' | 'cloudflare' | 'caddy'
type StatusCode = 301 | 302 | 307 | 308 | 410
type CanonicalHost = 'none' | 'non-www' | 'www'

interface ParsedRule {
  line: number
  source: string
  target: string
  status: StatusCode
  isWildcard: boolean
}

interface RuleWarning {
  line: number
  kind: 'duplicate' | 'self-loop' | 'chain' | 'syntax'
  detail: string
}

const SAMPLE_RULES = `/blog/2024/old-post  /articles/new-post
/docs/v1/*           /docs/v2/:splat  301
/pricing-legacy      /pricing         308
/promo/spring        https://example.com/campaigns/spring  302
/removed-legacy-page -                410`

const PLATFORMS: Array<{ id: PlatformId; label: string; filename: string }> = [
  { id: 'nginx', label: 'Nginx', filename: 'redirects.nginx.conf' },
  { id: 'htaccess', label: 'Apache .htaccess', filename: '.htaccess' },
  { id: 'vercel', label: 'Vercel (vercel.json)', filename: 'vercel.json' },
  { id: 'netlify', label: 'Netlify (_redirects)', filename: '_redirects' },
  { id: 'cloudflare', label: 'Cloudflare Pages', filename: '_redirects' },
  { id: 'caddy', label: 'Caddyfile', filename: 'Caddyfile' },
]

function normalizePath(raw: string): string {
  const s = raw.trim()
  if (!s) return ''
  if (s === '-' || /^https?:\/\//i.test(s)) return s
  return s.startsWith('/') ? s : `/${s}`
}

function parseRedirectInput(
  input: string,
  defaultStatus: StatusCode,
): { rules: ParsedRule[]; warnings: RuleWarning[] } {
  const rules: ParsedRule[] = []
  const warnings: RuleWarning[] = []
  const lines = input.split(/\r?\n/)

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) return

    // Support CSV, TSV, or whitespace separation
    let cols: string[]
    if (trimmed.includes('\t')) {
      cols = trimmed.split('\t').map((c) => c.trim()).filter(Boolean)
    } else if (trimmed.includes(',')) {
      const csvCols = trimmed
        .split(',')
        .map((c) => c.trim().replace(/^(['"])(.*)\1$/, '$2').trim())
        .filter(Boolean)
      if (csvCols.length >= 2 && csvCols.every((c) => !/\s/.test(c))) {
        cols = csvCols
      } else {
        cols = trimmed.split(/\s+/).filter(Boolean)
      }
    } else {
      cols = trimmed.split(/\s+/).filter(Boolean)
    }

    if (cols.length < 2) {
      warnings.push({ line: lineNo, kind: 'syntax', detail: trimmed })
      return
    }

    const source = normalizePath(cols[0])
    const target = normalizePath(cols[1])
    const maybeStatus = cols[2] ? Number(cols[2]) : defaultStatus
    const status: StatusCode =
      maybeStatus === 301 ||
      maybeStatus === 302 ||
      maybeStatus === 307 ||
      maybeStatus === 308 ||
      maybeStatus === 410
        ? maybeStatus
        : defaultStatus

    const isWildcard = source.endsWith('/*') || source.includes('*')
    rules.push({ line: lineNo, source, target, status, isWildcard })
  })

  const seenSources = new Map<string, number>()
  const sourceSet = new Set(rules.map((r) => r.source))
  for (const r of rules) {
    if (seenSources.has(r.source)) {
      warnings.push({
        line: r.line,
        kind: 'duplicate',
        detail: `${r.source} (first on line ${seenSources.get(r.source)})`,
      })
    } else {
      seenSources.set(r.source, r.line)
    }
    if (r.status !== 410 && r.source === r.target) {
      warnings.push({ line: r.line, kind: 'self-loop', detail: r.source })
    } else if (r.status !== 410 && sourceSet.has(r.target)) {
      warnings.push({ line: r.line, kind: 'chain', detail: `${r.source} → ${r.target}` })
    }
  }

  return { rules, warnings }
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function generateConfig(
  platform: PlatformId,
  rules: ParsedRule[],
  opts: {
    preserveQuery: boolean
    forceHttps: boolean
    canonicalHost: CanonicalHost
    domain: string
  },
): string {
  const cleanDomain = (opts.domain.trim() || 'example.com').replace(/^https?:\/\//i, '').replace(/\/.*$/, '')

  if (platform === 'htaccess') {
    const out: string[] = ['RewriteEngine On']
    if (opts.forceHttps) {
      out.push('')
      out.push('# Force HTTPS')
      out.push('RewriteCond %{HTTPS} !=on')
      out.push('RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]')
    }
    if (opts.canonicalHost === 'non-www') {
      out.push('')
      out.push('# Redirect www to non-www')
      out.push(`RewriteCond %{HTTP_HOST} ^www\\.${escapeRegex(cleanDomain)}$ [NC]`)
      out.push(`RewriteRule ^ https://${cleanDomain}%{REQUEST_URI} [R=301,L]`)
    } else if (opts.canonicalHost === 'www') {
      out.push('')
      out.push('# Redirect non-www to www')
      out.push(`RewriteCond %{HTTP_HOST} ^${escapeRegex(cleanDomain)}$ [NC]`)
      out.push(`RewriteRule ^ https://www.${cleanDomain}%{REQUEST_URI} [R=301,L]`)
    }
    if (rules.length > 0) {
      out.push('')
      out.push('# Bulk Redirect Rules')
      for (const r of rules) {
        const srcNoLead = r.source.replace(/^\//, '')
        if (r.status === 410) {
          const pattern = r.isWildcard
            ? `^${escapeRegex(srcNoLead.replace(/\*$/, ''))}.*$`
            : `^${escapeRegex(srcNoLead)}/?$`
          out.push(`RewriteRule ${pattern} - [G,L]`)
          continue
        }
        const flags = opts.preserveQuery ? `R=${r.status},L,QSA` : `R=${r.status},L,QSD`
        if (r.isWildcard) {
          const prefix = escapeRegex(srcNoLead.replace(/\*$/, ''))
          const tgt = r.target.replace(':splat', '$1').replace('*', '$1')
          out.push(`RewriteRule ^${prefix}(.*)$ ${tgt} [${flags}]`)
        } else {
          out.push(`RewriteRule ^${escapeRegex(srcNoLead)}/?$ ${r.target} [${flags}]`)
        }
      }
    }
    return out.join('\n')
  }

  if (platform === 'nginx') {
    const out: string[] = ['# Place inside your Nginx server { ... } block']
    if (opts.forceHttps) {
      out.push('# HTTP -> HTTPS redirect (separate port 80 server block):')
      out.push('# server { listen 80; server_name ' + cleanDomain + '; return 301 https://$host$request_uri; }')
    }
    if (opts.canonicalHost === 'non-www') {
      out.push(`if ($host = "www.${cleanDomain}") { return 301 https://${cleanDomain}$request_uri; }`)
    } else if (opts.canonicalHost === 'www') {
      out.push(`if ($host = "${cleanDomain}") { return 301 https://www.${cleanDomain}$request_uri; }`)
    }
    if (rules.length > 0) out.push('')
    for (const r of rules) {
      if (r.status === 410) {
        if (r.isWildcard) {
          out.push(`location ^~ ${r.source.replace(/\*$/, '')} { return 410; }`)
        } else {
          out.push(`location = ${r.source} { return 410; }`)
        }
        continue
      }
      const querySuffix = opts.preserveQuery ? '$is_args$args' : ''
      if (r.isWildcard) {
        const prefix = escapeRegex(r.source.replace(/\*$/, ''))
        const tgt = r.target.replace(/:splat|\*/g, '$1')
        if (r.status === 307 || r.status === 308) {
          out.push(`location ~ ^${prefix}(.*)$ { return ${r.status} ${tgt}${querySuffix}; }`)
        } else {
          const flag = r.status === 301 ? 'permanent' : 'redirect'
          const tail = opts.preserveQuery ? '' : '?'
          out.push(`rewrite ^${prefix}(.*)$ ${tgt}${tail} ${flag};`)
        }
      } else {
        out.push(`location = ${r.source} { return ${r.status} ${r.target}${querySuffix}; }`)
      }
    }
    return out.join('\n')
  }

  if (platform === 'vercel') {
    const redirects = rules
      .filter((r) => r.status !== 410)
      .map((r) => {
        const source = r.isWildcard ? r.source.replace(/\*/g, ':path*') : r.source
        const destination = r.isWildcard
          ? r.target.replace(/:splat|\*/g, ':path*')
          : r.target
        if (r.status === 301 || r.status === 308) {
          return { source, destination, permanent: true }
        }
        return { source, destination, statusCode: r.status }
      })
    return JSON.stringify({ redirects }, null, 2)
  }

  if (platform === 'netlify' || platform === 'cloudflare') {
    const out: string[] = [
      `# ${platform === 'netlify' ? 'Netlify' : 'Cloudflare Pages'} _redirects`,
    ]
    if (opts.canonicalHost === 'non-www') {
      out.push(`https://www.${cleanDomain}/* https://${cleanDomain}/:splat 301!`)
    } else if (opts.canonicalHost === 'www') {
      out.push(`https://${cleanDomain}/* https://www.${cleanDomain}/:splat 301!`)
    }
    for (const r of rules) {
      if (r.status === 410) {
        out.push(`${r.source} /410.html 410`)
      } else {
        const tgt = r.isWildcard ? r.target.replace('*', ':splat') : r.target
        out.push(`${r.source} ${tgt} ${r.status}`)
      }
    }
    return out.join('\n')
  }

  // Caddyfile
  const mainHost = opts.canonicalHost === 'www' ? `www.${cleanDomain}` : cleanDomain
  const out: string[] = [`${mainHost} {`]
  if (opts.canonicalHost === 'non-www') {
    out.unshift(`www.${cleanDomain} {\n  redir https://${cleanDomain}{uri} permanent\n}\n`)
  } else if (opts.canonicalHost === 'www') {
    out.unshift(`${cleanDomain} {\n  redir https://www.${cleanDomain}{uri} permanent\n}\n`)
  }
  const hasRedirectRules = rules.some((r) => r.status !== 410)
  if (opts.preserveQuery && hasRedirectRules) {
    out.push('  @has_query expression {query} != ""')
  }
  for (const r of rules) {
    if (r.status === 410) {
      out.push(`  respond ${r.source} 410`)
      continue
    }
    const querySep = r.target.includes('?') ? '&' : '?'
    if (r.isWildcard) {
      const prefix = r.source.replace(/\*$/, '')
      const tgt = r.target.replace(/:splat|\*/g, '{http.regexp.splat.1}')
      out.push(`  @redir_${r.line} path_regexp splat ^${escapeRegex(prefix)}(.*)$`)
      if (opts.preserveQuery) {
        out.push(`  handle @redir_${r.line} {`)
        out.push(`    redir @has_query ${tgt}${querySep}{query} ${r.status}`)
        out.push(`    redir * ${tgt} ${r.status}`)
        out.push('  }')
      } else {
        out.push(`  redir @redir_${r.line} ${tgt} ${r.status}`)
      }
    } else if (opts.preserveQuery) {
      out.push(`  handle ${r.source} {`)
      out.push(`    redir @has_query ${r.target}${querySep}{query} ${r.status}`)
      out.push(`    redir * ${r.target} ${r.status}`)
      out.push('  }')
    } else {
      out.push(`  redir ${r.source} ${r.target} ${r.status}`)
    }
  }
  out.push('}')
  return out.join('\n')
}

interface Copy {
  inputEyebrow: string
  inputTitle: string
  inputHint: string
  loadSample: string
  clear: string
  optionsEyebrow: string
  optionsTitle: string
  platformLabel: string
  defaultStatusLabel: string
  domainLabel: string
  canonicalLabel: string
  canonicalNone: string
  canonicalNonWww: string
  canonicalWww: string
  preserveQuery: string
  forceHttps: string
  rulesStat: string
  wildcardsStat: string
  warningsStat: string
  platformStat: string
  warningsTitle: string
  outputEyebrow: string
  outputTitle: string
  downloadBtn: string
  warnLabels: Record<RuleWarning['kind'], string>
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    inputEyebrow: 'MAPPING TABLE',
    inputTitle: 'Old URL → New URL Rules',
    inputHint: 'One rule per line: /old-path /new-path [301|302|307|308|410]. Supports space, tab, or CSV.',
    loadSample: 'Sample',
    clear: 'Clear',
    optionsEyebrow: 'TARGET SERVER & FLAGS',
    optionsTitle: 'Output Options',
    platformLabel: 'Target Platform',
    defaultStatusLabel: 'Default HTTP Status',
    domainLabel: 'Primary Domain',
    canonicalLabel: 'WWW Canonicalization',
    canonicalNone: 'No host rewrite',
    canonicalNonWww: 'Redirect www → apex',
    canonicalWww: 'Redirect apex → www',
    preserveQuery: 'Preserve query string (?a=1)',
    forceHttps: 'Force HTTP → HTTPS (301)',
    rulesStat: 'Valid Rules',
    wildcardsStat: 'Wildcard Rules',
    warningsStat: 'Audit Warnings',
    platformStat: 'Target File',
    warningsTitle: 'Redirect Audit Warnings',
    outputEyebrow: 'READY-TO-DEPLOY CONFIG',
    outputTitle: 'Generated Redirect Rules',
    downloadBtn: 'Download',
    warnLabels: {
      duplicate: 'Duplicate source path',
      'self-loop': 'Self-redirect loop',
      chain: 'Redirect chain detected',
      syntax: 'Missing target URL',
    },
  },
  'zh-CN': {
    inputEyebrow: '批量映射表',
    inputTitle: '旧链接 → 新链接对照列表',
    inputHint: '每行一条：/旧路径 /新路径 [可选状态码 301/302/307/308/410]，支持空格、Tab 或 CSV 粘贴。',
    loadSample: '载入示例',
    clear: '清空',
    optionsEyebrow: '目标平台与策略',
    optionsTitle: '生成配置选项',
    platformLabel: '目标服务器 / 托管平台',
    defaultStatusLabel: '默认状态码',
    domainLabel: '主域名',
    canonicalLabel: 'WWW 规范化跳转',
    canonicalNone: '不生成域名跳转',
    canonicalNonWww: 'www 跳转至根域名',
    canonicalWww: '根域名跳转至 www',
    preserveQuery: '保留 URL 查询参数 (?utm=...)',
    forceHttps: '强制 HTTP 跳转 HTTPS (301)',
    rulesStat: '有效规则数',
    wildcardsStat: '通配符规则',
    warningsStat: '冲突审计警告',
    platformStat: '输出文件名',
    warningsTitle: '重定向冲突与死循环检测',
    outputEyebrow: '可直接部署的配置',
    outputTitle: '生成的重定向规则',
    downloadBtn: '下载配置文件',
    warnLabels: {
      duplicate: '源路径重复定义',
      'self-loop': '自指死循环跳转',
      chain: '检测到多跳重定向链',
      syntax: '缺少目标路径',
    },
  },
  ja: {
    inputEyebrow: 'マッピング一覧',
    inputTitle: '旧URL → 新URL ルール入力',
    inputHint: '1行に1ルール：/old /new [301|302|307|308|410]（スペース・タブ・CSV 対応）',
    loadSample: 'サンプル',
    clear: 'クリア',
    optionsEyebrow: '出力先とオプション',
    optionsTitle: 'プラットフォーム設定',
    platformLabel: '出力プラットフォーム',
    defaultStatusLabel: '既定ステータス',
    domainLabel: 'メインドメイン',
    canonicalLabel: 'www 正規化',
    canonicalNone: '設定しない',
    canonicalNonWww: 'www → www なし',
    canonicalWww: 'www なし → www',
    preserveQuery: 'クエリ文字列を引き継ぐ',
    forceHttps: 'HTTP → HTTPS 強制リダイレクト',
    rulesStat: '有効ルール',
    wildcardsStat: 'ワイルドカード',
    warningsStat: '監査警告',
    platformStat: '出力ファイル',
    warningsTitle: 'リダイレクト競合・ループ監査',
    outputEyebrow: 'デプロイ用設定ファイル',
    outputTitle: '生成されたリダイレクトルール',
    downloadBtn: 'ダウンロード',
    warnLabels: {
      duplicate: '元パスの重複',
      'self-loop': '自己リダイレクトループ',
      chain: '多段リダイレクト連鎖',
      syntax: '遷移先 URL が不足',
    },
  },
}

export function RedirectRulesGeneratorTool() {
  const copy = useLocalizedCopy(COPY)

  const [rawInput, setRawInput] = useState<string>('')
  const [platform, setPlatform] = useState<PlatformId>('nginx')
  const [defaultStatus, setDefaultStatus] = useState<StatusCode>(301)
  const [domain, setDomain] = useState<string>('example.com')
  const [canonicalHost, setCanonicalHost] = useState<CanonicalHost>('none')
  const [preserveQuery, setPreserveQuery] = useState<boolean>(true)
  const [forceHttps, setForceHttps] = useState<boolean>(false)

  const parsed = useMemo(
    () => parseRedirectInput(rawInput, defaultStatus),
    [rawInput, defaultStatus],
  )

  const output = useMemo(
    () =>
      generateConfig(platform, parsed.rules, {
        preserveQuery,
        forceHttps,
        canonicalHost,
        domain,
      }),
    [platform, parsed.rules, preserveQuery, forceHttps, canonicalHost, domain],
  )

  const activePlatformMeta = PLATFORMS.find((p) => p.id === platform) ?? PLATFORMS[0]
  const wildcardCount = useMemo(
    () => parsed.rules.filter((r) => r.isWildcard).length,
    [parsed.rules],
  )

  const handleDownload = () => {
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = activePlatformMeta.filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={copy.rulesStat} value={parsed.rules.length} />
        <StatTile label={copy.wildcardsStat} value={wildcardCount} />
        <StatTile label={copy.warningsStat} value={parsed.warnings.length} />
        <StatTile label={copy.platformStat} value={activePlatformMeta.filename} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PLATFORMS.map((p) => (
          <ToolButton
            key={p.id}
            variant={platform === p.id ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setPlatform(p.id)}
          >
            {p.label}
          </ToolButton>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          eyebrow={copy.inputEyebrow}
          title={copy.inputTitle}
          className="lg:col-span-7"
          actions={
            <div className="flex gap-1.5">
              <ToolButton variant="ghost" size="sm" onClick={() => setRawInput(SAMPLE_RULES)}>
                {copy.loadSample}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setRawInput('')}
                disabled={!rawInput}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clear}</span>
              </ToolButton>
            </div>
          }
        >
          <p className="mb-2 text-xs text-[var(--pt-ink-muted)]">{copy.inputHint}</p>
          <ToolTextarea
            rows={10}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={SAMPLE_RULES}
            className="pt-mono text-xs leading-relaxed"
          />
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.optionsEyebrow}
          title={copy.optionsTitle}
          className="lg:col-span-5"
        >
          <div className="space-y-3">
            <ToolField label={copy.defaultStatusLabel}>
              <ToolSelect
                value={defaultStatus}
                onChange={(e) => setDefaultStatus(Number(e.target.value) as StatusCode)}
              >
                <option value={301}>301 Moved Permanently</option>
                <option value={302}>302 Found (Temporary)</option>
                <option value={307}>307 Temporary Redirect (Keep Method)</option>
                <option value={308}>308 Permanent Redirect (Keep Method)</option>
                <option value={410}>410 Gone</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.domainLabel}>
              <ToolInput
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="example.com"
                className="pt-mono text-xs"
              />
            </ToolField>

            <ToolField label={copy.canonicalLabel}>
              <ToolSelect
                value={canonicalHost}
                onChange={(e) => setCanonicalHost(e.target.value as CanonicalHost)}
              >
                <option value="none">{copy.canonicalNone}</option>
                <option value="non-www">{copy.canonicalNonWww}</option>
                <option value="www">{copy.canonicalWww}</option>
              </ToolSelect>
            </ToolField>

            <div className="space-y-2 border-t border-[var(--pt-border)] pt-2.5">
              <ToolToggle
                checked={preserveQuery}
                onChange={setPreserveQuery}
                label={copy.preserveQuery}
              />
              <ToolToggle
                checked={forceHttps}
                onChange={setForceHttps}
                label={copy.forceHttps}
              />
            </div>
          </div>
        </ToolPanel>
      </div>

      {parsed.warnings.length > 0 && (
        <ToolPanel title={copy.warningsTitle}>
          <div className="space-y-1.5">
            {parsed.warnings.map((w, idx) => (
              <div
                key={`${w.line}-${w.kind}-${idx}`}
                className="flex flex-wrap items-center gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-1.5 text-xs"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--pt-danger)]" />
                <ToolBadge tone="danger">L{w.line}</ToolBadge>
                <span className="font-semibold text-[var(--pt-ink)]">
                  {copy.warnLabels[w.kind]}
                </span>
                <code className="pt-mono text-[var(--pt-ink-muted)]">{w.detail}</code>
              </div>
            ))}
          </div>
        </ToolPanel>
      )}

      <ToolPanel
        eyebrow={copy.outputEyebrow}
        title={`${copy.outputTitle} — ${activePlatformMeta.label}`}
        actions={
          <div className="flex items-center gap-1.5">
            <CopyButton value={output} />
            <ToolButton variant="primary" size="sm" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadBtn}</span>
            </ToolButton>
          </div>
        }
      >
        <CodeOutput value={output} copyable={false} className="max-h-[420px] overflow-auto" />
      </ToolPanel>
    </div>
  )
}
