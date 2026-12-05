import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Fast offline-ready reference for HTTP 1xx through 5xx status codes with concise RFC semantics and API usage context.",
    specs: [
      {
        label: "Coverage",
        value: "1xx Informational through 5xx Server Error codes",
      },
      {
        label: "Search",
        value: "Filter instantly by code number, phrase, or class",
      },
      {
        label: "Details",
        value: "Concise RFC semantics & practical API guidance",
      },
      {
        label: "Runtime",
        value: "Zero-latency local index",
      },
    ],
  },
  'zh-CN': {
    summary: "离线可用的 HTTP 1xx–5xx 状态码速查手册，提供简明 RFC 语义与常见接口排查参考。",
    specs: [
      {
        label: "覆盖范围",
        value: "1xx 信息响应至 5xx 服务端错误完整状态码",
      },
      {
        label: "快速检索",
        value: "支持按数字码、英文名称或中文关键词即时过滤",
      },
      {
        label: "语义说明",
        value: "简明 RFC 含义与 REST API 典型使用场景",
      },
      {
        label: "运行方式",
        value: "本地零延迟检索",
      },
    ],
  },
  ja: {
    summary: "HTTP 1xx〜5xxステータスコードのRFC上の意味とAPI実装上の使い分けを瞬時に検索できるリファレンスです。",
    specs: [
      {
        label: "収録範囲",
        value: "1xx 情報レスポンス 〜 5xx サーバーエラー",
      },
      {
        label: "検索",
        value: "コード番号・名称・キーワードで即時絞り込み",
      },
      {
        label: "解説",
        value: "簡潔な RFC 仕様と実践的なトラブル対処指針",
      },
      {
        label: "動作",
        value: "ローカルインデックスで遅延ゼロ",
      },
    ],
  },
}

export default guide
