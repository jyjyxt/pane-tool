import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Converts Unix epoch timestamps bidirectionally between seconds, milliseconds, ISO 8601, UTC, and local timezones.",
    "specs": [
      {
        "label": "Units",
        "value": "Unix seconds (10-digit) & milliseconds (13-digit)"
      },
      {
        "label": "Formats",
        "value": "ISO 8601, RFC 2822, UTC & browser local time"
      },
      {
        "label": "Live Clock",
        "value": "Real-time epoch ticker with one-click copy"
      },
      {
        "label": "Runtime",
        "value": "Deterministic client-side Date/Intl conversion"
      }
    ],
    "steps": [
      "Paste a Unix timestamp (10-digit seconds or 13-digit milliseconds) or pick a calendar date and time.",
      "View the instant conversion in UTC, your local time zone, ISO 8601, and relative time.",
      "Copy the formatted timestamp in seconds, milliseconds, or ISO format with one click."
    ],
    "faq": [
      {
        "question": "Why is my Unix timestamp 13 digits instead of 10 digits?",
        "answer": "10-digit timestamps count seconds since 1970-01-01 UTC (used by Linux, Python, JWT, and SQL), while 13-digit timestamps count milliseconds (used by JavaScript Date.now() and Java). Both are detected automatically."
      },
      {
        "question": "Do Unix timestamps change with time zones or Daylight Saving Time?",
        "answer": "No. A Unix timestamp represents the exact same instant globally in UTC. Time zones and DST only affect how that instant is formatted into a human-readable date."
      },
      {
        "question": "What is the Year 2038 problem?",
        "answer": "Legacy 32-bit signed integers overflow on 2038-01-19 at 03:14:07 UTC (2,147,483,647). Modern 64-bit systems and JavaScript handle dates thousands of years beyond 2038 safely."
      }
    ]
  },
  "zh-CN": {
    "summary": "支持 Unix 秒（10 位）、毫秒（13 位）、ISO 8601、UTC 与浏览器本地时区之间的双向即时换算。",
    "specs": [
      {
        "label": "时间精度",
        "value": "Unix 秒级（10 位）与毫秒级（13 位）自动识别"
      },
      {
        "label": "展示格式",
        "value": "ISO 8601、RFC 2822、UTC 与本地时区时间"
      },
      {
        "label": "实时时钟",
        "value": "动态 Unix 纪元时钟，一键复制当前时间戳"
      },
      {
        "label": "运行方式",
        "value": "基于本地 Date/Intl API 确定性换算"
      }
    ],
    "steps": [
      "输入 Unix 时间戳（10 位秒级或 13 位毫秒级），或选择指定日期时间。",
      "实时查看 UTC、本地时区、ISO 8601 与相对时间换算结果。",
      "一键复制秒级、毫秒级或标准 ISO 格式。"
    ],
    "faq": [
      {
        "question": "为什么有的时间戳是 10 位，有的是 13 位？",
        "answer": "10 位是以「秒」为单位（Linux、Python、MySQL、JWT 常用），13 位是以「毫秒」为单位（JavaScript Date.now()、Java 常用），工具会自动识别。"
      },
      {
        "question": "Unix 时间戳会受时区或夏令时（DST）影响吗？",
        "answer": "不会。Unix 时间戳始终代表距离 1970-01-01 00:00:00 UTC 的绝对秒数，全球同一时刻值完全一致；时区仅影响展示出来的日期文本。"
      },
      {
        "question": "什么是「2038 年问题」？",
        "answer": "旧式 32 位有符号整数最大只能表示到 2038-01-19 03:14:07 UTC（2147483647），超出就会溢出；现代 64 位系统与浏览器环境已不受此限制。"
      }
    ]
  },
  "ja": {
    "summary": "Unix秒（10桁）・ミリ秒（13桁）・ISO 8601・UTC・ローカル時刻を双方向で即座に変換します。",
    "specs": [
      {
        "label": "対応単位",
        "value": "Unix秒（10桁）およびミリ秒（13桁）"
      },
      {
        "label": "出力形式",
        "value": "ISO 8601, RFC 2822, UTC, ブラウザ現地時刻"
      },
      {
        "label": "ライブ時計",
        "value": "現在エポック秒をリアルタイム表示・即コピー"
      },
      {
        "label": "動作",
        "value": "ローカル Date/Intl API による正確な変換"
      }
    ],
    "steps": [
      "Unix タイムスタンプ（10桁の秒または13桁のミリ秒）を入力するか、日時を選択します。",
      "UTC・ローカルタイムゾーン・ISO 8601・相対時刻の変換結果を確認します。",
      "必要な形式（秒・ミリ秒・ISO）をワンクリックでコピーします。"
    ],
    "faq": [
      {
        "question": "タイムスタンプが 10 桁の場合と 13 桁の場合の違いは何ですか？",
        "answer": "10 桁は秒単位（Linux・Python・JWT など）、13 桁はミリ秒単位（JavaScript の Date.now() や Java など）です。どちらも自動判別します。"
      },
      {
        "question": "Unix タイムスタンプはタイムゾーンやサマータイムの影響を受けますか？",
        "answer": "受けません。常に 1970-01-01T00:00:00Z（UTC）からの経過時間であり世界共通です。タイムゾーンは表示形式のみに影響します。"
      },
      {
        "question": "2038 年問題とは何ですか？",
        "answer": "符号付き 32 ビット整数では 2038年1月19日 03:14:07 UTC（2,147,483,647）で上限に達してオーバーフローする問題です。現代の 64 ビット環境や JS では安全に扱えます。"
      }
    ]
  }
}

export default guide
