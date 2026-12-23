import {
  BarChart3,
  Download,
  Filter,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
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

type LogFormat = 'auto' | 'nginx' | 'logfmt' | 'json' | 'syslog' | 'custom'
type Severity = 'error' | 'warn' | 'info' | 'debug'

interface ParsedLogRow {
  lineNo: number
  raw: string
  timestamp: string
  level: Severity
  source: string
  statusOrCode: string
  message: string
  fields: Record<string, string>
}

const SAMPLE_NGINX = `198.51.100.14 - - [16/Dec/2026:08:12:01 +0000] "GET /api/v1/tools HTTP/2.0" 200 18420 "-" "Mozilla/5.0"
203.0.113.42 - - [16/Dec/2026:08:12:04 +0000] "POST /api/v1/checkout HTTP/2.0" 502 412 "https://app.example.com" "Chrome/131"
198.51.100.14 - - [16/Dec/2026:08:12:09 +0000] "GET /assets/app.js HTTP/2.0" 304 0 "-" "Mozilla/5.0"
192.0.2.88 - - [16/Dec/2026:08:12:15 +0000] "POST /api/v1/auth/login HTTP/1.1" 401 182 "-" "curl/8.6.0"
192.0.2.88 - - [16/Dec/2026:08:12:18 +0000] "POST /api/v1/auth/login HTTP/1.1" 429 215 "-" "curl/8.6.0"
203.0.113.42 - - [16/Dec/2026:08:12:25 +0000] "POST /api/v1/checkout HTTP/2.0" 200 940 "https://app.example.com" "Chrome/131"
198.51.100.77 - - [16/Dec/2026:08:12:31 +0000] "GET /tools/json-formatter HTTP/2.0" 200 24510 "-" "Googlebot/2.1"
203.0.113.99 - - [16/Dec/2026:08:12:40 +0000] "GET /api/v1/export?id=94 HTTP/2.0" 500 580 "-" "Safari/18.1"`

const SAMPLE_LOGFMT = `ts=2026-12-16T08:10:01Z level=info service=gateway method=GET path=/health status=200 latency_ms=4
ts=2026-12-16T08:10:05Z level=warn service=billing method=POST path=/charge status=429 latency_ms=182 retry=1
ts=2026-12-16T08:10:09Z level=error service=billing method=POST path=/charge status=503 latency_ms=2504 err="upstream timeout"
ts=2026-12-16T08:10:12Z level=info service=worker job=resize_image status=ok latency_ms=94
ts=2026-12-16T08:10:19Z level=debug service=cache key=catalog:page:1 hit=true latency_ms=1
ts=2026-12-16T08:10:25Z level=error service=auth user=u_994 status=401 err="expired jwt signature"`

const SAMPLE_JSON = `{"timestamp":"2026-12-16T08:01:02Z","level":"info","service":"api","status":200,"path":"/v2/projects","msg":"listed projects"}
{"timestamp":"2026-12-16T08:01:09Z","level":"warn","service":"db","status":408,"path":"/v2/search","msg":"slow query 910ms"}
{"timestamp":"2026-12-16T08:01:14Z","level":"error","service":"payments","status":500,"path":"/v2/invoices","msg":"stripe webhook timeout"}
{"timestamp":"2026-12-16T08:01:20Z","level":"info","service":"api","status":201,"path":"/v2/tokens","msg":"token issued"}`

const COPY: Record<
  LocaleId,
  {
    eyebrowInput: string
    titleInput: string
    eyebrowStats: string
    titleStats: string
    eyebrowTable: string
    titleTable: string
    formatLabel: string
    formatAuto: string
    formatNginx: string
    formatLogfmt: string
    formatJson: string
    formatSyslog: string
    formatCustom: string
    customRegexLabel: string
    customRegexHint: string
    uploadFile: string
    sampleNginx: string
    sampleLogfmt: string
    sampleJson: string
    statTotal: string
    statMatched: string
    statErrors: string
    statFormat: string
    filterSearch: string
    filterLevel: string
    levelAll: string
    topSources: string
    topCodes: string
    exportCsv: string
    exportJson: string
    copyMd: string
    colLine: string
    colTime: string
    colLevel: string
    colSource: string
    colCode: string
    colMsg: string
    regexError: string
    noRows: string
  }
> = {
  en: {
    eyebrowInput: 'Local Log Ingestion',
    titleInput: 'Paste or Drop Logs (Nginx, Logfmt, JSONL, Syslog)',
    eyebrowStats: 'Distribution & Top Facets',
    titleStats: 'Severity Breakdown & Top Aggregations',
    eyebrowTable: 'Structured Log Explorer',
    titleTable: 'Parsed Records & Instant Filter',
    formatLabel: 'Parser Format',
    formatAuto: 'Auto-Detect',
    formatNginx: 'Nginx / Apache Combined',
    formatLogfmt: 'Logfmt (key=value)',
    formatJson: 'JSON Lines (JSONL)',
    formatSyslog: 'Syslog (RFC 3164/5424)',
    formatCustom: 'Custom Named-Group Regex',
    customRegexLabel: 'Custom Regex with (?<name>...) groups',
    customRegexHint: 'Example: ^(?<time>\\S+)\\s+(?<level>\\w+)\\s+(?<msg>.+)$',
    uploadFile: 'Load .log File',
    sampleNginx: 'Nginx Sample',
    sampleLogfmt: 'Logfmt Sample',
    sampleJson: 'JSONL Sample',
    statTotal: 'Parsed Lines',
    statMatched: 'Filtered View',
    statErrors: 'Errors / 5xx',
    statFormat: 'Detected Format',
    filterSearch: 'Filter text / field value',
    filterLevel: 'Severity',
    levelAll: 'All levels',
    topSources: 'Top IPs / Services',
    topCodes: 'Top Status / Codes',
    exportCsv: 'Export CSV',
    exportJson: 'Export JSON',
    copyMd: 'Copy Markdown',
    colLine: '#',
    colTime: 'Timestamp',
    colLevel: 'Level',
    colSource: 'Source / IP',
    colCode: 'Status',
    colMsg: 'Message / Request',
    regexError: 'Invalid custom regular expression.',
    noRows: 'No log lines match the current filter.',
  },
  'zh-CN': {
    eyebrowInput: '本地日志导入',
    titleInput: '粘贴或上传日志（Nginx / Logfmt / JSONL / Syslog）',
    eyebrowStats: '聚合统计与分布',
    titleStats: '级别分布与高频 Top 聚合',
    eyebrowTable: '结构化日志表',
    titleTable: '字段解析结果与实时筛选',
    formatLabel: '日志解析格式',
    formatAuto: '自动识别格式',
    formatNginx: 'Nginx / Apache 访问日志',
    formatLogfmt: 'Logfmt (key=value)',
    formatJson: 'JSON Lines (JSONL)',
    formatSyslog: 'Syslog 系统日志',
    formatCustom: '自定义命名捕获组正则',
    customRegexLabel: '自定义正则（支持 (?<字段名>...) 命名组）',
    customRegexHint: '示例：^(?<time>\\S+)\\s+(?<level>\\w+)\\s+(?<msg>.+)$',
    uploadFile: '导入 .log 文件',
    sampleNginx: 'Nginx 示例',
    sampleLogfmt: 'Logfmt 示例',
    sampleJson: 'JSONL 示例',
    statTotal: '总日志行数',
    statMatched: '当前命中行',
    statErrors: '错误 / 5xx 数',
    statFormat: '识别格式',
    filterSearch: '关键词 / IP / 路径搜索',
    filterLevel: '日志级别',
    levelAll: '全部级别',
    topSources: '高频来源 IP / 服务',
    topCodes: '高频状态码分布',
    exportCsv: '导出 CSV',
    exportJson: '导出 JSON',
    copyMd: '复制 Markdown',
    colLine: '行号',
    colTime: '时间戳',
    colLevel: '级别',
    colSource: '来源 / IP',
    colCode: '状态码',
    colMsg: '请求 / 日志内容',
    regexError: '自定义正则表达式语法有误，请检查括号与转义。',
    noRows: '当前筛选条件下没有匹配的日志行。',
  },
  ja: {
    eyebrowInput: 'ローカルログ取り込み',
    titleInput: 'ログ貼り付け＆ファイル読込（Nginx / Logfmt / JSONL / Syslog）',
    eyebrowStats: '集計＆分布',
    titleStats: 'レベル構成と上位集計ファセット',
    eyebrowTable: '構造化ログビューア',
    titleTable: '解析レコード＆即時フィルタ',
    formatLabel: 'パーサー形式',
    formatAuto: '自動判定',
    formatNginx: 'Nginx / Apache アクセスログ',
    formatLogfmt: 'Logfmt (key=value)',
    formatJson: 'JSON Lines (JSONL)',
    formatSyslog: 'Syslog',
    formatCustom: 'カスタム名前付き正規表現',
    customRegexLabel: 'カスタム正規表現 (?<name>...)',
    customRegexHint: '例: ^(?<time>\\S+)\\s+(?<level>\\w+)\\s+(?<msg>.+)$',
    uploadFile: '.log を開く',
    sampleNginx: 'Nginx 例',
    sampleLogfmt: 'Logfmt 例',
    sampleJson: 'JSONL 例',
    statTotal: '総ログ行数',
    statMatched: '表示中',
    statErrors: 'エラー / 5xx',
    statFormat: '判定形式',
    filterSearch: 'キーワード / IP / パス検索',
    filterLevel: 'レベル',
    levelAll: 'すべて',
    topSources: '上位 IP / サービス',
    topCodes: '上位ステータスコード',
    exportCsv: 'CSV 書き出し',
    exportJson: 'JSON 書き出し',
    copyMd: 'Markdown コピー',
    colLine: '行',
    colTime: '時刻',
    colLevel: 'レベル',
    colSource: '送信元 / IP',
    colCode: 'コード',
    colMsg: 'メッセージ / リクエスト',
    regexError: 'カスタム正規表現の構文エラーです。',
    noRows: 'フィルタに一致するログ行がありません。',
  },
}

const NGINX_RE =
  /^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"([^"]*)"\s+(\d{3})\s+(\d+|-)(?:\s+"([^"]*)"\s+"([^"]*)")?/
const SYSLOG_5424_RE =
  /^<(\d{1,3})>(\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+((?:\[(?:\\.|[^\]])*\])+|-)(?:\s+(.*))?$/
const SYSLOG_3164_RE =
  /^(?:<(\d{1,3})>)?([A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}|\d{4}-\d{2}-\d{2}T\S+)\s+(\S+)\s+([^\s:]+)(?:\[\d+\])?:\s*(.*)$/

function syslogSeverityFromPri(priStr: string | undefined, msg: string): Severity {
  if (priStr !== undefined) {
    const pri = Number(priStr)
    if (Number.isFinite(pri)) {
      const sev = pri % 8
      if (sev <= 3) return 'error'
      if (sev === 4) return 'warn'
      if (sev === 7) return 'debug'
    }
  }
  return normalizeSeverity(msg)
}

function normalizeSeverity(raw: string, status?: number): Severity {
  const low = raw.toLowerCase()
  if (low.includes('err') || low.includes('crit') || low.includes('fatal') || low.includes('panic')) {
    return 'error'
  }
  if (low.includes('warn')) return 'warn'
  if (low.includes('debug') || low.includes('trace')) return 'debug'
  if (status !== undefined) {
    if (status >= 500) return 'error'
    if (status >= 400) return 'warn'
  }
  return 'info'
}

function parseLogfmtLine(line: string): Record<string, string> {
  const out: Record<string, string> = {}
  const rx = /([a-zA-Z0-9_.-]+)=(?:"([^"]*)"|(\S+))/g
  let m: RegExpExecArray | null
  while ((m = rx.exec(line)) !== null) {
    out[m[1]] = m[2] ?? m[3] ?? ''
  }
  return out
}

function detectFormat(lines: string[]): Exclude<LogFormat, 'auto' | 'custom'> {
  const sample = lines.slice(0, 10)
  let jsonHits = 0
  let nginxHits = 0
  let logfmtHits = 0
  let syslogHits = 0
  for (const line of sample) {
    if (line.startsWith('{') && line.endsWith('}')) jsonHits++
    else if (NGINX_RE.test(line)) nginxHits++
    else if (SYSLOG_5424_RE.test(line) || SYSLOG_3164_RE.test(line)) syslogHits++
    else if (Object.keys(parseLogfmtLine(line)).length >= 2) logfmtHits++
  }
  const max = Math.max(jsonHits, nginxHits, logfmtHits, syslogHits)
  if (max === 0) return 'syslog'
  if (jsonHits === max) return 'json'
  if (nginxHits === max) return 'nginx'
  if (logfmtHits === max) return 'logfmt'
  return 'syslog'
}

export function LogParserAnalyzerTool() {
  const t = useLocalizedCopy(COPY)
  const [rawLogs, setRawLogs] = useState('')
  const [format, setFormat] = useState<LogFormat>('auto')
  const [customPattern, setCustomPattern] = useState(
    '^(?<time>\\S+)\\s+(?<level>\\w+)\\s+(?<source>\\S+)\\s+(?<msg>.+)$',
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [levelFilter, setLevelFilter] = useState<'all' | Severity>('all')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const parsedResult = useMemo(() => {
    const lines = rawLogs
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)

    let regexErr = ''
    let customRe: RegExp | null = null
    if (format === 'custom') {
      try {
        customRe = new RegExp(customPattern)
      } catch {
        regexErr = t.regexError
      }
    }

    const activeFormat =
      format === 'auto' ? detectFormat(lines) : format === 'custom' ? 'custom' : format

    const rows: ParsedLogRow[] = lines.map((raw, index) => {
      const lineNo = index + 1
      if (activeFormat === 'nginx') {
        const m = raw.match(NGINX_RE)
        if (m) {
          const statusNum = Number(m[4])
          return {
            lineNo,
            raw,
            timestamp: m[2],
            level: normalizeSeverity('', statusNum),
            source: m[1],
            statusOrCode: m[4],
            message: m[3],
            fields: { ip: m[1], time: m[2], request: m[3], status: m[4], bytes: m[5] },
          }
        }
      } else if (activeFormat === 'json') {
        try {
          const obj = JSON.parse(raw) as Record<string, unknown>
          const fields: Record<string, string> = {}
          for (const [k, v] of Object.entries(obj)) {
            fields[k] = typeof v === 'string' ? v : JSON.stringify(v)
          }
          const statusNum = Number(obj.status ?? obj.statusCode)
          const levelStr = String(obj.level ?? obj.severity ?? '')
          return {
            lineNo,
            raw,
            timestamp: String(obj.timestamp ?? obj.time ?? obj.ts ?? '—'),
            level: normalizeSeverity(levelStr, Number.isFinite(statusNum) ? statusNum : undefined),
            source: String(obj.service ?? obj.host ?? obj.ip ?? 'json'),
            statusOrCode: obj.status !== undefined ? String(obj.status) : levelStr || '—',
            message: String(obj.msg ?? obj.message ?? obj.path ?? raw),
            fields,
          }
        } catch {
          // fallback below
        }
      } else if (activeFormat === 'logfmt') {
        const kv = parseLogfmtLine(raw)
        if (Object.keys(kv).length > 0) {
          const statusNum = Number(kv.status)
          return {
            lineNo,
            raw,
            timestamp: kv.ts ?? kv.time ?? kv.timestamp ?? '—',
            level: normalizeSeverity(kv.level ?? kv.lvl ?? '', Number.isFinite(statusNum) ? statusNum : undefined),
            source: kv.service ?? kv.app ?? kv.host ?? 'app',
            statusOrCode: kv.status ?? kv.code ?? '—',
            message: kv.err ?? kv.msg ?? kv.path ?? raw,
            fields: kv,
          }
        }
      } else if (activeFormat === 'syslog') {
        const m5424 = raw.match(SYSLOG_5424_RE)
        if (m5424) {
          const msg = m5424[9] ?? ''
          return {
            lineNo,
            raw,
            timestamp: m5424[3],
            level: syslogSeverityFromPri(m5424[1], msg),
            source: m5424[5] !== '-' ? `${m5424[4]}/${m5424[5]}` : m5424[4],
            statusOrCode: m5424[7] !== '-' ? m5424[7] : '—',
            message: msg || (m5424[8] !== '-' ? m5424[8] : raw),
            fields: {
              pri: m5424[1],
              version: m5424[2],
              time: m5424[3],
              host: m5424[4],
              app: m5424[5],
              procId: m5424[6],
              msgId: m5424[7],
              sd: m5424[8],
              msg,
            },
          }
        }
        const m3164 = raw.match(SYSLOG_3164_RE)
        if (m3164) {
          return {
            lineNo,
            raw,
            timestamp: m3164[2],
            level: syslogSeverityFromPri(m3164[1], m3164[5]),
            source: `${m3164[3]}/${m3164[4]}`,
            statusOrCode: '—',
            message: m3164[5],
            fields: {
              ...(m3164[1] !== undefined ? { pri: m3164[1] } : {}),
              time: m3164[2],
              host: m3164[3],
              proc: m3164[4],
              msg: m3164[5],
            },
          }
        }
      } else if (activeFormat === 'custom' && customRe) {
        const m = raw.match(customRe)
        if (m?.groups) {
          const g = m.groups
          const statusNum = Number(g.status ?? g.code)
          return {
            lineNo,
            raw,
            timestamp: g.time ?? g.ts ?? g.timestamp ?? '—',
            level: normalizeSeverity(g.level ?? '', Number.isFinite(statusNum) ? statusNum : undefined),
            source: g.source ?? g.service ?? g.ip ?? 'custom',
            statusOrCode: g.status ?? g.code ?? '—',
            message: g.msg ?? g.message ?? raw,
            fields: { ...g },
          }
        }
      }

      return {
        lineNo,
        raw,
        timestamp: '—',
        level: normalizeSeverity(raw),
        source: 'raw',
        statusOrCode: '—',
        message: raw,
        fields: { raw },
      }
    })

    return { rows, activeFormat, regexErr }
  }, [rawLogs, format, customPattern, t.regexError])

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return parsedResult.rows.filter((row) => {
      if (levelFilter !== 'all' && row.level !== levelFilter) return false
      if (!q) return true
      return (
        row.raw.toLowerCase().includes(q) ||
        row.source.toLowerCase().includes(q) ||
        row.statusOrCode.toLowerCase().includes(q) ||
        row.message.toLowerCase().includes(q)
      )
    })
  }, [parsedResult.rows, levelFilter, searchQuery])

  const facets = useMemo(() => {
    const levels: Record<Severity, number> = { error: 0, warn: 0, info: 0, debug: 0 }
    const sources = new Map<string, number>()
    const codes = new Map<string, number>()
    for (const r of filteredRows) {
      levels[r.level]++
      sources.set(r.source, (sources.get(r.source) ?? 0) + 1)
      if (r.statusOrCode !== '—') {
        codes.set(r.statusOrCode, (codes.get(r.statusOrCode) ?? 0) + 1)
      }
    }
    const topSources = Array.from(sources.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
    const topCodes = Array.from(codes.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
    return { levels, topSources, topCodes }
  }, [filteredRows])

  const markdownTable = useMemo(() => {
    if (filteredRows.length === 0) return ''
    const head = `| # | Time | Level | Source | Status | Message |\n| --- | --- | --- | --- | --- | --- |`
    const body = filteredRows
      .slice(0, 200)
      .map(
        (r) =>
          `| ${r.lineNo} | ${r.timestamp} | ${r.level.toUpperCase()} | ${r.source} | ${r.statusOrCode} | ${r.message.replaceAll('|', '\\|')} |`,
      )
    return [head, ...body].join('\n')
  }, [filteredRows])

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportCsv = () => {
    const lines = [
      'Line,Timestamp,Level,Source,Status,Message',
      ...filteredRows.map(
        (r) =>
          `${r.lineNo},"${r.timestamp.replaceAll('"', '""')}",${r.level},"${r.source.replaceAll('"', '""')}","${r.statusOrCode.replaceAll('"', '""')}","${r.message.replaceAll('"', '""')}"`,
      ),
    ]
    downloadFile(lines.join('\n'), 'parsed-logs.csv', 'text/csv;charset=utf-8')
  }

  const exportJson = () => {
    downloadFile(
      JSON.stringify(
        filteredRows.map(({ lineNo, timestamp, level, source, statusOrCode, message, fields }) => ({
          lineNo,
          timestamp,
          level,
          source,
          statusOrCode,
          message,
          fields,
        })),
        null,
        2,
      ),
      'parsed-logs.json',
      'application/json;charset=utf-8',
    )
  }

  const levelTone = (lvl: Severity) =>
    lvl === 'error' ? 'danger' : lvl === 'warn' ? 'accent' : lvl === 'debug' ? 'accent2' : 'neutral'

  const totalCount = Math.max(1, filteredRows.length)

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t.statTotal} value={parsedResult.rows.length} />
        <StatTile label={t.statMatched} value={filteredRows.length} />
        <StatTile label={t.statErrors} value={facets.levels.error} />
        <StatTile
          label={t.statFormat}
          value={parsedResult.rows.length > 0 ? parsedResult.activeFormat.toUpperCase() : '—'}
        />
      </div>

      <ToolPanel
        eyebrow={t.eyebrowInput}
        title={t.titleInput}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton variant="ghost" size="sm" onClick={() => setRawLogs(SAMPLE_NGINX)}>
              <Sparkles className="h-3 w-3" />
              <span>{t.sampleNginx}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setRawLogs(SAMPLE_LOGFMT)}>
              <span>{t.sampleLogfmt}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setRawLogs(SAMPLE_JSON)}>
              <span>{t.sampleJson}</span>
            </ToolButton>
            <input
              ref={fileInputRef}
              type="file"
              accept=".log,.txt,.json,.jsonl,text/plain"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                void f.text().then((txt) => setRawLogs(txt))
              }}
            />
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t.uploadFile}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <ToolField label={t.formatLabel}>
              <ToolSelect
                value={format}
                onChange={(e) => setFormat(e.target.value as LogFormat)}
              >
                <option value="auto">{t.formatAuto}</option>
                <option value="nginx">{t.formatNginx}</option>
                <option value="logfmt">{t.formatLogfmt}</option>
                <option value="json">{t.formatJson}</option>
                <option value="syslog">{t.formatSyslog}</option>
                <option value="custom">{t.formatCustom}</option>
              </ToolSelect>
            </ToolField>

            {format === 'custom' && (
              <ToolField
                label={t.customRegexLabel}
                hint={t.customRegexHint}
                className="sm:col-span-2"
              >
                <ToolInput
                  value={customPattern}
                  onChange={(e) => setCustomPattern(e.target.value)}
                  className="pt-mono text-xs"
                />
              </ToolField>
            )}
          </div>

          {parsedResult.regexErr && (
            <p className="text-xs font-medium text-[var(--pt-danger)]">{parsedResult.regexErr}</p>
          )}

          <ToolTextarea
            rows={7}
            value={rawLogs}
            onChange={(e) => setRawLogs(e.target.value)}
            placeholder={SAMPLE_NGINX}
            className="pt-mono text-xs"
          />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={t.eyebrowStats} title={t.titleStats}>
        <div className="space-y-4">
          {/* Severity distribution bar */}
          <div className="space-y-2">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
              {(
                [
                  { key: 'info', color: '#10b981' },
                  { key: 'debug', color: '#8b5cf6' },
                  { key: 'warn', color: '#f59e0b' },
                  { key: 'error', color: '#ef4444' },
                ] as const
              ).map((seg) => {
                const count = facets.levels[seg.key]
                if (!count) return null
                return (
                  <div
                    key={seg.key}
                    style={{
                      width: `${(count / totalCount) * 100}%`,
                      backgroundColor: seg.color,
                    }}
                    title={`${seg.key.toUpperCase()}: ${count}`}
                  />
                )
              })}
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {(['error', 'warn', 'info', 'debug'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter((prev) => (prev === lvl ? 'all' : lvl))}
                  className="cursor-pointer"
                >
                  <ToolBadge tone={levelFilter === lvl ? 'accent' : levelTone(lvl)}>
                    {lvl.toUpperCase()}: {facets.levels[lvl]}
                  </ToolBadge>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <div className="pt-label flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5" />
                <span>{t.topSources}</span>
              </div>
              {facets.topSources.map(([src, cnt]) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSearchQuery(src)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-left text-xs hover:border-[var(--pt-accent)]"
                >
                  <span className="pt-mono truncate text-[var(--pt-ink)]">{src}</span>
                  <span className="pt-mono font-semibold text-[var(--pt-accent)]">{cnt}</span>
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="pt-label flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5" />
                <span>{t.topCodes}</span>
              </div>
              {facets.topCodes.length > 0 ? (
                facets.topCodes.map(([code, cnt]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSearchQuery(code)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-left text-xs hover:border-[var(--pt-accent)]"
                  >
                    <span className="pt-mono text-[var(--pt-ink)]">{code}</span>
                    <span className="pt-mono font-semibold text-[var(--pt-accent)]">{cnt}</span>
                  </button>
                ))
              ) : (
                <p className="text-xs text-[var(--pt-ink-muted)]">—</p>
              )}
            </div>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={t.eyebrowTable}
        title={t.titleTable}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={markdownTable} label={t.copyMd} />
            <ToolButton variant="ghost" size="sm" onClick={exportCsv} disabled={filteredRows.length === 0}>
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportCsv}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={exportJson} disabled={filteredRows.length === 0}>
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportJson}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="mb-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
          <ToolField label={t.filterSearch}>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
              <ToolInput
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 text-xs"
              />
            </div>
          </ToolField>

          <ToolField label={t.filterLevel}>
            <ToolSelect
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as 'all' | Severity)}
            >
              <option value="all">{t.levelAll}</option>
              <option value="error">ERROR / 5xx</option>
              <option value="warn">WARN / 4xx</option>
              <option value="info">INFO / 2xx</option>
              <option value="debug">DEBUG</option>
            </ToolSelect>
          </ToolField>
        </div>

        {filteredRows.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">{t.noRows}</p>
        ) : (
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-2 pr-2 font-semibold">{t.colLine}</th>
                  <th className="py-2 pr-3 font-semibold">{t.colTime}</th>
                  <th className="py-2 pr-3 font-semibold">{t.colLevel}</th>
                  <th className="py-2 pr-3 font-semibold">{t.colSource}</th>
                  <th className="py-2 pr-3 font-semibold">{t.colCode}</th>
                  <th className="py-2 font-semibold">{t.colMsg}</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.slice(0, 250).map((row) => (
                  <tr
                    key={row.lineNo}
                    className="border-b border-[var(--pt-border-subtle)] align-top pt-mono text-xs"
                  >
                    <td className="py-1.5 pr-2 text-[var(--pt-ink-muted)]">{row.lineNo}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap text-[var(--pt-ink-soft)]">
                      {row.timestamp}
                    </td>
                    <td className="py-1.5 pr-3">
                      <ToolBadge tone={levelTone(row.level)}>{row.level}</ToolBadge>
                    </td>
                    <td className="py-1.5 pr-3 whitespace-nowrap text-[var(--pt-ink)]">
                      {row.source}
                    </td>
                    <td className="py-1.5 pr-3 whitespace-nowrap font-semibold text-[var(--pt-accent)]">
                      {row.statusOrCode}
                    </td>
                    <td className="py-1.5 break-all text-[var(--pt-ink)]">{row.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
