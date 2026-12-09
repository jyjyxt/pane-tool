import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Bidirectional ITU International Morse code translator with a local Web Audio CW tone oscillator, synchronized optical signal lamp, adjustable WPM & pitch, and 16-bit PCM WAV audio export.',
    specs: [
      {
        label: 'Bidirectional Translation',
        value: 'Convert A-Z, 0-9, and standard punctuation between plain text and ASCII (. -) or typographic (· −) Morse',
      },
      {
        label: 'Web Audio CW Playback',
        value: 'Smooth click-free sine-wave oscillator with adjustable 5–35 WPM speed and 350–1000 Hz pitch',
      },
      {
        label: 'Live Lamp & Token Sync',
        value: 'Flashes the optical signal indicator and highlights each Morse symbol in real time during playback',
      },
      {
        label: 'Offline WAV Audio Export',
        value: 'Synthesizes a downloadable 22.05 kHz 16-bit mono .wav audio file directly inside your browser',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地运行的 ITU 国际摩斯电码双向编解码器，内置 Web Audio CW 正弦波蜂鸣发报器、同步光学信号灯、实时逐字符高亮以及浏览器本地 16-bit WAV 音频文件导出。',
    specs: [
      {
        label: '文本与摩斯双向互译',
        value: '完整支持英文字母、数字与 ITU 标点，兼容 . - 与印刷体 · − 符号互转',
      },
      {
        label: '平滑 CW 音频发报',
        value: '采用包络防爆音正弦波合成，自由调节 5–35 WPM 发报速率与 350–1000 Hz 音调频率',
      },
      {
        label: '信号灯与符号同步高亮',
        value: '播放时同步闪烁光学信号灯并追踪高亮当前正在播报的摩斯电码分组',
      },
      {
        label: '离线合成 WAV 下载',
        value: '无需联网即可在本地直接生成 16-bit PCM 单声道 .wav 摩斯电码音频文件',
      },
    ],
  },
  ja: {
    summary:
      'ITU 国際モールス符号の双方向変換ツール。Web Audio API による滑らかな CW ビープ再生、光学シグナルランプ同期、WPM・周波数調整、16-bit WAV 音声ファイルのローカル書き出しに対応。',
    specs: [
      {
        label: '双方向テキスト・符号変換',
        value: '英数字・主要記号を標準 (. -) および見やすい (· −) 表記でリアルタイム相互変換',
      },
      {
        label: 'CW 正弦波オシレーター',
        value: '5〜35 WPM の速度と 350〜1000 Hz のピッチを調整してクリックノイズなしで音声再生',
      },
      {
        label: 'ランプ＆トークン同期表示',
        value: '再生中の短点・長点に合わせてシグナルランプが点滅し該当符号をハイライト表示',
      },
      {
        label: 'ブラウザ完結の WAV 書き出し',
        value: '外部サーバー不要で 16-bit モノラル .wav オーディオファイルを即座に生成・保存',
      },
    ],
  },
}

export default guide
