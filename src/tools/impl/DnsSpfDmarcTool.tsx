import { AlertTriangle, CheckCircle2, Mail, ShieldCheck, Sparkles } from 'lucide-react'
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

interface MailProvider {
  id: string
  name: string
  include: string
  lookups: number
}

const SAMPLE_AUDIT =
  'v=spf1 include:_spf.google.com include:amazonses.com include:sendgrid.net ~all'

const MAIL_PROVIDERS: MailProvider[] = [
  { id: 'google', name: 'Google Workspace', include: '_spf.google.com', lookups: 1 },
  { id: 'm365', name: 'Microsoft 365', include: 'spf.protection.outlook.com', lookups: 1 },
  { id: 'resend', name: 'Resend', include: 'amazonses.com', lookups: 1 },
  { id: 'ses', name: 'Amazon SES', include: 'amazonses.com', lookups: 1 },
  { id: 'sendgrid', name: 'SendGrid', include: 'sendgrid.net', lookups: 1 },
  { id: 'postmark', name: 'Postmark', include: 'spf.mtasv.net', lookups: 1 },
  { id: 'mailgun', name: 'Mailgun', include: 'mailgun.org', lookups: 1 },
  { id: 'cloudflare', name: 'Cloudflare Email', include: '_spf.mx.cloudflare.net', lookups: 1 },
  { id: 'fastmail', name: 'Fastmail', include: 'spf.messagingengine.com', lookups: 1 },
  { id: 'zoho', name: 'Zoho Mail', include: 'zohomail.com', lookups: 1 },
]

interface AuditItem {
  token: string
  kind: 'ok' | 'warn' | 'danger' | 'info'
  detail: string
}

function formatBindTxtRdata(value: string): string {
  const encoder = new TextEncoder()
  const chunks: string[] = []
  let cur = ''
  let curBytes = 0
  for (const ch of value) {
    const piece = ch === '\\' ? '\\\\' : ch === '"' ? '\\"' : ch
    const pieceBytes = encoder.encode(ch).length
    if (curBytes + pieceBytes > 255 && cur.length > 0) {
      chunks.push(`"${cur}"`)
      cur = piece
      curBytes = pieceBytes
    } else {
      cur += piece
      curBytes += pieceBytes
    }
  }
  if (chunks.length === 0 || cur.length > 0) {
    chunks.push(`"${cur}"`)
  }
  return chunks.join(' ')
}

function auditRecord(raw: string): {
  recordType: 'SPF' | 'DMARC' | 'DKIM' | 'UNKNOWN'
  grade: 'A' | 'B' | 'C' | 'D' | 'F'
  lookups: number
  items: AuditItem[]
  warnings: string[]
} {
  const cleaned = raw.trim().replace(/^"|"$/g, '').replace(/"\s*"/g, '')
  const items: AuditItem[] = []
  const warnings: string[] = []
  let lookups = 0

  if (/^v=spf1\b/i.test(cleaned)) {
    const tokens = cleaned.split(/\s+/).filter(Boolean)
    let hasAll = false
    let score = 100

    for (const tok of tokens) {
      const lower = tok.toLowerCase()
      if (lower === 'v=spf1') {
        items.push({ token: tok, kind: 'ok', detail: 'SPF version 1 header (RFC 7208)' })
      } else if (/^[+\-~?]?include:/i.test(lower)) {
        lookups += 1
        items.push({
          token: tok,
          kind: 'info',
          detail: `Delegates evaluation to ${tok.split(':')[1]} (+1 DNS lookup)`,
        })
      } else if (/^[+\-~?]?redirect=/i.test(lower)) {
        lookups += 1
        items.push({
          token: tok,
          kind: 'info',
          detail: `Redirects entire SPF evaluation to ${tok.split('=')[1]} (+1 DNS lookup)`,
        })
      } else if (/^[+\-~?]?(a|mx)(:|\/|$)/i.test(lower)) {
        lookups += 1
        const isMx = /^[+\-~?]?mx(?::|\/|$)/i.test(lower)
        items.push({
          token: tok,
          kind: 'info',
          detail: `Authorizes domain ${isMx ? 'MX' : 'A/AAAA'} hosts (+1 DNS lookup)`,
        })
      } else if (/^[+\-~?]?exists:/i.test(lower)) {
        lookups += 1
        items.push({
          token: tok,
          kind: 'info',
          detail: `Macro DNS existence check (+1 DNS lookup)`,
        })
      } else if (/^[+\-~?]?ptr(:|$)/i.test(lower)) {
        lookups += 1
        score -= 20
        warnings.push('Avoid deprecated "ptr" mechanism (slow and discouraged by RFC 7208).')
        items.push({
          token: tok,
          kind: 'warn',
          detail: 'Deprecated PTR reverse-DNS lookup (+1 DNS lookup)',
        })
      } else if (/^[+\-~?]?ip4:/i.test(lower) || /^[+\-~?]?ip6:/i.test(lower)) {
        items.push({
          token: tok,
          kind: 'ok',
          detail: `Direct IP range authorization (0 DNS lookups)`,
        })
      } else if (/^[+\-~?]?all$/i.test(lower)) {
        hasAll = true
        if (lower === '-all') {
          items.push({ token: tok, kind: 'ok', detail: 'HardFail — reject unauthorized senders' })
        } else if (lower === '~all') {
          items.push({
            token: tok,
            kind: 'ok',
            detail: 'SoftFail — mark unauthorized mail suspicious (recommended with DMARC)',
          })
        } else if (lower === '?all') {
          score -= 20
          warnings.push('"?all" Neutral provides no spoofing protection; consider "~all" or "-all".')
          items.push({ token: tok, kind: 'warn', detail: 'Neutral — no policy enforcement' })
        } else {
          score -= 60
          warnings.push('CRITICAL: "+all" allows ANY server on the internet to spoof your domain!')
          items.push({
            token: tok,
            kind: 'danger',
            detail: 'DANGER: Pass all — completely disables SPF protection',
          })
        }
      } else if (/^exp=/i.test(lower)) {
        items.push({ token: tok, kind: 'info', detail: `Explanation modifier (${tok.slice(4)})` })
      } else {
        score -= 20
        warnings.push(`Unrecognized SPF token "${tok}" — may cause RFC 7208 PermError.`)
        items.push({ token: tok, kind: 'warn', detail: 'Unrecognized token or syntax error' })
      }
    }

    if (!hasAll && !/\bredirect=/i.test(cleaned)) {
      score -= 15
      warnings.push('Missing terminal "all" mechanism (defaults to neutral ?all).')
    }
    if (lookups > 10) {
      score -= 40
      warnings.push(
        `Exceeds RFC 7208 limit of 10 DNS lookups (${lookups}/10). Receivers will return PermError!`,
      )
    } else if (lookups >= 8) {
      warnings.push(`Close to 10-lookup limit (${lookups}/10); nested includes may push it over.`)
    }
    if (cleaned.length > 255) {
      warnings.push('Record exceeds 255 characters; split into multiple quoted DNS TXT strings.')
    }

    const grade =
      score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F'
    return { recordType: 'SPF', grade, lookups, items, warnings }
  }

  if (/^v=DMARC1\b/i.test(cleaned)) {
    const parts = cleaned
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
    let score = 100
    let policy = ''
    let hasRua = false

    for (const part of parts) {
      const eq = part.indexOf('=')
      if (eq <= 0) {
        score -= 20
        warnings.push(`Malformed DMARC tag "${part}" (missing "=" separator).`)
        items.push({ token: part, kind: 'warn', detail: 'Malformed tag (missing =)' })
        continue
      }
      const k = part.slice(0, eq).trim().toLowerCase()
      const v = part.slice(eq + 1).trim()

      if (k === 'v') {
        items.push({ token: part, kind: 'ok', detail: 'DMARC version 1 (RFC 7489)' })
      } else if (k === 'p') {
        policy = v.toLowerCase()
        if (policy === 'reject') {
          items.push({ token: part, kind: 'ok', detail: 'Domain policy: Reject failing messages' })
        } else if (policy === 'quarantine') {
          items.push({
            token: part,
            kind: 'ok',
            detail: 'Domain policy: Quarantine (send to spam/junk)',
          })
        } else if (policy === 'none') {
          score -= 20
          warnings.push('Policy p=none is monitoring-only; upgrade to quarantine or reject once verified.')
          items.push({
            token: part,
            kind: 'warn',
            detail: 'Domain policy: Monitor only (no enforcement)',
          })
        } else {
          score -= 40
          warnings.push(`Invalid p= value "${v}". Must be none, quarantine, or reject.`)
          items.push({ token: part, kind: 'danger', detail: 'Invalid policy value' })
        }
      } else if (k === 'sp') {
        items.push({ token: part, kind: 'info', detail: `Subdomain policy: ${v}` })
      } else if (k === 'pct') {
        const isValidPct = /^\d{1,3}$/.test(v) && Number(v) >= 0 && Number(v) <= 100
        if (!isValidPct) {
          score -= 20
          warnings.push(`Invalid pct= value "${v}". Must be an integer between 0 and 100.`)
          items.push({
            token: part,
            kind: 'danger',
            detail: 'Invalid pct value (must be an integer 0–100)',
          })
        } else {
          const pctNum = Number(v)
          if (pctNum === 0) {
            score -= 15
            warnings.push('pct=0 disables policy enforcement on failing messages.')
          } else if (pctNum < 100) {
            warnings.push(`pct=${pctNum} applies policy to only ${pctNum}% of failing messages.`)
          }
          items.push({
            token: part,
            kind: pctNum < 100 ? 'warn' : 'ok',
            detail: `Apply policy to ${pctNum}% of failing messages`,
          })
        }
      } else if (k === 'rua') {
        hasRua = true
        items.push({ token: part, kind: 'ok', detail: `Aggregate XML reports sent to ${v}` })
      } else if (k === 'ruf') {
        items.push({ token: part, kind: 'info', detail: `Forensic failure reports sent to ${v}` })
      } else if (k === 'adkim') {
        const mode = v.toLowerCase()
        if (mode === 's') {
          items.push({
            token: part,
            kind: 'info',
            detail: 'DKIM alignment: Strict (exact domain)',
          })
        } else if (mode === 'r') {
          items.push({
            token: part,
            kind: 'info',
            detail: 'DKIM alignment: Relaxed (subdomains allowed)',
          })
        } else {
          score -= 15
          warnings.push(`Invalid adkim= value "${v}". Must be "r" (relaxed) or "s" (strict).`)
          items.push({
            token: part,
            kind: 'danger',
            detail: 'Invalid DKIM alignment mode (must be r or s)',
          })
        }
      } else if (k === 'aspf') {
        const mode = v.toLowerCase()
        if (mode === 's') {
          items.push({
            token: part,
            kind: 'info',
            detail: 'SPF alignment: Strict (exact domain)',
          })
        } else if (mode === 'r') {
          items.push({
            token: part,
            kind: 'info',
            detail: 'SPF alignment: Relaxed (subdomains allowed)',
          })
        } else {
          score -= 15
          warnings.push(`Invalid aspf= value "${v}". Must be "r" (relaxed) or "s" (strict).`)
          items.push({
            token: part,
            kind: 'danger',
            detail: 'Invalid SPF alignment mode (must be r or s)',
          })
        }
      } else if (k === 'fo') {
        items.push({ token: part, kind: 'info', detail: `Failure reporting option: ${v}` })
      } else if (k === 'ri') {
        items.push({ token: part, kind: 'info', detail: `Report interval: ${v} seconds` })
      } else {
        items.push({ token: part, kind: 'info', detail: `DMARC tag ${k}=${v}` })
      }
    }

    if (!policy) {
      score -= 50
      warnings.push('Missing required "p=" policy tag.')
    }
    if (!hasRua) {
      score -= 10
      warnings.push('No "rua=" aggregate report address set; you will not receive visibility reports.')
    }

    const grade =
      score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F'
    return { recordType: 'DMARC', grade, lookups: 0, items, warnings }
  }

  if (/^v=DKIM1\b/i.test(cleaned) || /\bp=[A-Za-z0-9+/=]{20,}/.test(cleaned)) {
    const parts = cleaned
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
    for (const part of parts) {
      const eq = part.indexOf('=')
      if (eq === -1) continue
      const k = part.slice(0, eq).trim().toLowerCase()
      const v = part.slice(eq + 1).trim()
      const desc =
        k === 'v'
          ? 'DKIM version 1'
          : k === 'k'
            ? `Key algorithm: ${v}`
            : k === 'p'
              ? v
                ? `Public key (${v.length} base64 chars)`
                : 'Empty public key (revoked selector)'
              : k === 't'
                ? `Flags: ${v}`
                : `DKIM tag ${k}`
      items.push({ token: k === 'p' && v.length > 36 ? `p=${v.slice(0, 32)}...` : part, kind: 'ok', detail: desc })
    }
    return { recordType: 'DKIM', grade: 'A', lookups: 0, items, warnings }
  }

  return {
    recordType: 'UNKNOWN',
    grade: 'F',
    lookups: 0,
    items: [],
    warnings: ['Paste a record starting with v=spf1, v=DMARC1, or v=DKIM1.'],
  }
}

const COPY: Record<
  LocaleId,
  {
    tabSpf: string
    tabDmarc: string
    tabAudit: string
    domainLabel: string
    providersLabel: string
    customIncludeLabel: string
    customIp4Label: string
    customIp6Label: string
    includeMxLabel: string
    includeALabel: string
    allPolicyLabel: string
    outputTitle: string
    bindZoneLabel: string
    lookupsStat: string
    lengthStat: string
    hostStat: string
    policyStat: string
    dmarcTitle: string
    dmarcPolicy: string
    dmarcSubPolicy: string
    dmarcPct: string
    dmarcRua: string
    dmarcRuf: string
    dmarcAdkim: string
    dmarcAspf: string
    auditTitle: string
    auditInputLabel: string
    auditSampleSpf: string
    auditSampleDmarc: string
    auditGrade: string
    auditWarnings: string
    auditNoWarnings: string
  }
> = {
  en: {
    tabSpf: 'SPF Builder',
    tabDmarc: 'DMARC Builder',
    tabAudit: 'Parser & Auditor',
    domainLabel: 'Domain Name',
    providersLabel: 'Email Providers (click to toggle)',
    customIncludeLabel: 'Extra include: domains (comma/newline)',
    customIp4Label: 'Authorized IPv4 / CIDR (comma/newline)',
    customIp6Label: 'Authorized IPv6 / CIDR (comma/newline)',
    includeMxLabel: 'Allow domain MX hosts (mx)',
    includeALabel: 'Allow domain A/AAAA hosts (a)',
    allPolicyLabel: 'Terminal Enforcement Policy',
    outputTitle: 'Generated DNS TXT Record',
    bindZoneLabel: 'BIND / Cloudflare Zone Format',
    lookupsStat: 'DNS Lookups',
    lengthStat: 'TXT Length',
    hostStat: 'DNS Host',
    policyStat: 'Enforcement',
    dmarcTitle: 'DMARC Policy Configuration (RFC 7489)',
    dmarcPolicy: 'Domain Policy (p=)',
    dmarcSubPolicy: 'Subdomain Policy (sp=)',
    dmarcPct: 'Percentage Applied (pct=)',
    dmarcRua: 'Aggregate Report Email (rua=)',
    dmarcRuf: 'Forensic Report Email (ruf=, optional)',
    dmarcAdkim: 'DKIM Alignment (adkim=)',
    dmarcAspf: 'SPF Alignment (aspf=)',
    auditTitle: 'Paste Existing SPF / DMARC / DKIM Record',
    auditInputLabel: 'DNS TXT Record Value',
    auditSampleSpf: 'Sample SPF',
    auditSampleDmarc: 'Sample DMARC',
    auditGrade: 'Hygiene Grade',
    auditWarnings: 'Diagnostics & Warnings',
    auditNoWarnings: 'No issues detected — record follows RFC best practices.',
  },
  'zh-CN': {
    tabSpf: 'SPF 生成器',
    tabDmarc: 'DMARC 生成器',
    tabAudit: '解析与安全审计',
    domainLabel: '发信主域名',
    providersLabel: '常用邮件服务商（点击多选）',
    customIncludeLabel: '额外 include 域名（逗号或换行分隔）',
    customIp4Label: '授权 IPv4 / CIDR 网段',
    customIp6Label: '授权 IPv6 / CIDR 网段',
    includeMxLabel: '允许域名 MX 记录发信 (mx)',
    includeALabel: '允许域名 A/AAAA 记录发信 (a)',
    allPolicyLabel: '末尾兜底策略 (all)',
    outputTitle: '生成的 DNS TXT 解析记录',
    bindZoneLabel: 'BIND / Cloudflare 区域记录格式',
    lookupsStat: 'DNS 查询计数',
    lengthStat: '记录字符长度',
    hostStat: '主机记录 (Host)',
    policyStat: '执行策略',
    dmarcTitle: 'DMARC 邮件认证策略配置 (RFC 7489)',
    dmarcPolicy: '主域名策略 (p=)',
    dmarcSubPolicy: '子域名策略 (sp=)',
    dmarcPct: '生效抽样比例 (pct=)',
    dmarcRua: '聚合报告接收邮箱 (rua=)',
    dmarcRuf: '取证报告接收邮箱 (ruf=，可选)',
    dmarcAdkim: 'DKIM 对齐模式 (adkim=)',
    dmarcAspf: 'SPF 对齐模式 (aspf=)',
    auditTitle: '粘贴已有 SPF / DMARC / DKIM 记录进行解析审计',
    auditInputLabel: 'DNS TXT 记录值',
    auditSampleSpf: '载入 SPF 示例',
    auditSampleDmarc: '载入 DMARC 示例',
    auditGrade: '安全评级',
    auditWarnings: '风险诊断与改进建议',
    auditNoWarnings: '未发现配置缺陷，符合 RFC 最佳实践。',
  },
  ja: {
    tabSpf: 'SPF ビルダー',
    tabDmarc: 'DMARC ビルダー',
    tabAudit: '解析＆監査',
    domainLabel: 'ドメイン名',
    providersLabel: '利用中のメールサービス（クリック選択）',
    customIncludeLabel: '追加 include ドメイン（カンマ・改行区切り）',
    customIp4Label: '許可 IPv4 / CIDR',
    customIp6Label: '許可 IPv6 / CIDR',
    includeMxLabel: 'MX ホストを許可 (mx)',
    includeALabel: 'A/AAAA ホストを許可 (a)',
    allPolicyLabel: '末尾ポリシー (all)',
    outputTitle: '生成された DNS TXT レコード',
    bindZoneLabel: 'BIND / Cloudflare ゾーン形式',
    lookupsStat: 'DNS ルックアップ数',
    lengthStat: 'レコード文字数',
    hostStat: 'DNS ホスト',
    policyStat: '適用ポリシー',
    dmarcTitle: 'DMARC ポリシー設定 (RFC 7489)',
    dmarcPolicy: 'ドメインポリシー (p=)',
    dmarcSubPolicy: 'サブドメインポリシー (sp=)',
    dmarcPct: '適用割合 (pct=)',
    dmarcRua: '集計レポート宛先 (rua=)',
    dmarcRuf: '詳細レポート宛先 (ruf=・任意)',
    dmarcAdkim: 'DKIM アライメント (adkim=)',
    dmarcAspf: 'SPF アライメント (aspf=)',
    auditTitle: '既存の SPF / DMARC / DKIM レコードを解析・診断',
    auditInputLabel: 'DNS TXT レコード値',
    auditSampleSpf: 'SPF サンプル',
    auditSampleDmarc: 'DMARC サンプル',
    auditGrade: 'セキュリティ評価',
    auditWarnings: '診断と改善提案',
    auditNoWarnings: '問題は検出されませんでした。RFC ベストプラクティスに準拠しています。',
  },
}

export function DnsSpfDmarcTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<'spf' | 'dmarc' | 'audit'>('spf')
  const [domain, setDomain] = useState('example.com')

  // SPF state
  const [selectedProviders, setSelectedProviders] = useState<string[]>(['google', 'resend'])
  const [customIncludes, setCustomIncludes] = useState('')
  const [customIp4, setCustomIp4] = useState('')
  const [customIp6, setCustomIp6] = useState('')
  const [allowMx, setAllowMx] = useState(false)
  const [allowA, setAllowA] = useState(false)
  const [allPolicy, setAllPolicy] = useState<'~all' | '-all' | '?all' | '+all'>('~all')

  // DMARC state
  const [dmarcP, setDmarcP] = useState<'none' | 'quarantine' | 'reject'>('quarantine')
  const [dmarcSp, setDmarcSp] = useState<'same' | 'none' | 'quarantine' | 'reject'>('reject')
  const [dmarcPct, setDmarcPct] = useState(100)
  const [dmarcRua, setDmarcRua] = useState('dmarc-reports@example.com')
  const [dmarcRuf, setDmarcRuf] = useState('')
  const [dmarcAdkim, setDmarcAdkim] = useState<'r' | 's'>('r')
  const [dmarcAspf, setDmarcAspf] = useState<'r' | 's'>('r')

  // Audit state
  const [auditInput, setAuditInput] = useState('')

  const spfResult = useMemo(() => {
    const parts: string[] = ['v=spf1']
    let lookups = 0

    if (allowA) {
      parts.push('a')
      lookups += 1
    }
    if (allowMx) {
      parts.push('mx')
      lookups += 1
    }

    const seenIncludes = new Set<string>()
    for (const pid of selectedProviders) {
      const p = MAIL_PROVIDERS.find((x) => x.id === pid)
      if (p && !seenIncludes.has(p.include)) {
        seenIncludes.add(p.include)
        parts.push(`include:${p.include}`)
        lookups += p.lookups
      }
    }

    for (const raw of customIncludes.split(/[\s,]+/).filter(Boolean)) {
      const clean = raw.replace(/^include:/i, '')
      if (!clean) continue
      if (!seenIncludes.has(clean)) {
        seenIncludes.add(clean)
        parts.push(`include:${clean}`)
        lookups += 1
      }
    }

    for (const ip of customIp4.split(/[\s,]+/).filter(Boolean)) {
      const clean = ip.replace(/^ip4:/i, '')
      if (!clean) continue
      parts.push(`ip4:${clean}`)
    }
    for (const ip of customIp6.split(/[\s,]+/).filter(Boolean)) {
      const clean = ip.replace(/^ip6:/i, '')
      if (!clean) continue
      parts.push(`ip6:${clean}`)
    }

    parts.push(allPolicy)
    const value = parts.join(' ')
    const normalizedDomain = domain.trim().replace(/\.+$/, '')
    const bindOwner = normalizedDomain ? `${normalizedDomain}.` : '@'
    const bindLine = `${bindOwner} 3600 IN TXT ${formatBindTxtRdata(value)}`
    return { value, lookups, bindLine }
  }, [domain, selectedProviders, customIncludes, customIp4, customIp6, allowMx, allowA, allPolicy])

  const dmarcResult = useMemo(() => {
    const tags: string[] = ['v=DMARC1', `p=${dmarcP}`]
    if (dmarcSp !== 'same') tags.push(`sp=${dmarcSp}`)
    if (dmarcPct < 100) tags.push(`pct=${dmarcPct}`)
    if (dmarcAdkim !== 'r') tags.push(`adkim=${dmarcAdkim}`)
    if (dmarcAspf !== 'r') tags.push(`aspf=${dmarcAspf}`)
    const ruaList = dmarcRua
      .split(/[\s,]+/)
      .filter(Boolean)
      .map((e) => (e.startsWith('mailto:') ? e : `mailto:${e}`))
    if (ruaList.length > 0) tags.push(`rua=${ruaList.join(',')}`)
    const rufList = dmarcRuf
      .split(/[\s,]+/)
      .filter(Boolean)
      .map((e) => (e.startsWith('mailto:') ? e : `mailto:${e}`))
    if (rufList.length > 0) tags.push(`ruf=${rufList.join(',')}`)

    const value = tags.join('; ')
    const normalizedDomain = domain.trim().replace(/\.+$/, '')
    const host = normalizedDomain ? `_dmarc.${normalizedDomain}` : '_dmarc'
    const bindOwner = normalizedDomain ? `${host}.` : '_dmarc'
    const bindLine = `${bindOwner} 3600 IN TXT ${formatBindTxtRdata(value)}`
    return { value, host, bindLine }
  }, [domain, dmarcP, dmarcSp, dmarcPct, dmarcRua, dmarcRuf, dmarcAdkim, dmarcAspf])

  const auditResult = useMemo(
    () => (auditInput.trim() ? auditRecord(auditInput) : null),
    [auditInput],
  )

  const toggleProvider = (id: string) => {
    setSelectedProviders((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="EMAIL AUTH DNS"
        title="SPF / DMARC / DKIM Studio"
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={tab === 'spf' ? 'primary' : 'ghost'}
              onClick={() => setTab('spf')}
            >
              <Mail className="h-3.5 w-3.5" />
              {copy.tabSpf}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={tab === 'dmarc' ? 'primary' : 'ghost'}
              onClick={() => setTab('dmarc')}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {copy.tabDmarc}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={tab === 'audit' ? 'primary' : 'ghost'}
              onClick={() => setTab('audit')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {copy.tabAudit}
            </ToolButton>
          </div>
        }
      >
        {tab !== 'audit' && (
          <div className="mb-4 max-w-md">
            <ToolField label={copy.domainLabel}>
              <ToolInput
                value={domain}
                className="pt-mono text-xs"
                placeholder="example.com"
                onChange={(e) => setDomain(e.target.value)}
              />
            </ToolField>
          </div>
        )}

        {tab === 'spf' && (
          <div className="space-y-4">
            <div>
              <div className="pt-label mb-2">{copy.providersLabel}</div>
              <div className="flex flex-wrap gap-2">
                {MAIL_PROVIDERS.map((p) => {
                  const active = selectedProviders.includes(p.id)
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleProvider(p.id)}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                    >
                      {p.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <ToolField label={copy.customIncludeLabel}>
                <ToolInput
                  value={customIncludes}
                  className="pt-mono text-xs"
                  placeholder="spf.brevo.com"
                  onChange={(e) => setCustomIncludes(e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.customIp4Label}>
                <ToolInput
                  value={customIp4}
                  className="pt-mono text-xs"
                  placeholder="203.0.113.10/32"
                  onChange={(e) => setCustomIp4(e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.customIp6Label}>
                <ToolInput
                  value={customIp6}
                  className="pt-mono text-xs"
                  placeholder="2001:db8::/32"
                  onChange={(e) => setCustomIp6(e.target.value)}
                />
              </ToolField>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <ToolToggle checked={allowMx} onChange={setAllowMx} label={copy.includeMxLabel} />
              <ToolToggle checked={allowA} onChange={setAllowA} label={copy.includeALabel} />
              <div className="min-w-[200px]">
                <ToolField label={copy.allPolicyLabel}>
                  <ToolSelect
                    value={allPolicy}
                    onChange={(e) =>
                      setAllPolicy(e.target.value as '~all' | '-all' | '?all' | '+all')
                    }
                  >
                    <option value="~all">~all (SoftFail — Recommended)</option>
                    <option value="-all">-all (HardFail — Strict)</option>
                    <option value="?all">?all (Neutral — Testing)</option>
                    <option value="+all">+all (Pass All — Insecure!)</option>
                  </ToolSelect>
                </ToolField>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile
                label={copy.lookupsStat}
                value={`${spfResult.lookups} / 10`}
                sub={spfResult.lookups > 10 ? 'RFC 7208 OVER LIMIT!' : 'RFC 7208 OK'}
              />
              <StatTile
                label={copy.lengthStat}
                value={`${spfResult.value.length} chars`}
                sub={spfResult.value.length > 255 ? '>255 split TXT' : '<=255 single TXT'}
              />
              <StatTile label={copy.hostStat} value="@" />
              <StatTile label={copy.policyStat} value={allPolicy} />
            </div>
          </div>
        )}

        {tab === 'dmarc' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <ToolField label={copy.dmarcPolicy}>
                <ToolSelect
                  value={dmarcP}
                  onChange={(e) => setDmarcP(e.target.value as 'none' | 'quarantine' | 'reject')}
                >
                  <option value="none">none (Monitor Only)</option>
                  <option value="quarantine">quarantine (Spam Folder)</option>
                  <option value="reject">reject (Block Spoofing)</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.dmarcSubPolicy}>
                <ToolSelect
                  value={dmarcSp}
                  onChange={(e) =>
                    setDmarcSp(e.target.value as 'same' | 'none' | 'quarantine' | 'reject')
                  }
                >
                  <option value="same">Inherit p=</option>
                  <option value="none">none</option>
                  <option value="quarantine">quarantine</option>
                  <option value="reject">reject</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.dmarcPct} hint={`${dmarcPct}%`}>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={5}
                  value={dmarcPct}
                  onChange={(e) => setDmarcPct(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <ToolField label={copy.dmarcRua}>
                <ToolInput
                  value={dmarcRua}
                  className="pt-mono text-xs"
                  placeholder="dmarc@example.com"
                  onChange={(e) => setDmarcRua(e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.dmarcRuf}>
                <ToolInput
                  value={dmarcRuf}
                  className="pt-mono text-xs"
                  placeholder="forensic@example.com"
                  onChange={(e) => setDmarcRuf(e.target.value)}
                />
              </ToolField>
              <div className="grid grid-cols-2 gap-2">
                <ToolField label={copy.dmarcAdkim}>
                  <ToolSelect
                    value={dmarcAdkim}
                    onChange={(e) => setDmarcAdkim(e.target.value as 'r' | 's')}
                  >
                    <option value="r">r (Relaxed)</option>
                    <option value="s">s (Strict)</option>
                  </ToolSelect>
                </ToolField>
                <ToolField label={copy.dmarcAspf}>
                  <ToolSelect
                    value={dmarcAspf}
                    onChange={(e) => setDmarcAspf(e.target.value as 'r' | 's')}
                  >
                    <option value="r">r (Relaxed)</option>
                    <option value="s">s (Strict)</option>
                  </ToolSelect>
                </ToolField>
              </div>
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <div className="space-y-4">
            <ToolField
              label={copy.auditInputLabel}
              actions={
                <div className="flex items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() => setAuditInput(SAMPLE_AUDIT)}
                  >
                    {copy.auditSampleSpf}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setAuditInput(
                        'v=DMARC1; p=reject; sp=reject; pct=100; adkim=s; aspf=r; rua=mailto:dmarc@example.com',
                      )
                    }
                  >
                    {copy.auditSampleDmarc}
                  </ToolButton>
                </div>
              }
            >
              <ToolTextarea
                rows={4}
                className="pt-mono text-xs"
                value={auditInput}
                placeholder={SAMPLE_AUDIT}
                onChange={(e) => setAuditInput(e.target.value)}
              />
            </ToolField>

            {auditResult && (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <StatTile label="Type" value={auditResult.recordType} />
                  <StatTile label={copy.auditGrade} value={auditResult.grade} />
                  <StatTile
                    label={copy.lookupsStat}
                    value={auditResult.recordType === 'SPF' ? `${auditResult.lookups} / 10` : 'N/A'}
                  />
                </div>

                <div className="space-y-2">
                  <div className="pt-label">{copy.auditWarnings}</div>
                  {auditResult.warnings.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-xl border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 px-3 py-2 text-xs text-[var(--pt-ink)]">
                      <CheckCircle2 className="h-4 w-4 text-[var(--pt-success)]" />
                      {copy.auditNoWarnings}
                    </div>
                  ) : (
                    auditResult.warnings.map((w, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-ink)]"
                      >
                        <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
                        {w}
                      </div>
                    ))
                  )}
                </div>

                {auditResult.items.length > 0 && (
                  <div className="divide-y divide-[var(--pt-border)]/60 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40">
                    {auditResult.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <ToolBadge
                          tone={
                            item.kind === 'danger'
                              ? 'danger'
                              : item.kind === 'warn'
                                ? 'accent'
                                : item.kind === 'ok'
                                  ? 'success'
                                  : 'neutral'
                          }
                        >
                          {item.token}
                        </ToolBadge>
                        <span className="text-[var(--pt-ink-soft)]">{item.detail}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </ToolPanel>

      {tab !== 'audit' && (
        <ToolPanel
          eyebrow="DNS RECORD"
          title={copy.outputTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  setAuditInput(tab === 'spf' ? spfResult.value : dmarcResult.value)
                  setTab('audit')
                }}
              >
                {copy.tabAudit}
              </ToolButton>
              <CopyButton value={tab === 'spf' ? spfResult.value : dmarcResult.value} />
            </div>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/45 p-3 pt-mono text-xs sm:grid-cols-3">
              <div>
                <span className="text-[var(--pt-ink-muted)]">TYPE: </span>
                <strong className="text-[var(--pt-ink)]">TXT</strong>
              </div>
              <div>
                <span className="text-[var(--pt-ink-muted)]">HOST: </span>
                <strong className="text-[var(--pt-ink)]">
                  {tab === 'spf' ? '@' : '_dmarc'}
                </strong>
              </div>
              <div>
                <span className="text-[var(--pt-ink-muted)]">TTL: </span>
                <strong className="text-[var(--pt-ink)]">3600</strong>
              </div>
            </div>

            <CodeOutput value={tab === 'spf' ? spfResult.value : dmarcResult.value} />

            <ToolField label={copy.bindZoneLabel}>
              <CodeOutput value={tab === 'spf' ? spfResult.bindLine : dmarcResult.bindLine} />
            </ToolField>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
