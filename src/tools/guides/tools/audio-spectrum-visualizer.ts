import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Turn any local audio track, voice memo, or podcast clip into an animated spectrum visualizer video or cover card directly in your browser. Uses Web Audio FFT analysis, Canvas 2D rendering, and MediaRecorder WebM capture with zero server uploads.',
    specs: [
      {
        label: 'Four Real-Time Visualizer Modes',
        value: 'Switch between FFT Frequency Bars, Mirrored Spectrum, Circular Radial Pulse, and Retro Oscilloscope with adjustable bar count, gain sensitivity, and smoothing',
      },
      {
        label: 'Multi-Platform Aspect Presets',
        value: 'Export crisp audiograms sized for 16:9 (YouTube/Bilibili), 9:16 (Shorts/Reels), 1:1 (Podcast/Instagram), and 4:5 (Social cards) with 5 color themes',
      },
      {
        label: 'Cover Art, Title & Progress Overlays',
        value: 'Customize episode/track titles, optional square album artwork, live timecode readout, and animated playback progress bar',
      },
      {
        label: 'Local WebM Video & PNG Export',
        value: 'Capture synchronized canvas video + audio straight to WebM via MediaRecorder, grab PNG stills anytime, or test instantly with the built-in synth demo beat',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地音频频谱可视化与波形视频工坊，将播客片段、音乐 Demo 或语音备忘录快速制作成高颜值动态频谱视频与 PNG 封面卡片。基于 Web Audio FFT 实时分析与 MediaRecorder 本地录制，音频文件绝不上传服务器。',
    specs: [
      {
        label: '四种实时频谱视觉模式',
        value: '内置 FFT 跃动柱状、对称镜像频谱、圆形放射脉冲环与复古荧光示波器，支持自定义柱数、灵敏度与阻尼平滑度',
      },
      {
        label: '主流平台画幅与五套配色',
        value: '一键切换 16:9（B站/YouTube）、9:16（抖音/Shorts）、1:1（播客）与 4:5（小红书）尺寸，搭配 5 套渐变视觉主题',
      },
      {
        label: '封面图、标题与进度条叠加',
        value: '自由编辑主副标题、上传专辑封面图，并可开关底部实时时间码与播放进度条',
      },
      {
        label: '本地 WebM 录制与示例节拍',
        value: '直接合并画布画面与音频流导出 WebM 视频或 PNG 静态封面；内置 Web Audio 合成节拍支持零素材一键试玩',
      },
    ],
  },
  ja: {
    summary:
      'ローカルの音声ファイルやポッドキャスト断片を、ブラウザ内で美しいスペクトラム動画や PNG ジャケット画像へ変換できるオーディオグラム制作スタジオ。Web Audio FFT と MediaRecorder を用い、音声を一切アップロードせずに完結します。',
    specs: [
      {
        label: '4 種類のリアルタイム波形スタイル',
        value: 'FFT 周波数バー、ミラー波形、円形ラジアルパルス、レトロオシロスコープに対応し、本数・感度・スムージングを自在に調整可能',
      },
      {
        label: 'SNS 向けアスペクト比＆カラーテーマ',
        value: '16:9（YouTube）、9:16（Shorts/Reels）、1:1（ポッドキャスト）、4:5 に対応し、5 種類のグラデーションテーマを瞬時に切替',
      },
      {
        label: 'ジャケット画像＆タイムコード合成',
        value: 'タイトル・サブタイトル・任意のカバー画像・再生進捗バー・タイムコードをキャンバス上へ綺麗にレイアウト',
      },
      {
        label: 'WebM 動画録画＆デモビート内蔵',
        value: '映像と音声を同期したまま WebM 動画や PNG 静止画として保存可能。内蔵シンセビートで音声なしでも即テストできます',
      },
    ],
  },
}

export default guide
