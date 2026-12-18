import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Track live open, closed, pre-market, after-hours, and lunch-break states across 12 major global equity exchanges and Forex sessions on a DST-aware 24-hour overlap map with an interactive time-shift simulator.',
    specs: [
      {
        label: '12 Global Equity & Forex Venues',
        value: 'Covers NYSE/NASDAQ (incl. pre/after-hours), LSE, Frankfurt XETRA, Tokyo TSE, Hong Kong HKEX, Shanghai/Shenzhen, SGX, ASX, and 4 Forex sessions',
      },
      {
        label: 'DST-Aware IANA Timezone Mapping',
        value: 'Automatically converts every exchange schedule—including Asian midday lunch breaks—into your local browser timezone or any reference hub',
      },
      {
        label: 'Liquidity Overlap Density Curve',
        value: 'Visualizes 48 half-hour overlap buckets across the 24-hour day to spot peak London–New York and Asia–Europe trading windows',
      },
      {
        label: 'Interactive ±12h Time-Shift Scrubber',
        value: 'Slide forward or backward in 15-minute steps to check exactly which markets will be open at any planned trade or release timestamp',
      },
    ],
  },
  'zh-CN': {
    summary:
      '自动适配夏令时/冬令时的全球股市与外汇交易时段实时时钟。覆盖美股（含盘前盘后）、港股、沪深 A 股、日股、英德欧股、新澳股市及四大外汇盘口，提供 24 小时重叠热力图、午间休市提示与 ±12 小时时间推演滑块。',
    specs: [
      {
        label: '12 大全球股市与外汇盘口全覆盖',
        value: '实时追踪纽交所/纳斯达克、伦交所、法兰克福、东交所、港交所、沪深 A 股、新交所、澳交所及悉尼/东京/伦敦/纽约外汇盘',
      },
      {
        label: '精准夏令时与亚洲午休建模',
        value: '基于浏览器原生 IANA 时区自动处理欧美夏冬令时切换，准确标识 A 股、港股、日股、新股午间休市与复盘倒计时',
      },
      {
        label: '24 小时市场重叠流动性热力图',
        value: '以半小时为粒度统计全球同时开盘市场数量，直观高亮欧盘 × 美盘等高流动性黄金重叠窗口',
      },
      {
        label: '±12 小时任意时刻推演滑块',
        value: '无需换算时差，拖动滑块即可模拟任意时刻全球各大市场的开闭市状态与参考时区时段表，并支持一键复制',
      },
    ],
  },
  ja: {
    summary:
      '東証・NY・ロンドン・フランクフルト・香港・上海・シンガポール・シドニーの株式市場と4大 FX セッションをサマータイム自動対応で一覧表示。24時間重複マップと ±12 時間スライダーで開場状況を即座に確認できます。',
    specs: [
      {
        label: '主要12市場（株式8＋FX 4）をリアルタイム監視',
        value: 'NYSE/NASDAQ のプレ・アフター市場や、東証・香港・上海・シンガポールの昼休み（前場/後場）にも対応',
      },
      {
        label: 'サマータイム自動追従の IANA タイムゾーン変換',
        value: 'ブラウザの現地時刻や UTC・主要金融都市基準へ全取引所の開場時間帯を自動マッピング',
      },
      {
        label: '流動性オーバーラップ密度バー',
        value: '24時間を30分刻みで集計し、ロンドン×ニューヨークなど複数市場が重なるゴールデン時間帯を可視化',
      },
      {
        label: '±12時間タイムシフトシミュレーター',
        value: 'スライダーを動かすだけで任意の予定時刻に開いている市場・次の開場/閉場カウントダウンを即確認',
      },
    ],
  },
}

export default guide
