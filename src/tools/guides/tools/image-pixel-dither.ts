import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Retro pixelation and classic error-diffusion / ordered dithering studio with curated palettes including Ukiyo-e Woodblock, GameBoy 4, 1-Bit Ink, ANSI BBS 16, CGA, and Synthwave.",
    "specs": [
      {
        "label": "Algorithms",
        "value": "Floyd-Steinberg, Atkinson (Mac), Bayer 4×4, Bayer 8×8, Nearest Palette"
      },
      {
        "label": "Palettes",
        "value": "Ukiyo-e Woodblock, GameBoy 4, 1-Bit Ink, ANSI 16, CGA, Synthwave 8"
      },
      {
        "label": "Output",
        "value": "Crisp nearest-neighbor PNG export with zero blur"
      }
    ],
    "steps": [
      "Upload any photo or illustration.",
      "Choose a curated retro palette and dithering algorithm.",
      "Adjust pixel block size, dither strength, and contrast, then download the crisp PNG."
    ]
  },
  "zh-CN": {
    "summary": "将普通图片转化为充满复古质感的像素画与网点抖动艺术，内置浮世绘版画、GameBoy、1-Bit 黑白墨点、ANSI 终端等多套精选色板。",
    "specs": [
      {
        "label": "抖动算法",
        "value": "Floyd-Steinberg、Atkinson、Bayer 4×4 / 8×8 有序网格、纯色阶量化"
      },
      {
        "label": "精选色板",
        "value": "浮世绘版画、GameBoy 4 色、1-Bit 墨水、ANSI 16 色、CGA、蒸汽波"
      },
      {
        "label": "清晰导出",
        "value": "最近邻无模糊像素缩放，导出锐利 PNG"
      }
    ],
    "steps": [
      "拖入一张照片或插画。",
      "切换调色板与抖动算法，调节像素颗粒大小与对比度。",
      "实时确认风格效果后导出高清像素画 PNG。"
    ]
  },
  "ja": {
    "summary": "誤差拡散および組織的ディザリングとレトロパレットで、写真を本格的なドット絵・版画風アートに変換します。",
    "specs": [
      {
        "label": "アルゴリズム",
        "value": "Floyd-Steinberg・Atkinson・Bayer 4×4 / 8×8・減色のみ"
      },
      {
        "label": "パレット",
        "value": "浮世絵・GameBoy 4色・1-Bit白黒・ANSI 16色・CGA・Synthwave"
      },
      {
        "label": "出力",
        "value": "にじみのないシャープなPNG保存"
      }
    ],
    "steps": [
      "画像をドロップします。",
      "パレット・ディザ方式・ドットサイズを調整します。",
      "プレビューを確認してPNGをダウンロードします。"
    ]
  }
}

export default guide
