import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Programmable HIIT, Tabata, EMOM, and breathing interval timer with warmup, multi-set recovery, 3-2-1 audio countdown cues, and gym-friendly fullscreen display.',
    specs: [
      { label: 'Presets', value: 'Tabata (20/10), HIIT (40/20), EMOM, Stretch, Breathing & Circuit' },
      { label: 'Structure', value: 'Configurable warmup, work, rest, rounds, sets & set recovery' },
      { label: 'Audio Cues', value: '3-2-1 warning ticks plus distinct Go, Rest & Finish tones' },
      { label: 'Display', value: 'Color-coded phase stage with Wake Lock fullscreen mode' },
    ],
  },
  'zh-CN': {
    summary:
      '可编排的 HIIT、Tabata、EMOM 与呼吸节律间歇计时器，支持热身、多组循环、组间恢复、3-2-1 滴声预告以及健身房友好的全屏大字显示。',
    specs: [
      { label: '内置模板', value: 'Tabata（20/10）、HIIT（40/20）、EMOM、拉伸、呼吸与循环训练' },
      { label: '自由编排', value: '独立设定热身、训练、间歇休息、每组轮次、总组数与组间休息' },
      { label: '音频提示', value: '切换前 3-2-1 倒数滴声，配合不同音调区分发力、休息与结束' },
      { label: '全屏显示', value: '阶段高亮配色 + 防熄屏全屏，远距离清晰可见' },
    ],
  },
  ja: {
    summary:
      'タバタ・HIIT・EMOM・呼吸法プリセットを内蔵したインターバルタイマー。ウォームアップや複数セット構成、3-2-1 ビープ音、全画面表示に対応します。',
    specs: [
      { label: 'プリセット', value: 'タバタ・HIIT・EMOM・ストレッチ・呼吸法・3セットサーキット' },
      { label: '詳細構成', value: 'ウォームアップ・ワーク・レスト・ラウンド・セット間休憩を設定可能' },
      { label: '音声合図', value: '切替前 3-2-1 カウント音と開始／休憩／完了の専用チャイム' },
      { label: '大画面表示', value: 'フェーズ色分けとスリープ防止付きフルスクリーンモード' },
    ],
  },
}

export default guide
