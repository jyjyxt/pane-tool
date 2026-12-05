import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Resizes images by exact pixel dimensions, percentage scale, or social presets with cover/contain fit and nearest-neighbor pixel-art mode.",
    specs: [
      {
        label: "Sizing Modes",
        value: "Exact px, percentage scale, OG/social presets",
      },
      {
        label: "Fit Behavior",
        value: "Aspect lock, cover, contain & pixel-art mode",
      },
      {
        label: "Output",
        value: "PNG, JPEG, or WebP with live dimension readout",
      },
      {
        label: "Privacy",
        value: "100% client-side — originals never leave device",
      },
    ],
    steps: [
      "Load an image and select a social preset or enter exact width/height.",
      "Choose aspect lock, cover/contain fit, or pixel-art smoothing.",
      "Preview the resized result and download in your target format.",
    ],
  },
  'zh-CN': {
    summary: "按精确像素、缩放百分比或社交媒体预设尺寸调整图片大小，支持等比锁定、裁剪填充与像素画临近采样。",
    specs: [
      {
        label: "尺寸模式",
        value: "精确像素、百分比缩放、OG / 社媒常用预设",
      },
      {
        label: "适配策略",
        value: "锁定纵横比、Cover / Contain、像素画模式",
      },
      {
        label: "输出格式",
        value: "PNG、JPEG、WebP，实时预览目标尺寸",
      },
      {
        label: "隐私安全",
        value: "100% 客户端处理，原图不离设备",
      },
    ],
    steps: [
      "载入图片并选择社媒预设或输入自定义宽高。",
      "根据需要切换等比锁定、适配模式或像素画抗模糊模式。",
      "确认预览尺寸无误后导出最终图片。",
    ],
  },
  ja: {
    summary: "ピクセル指定・倍率・SNSプリセットで画像をリサイズ。縦横比維持、カバー/コンテイン、ドット絵補間に対応。",
    specs: [
      {
        label: "サイズ指定",
        value: "ピクセル指定、％指定、OG/SNSプリセット",
      },
      {
        label: "フィット方式",
        value: "比率固定、Cover/Contain、ドット絵モード",
      },
      {
        label: "出力形式",
        value: "PNG, JPEG, WebP（リアルタイムサイズ表示）",
      },
      {
        label: "プライバシー",
        value: "100% クライアント完結・送信ゼロ",
      },
    ],
    steps: [
      "画像を読み込み、SNSプリセットまたは希望の幅・高さを入力します。",
      "縦横比ロックやフィット方式、ドット絵モードを選択します。",
      "プレビューを確認して変換後の画像を保存します。",
    ],
  },
}

export default guide
