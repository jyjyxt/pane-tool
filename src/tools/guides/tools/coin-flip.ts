import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Fair 50/50 online coin flipper powered by Web Crypto CSPRNG, featuring custom side labels, single animated tosses, up to 1,000× batch simulations, and streak tracking.',
    specs: [
      { label: 'Fairness', value: 'Unbiased 50/50 cryptographically uniform boolean sampling' },
      { label: 'Custom Faces', value: 'Rename Heads / Tails to Yes / No or any custom pair' },
      { label: 'Batch Toss', value: 'Run 10×, 50×, 100×, or 1,000× tosses instantly to verify law of large numbers' },
      { label: 'Statistics', value: 'Live percentage bar, best streak counter, and recent sequence log' },
    ],
    note: 'Click the coin directly or press Space to flip.',
  },
  'zh-CN': {
    summary:
      '基于 Web Crypto 真随机的公平 50/50 抛硬币工具，支持自定义两面文案、翻转动画、一键连抛 10/50/100/1000 次模拟以及实时概率与连胜统计。',
    specs: [
      { label: '随机精度', value: '密码学级 50/50 均匀采样，结果无偏移' },
      { label: '自定义两面', value: '可随时修改正反面文字，内置「是/否」「去/不去」等快捷预设' },
      { label: '批量模拟', value: '支持一键连续抛掷最高 1,000 次，直观观察大数定律收敛' },
      { label: '数据面板', value: '实时比例条、最长连胜次数与最近抛掷序列一览' },
    ],
    note: '直接点击硬币或按空格键即可抛掷。',
  },
  ja: {
    summary:
      'Web Crypto CSPRNG による公正な 50/50 コイントスツール。表裏ラベルの編集、アニメーション付き単発トス、最大 1,000 回の一括検証、連続記録の集計に対応します。',
    specs: [
      { label: '公正性', value: '暗号論的乱数による完全 50/50 サンプリング' },
      { label: 'カスタム表示', value: '表・裏を YES / NO など好きな文言へ自由に変更可能' },
      { label: '一括トス', value: '10 / 50 / 100 / 1,000 回を一瞬で実行して大数の法則を確認' },
      { label: '統計表示', value: '出現比率バー、最大連続回数、直近の履歴チップを表示' },
    ],
    note: 'コインをクリックするか Space キーで即座にトスできます。',
  },
}

export default guide
