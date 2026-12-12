import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Practice with a drift-free Web Audio API lookahead metronome supporting 20–300 BPM, Tap Tempo, 8 time signatures (2/4 through 12/8), beat subdivisions, per-beat accent/mute customization, and 4 synthesized click timbres.',
    specs: [
      {
        label: 'AudioContext Lookahead Precision',
        value: 'Schedules clicks directly on the hardware audio clock so tempo stays rock-solid without JavaScript timer jitter',
      },
      {
        label: '20–300 BPM, Tap Tempo & Markings',
        value: 'Adjust tempo with slider, ±1/±5 nudges, 10 quick presets, Tap Tempo averaging, and classical Italian tempo markings',
      },
      {
        label: '8 Time Signatures & Subdivisions',
        value: 'Supports 2/4, 3/4, 4/4, 5/4, 6/8, 7/8, 9/8, and 12/8 with quarter, eighth, triplet, and sixteenth subdivisions',
      },
      {
        label: 'Interactive Accent Grid & 4 Timbres',
        value: 'Click any beat to toggle Accent / Normal / Mute, pick Woodblock, Digital, Rimshot, or Soft Pulse, and control via Space/T/↑↓',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 Web Audio API 硬件音频时钟前瞻调度的专业零漂移节拍器，支持 20–300 BPM、敲击测速（Tap Tempo）、8 种常见及复合拍号、四分/八分/三连音/十六分细分节奏、自定义重弱拍休止网格与 4 种合成音色。',
    specs: [
      {
        label: 'Web Audio 硬件时钟零漂移',
        value: '直接基于 `AudioContext.currentTime` 前瞻调度发声，彻底避免普通定时器卡顿与节拍偏移',
      },
      {
        label: '20–300 BPM 与敲击测速',
        value: '支持滑块、±1/±5 微调、常用速度预设、Tap Tempo 敲击测速，并实时显示意大利传统速度术语',
      },
      {
        label: '8 种拍号与 4 档细分节奏',
        value: '涵盖 2/4、3/4、4/4、5/4、6/8、7/8、9/8、12/8，支持四分音符、八分音符、三连音与十六分音符细分',
      },
      {
        label: '可视化重拍网格与快捷键',
        value: '点击拍位自由切换重拍/常规/静音，内置木鱼、经典电子、鼓边与柔和正弦 4 种音色，支持 Space/T/↑↓ 键盘操控',
      },
    ],
  },
  ja: {
    summary:
      'Web Audio API の高精度先読みスケジューリングによるズレのないプロ仕様メトロノーム。20〜300 BPM、タップテンポ、8種の拍子、音符分割（8分・3連符・16分）、拍ごとの強弱・ミュート設定と4種のクリック音色に対応します。',
    specs: [
      {
        label: 'AudioContext ベースの正確クロック',
        value: 'JavaScript タイマーのジッターを避け、ハードウェア音声クロック上で高精度にクリックを予約発音',
      },
      {
        label: '20〜300 BPM＆タップテンポ',
        value: 'スライダー・±1/±5 微調整・プリセット・タップテンポ平均計測に加えイタリア語の速度記号も表示',
      },
      {
        label: '8種の拍子＆リズム分割',
        value: '2/4・3/4・4/4・5/4・6/8・7/8・9/8・12/8 と 4分・8分・3連符・16分音符のサブディビジョンに対応',
      },
      {
        label: 'アクセント編集＆4音色・キーボード操作',
        value: '各拍クリックで強拍・通常・消音を切替可能。ウッドブロック等4音色と Space/T/↑↓ ショートカットに対応',
      },
    ],
  },
}

export default guide
