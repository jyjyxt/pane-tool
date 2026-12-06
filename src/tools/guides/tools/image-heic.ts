import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Decodes Apple HEIC/HEIF camera files completely offline inside your browser using a WebAssembly libheif decoder, with batch queue and ZIP packaging.",
    "specs": [
      {
        "label": "Input Formats",
        "value": "Apple .heic, .heif (plus standard image fallback)"
      },
      {
        "label": "Output Formats",
        "value": "JPEG (adjustable quality), lossless PNG, compact WebP"
      },
      {
        "label": "Batch Support",
        "value": "Convert multiple iPhone photos at once and download as ZIP"
      }
    ],
    "steps": [
      "Choose your target format (JPEG, PNG, or WebP) and quality slider.",
      "Drop one or more .heic / .heif photos from your iPhone or Mac.",
      "Download converted photos individually or save all in one ZIP file."
    ]
  },
  "zh-CN": {
    "summary": "内置浏览器端 WebAssembly libheif 解码引擎，无需上传个人相册即可将苹果 iPhone HEIC/HEIF 照片批量转为通用 JPG/PNG/WebP。",
    "specs": [
      {
        "label": "支持输入",
        "value": "苹果 .heic / .heif 照片（兼容常规图片格式）"
      },
      {
        "label": "输出格式",
        "value": "JPEG（高兼容）、PNG（无损）、WebP（小体积）"
      },
      {
        "label": "批量处理",
        "value": "支持一次拖入多张照片自动解码并一键打包 ZIP 下载"
      }
    ],
    "steps": [
      "先选定输出格式（默认 JPEG）与画质参数。",
      "批量拖入或选择手机导出的 .heic / .heif 文件。",
      "等待本地 WASM 解码完成后，逐张下载或打包下载 ZIP。"
    ]
  },
  "ja": {
    "summary": "WebAssembly 版 libheif により、iPhone の HEIC/HEIF 写真をアップロードなしで一括 JPEG/PNG/WebP 変換します。",
    "specs": [
      {
        "label": "入力形式",
        "value": ".heic / .heif（通常画像にも対応）"
      },
      {
        "label": "出力形式",
        "value": "JPEG・PNG・WebP（画質調整対応）"
      },
      {
        "label": "一括処理",
        "value": "複数ファイル同時変換＋ZIP一括保存"
      }
    ],
    "steps": [
      "出力形式と画質を選択します。",
      "複数の .heic / .heif ファイルをドロップします。",
      "変換後に個別保存またはZIPで一括ダウンロードします。"
    ]
  }
}

export default guide
