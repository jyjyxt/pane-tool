import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'All-in-one date math utility for counting calendar and working days between two dates, adding or subtracting date periods, and pinning personal countdown milestones locally.',
    specs: [
      { label: 'Date Diff', value: 'Exact Y/M/D breakdown, total days, weeks, workdays & weekends' },
      { label: 'Date Offset', value: 'Add/subtract calendar days, business days, weeks, months & years' },
      { label: 'Milestones', value: 'Save custom countdown days in local browser storage' },
      { label: 'Calendar Meta', value: 'Displays resulting weekday and ISO-8601 week number' },
    ],
  },
  'zh-CN': {
    summary:
      '一站式日期计算工具：精确统计两个日期之间的自然日与工作日天数、按天/工作日/周/月/年加减推算目标日期，并在本地保存重要倒数日卡片。',
    specs: [
      { label: '日期差值', value: '精确拆解年月日、总天数、周数、周一至周五工作日与周末' },
      { label: '日期推算', value: '支持按自然日、工作日、周、月、年进行前后加减计算' },
      { label: '倒数日墙', value: '自定义添加考试、发布日或纪念日，本地持久保存剩余天数' },
      { label: '日历信息', value: '同步输出目标日期的星期与 ISO 周数' },
    ],
  },
  ja: {
    summary:
      '2つの日付間の日数・営業日計算、N日後／N日前の算出、大切な予定のカウントダウン保存を 1 ページで完結できる日付計算ツールです。',
    specs: [
      { label: '日数差計算', value: '年月日内訳・総日数・週数・平日（営業日）・土日を算出' },
      { label: '日付加減算', value: '日・営業日・週・月・年の加算および減算に対応' },
      { label: 'カウントダウン', value: '目標日をローカル保存して残り日数・経過日数を自動更新' },
      { label: '暦情報', value: '結果日付の曜日と ISO 週番号も同時表示' },
    ],
  },
}

export default guide
