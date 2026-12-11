import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert dates bidirectionally between the Gregorian and Chinese Lunar calendars across 1900–2100 with full leap-month support, Heavenly Stems & Earthly Branches (Gan-Zhi), Chinese Zodiac, traditional festivals, and all 24 Solar Terms.',
    specs: [
      {
        label: '1900–2100 Exact Offline Table',
        value: 'Bidirectional Gregorian ↔ Lunar conversion verified day-by-day across 201 years, including every leap month and 29/30-day month length',
      },
      {
        label: 'Astronomical 24 Solar Terms',
        value: 'Computes all 24 Solar Terms for any year via apparent solar ecliptic longitude (every 15°) with Beijing Time (UTC+8) timestamps',
      },
      {
        label: 'Gan-Zhi Pillars & Traditional Festivals',
        value: 'Displays Year Pillar, Day Pillar, Chinese Zodiac sign, and major festivals including Spring Festival, Lantern, Dragon Boat, Mid-Autumn, and Lunar New Year Eve',
      },
      {
        label: 'Interactive Dual Monthly Calendar',
        value: 'Browse any month with side-by-side Gregorian dates, lunar day labels, solar term markers, and one-click date selection',
      },
    ],
  },
  'zh-CN': {
    summary:
      '离线精准的中国农历 / 公历双向换算器（1900–2100）。完整支持闰月、天干地支年柱与日柱、十二生肖、传统民俗节日、公农历双排月历视图，以及基于太阳视黄经天文求解的全年二十四节气时刻表。',
    specs: [
      {
        label: '1900–2100 逐日校验农历库',
        value: '纯本地精准支持 201 年公历与农历双向互转，完整覆盖大小月与全部闰月，无需联网',
      },
      {
        label: '天文级二十四节气时刻',
        value: '按太阳视黄经每 15° 迭代求解全年 24 节气精确日期与北京时间（UTC+8）交节时刻',
      },
      {
        label: '干支纪年、生肖与传统节日',
        value: '同步展示年柱/日柱干支、生肖属相，以及春节、元宵、端午、七夕、中秋、重阳、腊八、除夕等节日标识',
      },
      {
        label: '交互式公农历月历视图',
        value: '按月直观浏览公历日期、农历初一/日期、节气与节日，点击任意日期或节气卡片即可即时切换查询',
      },
    ],
  },
  ja: {
    summary:
      '1900年〜2100年の西暦と中国旧暦（農暦）を閏月まで含めて完全オフラインで相互変換。年干支・日干支・十二支・伝統節句、さらに太陽視黄経から算出した年間二十四節気と月間カレンダーを一画面で確認できます。',
    specs: [
      {
        label: '1900〜2100年 精密オフライン変換',
        value: '201年分の全日程・閏月・大小月を検証済みテーブルで西暦↔旧暦双方向変換',
      },
      {
        label: '天文学計算による二十四節気',
        value: '太陽視黄経 15° 刻みで選択年の全24節気と正確な日時（UTC+8）を算出',
      },
      {
        label: '干支・十二支・伝統行事表示',
        value: '年干支・日干支・干支（子〜亥）および春節・元宵節・端午節・中秋節・除夕などを自動判定',
      },
      {
        label: '西暦・旧暦併記カレンダー',
        value: '月間グリッド上で日付・旧暦・節気・節句を一覧表示し、クリックで即座に詳細切替可能',
      },
    ],
  },
}

export default guide
