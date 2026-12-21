import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Inspects URL segments and decoded query parameters alongside encodeURI / encodeURIComponent helpers.",
    "specs": [
      {
        "label": "Segments",
        "value": "Protocol, host, port, pathname, hash & query table"
      },
      {
        "label": "Codec",
        "value": "encodeURI / encodeURIComponent & full decoding"
      },
      {
        "label": "Precision",
        "value": "Native browser URL & URLSearchParams parsing"
      },
      {
        "label": "Privacy",
        "value": "Local evaluation — safe for signed URLs & tokens"
      }
    ],
    "steps": [
      "Paste any full URL (including query parameters and hash fragment) to break it down.",
      "Inspect or edit individual query keys and values in the structured table, or test URI component encoding.",
      "Copy the rebuilt URL or encoded parameter string cleanly."
    ],
    "faq": [
      {
        "question": "When should I use encodeURIComponent vs encodeURI?",
        "answer": "Use encodeURIComponent() for individual query parameter values because it encodes &, =, ?, and / so they cannot break the URL. Use encodeURI() only when encoding a complete URL whose structure must stay intact."
      },
      {
        "question": "Why are spaces encoded as %20 in some URLs and + in others?",
        "answer": "RFC 3986 paths always encode spaces as %20, while HTML form submissions (application/x-www-form-urlencoded) allow + in query strings. Using %20 works safely everywhere."
      }
    ]
  },
  "zh-CN": {
    "summary": "拆解 URL 协议、主机、路径、锚点与查询参数表，同时提供 encodeURI 与 encodeURIComponent 编解码。",
    "specs": [
      {
        "label": "结构拆解",
        "value": "Protocol、Host、Port、Path、Hash 与 Query 参数表"
      },
      {
        "label": "编解码",
        "value": "支持 encodeURI / encodeURIComponent 双向转换"
      },
      {
        "label": "解析标准",
        "value": "基于浏览器原生 URL 与 URLSearchParams API"
      },
      {
        "label": "隐私安全",
        "value": "纯本地解析，可安全检查含令牌的回调链接"
      }
    ],
    "steps": [
      "粘贴完整 URL（含查询参数和 # 锚点），自动拆解协议、域名、路径与参数表。",
      "在下方表格中直接修改/增删查询参数，或对单段文本做 URI 编解码。",
      "一键复制重组后的规范链接。"
    ],
    "faq": [
      {
        "question": "encodeURIComponent 和 encodeURI 什么时候该用哪一个？",
        "answer": "编码单个查询参数的值（如回跳链接 redirect=https://...）必须用 encodeURIComponent，它会把 &、=、?、/ 一起转义以免破坏 URL 结构；encodeURI 仅用于保留完整 URL 骨架。"
      },
      {
        "question": "为什么 URL 里的空格有时是 %20，有时是 +？",
        "answer": "RFC 3986 规定路径中的空格必须是 %20，而表单查询串（x-www-form-urlencoded）习惯用 + 表示空格；不确定时统一使用 %20 兼容性最好。"
      }
    ]
  },
  "ja": {
    "summary": "URLの構成要素とクエリパラメータ一覧を分解表示し、encodeURI/encodeURIComponent変換も行えます。",
    "specs": [
      {
        "label": "分解項目",
        "value": "プロトコル、ホスト、ポート、パス、ハッシュ、クエリ表"
      },
      {
        "label": "エンコード",
        "value": "encodeURI / encodeURIComponent 双方向変換"
      },
      {
        "label": "準拠",
        "value": "ブラウザ標準 URL / URLSearchParams API"
      },
      {
        "label": "プライバシー",
        "value": "署名付きURLやトークン付きURLも安全に確認可能"
      }
    ],
    "steps": [
      "クエリやフラグメントを含む完全な URL を貼り付けます。",
      "スキーム・ホスト・パス・クエリパラメータ一覧を確認／編集し、URI エンコードも検証できます。",
      "再構築された URL やエンコード済み文字列をコピーします。"
    ],
    "faq": [
      {
        "question": "encodeURIComponent と encodeURI はどう使い分けますか？",
        "answer": "クエリパラメータの値をエンコードする場合は &・=・?・/ も確実にエスケープする encodeURIComponent を使います。encodeURI は URL 全体の構造を残したい場合のみ使います。"
      },
      {
        "question": "URL のスペースが %20 になったり + になったりするのはなぜですか？",
        "answer": "パス部（RFC 3986）では常に %20 ですが、フォーム送信形式（x-www-form-urlencoded）のクエリ部では + が使われることがあります。迷ったら %20 が最も安全です。"
      }
    ]
  }
}

export default guide
