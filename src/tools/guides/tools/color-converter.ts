import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Converts colors across HEX, RGB, HSL, and CMYK while computing live WCAG 2.1 AA/AAA contrast ratios.",
    specs: [
      {
        label: "Color Models",
        value: "HEX, RGB, HSL, CMYK + interactive picker",
      },
      {
        label: "Accessibility",
        value: "Live WCAG AA/AAA normal & large text checks",
      },
      {
        label: "Preview",
        value: "Real-time foreground/background legibility swatch",
      },
      {
        label: "Export",
        value: "One-click CSS value copy",
      },
    ],
    note: "WCAG AA requires at least 4.5:1 for normal body text and 3.0:1 for large headings or UI controls.",
  },
  'zh-CN': {
    summary: "在 HEX、RGB、HSL、CMYK 色彩空间间实时转换，并同步校验前景与背景的 WCAG 2.1 AA/AAA 对比度。",
    specs: [
      {
        label: "色彩模型",
        value: "HEX、RGB、HSL、CMYK + 可视化取色器",
      },
      {
        label: "无障碍校验",
        value: "实时计算 WCAG AA/AAA 正文与大字号达标状态",
      },
      {
        label: "效果预览",
        value: "所见即所得的前景/背景可读性样卡",
      },
      {
        label: "快捷复制",
        value: "一键复制可直接写入 CSS 的标准色值",
      },
    ],
    note: "WCAG AA 标准要求正文文字对比度不低于 4.5:1，大号标题或界面控件不低于 3.0:1。",
  },
  ja: {
    summary: "HEX・RGB・HSL・CMYK間の相互変換とWCAG 2.1 AA/AAAコントラスト比のリアルタイム判定を行います。",
    specs: [
      {
        label: "カラーモデル",
        value: "HEX, RGB, HSL, CMYK + カラーピッカー",
      },
      {
        label: "アクセシビリティ",
        value: "WCAG AA/AAA 通常文字・大文字の即時判定",
      },
      {
        label: "プレビュー",
        value: "文字色と背景色の視認性スウォッチ",
      },
      {
        label: "出力",
        value: "CSS 記述をワンクリックコピー",
      },
    ],
    note: "WCAG AA 基準では通常本文で 4.5:1 以上、大きな見出しやUI部品で 3.0:1 以上が必要です。",
  },
}

export default guide
