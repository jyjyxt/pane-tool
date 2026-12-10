import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Two-player digital chess and Go tournament clock running offline with large tap pads, Fischer increment, Simple Delay, Japanese Byo-yomi periods, asymmetric handicap times, move counters, keyboard controls, and synthesized Web Audio click feedback.',
    specs: [
      {
        label: '3 Pro Timing Modes',
        value: 'Supports Fischer increment (+sec/move), Simple Delay grace periods, and Japanese Byo-yomi (main time + N periods)',
      },
      {
        label: 'Tournament Presets & Handicap',
        value: 'One-click Bullet, Blitz, Rapid, Delay, and Go Byo-yomi presets plus independent Player 1 / Player 2 base times',
      },
      {
        label: 'Large Touch Pads & Shortcuts',
        value: 'Full-card tap switches turns with Space/Enter support, P to pause, R to reset, and tenth-of-a-second low-time readout',
      },
      {
        label: 'Synthesized Audio Cues',
        value: 'Crisp local Web Audio clock clicks, Byo-yomi period beeps, and flag-fall alerts with mute toggle',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地国际象棋、围棋与桌游双人对战专业棋钟。提供大面积触控拍钟面板，完整支持菲舍尔加秒（Fischer）、延时保护（Delay）与日式读秒（Byo-yomi），支持双人不同让子时限、回合步数统计、键盘拍钟与 Web Audio 音效。',
    specs: [
      {
        label: '三大专业比赛计时制',
        value: '支持每步加秒（Fischer）、每步延时保护（Delay）与围棋日式读秒（保留时间 + N 次读秒）',
      },
      {
        label: '常用赛制与让子配置',
        value: '内置超快棋 Bullet、快棋 Blitz、慢棋 Rapid 与围棋读秒预设，支持黑白双方独立设定基础时间',
      },
      {
        label: '大屏触控与快捷键拍钟',
        value: '点击大面板或按 Space/Enter 拍钟换手，不足 20 秒自动切换至 0.1 秒精度倒计时',
      },
      {
        label: '本地合成拍钟音效',
        value: '通过浏览器 Web Audio 合成清脆拍钟声、读秒提醒音与超时蜂鸣，可随时一键静音',
      },
    ],
  },
  ja: {
    summary:
      'チェス・囲碁・将棋・ボードゲーム向けの完全ローカル対局時計。フィッシャー加算・シンプルディレイ・日本式秒読みの3方式、左右別ハンデ時間、手数カウント、キーボード切替、Web Audio クリック音に対応します。',
    specs: [
      {
        label: '3種類のプロ計測方式',
        value: 'フィッシャー加算、シンプルディレイ猶予、囲碁・将棋向け日本式秒読み（持ち時間＋回数）を搭載',
      },
      {
        label: 'プリセット＆ハンデ設定',
        value: 'Bullet / Blitz / Rapid / 秒読みプリセットに加え、先手・後手で異なる持ち時間を設定可能',
      },
      {
        label: '大型タップ面＆ショートカット',
        value: 'Space / Enter で手番切替、P で一時停止、R でリセット。残り20秒未満は0.1秒単位表示に自動切替',
      },
      {
        label: '合成クロック音＆通知',
        value: 'Web Audio による軽快なクリック音・秒読み移行音・切れ負け警告音をミュート切替付きで搭載',
      },
    ],
  },
}

export default guide
