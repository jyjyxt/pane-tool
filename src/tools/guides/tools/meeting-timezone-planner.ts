import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Plan cross-timezone team meetings with a color-coded 24-hour overlap matrix. Add global cities, adjust core working hours, auto-detect golden overlap windows where every participant is in business hours, click any slot to compare local times, and copy a multi-timezone invite or export an .ics calendar file.',
    specs: [
      {
        label: '24-Hour Visual Overlap Grid',
        value: 'Color-codes Core Work, Early/Late Stretch, and Night hours across every selected IANA timezone with live DST handling',
      },
      {
        label: 'Golden Slot Auto-Picker',
        value: 'Highlights hours where all participants overlap in core working hours and jumps to the highest-comfort slot in one click',
      },
      {
        label: 'Customizable Work Window',
        value: 'Configure meeting date, duration (30–120 min), and custom core working hour boundaries (e.g. 09:00–18:00)',
      },
      {
        label: 'Invite Summary & .ics Export',
        value: 'Copies a formatted multi-city schedule message and downloads a standard .ics event compatible with Apple/Google/Outlook Calendar',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向跨国远程团队的会议时区重叠规划器。通过 24 小时彩色矩阵直观展示各城市的核心办公、早晚弹性与深夜时段，自动高亮并一键定位全员最舒适的黄金重叠窗口，点击任意时段即可生成多时区会议邀请文本并导出标准 .ics 日历文件。',
    specs: [
      {
        label: '24 小时跨时区重叠矩阵',
        value: '基于浏览器原生 IANA 时区与夏令时规则，按核心办公、早晚弹性与深夜三色直观展示各地当地时间',
      },
      {
        label: '黄金重叠一键选时',
        value: '自动统计全员处于办公时间内的黄金重叠小时数，一键跳转综合舒适度评分最高的最佳时段',
      },
      {
        label: '自定义日期与工作时段',
        value: '自由设定会议日期、时长（30–120 分钟）与核心办公起止时间，实时联动刷新矩阵与邀请时间',
      },
      {
        label: '邀请文本与 .ics 日历导出',
        value: '一键复制包含各城市本地时间与 UTC 偏移的会议通知，并可导出标准 .ics 导入苹果/谷歌/Outlook 日历',
      },
    ],
  },
  ja: {
    summary:
      'グローバルチーム向けのマルチタイムゾーン会議調整プランナー。複数都市の24時間を業務時間・早朝夕方・深夜の3段階で色分け表示し、全員が業務時間内に収まる最適重複枠を自動検出。クリック一つで複数都市併記の案内文コピーや .ics カレンダー書き出しが行えます。',
    specs: [
      {
        label: '24時間重複マトリクス',
        value: 'IANA タイムゾーンとサマータイムを正確に反映し、各都市の業務時間・早朝夕方・深夜を一目で比較',
      },
      {
        label: '最適枠の自動ピックアップ',
        value: '全員の業務時間が重なるゴールデンアワーを強調表示し、最も負担の少ない時間枠をワンクリック選択',
      },
      {
        label: '柔軟な会議パラメータ',
        value: '日付・所要時間（30〜120分）・コア業務時間の範囲を自在に変更しリアルタイムに再計算',
      },
      {
        label: '案内文コピー＆.ics 出力',
        value: '各都市の現地時刻をまとめた招待テキストのコピーと、主要カレンダー対応の .ics ファイル保存に対応',
      },
    ],
  },
}

export default guide
