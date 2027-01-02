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
    steps: [
      'Choose Duration Math to add or subtract HH:MM:SS rows, or switch to Work Hours / Timesheet mode for clock-in and clock-out shifts.',
      'Enter shift start and end times, unpaid break minutes, and an optional hourly wage rate.',
      'Review live totals in HH:MM:SS, decimal hours, minutes, and estimated pay, then copy the formatted timesheet in one click.',
    ],
    faq: [
      {
        question: 'How does the work hours calculator convert minutes to decimal hours for payroll?',
        answer:
          'Every total is shown simultaneously as HH:MM:SS and exact decimal hours (for example, 7h 45m = 7.75 hours), so you can paste directly into ADP, payroll sheets, or freelance invoices.',
      },
      {
        question: 'Does it handle overnight shifts that cross midnight?',
        answer:
          'Yes. When a clock-out time is earlier than the clock-in time (such as 22:00 to 06:30), the shift table automatically wraps across midnight and subtracts any unpaid break minutes.',
      },
      {
        question: 'Can I calculate weekly wages with break deductions without creating an account?',
        answer:
          'Yes. Enter your hourly rate alongside daily breaks and shifts—everything computes instantly in your browser with zero signups or data uploads.',
      },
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
    steps: [
      '按需求切换「时长加减」输入多组 HH:MM:SS，或进入「工时考勤」填写每日上下班打卡时刻。',
      '填入午休扣除分钟数与可选时薪，系统自动识别跨零点夜班并实时汇总。',
      '直接查看时分秒、小数小时与预估薪酬，一键复制整周工时表。',
    ],
    faq: [
      {
        question: '工时结果支持直接换算成发薪用的小数小时吗？',
        answer:
          '支持。页面会同步显示 HH:MM:SS、小数小时（如 7 小时 45 分 = 7.75 小时）、总分钟与总秒数，可直接用于工资表或结算单。',
      },
      {
        question: '夜班跨零点（如 22:00 到次日 06:30）能正确计算吗？',
        answer:
          '可以。当结束时刻早于开始时刻时会自动按跨日班次计算，并准确扣除设定的无薪休息分钟数。',
      },
      {
        question: '填写的工时和时薪数据会上传到服务器吗？',
        answer:
          '不会。所有工时与薪酬计算完全在本地浏览器内完成，免登录且零上传。',
      },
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
    steps: [
      '「時間加減算」で複数の HH:MM:SS を集計するか、「勤怠計算」で出退勤時刻を入力します。',
      '休憩控除（分）と任意の時給を入力すると、日跨ぎ夜勤も含めて自動集計されます。',
      'HH:MM:SS・10進数時間・概算給与を確認し、ワンクリックでタイムシートをコピーできます。',
    ],
    faq: [
      {
        question: '給与計算用の 10進数時間（小数時間）への変換に対応していますか？',
        answer:
          'はい。HH:MM:SS と同時に 10進数時間（例：7時間45分 = 7.75時間）をリアルタイム表示するため、勤怠表や請求書へそのまま転記できます。',
      },
      {
        question: '日付をまたぐ夜勤シフトも正確に計算できますか？',
        answer:
          'はい。退勤時刻が出勤時刻より前の場合は自動的に日跨ぎシフトとして計算し、休憩時間も正確に差し引きます。',
      },
    ],
  },
}

export default guide
