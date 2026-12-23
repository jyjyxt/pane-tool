import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const JWT_DECODER_COPY: Record<
  LocaleId,
  {
    encodedEyebrow: string
    encodedTitle: string
    loadSample: string
    clear: string
    placeholder: string
    segmentCountError: (count: number) => string
    decodeError: string
    invalidObjectError: string
    invalidTimestamp: string
    algUnknown: string
    expired: string
    validWindow: string
    segment1: string
    headerTitle: string
    segment2: string
    payloadTitle: string
    segment3: string
    signatureTitle: string
  }
> = {
  en: {
    encodedEyebrow: 'Encoded Token',
    encodedTitle: 'JSON Web Token',
    loadSample: 'Load Sample',
    clear: 'Clear',
    placeholder: 'Paste a JWT (eyJ…) here…',
    segmentCountError: (count) =>
      `Expected 3 dot-separated segments (header.payload.signature), got ${count}.`,
    decodeError: 'Failed to decode JWT segments.',
    invalidObjectError: 'JWT header and payload must be JSON objects.',
    invalidTimestamp: 'out of range',
    algUnknown: 'unknown',
    expired: 'Expired',
    validWindow: 'Valid Window',
    segment1: 'Segment 1',
    headerTitle: 'Header',
    segment2: 'Segment 2',
    payloadTitle: 'Payload Claims',
    segment3: 'Segment 3',
    signatureTitle: 'Signature (Base64URL)',
  },
  'zh-CN': {
    encodedEyebrow: '编码令牌',
    encodedTitle: 'JSON Web Token (JWT)',
    loadSample: '加载示例',
    clear: '清空',
    placeholder: '在此粘贴 JWT（以 eyJ… 开头）…',
    segmentCountError: (count) =>
      `需要以点号分隔的 3 段结构（header.payload.signature），当前为 ${count} 段。`,
    decodeError: 'JWT 分段解码失败。',
    invalidObjectError: 'JWT 头部和载荷必须为 JSON 对象。',
    invalidTimestamp: '超出时间范围',
    algUnknown: '未知',
    expired: '已过期',
    validWindow: '在有效期内',
    segment1: '第 1 段',
    headerTitle: '头部 (Header)',
    segment2: '第 2 段',
    payloadTitle: '载荷声明 (Payload)',
    segment3: '第 3 段',
    signatureTitle: '签名 (Base64URL)',
  },
  ja: {
    encodedEyebrow: 'エンコード済みトークン',
    encodedTitle: 'JSON Web Token (JWT)',
    loadSample: 'サンプルを読み込む',
    clear: 'クリア',
    placeholder: 'ここに JWT（eyJ…）を貼り付け…',
    segmentCountError: (count) =>
      `ドット区切りの 3 セグメント（header.payload.signature）が必要ですが、${count} 個検出されました。`,
    decodeError: 'JWT セグメントのデコードに失敗しました。',
    invalidObjectError: 'JWT のヘッダーとペイロードは JSON オブジェクトである必要があります。',
    invalidTimestamp: '範囲外',
    algUnknown: '不明',
    expired: '期限切れ',
    validWindow: '有効期限内',
    segment1: 'セグメント 1',
    headerTitle: 'ヘッダー (Header)',
    segment2: 'セグメント 2',
    payloadTitle: 'ペイロードクレーム (Payload)',
    segment3: 'セグメント 3',
    signatureTitle: '署名 (Base64URL)',
  },
}

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzIwNDgiLCJuYW1lIjoiS2VuamkgU2F0byIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTczNTY4OTYwMCwiZXhwIjoxODkzNDU2MDAwfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

function decodeBase64Url(str: string): string {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const bin = atob(padded)
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function formatJwtTimestamp(seconds: number): string | null {
  if (!Number.isFinite(seconds)) return null
  const date = new Date(seconds * 1000)
  if (!Number.isFinite(date.getTime())) return null
  return date.toISOString()
}

export function JwtDecoder() {
  const copy = useLocalizedCopy(JWT_DECODER_COPY)
  const [token, setToken] = useState('')
  useRelayedText('jwt-decoder', setToken)

  const parsed = useMemo(() => {
    const trimmed = token.trim()
    if (!trimmed) return { error: null, header: null, payload: null, signature: '' }
    const parts = trimmed.split('.')
    if (parts.length !== 3) {
      return {
        error: copy.segmentCountError(parts.length),
        header: null,
        payload: null,
        signature: '',
      }
    }
    try {
      const headerRaw: unknown = JSON.parse(decodeBase64Url(parts[0]))
      const payloadRaw: unknown = JSON.parse(decodeBase64Url(parts[1]))
      if (!isPlainObject(headerRaw) || !isPlainObject(payloadRaw)) {
        return {
          error: copy.invalidObjectError,
          header: null,
          payload: null,
          signature: '',
        }
      }
      return {
        error: null,
        header: headerRaw,
        payload: payloadRaw,
        signature: parts[2],
      }
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : copy.decodeError,
        header: null,
        payload: null,
        signature: '',
      }
    }
  }, [token, copy])

  const expSeconds =
    typeof parsed.payload?.exp === 'number' ? parsed.payload.exp : null
  const iatSeconds =
    typeof parsed.payload?.iat === 'number' ? parsed.payload.iat : null
  const isExpired =
    expSeconds !== null && Number.isFinite(expSeconds)
      ? expSeconds * 1000 < Date.now()
      : null
  const iatFormatted = iatSeconds !== null ? formatJwtTimestamp(iatSeconds) : null
  const expFormatted = expSeconds !== null ? formatJwtTimestamp(expSeconds) : null

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.encodedEyebrow}
        title={copy.encodedTitle}
        actions={
          <>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setToken(SAMPLE_JWT)}
            >
              {copy.loadSample}
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setToken('')}>
              {copy.clear}
            </ToolButton>
          </>
        }
      >
        <ToolTextarea
          rows={4}
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder={SAMPLE_JWT}
        />
        {parsed.error && (
          <p className="mt-2 pt-mono text-xs font-semibold text-[var(--pt-danger)]">
            {parsed.error}
          </p>
        )}
      </ToolPanel>

      {parsed.header && parsed.payload && (
        <>
          {/* Quick Claim Metadata */}
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="accent2">
              ALG: {String(parsed.header.alg ?? copy.algUnknown)}
            </ToolBadge>
            {isExpired !== null && (
              <ToolBadge tone={isExpired ? 'danger' : 'success'}>
                {isExpired ? copy.expired : copy.validWindow}
              </ToolBadge>
            )}
            {iatSeconds !== null && (
              <ToolBadge tone="neutral">
                IAT: {iatFormatted ?? `${iatSeconds} (${copy.invalidTimestamp})`}
              </ToolBadge>
            )}
            {expSeconds !== null && (
              <ToolBadge tone="neutral">
                EXP: {expFormatted ?? `${expSeconds} (${copy.invalidTimestamp})`}
              </ToolBadge>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolPanel eyebrow={copy.segment1} title={copy.headerTitle}>
              <CodeOutput value={JSON.stringify(parsed.header, null, 2)} />
            </ToolPanel>

            <ToolPanel eyebrow={copy.segment2} title={copy.payloadTitle}>
              <CodeOutput value={JSON.stringify(parsed.payload, null, 2)} />
            </ToolPanel>
          </div>

          <ToolPanel eyebrow={copy.segment3} title={copy.signatureTitle}>
            <CodeOutput value={parsed.signature} />
          </ToolPanel>
        </>
      )}
    </div>
  )
}
