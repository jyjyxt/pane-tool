import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'All-in-one local Web Audio tempo and pitch workbench. Drop MP3/WAV/OGG/M4A files to detect BPM, beat grid, and Peak/RMS loudness, measure live BPM via Spacebar tap tempo with DAW delay/LFO sync tables, or tune instruments with a real-time chromatic microphone tuner.',
    specs: [
      {
        label: 'Local Audio File BPM & Beat Grid',
        value: 'Decodes audio in-browser via AudioContext, runs onset autocorrelation for primary/half/double BPM, and draws waveform beat markers',
      },
      {
        label: 'Tap Tempo & DAW Delay Table',
        value: 'Measure tempo via Spacebar or click taps and auto-compute straight, dotted, and triplet ms delays plus LFO Hz from 1/1 to 1/32',
      },
      {
        label: 'Live Chromatic Microphone Tuner',
        value: 'Real-time autocorrelation pitch detection displays musical note, frequency in Hz, and -50¢ to +50¢ deviation gauge',
      },
      {
        label: 'Calibration & Reference Strings',
        value: 'Switch A4 reference between 432/440/442/444 Hz and audition playable reference tones for Guitar, Ukulele, and Violin',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 Web Audio 音频测速与调音工作台：拖入 MP3/WAV/OGG/M4A 检测歌曲 BPM、节拍网格与 Peak/RMS 响度；支持空格键 Tap Tempo 手动打拍并自动换算 DAW 音符延迟毫秒与 LFO 频率；内置实时麦克风十二平均律调音器与乐器标准参考音。',
    specs: [
      {
        label: '本地音频 BPM 与节拍网格检测',
        value: '通过浏览器 AudioContext 本地解码，计算瞬态包络自相关输出主 BPM、半速/倍速候选、置信度与波形节拍线',
      },
      {
        label: 'Tap Tempo 打拍与 DAW 延迟表',
        value: '支持点击或空格键实时打拍测速，自动换算 1/1 至 1/32 标准、附点与三连音毫秒值及对应 LFO 赫兹',
      },
      {
        label: '实时麦克风十二平均律调音器',
        value: '基于自相关音高检测实时显示音名、赫兹与 ±50 音分偏差刻度条，无需上传任何音频数据',
      },
      {
        label: 'A4 基准校准与定弦参考音',
        value: '自由切换 432/440/442/444 Hz 基准音高，内置吉他、尤克里里、小提琴可试听标准定弦参考音',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ完結の Web Audio テンポ解析・調律ラボ。MP3/WAV/OGG/M4A から BPM・ビートグリッド・Peak/RMS 音量を検出し、Space タップテンポと DAW ディレイ／LFO 同期表、リアルタイムマイク音程チューナー＆楽器基準音再生を提供します。',
    specs: [
      {
        label: '音声ファイル BPM ＆ ビート解析',
        value: 'AudioContext で完全ローカルデコードし、オンセット自己相関から推定 BPM・ハーフ／ダブル候補・波形ビート線を描画',
      },
      {
        label: 'タップテンポ＆DAW ディレイ同期表',
        value: 'Space キーやボタンでテンポを計測し、1/1〜1/32 の通常・付点・3連符ミリ秒と LFO 周波数を自動算出',
      },
      {
        label: 'ライブ・クロマチックチューナー',
        value: 'マイク入力から音名・周波数 (Hz)・±50セント誤差メーターをリアルタイム表示',
      },
      {
        label: 'A4 基準ピッチ切替＆楽器基準音',
        value: '432/440/442/444 Hz 切替に対応し、ギター・ウクレレ・バイオリンの各弦基準音をワンクリック再生',
      },
    ],
  },
}

export default guide
