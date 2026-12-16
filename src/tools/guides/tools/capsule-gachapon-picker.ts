import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'An interactive CSPRNG capsule gachapon machine for live raffles, team lunch decisions, classroom rewards, and weighted rarity pulls. Turn the rotary crank for 1× or 5× drops with mechanical sound effects, finite stock tracking, and exportable audit logs.',
    specs: [
      {
        label: 'Finite Raffle & Weighted Gacha Modes',
        value: 'Switch between finite capsule stock (no repeats until globe refill) and infinite probability-weighted draws with live odds breakdown',
      },
      {
        label: 'Rarity Tiers & Multi-Pull Crank',
        value: 'Tag entries with [SSR], [SR], [R], or [N] and * quantities/weights; pull single capsules or run instant 5× multi-pulls',
      },
      {
        label: 'Cryptographically Fair CSPRNG',
        value: 'Uses Web Crypto getRandomValues() with rejection sampling to eliminate modulo bias on every capsule drop',
      },
      {
        label: 'Sound FX, Presets & Audit Export',
        value: 'Includes synthesized ratchet and chime audio, 4 ready-made presets, complete draw history table, CSV download, and Markdown copy',
      },
    ],
  },
  'zh-CN': {
    summary:
      '实体感互动扭蛋机随机抽奖与概率扭蛋模拟器，适用于年会活动、团队干饭决策、课堂奖励与稀有度抽卡。支持 1 连 / 5 连拧动把手、机械棘轮音效、有限库存不重复防刷及完整抽奖流水导出。',
    specs: [
      {
        label: '有限库存与无限概率双模式',
        value: '支持“抽完即止、绝不重复”的有限球仓抽奖，以及按权重放回抽取的无限概率扭蛋，实时展示各奖项概率占比',
      },
      {
        label: '稀有度分级与五连抽体验',
        value: '通过 [SSR]/[SR]/[R]/[N] 前缀与 * 数量语法自由编排奖池，支持单抽与五连开蛋展示卡片',
      },
      {
        label: 'CSPRNG 加密级公平随机',
        value: '底层基于 crypto.getRandomValues() 拒绝采样算法，消除取模偏差，确保每次出蛋公开透明',
      },
      {
        label: '合成音效、预设与审计导出',
        value: '内置 Web Audio 扭蛋机机械咔哒声与 SSR 庆贺音、4 套场景预设，支持抽签记录 CSV 导出与 Markdown 一键复制',
      },
    ],
  },
  ja: {
    summary:
      'イベント抽選、ランチ決め、クラスのご褒美、レア度付きガチャ検証に使えるブラウザ完結のカプセルガチャポン抽選機。ハンドル操作による 1 回 / 5 連排出、効果音、在庫消費モード、CSV 監査ログ書き出しに対応します。',
    specs: [
      {
        label: '有限在庫＆無限確率の2モード',
        value: 'カプセル補充まで重複しない「有限抽選モード」と、重み付け確率で何度でも回せる「無限ガチャモード」を切替可能',
      },
      {
        label: 'レアリティ指定＆5連マルチ排出',
        value: '[SSR]/[SR]/[R]/[N] タグと * 個数/重み記法で自由に景品プールを設計し、単発・5連の開封演出を楽しめます',
      },
      {
        label: 'CSPRNG による公平な乱数抽選',
        value: 'crypto.getRandomValues() と棄却サンプリングを用いて剰余バイアスのない暗号論的乱数で選出します',
      },
      {
        label: '効果音・プリセット・履歴出力',
        value: 'Web Audio 合成の回転音・SSR ファンファーレ、4種のプリセット、抽選履歴テーブルの CSV/Markdown 出力を内蔵',
      },
    ],
  },
}

export default guide
