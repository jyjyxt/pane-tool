import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Generates crisp, scannable vector SVG and PNG QR codes with custom ink/paper colors and configurable error correction.",
    specs: [
      {
        label: "Export",
        value: "Lossless vector SVG & high-resolution PNG",
      },
      {
        label: "Error Correction",
        value: "L (7%), M (15%), Q (25%), H (30%)",
      },
      {
        label: "Styling",
        value: "Custom foreground/background colors, margin & size",
      },
      {
        label: "Privacy",
        value: "Direct local QR encoding — no tracking URLs",
      },
    ],
    steps: [
      "Enter a URL, Wi-Fi config, or text payload.",
      "Choose error-correction level (M or Q recommended for print) and custom colors.",
      "Download crisp vector SVG/PNG or copy inline SVG markup.",
    ],
  },
  'zh-CN': {
    summary: "本地生成高清矢量 SVG 与 PNG 二维码，支持自定义前景色、背景色、边距与纠错等级。",
    specs: [
      {
        label: "导出格式",
        value: "无损矢量 SVG 与高清位图 PNG",
      },
      {
        label: "纠错等级",
        value: "L（7%）、M（15%）、Q（25%）、H（30%）",
      },
      {
        label: "外观定制",
        value: "自定义墨色/纸色、静区边距与输出尺寸",
      },
      {
        label: "隐私安全",
        value: "本地直出原始内容，无短链劫持或追踪",
      },
    ],
    steps: [
      "输入网址、Wi-Fi 配置串或任意文本内容。",
      "选择纠错等级（印刷建议 M 或 Q）并调整配色与边距。",
      "下载无损 SVG / PNG 文件，或直接复制内联 SVG 代码。",
    ],
  },
  ja: {
    summary: "カスタム配色・余白・誤り訂正レベル対応の鮮明なベクターSVGおよびPNG QRコードをローカル生成します。",
    specs: [
      {
        label: "出力形式",
        value: "劣化しない SVG および高解像度 PNG",
      },
      {
        label: "誤り訂正",
        value: "L (7%), M (15%), Q (25%), H (30%)",
      },
      {
        label: "デザイン",
        value: "前景色・背景色・マージン・ピクセルサイズ調整",
      },
      {
        label: "プライバシー",
        value: "リダイレクトなしの直接ローカルエンコード",
      },
    ],
    steps: [
      "URL、Wi-Fi情報、または任意のテキストを入力します。",
      "誤り訂正レベル（印刷用途は M または Q 推奨）と配色・余白を調整します。",
      "SVG / PNG を保存するかインライン SVG コードをコピーします。",
    ],
  },
}

export default guide
