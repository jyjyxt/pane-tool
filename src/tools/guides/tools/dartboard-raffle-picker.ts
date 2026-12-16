import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Throw cryptographic CSPRNG darts at an interactive SVG target board for weighted team raffles, no-repeat elimination draws, or authentic 1–20 Double/Treble/Bullseye scoring rounds with sound effects and CSV hit logs.',
    specs: [
      {
        label: 'Custom Weighted Raffle & Elimination Mode',
        value: 'Map custom entries to radial sectors scaled by optional weights (Name * 3), toggle no-repeat sector elimination, and optionally enable a 5% Bullseye jackpot zone',
      },
      {
        label: 'Authentic Classic 1–20 Dartboard Mode',
        value: 'Accurate clockwork ring numbering (20-1-18-4...) with Inner Bull (50), Outer Bull (25), Double ring, and Treble ring scoring for 1-dart, 3-dart, and 10-dart bursts',
      },
      {
        label: 'CSPRNG Unbiased Randomness',
        value: 'Uses Web Crypto `crypto.getRandomValues` for fair sector and coordinate sampling with live hit-frequency distribution bars',
      },
      {
        label: 'Web Audio Thud FX & CSV Export',
        value: 'Synthesizes tactile sisal-board thuds and bullseye chimes offline with mute toggle, copyable throw log, and CSV download',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器 Web Crypto 加密随机源的交互式飞镖靶盘抽奖与投掷模拟器。支持自定义权重抽奖扇区、不重复淘汰模式、红心大奖机制以及标准 1–20 双倍/三倍/红心计分靶盘，自带音效与 CSV 命中记录导出。',
    specs: [
      {
        label: '自定义权重抽奖与淘汰机制',
        value: '支持 `名称 * 权重` 语法自动按比例划分扇区弧度，可切换命中即淘汰（不重复抽签）及 5% 红心大奖区',
      },
      {
        label: '经典 1–20 专业飞镖盘模式',
        value: '还原标准飞镖盘扇区顺序，精确判定内红心 (50)、外红心 (25)、三倍区与双倍区，支持单镖、三镖回合与 10 连投',
      },
      {
        label: 'CSPRNG 加密随机与分布统计',
        value: '全程使用 `crypto.getRandomValues` 采样落点，实时展示命中频次条形图与历史明细',
      },
      {
        label: '纯本地音效与记录导出',
        value: '使用 Web Audio 合成入靶闷响与红心提示音（可静音），支持一键复制投掷记录与导出 CSV',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto CSPRNG で公平に抽選するインタラクティブ SVG ダーツボード。重み付きカスタム抽選・重複除外・ブルズアイ特別枠に加え、本格的な 1–20 ダブル／トリプル／ブル採点モードと CSV ログ出力に対応します。',
    specs: [
      {
        label: 'カスタム重み抽選＆重複除外',
        value: '`項目名 * 重み` で扇形の幅を自動調整し、的中セクター除外や 5% ブルズアイ特別枠のオン／オフが可能',
      },
      {
        label: '本格クラシック 1–20 モード',
        value: '標準ダーツ盤配列（20-1-18-4…）でインナーブル (50)・アウターブル (25)・ダブル・トリプルを自動採点し、1本／3本／10本連続投擲に対応',
      },
      {
        label: 'CSPRNG 乱数と的中分布グラフ',
        value: '`crypto.getRandomValues` による偏りのない抽選とリアルタイム出現回数バーを表示',
      },
      {
        label: 'Web Audio 効果音＆CSV 出力',
        value: 'オフライン合成のダーツ命中音・ブル効果音（ミュート可）と、履歴コピー／CSV ダウンロードを装備',
      },
    ],
  },
}

export default guide
