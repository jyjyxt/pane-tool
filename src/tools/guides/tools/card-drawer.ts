import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Virtual CSPRNG playing card shoe supporting 1 to 8 decks, optional Jokers (52 or 54 cards), single draws or multi-card hands, suit counters, and full discard history.',
    specs: [
      { label: 'Shoe Size', value: '1, 2, 4, 6, or 8 decks with optional 2 Jokers per deck' },
      { label: 'Dealing', value: 'Draw 1 card or deal 2, 5, or 7-card hands with crisp card visuals' },
      { label: 'Tracking', value: 'Live remaining counts per suit (♠ ♥ ♦ ♣) and full dealt history' },
      { label: 'Shuffling', value: 'Unbiased Fisher-Yates CSPRNG shuffle with offline card flick audio' },
    ],
  },
  'zh-CN': {
    summary:
      '基于真随机洗牌算法的虚拟扑克发牌台，支持 1–8 副牌与可选大小王（52/54 张）、单抽或发 2/5/7 张手牌、各花色余牌追踪及完整出牌记录。',
    specs: [
      { label: '多副牌靴', value: '自由选择 1、2、4、6、8 副牌，支持切换是否包含大小王' },
      { label: '发牌模式', value: '支持单抽 1 张或一键发 2/5/7 张手牌，可视化展示红黑牌面' },
      { label: '余牌统计', value: '实时统计牌靴剩余总张数与 ♠ ♥ ♦ ♣ 各花色余量' },
      { label: '洗牌算法', value: 'Fisher-Yates 密码学真随机洗牌，附带轻量纸牌音效' },
    ],
  },
  ja: {
    summary:
      '1〜8デッキ（52/54枚）に対応したブラウザ上のトランプ山札ツール。1枚引き・ハンド配札・スート別残り枚数表示・ドロー履歴をすべてローカルで処理します。',
    specs: [
      { label: 'マルチデッキ', value: '1〜8デッキ選択可、ジョーカー2枚の有無を切り替え可能' },
      { label: '配札操作', value: '1枚ドローおよび 2 / 5 / 7 枚ハンドのワンクリック配札' },
      { label: '残数トラッキング', value: '♠ ♥ ♦ ♣ 各スートの残り枚数と既出カードをリアルタイム表示' },
      { label: 'シャッフル', value: 'CSPRNG Fisher-Yates シャッフルとカード効果音を搭載' },
    ],
  },
}

export default guide
