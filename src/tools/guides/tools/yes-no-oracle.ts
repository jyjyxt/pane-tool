import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Lightweight decision oracle combining an unbiased 50/50 Yes/No mode, classic Magic 8-Ball replies, and traditional weighted Omikuji fortune slips with reading history.',
    specs: [
      { label: 'Yes / No', value: 'Clean 50/50 binary verdict to break decision paralysis' },
      { label: 'Magic 8-Ball', value: 'Balanced mix of affirmative, uncertain, and negative replies' },
      { label: 'Omikuji Slip', value: 'Traditional weighted fortune tiers from Daikichi (大吉) to Kyō (凶)' },
      { label: 'Reading Log', value: 'Attach optional questions and copy or review past answers locally' },
    ],
  },
  'zh-CN': {
    summary:
      '轻量级快速决策与求签工具，集成了公平 50/50「Yes / No」、经典答案之球（Magic 8-Ball）与传统加权「御神签（大吉至凶）」，助你快速打破选择困难。',
    specs: [
      { label: '极简二选一', value: '绝对公平的 50/50 Yes / No 判定，快速拍板' },
      { label: '答案之球', value: '涵盖肯定、观望与否定三类启示语，提供不同决策视角' },
      { label: '御神签', value: '按传统权重抽取大吉、中吉、小吉、吉、末吉与凶签文' },
      { label: '问题记录', value: '支持输入心中所问，自动保存本次求签历史并一键复制' },
    ],
  },
  ja: {
    summary:
      '迷ったときの背中を押す意思決定ツール。公正な Yes / No 判定、マジック8ボール、伝統的な確率配分のおみくじ（大吉〜凶）を切り替えられます。',
    specs: [
      { label: 'Yes / No', value: '50/50 のシンプルな二択判定ですぐに決断' },
      { label: 'マジック8ボール', value: '肯定・保留・否定の定番フレーズをランダム表示' },
      { label: 'おみくじ', value: '大吉・中吉・小吉・吉・末吉・凶を重み付き確率で抽選' },
      { label: '質問ログ', value: '任意の質問を添えて結果を履歴保存・ワンクリックコピー' },
    ],
  },
}

export default guide
