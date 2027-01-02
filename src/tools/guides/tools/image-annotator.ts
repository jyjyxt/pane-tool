import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Free online image annotation and screenshot markup board with vector arrows, rectangles, ellipses, auto-incrementing step badges, highlighter, freehand pen, and text labels.",
    "specs": [
      {
        "label": "Tools",
        "value": "Arrow, Rectangle, Ellipse, Step Badge, Pen, Highlighter, Text"
      },
      {
        "label": "History",
        "value": "Full multi-step undo, redo, and instant reset"
      },
      {
        "label": "Export",
        "value": "Full-resolution PNG, JPEG, or WebP locally"
      }
    ],
    "steps": [
      "Paste (⌘V / Ctrl+V) or drop a screenshot onto the markup canvas.",
      "Select Arrow, Box, Step Badge, Highlighter, or Text and pick your ink color.",
      "Draw callouts directly on the image and export when done."
    ],
    "faq": [
      {
        "question": "Can I paste a screenshot straight from my clipboard to annotate online?",
        "answer": "Yes. Press ⌘V or Ctrl+V anywhere on the page—or drag and drop a PNG, JPEG, or WebP file—to start marking up immediately without saving a temporary file first."
      },
      {
        "question": "How do the numbered step badges work for tutorials and bug reports?",
        "answer": "Select the Step Badge tool and click anywhere on the screenshot to drop clean auto-incrementing numbered circles (1, 2, 3…) alongside arrows, boxes, and text callouts."
      },
      {
        "question": "Does the online image annotation tool reduce image resolution or upload screenshots?",
        "answer": "No. Exports render at full original image resolution in PNG, JPEG, or WebP directly in your browser with zero watermarks and zero server uploads."
      }
    ]
  },
  "zh-CN": {
    "summary": "轻量级截图批注画板，内置箭头、矩形、椭圆、自动递增步骤序号、荧光笔、自由画笔与文字标签，支持多步撤销重做。",
    "specs": [
      {
        "label": "标注工具",
        "value": "箭头、矩形、椭圆、步骤序号 ①②③、画笔、荧光笔、文字"
      },
      {
        "label": "编辑体验",
        "value": "多步撤销/重做、多色预设、高分辨率原图输出"
      },
      {
        "label": "适用场景",
        "value": "产品文档、Bug 反馈、教程配图与审稿批注"
      }
    ],
    "steps": [
      "直接粘贴（⌘V / Ctrl+V）或拖入截图。",
      "在左侧切换箭头、方框、步骤序号或文字工具并挑选颜色。",
      "在画布上拖拽或点击放置标注，完成后导出图片。"
    ],
    "faq": [
      {
        "question": "可以直接从剪贴板粘贴截图进行在线标注吗？",
        "answer": "可以。截图后直接按 ⌘V / Ctrl+V 粘贴，或拖入本地 PNG/JPEG/WebP 图片，立即进入画布标注。"
      },
      {
        "question": "教程配图常用的自动编号圆圈（①②③）怎么打？",
        "answer": "选择「步骤序号」工具后在画面上依次点击，即可自动递增放置清晰的编号圆点，可配合箭头、框选与荧光笔使用。"
      },
      {
        "question": "导出标注后的截图会压缩画质或带水印吗？",
        "answer": "不会。全程在本地浏览器以原图分辨率渲染导出 PNG、JPEG 或 WebP，无水印且图片不上传服务器。"
      }
    ]
  },
  "ja": {
    "summary": "矢印・枠・自動連番バッジ・蛍光マーカー・テキストをスクリーンショットへ素早く追加できる注釈ツールです。",
    "specs": [
      {
        "label": "描画ツール",
        "value": "矢印・四角・楕円・連番バッジ・ペン・マーカー・文字"
      },
      {
        "label": "操作性",
        "value": "Undo/Redo対応・元解像度のまま書き出し"
      },
      {
        "label": "出力形式",
        "value": "PNG / JPEG / WebP"
      }
    ],
    "steps": [
      "スクリーンショットを貼り付けまたはドロップします。",
      "使いたいツールと色・太さを選択します。",
      "画像上に直接書き込んで保存します。"
    ],
    "faq": [
      {
        "question": "クリップボードからスクリーンショットを直接貼り付けて注釈できますか？",
        "answer": "はい。⌘V / Ctrl+V でそのまま貼り付けでき、矢印・枠・自動連番バッジ・蛍光マーカー・テキストをすぐ書き込めます。"
      },
      {
        "question": "書き出し時に画質劣化やサーバー送信は発生しますか？",
        "answer": "いいえ。元の解像度のままブラウザ内で PNG / JPEG / WebP を生成するため、透かしも外部アップロードもありません。"
      }
    ]
  }
}

export default guide
