import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedText } from '#/tools/omni/payloadRelay'

const URL_TOOL_COPY: Record<
  LocaleId,
  {
    inspectorEyebrow: string
    inspectorTitle: string
    urlLabel: string
    defaultPort: string
    none: string
    invalidUrl: string
    malformedUri: string
    parts: {
      protocol: string
      hostname: string
      port: string
      pathname: string
      hash: string
      origin: string
    }
    queryParams: (count: number) => string
    noQueryParams: string
    codecEyebrow: string
    codecTitle: string
    inputString: string
    encodedLabel: string
    decodedLabel: string
  }
> = {
  en: {
    inspectorEyebrow: 'Inspector',
    inspectorTitle: 'URL Parser & Query Parameters',
    urlLabel: 'URL to Inspect',
    defaultPort: '(default)',
    none: '(none)',
    invalidUrl: 'Enter a valid absolute URL (including https://)',
    malformedUri: '(Malformed URI escape sequence)',
    parts: {
      protocol: 'Protocol',
      hostname: 'Hostname',
      port: 'Port',
      pathname: 'Pathname',
      hash: 'Hash',
      origin: 'Origin',
    },
    queryParams: (count) => `Query Parameters (${count})`,
    noQueryParams: 'No query parameters present.',
    codecEyebrow: 'Component Codec',
    codecTitle: 'encodeURIComponent / decodeURIComponent',
    inputString: 'Input String',
    encodedLabel: 'Encoded (encodeURIComponent)',
    decodedLabel: 'Decoded (decodeURIComponent)',
  },
  'zh-CN': {
    inspectorEyebrow: '解析器',
    inspectorTitle: 'URL 解析与查询参数',
    urlLabel: '待解析的 URL',
    defaultPort: '（默认）',
    none: '（无）',
    invalidUrl: '请输入有效的完整 URL（需包含 https:// 等协议）',
    malformedUri: '（无效的 URI 转义序列）',
    parts: {
      protocol: '协议',
      hostname: '主机名',
      port: '端口',
      pathname: '路径',
      hash: '哈希锚点',
      origin: '源（Origin）',
    },
    queryParams: (count) => `查询参数（${count}）`,
    noQueryParams: '当前 URL 不包含查询参数。',
    codecEyebrow: '组件编解码',
    codecTitle: 'encodeURIComponent / decodeURIComponent',
    inputString: '输入字符串',
    encodedLabel: '编码结果 (encodeURIComponent)',
    decodedLabel: '解码结果 (decodeURIComponent)',
  },
  ja: {
    inspectorEyebrow: 'インスペクター',
    inspectorTitle: 'URL 解析・クエリパラメータ',
    urlLabel: '解析する URL',
    defaultPort: '（デフォルト）',
    none: '（なし）',
    invalidUrl: '有効な絶対 URL（https:// などを含む）を入力してください',
    malformedUri: '（不正な URI エスケープシーケンス）',
    parts: {
      protocol: 'プロトコル',
      hostname: 'ホスト名',
      port: 'ポート',
      pathname: 'パス',
      hash: 'ハッシュ',
      origin: 'オリジン',
    },
    queryParams: (count) => `クエリパラメータ（${count}）`,
    noQueryParams: 'クエリパラメータはありません。',
    codecEyebrow: 'コンポーネント変換',
    codecTitle: 'encodeURIComponent / decodeURIComponent',
    inputString: '入力文字列',
    encodedLabel: 'エンコード結果 (encodeURIComponent)',
    decodedLabel: 'デコード結果 (decodeURIComponent)',
  },
}

export function UrlTool() {
  const copy = useLocalizedCopy(URL_TOOL_COPY)
  const [urlInput, setUrlInput] = useState(
    'https://api.panetool.dev:8443/v2/catalog/search?q=ukiyo-e+press&page=2&lang=zh-CN#featured',
  )
  const [rawText, setRawText] = useState('hello world & 浮世版画?a=1&b=2')

  useRelayedText('url-parser', (text) => {
    if (/^https?:\/\//i.test(text.trim())) {
      setUrlInput(text.trim())
    } else {
      setRawText(text)
    }
  })

  const parsed = useMemo(() => {
    try {
      const u = new URL(urlInput.trim())
      return {
        error: null,
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port || copy.defaultPort,
        pathname: u.pathname,
        hash: u.hash || copy.none,
        origin: u.origin,
        params: Array.from(u.searchParams.entries()),
      }
    } catch {
      return { error: copy.invalidUrl, params: [] }
    }
  }, [urlInput, copy.defaultPort, copy.none, copy.invalidUrl])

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
      return copy.malformedUri
    }
  }, [rawText, copy.malformedUri])

  return (
    <div className="space-y-4">
      <ToolPanel eyebrow={copy.inspectorEyebrow} title={copy.inspectorTitle}>
        <div className="space-y-4">
          <ToolField label={copy.urlLabel}>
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
                {(
                  [
                    ['protocol', copy.parts.protocol, parsed.protocol],
                    ['hostname', copy.parts.hostname, parsed.hostname],
                    ['port', copy.parts.port, parsed.port],
                    ['pathname', copy.parts.pathname, parsed.pathname],
                    ['hash', copy.parts.hash, parsed.hash],
                    ['origin', copy.parts.origin, parsed.origin],
                  ] as const
                ).map(([key, label, val]) => (
                  <div
                    key={key}
                    className="pt-row-card p-2.5"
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
                  {copy.queryParams(parsed.params.length)}
                </div>
                {parsed.params.length === 0 ? (
                  <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {copy.noQueryParams}
                  </div>
                ) : (
                  <div className="pt-row-card divide-y divide-[var(--pt-border-subtle)]">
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

      <ToolPanel eyebrow={copy.codecEyebrow} title={copy.codecTitle}>
        <div className="space-y-3">
          <ToolField label={copy.inputString}>
            <ToolTextarea
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
            />
          </ToolField>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <ToolField label={copy.encodedLabel}>
              <CodeOutput value={encodedComponent} />
            </ToolField>
            <ToolField label={copy.decodedLabel}>
              <CodeOutput value={decodedComponent} />
            </ToolField>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
