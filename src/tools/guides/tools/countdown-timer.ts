import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Drift-free online countdown timer supporting quick presets, multiple concurrent timers, offline Web Audio chimes, browser tab title sync, and Wake Lock fullscreen display.',
    specs: [
      { label: 'Multi-Timer', value: 'Run and manage multiple named timers in parallel' },
      { label: 'Accuracy', value: 'Wall-clock deadline math prevents background tab drift' },
      { label: 'Alerts', value: '5 synthesized Web Audio chimes + optional desktop notifications' },
      { label: 'Display', value: 'One-click fullscreen with Screen Wake Lock & keyboard shortcuts' },
    ],
    note: 'Press Space to start or pause, R to reset, and F to toggle fullscreen.',
  },
  'zh-CN': {
    summary:
      '高精度防漂移在线倒计时器，支持快捷预设、多组并行定时、离线 Web Audio 合成提示音、标签页标题同步与一键全屏防熄屏显示。',
    specs: [
      { label: '多组并行', value: '支持同时创建并运行多个带标签的独立倒计时' },
      { label: '时间精度', value: '基于系统截止时间戳计算，切后台不掉帧不漂移' },
      { label: '结束提醒', value: '内置 5 种本地合成提示音，可选开启桌面通知' },
      { label: '大屏模式', value: '一键全屏 + 防熄屏，适配会议、考试与演讲投屏' },
    ],
    note: '快捷键：空格开始/暂停，R 重置，F 一键全屏。',
  },
  ja: {
    summary:
      'プリセット、複数並列タイマー、ローカル合成アラーム音、タブ残り時間表示、全画面＆スリープ防止を備えた高精度カウントダウンタイマーです。',
    specs: [
      { label: '並列実行', value: '名前付きタイマーを複数同時に管理・カウント可能' },
      { label: '計測精度', value: '終了時刻ベースで計算しバックグラウンドでもズレない' },
      { label: '通知機能', value: '5種の Web Audio アラーム音＋デスクトップ通知対応' },
      { label: '表示モード', value: 'ワンクリック全画面表示・スリープ防止・ショートカット対応' },
    ],
    note: 'Space で開始/停止、R でリセット、F で全画面を切り替えられます。',
  },
}

export default guide
