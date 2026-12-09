import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Pure-math offline astronomical calculator using NOAA solar equations and synodic lunar phase modeling. Compute exact sunrise, sunset, solar noon elevation, photography golden hour & blue hour, twilight times, and moon illumination for any city or coordinate.',
    specs: [
      {
        label: 'NOAA Solar Ephemeris Math',
        value: 'Computes Sunrise, Sunset, Solar Noon, maximum solar altitude angle, and total day length offline for any date',
      },
      {
        label: 'Golden Hour & Blue Hour Windows',
        value: 'Pinpoints morning and evening photography golden hour (0°–6°) and blue hour (−6° to −4°) windows with a 24h daylight bar',
      },
      {
        label: 'Civil, Nautical & Astronomical Twilight',
        value: 'Calculates −6°, −12°, and −18° dawn/dusk timestamps for landscape photography, aviation, and stargazing',
      },
      {
        label: 'SVG Moon Phase & Illumination',
        value: 'Renders the exact waxing/waning lunar disk, illumination percentage, lunar age, and countdown to next Full & New Moon',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 NOAA 太阳位置算法与朔望月模型的纯数学离线天文时刻计算器。输入任意经纬度或选择城市与日期，即时算出精确日出日落、正午太阳高度角、摄影黄金时刻/蓝调时刻、三类晨昏蒙影及月相盈亏。',
    specs: [
      {
        label: 'NOAA 精确太阳历计算',
        value: '纯本地离线算出日出、日落、太阳中天时刻、正午最大高度角与白昼总时长，并可视化 24 小时昼夜分布条',
      },
      {
        label: '摄影黄金时刻与蓝调时刻',
        value: '精准标出清晨与傍晚的蓝调时刻 (−6°~−4°) 及黄金时刻 (0°~+6°)，户外风光摄影规划利器',
      },
      {
        label: '三类晨昏蒙影时刻',
        value: '完整覆盖民用 (−6°)、航海 (−12°) 与天文 (−18°) 曙暮光起止时间，满足观星与星空摄影需求',
      },
      {
        label: '动态 SVG 月相与满月倒计时',
        value: '精准绘制当日月相圆缺图形，展示月面照明度、当前月龄以及距离下次满月/新月天数',
      },
    ],
  },
  ja: {
    summary:
      'NOAA 太陽位置方程式と朔望月モデルを用いた完全オフライン天文計算ツール。任意の緯度経度・都市と日付から、日の出・日の入り・南中高度・撮影ゴールデンアワー/ブルーアワー・薄明時刻・月相を算出します。',
    specs: [
      {
        label: 'NOAA 太陽位置アルゴリズム',
        value: '日の出・日の入り・南中時刻・最大太陽高度・昼の長さをオフラインで計算し 24 時間バーで可視化',
      },
      {
        label: 'ゴールデンアワー＆ブルーアワー',
        value: '風景撮影に重要な朝夕のブルーアワー（−6°〜−4°）とゴールデンアワー（0°〜+6°）を一覧表示',
      },
      {
        label: '市民・航海・天文薄明',
        value: '−6° / −12° / −18° の薄明開始・終了時刻を算出し、天体観測やタイムラプス計画に活用可能',
      },
      {
        label: 'SVG 月相＆輝面比表示',
        value: '当日の月の満ち欠けを SVG で精密描画し、輝面比・月齢・次の満月/新月までの日数を表示',
      },
    ],
  },
}

export default guide
