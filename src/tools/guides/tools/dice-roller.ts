import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'CSPRNG polyhedral dice roller supporting classic d6 pips, TRPG sets (d4–d100), compound formulas like 2d6+3 or 4d6kh3, advantage/disadvantage, audio, and roll statistics.',
    specs: [
      { label: 'Dice Types', value: 'd4, d6, d8, d10, d12, d20, d100 & custom sides up to d1000' },
      { label: 'Formula Parser', value: 'Supports 2d6+3, 4d6kh3 (keep high), 2d20kl1 (keep low), multi-term math' },
      { label: 'Fairness', value: 'Web Crypto CSPRNG with rejection sampling — zero modulo bias' },
      { label: 'Log & Audio', value: 'Session average/min/max stats, Nat 20/1 badges & synthesized roll sound' },
    ],
    note: 'Press Space anywhere outside an input to roll again immediately.',
  },
  'zh-CN': {
    summary:
      '基于密码学真随机的多面骰子工具，支持经典六面骰点数、TRPG 跑团多面骰（d4–d100）、2d6+3 / 4d6kh3 复合表达式、优势/劣势掷骰与历史统计。',
    specs: [
      { label: '支持骰面', value: 'd4、d6、d8、d10、d12、d20、d100 及最高 d1000 自定义面数' },
      { label: '公式解析', value: '支持 2d6+3、4d6kh3（取高 3）、2d20kl1（取低 1）与多项加减' },
      { label: '公平算法', value: 'Web Crypto CSPRNG + 拒绝采样，杜绝取模偏差' },
      { label: '记录音效', value: '实时统计均值/最值、标注大成功/大失败，内置本地掷骰音效' },
    ],
    note: '按空格键即可随时重新掷骰。',
  },
  ja: {
    summary:
      'Web Crypto CSPRNG 採用の多面体ダイスローラー。標準6面ダイスから TRPG 用 d4〜d100、2d6+3 や 4d6kh3 などの複合式、有利／不利判定、履歴統計まで対応します。',
    specs: [
      { label: '対応ダイス', value: 'd4 / d6 / d8 / d10 / d12 / d20 / d100 および最大 d1000' },
      { label: 'ダイス式', value: '2d6+3、4d6kh3（上位維持）、2d20kl1（下位維持）に対応' },
      { label: '乱数品質', value: 'Web Crypto CSPRNG＋棄却サンプリングで完全均等' },
      { label: '統計・音声', value: '平均・最大・最小の自動集計、クリティカル表示、合成効果音' },
    ],
    note: '入力欄の外で Space キーを押すと即座に再ロールできます。',
  },
}

export default guide
