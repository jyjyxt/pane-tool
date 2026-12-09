import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visual RFC 5545 iCalendar (.ics) event invite and RRULE recurrence builder with upcoming occurrence previews, .ics download, Google Calendar quick-add link, and an existing .ics / RRULE inspector.',
    specs: [
      {
        label: 'Standards-Compliant .ics Output',
        value: 'Generates RFC 5545 VCALENDAR/VEVENT files with TZID timezones, all-day dates, attendees, VALARM reminders, and 75-char line folding',
      },
      {
        label: 'Visual RRULE Recurrence Builder',
        value: 'Configure DAILY, WEEKLY, MONTHLY, or YEARLY frequencies, intervals, weekday chips, and COUNT or UNTIL end conditions',
      },
      {
        label: 'Next 10 Occurrences Preview',
        value: 'Verifies your recurrence rule locally by computing and displaying the next 10 concrete event dates before exporting',
      },
      {
        label: 'ICS & RRULE Inspector',
        value: 'Paste any existing .ics invite or RRULE string to quickly extract summary, schedule, location, attendees, and alarm trigger',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化 RFC 5545 iCalendar (.ics) 日历邀请与 RRULE 周期重复规则生成器。实时预览未来 10 次触发日期，一键下载标准 .ics 文件或跳转 Google 日历添加，并支持解析已有 .ics 与 RRULE 表达式。',
    specs: [
      {
        label: '标准 RFC 5545 .ics 导出',
        value: '支持全天事件、TZID 时区、参会人列表、VALARM 提前提醒与标准 75 字符折行，兼容 Apple / Google / Outlook 日历',
      },
      {
        label: '可视化 RRULE 重复规则构建',
        value: '灵活组合按日/周/月/年频率、间隔周期、多选星期及按次数 (COUNT) 或截止日期 (UNTIL) 结束',
      },
      {
        label: '未来 10 次日程实时预览',
        value: '导出前即刻在本地推演后续 10 个具体触发日期，避免周期配置偏差',
      },
      {
        label: '存量 .ics / RRULE 快速解析',
        value: '粘贴任意 .ics 文本或 RRULE 字符串，立即提取标题、起止时间、地点、参与人与提醒配置',
      },
    ],
  },
  ja: {
    summary:
      'RFC 5545 準拠の iCalendar (.ics) 予定ファイルと RRULE 繰り返しルールを作成・検証できるビルダー。今後 10 回の発生日プレビュー、.ics 保存、Google カレンダー登録リンク、既存 .ics 解析に対応。',
    specs: [
      {
        label: 'RFC 5545 準拠の .ics 生成',
        value: 'TZID タイムゾーン・終日予定・参加者・VALARM リマインダー・75 文字折り返しを備えた .ics を書き出し',
      },
      {
        label: '直感的な RRULE 作成',
        value: '日次・週次・月次・年次の頻度、間隔、曜日チップ、COUNT / UNTIL 終了条件をフォームから設定',
      },
      {
        label: '次回 10 件の発生日プレビュー',
        value: '設定した繰り返しルールから具体的な開催日 10 件をローカル計算し事前に確認可能',
      },
      {
        label: 'ICS / RRULE インスペクター',
        value: '既存の .ics テキストや RRULE 文字列を貼り付けて予定詳細・参加者・通知設定を素早く確認',
      },
    ],
  },
}

export default guide
