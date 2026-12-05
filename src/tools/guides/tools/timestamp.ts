import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Converts Unix epoch timestamps bidirectionally between seconds, milliseconds, ISO 8601, UTC, and local timezones.",
    specs: [
      {
        label: "Units",
        value: "Unix seconds (10-digit) & milliseconds (13-digit)",
      },
      {
        label: "Formats",
        value: "ISO 8601, RFC 2822, UTC & browser local time",
      },
      {
        label: "Live Clock",
        value: "Real-time epoch ticker with one-click copy",
      },
      {
        label: "Runtime",
        value: "Deterministic client-side Date/Intl conversion",
      },
    ],
  },
  'zh-CN': {
    summary: "支持 Unix 秒（10 位）、毫秒（13 位）、ISO 8601、UTC 与浏览器本地时区之间的双向即时换算。",
    specs: [
      {
        label: "时间精度",
        value: "Unix 秒级（10 位）与毫秒级（13 位）自动识别",
      },
      {
        label: "展示格式",
        value: "ISO 8601、RFC 2822、UTC 与本地时区时间",
      },
      {
        label: "实时时钟",
        value: "动态 Unix 纪元时钟，一键复制当前时间戳",
      },
      {
        label: "运行方式",
        value: "基于本地 Date/Intl API 确定性换算",
      },
    ],
  },
  ja: {
    summary: "Unix秒（10桁）・ミリ秒（13桁）・ISO 8601・UTC・ローカル時刻を双方向で即座に変換します。",
    specs: [
      {
        label: "対応単位",
        value: "Unix秒（10桁）およびミリ秒（13桁）",
      },
      {
        label: "出力形式",
        value: "ISO 8601, RFC 2822, UTC, ブラウザ現地時刻",
      },
      {
        label: "ライブ時計",
        value: "現在エポック秒をリアルタイム表示・即コピー",
      },
      {
        label: "動作",
        value: "ローカル Date/Intl API による正確な変換",
      },
    ],
  },
}

export default guide
