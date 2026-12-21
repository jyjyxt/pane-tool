import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Fast offline-ready reference for HTTP 1xx through 5xx status codes with concise RFC semantics and API usage context.",
    "specs": [
      {
        "label": "Coverage",
        "value": "1xx Informational through 5xx Server Error codes"
      },
      {
        "label": "Search",
        "value": "Filter instantly by code number, phrase, or class"
      },
      {
        "label": "Details",
        "value": "Concise RFC semantics & practical API guidance"
      },
      {
        "label": "Runtime",
        "value": "Zero-latency local index"
      }
    ],
    "steps": [
      "Search by numeric status code (e.g. 429, 308) or keyword (e.g. redirect, rate limit, cache).",
      "Filter by class (1xx–5xx) to inspect RFC semantics, caching behavior, and retry guidance.",
      "Copy the code and standard reason phrase for API docs or error handlers."
    ],
    "faq": [
      {
        "question": "What is the difference between 301, 302, 307, and 308 redirects?",
        "answer": "301 and 308 are permanent redirects (passing SEO signals); 302 and 307 are temporary. Unlike 301/302, 307 and 308 strictly guarantee the browser will not change a POST request into a GET request."
      },
      {
        "question": "When should an API return 401 Unauthorized vs 403 Forbidden?",
        "answer": "Return 401 when the client is unauthenticated (missing, expired, or invalid token). Return 403 when the client is authenticated, but their account or role lacks permission for that resource."
      }
    ]
  },
  "zh-CN": {
    "summary": "离线可用的 HTTP 1xx–5xx 状态码速查手册，提供简明 RFC 语义与常见接口排查参考。",
    "specs": [
      {
        "label": "覆盖范围",
        "value": "1xx 信息响应至 5xx 服务端错误完整状态码"
      },
      {
        "label": "快速检索",
        "value": "支持按数字码、英文名称或中文关键词即时过滤"
      },
      {
        "label": "语义说明",
        "value": "简明 RFC 含义与 REST API 典型使用场景"
      },
      {
        "label": "运行方式",
        "value": "本地零延迟检索"
      }
    ],
    "steps": [
      "输入状态码数字（如 429、308）或关键词（如 redirect、timeout、cache）实时检索。",
      "按 1xx–5xx 分类筛选，查看 RFC 语义、缓存特性与重试建议。",
      "快速复制状态码及标准说明用于接口文档或错误处理。"
    ],
    "faq": [
      {
        "question": "301、302、307、308 重定向有什么区别？",
        "answer": "301 和 308 表示永久重定向（会传递 SEO 权重），302 和 307 表示临时重定向；其中 307/308 严格保证重定向时不把 POST 方法改成 GET。"
      },
      {
        "question": "接口鉴权失败该返回 401 还是 403？",
        "answer": "未登录、Token 缺失或过期返回 401 Unauthorized；已经识别用户身份但角色权限不足以访问该资源时返回 403 Forbidden。"
      }
    ]
  },
  "ja": {
    "summary": "HTTP 1xx〜5xxステータスコードのRFC上の意味とAPI実装上の使い分けを瞬時に検索できるリファレンスです。",
    "specs": [
      {
        "label": "収録範囲",
        "value": "1xx 情報レスポンス 〜 5xx サーバーエラー"
      },
      {
        "label": "検索",
        "value": "コード番号・名称・キーワードで即時絞り込み"
      },
      {
        "label": "解説",
        "value": "簡潔な RFC 仕様と実践的なトラブル対処指針"
      },
      {
        "label": "動作",
        "value": "ローカルインデックスで遅延ゼロ"
      }
    ],
    "steps": [
      "ステータスコード（例: 429・308）またはキーワードで検索します。",
      "1xx〜5xx カテゴリで絞り込み、RFC の定義やリトライ指針を確認します。",
      "API 設計やエラーハンドリング用にコードと標準フレーズを参照・コピーします。"
    ],
    "faq": [
      {
        "question": "301・302・307・308 リダイレクトの違いは何ですか？",
        "answer": "301/308 は恒久転送（SEO 評価を引き継ぐ）、302/307 は一時転送です。307 と 308 はリダイレクト時に POST メソッドを GET へ変更しないことを保証します。"
      },
      {
        "question": "API では 401 と 403 をどう使い分けますか？",
        "answer": "未認証やトークン期限切れは 401 Unauthorized、認証済みだが対象リソースへの権限がない場合は 403 Forbidden を返します。"
      }
    ]
  }
}

export default guide
