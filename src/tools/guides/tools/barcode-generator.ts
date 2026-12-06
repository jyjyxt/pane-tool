import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Pure client-side 1D barcode encoder producing crisp, standards-compliant SVG and 2× PNG barcodes with automatic EAN-13/UPC-A check digit calculation.",
    "specs": [
      {
        "label": "Symbologies",
        "value": "Code 128B (ASCII), EAN-13, UPC-A & Code 39"
      },
      {
        "label": "Check Digits",
        "value": "Auto-calculates and validates Mod-103 (Code128) & EAN/UPC check digits"
      },
      {
        "label": "Styling",
        "value": "Custom bar width, height, foreground/background colors & label toggle"
      },
      {
        "label": "Exports",
        "value": "Scalable SVG file, raw SVG code & high-DPI PNG download"
      }
    ]
  },
  "zh-CN": {
    "summary": "纯前端矢量条形码编码器，内置四种工业与零售标准码制，自动计算并校验 EAN-13/UPC-A 校验位，输出高清可印刷 SVG 与 PNG。",
    "specs": [
      {
        "label": "支持制式",
        "value": "Code 128B（全 ASCII）、EAN-13、UPC-A 与 Code 39"
      },
      {
        "label": "自动校验位",
        "value": "输入 12 位 EAN 或 11 位 UPC 自动补全标准校验位并验证合法性"
      },
      {
        "label": "外观定制",
        "value": "自由调节单条宽度、条码高度、前背景色及底部可读文本开关"
      },
      {
        "label": "多格式导出",
        "value": "支持下载无限放大不失真的矢量 SVG 与 2 倍高清 PNG"
      }
    ]
  },
  "ja": {
    "summary": "小売・物流向けの4規格に対応した1次元バーコード生成器です。EAN-13/JAN や UPC-A のチェックデジットを自動計算します。",
    "specs": [
      {
        "label": "対応規格",
        "value": "Code 128B (ASCII)、EAN-13 (JAN)、UPC-A、Code 39"
      },
      {
        "label": "チェックデジット",
        "value": "EAN-13（12桁入力）・UPC-A（11桁入力）の検証桁を自動付与"
      },
      {
        "label": "カスタマイズ",
        "value": "バー幅・高さ・配色・下部テキスト表示の調整が可能"
      },
      {
        "label": "書き出し",
        "value": "ベクター SVG ファイル、SVG コード、高解像度 PNG 出力"
      }
    ]
  }
}

export default guide
