import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Two developer graphics generators in one: build polished 1200×630 Open Graph blog/product cards with editorial themes, or generate custom W×H placeholder PNG/SVG graphics.",
    "specs": [
      {
        "label": "OG Card Presets",
        "value": "1200×630 (OG), 1200×675 (X/Twitter), 1280×720 (YouTube), 1080×1080"
      },
      {
        "label": "Card Themes",
        "value": "Ukiyo-e Press, Indigo Gradient, ANSI Terminal, Sunset Coral, Obsidian, Editorial"
      },
      {
        "label": "Placeholders",
        "value": "Custom W×H, colors, label, guide lines — export PNG, SVG, or Data URI"
      }
    ],
    "steps": [
      "Pick \"Social OG Card Generator\" or \"Placeholder Image Generator\".",
      "Customize dimensions, theme, headline/subtitle, or placeholder colors.",
      "Download crisp PNG/WebP/SVG or copy the inline SVG Data URI."
    ]
  },
  "zh-CN": {
    "summary": "专为独立开发者与博主打造的二合一视觉生成工具：无需设计软件即可制作统一风格的 1200×630 社媒 OG 分享图或任意尺寸开发占位图。",
    "specs": [
      {
        "label": "OG 卡片尺寸",
        "value": "1200×630（Open Graph）、1200×675（X）、1280×720、1080×1080"
      },
      {
        "label": "内置主题",
        "value": "浮世版画、靛蓝渐变、ANSI 终端、落日珊瑚、极简深黑、杂志纸白"
      },
      {
        "label": "开发占位图",
        "value": "自定义宽高、颜色、文案与参考线，支持 PNG / SVG 与 Data URI 复制"
      }
    ],
    "steps": [
      "切换「社媒 OG 封面卡片」或「开发占位图生成器」。",
      "填写标题、标签、Emoji 并挑选视觉配色主题，或输入占位图宽高。",
      "一键导出高清图片，或复制 SVG Data URI 直接嵌入网页代码。"
    ]
  },
  "ja": {
    "summary": "ブログやSNS用の1200×630 OGPカード作成と、開発用ダミー画像（PNG/SVG/Data URI）生成を1つにまとめたツールです。",
    "specs": [
      {
        "label": "OGPサイズ",
        "value": "1200×630・1200×675・1280×720・1080×1080"
      },
      {
        "label": "デザインテーマ",
        "value": "浮世絵・インディゴ・ANSIターミナル・サンセットほか全6種"
      },
      {
        "label": "ダミー画像",
        "value": "任意W×H・色・文字・ガイド線（PNG/SVG/Data URI）"
      }
    ],
    "steps": [
      "OGPカードまたはプレースホルダーのタブを選びます。",
      "サイズ・テーマ・タイトル・色を設定します。",
      "画像をダウンロードするかData URIをコピーします。"
    ]
  }
}

export default guide
