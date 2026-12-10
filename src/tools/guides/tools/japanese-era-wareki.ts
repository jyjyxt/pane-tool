import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert exact dates between Gregorian years and Japanese eras (Meiji, Taisho, Showa, Heisei, and Reiwa) with transition-day precision, calculate age and zodiac signs, generate Japanese resume (Rirekisho) school timelines, and search a 1868–2035 quick-reference chart.',
    specs: [
      {
        label: 'Exact Era Transition Boundaries',
        value: 'Handles exact calendar boundaries (e.g. 2019-05-01 Reiwa 元年, 1989-01-08 Heisei 元年) and alphabet codes (R/H/S/T/M)',
      },
      {
        label: 'Bidirectional Conversion',
        value: 'Convert any Gregorian date to full Kanji/Romaji Wareki or reverse-convert Era + Year/Month/Day to ISO Gregorian dates',
      },
      {
        label: 'Japanese Resume (Rirekisho) Timeline',
        value: 'Automatically computes elementary through university April enrollment and March graduation years, including 早生まれ (Jan–Apr 1) adjustment',
      },
      {
        label: 'Searchable 1868–2035 Reference Table',
        value: 'Filter years by Gregorian, Kanji era, short code, or zodiac sign with age lookup and one-click copy',
      },
    ],
  },
  'zh-CN': {
    summary:
      '日本和历（明治・大正・昭和・平成・令和）与公历双向精准换算工具。严格按日本官方改元日处理元年与过渡年，内置当前年龄与生肖对照、日本简历（履历书）入学毕业时间线速算以及 1868–2035 全量检索表。',
    specs: [
      {
        label: '精确到日的改元边界',
        value: '严格遵循明治、大正、昭和、平成、令和官方起止日期与「元年」写法，同步输出 R/H/S/T/M 简写代码',
      },
      {
        label: '公历 ↔ 和历双向互转',
        value: '支持选择公历日期一键转和历汉字与罗马音，也支持按年号与年月日反向校验并换算标准公历日期',
      },
      {
        label: '日本履历书 / 签证学制速算',
        value: '输入出生年份并可选「早生儿（1/1–4/1）」，自动生成小学至大学 4 月入学、3 月毕业的和历时间线',
      },
      {
        label: '1868–2035 可搜索速查表',
        value: '按年份、年号、简写或生肖实时筛选，一眼查全公历、和历、周岁年龄与改元交界提示',
      },
    ],
  },
  ja: {
    summary:
      '明治・大正・昭和・平成・令和の和暦と西暦を改元日まで正確に双方向変換できるツールです。満年齢・干支の確認、履歴書用の入学・卒業年度タイムライン自動計算、1868〜2035年の検索付き早見表を備えています。',
    specs: [
      {
        label: '改元日単位の正確な変換',
        value: '令和元年（2019年5月1日）や平成元年（1989年1月8日）など改元境界を正確に判定し、R/H/S/T/M 略記も出力',
      },
      {
        label: '西暦 ↔ 和暦の双方向対応',
        value: '日付選択による西暦→和暦変換に加え、元号・和暦年・月日からの西暦逆算と妥当性チェックを実行',
      },
      {
        label: '履歴書・学歴年号タイムライン',
        value: '生まれ年と早生まれ（1月1日〜4月1日）設定から小学校〜大学の4月入学・3月卒業年号を自動算出',
      },
      {
        label: '1868〜2035年 検索対応早見表',
        value: '西暦・元号・略記・干支で即座に絞り込みでき、満年齢と改元年の切り替わり日も一目で確認可能',
      },
    ],
  },
}

export default guide
