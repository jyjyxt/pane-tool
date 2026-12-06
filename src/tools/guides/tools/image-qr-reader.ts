import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Instantly decodes QR codes and 1D/2D barcodes from local image files or clipboard screenshots with green bounding-box confirmation and safe URL detection.",
    "specs": [
      {
        "label": "Dual Engine",
        "value": "Native BarcodeDetector API + pure-JS jsQR fallback (works in all browsers)"
      },
      {
        "label": "Input Methods",
        "value": "Drag & drop, file picker, clipboard paste (⌘V / Ctrl+V), or test sample"
      },
      {
        "label": "Actions",
        "value": "Highlighted detection box, one-click copy, and direct Open URL link"
      }
    ],
    "steps": [
      "Paste a screenshot (⌘V / Ctrl+V) or drop an image containing a QR code or barcode.",
      "Inspect the highlighted detection box and decoded text payload.",
      "Copy the decoded string or click Open URL for web links."
    ]
  },
  "zh-CN": {
    "summary": "免手机扫码！直接上传或粘贴截图即可在浏览器本地解析二维码与常见条形码，自动绘制定位框并识别网址链接。",
    "specs": [
      {
        "label": "双引擎保障",
        "value": "优先调用原生 BarcodeDetector，自动降级 jsQR 全浏览器兼容"
      },
      {
        "label": "快捷输入",
        "value": "支持拖拽、选择文件与剪贴板直接粘贴（⌘V / Ctrl+V）"
      },
      {
        "label": "结果操作",
        "value": "可视化绿色定位框、一键复制文本、安全链接直达"
      }
    ],
    "steps": [
      "拖入图片或直接按 ⌘V / Ctrl+V 粘贴含二维码的截图。",
      "系统自动绘制检测框并在右侧列出解析出的文本或网址。",
      "一键复制内容或直接点击打开链接。"
    ]
  },
  "ja": {
    "summary": "スマホ不要で画像やスクリーンショット内のQRコード・バーコードをローカル解析できるスキャナーです。",
    "specs": [
      {
        "label": "解析エンジン",
        "value": "ネイティブ BarcodeDetector＋jsQRフォールバック"
      },
      {
        "label": "入力方法",
        "value": "ドロップ・ファイル選択・クリップボード貼り付け"
      },
      {
        "label": "出力機能",
        "value": "検出枠表示・ワンクリックコピー・URLリンク起動"
      }
    ],
    "steps": [
      "QRコードを含む画像をドロップまたは貼り付けます。",
      "緑色の検出枠と解析テキストを確認します。",
      "テキストをコピーするかリンクを開きます。"
    ]
  }
}

export default guide
