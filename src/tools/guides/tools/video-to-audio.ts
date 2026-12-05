import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Extracts audio tracks from video files into WAV, MP3, M4A (AAC), or OGG with optional start/end clip trimming.",
    specs: [
      {
        label: "Audio Formats",
        value: "WAV (lossless), MP3, M4A (AAC), OGG",
      },
      {
        label: "Controls",
        value: "Bitrate preset + optional start/end clip trim",
      },
      {
        label: "Preview",
        value: "Built-in audio playback before saving",
      },
      {
        label: "Privacy",
        value: "Demuxed & encoded locally — zero server uploads",
      },
    ],
    steps: [
      "Load a video containing an audio stream.",
      "Select output audio format, bitrate, and optional start/end trim range.",
      "Extract locally, audition the result, and download.",
    ],
  },
  'zh-CN': {
    summary: "从视频中快速提取音频轨道，导出为 WAV、MP3、M4A（AAC）或 OGG，支持起止时间裁剪。",
    specs: [
      {
        label: "音频格式",
        value: "无损 WAV、MP3、M4A（AAC）、OGG",
      },
      {
        label: "参数控制",
        value: "可选码率档位与起止时间范围裁剪",
      },
      {
        label: "试听预览",
        value: "内置音频播放器，下载前可直接试听",
      },
      {
        label: "隐私安全",
        value: "本地解封装与转码，零上传",
      },
    ],
    steps: [
      "载入包含音轨的视频文件。",
      "选择目标音频格式、码率以及可选的起止裁剪区间。",
      "本地提取后在线试听并保存音频文件。",
    ],
  },
  ja: {
    summary: "動画ファイルから音声トラックをWAV・MP3・M4A（AAC）・OGG形式で抽出し、任意区間の切り出しにも対応します。",
    specs: [
      {
        label: "音声形式",
        value: "無劣化 WAV, MP3, M4A (AAC), OGG",
      },
      {
        label: "設定項目",
        value: "ビットレート選択および開始/終了区間トリム",
      },
      {
        label: "試聴",
        value: "保存前にブラウザ内蔵プレーヤーで再生確認可能",
      },
      {
        label: "プライバシー",
        value: "ローカル分離・変換で送信ゼロ",
      },
    ],
    steps: [
      "音声を含む動画ファイルを読み込みます。",
      "出力音声形式・ビットレート・必要に応じた切り出し区間を選びます。",
      "抽出後に試聴して音声ファイルを保存します。",
    ],
  },
}

export default guide
