import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive SVG spin-the-wheel decision maker supporting custom labels, weighted odds, auto-remove winners, fullscreen presentation mode, and synthesized peg click audio.',
    specs: [
      { label: 'Weighted Slices', value: 'Append ":weight" (e.g. Pizza:3) to adjust slice probability proportionally' },
      { label: 'Elimination', value: 'Remove winners automatically or on demand for multi-round raffles' },
      { label: 'Presentation', value: 'One-click fullscreen wheel stage ideal for classrooms, meetings & streams' },
      { label: 'Audio', value: 'Offline Web Audio peg clicks synced to slice crossings + win fanfare' },
    ],
    note: 'Press Space or click the center GO hub to spin.',
  },
  'zh-CN': {
    summary:
      '高颜值 SVG 互动大转盘，支持自由编辑选项与「:权重」加权、抽中后自动移除、全屏投屏演示、内置「今天吃什么」等预设与真实转盘咔哒音效。',
    specs: [
      { label: '权重配置', value: '在选项后加「:权重」（如 火锅:3）即可按比例增大扇区与概率' },
      { label: '不放回模式', value: '可开启抽中后自动移出转盘，适合多轮课堂点名与聚会抽奖' },
      { label: '全屏演示', value: '一键全屏放大转盘画面，适配投屏、直播与团队会议' },
      { label: '本地音效', value: '随指针划过扇区实时合成咔哒声与中奖提示音' },
    ],
    note: '点击转盘中心 GO 按钮或按空格键即可转动。',
  },
  ja: {
    summary:
      '項目・重み付けの自由編集、当選項目の自動除外、全画面表示、プリセット、回転クリック音を備えた SVG 抽選ルーレットです。',
    specs: [
      { label: '重み付け対応', value: '「:重み」（例: ラーメン:3）で角度と当選率を比例調整' },
      { label: '重複なし抽選', value: '当選後に自動で項目を除外でき、順番決めや連続抽選に最適' },
      { label: '全画面モード', value: '会議・授業・配信の画面共有で見やすいフルスクリーン対応' },
      { label: '効果音', value: '境界通過に同期したクリック音とファンファーレをローカル合成' },
    ],
    note: '中央の GO ボタンまたは Space キーで回転を開始します。',
  },
}

export default guide
