import { useMemo, useState } from 'react'
import {
  CodeOutput,
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzIwNDgiLCJuYW1lIjoiS2VuamkgU2F0byIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTczNTY4OTYwMCwiZXhwIjoxODkzNDU2MDAwfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

function decodeBase64Url(str: string): string {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const bin = atob(padded)
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function JwtDecoder() {
  const [token, setToken] = useState(SAMPLE_JWT)

  const parsed = useMemo(() => {
    const trimmed = token.trim()
    if (!trimmed) return { error: null, header: null, payload: null, signature: '' }
    const parts = trimmed.split('.')
    if (parts.length !== 3) {
      return {
        error: `Expected 3 dot-separated segments (header.payload.signature), got ${parts.length}.`,
        header: null,
        payload: null,
        signature: '',
      }
    }
    try {
      const header = JSON.parse(decodeBase64Url(parts[0])) as Record<string, unknown>
      const payload = JSON.parse(decodeBase64Url(parts[1])) as Record<string, unknown>
      return {
        error: null,
        header,
        payload,
        signature: parts[2],
      }
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to decode JWT segments.',
        header: null,
        payload: null,
        signature: '',
      }
    }
  }, [token])

  const expSeconds =
    typeof parsed.payload?.exp === 'number' ? parsed.payload.exp : null
  const iatSeconds =
    typeof parsed.payload?.iat === 'number' ? parsed.payload.iat : null
  const isExpired = expSeconds !== null ? expSeconds * 1000 < Date.now() : null

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="Encoded Token"
        title="JSON Web Token"
        actions={
          <>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setToken(SAMPLE_JWT)}
            >
              Load Sample
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => setToken('')}>
              Clear
            </ToolButton>
          </>
        }
      >
        <ToolTextarea
          rows={4}
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Paste a JWT (eyJ…) here…"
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
              ALG: {String(parsed.header.alg ?? 'unknown')}
            </ToolBadge>
            {isExpired !== null && (
              <ToolBadge tone={isExpired ? 'danger' : 'success'}>
                {isExpired ? 'Expired' : 'Valid Window'}
              </ToolBadge>
            )}
            {iatSeconds !== null && (
              <ToolBadge tone="neutral">
                IAT: {new Date(iatSeconds * 1000).toISOString()}
              </ToolBadge>
            )}
            {expSeconds !== null && (
              <ToolBadge tone="neutral">
                EXP: {new Date(expSeconds * 1000).toISOString()}
              </ToolBadge>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolPanel eyebrow="Segment 1" title="Header">
              <CodeOutput value={JSON.stringify(parsed.header, null, 2)} />
            </ToolPanel>

            <ToolPanel eyebrow="Segment 2" title="Payload Claims">
              <CodeOutput value={JSON.stringify(parsed.payload, null, 2)} />
            </ToolPanel>
          </div>

          <ToolPanel eyebrow="Segment 3" title="Signature (Base64URL)">
            <CodeOutput value={parsed.signature} />
          </ToolPanel>
        </>
      )}
    </div>
  )
}
