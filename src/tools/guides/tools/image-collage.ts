import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Combines multiple images into a single vertical long screenshot, horizontal strip, or customizable grid collage with rounded corners, gaps, and reordering.",
    "specs": [
      {
        "label": "Layouts",
        "value": "Vertical stitch, horizontal strip, 1–6 column grid collage"
      },
      {
        "label": "Styling",
        "value": "Gap spacing, outer padding, corner radius, solid or transparent background"
      },
      {
        "label": "Export",
        "value": "PNG, JPEG, WebP up to 8192px locally"
      }
    ],
    "steps": [
      "Drop two or more images and reorder them with the queue buttons.",
      "Choose Vertical, Horizontal, or Grid layout and customize spacing and corner radius.",
      "Preview the live composite dimensions and download your finished collage."
    ]
  },
  "zh-CN": {
    "summary": "纯本地将多张图片无缝拼接成纵向/横向长图，或排版为自定义列数、间距、圆角与背景色的网格拼图。",
    "specs": [
      {
        "label": "排版模式",
        "value": "纵向长图、横向拼接、1–6 列网格拼图"
      },
      {
        "label": "视觉样式",
        "value": "自定义间距、外留白、圆角半径、纯色或透明底"
      },
      {
        "label": "导出格式",
        "value": "PNG / JPEG / WebP（最高 8192px 本地渲染）"
      }
    ],
    "steps": [
      "批量拖入两张及以上图片，在队列中自由调整先后顺序。",
      "选择纵向长图、横向拼接或网格模式，调节间距与圆角。",
      "在右侧实时查看合成效果后一键导出成品。"
    ]
  },
  "ja": {
    "summary": "複数画像を縦連結・横連結・グリッド配置で1枚に合成できるローカル画像コラージュツールです。",
    "specs": [
      {
        "label": "配置モード",
        "value": "縦連結・横連結・1〜6列グリッド"
      },
      {
        "label": "調整項目",
        "value": "間隔・余白・角丸・背景色／透過"
      },
      {
        "label": "出力形式",
        "value": "PNG / JPEG / WebP"
      }
    ],
    "steps": [
      "複数画像をドロップして順番を並べ替えます。",
      "レイアウト方式・間隔・角丸・背景色を調整します。",
      "プレビューを確認して合成画像をダウンロードします。"
    ]
  }
}

export default guide
