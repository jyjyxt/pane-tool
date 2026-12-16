import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Precision SMPTE timecode converter, drop-frame calculator, and edit-sequence runtime sequencer. Convert between HH:MM:SS:FF, frame counts, real-time wall-clock seconds, and 44.1/48/96 kHz audio samples across 23.976, 24, 25, 29.97 DF/NDF, 30, 50, 59.94 DF/NDF, and 60 fps.',
    specs: [
      {
        label: 'Accurate Drop-Frame & Non-Drop Math',
        value: 'Implements exact SMPTE 29.97 DF and 59.94 DF frame-label skipping (every minute except multiples of 10) alongside NDF integer timebases',
      },
      {
        label: 'Timecode ↔ Frames ↔ Wall-Clock ↔ Audio',
        value: 'Edit any field to live-sync normalized SMPTE timecode, exact frame count, real-time duration, and 44.1/48/96 kHz sample count',
      },
      {
        label: 'Arithmetic & Cross-FPS Conform',
        value: 'Add, subtract, multiply, or divide timecodes and preview equivalent real-time durations conformed across 6 common broadcast/cinema rates',
      },
      {
        label: 'Multi-Clip Timeline Sequencer',
        value: 'Build a ripple clip list with automatic Rec IN / Rec OUT timecodes, total sequence runtime, and Markdown/CSV marker export',
      },
    ],
  },
  'zh-CN': {
    summary:
      '专业 SMPTE 时间码换算、丢帧计算器与剪辑时间线时长汇总工具：支持 23.976、24、25、29.97 丢帧/不丢帧、30、50、59.94 丢帧/不丢帧与 60 fps 下的时间码、总帧数、实际秒数与 44.1/48/96 kHz 音频采样点实时互转，内置时间码四则运算、跨帧率转制对照及多片段出入点导出。',
    specs: [
      {
        label: '精准丢帧 (DF) 与不丢帧 (NDF) 算法',
        value: '严格遵循 SMPTE 29.97 DF / 59.94 DF 逢非 10 分钟跳过 00/01 帧标签规则，确保广播级时长零误差',
      },
      {
        label: '时间码 / 帧数 / 挂钟秒 / 音频采样联动',
        value: '修改任意一项即可同步换算规范化时间码、精确总帧数、实际播放秒数及 44.1/48/96 kHz 音频采样点',
      },
      {
        label: '时间码四则运算与跨帧率转制',
        value: '支持时间码加减与倍速缩放，并同屏预览相同实际时长在 6 种影视与网络常用帧率下的对应时间码',
      },
      {
        label: '多片段串联时间线与 CSV 导出',
        value: '批量录入镜头片段自动串联计算每段 Rec IN / Rec OUT 与总片长，一键导出 CSV 或复制 Markdown 表',
      },
    ],
  },
  ja: {
    summary:
      '映像編集・放送・字幕制作向け SMPTE タイムコード計算機。23.976 / 24 / 25 / 29.97 DF・NDF / 30 / 50 / 59.94 DF・NDF / 60 fps に対応し、タイムコード・フレーム数・実時間・音声サンプル数の相互変換、四則演算、クロスフレームレート変換、連続クリップ尺集計をローカル実行します。',
    specs: [
      {
        label: '厳密なドロップフレーム (DF) 計算',
        value: '29.97 DF・59.94 DF における10の倍数分以外の毎分フレーム番号スキップを SMPTE 準拠で正確に処理',
      },
      {
        label: 'タイムコード／フレーム／実時間／サンプル連動',
        value: 'いずれかを編集するだけで正規化タイムコード、フレーム数、実再生秒、44.1/48/96 kHz 音声サンプルを即時同期',
      },
      {
        label: '加減乗除＆クロス FPS コンフォーム',
        value: 'タイムコード同士の加減算や倍速スケーリングに加え、同一実時間での主要6フレームレート比較表を表示',
      },
      {
        label: '連続クリップ尺リスト＆CSV 出力',
        value: '複数セグメントの Rec IN / Rec OUT と総ランタイムを自動積み上げ計算し、Markdown／CSV で書き出し可能',
      },
    ],
  },
}

export default guide
