import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Link2,
  RefreshCw,
  ShieldCheck,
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
  ToolToggle,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ActiveTab = 'builder' | 'callback' | 'pkce'
type PkceMethod = 'S256' | 'plain'

interface ProviderPreset {
  id: string
  label: string
  authEndpoint: string
  tokenEndpoint: string
  scopes: string
  responseType: string
  extraParams: string
}

const SAMPLE_CALLBACK =
  'https://app.example.com/auth/callback?code=4%2F0AfJohXm_demo_auth_code&state=st_9f4b8c2a1d7e603f&scope=openid%20email%20profile'
const SAMPLE_PKCE_VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
const SAMPLE_PKCE_CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'

const PROVIDERS: ProviderPreset[] = [
  {
    id: 'github',
    label: 'GitHub',
    authEndpoint: 'https://github.com/login/oauth/authorize',
    tokenEndpoint: 'https://github.com/login/oauth/access_token',
    scopes: 'read:user user:email',
    responseType: 'code',
    extraParams: '',
  },
  {
    id: 'google',
    label: 'Google OIDC',
    authEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenEndpoint: 'https://oauth2.googleapis.com/token',
    scopes: 'openid email profile',
    responseType: 'code',
    extraParams: 'access_type=offline&prompt=consent',
  },
  {
    id: 'microsoft',
    label: 'Microsoft Entra',
    authEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scopes: 'openid profile email offline_access User.Read',
    responseType: 'code',
    extraParams: 'response_mode=query',
  },
  {
    id: 'discord',
    label: 'Discord',
    authEndpoint: 'https://discord.com/oauth2/authorize',
    tokenEndpoint: 'https://discord.com/api/oauth2/token',
    scopes: 'identify email',
    responseType: 'code',
    extraParams: 'prompt=consent',
  },
  {
    id: 'auth0',
    label: 'Auth0 / Generic OIDC',
    authEndpoint: 'https://tenant.us.auth0.com/authorize',
    tokenEndpoint: 'https://tenant.us.auth0.com/oauth/token',
    scopes: 'openid profile email offline_access',
    responseType: 'code',
    extraParams: 'audience=https://api.example.com',
  },
]

const ERROR_HINTS: Record<string, Record<LocaleId, string>> = {
  invalid_request: {
    en: 'Missing required parameter, unsupported parameter value, or malformed query string.',
    'zh-CN': '缺少必填参数（如 client_id/redirect_uri）、参数重复或格式错误。',
    ja: '必須パラメータの欠落・重複・不正な形式です。',
  },
  unauthorized_client: {
    en: 'Client is not authorized to use this grant type or authorization flow.',
    'zh-CN': '当前应用未被授权使用该授权模式（response_type / grant_type）。',
    ja: 'このクライアントは指定された認可フローの使用を許可されていません。',
  },
  access_denied: {
    en: 'The user clicked Deny/Cancel or the authorization server rejected consent.',
    'zh-CN': '用户在授权页点击了拒绝/取消，或服务端策略拒绝了授权请求。',
    ja: 'ユーザーが同意を拒否またはキャンセルしました。',
  },
  invalid_scope: {
    en: 'One or more requested scopes are unknown, malformed, or not enabled on the app.',
    'zh-CN': '请求的 scope 拼写错误、格式非法或未在应用控制台勾选开通。',
    ja: '要求された scope が未定義またはアプリ側で未有効化です。',
  },
  redirect_uri_mismatch: {
    en: 'redirect_uri does not exactly match the registered callback URL (check scheme, port, trailing slash).',
    'zh-CN': 'redirect_uri 与后台登记的回调地址未精确匹配（请核对协议、端口与末尾斜杠）。',
    ja: 'redirect_uri が登録済みコールバック URL と完全一致していません（末尾スラッシュ等に注意）。',
  },
  invalid_grant: {
    en: 'Authorization code expired, already used once, or code_verifier does not match code_challenge.',
    'zh-CN': '授权码已过期、被重复消费，或换取 Token 时的 code_verifier 与 code_challenge 不匹配。',
    ja: '認可コードの期限切れ・再利用、または code_verifier の不一致です。',
  },
}

const COPY: Record<
  LocaleId,
  {
    tabBuilder: string
    tabCallback: string
    tabPkce: string
    eyebrowParams: string
    titleParams: string
    eyebrowOutput: string
    titleOutput: string
    eyebrowCallback: string
    titleCallback: string
    eyebrowPkce: string
    titlePkce: string
    authEndpointLabel: string
    tokenEndpointLabel: string
    clientIdLabel: string
    redirectUriLabel: string
    scopesLabel: string
    responseTypeLabel: string
    extraParamsLabel: string
    usePkceLabel: string
    pkceMethodLabel: string
    includeNonceLabel: string
    regenSecretsBtn: string
    verifierLabel: string
    challengeLabel: string
    stateLabel: string
    nonceLabel: string
    authUrlLabel: string
    curlExchangeLabel: string
    fetchExchangeLabel: string
    statPkce: string
    statParams: string
    statScopes: string
    statEntropy: string
    callbackInputLabel: string
    loadSuccessSample: string
    loadErrorSample: string
    stateMatchPass: string
    stateMatchFail: string
    securityFindings: string
    parsedParamsTitle: string
    callbackParseError: string
    pkceVerifyInputVerifier: string
    pkceVerifyInputChallenge: string
    pkceVerifyPass: string
    pkceVerifyFail: string
    computedChallengeLabel: string
    sampleBtn: string
  }
> = {
  en: {
    tabBuilder: 'Auth URL & PKCE Builder',
    tabCallback: 'Callback & Error Debugger',
    tabPkce: 'PKCE S256 Verifier',
    eyebrowParams: 'OAuth 2.0 / OIDC Parameters',
    titleParams: 'Provider Presets, Scopes & PKCE Secrets',
    eyebrowOutput: 'Generated Artifacts',
    titleOutput: 'Authorization URL & Token Exchange Snippets',
    eyebrowCallback: 'Redirect Callback Inspector',
    titleCallback: 'Parse Query/Hash Params, State & RFC 6749 Errors',
    eyebrowPkce: 'RFC 7636 S256 Check',
    titlePkce: 'Verify code_verifier ↔ code_challenge Offline',
    authEndpointLabel: 'Authorization Endpoint',
    tokenEndpointLabel: 'Token Endpoint (for curl / fetch)',
    clientIdLabel: 'client_id',
    redirectUriLabel: 'redirect_uri',
    scopesLabel: 'scope (space-separated)',
    responseTypeLabel: 'response_type',
    extraParamsLabel: 'Extra query params (k=v&k2=v2)',
    usePkceLabel: 'Attach PKCE (code_challenge)',
    pkceMethodLabel: 'code_challenge_method',
    includeNonceLabel: 'Include OIDC nonce',
    regenSecretsBtn: 'Regenerate PKCE & State',
    verifierLabel: 'code_verifier (keep secret on client)',
    challengeLabel: 'code_challenge (sent in auth URL)',
    stateLabel: 'state (CSRF token)',
    nonceLabel: 'nonce (OIDC replay guard)',
    authUrlLabel: 'Ready-to-Use Authorization URL',
    curlExchangeLabel: 'Token Exchange cURL (Authorization Code + PKCE)',
    fetchExchangeLabel: 'JavaScript / Node.js fetch() Snippet',
    statPkce: 'PKCE Method',
    statParams: 'Query Params',
    statScopes: 'Scopes',
    statEntropy: 'Verifier Length',
    callbackInputLabel: 'Paste full OAuth callback URL (query ?code=... or fragment #access_token=...)',
    loadSuccessSample: 'Load Success Sample',
    loadErrorSample: 'Load Error Sample',
    stateMatchPass: 'CSRF state matches your currently generated state token.',
    stateMatchFail: 'State mismatch against current builder state (expected if pasted from external session).',
    securityFindings: 'Security & Flow Checks',
    parsedParamsTitle: 'Extracted Callback Parameters',
    callbackParseError: 'Could not parse callback URL. Check the scheme, host, or port syntax.',
    pkceVerifyInputVerifier: 'code_verifier (43–128 RFC 7636 unreserved chars)',
    pkceVerifyInputChallenge: 'Expected code_challenge (Base64URL SHA-256)',
    pkceVerifyPass: 'MATCH — SHA256(code_verifier) equals expected code_challenge.',
    pkceVerifyFail: 'MISMATCH — Derived S256 challenge does not match expected value.',
    computedChallengeLabel: 'Derived S256 code_challenge',
    sampleBtn: 'Sample',
  },
  'zh-CN': {
    tabBuilder: '授权链接与 PKCE 构建器',
    tabCallback: '回调 URL 与错误排查器',
    tabPkce: 'PKCE S256 校验器',
    eyebrowParams: 'OAuth 2.0 / OIDC 参数配置',
    titleParams: '主流平台预设、Scope 与 PKCE 密钥对',
    eyebrowOutput: '生成结果与换取代码',
    titleOutput: '完整授权链接与 Token 换取代码片段',
    eyebrowCallback: '回调地址解析诊断',
    titleCallback: '解析 Query/Hash 参数、校验 State 与 RFC 6749 错误码',
    eyebrowPkce: 'RFC 7636 S256 离线验算',
    titlePkce: '核对 code_verifier 与 code_challenge 是否匹配',
    authEndpointLabel: '授权端点 (Authorization Endpoint)',
    tokenEndpointLabel: '令牌端点 (Token Endpoint，用于生成代码)',
    clientIdLabel: 'client_id',
    redirectUriLabel: 'redirect_uri（回调地址）',
    scopesLabel: 'scope（空格分隔）',
    responseTypeLabel: 'response_type',
    extraParamsLabel: '附加参数（k=v&k2=v2）',
    usePkceLabel: '启用 PKCE (code_challenge)',
    pkceMethodLabel: 'code_challenge_method',
    includeNonceLabel: '附加 OIDC nonce',
    regenSecretsBtn: '重新生成 PKCE 与 State',
    verifierLabel: 'code_verifier（客户端保密，换 Token 时提交）',
    challengeLabel: 'code_challenge（放入授权链接）',
    stateLabel: 'state（防 CSRF 令牌）',
    nonceLabel: 'nonce（防 OIDC 重放）',
    authUrlLabel: '可直接使用的授权链接 (Authorization URL)',
    curlExchangeLabel: '换取 Token 的 cURL 命令（携带 code_verifier）',
    fetchExchangeLabel: 'JavaScript / Node.js fetch() 代码片段',
    statPkce: 'PKCE 模式',
    statParams: '参数个数',
    statScopes: 'Scope 数量',
    statEntropy: 'Verifier 长度',
    callbackInputLabel: '粘贴完整的 OAuth 回调链接（支持 ?code=... 或 #access_token=...）',
    loadSuccessSample: '加载成功回调示例',
    loadErrorSample: '加载报错回调示例',
    stateMatchPass: 'CSRF state 与当前构建器生成的 state 完全一致。',
    stateMatchFail: '回调中的 state 与当前构建器 state 不一致（若来自外部会话属正常，需自行比对）。',
    securityFindings: '安全与协议规范检查',
    parsedParamsTitle: '解析出的回调参数',
    callbackParseError: '无法解析回调 URL，请检查协议、主机名或端口格式是否正确。',
    pkceVerifyInputVerifier: 'code_verifier（43–128 位 RFC 7636 字符）',
    pkceVerifyInputChallenge: '期望的 code_challenge（Base64URL SHA-256）',
    pkceVerifyPass: '匹配成功 — BASE64URL(SHA256(code_verifier)) 与目标一致。',
    pkceVerifyFail: '校验不匹配 — 计算得到的 S256 challenge 与目标值不一致。',
    computedChallengeLabel: '实际计算出的 S256 code_challenge',
    sampleBtn: '示例',
  },
  ja: {
    tabBuilder: '認可URL＆PKCE ビルダー',
    tabCallback: 'コールバック＆エラー診断',
    tabPkce: 'PKCE S256 検証',
    eyebrowParams: 'OAuth 2.0 / OIDC パラメータ',
    titleParams: 'プロバイダプリセット・Scope・PKCE 生成',
    eyebrowOutput: '生成結果＆トークン交換コード',
    titleOutput: '認可 URL と cURL / fetch スニペット',
    eyebrowCallback: 'リダイレクトコールバック解析',
    titleCallback: 'クエリ/フラグメント解析・state 照合・エラー解説',
    eyebrowPkce: 'RFC 7636 S256 オフライン検証',
    titlePkce: 'code_verifier ↔ code_challenge 一致チェック',
    authEndpointLabel: '認可エンドポイント',
    tokenEndpointLabel: 'トークンエンドポイント (コード生成用)',
    clientIdLabel: 'client_id',
    redirectUriLabel: 'redirect_uri',
    scopesLabel: 'scope（スペース区切り）',
    responseTypeLabel: 'response_type',
    extraParamsLabel: '追加パラメータ (k=v&k2=v2)',
    usePkceLabel: 'PKCE (code_challenge) を付与',
    pkceMethodLabel: 'code_challenge_method',
    includeNonceLabel: 'OIDC nonce を含める',
    regenSecretsBtn: 'PKCE・State を再生成',
    verifierLabel: 'code_verifier（クライアント側で保持）',
    challengeLabel: 'code_challenge（認可 URL に付与）',
    stateLabel: 'state（CSRF 対策トークン）',
    nonceLabel: 'nonce（OIDC リプレイ防止）',
    authUrlLabel: '生成された認可 URL',
    curlExchangeLabel: 'トークン交換 cURL（code_verifier 付き）',
    fetchExchangeLabel: 'JavaScript / Node.js fetch() スニペット',
    statPkce: 'PKCE 方式',
    statParams: 'クエリ数',
    statScopes: 'Scope 数',
    statEntropy: 'Verifier 長',
    callbackInputLabel: 'コールバック URL 全体を貼り付け（?code=... または #access_token=...）',
    loadSuccessSample: '成功サンプル読込',
    loadErrorSample: 'エラーサンプル読込',
    stateMatchPass: 'CSRF state が現在のビルダー生成値と一致しました。',
    stateMatchFail: '現在のビルダーの state と異なります（別セッションの場合は手動確認してください）。',
    securityFindings: 'セキュリティ＆フロー診断',
    parsedParamsTitle: '抽出されたコールバックパラメータ',
    callbackParseError: 'コールバック URL を解析できませんでした。スキーム・ホスト・ポート形式を確認してください。',
    pkceVerifyInputVerifier: 'code_verifier（43–128文字の RFC 7636 文字）',
    pkceVerifyInputChallenge: '期待する code_challenge（Base64URL SHA-256）',
    pkceVerifyPass: '一致 — SHA256(code_verifier) が期待値と完全一致しました。',
    pkceVerifyFail: '不一致 — 導出された S256 challenge が期待値と異なります。',
    computedChallengeLabel: '導出された S256 code_challenge',
    sampleBtn: 'サンプル',
  },
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i])
  }
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function randomBase64Url(byteLen: number): string {
  if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
    return 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
  }
  const bytes = new Uint8Array(byteLen)
  crypto.getRandomValues(bytes)
  return toBase64Url(bytes)
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

function sha256Fallback(data: Uint8Array): Uint8Array {
  let h0 = 0x6a09e667
  let h1 = 0xbb67ae85
  let h2 = 0x3c6ef372
  let h3 = 0xa54ff53a
  let h4 = 0x510e527f
  let h5 = 0x9b05688c
  let h6 = 0x1f83d9ab
  let h7 = 0x5be0cd19

  const bitLen = data.length * 8
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64
  const padded = new Uint8Array(paddedLen)
  padded.set(data)
  padded[data.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false)
  view.setUint32(paddedLen - 4, bitLen >>> 0, false)

  const w = new Uint32Array(64)
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false)
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3)
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }

    let a = h0
    let b = h1
    let c = h2
    let d = h3
    let e = h4
    let f = h5
    let g = h6
    let h = h7

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))
      const ch = (e & f) ^ (~e & g)
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (S0 + maj) >>> 0

      h = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }

    h0 = (h0 + a) >>> 0
    h1 = (h1 + b) >>> 0
    h2 = (h2 + c) >>> 0
    h3 = (h3 + d) >>> 0
    h4 = (h4 + e) >>> 0
    h5 = (h5 + f) >>> 0
    h6 = (h6 + g) >>> 0
    h7 = (h7 + h) >>> 0
  }

  const out = new Uint8Array(32)
  const outView = new DataView(out.buffer)
  outView.setUint32(0, h0, false)
  outView.setUint32(4, h1, false)
  outView.setUint32(8, h2, false)
  outView.setUint32(12, h3, false)
  outView.setUint32(16, h4, false)
  outView.setUint32(20, h5, false)
  outView.setUint32(24, h6, false)
  outView.setUint32(28, h7, false)
  return out
}

async function computeS256(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier)
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', data)
      return toBase64Url(new Uint8Array(digest))
    } catch {
      // Fallback to pure-JS SHA-256 when WebCrypto subtle fails
    }
  }
  return toBase64Url(sha256Fallback(data))
}

export function OAuthPkceUrlLabTool() {
  const { locale } = useI18n()
  const c = useLocalizedCopy(COPY)
  const [activeTab, setActiveTab] = useState<ActiveTab>('builder')

  // Builder state
  const [authEndpoint, setAuthEndpoint] = useState(PROVIDERS[1].authEndpoint)
  const [tokenEndpoint, setTokenEndpoint] = useState(PROVIDERS[1].tokenEndpoint)
  const [clientId, setClientId] = useState('my-web-client-id')
  const [redirectUri, setRedirectUri] = useState('https://app.example.com/auth/callback')
  const [scopes, setScopes] = useState(PROVIDERS[1].scopes)
  const [responseType, setResponseType] = useState('code')
  const [extraParams, setExtraParams] = useState(PROVIDERS[1].extraParams)
  const [usePkce, setUsePkce] = useState(true)
  const [pkceMethod, setPkceMethod] = useState<PkceMethod>('S256')
  const [includeNonce, setIncludeNonce] = useState(true)

  const [verifier, setVerifier] = useState('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')
  const [challenge, setChallenge] = useState('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  const [stateToken, setStateToken] = useState('st_9f4b8c2a1d7e603f')
  const [nonceToken, setNonceToken] = useState('nc_5e1a7c8b2f4d901a')

  // Callback debugger state
  const [callbackInput, setCallbackInput] = useState('')

  // Standalone PKCE verifier tab
  const [checkVerifier, setCheckVerifier] = useState('')
  const [checkChallenge, setCheckChallenge] = useState('')
  const [derivedChallenge, setDerivedChallenge] = useState('')

  useEffect(() => {
    if (pkceMethod === 'plain') {
      setChallenge(verifier)
      return
    }
    if (!verifier) {
      setChallenge('')
      return
    }
    let cancelled = false
    void computeS256(verifier).then((res) => {
      if (!cancelled) setChallenge(res)
    })
    return () => {
      cancelled = true
    }
  }, [verifier, pkceMethod])

  useEffect(() => {
    if (!checkVerifier.trim()) {
      setDerivedChallenge('')
      return
    }
    let cancelled = false
    void computeS256(checkVerifier).then((res) => {
      if (!cancelled) setDerivedChallenge(res)
    })
    return () => {
      cancelled = true
    }
  }, [checkVerifier])

  const regenerateSecrets = () => {
    setVerifier(randomBase64Url(32))
    setStateToken(randomBase64Url(16))
    setNonceToken(randomBase64Url(16))
  }

  const applyProvider = (preset: ProviderPreset) => {
    setAuthEndpoint(preset.authEndpoint)
    setTokenEndpoint(preset.tokenEndpoint)
    setScopes(preset.scopes)
    setResponseType(preset.responseType)
    setExtraParams(preset.extraParams)
  }

  const { authUrl, paramCount, scopeCount } = useMemo(() => {
    try {
      const url = new URL(authEndpoint.trim() || 'https://example.com/authorize')
      if (clientId.trim()) url.searchParams.set('client_id', clientId.trim())
      if (redirectUri.trim()) url.searchParams.set('redirect_uri', redirectUri.trim())
      if (responseType.trim()) url.searchParams.set('response_type', responseType.trim())
      const cleanScopes = scopes.trim().split(/\s+/).filter(Boolean)
      if (cleanScopes.length > 0) url.searchParams.set('scope', cleanScopes.join(' '))
      if (stateToken.trim()) url.searchParams.set('state', stateToken.trim())
      if (includeNonce && nonceToken.trim()) url.searchParams.set('nonce', nonceToken.trim())
      if (usePkce && challenge) {
        url.searchParams.set('code_challenge', challenge)
        url.searchParams.set('code_challenge_method', pkceMethod)
      }
      if (extraParams.trim()) {
        const extra = new URLSearchParams(extraParams.trim())
        extra.forEach((v, k) => {
          if (k) url.searchParams.set(k, v)
        })
      }
      let count = 0
      url.searchParams.forEach(() => {
        count++
      })
      return { authUrl: url.toString(), paramCount: count, scopeCount: cleanScopes.length }
    } catch {
      return { authUrl: '', paramCount: 0, scopeCount: 0 }
    }
  }, [
    authEndpoint,
    clientId,
    redirectUri,
    responseType,
    scopes,
    stateToken,
    includeNonce,
    nonceToken,
    usePkce,
    challenge,
    pkceMethod,
    extraParams,
  ])

  const curlSnippet = useMemo(() => {
    const lines = [
      `curl -X POST "${tokenEndpoint.trim()}" \\`,
      `  -H "Content-Type: application/x-www-form-urlencoded" \\`,
      `  -H "Accept: application/json" \\`,
      `  -d "grant_type=authorization_code" \\`,
      `  -d "client_id=${clientId.trim()}" \\`,
      `  -d "redirect_uri=${encodeURIComponent(redirectUri.trim())}" \\`,
      `  -d "code=YOUR_AUTH_CODE"${usePkce ? ' \\' : ''}`,
    ]
    if (usePkce) {
      lines.push(`  -d "code_verifier=${verifier}"`)
    }
    return lines.join('\n')
  }, [tokenEndpoint, clientId, redirectUri, usePkce, verifier])

  const fetchSnippet = useMemo(() => {
    const bodyObj: Record<string, string> = {
      grant_type: 'authorization_code',
      client_id: clientId.trim(),
      redirect_uri: redirectUri.trim(),
      code: 'YOUR_AUTH_CODE',
    }
    if (usePkce) bodyObj.code_verifier = verifier
    return `const res = await fetch(${JSON.stringify(tokenEndpoint.trim())}, {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
  body: new URLSearchParams(${JSON.stringify(bodyObj, null, 2)}),
})
const tokens = await res.json()`
  }, [tokenEndpoint, clientId, redirectUri, usePkce, verifier])

  const parsedCallback = useMemo(() => {
    const raw = callbackInput.trim()
    if (!raw) return null
    try {
      const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)
      const normalized = hasScheme ? raw : `https://callback.local/${raw.replace(/^\//, '')}`
      const u = new URL(normalized)
      const queryParams = [...u.searchParams.entries()].map(([k, v]) => ({
        source: 'query' as const,
        key: k,
        value: v,
      }))
      const hashStr = u.hash.startsWith('#') ? u.hash.slice(1) : ''
      const hashParams = hashStr
        ? [...new URLSearchParams(hashStr).entries()].map(([k, v]) => ({
            source: 'hash' as const,
            key: k,
            value: v,
          }))
        : []
      const all = [...queryParams, ...hashParams]
      const map = Object.fromEntries(all.map((p) => [p.key, p.value]))
      const warnings: string[] = []
      if (!map.state) warnings.push('Missing CSRF `state` parameter.')
      if (hashParams.some((p) => p.key === 'access_token')) {
        warnings.push('Implicit flow token detected in URL fragment (#access_token). Prefer Authorization Code + PKCE.')
      }
      if (u.protocol === 'http:' && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') {
        warnings.push('Non-HTTPS callback URL on non-localhost domain.')
      }
      return { ok: true as const, url: u, params: all, map, warnings }
    } catch {
      return { ok: false as const }
    }
  }, [callbackInput])

  const pkceMatches =
    derivedChallenge.length > 0 && derivedChallenge === checkChallenge.trim()

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ToolButton
          variant={activeTab === 'builder' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('builder')}
        >
          <Link2 className="h-4 w-4" />
          <span>{c.tabBuilder}</span>
        </ToolButton>
        <ToolButton
          variant={activeTab === 'callback' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('callback')}
        >
          <ShieldCheck className="h-4 w-4" />
          <span>{c.tabCallback}</span>
        </ToolButton>
        <ToolButton
          variant={activeTab === 'pkce' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('pkce')}
        >
          <KeyRound className="h-4 w-4" />
          <span>{c.tabPkce}</span>
        </ToolButton>
      </div>

      {activeTab === 'builder' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={c.statPkce} value={usePkce ? pkceMethod : 'OFF'} />
            <StatTile label={c.statParams} value={paramCount} />
            <StatTile label={c.statScopes} value={scopeCount} />
            <StatTile label={c.statEntropy} value={`${verifier.length} ch`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <ToolPanel
                eyebrow={c.eyebrowParams}
                title={c.titleParams}
                actions={
                  <ToolButton variant="secondary" size="sm" onClick={regenerateSecrets}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{c.regenSecretsBtn}</span>
                  </ToolButton>
                }
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {PROVIDERS.map((p) => (
                      <ToolButton
                        key={p.id}
                        variant="ghost"
                        size="sm"
                        onClick={() => applyProvider(p)}
                      >
                        {p.label}
                      </ToolButton>
                    ))}
                  </div>

                  <ToolField label={c.authEndpointLabel}>
                    <ToolInput
                      value={authEndpoint}
                      onChange={(e) => setAuthEndpoint(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>

                  <ToolField label={c.tokenEndpointLabel}>
                    <ToolInput
                      value={tokenEndpoint}
                      onChange={(e) => setTokenEndpoint(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <ToolField label={c.clientIdLabel}>
                      <ToolInput
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        className="pt-mono text-xs"
                      />
                    </ToolField>
                    <ToolField label={c.responseTypeLabel}>
                      <ToolSelect
                        value={responseType}
                        onChange={(e) => setResponseType(e.target.value)}
                      >
                        <option value="code">code (Authorization Code)</option>
                        <option value="code id_token">code id_token (Hybrid)</option>
                        <option value="id_token">id_token (OIDC Implicit)</option>
                      </ToolSelect>
                    </ToolField>
                  </div>

                  <ToolField label={c.redirectUriLabel}>
                    <ToolInput
                      value={redirectUri}
                      onChange={(e) => setRedirectUri(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>

                  <ToolField label={c.scopesLabel}>
                    <ToolInput
                      value={scopes}
                      onChange={(e) => setScopes(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>

                  <ToolField label={c.extraParamsLabel}>
                    <ToolInput
                      value={extraParams}
                      onChange={(e) => setExtraParams(e.target.value)}
                      className="pt-mono text-xs"
                      placeholder="access_type=offline&prompt=consent"
                    />
                  </ToolField>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <ToolToggle
                      checked={usePkce}
                      onChange={setUsePkce}
                      label={c.usePkceLabel}
                    />
                    <ToolToggle
                      checked={includeNonce}
                      onChange={setIncludeNonce}
                      label={c.includeNonceLabel}
                    />
                  </div>

                  <div className="grid gap-3 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 sm:grid-cols-2">
                    {usePkce && (
                      <ToolField label={c.pkceMethodLabel}>
                        <ToolSelect
                          value={pkceMethod}
                          onChange={(e) => setPkceMethod(e.target.value as PkceMethod)}
                        >
                          <option value="S256">S256 (Recommended)</option>
                          <option value="plain">plain (Legacy)</option>
                        </ToolSelect>
                      </ToolField>
                    )}
                    <div className={!usePkce && !includeNonce ? 'sm:col-span-2' : undefined}>
                      <ToolField label={c.stateLabel}>
                        <ToolInput
                          value={stateToken}
                          onChange={(e) => setStateToken(e.target.value)}
                          className="pt-mono text-xs"
                        />
                      </ToolField>
                    </div>
                    {usePkce && (
                      <>
                        <div className="sm:col-span-2">
                          <ToolField
                            label={c.verifierLabel}
                            actions={<CopyButton value={verifier} />}
                          >
                            <ToolInput
                              value={verifier}
                              onChange={(e) => setVerifier(e.target.value)}
                              className="pt-mono text-xs"
                            />
                          </ToolField>
                        </div>
                        <div className="sm:col-span-2">
                          <ToolField
                            label={c.challengeLabel}
                            actions={<CopyButton value={challenge} />}
                          >
                            <ToolInput
                              readOnly
                              value={challenge}
                              className="pt-mono text-xs opacity-90"
                            />
                          </ToolField>
                        </div>
                      </>
                    )}
                    {includeNonce && (
                      <div className={usePkce ? 'sm:col-span-2' : undefined}>
                        <ToolField label={c.nonceLabel}>
                          <ToolInput
                            value={nonceToken}
                            onChange={(e) => setNonceToken(e.target.value)}
                            className="pt-mono text-xs"
                          />
                        </ToolField>
                      </div>
                    )}
                  </div>
                </div>
              </ToolPanel>
            </div>

            <div className="space-y-4 lg:col-span-6">
              <ToolPanel eyebrow={c.eyebrowOutput} title={c.titleOutput}>
                <div className="space-y-4">
                  <ToolField label={c.authUrlLabel}>
                    <CodeOutput value={authUrl} />
                  </ToolField>

                  <ToolField label={c.curlExchangeLabel}>
                    <CodeOutput value={curlSnippet} />
                  </ToolField>

                  <ToolField label={c.fetchExchangeLabel}>
                    <CodeOutput value={fetchSnippet} />
                  </ToolField>
                </div>
              </ToolPanel>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'callback' && (
        <ToolPanel
          eyebrow={c.eyebrowCallback}
          title={c.titleCallback}
          actions={
            <div className="flex flex-wrap gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() =>
                  setCallbackInput(
                    `https://app.example.com/auth/callback?code=4%2F0AfJohXm_demo_code&state=${encodeURIComponent(stateToken)}&scope=openid%20email`,
                  )
                }
              >
                {c.loadSuccessSample}
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() =>
                  setCallbackInput(
                    'https://app.example.com/auth/callback?error=redirect_uri_mismatch&error_description=The+redirect_uri+MUST+match+the+registered+callback+URL&state=wrong_state',
                  )
                }
              >
                {c.loadErrorSample}
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-4">
            <ToolField label={c.callbackInputLabel}>
              <ToolTextarea
                rows={3}
                value={callbackInput}
                onChange={(e) => setCallbackInput(e.target.value)}
                placeholder={SAMPLE_CALLBACK}
                className="pt-mono text-xs"
              />
            </ToolField>

            {parsedCallback && !parsedCallback.ok && (
              <div className="flex items-center gap-2 rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] p-3 text-xs font-medium text-[var(--pt-danger)]">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{c.callbackParseError}</span>
              </div>
            )}

            {parsedCallback && parsedCallback.ok && (
              <div className="space-y-3">
                {/* Error explanation banner if error param exists */}
                {parsedCallback.map.error && (
                  <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] p-3 text-xs">
                    <div className="flex items-center gap-2 font-bold text-[var(--pt-danger)]">
                      <XCircle className="h-4 w-4 shrink-0" />
                      <span>OAuth Error: {parsedCallback.map.error}</span>
                    </div>
                    {parsedCallback.map.error_description && (
                      <p className="mt-1 text-[var(--pt-ink)]">
                        {parsedCallback.map.error_description}
                      </p>
                    )}
                    {ERROR_HINTS[parsedCallback.map.error] && (
                      <p className="mt-1.5 text-[var(--pt-ink-muted)]">
                        {ERROR_HINTS[parsedCallback.map.error][locale]}
                      </p>
                    )}
                  </div>
                )}

                {/* State match status */}
                {parsedCallback.map.state && (
                  <div
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                      parsedCallback.map.state === stateToken
                        ? 'border-[var(--pt-success)] text-[var(--pt-success)]'
                        : 'border-[var(--pt-border)] text-[var(--pt-ink-muted)]'
                    }`}
                  >
                    {parsedCallback.map.state === stateToken ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                    )}
                    <span>
                      {parsedCallback.map.state === stateToken
                        ? c.stateMatchPass
                        : c.stateMatchFail}
                    </span>
                  </div>
                )}

                {/* Security warnings */}
                {parsedCallback.warnings.length > 0 && (
                  <div className="space-y-1 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                    <div className="pt-label">{c.securityFindings}</div>
                    {parsedCallback.warnings.map((w, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 text-xs text-[var(--pt-danger)]"
                      >
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Extracted parameters */}
                <div>
                  <div className="pt-label mb-2">{c.parsedParamsTitle}</div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <tbody>
                        {parsedCallback.params.map((p, idx) => (
                          <tr
                            key={`${p.source}-${p.key}-${idx}`}
                            className="border-b border-[var(--pt-border-subtle)]"
                          >
                            <td className="py-2 pr-3">
                              <ToolBadge
                                tone={p.source === 'hash' ? 'accent2' : 'neutral'}
                              >
                                {p.source}
                              </ToolBadge>
                            </td>
                            <td className="pt-mono py-2 pr-4 font-semibold text-[var(--pt-ink)]">
                              {p.key}
                            </td>
                            <td className="pt-mono py-2 break-all text-[var(--pt-ink-soft)]">
                              {p.value}
                            </td>
                            <td className="py-2 pl-2 text-right">
                              <CopyButton value={p.value} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ToolPanel>
      )}

      {activeTab === 'pkce' && (
        <ToolPanel
          eyebrow={c.eyebrowPkce}
          title={c.titlePkce}
          actions={
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setCheckVerifier(SAMPLE_PKCE_VERIFIER)
                setCheckChallenge(SAMPLE_PKCE_CHALLENGE)
              }}
            >
              {c.sampleBtn}
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <ToolField label={c.pkceVerifyInputVerifier}>
              <ToolInput
                value={checkVerifier}
                onChange={(e) => setCheckVerifier(e.target.value)}
                placeholder={SAMPLE_PKCE_VERIFIER}
                className="pt-mono text-xs"
              />
            </ToolField>

            <ToolField label={c.pkceVerifyInputChallenge}>
              <ToolInput
                value={checkChallenge}
                onChange={(e) => setCheckChallenge(e.target.value)}
                placeholder={SAMPLE_PKCE_CHALLENGE}
                className="pt-mono text-xs"
              />
            </ToolField>

            <ToolField label={c.computedChallengeLabel}>
              <CodeOutput value={derivedChallenge} />
            </ToolField>

            {derivedChallenge && checkChallenge.trim() && (
              <div
                className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold ${
                  pkceMatches
                    ? 'border-[var(--pt-success)] bg-[var(--pt-surface-alt)] text-[var(--pt-success)]'
                    : 'border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] text-[var(--pt-danger)]'
                }`}
              >
                {pkceMatches ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{pkceMatches ? c.pkceVerifyPass : c.pkceVerifyFail}</span>
              </div>
            )}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
