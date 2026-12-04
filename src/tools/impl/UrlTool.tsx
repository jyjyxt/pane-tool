import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'

export function UrlTool() {
  const [urlInput, setUrlInput] = useState(
    'https://api.panetool.dev:8443/v2/catalog/search?q=ukiyo-e+press&page=2&lang=zh-CN#featured',
  )
  const [rawText, setRawText] = useState('hello world & 浮世版画?a=1&b=2')

  const parsed = useMemo(() => {
    try {
      const u = new URL(urlInput.trim())
      return {
        error: null,
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port || '(default)',
        pathname: u.pathname,
        hash: u.hash || '(none)',
        origin: u.origin,
        params: Array.from(u.searchParams.entries()),
      }
    } catch {
      return { error: 'Enter a valid absolute URL (including https://)', params: [] }
    }
  }, [urlInput])

  const encodedComponent = useMemo(() => {
    try {
      return encodeURIComponent(rawText)
    } catch {
      return ''
    }
  }, [rawText])

  const decodedComponent = useMemo(() => {
    try {
      return decodeURIComponent(rawText)
    } catch {
      return '(Malformed URI escape sequence)'
    }
  }, [rawText])

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow="Inspector" title="URL Parser & Query Parameters">
        <div className="space-y-4">
          <ToolField label="URL to Inspect">
            <ToolInput
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/path?foo=bar"
            />
          </ToolField>

          {parsed.error ? (
            <p className="pt-mono text-xs text-[var(--pt-danger)]">{parsed.error}</p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {[
                  ['Protocol', parsed.protocol],
                  ['Hostname', parsed.hostname],
                  ['Port', parsed.port],
                  ['Pathname', parsed.pathname],
                  ['Hash', parsed.hash],
                  ['Origin', parsed.origin],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2.5"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="pt-label">{label}</div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate pt-mono text-xs font-semibold">
                        {val}
                      </span>
                      <CopyButton value={String(val)} label="" />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <div className="pt-label mb-2">
                  Query Parameters ({parsed.params.length})
                </div>
                {parsed.params.length === 0 ? (
                  <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    No query parameters present.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]">
                    {parsed.params.map(([k, v], i) => (
                      <div
                        key={`${k}-${i}`}
                        className="grid grid-cols-[140px_1fr_auto] items-center gap-3 px-3 py-2 pt-mono text-xs"
                      >
                        <span className="font-bold text-[var(--pt-accent)]">{k}</span>
                        <span className="break-all text-[var(--pt-ink)]">{v}</span>
                        <CopyButton value={v} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="Component Codec" title="encodeURIComponent / decodeURIComponent">
        <div className="space-y-3">
          <ToolField label="Input String">
            <ToolTextarea
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
            />
          </ToolField>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <ToolField label="Encoded (encodeURIComponent)">
              <CodeOutput value={encodedComponent} />
            </ToolField>
            <ToolField label="Decoded (decodeURIComponent)">
              <CodeOutput value={decodedComponent} />
            </ToolField>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
