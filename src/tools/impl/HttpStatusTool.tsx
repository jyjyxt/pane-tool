import { useMemo, useState } from 'react'
import { ToolBadge, ToolInput, ToolPanel } from '#/components/ui/Primitives'

interface HttpStatusItem {
  code: number
  title: string
  group: '1xx' | '2xx' | '3xx' | '4xx' | '5xx'
  description: string
}

const HTTP_STATUSES: HttpStatusItem[] = [
  { code: 100, title: 'Continue', group: '1xx', description: 'Initial part of request received; client may continue sending body.' },
  { code: 101, title: 'Switching Protocols', group: '1xx', description: 'Server agrees to upgrade protocol (e.g., HTTP to WebSocket).' },
  { code: 200, title: 'OK', group: '2xx', description: 'Request succeeded; response contains the requested payload.' },
  { code: 201, title: 'Created', group: '2xx', description: 'Request succeeded and created one or more new resources.' },
  { code: 202, title: 'Accepted', group: '2xx', description: 'Request accepted for asynchronous processing; not yet completed.' },
  { code: 204, title: 'No Content', group: '2xx', description: 'Succeeded with no response body (common for DELETE/PUT).' },
  { code: 206, title: 'Partial Content', group: '2xx', description: 'Delivering a byte range requested via the Range header.' },
  { code: 301, title: 'Moved Permanently', group: '3xx', description: 'Resource permanently relocated to the URL in Location header.' },
  { code: 302, title: 'Found', group: '3xx', description: 'Temporary redirect; client should continue using original URI later.' },
  { code: 304, title: 'Not Modified', group: '3xx', description: 'Cached version is still valid based on ETag / If-Modified-Since.' },
  { code: 307, title: 'Temporary Redirect', group: '3xx', description: 'Temporary redirect that strictly preserves HTTP method & body.' },
  { code: 308, title: 'Permanent Redirect', group: '3xx', description: 'Permanent redirect that strictly preserves HTTP method & body.' },
  { code: 400, title: 'Bad Request', group: '4xx', description: 'Malformed syntax, invalid parameters, or failed schema validation.' },
  { code: 401, title: 'Unauthorized', group: '4xx', description: 'Authentication required or credentials are missing/expired.' },
  { code: 403, title: 'Forbidden', group: '4xx', description: 'Identity known, but lacks permission to access this resource.' },
  { code: 404, title: 'Not Found', group: '4xx', description: 'Origin server cannot find the requested resource.' },
  { code: 405, title: 'Method Not Allowed', group: '4xx', description: 'HTTP verb is not supported for this endpoint.' },
  { code: 408, title: 'Request Timeout', group: '4xx', description: 'Server timed out waiting for the complete client request.' },
  { code: 409, title: 'Conflict', group: '4xx', description: 'Request conflicts with current resource state (e.g., duplicate key).' },
  { code: 410, title: 'Gone', group: '4xx', description: 'Resource has been permanently deleted with no forwarding address.' },
  { code: 413, title: 'Content Too Large', group: '4xx', description: 'Request payload exceeds server configured size limits.' },
  { code: 418, title: "I'm a Teapot", group: '4xx', description: 'RFC 2324 Easter egg: server refuses to brew coffee in a teapot.' },
  { code: 422, title: 'Unprocessable Content', group: '4xx', description: 'Well-formed syntax, but semantic validation rules failed.' },
  { code: 429, title: 'Too Many Requests', group: '4xx', description: 'Client hit rate limiting; respect the Retry-After header.' },
  { code: 500, title: 'Internal Server Error', group: '5xx', description: 'Unexpected server exception prevented fulfilling the request.' },
  { code: 502, title: 'Bad Gateway', group: '5xx', description: 'Gateway/proxy received an invalid response from upstream.' },
  { code: 503, title: 'Service Unavailable', group: '5xx', description: 'Server temporarily overloaded or down for maintenance.' },
  { code: 504, title: 'Gateway Timeout', group: '5xx', description: 'Upstream server failed to respond to the gateway in time.' },
]

const GROUPS = ['all', '1xx', '2xx', '3xx', '4xx', '5xx'] as const

export function HttpStatusTool() {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<(typeof GROUPS)[number]>('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return HTTP_STATUSES.filter((item) => {
      if (group !== 'all' && item.group !== group) return false
      if (!q) return true
      return (
        String(item.code).includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      )
    })
  }, [query, group])

  return (
    <ToolPanel eyebrow="RFC 9110 Reference" title="HTTP Status Codes">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={`cursor-pointer border px-3 py-1 pt-mono text-xs font-bold uppercase transition-colors ${
                  group === g
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                }`}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-64">
            <ToolInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 404, timeout, redirect…"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {filtered.map((item) => {
            const tone =
              item.group === '2xx'
                ? 'success'
                : item.group === '4xx'
                  ? 'accent'
                  : item.group === '5xx'
                    ? 'danger'
                    : item.group === '3xx'
                      ? 'accent2'
                      : 'neutral'
            return (
              <div
                key={item.code}
                className="flex items-start gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <ToolBadge tone={tone} className="mt-0.5 shrink-0">
                  {item.code}
                </ToolBadge>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--pt-ink)]">
                    {item.title}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                    {item.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </ToolPanel>
  )
}
