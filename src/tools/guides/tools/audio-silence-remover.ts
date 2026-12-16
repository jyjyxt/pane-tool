import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Browser-local Web Audio silence detector and auto-cutter for podcasts, voiceovers, and recordings. Adjust dBFS threshold, minimum gap duration, and padding to highlight speech vs. silence on the waveform, audition Original vs. Trimmed playback, and export lossless 16-bit WAV or Audacity labels.',
    specs: [
      {
        label: 'Real-Time RMS Silence Detection',
        value: 'Scans 20ms audio frames locally via AudioContext with tunable dBFS threshold (-60 to -10 dB), minimum silence length, and padding buffers',
      },
      {
        label: 'Color-Coded Waveform & Time Saved',
        value: 'Visualizes kept speech segments vs. removed silent gaps directly on the waveform and reports exact seconds and percentage saved',
      },
      {
        label: 'A/B Playback & Lossless WAV Export',
        value: 'Compare Original and Trimmed audio side-by-side in-browser, then export the tightened audio as a clean 16-bit PCM WAV file',
      },
      {
        label: 'Audacity Label Track Export',
        value: 'Copies tab-separated start/end cue labels so you can import detected speech and silence regions straight into Audacity or DAWs',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地播客/口播静音自动检测与剪除工具：通过 20ms RMS 能量窗口实时标记人声与静音段，自由调节分贝阈值、最短静音时长与前后缓冲留白，支持原声与去静音版对比试听，并一键导出紧凑 16-bit 无损 WAV 或 Audacity 标签。',
    specs: [
      {
        label: '实时 RMS 静音检测引擎',
        value: '本地 Web Audio 解码分析，支持 -60 至 -10 dBFS 阈值、最短静音时长及防切字前后缓冲精细调节',
      },
      {
        label: '红绿波形标注与省时统计',
        value: '在音频波形上直观区分保留人声段与剪除静音段，实时统计压缩后总时长与节省比例',
      },
      {
        label: '原声对比试听与无损 WAV 导出',
        value: '内置 A/B 实时播放预览，确认衔接自然后直接导出 16-bit PCM WAV，无需上传服务器',
      },
      {
        label: 'Audacity 分段标签导出',
        value: '一键复制标准制表符时间戳标签，方便导入 Audacity 或剪辑软件做精细二次微调',
      },
    ],
  },
  ja: {
    summary:
      'ポッドキャスト・ナレーション・会議録音向けのローカル無音検出＆自動カットツール。dBFS しきい値・最小無音時間・パディングを調整して波形上で保持／削除区間を可視化し、元音声とカット後を比較試聴した上で 16-bit WAV や Audacity ラベルを書き出せます。',
    specs: [
      {
        label: '20ms RMS 無音検出エンジン',
        value: 'AudioContext でローカル解析し、-60〜-10 dBFS のしきい値・最小無音時間・前後パディングを即座に反映',
      },
      {
        label: '波形ハイライト＆短縮時間レポート',
        value: '保持する音声区間と削除する無音区間を色分け表示し、削減秒数と短縮率をリアルタイム算出',
      },
      {
        label: '比較試聴＆16-bit WAV 書き出し',
        value: 'カット前・カット後をブラウザ内で聴き比べ、無音除去済みファイルをロスレス WAV で即保存',
      },
      {
        label: 'Audacity ラベルトラック出力',
        value: '検出した全区間の開始・終了秒数をタブ区切りでコピーし、Audacity へそのまま取り込み可能',
      },
    ],
  },
}

export default guide
