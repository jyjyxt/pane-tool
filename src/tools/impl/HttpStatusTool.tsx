import { useMemo, useState } from 'react'
import { ToolBadge, ToolInput, ToolPanel } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const GROUPS = ['all', '1xx', '2xx', '3xx', '4xx', '5xx'] as const
type StatusGroupFilter = (typeof GROUPS)[number]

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

const HTTP_STATUS_COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    searchPlaceholder: string
    empty: string
    groups: Record<StatusGroupFilter, string>
    descriptions: Record<number, string>
  }
> = {
  en: {
    eyebrow: 'RFC 9110 Reference',
    title: 'HTTP Status Codes',
    searchPlaceholder: 'Search 404, timeout, redirect…',
    empty: 'No matching HTTP status codes found.',
    groups: {
      all: 'all',
      '1xx': '1xx',
      '2xx': '2xx',
      '3xx': '3xx',
      '4xx': '4xx',
      '5xx': '5xx',
    },
    descriptions: Object.fromEntries(
      HTTP_STATUSES.map((item) => [item.code, item.description]),
    ),
  },
  'zh-CN': {
    eyebrow: 'RFC 9110 参考',
    title: 'HTTP 状态码',
    searchPlaceholder: '搜索 404、超时、重定向…',
    empty: '未找到匹配的 HTTP 状态码。',
    groups: {
      all: '全部',
      '1xx': '1xx',
      '2xx': '2xx',
      '3xx': '3xx',
      '4xx': '4xx',
      '5xx': '5xx',
    },
    descriptions: {
      100: '已收到请求的初始部分，客户端可继续发送请求体。',
      101: '服务器同意按客户端请求切换协议（如从 HTTP 升级到 WebSocket）。',
      200: '请求成功，响应中包含所请求的数据载荷。',
      201: '请求成功，并已创建一个或多个新资源。',
      202: '请求已被接受并将异步处理，目前尚未完成。',
      204: '请求成功且无响应体内容（常见于 DELETE / PUT 操作）。',
      206: '正在返回通过 Range 请求头指定的部分字节范围数据。',
      301: '资源已永久迁移至 Location 响应头指定的 URL。',
      302: '临时重定向；客户端后续仍应继续使用原始 URI。',
      304: '基于 ETag / If-Modified-Since 校验，本地缓存版本仍然有效。',
      307: '临时重定向，且严格保留原请求的 HTTP 方法与请求体。',
      308: '永久重定向，且严格保留原请求的 HTTP 方法与请求体。',
      400: '请求语法格式错误、参数无效或未通过数据结构校验。',
      401: '需要身份认证，或提供的凭据缺失、已过期。',
      403: '服务器已识别身份，但当前账号无权访问该资源。',
      404: '源服务器无法找到所请求的资源。',
      405: '当前接口不支持所使用的 HTTP 请求方法。',
      408: '服务器等待客户端发送完整请求时超时。',
      409: '请求与资源当前状态发生冲突（例如主键重复或版本冲突）。',
      410: '目标资源已被永久删除，且没有任何转发地址。',
      413: '请求体大小超出了服务器配置的上限。',
      418: 'RFC 2324 彩蛋状态码：服务器拒绝用茶壶冲泡咖啡。',
      422: '请求语法格式正确，但未能通过业务语义校验规则。',
      429: '客户端触发速率限制，请遵循 Retry-After 响应头重试。',
      500: '服务器遇到未预期的内部异常，无法完成请求。',
      502: '网关或代理服务器从上游收到了无效响应。',
      503: '服务器当前过载或正在维护，暂时无法处理请求。',
      504: '上游服务器未能在规定时间内向网关返回响应。',
    },
  },
  ja: {
    eyebrow: 'RFC 9110 リファレンス',
    title: 'HTTP ステータスコード',
    searchPlaceholder: '404、タイムアウト、リダイレクトなどで検索…',
    empty: '該当する HTTP ステータスコードが見つかりません。',
    groups: {
      all: 'すべて',
      '1xx': '1xx',
      '2xx': '2xx',
      '3xx': '3xx',
      '4xx': '4xx',
      '5xx': '5xx',
    },
    descriptions: {
      100: 'リクエストの初期部分を受信しました。クライアントは本文の送信を継続できます。',
      101: 'サーバーがプロトコルのアップグレードに同意しました（例: HTTP から WebSocket への切替）。',
      200: 'リクエストが成功し、レスポンスに要求されたペイロードが含まれています。',
      201: 'リクエストが成功し、1 つ以上の新しいリソースが作成されました。',
      202: 'リクエストは非同期処理のために受理されましたが、まだ完了していません。',
      204: 'リクエストは成功しましたが、レスポンス本文はありません（DELETE / PUT で一般的）。',
      206: 'Range ヘッダーで要求された一部のバイト範囲データを返しています。',
      301: 'リソースは Location ヘッダーで指定された URL へ恒久的に移動しました。',
      302: '一時的なリダイレクトです。クライアントは今後も元の URI を使用すべきです。',
      304: 'ETag / If-Modified-Since の検証により、キャッシュ済みバージョンは引き続き有効です。',
      307: '元の HTTP メソッドとリクエスト本文を厳密に保持する一時的なリダイレクトです。',
      308: '元の HTTP メソッドとリクエスト本文を厳密に保持する恒久的なリダイレクトです。',
      400: '構文エラー、無効なパラメータ、またはスキーマ検証の失敗を示します。',
      401: '認証が必要であるか、認証情報が不足・期限切れになっています。',
      403: 'クライアントの身元は確認されましたが、このリソースへのアクセス権限がありません。',
      404: 'オリジンサーバーが要求されたリソースを見つけられませんでした。',
      405: 'このエンドポイントでは指定された HTTP メソッドが許可されていません。',
      408: 'クライアントからの完全なリクエストを待機中にサーバーがタイムアウトしました。',
      409: 'リクエストがリソースの現在の状態と競合しています（例: キーの重複）。',
      410: 'リソースは恒久的に削除され、転送先も存在しません。',
      413: 'リクエストペイロードがサーバーの設定したサイズ上限を超えています。',
      418: 'RFC 2324 のイースターエッグ：サーバーはティーポットでコーヒーを淹れることを拒否します。',
      422: '構文は正しいものの、セマンティックな検証ルールに失敗しました。',
      429: 'レート制限に達しました。Retry-After ヘッダーに従って再試行してください。',
      500: '予期しないサーバー内部の例外によりリクエストを処理できませんでした。',
      502: 'ゲートウェイまたはプロキシがアップストリームから無効なレスポンスを受信しました。',
      503: 'サーバーが一時的に過負荷状態であるか、メンテナンスのため停止中です。',
      504: 'アップストリームサーバーが時間内にゲートウェイへ応答しませんでした。',
    },
  },
}

export function HttpStatusTool() {
  const copy = useLocalizedCopy(HTTP_STATUS_COPY)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<StatusGroupFilter>('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return HTTP_STATUSES.filter((item) => {
      if (group !== 'all' && item.group !== group) return false
      if (!q) return true
      const localizedDescription = (
        copy.descriptions[item.code] ?? item.description
      ).toLowerCase()
      return (
        String(item.code).includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        localizedDescription.includes(q)
      )
    })
  }, [query, group, copy.descriptions])

  return (
    <ToolPanel eyebrow={copy.eyebrow} title={copy.title}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                data-active={group === g ? 'true' : 'false'}
                className="pt-tab cursor-pointer px-3 py-1 transition-colors"
              >
                {copy.groups[g]}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-64">
            <ToolInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="pt-mono py-6 text-center text-xs text-[var(--pt-ink-muted)]">
            {copy.empty}
          </div>
        ) : (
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
                  className="pt-row-card flex items-start gap-3 p-3"
                >
                  <ToolBadge tone={tone} className="mt-0.5 shrink-0">
                    {item.code}
                  </ToolBadge>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--pt-ink)]">
                      {item.title}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                      {copy.descriptions[item.code] ?? item.description}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </ToolPanel>
  )
}
