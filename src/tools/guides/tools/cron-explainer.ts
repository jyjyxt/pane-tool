import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Translates 5-field Unix cron schedules into plain language and previews upcoming execution timestamps.",
    specs: [
      {
        label: "Syntax",
        value: "Standard 5-field cron (min, hour, dom, month, dow)",
      },
      {
        label: "Operators",
        value: "Supports *, /, -, and comma-separated lists",
      },
      {
        label: "Preview",
        value: "Upcoming scheduled run timestamps & presets",
      },
      {
        label: "Runtime",
        value: "Evaluated locally against your system timezone",
      },
    ],
    note: "Standard Unix cron uses 5 fields (minute through day-of-week); seconds-based 6-field Quartz syntax is not used here.",
  },
  'zh-CN': {
    summary: "将标准 5 字段 Unix Cron 表达式翻译为清晰易懂的自然语言，并推演接下来多次计划执行时间。",
    specs: [
      {
        label: "语法标准",
        value: "标准 5 字段 Cron（分、时、日、月、周）",
      },
      {
        label: "支持语法",
        value: "完整支持 *、/、- 与逗号列表组合",
      },
      {
        label: "执行预览",
        value: "推演后续触发时间并提供常用周期预设",
      },
      {
        label: "运行方式",
        value: "基于本地时区实时计算",
      },
    ],
    note: "标准 Unix Cron 为 5 字段（分钟到星期），不包含秒级的 6 字段 Quartz 语法。",
  },
  ja: {
    summary: "5フィールドのUnix Cron式をわかりやすい説明文に変換し、次回以降の実行予定日時をプレビューします。",
    specs: [
      {
        label: "書式",
        value: "標準 5フィールド Cron（分・時・日・月・曜日）",
      },
      {
        label: "演算子",
        value: "*, /, -, カンマ区切りリストに対応",
      },
      {
        label: "プレビュー",
        value: "次回実行時刻リストおよび定番プリセット",
      },
      {
        label: "動作",
        value: "ローカルタイムゾーン基準で即時計算",
      },
    ],
    note: "標準 Unix Cron（5項目）対応です。秒を含む6項目の Quartz 形式とは異なります。",
  },
}

export default guide
