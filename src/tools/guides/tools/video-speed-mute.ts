import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Changes video playback speed from 0.25× slow motion to 4× timelapse with synced audio, or strips audio tracks completely.",
    specs: [
      {
        label: "Speed Range",
        value: "0.25×, 0.5×, 0.75×, 1.25×, 1.5×, 2×, 4×",
      },
      {
        label: "Audio Handling",
        value: "Tempo-synced audio track or full mute strip",
      },
      {
        label: "Output",
        value: "MP4 or WebM compatible across players",
      },
      {
        label: "Privacy",
        value: "100% browser-side — zero uploads",
      },
    ],
    steps: [
      "Drop a video into the workspace.",
      "Pick a speed multiplier (slow motion or timelapse) and toggle audio sync or mute.",
      "Run local processing and download the retimed or silent video.",
    ],
  },
  'zh-CN': {
    summary: "支持 0.25× 慢动作到 4× 延时加速变速并保持音画同步，或一键彻底移除视频音轨。",
    specs: [
      {
        label: "变速范围",
        value: "0.25×、0.5×、0.75×、1.25×、1.5×、2×、4×",
      },
      {
        label: "音频处理",
        value: "音频同步变速，或一键彻底静音剥离音轨",
      },
      {
        label: "输出格式",
        value: "全平台兼容的 MP4 / WebM",
      },
      {
        label: "隐私安全",
        value: "100% 本地运行，零上传",
      },
    ],
    steps: [
      "拖入需要变速或静音的视频文件。",
      "选择目标播放倍率，并决定保留同步音频还是彻底静音。",
      "本地处理完成后下载变速或无声视频。",
    ],
  },
  ja: {
    summary: "0.25倍速スローから4倍速タイムラプスまで音声同期で速度変更、または音声トラックを完全削除します。",
    specs: [
      {
        label: "速度倍率",
        value: "0.25×, 0.5×, 0.75×, 1.25×, 1.5×, 2×, 4×",
      },
      {
        label: "音声処理",
        value: "テンポ同期または音声トラック完全削除（ミュート）",
      },
      {
        label: "出力形式",
        value: "汎用性の高い MP4 / WebM",
      },
      {
        label: "プライバシー",
        value: "100% ブラウザ処理・送信ゼロ",
      },
    ],
    steps: [
      "動画をワークスペースへドロップします。",
      "再生速度倍率と音声同期/ミュート設定を選択します。",
      "ローカル処理を実行して動画をダウンロードします。",
    ],
  },
}

export default guide
