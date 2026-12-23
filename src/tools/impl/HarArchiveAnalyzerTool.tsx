import {
  AlertTriangle,
  Download,
  Filter,
  Gauge,
  Globe2,
  Search,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface HarHeader {
  name: string
  value: string
}

interface HarTimings {
  blocked?: number
  dns?: number
  connect?: number
  ssl?: number
  send?: number
  wait?: number
  receive?: number
}

interface HarEntry {
  startedDateTime: string
  time: number
  request: {
    method: string
    url: string
    headers?: HarHeader[]
    queryString?: HarHeader[]
    postData?: { mimeType?: string; text?: string }
  }
  response: {
    status: number
    statusText?: string
    headers?: HarHeader[]
    content?: { size?: number; mimeType?: string; text?: string }
    bodySize?: number
    _transferSize?: number
  }
  timings?: HarTimings
}

interface ParsedEntry {
  idx: number
  method: string
  url: string
  host: string
  path: string
  status: number
  mimeType: string
  resourceType: 'doc' | 'xhr' | 'js' | 'css' | 'img' | 'font' | 'other'
  transferBytes: number
  contentBytes: number
  startMs: number
  durationMs: number
  timings: Required<HarTimings>
  requestHeaders: HarHeader[]
  responseHeaders: HarHeader[]
  queryString: HarHeader[]
  postText?: string
}

const SAMPLE_HAR = JSON.stringify(
  {
    log: {
      version: '1.2',
      creator: { name: 'PaneTool Sample', version: '1.0' },
      entries: [
        {
          startedDateTime: '2026-12-10T08:00:00.000Z',
          time: 142,
          request: {
            method: 'GET',
            url: 'https://panetool.com/',
            headers: [
              { name: 'Accept', value: 'text/html' },
              { name: 'User-Agent', value: 'Mozilla/5.0' },
            ],
          },
          response: {
            status: 200,
            statusText: 'OK',
            headers: [
              { name: 'content-type', value: 'text/html; charset=utf-8' },
              { name: 'content-encoding', value: 'br' },
              { name: 'cache-control', value: 'public, max-age=3600' },
            ],
            content: { size: 42800, mimeType: 'text/html' },
            _transferSize: 12450,
          },
          timings: { dns: 18, connect: 24, ssl: 22, send: 2, wait: 56, receive: 20 },
        },
        {
          startedDateTime: '2026-12-10T08:00:00.150Z',
          time: 265,
          request: {
            method: 'GET',
            url: 'https://panetool.com/assets/app-bundle.js',
            headers: [{ name: 'Accept', value: '*/*' }],
          },
          response: {
            status: 200,
            statusText: 'OK',
            headers: [
              { name: 'content-type', value: 'application/javascript' },
              { name: 'content-encoding', value: 'gzip' },
            ],
            content: { size: 482000, mimeType: 'application/javascript' },
            _transferSize: 148200,
          },
          timings: { dns: 0, connect: 0, ssl: 0, send: 1, wait: 48, receive: 216 },
        },
        {
          startedDateTime: '2026-12-10T08:00:00.165Z',
          time: 89,
          request: {
            method: 'GET',
            url: 'https://panetool.com/assets/theme.css',
            headers: [{ name: 'Accept', value: 'text/css' }],
          },
          response: {
            status: 200,
            statusText: 'OK',
            headers: [{ name: 'content-type', value: 'text/css' }],
            content: { size: 58400, mimeType: 'text/css' },
            _transferSize: 58400,
          },
          timings: { dns: 0, connect: 0, ssl: 0, send: 1, wait: 38, receive: 50 },
        },
        {
          startedDateTime: '2026-12-10T08:00:00.430Z',
          time: 618,
          request: {
            method: 'POST',
            url: 'https://api.panetool.com/v1/search?q=json&limit=20',
            headers: [
              { name: 'content-type', value: 'application/json' },
              { name: 'x-request-id', value: 'req_98a71b' },
            ],
            queryString: [
              { name: 'q', value: 'json' },
              { name: 'limit', value: '20' },
            ],
            postData: { mimeType: 'application/json', text: '{"locale":"zh-CN","category":"data"}' },
          },
          response: {
            status: 200,
            statusText: 'OK',
            headers: [
              { name: 'content-type', value: 'application/json' },
              { name: 'cache-control', value: 'no-store' },
            ],
            content: { size: 19200, mimeType: 'application/json' },
            _transferSize: 6420,
          },
          timings: { dns: 22, connect: 31, ssl: 28, send: 4, wait: 495, receive: 38 },
        },
        {
          startedDateTime: '2026-12-10T08:00:00.510Z',
          time: 195,
          request: {
            method: 'GET',
            url: 'https://cdn.panetool.com/hero-banner.png',
            headers: [{ name: 'Accept', value: 'image/*' }],
          },
          response: {
            status: 200,
            statusText: 'OK',
            headers: [{ name: 'content-type', value: 'image/png' }],
            content: { size: 620400, mimeType: 'image/png' },
            _transferSize: 620400,
          },
          timings: { dns: 15, connect: 19, ssl: 18, send: 1, wait: 42, receive: 100 },
        },
        {
          startedDateTime: '2026-12-10T08:00:00.920Z',
          time: 124,
          request: {
            method: 'GET',
            url: 'https://api.panetool.com/v1/legacy-metrics',
            headers: [{ name: 'Accept', value: 'application/json' }],
          },
          response: {
            status: 404,
            statusText: 'Not Found',
            headers: [{ name: 'content-type', value: 'application/json' }],
            content: { size: 128, mimeType: 'application/json' },
            _transferSize: 310,
          },
          timings: { dns: 0, connect: 0, ssl: 0, send: 1, wait: 118, receive: 5 },
        },
      ],
    },
  },
  null,
  2,
)

function classifyResource(mime: string, url: string): ParsedEntry['resourceType'] {
  const m = mime.toLowerCase()
  if (m.includes('html')) return 'doc'
  if (m.startsWith('image/')) return 'img'
  if (m.includes('font')) return 'font'
  if (m.includes('json') || m.includes('xml') || m.includes('event-stream')) return 'xhr'
  if (m.includes('javascript') || m.includes('ecmascript') || /\.m?js(\?|$)/i.test(url)) return 'js'
  if (m.includes('css') || /\.css(\?|$)/i.test(url)) return 'css'
  if (/\.(png|jpe?g|webp|avif|gif|svg|ico)(\?|$)/i.test(url)) return 'img'
  if (/\.(woff2?|ttf|otf)(\?|$)/i.test(url)) return 'font'
  return 'other'
}

function isErrorStatus(status: number): boolean {
  return status >= 400 || status === 0
}

function normalizeHeaders(raw: unknown): HarHeader[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((h): h is Record<string, unknown> => h !== null && typeof h === 'object')
    .map((h) => ({
      name: typeof h.name === 'string' ? h.name : h.name == null ? '' : String(h.name),
      value: typeof h.value === 'string' ? h.value : h.value == null ? '' : String(h.value),
    }))
}

function nonNegNumber(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function posTime(v: number | undefined): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0
}

function parseHarJson(raw: string): { entries: ParsedEntry[]; totalSpanMs: number; error?: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { entries: [], totalSpanMs: 0 }
  try {
    const data = JSON.parse(trimmed) as { log?: { entries?: HarEntry[] } }
    const rawEntries = data?.log?.entries
    if (!Array.isArray(rawEntries)) {
      return { entries: [], totalSpanMs: 0, error: 'Missing log.entries[] array in HAR JSON.' }
    }

    let minStart = Infinity
    const parsedTimestamps = rawEntries.map((e) => {
      const ts =
        e && typeof e === 'object' && typeof e.startedDateTime === 'string'
          ? Date.parse(e.startedDateTime)
          : NaN
      if (Number.isFinite(ts) && ts < minStart) minStart = ts
      return ts
    })
    if (!Number.isFinite(minStart)) minStart = 0

    let maxEnd = 0
    const entries: ParsedEntry[] = rawEntries.map((e, idx) => {
      const safeEntry = e && typeof e === 'object' ? e : ({} as Partial<HarEntry>)
      const rawTs = parsedTimestamps[idx]
      const startMs = Number.isFinite(rawTs) ? Math.max(0, rawTs - minStart) : 0
      const durationMs = nonNegNumber(safeEntry.time, 0)
      if (startMs + durationMs > maxEnd) maxEnd = startMs + durationMs

      const url =
        typeof safeEntry.request?.url === 'string'
          ? safeEntry.request.url
          : safeEntry.request?.url == null
            ? ''
            : String(safeEntry.request.url)

      let host = ''
      let path = url
      try {
        const u = new URL(url || 'http://invalid')
        host = u.host
        path = u.pathname + u.search
      } catch {
        // keep fallback
      }

      const method = (
        typeof safeEntry.request?.method === 'string'
          ? safeEntry.request.method
          : safeEntry.request?.method == null
            ? 'GET'
            : String(safeEntry.request.method)
      ).toUpperCase()

      const rawStatus = Number(safeEntry.response?.status)
      const status = Number.isFinite(rawStatus) ? rawStatus : 0
      const mimeType =
        typeof safeEntry.response?.content?.mimeType === 'string'
          ? safeEntry.response.content.mimeType
          : ''
      const contentBytes = nonNegNumber(safeEntry.response?.content?.size, 0)
      const bodySize = nonNegNumber(safeEntry.response?.bodySize, 0)
      const transferBytes =
        safeEntry.response?._transferSize != null
          ? nonNegNumber(safeEntry.response._transferSize, 0)
          : bodySize > 0
            ? bodySize
            : contentBytes

      const rawPostText = safeEntry.request?.postData?.text
      const postText = rawPostText != null ? String(rawPostText) : undefined

      const t = safeEntry.timings && typeof safeEntry.timings === 'object' ? safeEntry.timings : {}
      return {
        idx,
        method,
        url,
        host,
        path,
        status,
        mimeType,
        resourceType: classifyResource(mimeType, url),
        transferBytes,
        contentBytes,
        startMs,
        durationMs,
        timings: {
          blocked: posTime(t.blocked),
          dns: posTime(t.dns),
          connect: posTime(t.connect),
          ssl: posTime(t.ssl),
          send: posTime(t.send),
          wait: posTime(t.wait),
          receive: posTime(t.receive),
        },
        requestHeaders: normalizeHeaders(safeEntry.request?.headers),
        responseHeaders: normalizeHeaders(safeEntry.response?.headers),
        queryString: normalizeHeaders(safeEntry.request?.queryString),
        postText,
      }
    })

    return { entries, totalSpanMs: Math.max(1, maxEnd) }
  } catch (err) {
    return {
      entries: [],
      totalSpanMs: 0,
      error: err instanceof Error ? err.message : 'Invalid JSON',
    }
  }
}

function buildCurlCommand(entry: ParsedEntry): string {
  const safeUrl = String(entry.url ?? '')
  const safeMethod = String(entry.method ?? 'GET')
  const parts = [`curl -X ${safeMethod} '${safeUrl.replace(/'/g, "'\\''")}'`]
  for (const h of entry.requestHeaders ?? []) {
    const name = String(h?.name ?? '')
    const value = String(h?.value ?? '')
    if (!name || name.startsWith(':')) continue
    parts.push(`  -H '${name}: ${value.replace(/'/g, "'\\''")}'`)
  }
  if (entry.postText) {
    parts.push(`  --data-raw '${String(entry.postText).replace(/'/g, "'\\''")}'`)
  }
  return parts.join(' \\\n')
}

const COPY: Record<
  LocaleId,
  {
    sourceTitle: string
    uploadBtn: string
    sampleBtn: string
    clearBtn: string
    exportCsvBtn: string
    statRequests: string
    statTransfer: string
    statSpan: string
    statErrors: string
    waterfallTitle: string
    searchPlaceholder: string
    allTypes: string
    allStatuses: string
    errorsOnly: string
    slowOnly: string
    domainsTitle: string
    auditTitle: string
    detailTitle: string
    curlTab: string
    headersTab: string
    timingsTab: string
    noSelection: string
    auditOk: string
    colStatus: string
    colMethod: string
    colUrl: string
    colSize: string
    colTime: string
    colWaterfall: string
  }
> = {
  en: {
    sourceTitle: 'HAR Archive Input (.har JSON)',
    uploadBtn: 'Load .har File',
    sampleBtn: 'Load Sample',
    clearBtn: 'Clear',
    exportCsvBtn: 'Export CSV',
    statRequests: 'Requests',
    statTransfer: 'Total Transfer',
    statSpan: 'Waterfall Span',
    statErrors: '4xx / 5xx Errors',
    waterfallTitle: 'Network Waterfall & Request Filter',
    searchPlaceholder: 'Filter by URL, host, or path...',
    allTypes: 'All Types',
    allStatuses: 'All Statuses',
    errorsOnly: 'Errors (4xx/5xx)',
    slowOnly: 'Slow (> 300ms)',
    domainsTitle: 'Domain Breakdown',
    auditTitle: 'Performance & Transfer Audit',
    detailTitle: 'Selected Request Inspector',
    curlTab: 'cURL Command',
    headersTab: 'Headers & Body',
    timingsTab: 'Timings',
    noSelection: 'Click any row in the waterfall table above to inspect headers, timings, and cURL.',
    auditOk: 'No major issues detected in this HAR trace.',
    colStatus: 'Status',
    colMethod: 'Method',
    colUrl: 'Path / Host',
    colSize: 'Size',
    colTime: 'Time',
    colWaterfall: 'Waterfall',
  },
  'zh-CN': {
    sourceTitle: 'HAR 抓包文件导入（.har JSON）',
    uploadBtn: '导入 .har 文件',
    sampleBtn: '加载示例',
    clearBtn: '清空',
    exportCsvBtn: '导出 CSV',
    statRequests: '请求总数',
    statTransfer: '总传输体积',
    statSpan: '瀑布流总耗时',
    statErrors: '4xx / 5xx 异常',
    waterfallTitle: '请求瀑布流与多维筛选',
    searchPlaceholder: '按 URL、域名或路径过滤...',
    allTypes: '全部资源类型',
    allStatuses: '全部状态',
    errorsOnly: '仅错误 (4xx/5xx)',
    slowOnly: '仅慢请求 (> 300ms)',
    domainsTitle: '域名耗时与流量分布',
    auditTitle: '性能与压缩体检报告',
    detailTitle: '单条请求详情与 cURL 生成',
    curlTab: 'cURL 命令',
    headersTab: '请求 / 响应头',
    timingsTab: '阶段耗时',
    noSelection: '点击上方瀑布流中的任意请求行，即可查看完整 Headers、Timing 分解并一键复制 cURL。',
    auditOk: '本次 HAR 抓包未发现明显性能或错误问题。',
    colStatus: '状态',
    colMethod: '方法',
    colUrl: '请求路径 / 域名',
    colSize: '体积',
    colTime: '耗时',
    colWaterfall: '瀑布流时间线',
  },
  ja: {
    sourceTitle: 'HAR キャプチャ入力（.har JSON）',
    uploadBtn: '.har 読込',
    sampleBtn: 'サンプル読込',
    clearBtn: 'クリア',
    exportCsvBtn: 'CSV 出力',
    statRequests: 'リクエスト数',
    statTransfer: '総転送量',
    statSpan: '総スパン時間',
    statErrors: '4xx / 5xx エラー',
    waterfallTitle: 'ウォーターフォール & フィルター',
    searchPlaceholder: 'URL・ホスト・パスで絞り込み...',
    allTypes: '全タイプ',
    allStatuses: '全ステータス',
    errorsOnly: 'エラーのみ (4xx/5xx)',
    slowOnly: '低速 (> 300ms)',
    domainsTitle: 'ドメイン別集計',
    auditTitle: 'パフォーマンス監査',
    detailTitle: '選択リクエスト詳細',
    curlTab: 'cURL コマンド',
    headersTab: 'ヘッダー & 本文',
    timingsTab: 'タイミング内訳',
    noSelection: '上のテーブルからリクエストを選択するとヘッダー・タイミング・cURL を確認できます。',
    auditOk: '重大なパフォーマンス問題やエラーは検出されませんでした。',
    colStatus: '状態',
    colMethod: 'メソッド',
    colUrl: 'パス / ホスト',
    colSize: 'サイズ',
    colTime: '時間',
    colWaterfall: 'ウォーターフォール',
  },
}

export function HarArchiveAnalyzerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileRef = useRef<HTMLInputElement>(null)
  const [rawHar, setRawHar] = useState('')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'errors' | 'slow'>('all')
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [detailTab, setDetailTab] = useState<'curl' | 'headers' | 'timings'>('curl')

  const parsed = useMemo(() => parseHarJson(rawHar), [rawHar])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return parsed.entries.filter((e) => {
      if (typeFilter !== 'all' && e.resourceType !== typeFilter) return false
      if (statusFilter === 'errors' && !isErrorStatus(e.status)) return false
      if (statusFilter === 'slow' && e.durationMs <= 300) return false
      if (q && !e.url.toLowerCase().includes(q) && !e.method.toLowerCase().includes(q)) return false
      return true
    })
  }, [parsed.entries, query, typeFilter, statusFilter])

  const totals = useMemo(() => {
    let transfer = 0
    let errors = 0
    for (const e of parsed.entries) {
      transfer += e.transferBytes
      if (isErrorStatus(e.status)) errors++
    }
    return { transfer, errors }
  }, [parsed.entries])

  const domainStats = useMemo(() => {
    const map = new Map<string, { host: string; count: number; bytes: number; time: number }>()
    for (const e of parsed.entries) {
      const key = e.host || '(unknown)'
      const cur = map.get(key) ?? { host: key, count: 0, bytes: 0, time: 0 }
      cur.count++
      cur.bytes += e.transferBytes
      cur.time += e.durationMs
      map.set(key, cur)
    }
    return [...map.values()].sort((a, b) => b.bytes - a.bytes)
  }, [parsed.entries])

  const auditFindings = useMemo(() => {
    const list: Array<{ tone: 'danger' | 'accent'; text: string }> = []
    const errList = parsed.entries.filter((e) => isErrorStatus(e.status))
    if (errList.length > 0) {
      list.push({
        tone: 'danger',
        text: `${errList.length} failed request(s) (HTTP 4xx/5xx/network): ${errList.slice(0, 2).map((e) => `${e.status || 'ERR'} ${e.path}`).join(', ')}`,
      })
    }
    const slowTtfb = parsed.entries.filter((e) => e.timings.wait > 400)
    if (slowTtfb.length > 0) {
      let maxWait = 0
      for (const e of slowTtfb) {
        if (e.timings.wait > maxWait) maxWait = e.timings.wait
      }
      list.push({
        tone: 'accent',
        text: `${slowTtfb.length} slow TTFB request(s) > 400ms (max ${Math.round(maxWait)}ms).`,
      })
    }
    const heavyAssets = parsed.entries.filter((e) => e.transferBytes > 250 * 1024)
    if (heavyAssets.length > 0) {
      list.push({
        tone: 'accent',
        text: `${heavyAssets.length} heavy payload(s) > 250 KB: ${heavyAssets.map((e) => `${e.path} (${formatBytes(e.transferBytes)})`).slice(0, 2).join(', ')}`,
      })
    }
    const uncompressedText = parsed.entries.filter((e) => {
      if (!['doc', 'js', 'css', 'xhr'].includes(e.resourceType) || e.contentBytes < 10 * 1024) return false
      const enc = e.responseHeaders.find((h) => h.name.toLowerCase() === 'content-encoding')?.value
      return !enc
    })
    if (uncompressedText.length > 0) {
      list.push({
        tone: 'accent',
        text: `${uncompressedText.length} large text asset(s) missing gzip/br Content-Encoding header.`,
      })
    }
    return list
  }, [parsed.entries])

  const selectedEntry = useMemo(
    () => parsed.entries.find((e) => e.idx === selectedIdx) ?? parsed.entries[0] ?? null,
    [parsed.entries, selectedIdx],
  )

  const handleFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawHar(reader.result)
        setSelectedIdx(0)
      }
    }
    reader.readAsText(file)
  }

  const handleExportCsv = () => {
    if (filtered.length === 0) return
    const header = 'Index,Method,Status,Type,Host,URL,TransferBytes,DurationMs,TTFB_Ms'
    const rows = filtered.map((e) =>
      [
        e.idx + 1,
        e.method,
        e.status,
        e.resourceType,
        `"${e.host.replace(/"/g, '""')}"`,
        `"${e.url.replace(/"/g, '""')}"`,
        e.transferBytes,
        Math.round(e.durationMs),
        Math.round(e.timings.wait),
      ].join(','),
    )
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'har-report.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statRequests} value={parsed.entries.length} />
        <StatTile label={copy.statTransfer} value={formatBytes(totals.transfer)} />
        <StatTile label={copy.statSpan} value={`${Math.round(parsed.totalSpanMs)} ms`} />
        <StatTile label={copy.statErrors} value={totals.errors} />
      </div>

      <ToolPanel
        title={copy.sourceTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={fileRef}
              type="file"
              accept=".har,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleFile(f)
                e.target.value = ''
              }}
            />
            <ToolButton size="sm" variant="primary" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {copy.uploadBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => {
                setRawHar(SAMPLE_HAR)
                setSelectedIdx(3)
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={handleExportCsv} disabled={filtered.length === 0}>
              <Download className="h-3.5 w-3.5" />
              {copy.exportCsvBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setRawHar('')
                setSelectedIdx(null)
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <ToolTextarea
          rows={4}
          value={rawHar}
          onChange={(e) => setRawHar(e.target.value)}
          placeholder={SAMPLE_HAR}
          className="w-full pt-mono text-xs"
        />
        {parsed.error && (
          <div className="mt-2 flex items-center gap-2 text-xs text-[var(--pt-danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{parsed.error}</span>
          </div>
        )}
      </ToolPanel>

      <ToolPanel
        title={copy.waterfallTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
              <ToolInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-48 pl-8 py-1.5 text-xs"
              />
            </div>
            <ToolSelect
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="py-1.5 text-xs"
            >
              <option value="all">{copy.allTypes}</option>
              <option value="doc">HTML / Doc</option>
              <option value="xhr">XHR / JSON</option>
              <option value="js">JS</option>
              <option value="css">CSS</option>
              <option value="img">Image</option>
              <option value="font">Font</option>
              <option value="other">Other</option>
            </ToolSelect>
            <ToolSelect
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'errors' | 'slow')}
              className="py-1.5 text-xs"
            >
              <option value="all">{copy.allStatuses}</option>
              <option value="errors">{copy.errorsOnly}</option>
              <option value="slow">{copy.slowOnly}</option>
            </ToolSelect>
          </div>
        }
      >
        {filtered.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--pt-ink-muted)]">
            <Filter className="h-4 w-4" />
            <span>No matching entries.</span>
          </div>
        ) : (
          <div className="max-h-[380px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="w-16 py-2 pr-2 pt-mono">{copy.colStatus}</th>
                  <th className="w-16 py-2 pr-2 pt-mono">{copy.colMethod}</th>
                  <th className="py-2 pr-3">{copy.colUrl}</th>
                  <th className="w-20 py-2 pr-3 text-right pt-mono">{copy.colSize}</th>
                  <th className="w-20 py-2 pr-3 text-right pt-mono">{copy.colTime}</th>
                  <th className="w-48 py-2 pt-mono">{copy.colWaterfall}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 300).map((e) => {
                  const leftPct = Math.min(98, (e.startMs / parsed.totalSpanMs) * 100)
                  const widthPct = Math.max(1.5, Math.min(100 - leftPct, (e.durationMs / parsed.totalSpanMs) * 100))
                  const isSelected = selectedEntry?.idx === e.idx
                  const statusTone =
                    isErrorStatus(e.status)
                      ? 'danger'
                      : e.status >= 300
                        ? 'accent2'
                        : 'success'

                  return (
                    <tr
                      key={e.idx}
                      onClick={() => setSelectedIdx(e.idx)}
                      className={`cursor-pointer border-b border-[var(--pt-border-subtle)] transition-colors ${
                        isSelected ? 'bg-[var(--pt-surface-elevated)]' : 'hover:bg-[var(--pt-surface-alt)]'
                      }`}
                    >
                      <td className="py-2 pr-2">
                        <ToolBadge tone={statusTone}>{e.status || 'ERR'}</ToolBadge>
                      </td>
                      <td className="py-2 pr-2 pt-mono font-semibold">{e.method}</td>
                      <td className="max-w-[260px] py-2 pr-3">
                        <div className="truncate font-medium text-[var(--pt-ink)]" title={e.url}>
                          {e.path || e.url}
                        </div>
                        <div className="truncate text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {e.host} · {e.resourceType.toUpperCase()}
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-right pt-mono">{formatBytes(e.transferBytes)}</td>
                      <td className="py-2 pr-3 text-right pt-mono">{Math.round(e.durationMs)} ms</td>
                      <td className="py-2">
                        <div className="relative h-4 w-full overflow-hidden rounded bg-[var(--pt-surface-alt)]">
                          <div
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            className={`absolute top-0.5 bottom-0.5 rounded-sm ${
                              isErrorStatus(e.status)
                                ? 'bg-[var(--pt-danger)]'
                                : e.durationMs > 300
                                  ? 'bg-[var(--pt-accent)]'
                                  : 'bg-[var(--pt-accent-2)]'
                            }`}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel title={copy.domainsTitle}>
          <div className="space-y-2 text-xs">
            {domainStats.map((d) => {
              const pct = totals.transfer > 0 ? Math.round((d.bytes / totals.transfer) * 100) : 0
              return (
                <div key={d.host} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 truncate font-medium">
                      <Globe2 className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                      <span className="truncate">{d.host}</span>
                    </span>
                    <span className="pt-mono whitespace-nowrap text-[var(--pt-ink-muted)]">
                      {d.count} req · {formatBytes(d.bytes)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                    <div
                      style={{ width: `${Math.max(2, pct)}%` }}
                      className="h-full rounded-full bg-[var(--pt-accent)]"
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </ToolPanel>

        <ToolPanel title={copy.auditTitle}>
          {auditFindings.length === 0 ? (
            <div className="flex items-center gap-2 py-4 text-xs text-[var(--pt-ink-muted)]">
              <Gauge className="h-4 w-4 text-[var(--pt-success)]" />
              <span>{copy.auditOk}</span>
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {auditFindings.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5"
                >
                  <ToolBadge tone={item.tone}>{item.tone === 'danger' ? 'ERR' : 'PERF'}</ToolBadge>
                  <span className="leading-relaxed">{item.text}</span>
                </div>
              ))}
            </div>
          )}
        </ToolPanel>
      </div>

      <ToolPanel
        title={copy.detailTitle}
        eyebrow={selectedEntry ? `${selectedEntry.method} ${selectedEntry.url}` : undefined}
        actions={
          selectedEntry ? (
            <div className="flex items-center gap-1.5">
              <ToolButton
                size="sm"
                variant={detailTab === 'curl' ? 'primary' : 'ghost'}
                onClick={() => setDetailTab('curl')}
              >
                <Terminal className="h-3.5 w-3.5" />
                {copy.curlTab}
              </ToolButton>
              <ToolButton
                size="sm"
                variant={detailTab === 'headers' ? 'primary' : 'ghost'}
                onClick={() => setDetailTab('headers')}
              >
                {copy.headersTab}
              </ToolButton>
              <ToolButton
                size="sm"
                variant={detailTab === 'timings' ? 'primary' : 'ghost'}
                onClick={() => setDetailTab('timings')}
              >
                {copy.timingsTab}
              </ToolButton>
              {detailTab === 'curl' && <CopyButton value={buildCurlCommand(selectedEntry)} />}
            </div>
          ) : undefined
        }
      >
        {!selectedEntry ? (
          <div className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">{copy.noSelection}</div>
        ) : detailTab === 'curl' ? (
          <CodeOutput value={buildCurlCommand(selectedEntry)} copyable={false} />
        ) : detailTab === 'headers' ? (
          <div className="grid gap-4 md:grid-cols-2 text-xs">
            <div className="space-y-1.5">
              <div className="pt-label">Request Headers ({selectedEntry.requestHeaders.length})</div>
              <div className="max-h-56 overflow-auto rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5 pt-mono text-xs space-y-1">
                {selectedEntry.requestHeaders.map((h, i) => (
                  <div key={i} className="break-all">
                    <span className="font-semibold text-[var(--pt-accent)]">{h.name}:</span> {h.value}
                  </div>
                ))}
                {selectedEntry.postText && (
                  <div className="mt-2 border-t border-[var(--pt-border-subtle)] pt-2">
                    <div className="font-semibold text-[var(--pt-ink-muted)]">Body:</div>
                    <pre className="whitespace-pre-wrap break-all">{selectedEntry.postText}</pre>
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="pt-label">Response Headers ({selectedEntry.responseHeaders.length})</div>
              <div className="max-h-56 overflow-auto rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5 pt-mono text-xs space-y-1">
                {selectedEntry.responseHeaders.map((h, i) => (
                  <div key={i} className="break-all">
                    <span className="font-semibold text-[var(--pt-accent-2)]">{h.name}:</span> {h.value}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {(
              [
                ['Blocked', selectedEntry.timings.blocked],
                ['DNS', selectedEntry.timings.dns],
                ['Connect', selectedEntry.timings.connect],
                ['TLS/SSL', selectedEntry.timings.ssl],
                ['Send', selectedEntry.timings.send],
                ['TTFB (Wait)', selectedEntry.timings.wait],
                ['Download', selectedEntry.timings.receive],
              ] as const
            ).map(([label, val]) => (
              <StatTile key={label} label={label} value={`${Math.round(val)} ms`} />
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
