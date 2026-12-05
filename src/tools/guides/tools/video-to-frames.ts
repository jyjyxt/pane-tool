import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Extracts PNG, JPEG, or WebP still frames from video by FPS interval, fixed count, or exact timestamp with one-click ZIP export.",
    specs: [
      {
        label: "Capture Modes",
        value: "By FPS, fixed frame count, or single snapshot",
      },
      {
        label: "Image Formats",
        value: "PNG, JPEG, or WebP with quality setting",
      },
      {
        label: "Export",
        value: "Single frame downloads or bundled ZIP archive",
      },
      {
        label: "Privacy",
        value: "Decoded locally via WebCodecs/Canvas — zero uploads",
      },
    ],
    steps: [
      "Load a video and optionally set a start/end range on the timeline.",
      "Choose extraction mode (FPS, total frame count, or current frame) and image format.",
      "Extract frames locally and download individually or as a ZIP archive.",
    ],
  },
  'zh-CN': {
    summary: "按 FPS 间隔、固定总帧数或指定时间点从视频提取 PNG、JPEG、WebP 序列帧，支持一键打包 ZIP 下载。",
    specs: [
      {
        label: "抽帧模式",
        value: "按 FPS 间隔、固定总帧数或单帧高清截图",
      },
      {
        label: "图片格式",
        value: "无损 PNG、JPEG 或 WebP（可调质量）",
      },
      {
        label: "导出方式",
        value: "单张下载或全部帧一键打包 ZIP",
      },
      {
        label: "隐私安全",
        value: "WebCodecs / Canvas 本地解码，零上传",
      },
    ],
    steps: [
      "载入视频，按需在时间轴限定起始与结束区间。",
      "选择抽帧方式（FPS / 固定帧数 / 当前帧）与输出图片格式。",
      "本地提取后预览缩略图，可单张保存或一键下载 ZIP。",
    ],
  },
  ja: {
    summary: "FPS間隔・総フレーム数・単一時点からPNG/JPEG/WebP静止画を抽出し、ワンクリックでZIP一括保存できます。",
    specs: [
      {
        label: "抽出モード",
        value: "FPS間隔、指定枚数、単一フレームスナップショット",
      },
      {
        label: "画像形式",
        value: "PNG, JPEG, WebP（品質調整対応）",
      },
      {
        label: "書き出し",
        value: "個別保存または全フレームZIPアーカイブ",
      },
      {
        label: "プライバシー",
        value: "WebCodecs/Canvasでローカル展開・送信ゼロ",
      },
    ],
    steps: [
      "動画を読み込み、必要に応じて開始・終了区間を指定します。",
      "抽出方式（FPS / 枚数 / 現在フレーム）と画像形式を選びます。",
      "抽出後にサムネイルを確認し、個別またはZIPで保存します。",
    ],
  },
}

export default guide
