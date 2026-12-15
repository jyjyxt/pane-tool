import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive Plinko pegboard picker and Galton Board binomial probability simulator powered by Web Crypto CSPRNG. Drop single or batch balls into 5–13 custom slots with live histogram bars, peg bounce sound effects, bias slider, and theoretical Pascal curve comparison.',
    specs: [
      {
        label: 'Animated Plinko & Galton Board',
        value: 'Configurable 4–12 peg rows (5–13 bottom slots) with smooth parabolic ball bounces and Web Audio peg ticks',
      },
      {
        label: 'Single Drop, Batch Drop & +100 Instant Sim',
        value: 'Drop 1 ball for party decisions, 10 balls simultaneously, or simulate +100 trials instantly to watch the bell curve emerge',
      },
      {
        label: 'Empirical vs Theoretical Binomial Table',
        value: 'Compares real-time hit percentages against exact Binomial C(n,k) p^k (1-p)^(n-k) odds with adjustable left/right bias',
      },
      {
        label: 'Custom Slot Labels & Export',
        value: 'Edit slot labels line-by-line for prizes, lunch picks, or classroom prompts and export results as Markdown or CSV',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 Web Crypto 加密随机数的交互式 Plinko 弹珠抽奖板与高尔顿二项分布实验室：支持 4–12 层钉板（5–13 个自定义槽位）、单球/连投/+100 瞬时模拟、弹跳音效及实测频次与理论二项分布实时对比。',
    specs: [
      {
        label: '动态 Plinko 弹珠钉板与音效',
        value: '自由配置 4–12 层钉子（5–13 个落槽），呈现流畅抛物线弹跳动画与 Web Audio 撞击音效',
      },
      {
        label: '单球决策与 +100 高速概率模拟',
        value: '既可单球用于聚会/午饭随机决策，也可一键连投 10 球或瞬时模拟 +100 次观察正态钟形曲线收敛',
      },
      {
        label: '实测占比 vs 理论二项分布对照',
        value: '支持调节左右弹跳偏向概率 p，实时对比每个槽位的实测命中率与帕斯卡三角理论概率',
      },
      {
        label: '自定义槽位与结果导出',
        value: '内置奖池、午餐、高尔顿板与派对惩罚模板，支持导出 Markdown 表格与 CSV 数据',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto 乱数で動くインタラクティブ Plinko 抽選ボード＆ゴルトンボード二項分布シミュレーター。4〜12 段のピン配列、1球/10球ドロップ、+100 高速試行、バイアス調整、理論二項分布とのリアルタイム比較に対応します。',
    specs: [
      {
        label: 'アニメーション Plinko ピンボード',
        value: '4〜12 段（5〜13 スロット）を自在に設定でき、滑らかな跳ね返り描画と Web Audio 効果音を搭載',
      },
      {
        label: '1球抽選から +100 高速シミュレーション',
        value: '1球・10球の連続ドロップに加え、+100 回瞬時試行で正規分布（釣鐘型）の収束を視覚体験',
      },
      {
        label: '実測値 vs 理論二項分布のリアルタイム比較',
        value: '左右分岐確率 p を調整しながら、各スロットの実測割合と二項分布の理論確率を表で比較',
      },
      {
        label: 'カスタムスロット編集＆結果エクスポート',
        value: '景品・ランチ決め・お題プリセットを収録し、集計表を Markdown / CSV で書き出し可能',
      },
    ],
  },
}

export default guide
