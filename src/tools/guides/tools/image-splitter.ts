import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Splits an image cleanly into equal grid tiles (3×3, 2×2, 1×3, or custom rows×cols) or fixed pixel blocks with live cut-line preview and ZIP packaging.",
    "specs": [
      {
        "label": "Presets",
        "value": "3×3, 2×2, 1×3, 3×1, 2×3, 4×4 & custom up to 12×12"
      },
      {
        "label": "Slicing Modes",
        "value": "Equal grid division or exact pixel tile width/height"
      },
      {
        "label": "Download",
        "value": "Individual tile save or instant one-click ZIP archive"
      }
    ],
    "steps": [
      "Upload an image to preview numbered cut lines directly on top of your photo.",
      "Select a preset (such as 3×3) or enter custom rows, columns, or tile pixels.",
      "Download individual tiles or click Download ZIP to grab all pieces at once."
    ]
  },
  "zh-CN": {
    "summary": "将图片按 3×3 九宫格、自定义行列或固定像素尺寸精准切分，实时叠加裁切线预览并支持一键打包 ZIP 下载。",
    "specs": [
      {
        "label": "常用预设",
        "value": "3×3 九宫格、2×2、1×3、3×1、4×4 及最高 12×12 自定义"
      },
      {
        "label": "切割方式",
        "value": "按行列均分，或按固定像素宽高裁切"
      },
      {
        "label": "批量下载",
        "value": "支持单张下载或一键无压缩打包 ZIP"
      }
    ],
    "steps": [
      "上传图片，画布上会实时叠加带编号的虚线裁切预览。",
      "点击 3×3 等预设或输入自定义行列数 / 单块像素尺寸。",
      "点击「打包下载 ZIP」一次保存全部切图。"
    ]
  },
  "ja": {
    "summary": "画像を3×3などのグリッドや指定ピクセル単位で分割し、番号付きカットラインで確認しながらZIP保存できます。",
    "specs": [
      {
        "label": "プリセット",
        "value": "3×3・2×2・1×3・3×1・4×4・最大12×12"
      },
      {
        "label": "分割方式",
        "value": "均等グリッド分割・固定ピクセル分割"
      },
      {
        "label": "保存形式",
        "value": "個別保存・一括ZIPダウンロード"
      }
    ],
    "steps": [
      "画像をアップロードして分割ラインを確認します。",
      "プリセットまたは任意の行・列・ピクセルサイズを指定します。",
      "個別またはZIPで一括ダウンロードします。"
    ]
  }
}

export default guide
