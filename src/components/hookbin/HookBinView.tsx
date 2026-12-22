import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  Flame,
  Inbox,
  Play,
  RefreshCw,
  Settings2,
  Shield,
  SlidersHorizontal,
  Terminal,
  Trash2,
  Webhook,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolCoCreationSection } from '#/components/catalog/ToolCoCreationSection'
import {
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
import { trackToolOutput } from '#/lib/analytics'
import { formatBytes } from '#/tools/image/imageUtils'
import { stageTextRelay } from '#/tools/omni/payloadRelay'

interface CapturedEvent {
  seq: number
  method: string
  path: string
  query: Record<string, string>
  headers: Record<string, string>
  contentType: string
  body: string
  bodyBytes: number
  truncated: boolean
  sourceIp: string
  receivedAt: number
}

interface ActiveBinState {
  binId: string
  token: string
  responseStatus: number
  responseContentType: string
  responseBody: string
  totalReceived: number
  createdAt: number
  expiresAt: number
}

type InspectorTab = 'body' | 'headers' | 'query' | 'replay'

const SESSION_KEY = 'panetool:hookbin:session:v1'
const POLL_MS = 1600

const HOOKBIN_COPY: Record<
  LocaleId,
  {
    backCatalog: string
    eyebrow: string
    title: string
    subtitle: string
    badgeLive: string
    badgeRing: string
    badgeZeroSignup: string
    statEndpointLabel: string
    statCapturedLabel: string
    statLimitsLabel: string
    statLimitsValue: string
    endpointEyebrow: string
    endpointTitle: string
    copyUrl: string
    copyCurl: string
    copied: string
    sendSampleJson: string
    sendSampleStripe: string
    sendSampleGithub: string
    refreshNow: string
    clearEvents: string
    newBin: string
    pollingActive: string
    pollingPaused: string
    expiresIn: (m: number) => string
    mockToggle: string
    mockStatusLabel: string
    mockContentTypeLabel: string
    mockBodyLabel: string
    mockSaveBtn: string
    mockSavedToast: string
    feedEyebrow: string
    feedTitle: string
    filterPlaceholder: string
    feedEmptyTitle: string
    feedEmptyDesc: string
    inspectorEyebrow: string
    inspectorEmpty: string
    tabBody: string
    tabHeaders: string
    tabQuery: string
    tabReplay: string
    prettyJson: string
    rawText: string
    truncatedWarn: (orig: string) => string
    emptyBody: string
    emptyQuery: string
    replayTargetLabel: string
    copyReplayCurl: string
    relayJson: string
    relayVerify: string
    relayAirlock: string
    relayDrop: string
    downloadBody: string
    copyBody: string
    sourceIpLabel: string
    limitsEyebrow: string
    limitsTitle: string
    limitsItems: ReadonlyArray<{ title: string; desc: string }>
  }
> = {
  en: {
    backCatalog: 'Back to Catalog',
    eyebrow: 'HookBin · Live Temporary Webhook Catcher & Inspector',
    title: 'HookBin — Free Live Webhook Debugger & Request Inspector',
    subtitle:
      'Generate a live public webhook URL instantly with zero signup. Inspect Stripe, GitHub, Slack, or payment callbacks in real time, customize mock responses, generate localhost replay cURL commands, and relay payloads directly into PaneTool JSON & HMAC tools.',
    badgeLive: 'Live Auto-Poll',
    badgeRing: '30 Events · 30 Min TTL',
    badgeZeroSignup: 'Free · No Signup',
    statEndpointLabel: 'Polling Status',
    statCapturedLabel: 'Captured Requests',
    statLimitsLabel: 'Safety Caps',
    statLimitsValue: '64 KB / req · 60 req/min',
    endpointEyebrow: 'Your Live Public Endpoint',
    endpointTitle: 'Point Any Webhook or HTTP Client Here',
    copyUrl: 'Copy URL',
    copyCurl: 'Copy Test cURL',
    copied: 'Copied',
    sendSampleJson: 'Send Test POST',
    sendSampleStripe: 'Simulate Stripe',
    sendSampleGithub: 'Simulate GitHub',
    refreshNow: 'Refresh',
    clearEvents: 'Clear',
    newBin: 'New URL',
    pollingActive: 'Listening (1.6s)',
    pollingPaused: 'Paused (Tab Hidden)',
    expiresIn: (m) => `Expires in ~${m}m`,
    mockToggle: 'Custom Mock Response',
    mockStatusLabel: 'HTTP Status',
    mockContentTypeLabel: 'Content-Type',
    mockBodyLabel: 'Response Body (max 8 KB)',
    mockSaveBtn: 'Save Mock Response',
    mockSavedToast: 'Updated ✓',
    feedEyebrow: 'Incoming Requests',
    feedTitle: 'Captured Stream (Latest 30)',
    filterPlaceholder: 'Filter by method, header, or body…',
    feedEmptyTitle: 'Waiting for incoming requests…',
    feedEmptyDesc:
      'Click "Send Test POST" above or paste the endpoint URL into Stripe, GitHub, Feishu, or curl.',
    inspectorEyebrow: 'Request Inspector',
    inspectorEmpty: 'Select any captured request on the left to inspect its body, headers, and replay cURL.',
    tabBody: 'Body',
    tabHeaders: 'Headers',
    tabQuery: 'Query',
    tabReplay: 'Replay to Localhost',
    prettyJson: 'Pretty JSON',
    rawText: 'Raw',
    truncatedWarn: (orig) => `Body truncated to 64 KB (original payload was ${orig}).`,
    emptyBody: '(empty request body)',
    emptyQuery: '(no query string parameters)',
    replayTargetLabel: 'Local Target URL for cURL Replay',
    copyReplayCurl: 'Copy Replay cURL',
    relayJson: 'JSON Formatter',
    relayVerify: 'HMAC / Webhook Verify',
    relayAirlock: 'AI Airlock',
    relayDrop: 'BurnDrop Share',
    downloadBody: 'Download',
    copyBody: 'Copy Body',
    sourceIpLabel: 'Source',
    limitsEyebrow: 'Built to Stay Fast & Ephemeral',
    limitsTitle: 'Webhook Bin Lifecycle',
    limitsItems: [
      {
        title: 'Zero Signup, Auto-Expiring',
        desc: 'Each URL stays active for 30 minutes (sliding up to 2 hours max) and stores a ring buffer of the latest 30 requests.',
      },
      {
        title: 'Custom Mock Responses',
        desc: 'Return any HTTP 200–599 status and JSON/text payload — handy for verifying Slack, Stripe, or Feishu challenge callbacks.',
      },
      {
        title: 'One-Click Localhost Replay',
        desc: 'Turn any captured production/staging webhook into a ready-to-run cURL command aimed at your local dev server.',
      },
    ],
  },
  'zh-CN': {
    backCatalog: '返回工具目录',
    eyebrow: 'HookBin · 临时 Webhook 实时捕获箱与回调调试器',
    title: 'HookBin — 免费免登录 Webhook 实时捕获与请求抓包调试器',
    subtitle:
      '打开即得一个公网临时回调 URL，实时捕获 Stripe、GitHub、飞书/钉钉机器人、微信支付或任意 HTTP 请求的 Headers 与 Body；支持自定义 Mock 响应、生成一键回放到 localhost 的 cURL 命令，并直接接力进 PaneTool 的 JSON 与 Webhook 验签工具。',
    badgeLive: '实时自动拉取',
    badgeRing: '留最近 30 条 · 30 分钟过期',
    badgeZeroSignup: '免费免登录',
    statEndpointLabel: '监听状态',
    statCapturedLabel: '已捕获请求',
    statLimitsLabel: '单箱限额',
    statLimitsValue: '单包 ≤ 64 KB · 60 次/分',
    endpointEyebrow: '你的专属公网临时回调地址',
    endpointTitle: '把这个 URL 填到任意 Webhook 配置里即可实时接包',
    copyUrl: '复制回调 URL',
    copyCurl: '复制测试 cURL',
    copied: '已复制',
    sendSampleJson: '发测试 POST',
    sendSampleStripe: '模拟 Stripe',
    sendSampleGithub: '模拟 GitHub',
    refreshNow: '立即刷新',
    clearEvents: '清空记录',
    newBin: '换新地址',
    pollingActive: '实时监听中 (1.6s)',
    pollingPaused: '后台已暂停轮询',
    expiresIn: (m) => `约 ${m} 分钟后过期`,
    mockToggle: '自定义响应内容 (Mock)',
    mockStatusLabel: '返回状态码',
    mockContentTypeLabel: 'Content-Type',
    mockBodyLabel: '返回 Body（上限 8 KB，适合回复 challenge 校验）',
    mockSaveBtn: '保存 Mock 响应',
    mockSavedToast: '已生效 ✓',
    feedEyebrow: '入站请求流',
    feedTitle: '捕获列表（环形保留最近 30 条）',
    filterPlaceholder: '按 Method、Header 或 Body 关键字过滤…',
    feedEmptyTitle: '等待 Webhook 请求到达…',
    feedEmptyDesc:
      '点击上方「发测试 POST」立即体验，或直接把 URL 填进 GitHub / Stripe / 飞书机器人回调里。',
    inspectorEyebrow: '请求详情检视',
    inspectorEmpty: '在左侧点击任意一条捕获的请求，即可查看原始 Body、Headers、Query 与本地回放 cURL。',
    tabBody: 'Body 正文',
    tabHeaders: 'Headers 请求头',
    tabQuery: 'Query 参数',
    tabReplay: '回放到 localhost',
    prettyJson: 'JSON 美化',
    rawText: '原始文本',
    truncatedWarn: (orig) => `请求体超过 64 KB 已截断展示（原始大小 ${orig}）。`,
    emptyBody: '（无请求体内容）',
    emptyQuery: '（无 URL Query 参数）',
    replayTargetLabel: '本地开发接收地址（自动生成回放 cURL）',
    copyReplayCurl: '复制本地回放 cURL',
    relayJson: 'JSON 格式化',
    relayVerify: 'Webhook 验签 (B-24)',
    relayAirlock: 'AI 隐私脱敏',
    relayDrop: '阅后即焚分享',
    downloadBody: '下载正文',
    copyBody: '复制正文',
    sourceIpLabel: '来源 IP',
    limitsEyebrow: '轻量、瞬态、用完即走',
    limitsTitle: '使用说明与安全边界',
    limitsItems: [
      {
        title: '免登录自动清理',
        desc: '每个捕获箱默认存活 30 分钟（有入站请求自动顺延，最长 2 小时），自动环形保留最新 30 条请求。',
      },
      {
        title: '自定义 Mock 返回值',
        desc: '可任意配置 200–599 状态码和 JSON/文本响应体，方便通过飞书、Slack、Stripe 等平台的回调 URL 验证。',
      },
      {
        title: '一键生成本地回放 cURL',
        desc: '无需配内网穿透，先把公网 Webhook 抓到这里，再一键复制 cURL 直接打到你本机 localhost 调试。',
      },
    ],
  },
  ja: {
    backCatalog: 'ツール一覧へ戻る',
    eyebrow: 'HookBin · リアルタイム一時 Webhook キャッチャー',
    title: 'HookBin — 無料・登録不要 Webhook デバッガー & リクエスト検査',
    subtitle:
      '登録不要で公開一時 Webhook URL を即発行。Stripe・GitHub・Slack などのコールバックをリアルタイム確認し、Mock 応答設定や localhost への cURL リプレイ生成まで完結します。',
    badgeLive: '自動ポーリング',
    badgeRing: '最新30件 · 30分TTL',
    badgeZeroSignup: '無料・登録不要',
    statEndpointLabel: '受信状態',
    statCapturedLabel: '受信リクエスト',
    statLimitsLabel: '保護上限',
    statLimitsValue: '64 KB/件 · 60件/分',
    endpointEyebrow: '公開一時エンドポイント',
    endpointTitle: 'Webhook 設定先にこの URL を指定してください',
    copyUrl: 'URL コピー',
    copyCurl: 'テスト cURL',
    copied: 'コピー済み',
    sendSampleJson: 'テスト POST 送信',
    sendSampleStripe: 'Stripe 模擬',
    sendSampleGithub: 'GitHub 模擬',
    refreshNow: '更新',
    clearEvents: '履歴クリア',
    newBin: '新規 URL',
    pollingActive: '監視中 (1.6s)',
    pollingPaused: 'タブ非表示で一時停止',
    expiresIn: (m) => `約 ${m} 分後に期限切れ`,
    mockToggle: 'カスタム応答 (Mock)',
    mockStatusLabel: 'HTTP ステータス',
    mockContentTypeLabel: 'Content-Type',
    mockBodyLabel: 'レスポンス本文（最大 8 KB）',
    mockSaveBtn: 'Mock 応答を保存',
    mockSavedToast: '保存済み ✓',
    feedEyebrow: '受信ログ',
    feedTitle: '最新 30 件',
    filterPlaceholder: 'メソッド・ヘッダー・本文で絞り込み…',
    feedEmptyTitle: 'リクエスト待機中…',
    feedEmptyDesc: '上の「テスト POST 送信」を押すか、外部サービスの Webhook URL に設定してください。',
    inspectorEyebrow: 'リクエスト詳細',
    inspectorEmpty: '左のリストからリクエストを選択すると本文・ヘッダー・リプレイ cURL を確認できます。',
    tabBody: 'Body',
    tabHeaders: 'Headers',
    tabQuery: 'Query',
    tabReplay: 'Localhost リプレイ',
    prettyJson: 'JSON 整形',
    rawText: '生テキスト',
    truncatedWarn: (orig) => `64 KB を超えたため切り詰めました（元サイズ: ${orig}）。`,
    emptyBody: '（本文なし）',
    emptyQuery: '（クエリパラメータなし）',
    replayTargetLabel: 'リプレイ先ローカル URL',
    copyReplayCurl: 'リプレイ cURL をコピー',
    relayJson: 'JSON 整形へ',
    relayVerify: 'HMAC 署名検証へ',
    relayAirlock: 'AI エアロックへ',
    relayDrop: 'BurnDrop 共有',
    downloadBody: '保存',
    copyBody: '本文コピー',
    sourceIpLabel: '送信元',
    limitsEyebrow: '軽量・一時保存設計',
    limitsTitle: '仕様とセキュリティ上限',
    limitsItems: [
      {
        title: '登録不要・自動消滅',
        desc: '各 URL は30分間有効（最大2時間まで自動延長）で、最新30件のみをリングバッファ保持します。',
      },
      {
        title: '自由な Mock 応答',
        desc: 'HTTP 200–599 と任意の JSON/テキストを返せるため、各種サービスの URL 検証にも対応できます。',
      },
      {
        title: 'ワンクリック Localhost 再生',
        desc: '捕捉した本番/ステージング Webhook を、そのまま手元の localhost へ再送する cURL を自動生成します。',
      },
    ],
  },
}

function getMethodTone(method: string): 'accent' | 'success' | 'danger' | 'neutral' {
  switch (method.toUpperCase()) {
    case 'POST':
      return 'accent'
    case 'GET':
      return 'success'
    case 'DELETE':
      return 'danger'
    default:
      return 'neutral'
  }
}

function tryPrettyJson(raw: string): { isJson: boolean; formatted: string } {
  const trimmed = raw.trim()
  if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) {
    return { isJson: false, formatted: raw }
  }
  try {
    return { isJson: true, formatted: JSON.stringify(JSON.parse(trimmed), null, 2) }
  } catch {
    return { isJson: false, formatted: raw }
  }
}

function shellEscapeSingle(str: string): string {
  return `'${str.replace(/'/g, "'\\''")}'`
}

function buildReplayCurl(ev: CapturedEvent, targetBaseUrl: string): string {
  const queryEntries = Object.entries(ev.query)
  const qs =
    queryEntries.length > 0
      ? `?${new URLSearchParams(queryEntries).toString()}`
      : ''
  const url = `${targetBaseUrl.replace(/\?.*$/, '')}${qs}`
  const skipHeaders = new Set([
    'host',
    'content-length',
    'connection',
    'accept-encoding',
    'x-forwarded-for',
    'x-forwarded-proto',
    'x-forwarded-host',
    'x-real-ip',
  ])
  const lines = [`curl -X ${ev.method} ${shellEscapeSingle(url)}`]
  for (const [k, v] of Object.entries(ev.headers)) {
    if (skipHeaders.has(k.toLowerCase())) continue
    lines.push(`  -H ${shellEscapeSingle(`${k}: ${v}`)}`)
  }
  if (ev.body) {
    lines.push(`  --data-raw ${shellEscapeSingle(ev.body)}`)
  }
  return lines.join(' \\\n')
}

export function HookBinView() {
  const navigate = useNavigate()
  const copy = useLocalizedCopy(HOOKBIN_COPY)

  const [bin, setBin] = useState<ActiveBinState | null>(null)
  const [events, setEvents] = useState<CapturedEvent[]>([])
  const [selectedSeq, setSelectedSeq] = useState<number | null>(null)
  const [filterText, setFilterText] = useState('')
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('body')
  const [prettyMode, setPrettyMode] = useState(true)
  const [replayTarget, setReplayTarget] = useState('http://localhost:3000/webhook')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [loadingBin, setLoadingBin] = useState(true)
  const [sendingTest, setSendingTest] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [tabVisible, setTabVisible] = useState(true)

  // Mock response editor
  const [mockOpen, setMockOpen] = useState(false)
  const [mockStatus, setMockStatus] = useState('200')
  const [mockContentType, setMockContentType] = useState('application/json; charset=utf-8')
  const [mockBody, setMockBody] = useState('{"ok":true,"received":true}')
  const [mockSaved, setMockSaved] = useState(false)

  const sinceRef = useRef(0)
  const binRef = useRef<ActiveBinState | null>(null)
  binRef.current = bin

  const endpointUrl = useMemo(() => {
    if (!bin) return ''
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://panetool.com'
    return `${origin}/api/hook/${bin.binId}`
  }, [bin])

  const persistSession = (next: ActiveBinState | null) => {
    if (typeof window === 'undefined') return
    try {
      if (!next) {
        window.sessionStorage.removeItem(SESSION_KEY)
      } else {
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(next))
      }
    } catch {
      // ignore storage errors
    }
  }

  const createNewBin = useCallback(async () => {
    setLoadingBin(true)
    setErrorMsg(null)
    try {
      const res = await fetch('/api/hookbin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          responseStatus: 200,
          responseContentType: 'application/json; charset=utf-8',
          responseBody: '{"ok":true,"received":true}',
        }),
      })
      const data = (await res.json()) as Partial<ActiveBinState> & { error?: string }
      if (!res.ok || !data.binId || !data.token) {
        setErrorMsg(data.error || 'Failed to create webhook bin')
        return
      }
      const nextBin: ActiveBinState = {
        binId: data.binId,
        token: data.token,
        responseStatus: data.responseStatus ?? 200,
        responseContentType:
          data.responseContentType ?? 'application/json; charset=utf-8',
        responseBody: data.responseBody ?? '{"ok":true,"received":true}',
        totalReceived: 0,
        createdAt: data.createdAt ?? Date.now(),
        expiresAt: data.expiresAt ?? Date.now() + 30 * 60 * 1000,
      }
      sinceRef.current = 0
      setBin(nextBin)
      setEvents([])
      setSelectedSeq(null)
      setMockStatus(String(nextBin.responseStatus))
      setMockContentType(nextBin.responseContentType)
      setMockBody(nextBin.responseBody)
      persistSession(nextBin)
    } catch {
      setErrorMsg('Unable to reach webhook bin server')
    } finally {
      setLoadingBin(false)
    }
  }, [])

  const pollEvents = useCallback(async (forceFull = false) => {
    const current = binRef.current
    if (!current) return
    const since = forceFull ? 0 : sinceRef.current
    try {
      const res = await fetch(
        `/api/hookbin?binId=${encodeURIComponent(current.binId)}&token=${encodeURIComponent(current.token)}&since=${since}`,
      )
      if (res.status === 404 || res.status === 403) {
        // Bin expired; auto-provision a fresh one
        persistSession(null)
        await createNewBin()
        return
      }
      if (!res.ok) return
      const data = (await res.json()) as {
        bin?: Omit<ActiveBinState, 'token'>
        events?: CapturedEvent[]
        nextSeq?: number
      }
      if (data.bin) {
        setBin((prev) =>
          prev
            ? {
                ...prev,
                responseStatus: data.bin!.responseStatus,
                responseContentType: data.bin!.responseContentType,
                responseBody: data.bin!.responseBody,
                totalReceived: data.bin!.totalReceived,
                expiresAt: data.bin!.expiresAt,
              }
            : prev,
        )
      }
      if (typeof data.nextSeq === 'number') {
        sinceRef.current = data.nextSeq
      }
      if (Array.isArray(data.events) && data.events.length > 0) {
        setEvents((prev) => {
          const map = new Map<number, CapturedEvent>()
          for (const e of prev) map.set(e.seq, e)
          for (const e of data.events!) map.set(e.seq, e)
          const merged = Array.from(map.values())
            .sort((a, b) => b.seq - a.seq)
            .slice(0, 30)
          return merged
        })
        setSelectedSeq((prev) => prev ?? data.events![data.events!.length - 1].seq)
      }
    } catch {
      // transient poll failure; retry next tick
    }
  }, [createNewBin])

  // Boot: restore existing bin from sessionStorage or create a new one
  useEffect(() => {
    let restored: ActiveBinState | null = null
    if (typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem(SESSION_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<ActiveBinState>
          if (
            typeof parsed.binId === 'string' &&
            typeof parsed.token === 'string' &&
            typeof parsed.expiresAt === 'number' &&
            parsed.expiresAt > Date.now()
          ) {
            restored = {
              binId: parsed.binId,
              token: parsed.token,
              responseStatus: parsed.responseStatus ?? 200,
              responseContentType:
                parsed.responseContentType ?? 'application/json; charset=utf-8',
              responseBody: parsed.responseBody ?? '{"ok":true,"received":true}',
              totalReceived: parsed.totalReceived ?? 0,
              createdAt: parsed.createdAt ?? Date.now(),
              expiresAt: parsed.expiresAt,
            }
          }
        }
      } catch {
        restored = null
      }
    }

    if (restored) {
      setBin(restored)
      binRef.current = restored
      setMockStatus(String(restored.responseStatus))
      setMockContentType(restored.responseContentType)
      setMockBody(restored.responseBody)
      setLoadingBin(false)
      void pollEvents(true)
    } else {
      void createNewBin()
    }
  }, [createNewBin, pollEvents])

  // Track visibility to pause polling when tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return
    const onVis = () => {
      const visible = document.visibilityState !== 'hidden'
      setTabVisible(visible)
      if (visible) void pollEvents()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [pollEvents])

  // Adaptive polling loop
  useEffect(() => {
    if (!bin || !tabVisible) return
    const timer = window.setInterval(() => {
      void pollEvents()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [bin, tabVisible, pollEvents])

  const handleCopy = async (val: string, key: string) => {
    if (!val) return
    try {
      await navigator.clipboard.writeText(val)
      trackToolOutput('copy')
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600)
    } catch {
      // ignore
    }
  }

  const handleSendSample = async (preset: 'json' | 'stripe' | 'github') => {
    if (!endpointUrl || sendingTest) return
    setSendingTest(true)
    try {
      const samplesMap: Record<
        'json' | 'stripe' | 'github',
        { query: string; headers: Record<string, string>; body: string }
      > = {
        json: {
          query: '?source=panetool-test',
          headers: {
            'Content-Type': 'application/json',
            'X-Request-Id': `req_${Date.now().toString(36)}`,
          },
          body: JSON.stringify(
            {
              event: 'order.paid',
              orderId: 'ORD-2026-8841',
              amount: 4900,
              currency: 'USD',
              customer: { email: 'dev@example.com' },
              timestamp: new Date().toISOString(),
            },
            null,
            2,
          ),
        },
        stripe: {
          query: '?provider=stripe',
          headers: {
            'Content-Type': 'application/json',
            'Stripe-Signature': `t=${Math.floor(Date.now() / 1000)},v1=5257a869e7ecebeda32affa62cdca3fa51cad7e77a0e56ff536d0ce8e108d8bd`,
          },
          body: JSON.stringify(
            {
              id: 'evt_3Q9xDemoHookBin',
              object: 'event',
              type: 'invoice.payment_succeeded',
              livemode: false,
              data: {
                object: {
                  id: 'in_1Demo',
                  amount_paid: 2900,
                  currency: 'usd',
                  status: 'paid',
                },
              },
            },
            null,
            2,
          ),
        },
        github: {
          query: '?provider=github',
          headers: {
            'Content-Type': 'application/json',
            'X-GitHub-Event': 'push',
            'X-Hub-Signature-256':
              'sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17',
          },
          body: JSON.stringify(
            {
              ref: 'refs/heads/main',
              repository: { full_name: 'panetool/demo-repo' },
              pusher: { name: 'octocat' },
              head_commit: {
                id: 'a1b2c3d4e5f6',
                message: 'feat: verify webhook delivery pipeline',
              },
            },
            null,
            2,
          ),
        },
      }
      const samples = samplesMap[preset]

      await fetch(`${endpointUrl}${samples.query}`, {
        method: 'POST',
        headers: samples.headers,
        body: samples.body,
      })
      await pollEvents()
    } finally {
      setSendingTest(false)
    }
  }

  const handleClear = async () => {
    if (!bin) return
    await fetch('/api/hookbin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear', binId: bin.binId, token: bin.token }),
    })
    setEvents([])
    setSelectedSeq(null)
  }

  const handleSaveMock = async () => {
    if (!bin) return
    const res = await fetch('/api/hookbin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update-response',
        binId: bin.binId,
        token: bin.token,
        responseStatus: Number(mockStatus) || 200,
        responseContentType: mockContentType,
        responseBody: mockBody,
      }),
    })
    if (res.ok) {
      setMockSaved(true)
      window.setTimeout(() => setMockSaved(false), 1600)
    }
  }

  const filteredEvents = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    if (!q) return events
    return events.filter(
      (ev) =>
        ev.method.toLowerCase().includes(q) ||
        ev.body.toLowerCase().includes(q) ||
        ev.contentType.toLowerCase().includes(q) ||
        JSON.stringify(ev.headers).toLowerCase().includes(q),
    )
  }, [events, filterText])

  const selectedEvent = useMemo(
    () =>
      filteredEvents.find((e) => e.seq === selectedSeq) ??
      filteredEvents[0] ??
      null,
    [filteredEvents, selectedSeq],
  )

  const parsedBody = useMemo(
    () => (selectedEvent ? tryPrettyJson(selectedEvent.body) : { isJson: false, formatted: '' }),
    [selectedEvent],
  )

  const replayCurl = useMemo(
    () => (selectedEvent ? buildReplayCurl(selectedEvent, replayTarget) : ''),
    [selectedEvent, replayTarget],
  )

  const sampleCurlCmd = endpointUrl
    ? `curl -X POST "${endpointUrl}?env=dev" -H "Content-Type: application/json" -d '{"hello":"panetool"}'`
    : ''

  const relayBodyTo = (dest: string) => {
    if (!selectedEvent?.body) return
    stageTextRelay({
      text: selectedEvent.body,
      targetToolId: dest,
      fromLabel: 'hookbin',
    })
    if (dest === 'airlock') {
      void navigate({ to: '/airlock' })
    } else if (dest === 'drop') {
      void navigate({ to: '/drop' })
    } else {
      void navigate({ to: '/tools/$toolId', params: { toolId: dest } })
    }
  }

  const handleDownloadBody = () => {
    if (!selectedEvent) return
    const ext = parsedBody.isJson ? 'json' : 'txt'
    const blob = new Blob([selectedEvent.body], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `webhook-${selectedEvent.seq}.${ext}`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{copy.backCatalog}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          <ToolBadge tone="success">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--pt-success)]" />
            <span>{copy.badgeLive}</span>
          </ToolBadge>
          <ToolBadge tone="accent">{copy.badgeRing}</ToolBadge>
          <ToolBadge tone="neutral">{copy.badgeZeroSignup}</ToolBadge>
        </div>
      </div>

      {/* Hero */}
      <header className="space-y-2.5">
        <div className="pt-mono text-xs font-bold tracking-[0.14em] text-[var(--pt-accent)] uppercase">
          {copy.eyebrow}
        </div>
        <h1 className="pt-display text-2xl font-bold leading-tight text-[var(--pt-ink)] sm:text-3xl">
          {copy.title}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--pt-ink-soft)]">
          {copy.subtitle}
        </p>
      </header>

      {/* Stat Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile
          label={copy.statEndpointLabel}
          value={tabVisible ? copy.pollingActive : copy.pollingPaused}
        />
        <StatTile
          label={copy.statCapturedLabel}
          value={`${events.length} / 30`}
        />
        <StatTile label={copy.statLimitsLabel} value={copy.statLimitsValue} />
      </div>

      {/* Endpoint Bar */}
      <ToolPanel
        eyebrow={copy.endpointEyebrow}
        title={copy.endpointTitle}
        actions={
          bin ? (
            <ToolBadge tone="neutral">
              {copy.expiresIn(
                Math.max(1, Math.round((bin.expiresAt - Date.now()) / 60000)),
              )}
            </ToolBadge>
          ) : undefined
        }
      >
        <div className="space-y-4">
          {errorMsg && (
            <div
              className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--pt-danger)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div
              className="flex-1 overflow-x-auto border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 pt-mono text-xs font-bold text-[var(--pt-ink)] sm:text-sm"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {loadingBin ? 'Allocating endpoint…' : endpointUrl || '—'}
            </div>
            <div className="flex flex-wrap gap-2">
              <ToolButton
                variant="primary"
                disabled={!endpointUrl}
                onClick={() => void handleCopy(endpointUrl, 'endpoint')}
              >
                {copiedKey === 'endpoint' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedKey === 'endpoint' ? copy.copied : copy.copyUrl}</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                disabled={!sampleCurlCmd}
                onClick={() => void handleCopy(sampleCurlCmd, 'curl')}
              >
                {copiedKey === 'curl' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Terminal className="h-3.5 w-3.5" />
                )}
                <span>{copiedKey === 'curl' ? copy.copied : copy.copyCurl}</span>
              </ToolButton>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={!endpointUrl || sendingTest}
                onClick={() => void handleSendSample('json')}
              >
                <Play className="h-3.5 w-3.5" />
                <span>{copy.sendSampleJson}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={!endpointUrl || sendingTest}
                onClick={() => void handleSendSample('stripe')}
              >
                <Webhook className="h-3.5 w-3.5" />
                <span>{copy.sendSampleStripe}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={!endpointUrl || sendingTest}
                onClick={() => void handleSendSample('github')}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>{copy.sendSampleGithub}</span>
              </ToolButton>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setMockOpen((v) => !v)}
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>{copy.mockToggle}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => void pollEvents()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{copy.refreshNow}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={events.length === 0}
                onClick={() => void handleClear()}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearEvents}</span>
              </ToolButton>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  persistSession(null)
                  void createNewBin()
                }}
              >
                <span>{copy.newBin}</span>
              </ToolButton>
            </div>
          </div>

          {/* Collapsible Mock Response Editor */}
          {mockOpen && (
            <div
              className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={copy.mockStatusLabel}>
                  <ToolSelect
                    value={mockStatus}
                    onChange={(e) => setMockStatus(e.target.value)}
                  >
                    <option value="200">200 OK</option>
                    <option value="201">201 Created</option>
                    <option value="202">202 Accepted</option>
                    <option value="204">204 No Content</option>
                    <option value="400">400 Bad Request</option>
                    <option value="401">401 Unauthorized</option>
                    <option value="403">403 Forbidden</option>
                    <option value="500">500 Internal Server Error</option>
                  </ToolSelect>
                </ToolField>
                <ToolField label={copy.mockContentTypeLabel}>
                  <ToolInput
                    value={mockContentType}
                    onChange={(e) => setMockContentType(e.target.value)}
                  />
                </ToolField>
              </div>
              <ToolField label={copy.mockBodyLabel}>
                <ToolTextarea
                  rows={3}
                  value={mockBody}
                  onChange={(e) => setMockBody(e.target.value)}
                  className="pt-mono text-xs"
                />
              </ToolField>
              <div className="flex items-center gap-3">
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={() => void handleSaveMock()}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{mockSaved ? copy.mockSavedToast : copy.mockSaveBtn}</span>
                </ToolButton>
              </div>
            </div>
          )}
        </div>
      </ToolPanel>

      {/* Main Split Inspector */}
      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        {/* Left: Event Feed */}
        <ToolPanel eyebrow={copy.feedEyebrow} title={copy.feedTitle}>
          <div className="space-y-3">
            <ToolInput
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={copy.filterPlaceholder}
              className="text-xs"
            />

            {filteredEvents.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-10 text-center"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <Inbox className="h-6 w-6 text-[var(--pt-accent)]" />
                <div className="text-xs font-semibold text-[var(--pt-ink)]">
                  {copy.feedEmptyTitle}
                </div>
                <p className="text-xs text-[var(--pt-ink-muted)]">
                  {copy.feedEmptyDesc}
                </p>
              </div>
            ) : (
              <div className="max-h-[560px] space-y-1.5 overflow-y-auto pr-0.5">
                {filteredEvents.map((ev) => {
                  const active = selectedEvent?.seq === ev.seq
                  return (
                    <button
                      key={ev.seq}
                      type="button"
                      onClick={() => setSelectedSeq(ev.seq)}
                      className={`w-full cursor-pointer border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <ToolBadge tone={getMethodTone(ev.method)}>
                            {ev.method}
                          </ToolBadge>
                          <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                            #{ev.seq}
                          </span>
                        </div>
                        <span className="pt-mono text-[0.7rem] text-[var(--pt-ink-muted)]">
                          {new Date(ev.receivedAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 pt-mono text-[0.7rem] text-[var(--pt-ink-muted)]">
                        <span className="truncate">
                          {ev.contentType.split(';')[0] || 'no content-type'}
                        </span>
                        <span className="shrink-0">{formatBytes(ev.bodyBytes)}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </ToolPanel>

        {/* Right: Detail Inspector */}
        <ToolPanel
          eyebrow={copy.inspectorEyebrow}
          title={
            selectedEvent
              ? `${selectedEvent.method} #${selectedEvent.seq} · ${new Date(selectedEvent.receivedAt).toLocaleTimeString()}`
              : copy.inspectorEyebrow
          }
          actions={
            selectedEvent ? (
              <ToolBadge tone="neutral">
                {copy.sourceIpLabel}: {selectedEvent.sourceIp}
              </ToolBadge>
            ) : undefined
          }
        >
          {!selectedEvent ? (
            <div
              className="border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-12 text-center text-xs text-[var(--pt-ink-muted)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {copy.inspectorEmpty}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Sub-tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['body', copy.tabBody],
                      ['headers', `${copy.tabHeaders} (${Object.keys(selectedEvent.headers).length})`],
                      ['query', `${copy.tabQuery} (${Object.keys(selectedEvent.query).length})`],
                      ['replay', copy.tabReplay],
                    ] as const
                  ).map(([id, label]) => (
                    <ToolButton
                      key={id}
                      variant={inspectorTab === id ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setInspectorTab(id)}
                    >
                      <span>{label}</span>
                    </ToolButton>
                  ))}
                </div>

                {inspectorTab === 'body' && parsedBody.isJson && (
                  <div className="flex gap-1">
                    <ToolButton
                      variant={prettyMode ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setPrettyMode(true)}
                    >
                      {copy.prettyJson}
                    </ToolButton>
                    <ToolButton
                      variant={!prettyMode ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => setPrettyMode(false)}
                    >
                      {copy.rawText}
                    </ToolButton>
                  </div>
                )}
              </div>

              {/* Body Tab */}
              {inspectorTab === 'body' && (
                <div className="space-y-3">
                  {selectedEvent.truncated && (
                    <div
                      className="border border-dashed border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-accent)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {copy.truncatedWarn(formatBytes(selectedEvent.bodyBytes))}
                    </div>
                  )}

                  <pre
                    className="max-h-[420px] overflow-auto whitespace-pre-wrap break-all border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5 pt-mono text-xs text-[var(--pt-ink)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {selectedEvent.body
                      ? prettyMode && parsedBody.isJson
                        ? parsedBody.formatted
                        : selectedEvent.body
                      : copy.emptyBody}
                  </pre>

                  {selectedEvent.body && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          void handleCopy(
                            prettyMode && parsedBody.isJson
                              ? parsedBody.formatted
                              : selectedEvent.body,
                            'event-body',
                          )
                        }
                      >
                        {copiedKey === 'event-body' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {copiedKey === 'event-body' ? copy.copied : copy.copyBody}
                        </span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={handleDownloadBody}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadBody}</span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => relayBodyTo('json-formatter')}
                      >
                        <span>{copy.relayJson}</span>
                      </ToolButton>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => relayBodyTo('webhook-signature-verifier')}
                      >
                        <span>{copy.relayVerify}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => relayBodyTo('airlock')}
                      >
                        <Shield className="h-3 w-3" />
                        <span>{copy.relayAirlock}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => relayBodyTo('drop')}
                      >
                        <Flame className="h-3 w-3" />
                        <span>{copy.relayDrop}</span>
                      </ToolButton>
                    </div>
                  )}
                </div>
              )}

              {/* Headers Tab */}
              {inspectorTab === 'headers' && (
                <div
                  className="max-h-[440px] overflow-auto border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <table className="w-full border-collapse pt-mono text-xs">
                    <tbody>
                      {Object.entries(selectedEvent.headers).map(([k, v]) => (
                        <tr
                          key={k}
                          className="border-b border-[var(--pt-border-subtle)] last:border-b-0"
                        >
                          <td className="w-48 align-top px-3 py-2 font-bold text-[var(--pt-accent)]">
                            {k}
                          </td>
                          <td className="break-all px-3 py-2 text-[var(--pt-ink)]">
                            {v}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Query Tab */}
              {inspectorTab === 'query' && (
                <>
                  {Object.keys(selectedEvent.query).length === 0 ? (
                    <div
                      className="border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-8 text-center text-xs text-[var(--pt-ink-muted)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {copy.emptyQuery}
                    </div>
                  ) : (
                    <div
                      className="overflow-auto border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <table className="w-full border-collapse pt-mono text-xs">
                        <tbody>
                          {Object.entries(selectedEvent.query).map(([k, v]) => (
                            <tr
                              key={k}
                              className="border-b border-[var(--pt-border-subtle)] last:border-b-0"
                            >
                              <td className="w-48 align-top px-3 py-2 font-bold text-[var(--pt-accent)]">
                                {k}
                              </td>
                              <td className="break-all px-3 py-2 text-[var(--pt-ink)]">
                                {v}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}

              {/* Replay Tab */}
              {inspectorTab === 'replay' && (
                <div className="space-y-3">
                  <ToolField label={copy.replayTargetLabel}>
                    <ToolInput
                      value={replayTarget}
                      onChange={(e) => setReplayTarget(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <pre
                    className="max-h-[340px] overflow-auto whitespace-pre-wrap break-all border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5 pt-mono text-xs text-[var(--pt-ink)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {replayCurl}
                  </pre>
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => void handleCopy(replayCurl, 'replay-curl')}
                  >
                    {copiedKey === 'replay-curl' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Terminal className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedKey === 'replay-curl' ? copy.copied : copy.copyReplayCurl}
                    </span>
                  </ToolButton>
                </div>
              )}
            </div>
          )}
        </ToolPanel>
      </div>

      {/* Info Footer */}
      <ToolPanel eyebrow={copy.limitsEyebrow} title={copy.limitsTitle}>
        <div className="grid gap-3 md:grid-cols-3">
          {copy.limitsItems.map((item, idx) => (
            <div
              key={item.title}
              className="space-y-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="pt-mono text-xs font-bold text-[var(--pt-accent)]">
                0{idx + 1} · {item.title}
              </div>
              <p className="text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </ToolPanel>

      <ToolCoCreationSection
        toolId="hookbin"
        toolName={copy.title}
        toolCode="HOOK"
        categoryId="web"
      />
    </div>
  )
}
