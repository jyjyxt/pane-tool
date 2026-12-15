import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Record microphone audio directly in your browser into lossless 16-bit PCM WAV with real-time FFT spectrum and oscilloscope visualizers, dBFS VU clipping meter, pause/resume, live timestamp markers, noise suppression toggles, and a session takes library.',
    specs: [
      {
        label: 'Zero-Upload PCM WAV Recording',
        value: 'Captures audio samples locally via Web Audio API and encodes universal 16-bit PCM .wav files with zero server transmission',
      },
      {
        label: 'Live FFT Spectrum, Oscilloscope & VU Meter',
        value: 'Monitor frequency response, waveform amplitude, and real-time dBFS peak level with > -1 dBFS clipping alerts',
      },
      {
        label: 'Pause/Resume & Timestamp Highlight Markers',
        value: 'Drop timestamped highlight bookmarks while recording meetings, podcasts, or voice memos and copy them as text',
      },
      {
        label: 'Input Selector & DSP Controls',
        value: 'Pick any connected microphone and toggle browser Noise Suppression, Echo Cancellation, and Auto Gain Control',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地浏览器麦克风录音棚：实时录制 16-bit 无损 PCM WAV 音频，集成 FFT 频谱仪、示波器波形、dBFS 电平表与削波告警、暂停续录、录音打点标记、降噪/回声消除开关及多段录音库管理。',
    specs: [
      {
        label: '纯本地 16-bit 无损 WAV 录制',
        value: '基于 Web Audio API 在本地采集原始 PCM 音频流，无需上传云端即可直接导出通用 .wav 文件',
      },
      {
        label: '实时频谱仪、示波器与过载告警',
        value: '自由切换 FFT 频率柱状图与波形示波器，同步监测 dBFS 输入电平并提示 > -1 dBFS 削波风险',
      },
      {
        label: '暂停续录与实时时间戳打点',
        value: '录音过程中可一键记录重点时刻书签，结束后支持整段试听、重命名与一键复制标记清单',
      },
      {
        label: '多麦克风切换与降噪开关',
        value: '支持选择外接声卡或麦克风，并可按需开关降噪、回声消除与自动增益控制（AGC）',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ内でマイク音声を無劣化 16-bit PCM WAV として直接録音。ライブ FFT スペクトラム・波形オシロスコープ・dBFS VU メーター、一時停止/再開、タイムスタンプマーカー、ノイズ抑制切替、セッション管理ライブラリを搭載します。',
    specs: [
      {
        label: '完全ローカル 16-bit 無劣化 WAV 録音',
        value: 'Web Audio API で PCM サンプルを直接記録し、サーバー送信ゼロで汎用的な .wav ファイルを生成',
      },
      {
        label: 'FFT スペクトラム＆オシロスコープ',
        value: '周波数スペクトラム・ライブ波形・dBFS レベルメーターと -1 dBFS 超過クリッピング警告をリアルタイム表示',
      },
      {
        label: '一時停止＆ライブタイムスタンプマーカー',
        value: '会議やポッドキャスト収録中にハイライト時刻を記録し、後から再生・リネーム・マーカーコピーが可能',
      },
      {
        label: 'マイク入力切替＆DSP フィルター',
        value: '接続マイクの選択に加え、ノイズ抑制・エコーキャンセル・自動ゲイン制御をワンクリック切替',
      },
    ],
  },
}

export default guide
