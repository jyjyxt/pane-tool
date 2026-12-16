import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      '100% in-browser stereo/mono channel processor and vocal remover/isolator powered by Web Audio PCM DSP. Adjust Mid/Side stereo width, L/R gain, balance, swap, and phase invert; strip centered vocals with bass-retaining crossover or isolate lead vocals; inspect live L/R Peak/RMS and phase correlation meters; and export stereo, mono, or split L/R 16-bit WAV files.',
    specs: [
      {
        label: 'M/S Stereo Matrix & Phase Tools',
        value: '0%–200% Mid/Side stereo width, independent L/R ±12 dB gain trim, pan balance, L/R channel swap, and per-channel phase inversion',
      },
      {
        label: 'Vocal Remover & Center Isolator',
        value: 'Center-channel (L - R) karaoke vocal cancellation with 60–250 Hz bass retention crossover, plus adaptive center extraction with optional 120 Hz – 6.5 kHz vocal bandpass',
      },
      {
        label: 'A/B Bypass, Dual Waveform & Meters',
        value: 'Seekable L/R waveform Canvas, seamless live A/B bypass against original audio, live L/R Peak & RMS bars, stereo phase correlation (-1 to +1), and built-in 4s stereo demo',
      },
      {
        label: 'Local 16-Bit PCM WAV & Split Export',
        value: 'Download processed stereo/mono WAV or split Left-only and Right-only mono WAV tracks with zero server uploads',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 Web Audio PCM 立体声/单声道与人声消除/提取工作台：支持 M/S 声场宽度调节、左右增益与平衡、声道互换与反相；内置带低音保留分频点的人声消除与居中人声提取模式；提供可点击跳转的双声道波形、实时 A/B 对比、L/R 峰值/RMS 与相位相关表，以及处理后与 L/R 分轨 16-bit WAV 本地导出。',
    specs: [
      {
        label: 'M/S 声场矩阵与相位控制',
        value: '支持 0%–200% Mid/Side 立体声宽度、左右声道独立 ±12 dB 增益、声像平衡、L/R 互换及单声道反相',
      },
      {
        label: '人声消除与中置人声提取',
        value: '采用 L - R 抵消居中人声并支持 60–250 Hz 低音保留分频点；支持自适应侧声道抑制与 120 Hz – 6.5 kHz 人声带通滤波',
      },
      {
        label: 'A/B 实时对比、双波形与相位表',
        value: '支持可点击跳转的 L/R 双声道 Canvas 波形、无缝 A/B 原声旁通、实时 L/R 峰值/RMS 电平表、相位相关性 (-1 至 +1) 及内置 4 秒立体声试音',
      },
      {
        label: '本地无损 16-Bit WAV 与分轨导出',
        value: '纯浏览器客户端编码导出处理后立体声/单声道 WAV，以及独立左声道或右声道单声道 WAV，文件绝不上传',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ完結の Web Audio PCM ステレオ／モノラル処理＆ボーカル除去・抽出ツール。Mid/Side ステレオ幅・L/R ゲイン・パン・左右入替・位相反転から、低音保持クロスオーバー付きボーカル除去、センターボーカル抽出、A/B バイパス試聴、L/R メーター＆位相相関表示、L/R 分離 16-bit WAV 書き出しまでローカルで完結します。',
    specs: [
      {
        label: 'M/S ステレオマトリクス＆位相制御',
        value: '0%–200% の Mid/Side 幅調整、左右独立 ±12 dB ゲイン、パンバランス、L/R 入れ替え、各チャンネルの位相反転に対応',
      },
      {
        label: 'ボーカル除去＆センター抽出',
        value: '60–250 Hz 低音保持クロスオーバー付き L - R センター相殺と、120 Hz – 6.5 kHz 帯域通過オプション付きボーカル抽出を搭載',
      },
      {
        label: 'A/B 切替・デュアル波形＆メーター',
        value: 'シーク可能な L/R 波形 Canvas、再生中のシームレス A/B バイパス、L/R Peak/RMS メーター、位相相関 (-1〜+1)、4 秒内蔵ステレオデモを完備',
      },
      {
        label: 'ローカル 16-Bit PCM WAV＆L/R 分離書き出し',
        value: '処理済みステレオ／モノラル WAV に加え、左のみ・右のみのモノラル WAV をサーバー送信ゼロで書き出し可能',
      },
    ],
  },
}

export default guide
