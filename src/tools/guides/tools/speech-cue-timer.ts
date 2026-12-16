import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Stage-ready presentation and speech countdown timer featuring multi-segment run-of-show cues, automatic green/amber/red/overtime visual signals, fullscreen stage display, gentle Web Audio cue bells, and a script duration estimator.',
    specs: [
      {
        label: 'Traffic-Light Stage Display & Overtime',
        value: 'Transitions automatically from On Track (green) to Amber Warning, Red Wrap-Up, and pulsing +MM:SS Overtime with Fullscreen Stage Mode',
      },
      {
        label: 'Multi-Segment Run-of-Show Cue Sheet',
        value: 'Build custom timed agendas or load presets for 5m Lightning Talks, 10m Pitch Decks, 15m Standups, and 30m Keynotes, with Markdown export',
      },
      {
        label: 'Live Pacing Controls & Audio Cues',
        value: 'Jump between cues, nudge +1/-1 minute live without stopping, and trigger optional non-intrusive Web Audio warning chimes',
      },
      {
        label: 'Multilingual Script Time Estimator',
        value: 'Paste English or CJK speech drafts to calculate realistic speaking duration at slow, standard, or brisk WPM and add directly to the agenda',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向路演、技术分享、团队站会与辩论赛的舞台级演讲提词计时台。支持多环节分段 Cue 流程表、绿/黄/红/超时四态大屏变色预警、全屏模式、Web Audio 轻提示音以及中英混排讲稿口播时长估算。',
    specs: [
      {
        label: '四态交通灯预警与超时计时',
        value: '根据自定义预警阈值在正常（绿）、提醒（黄）、冲刺（红）与脉冲超时（+MM:SS）间自动切换，支持全屏大字舞台模式',
      },
      {
        label: '分段 Cue 流程表与场景预设',
        value: '内置 5 分钟闪电演讲、10 分钟路演、15 分钟站会与 30 分钟主题分享模板，支持一键复制 Markdown 流程表',
      },
      {
        label: '现场微调与柔和提示音',
        value: '计时中支持随时 ±1 分钟临场调时、上一/下一环节切换以及可静音的 Web Audio 提示钟声',
      },
      {
        label: '中英讲稿语速与用时测算',
        value: '粘贴讲稿即可按舒缓/标准/紧凑语速自动估算口播时长，并一键添加到演讲环节列表',
      },
    ],
  },
  ja: {
    summary:
      'LT・ピッチ・朝会・基調講演向けのステージ進行タイマー。複数セクションのキューシート管理、緑・黄・赤・超過の信号カラー表示、全画面モード、Web Audio 合図音、日英混在原稿の読み上げ時間試算を備えています。',
    specs: [
      {
        label: '信号カラー警告＆超過カウント',
        value: '残り秒数に応じて順調（緑）→注意（黄）→締め（赤）→点滅超過（+MM:SS）へ自動遷移し、全画面ステージ表示に対応',
      },
      {
        label: '複数枠キューシート＆テンプレート',
        value: '5分 LT・10分ピッチ・15分朝会・30分基調講演プリセットを内蔵し、Markdown 進行表としてコピー可能',
      },
      {
        label: 'ライブ調整＆控えめな合図音',
        value: '進行中の ±1 分調整、前後セクション移動、ミュート可能な Web Audio ベル通知を搭載',
      },
      {
        label: '日英原稿の発表時間見積もり',
        value: '台本テキストからゆっくり／標準／テンポ重視の所要時間を算出し、そのまま新セクションへ追加できます',
      },
    ],
  },
}

export default guide
