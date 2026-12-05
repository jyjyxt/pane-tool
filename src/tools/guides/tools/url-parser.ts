import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Inspects URL segments and decoded query parameters alongside encodeURI / encodeURIComponent helpers.",
    specs: [
      {
        label: "Segments",
        value: "Protocol, host, port, pathname, hash & query table",
      },
      {
        label: "Codec",
        value: "encodeURI / encodeURIComponent & full decoding",
      },
      {
        label: "Precision",
        value: "Native browser URL & URLSearchParams parsing",
      },
      {
        label: "Privacy",
        value: "Local evaluation — safe for signed URLs & tokens",
      },
    ],
  },
  'zh-CN': {
    summary: "拆解 URL 协议、主机、路径、锚点与查询参数表，同时提供 encodeURI 与 encodeURIComponent 编解码。",
    specs: [
      {
        label: "结构拆解",
        value: "Protocol、Host、Port、Path、Hash 与 Query 参数表",
      },
      {
        label: "编解码",
        value: "支持 encodeURI / encodeURIComponent 双向转换",
      },
      {
        label: "解析标准",
        value: "基于浏览器原生 URL 与 URLSearchParams API",
      },
      {
        label: "隐私安全",
        value: "纯本地解析，可安全检查含令牌的回调链接",
      },
    ],
  },
  ja: {
    summary: "URLの構成要素とクエリパラメータ一覧を分解表示し、encodeURI/encodeURIComponent変換も行えます。",
    specs: [
      {
        label: "分解項目",
        value: "プロトコル、ホスト、ポート、パス、ハッシュ、クエリ表",
      },
      {
        label: "エンコード",
        value: "encodeURI / encodeURIComponent 双方向変換",
      },
      {
        label: "準拠",
        value: "ブラウザ標準 URL / URLSearchParams API",
      },
      {
        label: "プライバシー",
        value: "署名付きURLやトークン付きURLも安全に確認可能",
      },
    ],
  },
}

export default guide
