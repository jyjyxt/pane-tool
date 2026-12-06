import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Browser-native Pomodoro focus workspace with customizable work/break intervals, synthesized local ambient noise, per-task session tracking, and daily focus statistics.',
    specs: [
      { label: 'Cycles', value: 'Custom Focus, Short Break, Long Break & cycle count' },
      { label: 'Ambient Audio', value: 'Local Web Audio Brown Noise, Gentle Rain & Soft Wind' },
      { label: 'Task Queue', value: 'Bind an active task to count completed pomodoros locally' },
      { label: 'Persistence', value: 'Tasks & daily focus totals saved privately in localStorage' },
    ],
    note: 'Ambient sound is synthesized locally in Web Audio API with zero external audio downloads.',
  },
  'zh-CN': {
    summary:
      '纯本地番茄工作法专注台，集成自定义专注/短休/长休周期、本地合成白噪音、任务清单番茄计数与今日专注时长统计。',
    specs: [
      { label: '专注周期', value: '自由设定专注、短休、长休时长与长休触发轮次' },
      { label: '本地白噪音', value: '内置布朗噪音、细雨与微风，专注运行时自动柔和播放' },
      { label: '任务绑定', value: '选中当前待办任务，完成后自动累计该任务的番茄数' },
      { label: '本地记录', value: '今日专注次数、分钟数与任务列表自动保存在本地浏览器' },
    ],
    note: '所有白噪音与提示音均由 Web Audio API 实时合成，零外链音频，离线可用。',
  },
  ja: {
    summary:
      '集中・休憩サイクル管理、ローカル生成の環境音、タスク別ポモドーロ記録、本日の集中統計を一体化したブラウザ完結型ポモドーロタイマーです。',
    specs: [
      { label: 'サイクル設定', value: '集中・小休憩・長休憩の時間と間隔を自由にカスタマイズ' },
      { label: '環境音', value: 'ブラウンノイズ・雨音・風の音を Web Audio でローカル生成' },
      { label: 'タスク管理', value: '選択中タスクごとに完了したポモドーロ数を自動カウント' },
      { label: 'ローカル保存', value: 'タスクと本日の集中時間はブラウザ内に安全に保存' },
    ],
    note: '環境音は外部音声ファイルを読み込まずブラウザ内で合成されるため、オフラインでも動作します。',
  },
}

export default guide
