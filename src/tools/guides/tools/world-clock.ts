import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Global city clock board and interactive 24-hour timezone slider for planning international meetings across 30+ major IANA timezones with automatic Daylight Saving Time handling.',
    specs: [
      { label: 'Coverage', value: '30+ major world cities & UTC with automatic IANA DST rules' },
      { label: 'Meeting Slider', value: 'Drag 15-minute steps on any future date to compare cities' },
      { label: 'Work Hours', value: 'Visual 24h day strip highlights 09:00–18:00 work windows' },
      { label: 'Sharing', value: 'One-click copy multi-timezone schedule for Slack or email' },
    ],
  },
  'zh-CN': {
    summary:
      '多城市实时世界时钟与交互式 24 小时时区滑块，内置 30+ 全球核心城市与 IANA 夏令时规则，轻松规划跨时区会议并一键复制时间对照表。',
    specs: [
      { label: '城市覆盖', value: '内置全球 30+ 主要城市与 UTC，自动适配各国夏令时' },
      { label: '会议滑块', value: '支持选定任意日期并按 15 分钟步长拖动，全局联动换算' },
      { label: '时段提示', value: '内置 24 小时进度条与工作/非工作/夜间标识，避免深夜邀约' },
      { label: '快速分享', value: '一键复制所有已关注城市的会议时间摘要' },
    ],
  },
  ja: {
    summary:
      '世界 30 以上の主要都市を並べて確認できる世界時計＆ 24 時間タイムゾーンスライダー。サマータイムに自動対応し、国際会議の日程調整を効率化します。',
    specs: [
      { label: '対応都市', value: '世界 30 以上の主要都市・UTC（IANA サマータイム自動計算）' },
      { label: '会議スライダー', value: '任意の日付で 15 分刻みに動かし全都市の時刻を同時比較' },
      { label: '時間帯表示', value: '24 時間バーで業務時間（09–18時）・夜間をひと目で把握' },
      { label: '共有コピー', value: '選択時刻の複数タイムゾーン一覧をワンクリックコピー' },
    ],
  },
}

export default guide
