import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Customizable weighted random and gacha simulator with optional hard pity counter, supporting single pulls, 10-pulls, and 10,000× Monte Carlo simulations to verify empirical vs expected rates.',
    specs: [
      { label: 'Custom Drop Table', value: 'Add, rename, or remove tiers with automatic weight-to-percentage normalization' },
      { label: 'Pity Mechanic', value: 'Optional hard-pity guarantee for the top tier (#1) after N pulls' },
      { label: 'Monte Carlo', value: 'Run 1×, 10×, 1,000×, or 10,000× trials instantaneously in browser' },
      { label: 'Rate Audit', value: 'Side-by-side table comparing theoretical probability against empirical hit rates' },
    ],
  },
  'zh-CN': {
    summary:
      '可自定义掉落表与权重的抽卡与概率模拟器，支持为最高稀有度开启硬保底，一键体验单抽、十连或万次蒙特卡洛模拟以对比理论概率与实测出货率。',
    specs: [
      { label: '自由掉落表', value: '自由增删稀有度与权重，自动归一化换算各项理论概率' },
      { label: '硬保底机制', value: '可选为第 1 项开启 N 抽必出保底，并实时追踪保底计数' },
      { label: '万次验证', value: '支持单抽、十连、1,000 抽与 10,000 抽瞬时蒙特卡洛统计' },
      { label: '概率对照表', value: '直观展示每项的理论概率、实测占比、命中次数与进度条' },
    ],
  },
  ja: {
    summary:
      '任意の重み付けドロップ表と天井（確定枠）を設定できるガチャ・確率シミュレーター。単発・10連から10,000回のモンテカルロ検証まで即座に実行できます。',
    specs: [
      { label: 'カスタム排出表', value: '項目や重みを自由に増減し、自動で理論確率（%）を算出' },
      { label: '天井システム', value: '最上位枠（#1）に対して N 回目の確定排出オプションを搭載' },
      { label: '大量検証', value: '1回・10連・1,000回・10,000回シミュレーションをブラウザ内で即時実行' },
      { label: '統計比較', value: '理論確率と実測確率・獲得回数を一覧テーブルで比較' },
    ],
  },
}

export default guide
