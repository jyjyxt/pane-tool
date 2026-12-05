import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Crops videos to 16:9, 9:16, 1:1, or 4:5 with live framing preview and scales output to 4K, 1080p, 720p, or custom pixels.",
    specs: [
      {
        label: "Aspect Presets",
        value: "Original, 16:9, 9:16 (Shorts/Reels), 1:1, 4:5, custom",
      },
      {
        label: "Scaling",
        value: "4K, 1080p, 720p, 480p, or custom width/height",
      },
      {
        label: "Preview",
        value: "Live visual framing overlay before encoding",
      },
      {
        label: "Privacy",
        value: "100% local encoding — zero server uploads",
      },
    ],
    steps: [
      "Drop a video to open the interactive framing preview.",
      "Pick an aspect ratio preset, adjust crop position, and select output resolution.",
      "Encode locally and download the reframed video.",
    ],
  },
  'zh-CN': {
    summary: "将视频裁剪为 16:9、9:16、1:1、4:5 等比例并实时预览构图，同时缩放至 4K、1080p、720p 或自定义像素。",
    specs: [
      {
        label: "画幅预设",
        value: "原比例、16:9、9:16（竖屏短视频）、1:1、4:5、自定义",
      },
      {
        label: "分辨率缩放",
        value: "4K、1080p、720p、480p 或自定义宽高像素",
      },
      {
        label: "实时预览",
        value: "编码前可直观拖拽确认裁剪取景范围",
      },
      {
        label: "隐私安全",
        value: "100% 本地编码处理，零上传",
      },
    ],
    steps: [
      "拖入视频打开实时取景预览画布。",
      "选择目标画幅比例、调整裁剪区域并设定输出分辨率。",
      "本地编码完成后下载新画幅视频。",
    ],
  },
  ja: {
    summary: "16:9・9:16・1:1・4:5などの縦横比にライブ確認しながらクロップし、4K・1080p・720pや任意サイズへ拡大縮小します。",
    specs: [
      {
        label: "縦横比",
        value: "元比率, 16:9, 9:16 (ショート), 1:1, 4:5, カスタム",
      },
      {
        label: "解像度",
        value: "4K, 1080p, 720p, 480p または任意ピクセル",
      },
      {
        label: "プレビュー",
        value: "エンコード前に構図を確認できるライブクロップ枠",
      },
      {
        label: "プライバシー",
        value: "100% ローカル処理・送信ゼロ",
      },
    ],
    steps: [
      "動画をドロップしてライブフレーミング画面を開きます。",
      "アスペクト比と切り抜き位置、出力解像度を設定します。",
      "ローカル処理を実行して書き出します。",
    ],
  },
}

export default guide
