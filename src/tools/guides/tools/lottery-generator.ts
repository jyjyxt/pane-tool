import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'CSPRNG lottery quick-pick generator with built-in rules for Powerball, Mega Millions, EuroMillions, Japan Loto 6/7, Double Color Ball, Super Lotto, plus custom pools and exclusions.',
    specs: [
      { label: 'Global Presets', value: 'Powerball, Mega Millions, EuroMillions, Loto 6/7, Double Color Ball & Super Lotto' },
      { label: 'Custom Rules', value: 'Configure any main pool (M pick X) and bonus pool (N pick Y)' },
      { label: 'Exclusions', value: 'Exclude specific main numbers while generating up to 20 sorted tickets' },
      { label: 'Randomness', value: 'Unbiased Web Crypto CSPRNG — runs 100% locally in your browser' },
    ],
  },
  'zh-CN': {
    summary:
      '真随机彩票机选号码生成器，内置双色球、大乐透、美国强力球、百万大抽奖、欧洲百万、日本 Loto 6/7 等常见规则，并支持完全自定义前后区与排除号码。',
    specs: [
      { label: '常见玩法', value: '一键切换双色球 (6+1)、大乐透 (5+2)、Powerball、Loto 6/7 等预设' },
      { label: '自定义规则', value: '自由设定前区 M 选 X 与后区 N 选 Y（支持无后区玩法）' },
      { label: '号码排除', value: '支持排除不想要的号码，单次批量机选最多 20 注并自动升序排列' },
      { label: '纯本地运行', value: '基于 Web Crypto 真随机引擎，仅供娱乐与机选参考' },
    ],
  },
  ja: {
    summary:
      'ロト6・ロト7・Powerball・Mega Millions・EuroMillions・双色球など定番ルールを内蔵したクイックピック生成器。カスタム範囲と除外番号にも対応します。',
    specs: [
      { label: '内蔵プリセット', value: 'ロト6 / ロト7 / Powerball / Mega Millions / EuroMillions など 7 種' },
      { label: 'カスタムルール', value: 'メイン番号（M から X 個）とボーナス番号（N から Y 個）を自由設定' },
      { label: '除外＆一括生成', value: '指定番号を除外しながら最大 20 口を昇順ソートして一括生成' },
      { label: 'ローカル動作', value: 'Web Crypto CSPRNG による端末内生成（娯楽・参考用）' },
    ],
  },
}

export default guide
