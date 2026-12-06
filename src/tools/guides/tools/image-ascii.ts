import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Renders images as copyable monospace ASCII, 70-level dense ASCII, Unicode shade blocks, or 2×4 subpixel Unicode Braille art with optional colorization and PNG export.",
    "specs": [
      {
        "label": "Charsets",
        "value": "Classic ASCII, 70-char Dense ASCII, Blocks (█▓▒░), Braille (⣿)"
      },
      {
        "label": "Controls",
        "value": "Column width (30–160), contrast, dark/light inversion, colorized preview"
      },
      {
        "label": "Export",
        "value": "One-click clipboard copy, .txt file, or rendered PNG snapshot"
      }
    ],
    "steps": [
      "Upload a photo, logo, or high-contrast portrait.",
      "Pick Classic ASCII, Blocks, or high-res Braille and tune column width and contrast.",
      "Copy the plain text art, save as .txt, or export a terminal-styled PNG."
    ]
  },
  "zh-CN": {
    "summary": "将任意图片即时渲染为可复制的等宽 ASCII、70 阶细腻字符、Unicode 灰度块或超高密度盲文点阵字符画，并支持彩色模式与图片快照导出。",
    "specs": [
      {
        "label": "字符集",
        "value": "经典 ASCII、70 阶高细节 ASCII、灰度方块（█▓▒░）、盲文点阵（⣿）"
      },
      {
        "label": "画面调节",
        "value": "30–160 列宽、对比度、深浅底色反转与彩色渲染开关"
      },
      {
        "label": "导出方式",
        "value": "一键复制纯文本、下载 .txt 或导出深/浅底 PNG 图片"
      }
    ],
    "steps": [
      "上传一张主体清晰或高对比度的图片。",
      "切换 ASCII / 灰度方块 / 盲文点阵并微调列数与对比度。",
      "复制字符画粘贴到终端/README，或直接导出 PNG。"
    ]
  },
  "ja": {
    "summary": "画像をコピペ可能なASCII・Unicodeブロック・高密度点字アートへ変換。カラー表示やPNG書き出しにも対応しています。",
    "specs": [
      {
        "label": "文字セット",
        "value": "標準ASCII・70段階ASCII・ブロック（█▓▒░）・点字（⣿）"
      },
      {
        "label": "調整項目",
        "value": "列数（30〜160）・コントラスト・明暗反転・カラー化"
      },
      {
        "label": "出力",
        "value": "クリップボードコピー・.txt保存・PNG書き出し"
      }
    ],
    "steps": [
      "画像をアップロードします。",
      "文字セットと列数・コントラストを調整します。",
      "テキストをコピーするか、.txt／PNGで保存します。"
    ]
  }
}

export default guide
