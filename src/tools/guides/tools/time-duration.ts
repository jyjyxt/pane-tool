import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Dual-mode duration calculator for adding or subtracting multiple HH:MM:SS intervals and computing weekly work hours with break deductions, overnight shifts, and pay estimates.',
    specs: [
      { label: 'Duration Math', value: 'Add or subtract unlimited HH:MM:SS rows with live totals' },
      { label: 'Unit Formats', value: 'Outputs HH:MM:SS, decimal hours, total minutes & seconds' },
      { label: 'Shift Table', value: 'Clock-in/out with unpaid break deduction & overnight support' },
      { label: 'Summary', value: 'Optional hourly rate calculation & one-click timesheet copy' },
    ],
  },
  'zh-CN': {
    summary:
      '双模式时间与工时计算器：支持多段 HH:MM:SS 时长累加或相减并换算小数小时，同时提供支持午休扣除、跨零点夜班与时薪预估的考勤工时表。',
    specs: [
      { label: '时长加减', value: '自由增删多行时分秒数据，实时汇总总时长与符号' },
      { label: '多维换算', value: '同步输出 HH:MM:SS、小数小时、总分钟数与总秒数' },
      { label: '工时考勤', value: '输入上下班时间与午休分钟，自动识别跨零点夜班' },
      { label: '薪酬与复制', value: '可选填入时薪自动估算总报酬，一键复制整周工时表' },
    ],
  },
  ja: {
    summary:
      '複数の HH:MM:SS 時間加算・減算と、休憩控除・日跨ぎ夜勤・時給概算に対応した勤務時間（タイムシート）計算を 1 つにまとめた時間計算ツールです。',
    specs: [
      { label: '時間加減算', value: '複数行の時分秒データを自由に加算・減算してリアルタイム集計' },
      { label: '単位変換', value: 'HH:MM:SS・10進数時間・合計分数・合計秒数を同時出力' },
      { label: '勤怠計算', value: '出退勤時刻と休憩控除から実働時間を算出（日跨ぎシフト対応）' },
      { label: 'コピー出力', value: '任意の時給概算と週間タイムシートのワンクリックコピー' },
    ],
  },
}

export default guide
