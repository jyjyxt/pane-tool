import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Fair raffle and random name picker supporting single or multi-winner draws, weighted entries, non-replacement elimination pool, animated reveal, and round history.',
    specs: [
      { label: 'Multi-Winner', value: 'Draw 1 to 100 winners in a single round with instant copy' },
      { label: 'Pool Control', value: 'Eliminate drawn entries automatically and restore the pool with one click' },
      { label: 'Weighted Tickets', value: 'Use "Name:weight" syntax for tiered giveaway odds' },
      { label: 'Privacy', value: 'Participant lists stay strictly in browser memory — zero uploads' },
    ],
  },
  'zh-CN': {
    summary:
      '公平透明的名单抽奖与抽签工具，支持单次抽取 1–100 人、权重配置、抽中移出不放回、滚动开奖动画以及完整轮次历史记录。',
    specs: [
      { label: '批量抽取', value: '单轮可抽取 1 至 100 位中签者，结果一键复制' },
      { label: '池内管理', value: '支持不放回移出已抽中人员，随时一键恢复全部名单' },
      { label: '权重抽签', value: '支持「姓名:权重」语法为不同参与者分配多张奖券' },
      { label: '隐私安全', value: '所有参与名单仅在本地浏览器处理，绝不上传服务器' },
    ],
  },
  ja: {
    summary:
      '名簿から1名または複数名を公正に抽選できるピッカーツール。重み付け、重複なし除外、ドラムロール演出、履歴ログに対応しています。',
    specs: [
      { label: '複数同時抽選', value: '1回で1〜100名を一括抽出しワンクリックコピー可能' },
      { label: 'プール管理', value: '当選者を自動で除外しつつ、ボタン1つで全件復元' },
      { label: '重み付け', value: '「名前:重み」形式で当選倍率を柔軟に設定' },
      { label: 'プライバシー', value: '参加者リストは端末内のみで処理され外部送信なし' },
    ],
  },
}

export default guide
