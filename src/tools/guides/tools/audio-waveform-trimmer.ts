import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visualize, trim, fade, normalize, and cut local audio or video soundtracks directly in your browser using the Web Audio API — with draggable waveform handles, loop preview, middle-cut mode, and lossless 16-bit WAV export.',
    specs: [
      {
        label: 'Interactive Waveform & Draggable Handles',
        value: 'Inspect peaks on a responsive canvas, drag start/end handles with sub-second precision, and audition selections in a live loop',
      },
      {
        label: 'Keep Selection or Cut Middle Out',
        value: 'Extract just the highlighted clip for ringtones/podcasts, or invert the selection to delete an unwanted middle section and splice the rest',
      },
      {
        label: 'Fade-In, Fade-Out & Peak Normalization',
        value: 'Apply linear fade envelopes, adjust dB gain (-18 to +12 dB), and normalize peaks to -0.2 dBFS before export',
      },
      {
        label: 'Audio & Video Input to Lossless WAV',
        value: 'Decodes MP3, WAV, M4A, OGG, and MP4 audio tracks natively via Web Audio API and encodes clean 16-bit PCM WAV offline',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地交互式音频波形剪辑工具：拖入 MP3/WAV/M4A/OGG 或视频文件，拖动波形手柄精准截取片段或反向剪除中段，支持淡入淡出、增益与峰值归一化，实时循环试听并无损导出 16-bit WAV。',
    specs: [
      {
        label: '交互式波形与首尾手柄拖拽',
        value: '实时绘制音轨振幅波形，拖动左右手柄或输入精确秒数定位剪辑区间，支持选区循环试听',
      },
      {
        label: '保留片段与中段剪除双模式',
        value: '既可截取精华片段制作铃声与素材，也可一键切换反向剪除模式，删去中间口误并无缝拼接前后段',
      },
      {
        label: '淡入淡出包络与音量归一化',
        value: '自由配置淡入/淡出秒数、-18dB~+12dB 增益调节以及 -0.2 dBFS 峰值响度归一化',
      },
      {
        label: '原生 Web Audio 零上传导出',
        value: '无需下载重型插件，直接解码音视频音轨并在浏览器内编码输出标准 16-bit PCM WAV',
      },
    ],
  },
  ja: {
    summary:
      'Web Audio API を使って音声・動画のオーディオトラックを波形表示＆トリミング。ハンドル操作、ループ試聴、フェードイン／アウト、ノーマライズ、中抜きカットに対応し無圧縮 16-bit WAV をローカル書き出し。',
    specs: [
      {
        label: 'インタラクティブ波形＆ループ再生',
        value: 'ピーク波形上で開始・終了ハンドルをドラッグ調整し、選択区間をリアルタイムにループ試聴',
      },
      {
        label: '抽出モード＆中抜き削除モード',
        value: '着信音や抜粋クリップの切り出しだけでなく、不要な中央区間をカットして前後を結合可能',
      },
      {
        label: 'フェード＆ピークノーマライズ',
        value: 'フェードイン／アウト秒数、ゲイン調整（-18〜+12 dB）、-0.2 dBFS ピーク正規化に対応',
      },
      {
        label: '完全オフライン 16-bit WAV 出力',
        value: 'MP3 / WAV / M4A / OGG / MP4 の音声をブラウザ内で直接処理し、ファイル送信ゼロで保存',
      },
    ],
  },
}

export default guide
