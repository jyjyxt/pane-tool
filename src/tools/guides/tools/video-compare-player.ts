import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Compare two local videos frame-by-frame in your browser with synchronized playback, draggable Split Curtain wipe, Side-by-Side view, and real-time Pixel Diff Heatmap with PSNR and MAE metrics — zero uploads required.',
    specs: [
      {
        label: 'Three Visual Inspection Modes',
        value: 'Switch seamlessly between interactive Split Curtain wipe, Side-by-Side sync, and amplified thermal Pixel Diff Heatmap',
      },
      {
        label: 'Frame Stepper & Time Offset Trim',
        value: 'Step forward or backward by 1 frame at 24/25/30/60 FPS, adjust playback rate (0.25×–2×), and align clips with millisecond B-track offset',
      },
      {
        label: 'Live PSNR & Pixel Delta Readout',
        value: 'Computes real-time frame PSNR (dB), Mean Absolute Error (MAE), changed pixel ratio, and file size delta for compression QA',
      },
      {
        label: 'Built-in Demo & PNG Snapshot Export',
        value: 'Includes an instant live synthetic A/B demo clip and one-click high-resolution PNG frame comparison export',
      },
    ],
  },
  'zh-CN': {
    summary:
      '免上传的浏览器本地视频同步对比工坊。适合对比视频压缩前后画质、调色前后效果或剪辑版本差异，支持拉帘分屏、左右并排与像素差异热图，并提供逐帧步进、毫秒级音画偏移微调与实时 PSNR 指标。',
    specs: [
      {
        label: '三种可视化对比模式',
        value: '支持鼠标拖拽拉帘分屏、左右双画面同步并排，以及可调放大倍率的像素差异热力图',
      },
      {
        label: '逐帧步进与 B 轨毫秒偏移',
        value: '支持 24/25/30/60 FPS 逐帧前后步进、0.25×–2× 倍速回放，以及 -2000ms 至 +2000ms 的视频 B 同步微调',
      },
      {
        label: '实时画质定量读数',
        value: '实时计算当前帧 PSNR (dB)、平均像素绝对误差 (MAE)、差异像素占比及两段视频体积变化百分比',
      },
      {
        label: '内置演示模式与 PNG 截图导出',
        value: '打开即内置实时合成 A/B 演示画面便于体验，随时一键导出当前对比帧为高清 PNG 图片',
      },
    ],
  },
  ja: {
    summary:
      '2 本のローカル動画をブラウザ内で同期再生しながらフレーム単位で比較。スプリットカーテン、左右並列、リアルタイム差分ヒートマップ（PSNR・MAE 計測付き）に対応し、ファイル送信は一切不要です。',
    specs: [
      {
        label: '3 種のビジュアル比較モード',
        value: 'ドラッグ可能なスプリット比較、左右並列同期、倍率調整付きのピクセル差分ヒートマップを瞬時に切替',
      },
      {
        label: '1 フレームコマ送り＆オフセット調整',
        value: '24/25/30/60 FPS 基準の前後コマ送り、0.25×〜2× 変速再生、動画 B のミリ秒同期補正に対応',
      },
      {
        label: 'リアルタイム PSNR・画質指標',
        value: '各フレームの PSNR (dB)・平均絶対誤差 (MAE)・変化ピクセル率・ファイル容量比をライブ表示',
      },
      {
        label: '内蔵デモ＆比較 PNG 書き出し',
        value: '動画を用意せず試せる内蔵 A/B デモと、現在フレームのワンクリック PNG スナップショット保存を搭載',
      },
    ],
  },
}

export default guide
