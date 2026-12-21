import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Translates 5-field Unix cron schedules into plain language and previews upcoming execution timestamps.",
    "specs": [
      {
        "label": "Syntax",
        "value": "Standard 5-field cron (min, hour, dom, month, dow)"
      },
      {
        "label": "Operators",
        "value": "Supports *, /, -, and comma-separated lists"
      },
      {
        "label": "Preview",
        "value": "Upcoming scheduled run timestamps & presets"
      },
      {
        "label": "Runtime",
        "value": "Evaluated locally against your system timezone"
      }
    ],
    "note": "Standard Unix cron uses 5 fields (minute through day-of-week); seconds-based 6-field Quartz syntax is not used here.",
    "steps": [
      "Enter a standard 5-field cron expression (minute hour day-of-month month day-of-week) or click a preset.",
      "Read the plain-English schedule translation and check each field breakdown.",
      "Verify the next scheduled run timestamps before deploying to crontab, GitHub Actions, or Kubernetes."
    ],
    "faq": [
      {
        "question": "Why did my cron job trigger several hours off on production?",
        "answer": "Most Linux servers, GitHub Actions, and cloud schedulers evaluate cron expressions in UTC rather than your local time zone. Also watch Daylight Saving Time shifts if your scheduler uses a local zone."
      },
      {
        "question": "Is Sunday 0 or 7 in a 5-field cron expression?",
        "answer": "In standard Vixie/POSIX cron, both 0 and 7 represent Sunday (1 = Monday through 6 = Saturday). Note that AWS EventBridge and Quartz use 6 fields with a ? wildcard instead."
      }
    ]
  },
  "zh-CN": {
    "summary": "将标准 5 字段 Unix Cron 表达式翻译为清晰易懂的自然语言，并推演接下来多次计划执行时间。",
    "specs": [
      {
        "label": "语法标准",
        "value": "标准 5 字段 Cron（分、时、日、月、周）"
      },
      {
        "label": "支持语法",
        "value": "完整支持 *、/、- 与逗号列表组合"
      },
      {
        "label": "执行预览",
        "value": "推演后续触发时间并提供常用周期预设"
      },
      {
        "label": "运行方式",
        "value": "基于本地时区实时计算"
      }
    ],
    "note": "标准 Unix Cron 为 5 字段（分钟到星期），不包含秒级的 6 字段 Quartz 语法。",
    "steps": [
      "输入标准 5 字段 Cron 表达式（分 时 日 月 周），或点击常用预设快速填充。",
      "查看自然语言中文解读与各字段合法性检查。",
      "核对未来多次触发时间，确认无误后再写入 crontab、GitHub Actions 或 K8s CronJob。"
    ],
    "faq": [
      {
        "question": "为什么线上定时任务总是差了 8 小时才执行？",
        "answer": "绝大多数 Linux 服务器、GitHub Actions 和云托管任务默认按 UTC 时区解析 Cron，而不是北京时间（UTC+8），部署前务必核对运行环境时区。"
      },
      {
        "question": "5 字段 Cron 里周日是写 0 还是 7？",
        "answer": "标准 Vixie/POSIX Cron 中 0 和 7 都表示周日（1–6 对应周一至周六）。注意 Quartz 或 AWS EventBridge 采用 6 字段且带 ? 通配符。"
      }
    ]
  },
  "ja": {
    "summary": "5フィールドのUnix Cron式をわかりやすい説明文に変換し、次回以降の実行予定日時をプレビューします。",
    "specs": [
      {
        "label": "書式",
        "value": "標準 5フィールド Cron（分・時・日・月・曜日）"
      },
      {
        "label": "演算子",
        "value": "*, /, -, カンマ区切りリストに対応"
      },
      {
        "label": "プレビュー",
        "value": "次回実行時刻リストおよび定番プリセット"
      },
      {
        "label": "動作",
        "value": "ローカルタイムゾーン基準で即時計算"
      }
    ],
    "note": "標準 Unix Cron（5項目）対応です。秒を含む6項目の Quartz 形式とは異なります。",
    "steps": [
      "標準の 5 フィールド Cron 式（分・時・日・月・曜日）を入力するかプリセットを選びます。",
      "自然言語のスケジュール解説と各フィールドの意味を確認します。",
      "次回以降の実行予定日時を検証してから crontab や GitHub Actions に反映します。"
    ],
    "faq": [
      {
        "question": "本番環境で Cron が数時間ずれて実行されるのはなぜですか？",
        "answer": "Linux サーバーや GitHub Actions・クラウドの多くは JST ではなく UTC で Cron を評価するためです。必ず実行環境のタイムゾーンを確認してください。"
      },
      {
        "question": "5 フィールド Cron で日曜日は 0 と 7 のどちらですか？",
        "answer": "標準の Vixie/POSIX Cron では 0 と 7 のどちらも日曜日を表します（1=月〜6=土）。AWS EventBridge や Quartz は 6 フィールド仕様なので注意してください。"
      }
    ]
  }
}

export default guide
