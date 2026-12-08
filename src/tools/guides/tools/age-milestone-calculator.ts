import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Calculate exact chronological age in years, months, and days alongside East Asian nominal age, total days/weeks/hours lived, next birthday countdown, Western and Chinese zodiac (with Heavenly Stem & Earthly Branch year), and a timeline of life milestones like your 10,000th day and 1,000,000,000th second.',
    specs: [
      {
        label: 'Exact Y / M / D & Nominal Age',
        value: 'Computes calendar-accurate years, months, and days plus East Asian nominal age and next birthday countdown',
      },
      {
        label: 'Cumulative Life Counters',
        value: 'Displays total days lived, weeks, hours, and estimated cumulative heartbeats locally for any reference date',
      },
      {
        label: 'Zodiac & Stem-Branch Year',
        value: 'Identifies Western zodiac sign, Chinese zodiac animal, and traditional 60-year Stem-Branch (干支) designation',
      },
      {
        label: 'Life Milestone Dates',
        value: 'Pinpoints exact calendar dates for your 1,000th, 5,000th, 10,000th, 15,000th, 20,000th, 30,000th day and 1B/2B seconds',
      },
    ],
  },
  'zh-CN': {
    summary:
      '精准周岁年龄、传统虚岁与人生第 N 天里程碑计算器。输入出生日期与任意基准日，即刻得出精确到年/月/日的周岁、虚岁参考、累计天数/周数/小时与心跳估算、星座与干支生肖，并完整列出人生第 1 万天、第 10 亿秒等纪念日时间轴。',
    specs: [
      {
        label: '精准周岁与传统虚岁',
        value: '按实际日历天数计算精确周岁（岁/月/天）、传统虚岁参考及距离下一次生日的倒计时天数',
      },
      {
        label: '多维度累计生命统计',
        value: '同步展示已度过总天数、累计周数、小时数与按 72 bpm 估算的总心跳次数',
      },
      {
        label: '星座与干支生肖速查',
        value: '自动匹配西方十二星座、中国十二生肖与传统天干地支纪年（如丙子年）',
      },
      {
        label: '人生纪念日里程碑时间轴',
        value: '精准算出人生第 1,000 天、10,000 天、20,000 天、30,000 天及第 10 亿/20 亿秒的具体公历日期',
      },
    ],
  },
  ja: {
    summary:
      '生年月日から正確な満年齢（歳・ヶ月・日）・数え年・生後日数・次の誕生日カウントダウン・12星座＆干支を算出するツール。生後10,000日目や10億秒目などの人生マイルストーン記念日一覧も自動でタイムライン表示します。',
    specs: [
      {
        label: '満年齢＆数え年計算',
        value: '任意の基準日時点での正確な満年齢・数え年・次の誕生日までの残り日数を即座に表示',
      },
      {
        label: '累計ライフカウンター',
        value: '生後日数・累計週数・累計時間・推定累計心拍数を一覧で確認可能',
      },
      {
        label: '12星座＆干支（十干十二支）',
        value: '生年月日から西洋12星座と干支・十二支を自動判定して併記',
      },
      {
        label: '人生マイルストーン年表',
        value: '生後1,000日・5,000日・10,000日・20,000日・10億秒・20億秒の正確な日付と経過/残り日数を表示',
      },
    ],
  },
}

export default guide
