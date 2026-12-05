import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Extracts dominant color palettes from images and samples exact pixels for CSS variables, Tailwind configs, or JSON.",
    specs: [
      {
        label: "Extraction",
        value: "Dominant palette clustering + pixel eyedropper",
      },
      {
        label: "Color Formats",
        value: "HEX, RGB, HSL per swatch",
      },
      {
        label: "Export",
        value: "CSS custom properties, Tailwind config, JSON",
      },
      {
        label: "Privacy",
        value: "Pixel sampling runs locally in Canvas",
      },
    ],
    steps: [
      "Drop an image or load the sample artwork.",
      "Click any pixel to sample its exact color or adjust the palette swatch count.",
      "Copy individual colors or export the full palette as CSS, Tailwind, or JSON.",
    ],
  },
  'zh-CN': {
    summary: "提取图片主色调色板并支持像素级吸管取色，一键导出 CSS 变量、Tailwind 配置或 JSON。",
    specs: [
      {
        label: "提取能力",
        value: "主色聚类提取 + 画布任意像素精确吸管",
      },
      {
        label: "色值格式",
        value: "每个色块同时提供 HEX、RGB、HSL",
      },
      {
        label: "导出方式",
        value: "CSS 自定义变量、Tailwind 配置、JSON",
      },
      {
        label: "隐私安全",
        value: "像素采样完全在本地 Canvas 完成",
      },
    ],
    steps: [
      "拖入设计稿或照片（或加载示例图）。",
      "点击画面任意像素取色，或调整主色板提取数量。",
      "单点复制色值或一键导出整套 CSS / Tailwind / JSON 色板。",
    ],
  },
  ja: {
    summary: "画像から主要カラーパレットを自動抽出し、任意のピクセル色も取得。CSS変数・Tailwind・JSON出力に対応。",
    specs: [
      {
        label: "抽出機能",
        value: "主要色クラスタリング + ピクセルスポイト",
      },
      {
        label: "色表記",
        value: "各スウォッチで HEX, RGB, HSL を表示",
      },
      {
        label: "書き出し",
        value: "CSS カスタムプロパティ、Tailwind 設定、JSON",
      },
      {
        label: "プライバシー",
        value: "Canvas 上でローカル解析・送信ゼロ",
      },
    ],
    steps: [
      "画像またはサンプルアートをドロップします。",
      "任意のピクセルをクリックして色を取得するか抽出色数を調整します。",
      "個別コピーまたは CSS / Tailwind / JSON 形式で一括出力します。",
    ],
  },
}

export default guide
