import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Test every key on your mechanical or laptop keyboard locally — visualize pressed & tested keys on an interactive ANSI matrix, measure Peak NKRO simultaneous rollover, and catch mechanical switch chatter (double-triggering under 45ms).',
    specs: [
      {
        label: 'Visual ANSI Keyboard Matrix',
        value: 'Highlights currently held keys, tested keys, and chattering switches in real time across 75%/TKL layout rows',
      },
      {
        label: 'Peak NKRO Rollover Measurement',
        value: 'Counts simultaneous keys held down to verify whether your keyboard supports 2KRO, 6KRO, or full N-Key Rollover',
      },
      {
        label: 'Mechanical Switch Chatter Detector',
        value: 'Measures exact millisecond gaps between repeated presses on the same key and flags double-triggers below your threshold',
      },
      {
        label: 'Key Capture & Click Audio Feedback',
        value: 'Safely captures Tab, Space, Arrow, and F1–F12 keys during testing with optional Web Audio tactile click feedback',
      },
    ],
  },
  'zh-CN': {
    summary:
      '在线键盘按键、全键无冲（NKRO）与机械轴体连击（双击）检测仪：可视化 ANSI 键盘矩阵实时高亮按下与已测键位，测量历史最大同时按键数（6KRO / NKRO），自动抓捕毫秒级双击连击故障并记录事件日志。',
    specs: [
      {
        label: '可视化 ANSI 键盘实时矩阵',
        value: '区分显示「正在按下」「已测正常」与「疑似连击」三种状态，快速排查坏轴、失灵键位',
      },
      {
        label: '全键无冲 (NKRO) 峰值测试',
        value: '实时统计同时按下的物理按键总数与峰值，一秒验证键盘是 6 键无冲还是全键无冲',
      },
      {
        label: '机械轴体双击 / 连击抓捕',
        value: '精准记录同一物理键码两次触发的毫秒间隔，低于设定阈值（默认 45ms）立即标红告警',
      },
      {
        label: '功能键拦截与音效反馈',
        value: '支持测试期间安全拦截 Tab、空格、方向键与 F1–F12，并可选开启 Web Audio 轻脆按键音',
      },
    ],
  },
  ja: {
    summary:
      'メカニカルキーボードやノート PC の全キー反応、最大同時押し数（6KRO / NKRO）、スイッチのチャタリング（二度打ち）をブラウザ内で即診断できるリアルタイムキーボードテスターです。',
    specs: [
      {
        label: 'リアルタイム ANSI キーボードマトリクス',
        value: '現在押下中・確認済み・チャタリング検出キーを色分け表示し、反応不良キーを瞬時に発見',
      },
      {
        label: '最大同時押し（NKRO）計測',
        value: '同時に認識されたキー数のピークを記録し、6KRO かフル NKRO かを簡単に確認',
      },
      {
        label: 'ミリ秒単位のチャタリング監視',
        value: '同一物理キーの再入力間隔を計測し、設定閾値（既定 45ms）未満の異常を自動警告',
      },
      {
        label: '特殊キー抑制＆クリック音オプション',
        value: 'テスト中の Tab・Space・矢印・Fn キー誤動作を防ぎ、Web Audio クリック音も切替可能',
      },
    ],
  },
}

export default guide
