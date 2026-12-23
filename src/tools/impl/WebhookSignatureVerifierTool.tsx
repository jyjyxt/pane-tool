import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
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

type ProviderId =
  | 'stripe'
  | 'github'
  | 'slack'
  | 'shopify'
  | 'standard-webhooks'
  | 'linear'
  | 'custom'

interface ProviderPreset {
  id: ProviderId
  label: string
  headerName: string
  encoding: 'hex' | 'base64'
  algo: 'SHA-256' | 'SHA-512' | 'SHA-1'
  usesTimestamp: boolean
  usesMsgId: boolean
  sampleSecret: string
  samplePayload: string
  formatSignedString: (ts: string, msgId: string, body: string) => string
  formatHeaderValue: (ts: string, sig: string) => string
  extractSignature: (headerVal: string) => { sigs: string[]; parsedTs?: string }
}

const PROVIDERS: Record<ProviderId, ProviderPreset> = {
  stripe: {
    id: 'stripe',
    label: 'Stripe (Stripe-Signature)',
    headerName: 'Stripe-Signature',
    encoding: 'hex',
    algo: 'SHA-256',
    usesTimestamp: true,
    usesMsgId: false,
    sampleSecret: 'whsec_test_51P9x82kExampleSecretKey99201',
    samplePayload: '{"id":"evt_1Q9x","type":"invoice.paid","data":{"object":{"amount_paid":2900,"currency":"usd"}}}',
    formatSignedString: (ts, _id, body) => `${ts}.${body}`,
    formatHeaderValue: (ts, sig) => `t=${ts},v1=${sig}`,
    extractSignature: (h) => {
      const parts = h.split(',').map((s) => s.trim())
      const tPart = parts.find((p) => p.startsWith('t='))?.slice(2)
      const v1Parts = parts
        .filter((p) => p.startsWith('v1='))
        .map((p) => p.slice(3).trim())
        .filter(Boolean)
      const sigs =
        v1Parts.length > 0 ? v1Parts : tPart !== undefined ? [] : h.trim() ? [h.trim()] : []
      return { sigs, parsedTs: tPart }
    },
  },
  github: {
    id: 'github',
    label: 'GitHub (X-Hub-Signature-256)',
    headerName: 'X-Hub-Signature-256',
    encoding: 'hex',
    algo: 'SHA-256',
    usesTimestamp: false,
    usesMsgId: false,
    sampleSecret: 'gh_webhook_super_secret_2026',
    samplePayload: '{"action":"opened","number":42,"repository":{"full_name":"panetool/web"}}',
    formatSignedString: (_ts, _id, body) => body,
    formatHeaderValue: (_ts, sig) => `sha256=${sig}`,
    extractSignature: (h) => {
      const cleaned = h.trim().replace(/^sha256=/i, '')
      return { sigs: cleaned ? [cleaned] : [] }
    },
  },
  slack: {
    id: 'slack',
    label: 'Slack (X-Slack-Signature)',
    headerName: 'X-Slack-Signature',
    encoding: 'hex',
    algo: 'SHA-256',
    usesTimestamp: true,
    usesMsgId: false,
    sampleSecret: '8f742231b10e8888abcd99yyyzzz85a5',
    samplePayload: 'token=xyzz0WbapA4vBCDEFasx0q6G&team_id=T1DC2JH3J&command=%2Fdeploy&text=prod',
    formatSignedString: (ts, _id, body) => `v0:${ts}:${body}`,
    formatHeaderValue: (_ts, sig) => `v0=${sig}`,
    extractSignature: (h) => {
      const cleaned = h.trim().replace(/^v0=/i, '')
      return { sigs: cleaned ? [cleaned] : [] }
    },
  },
  shopify: {
    id: 'shopify',
    label: 'Shopify (X-Shopify-Hmac-Sha256)',
    headerName: 'X-Shopify-Hmac-Sha256',
    encoding: 'base64',
    algo: 'SHA-256',
    usesTimestamp: false,
    usesMsgId: false,
    sampleSecret: 'shpss_9928374650abcdef1234567890',
    samplePayload: '{"id":820982911946154508,"email":"buyer@example.com","total_price":"149.00"}',
    formatSignedString: (_ts, _id, body) => body,
    formatHeaderValue: (_ts, sig) => sig,
    extractSignature: (h) => {
      const cleaned = h.trim()
      return { sigs: cleaned ? [cleaned] : [] }
    },
  },
  'standard-webhooks': {
    id: 'standard-webhooks',
    label: 'Standard Webhooks / Svix',
    headerName: 'webhook-signature',
    encoding: 'base64',
    algo: 'SHA-256',
    usesTimestamp: true,
    usesMsgId: true,
    sampleSecret: 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw',
    samplePayload: '{"type":"user.created","data":{"id":"usr_01J9","plan":"pro"}}',
    formatSignedString: (ts, msgId, body) => `${msgId}.${ts}.${body}`,
    formatHeaderValue: (_ts, sig) => `v1,${sig}`,
    extractSignature: (h) => {
      const tokens = h.trim().split(/\s+/).filter(Boolean)
      const v1Sigs = tokens
        .filter((tok) => tok.startsWith('v1,'))
        .map((tok) => tok.slice(3))
        .filter(Boolean)
      if (v1Sigs.length > 0) return { sigs: v1Sigs }
      const hasVersionedToken = tokens.some((tok) => /^v\d+[a-z]?,/i.test(tok))
      return { sigs: hasVersionedToken ? [] : tokens }
    },
  },
  linear: {
    id: 'linear',
    label: 'Linear (Linear-Signature)',
    headerName: 'Linear-Signature',
    encoding: 'hex',
    algo: 'SHA-256',
    usesTimestamp: false,
    usesMsgId: false,
    sampleSecret: 'lin_wh_secret_884210f3a9',
    samplePayload: '{"action":"create","type":"Issue","data":{"identifier":"ENG-104","title":"Ship webhook lab"}}',
    formatSignedString: (_ts, _id, body) => body,
    formatHeaderValue: (_ts, sig) => sig,
    extractSignature: (h) => {
      const cleaned = h.trim()
      return { sigs: cleaned ? [cleaned] : [] }
    },
  },
  custom: {
    id: 'custom',
    label: 'Custom HMAC Scheme',
    headerName: 'X-Signature-256',
    encoding: 'hex',
    algo: 'SHA-256',
    usesTimestamp: false,
    usesMsgId: false,
    sampleSecret: 'my_custom_signing_secret',
    samplePayload: '{"event":"ping","ok":true}',
    formatSignedString: (_ts, _id, body) => body,
    formatHeaderValue: (_ts, sig) => sig,
    extractSignature: (h) => {
      const cleaned = h.trim()
      return { sigs: cleaned ? [cleaned] : [] }
    },
  },
}

const COPY: Record<
  LocaleId,
  {
    eyebrowInput: string
    titleInput: string
    eyebrowResult: string
    titleResult: string
    eyebrowCurl: string
    titleCurl: string
    providerLabel: string
    secretLabel: string
    secretHint: string
    timestampLabel: string
    nowBtn: string
    msgIdLabel: string
    payloadLabel: string
    payloadHint: string
    incomingHeaderLabel: string
    incomingHeaderHint: string
    fillComputedBtn: string
    loadSampleBtn: string
    statStatus: string
    statDrift: string
    statBytes: string
    statScheme: string
    statusValid: string
    statusInvalid: string
    statusWaiting: string
    driftOk: string
    driftWarn: string
    driftNa: string
    expectedHeader: string
    rawDigest: string
    signedPayloadPreview: string
    crlfHint: string
    prettyHint: string
    customAlgo: string
    customEnc: string
    endpointUrl: string
    clearBtn: string
  }
> = {
  en: {
    eyebrowInput: 'Webhook Signing Inputs',
    titleInput: 'Provider Scheme, Secret & Raw Body',
    eyebrowResult: 'Cryptographic Verification',
    titleResult: 'Computed Signature & Constant-Time Check',
    eyebrowCurl: 'Local Replay Tester',
    titleCurl: 'Ready-to-Run cURL Command',
    providerLabel: 'Webhook Provider',
    secretLabel: 'Signing Secret',
    secretHint: 'Processed strictly in browser memory via Web Crypto SubtleCrypto',
    timestampLabel: 'Unix Timestamp (seconds)',
    nowBtn: 'Set Now',
    msgIdLabel: 'Webhook Message ID (webhook-id)',
    payloadLabel: 'Raw Request Body (exact bytes)',
    payloadHint: 'Never re-serialize JSON before verifying — whitespace changes the HMAC',
    incomingHeaderLabel: 'Received Signature Header (to verify)',
    incomingHeaderHint: 'Paste full header value (e.g. t=...,v1=... or sha256=...) to verify',
    fillComputedBtn: 'Use Computed',
    loadSampleBtn: 'Load Sample',
    statStatus: 'Verification',
    statDrift: 'Replay Drift',
    statBytes: 'Body Bytes',
    statScheme: 'HMAC Scheme',
    statusValid: 'VALID MATCH',
    statusInvalid: 'MISMATCH',
    statusWaiting: 'READY',
    driftOk: 'Within 5m window',
    driftWarn: 'Exceeds 5m window',
    driftNa: 'Not timestamped',
    expectedHeader: 'Expected Header Value',
    rawDigest: 'Raw HMAC Digest',
    signedPayloadPreview: 'Canonical Signed String',
    crlfHint: 'Hint: Your payload contains CRLF (\\r\\n) line endings. Many providers sign LF (\\n) bytes only.',
    prettyHint: 'Tip: Signature matched after minifying JSON whitespace — check if your framework parsed & re-stringified the body!',
    customAlgo: 'Hash Algorithm',
    customEnc: 'Digest Encoding',
    endpointUrl: 'Local Webhook URL',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    eyebrowInput: 'Webhook 签名参数',
    titleInput: '平台规范、密钥与原始请求体',
    eyebrowResult: '本地加密验签结果',
    titleResult: '签名计算与常量时间比对',
    eyebrowCurl: '本地回调重放',
    titleCurl: '可直接执行的 cURL 测试命令',
    providerLabel: 'Webhook 平台规范',
    secretLabel: '签名密钥 (Signing Secret)',
    secretHint: '全部通过浏览器 Web Crypto API 本地运算，绝不外发密钥',
    timestampLabel: 'Unix 时间戳（秒）',
    nowBtn: '填入当前时间',
    msgIdLabel: '消息 ID (webhook-id)',
    payloadLabel: '原始请求体 Raw Body（逐字节精确匹配）',
    payloadHint: '验签必须使用原始字节流，重新 JSON.stringify 会改变空格与换行导致失败',
    incomingHeaderLabel: '收到的签名请求头（用于验签比对）',
    incomingHeaderHint: '粘贴完整 Header 值（如 t=...,v1=... 或 sha256=...）自动解析校验',
    fillComputedBtn: '填入正确签名',
    loadSampleBtn: '加载示例',
    statStatus: '验签状态',
    statDrift: '重放时间差',
    statBytes: '请求体字节',
    statScheme: '签名算法',
    statusValid: '验签通过',
    statusInvalid: '签名不匹配',
    statusWaiting: '待比对',
    driftOk: '在 5 分钟容差内',
    driftWarn: '超过 5 分钟重放窗口',
    driftNa: '无时间戳字段',
    expectedHeader: '期望请求头完整值',
    rawDigest: '原始 HMAC 摘要',
    signedPayloadPreview: '实际参与签名的拼接原文',
    crlfHint: '排查提示：当前请求体包含 Windows 换行符 (\\r\\n)，多数平台仅对 LF (\\n) 字节签名。',
    prettyHint: '排障命中：压缩 JSON 空格后签名一致！说明后端框架可能先反序列化再重新序列化了 Body。',
    customAlgo: '哈希算法',
    customEnc: '输出编码',
    endpointUrl: '本地接收端点 URL',
    clearBtn: '清空',
  },
  ja: {
    eyebrowInput: 'Webhook 署名入力',
    titleInput: 'プロバイダー規約・シークレット・生ボディ',
    eyebrowResult: '暗号学的検証結果',
    titleResult: '計算済み署名＆定数時間比較',
    eyebrowCurl: 'ローカル再現テスト',
    titleCurl: 'そのまま実行できる cURL コマンド',
    providerLabel: 'Webhook プロバイダー',
    secretLabel: '署名シークレット',
    secretHint: 'Web Crypto SubtleCrypto によりブラウザ内だけで計算されます',
    timestampLabel: 'Unix タイムスタンプ（秒）',
    nowBtn: '現在時刻',
    msgIdLabel: 'メッセージ ID (webhook-id)',
    payloadLabel: '生リクエストボディ（厳密なバイト列）',
    payloadHint: 'JSON の再シリアライズは空白差異により HMAC 不一致の原因になります',
    incomingHeaderLabel: '受信した署名ヘッダー（検証対象）',
    incomingHeaderHint: 'ヘッダー値（例: t=...,v1=... / sha256=...）を貼り付けて照合',
    fillComputedBtn: '計算値を入力',
    loadSampleBtn: 'サンプル読込',
    statStatus: '検証ステータス',
    statDrift: 'リプレイ時間差',
    statBytes: 'ボディサイズ',
    statScheme: 'HMAC 方式',
    statusValid: '一致 (VALID)',
    statusInvalid: '不一致',
    statusWaiting: '待機中',
    driftOk: '5分以内 (正常)',
    driftWarn: '5分超過 (期限切れ注意)',
    driftNa: 'タイムスタンプなし',
    expectedHeader: '期待されるヘッダー値',
    rawDigest: '生の HMAC ダイジェスト',
    signedPayloadPreview: '署名対象となる正規化文字列',
    crlfHint: 'ヒント: ボディに CRLF (\\r\\n) が含まれています。多くのサービスは LF (\\n) のみを署名します。',
    prettyHint: 'ヒント: JSON の空白を圧縮すると署名が一致しました。フレームワークがボディを再整形していないか確認してください。',
    customAlgo: 'ハッシュアルゴリズム',
    customEnc: 'エンコード形式',
    endpointUrl: 'ローカル受信 URL',
    clearBtn: 'クリア',
  },
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

function base64ToBytes(b64: string): Uint8Array | null {
  try {
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length)
  let diff = a.length ^ b.length
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  }
  return diff === 0 && a.length > 0
}

function matchesAnySignature(
  digest: string,
  sigs: string[],
  encoding: 'hex' | 'base64',
): boolean {
  const expected = encoding === 'hex' ? digest.toLowerCase() : digest
  return sigs.some((sig) =>
    constantTimeEqual(expected, encoding === 'hex' ? sig.toLowerCase() : sig),
  )
}

async function computeHmac(
  secret: string,
  message: string,
  algo: 'SHA-256' | 'SHA-512' | 'SHA-1',
  encoding: 'hex' | 'base64',
  isStandardWebhooks: boolean,
): Promise<string> {
  const enc = new TextEncoder()
  let keyBytes: Uint8Array = enc.encode(secret)
  if (isStandardWebhooks) {
    const stripped = secret.startsWith('whsec_') ? secret.slice(6) : secret
    const decoded = base64ToBytes(stripped)
    if (decoded && decoded.length > 0) keyBytes = decoded
  }
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes.buffer as ArrayBuffer,
    { name: 'HMAC', hash: algo },
    false,
    ['sign'],
  )
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  const sigBytes = new Uint8Array(sigBuf)
  return encoding === 'hex' ? bytesToHex(sigBytes) : bytesToBase64(sigBytes)
}

export function WebhookSignatureVerifierTool() {
  const t = useLocalizedCopy(COPY)
  const [providerId, setProviderId] = useState<ProviderId>('stripe')
  const [secret, setSecret] = useState('')
  const [payload, setPayload] = useState('')
  const [timestamp, setTimestamp] = useState('1734300000')
  const [msgId, setMsgId] = useState('msg_2pK9xL01aBcDeFg')
  const [incomingHeader, setIncomingHeader] = useState('')
  const [customAlgo, setCustomAlgo] = useState<'SHA-256' | 'SHA-512' | 'SHA-1'>('SHA-256')
  const [customEnc, setCustomEnc] = useState<'hex' | 'base64'>('hex')
  const [endpointUrl, setEndpointUrl] = useState('http://localhost:3000/api/webhooks')

  const [computedDigest, setComputedDigest] = useState('')
  const [minifiedMatch, setMinifiedMatch] = useState(false)
  const [nowSec, setNowSec] = useState<number | null>(null)

  useEffect(() => {
    const current = Math.floor(Date.now() / 1000)
    setTimestamp(String(current))
    setNowSec(current)
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const provider = PROVIDERS[providerId]
  const activeAlgo = providerId === 'custom' ? customAlgo : provider.algo
  const activeEnc = providerId === 'custom' ? customEnc : provider.encoding

  const extracted = useMemo(
    () => provider.extractSignature(incomingHeader),
    [provider, incomingHeader],
  )
  const effectiveTs = extracted.parsedTs || timestamp
  const signedString = useMemo(
    () => provider.formatSignedString(effectiveTs, msgId, payload),
    [provider, effectiveTs, msgId, payload],
  )

  useEffect(() => {
    let cancelled = false
    if (!secret) {
      setComputedDigest('')
      setMinifiedMatch(false)
      return
    }
    void (async () => {
      try {
        const digest = await computeHmac(
          secret,
          signedString,
          activeAlgo,
          activeEnc,
          providerId === 'standard-webhooks',
        )
        if (cancelled) return
        setComputedDigest(digest)

        // Helpful trap detector: check if minified JSON matches when raw fails
        if (incomingHeader.trim() && !matchesAnySignature(digest, extracted.sigs, activeEnc)) {
          try {
            const minified = JSON.stringify(JSON.parse(payload))
            if (minified !== payload) {
              const altSigned = provider.formatSignedString(effectiveTs, msgId, minified)
              const altDigest = await computeHmac(
                secret,
                altSigned,
                activeAlgo,
                activeEnc,
                providerId === 'standard-webhooks',
              )
              if (!cancelled) {
                setMinifiedMatch(matchesAnySignature(altDigest, extracted.sigs, activeEnc))
              }
              return
            }
          } catch {
            // not JSON
          }
        }
        if (!cancelled) setMinifiedMatch(false)
      } catch {
        if (!cancelled) {
          setComputedDigest('')
          setMinifiedMatch(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [
    secret,
    signedString,
    activeAlgo,
    activeEnc,
    providerId,
    incomingHeader,
    extracted.sigs,
    payload,
    provider,
    effectiveTs,
    msgId,
  ])

  const expectedHeaderValue = useMemo(
    () => (computedDigest ? provider.formatHeaderValue(effectiveTs, computedDigest) : ''),
    [provider, effectiveTs, computedDigest],
  )

  const verificationStatus: 'waiting' | 'valid' | 'invalid' = useMemo(() => {
    if (!incomingHeader.trim() || !computedDigest) return 'waiting'
    return matchesAnySignature(computedDigest, extracted.sigs, activeEnc) ? 'valid' : 'invalid'
  }, [incomingHeader, computedDigest, activeEnc, extracted.sigs])

  const driftSec = useMemo(() => {
    if (!provider.usesTimestamp || nowSec === null) return null
    const trimmedTs = effectiveTs.trim()
    if (!trimmedTs) return null
    const parsed = Number(trimmedTs)
    if (!Number.isFinite(parsed)) return null
    return Math.abs(nowSec - parsed)
  }, [provider.usesTimestamp, nowSec, effectiveTs])

  const bodyBytes = useMemo(() => new TextEncoder().encode(payload).length, [payload])

  const curlCommand = useMemo(() => {
    const escapedBody = payload.replaceAll("'", "'\\''")
    const headers: string[] = [
      `-H 'Content-Type: application/json'`,
      `-H '${provider.headerName}: ${expectedHeaderValue}'`,
    ]
    if (providerId === 'slack') {
      headers.push(`-H 'X-Slack-Request-Timestamp: ${effectiveTs}'`)
    }
    if (providerId === 'standard-webhooks') {
      headers.push(`-H 'webhook-id: ${msgId}'`)
      headers.push(`-H 'webhook-timestamp: ${effectiveTs}'`)
    }
    return `curl -X POST '${endpointUrl}' \\\n  ${headers.join(' \\\n  ')} \\\n  --data-raw '${escapedBody}'`
  }, [endpointUrl, payload, provider.headerName, expectedHeaderValue, providerId, effectiveTs, msgId])

  const switchProvider = (nextId: ProviderId) => {
    setProviderId(nextId)
    setIncomingHeader('')
  }

  const loadSample = () => {
    const p = PROVIDERS[providerId]
    setSecret(p.sampleSecret)
    setPayload(p.samplePayload)
    setIncomingHeader('')
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={t.statStatus}
          value={
            verificationStatus === 'valid'
              ? t.statusValid
              : verificationStatus === 'invalid'
                ? t.statusInvalid
                : t.statusWaiting
          }
        />
        <StatTile
          label={t.statDrift}
          value={driftSec === null ? '—' : `${driftSec}s`}
          sub={
            driftSec === null
              ? t.driftNa
              : driftSec <= 300
                ? t.driftOk
                : t.driftWarn
          }
        />
        <StatTile label={t.statBytes} value={`${bodyBytes} B`} />
        <StatTile label={t.statScheme} value={`HMAC-${activeAlgo}`} sub={activeEnc.toUpperCase()} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <ToolPanel
          eyebrow={t.eyebrowInput}
          title={t.titleInput}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton variant="ghost" size="sm" onClick={loadSample}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t.loadSampleBtn}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSecret('')
                  setPayload('')
                  setIncomingHeader('')
                }}
              >
                <span>{t.clearBtn}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={t.providerLabel}>
                <ToolSelect
                  value={providerId}
                  onChange={(e) => switchProvider(e.target.value as ProviderId)}
                >
                  {Object.values(PROVIDERS).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={t.secretLabel} hint={t.secretHint}>
                <ToolInput
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder={provider.sampleSecret}
                  className="pt-mono text-xs"
                />
              </ToolField>
            </div>

            {providerId === 'custom' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={t.customAlgo}>
                  <ToolSelect
                    value={customAlgo}
                    onChange={(e) => setCustomAlgo(e.target.value as 'SHA-256' | 'SHA-512' | 'SHA-1')}
                  >
                    <option value="SHA-256">HMAC-SHA256</option>
                    <option value="SHA-512">HMAC-SHA512</option>
                    <option value="SHA-1">HMAC-SHA1</option>
                  </ToolSelect>
                </ToolField>
                <ToolField label={t.customEnc}>
                  <ToolSelect
                    value={customEnc}
                    onChange={(e) => setCustomEnc(e.target.value as 'hex' | 'base64')}
                  >
                    <option value="hex">Hex (lowercase)</option>
                    <option value="base64">Base64</option>
                  </ToolSelect>
                </ToolField>
              </div>
            )}

            {(provider.usesTimestamp || provider.usesMsgId) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {provider.usesTimestamp && (
                  <ToolField
                    label={t.timestampLabel}
                    actions={
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const now = Math.floor(Date.now() / 1000)
                          setTimestamp(String(now))
                          setNowSec(now)
                        }}
                      >
                        <Clock className="h-3 w-3" />
                        <span>{t.nowBtn}</span>
                      </ToolButton>
                    }
                  >
                    <ToolInput
                      value={timestamp}
                      onChange={(e) => setTimestamp(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                )}
                {provider.usesMsgId && (
                  <ToolField label={t.msgIdLabel}>
                    <ToolInput
                      value={msgId}
                      onChange={(e) => setMsgId(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                )}
              </div>
            )}

            <ToolField label={t.payloadLabel} hint={t.payloadHint}>
              <ToolTextarea
                rows={6}
                value={payload}
                onChange={(e) => setPayload(e.target.value)}
                placeholder={provider.samplePayload}
                className="pt-mono text-xs"
              />
            </ToolField>

            {payload.includes('\r\n') && (
              <div className="flex items-start gap-2 rounded-lg border border-[var(--pt-accent-2)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-accent-2)]" />
                <span>{t.crlfHint}</span>
              </div>
            )}
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={t.eyebrowResult}
          title={t.titleResult}
          actions={
            <ToolBadge
              tone={
                verificationStatus === 'valid'
                  ? 'success'
                  : verificationStatus === 'invalid'
                    ? 'danger'
                    : 'neutral'
              }
            >
              {verificationStatus === 'valid' && <CheckCircle2 className="h-3 w-3" />}
              {verificationStatus === 'invalid' && <XCircle className="h-3 w-3" />}
              {verificationStatus === 'waiting' && <ShieldCheck className="h-3 w-3" />}
              <span>
                {verificationStatus === 'valid'
                  ? t.statusValid
                  : verificationStatus === 'invalid'
                    ? t.statusInvalid
                    : t.statusWaiting}
              </span>
            </ToolBadge>
          }
        >
          <div className="space-y-3">
            <ToolField
              label={t.incomingHeaderLabel}
              hint={t.incomingHeaderHint}
              actions={
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setIncomingHeader(expectedHeaderValue)}
                  disabled={!expectedHeaderValue}
                >
                  <KeyRound className="h-3 w-3" />
                  <span>{t.fillComputedBtn}</span>
                </ToolButton>
              }
            >
              <ToolInput
                value={incomingHeader}
                onChange={(e) => setIncomingHeader(e.target.value)}
                placeholder={`${provider.headerName} value…`}
                className="pt-mono text-xs"
              />
            </ToolField>

            {minifiedMatch && (
              <div className="flex items-start gap-2 rounded-lg border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                <span>{t.prettyHint}</span>
              </div>
            )}

            <ToolField label={`${t.expectedHeader} (${provider.headerName})`}>
              <CodeOutput value={expectedHeaderValue} />
            </ToolField>

            <ToolField label={t.rawDigest}>
              <CodeOutput value={computedDigest} />
            </ToolField>

            <ToolField label={t.signedPayloadPreview}>
              <CodeOutput
                value={payload || secret ? signedString : ''}
                className="max-h-32 overflow-y-auto"
              />
            </ToolField>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        eyebrow={t.eyebrowCurl}
        title={t.titleCurl}
        actions={
          <div className="flex items-center gap-2">
            <CopyButton value={curlCommand} />
          </div>
        }
      >
        <div className="space-y-3">
          <ToolField label={t.endpointUrl}>
            <ToolInput
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              className="pt-mono text-xs"
            />
          </ToolField>
          <div className="flex items-start gap-2">
            <Terminal className="mt-3 h-4 w-4 shrink-0 text-[var(--pt-ink-muted)]" />
            <CodeOutput value={curlCommand} className="flex-1" copyable={false} />
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
