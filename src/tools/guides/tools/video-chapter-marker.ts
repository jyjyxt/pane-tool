import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Mark video chapters locally while scrubbing any MP4/WebM/MOV file or planning a timeline, auto-capture chapter frame thumbnails, validate YouTube chapter rules, and export YouTube/Bilibili timestamps, WebVTT chapters, FFmpeg FFMETADATA1, Podlove JSON, and high-DPI storyboard PNG cards.',
    specs: [
      {
        label: 'Local Video Scrubber & Keyboard Cueing',
        value: 'Scrub local videos with ±1s/±5s stepping, playback speed control, Space play/pause, and M hotkey to drop chapter markers with instant frame capture',
      },
      {
        label: 'YouTube & Bilibili Compliance Linter',
        value: 'Continuously checks 00:00 opening chapter, minimum 3-chapter rule, 10-second minimum segment length, and missing titles before publishing',
      },
      {
        label: '4-Format Chapter Exporter + FFmpeg Command',
        value: 'One-click copy or download for YouTube description timestamps, HTML5 WebVTT (.vtt), FFmpeg FFMETADATA1 with lossless mux command, and Podlove JSON',
      },
      {
        label: 'Visual Storyboard Index Card PNG',
        value: 'Renders a shareable high-DPI contact-sheet storyboard card with each chapter thumbnail, timestamp badge, duration pill, and notes',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地视频章节打点、时间戳校对与分镜索引卡工作台。加载本地视频即可快捷键逐帧打点并自动截取各章节缩略图，实时校验 YouTube / B站 章节规则，一键导出简介时间戳、WebVTT、FFmpeg 章节元数据、播客 JSON 与高清分镜卡 PNG。',
    specs: [
      {
        label: '本地视频打点与缩略图一键采集',
        value: '支持本地视频倍速预览、±1s/±5s 步进、Space 播放暂停与 M 键即时打点，并支持一键批量截取全部章节真实画面帧',
      },
      {
        label: 'YouTube / B站 章节规范实时校验',
        value: '自动检测是否以 00:00 开头、是否满 3 个章节、单段时长是否 ≥10 秒及是否存在空标题，发布前一次排雷',
      },
      {
        label: '四种行业标准章节格式导出',
        value: '同步生成 YouTube/B站 简介时间戳、HTML5 WebVTT (.vtt)、FFmpeg FFMETADATA1（附无损封装命令）以及 Podlove 播客 JSON',
      },
      {
        label: '高颜值章节分镜索引卡 PNG',
        value: '使用 Canvas 本地合成带缩略图、时间码徽章、章节时长与备注的网格分镜卡片，方便团队审片或社媒宣发',
      },
    ],
  },
  ja: {
    summary:
      'ローカル動画を再生しながらチャプターを打点し、サムネイル自動取得・YouTube 仕様チェック・各種フォーマット出力（概要欄タイムスタンプ / WebVTT / FFmpeg FFMETADATA1 / Podlove JSON / ストーリーボード PNG）をブラウザ内で完結できます。',
    specs: [
      {
        label: 'ローカル再生＆ショートカット打点',
        value: '±1秒/±5秒ステップ、再生速度変更、Space 再生停止、M キーによる即時チャプター追加とフレーム自動撮影に対応',
      },
      {
        label: 'YouTube チャプター規則リンター',
        value: '00:00 開始・3件以上・各10秒以上・空タイトルチェックをリアルタイム診断し、公開前のミスを防止',
      },
      {
        label: '4形式エクスポート＆FFmpeg 無劣化埋込コマンド',
        value: 'YouTube 概要欄、HTML5 WebVTT、FFmpeg FFMETADATA1、Podlove JSON をワンクリックでコピーまたは保存',
      },
      {
        label: 'ストーリーボード索引カード PNG 生成',
        value: '各チャプターのサムネイル・開始時刻・尺・メモを見やすく並べた高解像度 PNG カードをローカル出力',
      },
    ],
  },
}

export default guide
