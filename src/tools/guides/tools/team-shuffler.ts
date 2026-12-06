import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Unbiased Fisher-Yates team generator, list shuffler, and Secret Santa derangement pairer for classrooms, workshops, hackathons, and gift exchanges.',
    specs: [
      { label: 'Team Modes', value: 'Split into N balanced teams or group by max M members per team' },
      { label: 'Order Shuffle', value: 'Generate unbiased presentation or turn orders with numbered output' },
      { label: 'Secret Santa', value: 'Single-cycle derangement guarantees nobody draws themselves' },
      { label: 'Utilities', value: 'One-click duplicate removal and plain-text copy for chat apps' },
    ],
  },
  'zh-CN': {
    summary:
      '采用 Fisher-Yates 真随机算法的分组与打乱工具，支持按组数或每组人数均衡分队、出场顺序洗牌以及不自配的秘密圣诞老人循环配对。',
    specs: [
      { label: '灵活分组', value: '支持指定总组数（分 N 组）或指定每组人数（每组 M 人）' },
      { label: '顺序打乱', value: '快速生成演讲、站会或比赛的随机出场序号列表' },
      { label: '循环配对', value: '单环错排算法保证交换礼物时绝不会抽到自己' },
      { label: '便捷整理', value: '内置名单一键去重，分配结果可直接复制到群聊' },
    ],
  },
  ja: {
    summary:
      'Fisher-Yates 法による均等チーム分け・順番シャッフル・シークレットサンタのペア生成ツール。ワークショップやイベント進行に最適です。',
    specs: [
      { label: 'チーム分割', value: 'チーム数指定（N チーム）または人数指定（1チーム M 人）に対応' },
      { label: '順番決定', value: '発表順や進行順を偏りなくシャッフルして番号付き出力' },
      { label: 'ペア作成', value: '単一サイクル完全順列で自分自身が当たるのを確実に防止' },
      { label: '編集補助', value: '重複名のワンクリック除去とチャット向けテキストコピー' },
    ],
  },
}

export default guide
