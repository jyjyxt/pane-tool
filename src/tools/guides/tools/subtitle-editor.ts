import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Edit SRT and WebVTT subtitles visually right beside your local video — scrub or play in sync, snap In/Out timestamps to the playhead, split or merge cues, batch-shift timings, catch CPS/overlap issues, and export clean .srt or .vtt files.',
    specs: [
      {
        label: 'Synced Local Video & Overlay Stage',
        value: 'Load any local MP4/WebM video (or use the built-in virtual playhead) with live caption overlay preview',
      },
      {
        label: 'Split, Merge & Playhead Snapping',
        value: 'Snap cue Start/End to the exact playhead timestamp, split long captions in two, or merge adjacent cues in one click',
      },
      {
        label: 'Automatic Subtitle QC Checks',
        value: 'Calculates live reading speed (CPS) and flags overlapping timestamps, overly fast lines, or too-short flashes',
      },
      {
        label: 'Global Shift & Multi-Format Export',
        value: 'Shift the entire track forward or backward in milliseconds and export valid SRT, WebVTT, or plain transcript text',
      },
    ],
  },
  'zh-CN': {
    summary:
      '浏览器本地可视化视频字幕编辑器：支持载入本地视频同步播放与实时画面叠加预览，逐条编辑时间戳、一键打点入出点、拆分/合并字幕、全局毫秒平移、语速（CPS）与重叠质检，并导出标准 SRT / WebVTT 文件。',
    specs: [
      {
        label: '本地视频同步与实时叠加预览',
        value: '支持导入本地 MP4/WebM 视频边播边调（无视频时也可使用内置虚拟播放头预览字幕叠加效果）',
      },
      {
        label: '打点、拆分与合并一步到位',
        value: '支持按当前播放头一键设为入点/出点、按中点拆分长字幕、一键合并相邻两条字幕',
      },
      {
        label: '语速（CPS）与时间重叠自动质检',
        value: '实时计算每条字幕每秒字符数，自动高亮时间重叠、过快语速与过短闪烁条目',
      },
      {
        label: '全局平移与多格式导出',
        value: '支持整轨 ±ms 批量偏移，导出标准 .SRT、.VTT 字幕文件或一键复制纯文本逐字稿',
      },
    ],
  },
  ja: {
    summary:
      'ローカル動画を再生しながら SRT / WebVTT 字幕を直感的に編集できるビジュアル字幕エディタ。再生位置への開始・終了スナップ、分割・結合、一括タイムシフト、CPS・重複チェック、SRT / VTT 書き出しに対応します。',
    specs: [
      {
        label: 'ローカル動画同期＆オーバーレイ表示',
        value: 'MP4/WebM 動画をブラウザ内で読み込みリアルタイム字幕重ね表示（動画なしの仮想再生も可）',
      },
      {
        label: 'スナップ・分割・結合操作',
        value: '現在再生位置へのイン／アウト反映、長い字幕の2分割、隣接キューのワンクリック結合に対応',
      },
      {
        label: 'CPS・重複タイムコード自動チェック',
        value: '1秒あたりの文字数（CPS）を自動計算し、時間重複・早すぎ・短すぎる字幕を警告表示',
      },
      {
        label: '一括シフト＆SRT / VTT 出力',
        value: 'ミリ秒単位の全体オフセット調整と標準 .srt / .vtt ダウンロード・本文コピーに対応',
      },
    ],
  },
}

export default guide
