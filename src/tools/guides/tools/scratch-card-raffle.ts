import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Create customizable interactive scratch-off raffle boards with realistic metallic foil coatings, Web Crypto fair shuffling, live remaining prize counters, and CSV/Markdown draw logs — 100% locally in your browser.',
    specs: [
      {
        label: 'Tactile Canvas Foil Scratching',
        value: 'Supports pointer & touch dragging with adjustable coin/brush radius, 4 metallic foil styles, and automatic full reveal at 50% cleared',
      },
      {
        label: 'Web Crypto Fair Deck Shuffling',
        value: 'Uses crypto.getRandomValues() Fisher-Yates shuffling for unbiased prize distribution across 2 to 36 cards',
      },
      {
        label: 'Custom Prize Tiers & Instant Presets',
        value: 'Edit icons, prize labels, quantities, and rarity tiers, or load Classroom, Stream Giveaway, Team Lunch, and Party Icebreaker presets',
      },
      {
        label: 'Live Inventory & Audit Log Export',
        value: 'Tracks remaining grand/standard prizes in real time and exports timestamped reveal history as CSV or Markdown',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地交互式金属涂层刮刮乐抽奖板：自由配置奖池与稀有度，使用密码学真随机洗牌覆膜，支持鼠标或触控涂抹刮奖、实时余量看板、中奖提示音与 CSV / Markdown 开奖记录导出。',
    specs: [
      {
        label: '真实 Canvas 金属涂层刮奖手感',
        value: '支持鼠标与手机触屏涂抹，提供流沙金箔、拉丝银漆、玫红镭射与哑光黑曜石 4 种涂层，刮开超 50% 自动全显',
      },
      {
        label: 'Web Crypto 密码学公平洗牌',
        value: '基于 crypto.getRandomValues() 执行 Fisher-Yates 洗牌，确保 2–36 张奖卡位置完全无偏随机',
      },
      {
        label: '灵活奖池编辑与场景模板',
        value: '自定义图标、奖项名、张数与等级，内置课堂奖励、直播抽奖、午餐盲盒与聚会破冰 4 套模板',
      },
      {
        label: '实时库存看板与开奖留档',
        value: '实时显示特等奖及各奖项剩余张数，并按开奖顺序记录时间戳，一键导出 CSV 或 Markdown 表格',
      },
    ],
  },
  ja: {
    summary:
      '金属箔コーティングをマウスや指で削って遊べるローカル完結のスクラッチ抽選ボード。暗号学的シャッフル、賞品プール編集、残り本数カウンター、CSV / Markdown 抽選ログ出力に対応します。',
    specs: [
      {
        label: 'リアルな Canvas スクラッチ体験',
        value: 'ゴールド・シルバー・ローズホログラム・マットブラックの 4 種箔スタイルとブラシ幅調整に対応し、50% 削ると自動オープン',
      },
      {
        label: 'Web Crypto による公平なシャッフル',
        value: 'crypto.getRandomValues() を用いた Fisher-Yates 法で 2〜36 枚のカードを偏りなくランダム配置',
      },
      {
        label: '賞品プール編集＆4 種の即戦力プリセット',
        value: '絵文字・賞品名・枚数・レア度を自由設定。教室・配信・ランチ・パーティー向けプリセットを搭載',
      },
      {
        label: 'リアルタイム在庫表示＆履歴エクスポート',
        value: '特賞や各賞の残り枚数を常時追跡し、開封順の時刻付きログを CSV / Markdown で出力',
      },
    ],
  },
}

export default guide
