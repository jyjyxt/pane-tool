import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Client-side optical character recognition powered by Tesseract.js WebAssembly, supporting English, Simplified Chinese, Japanese, and bilingual documents with zero uploads.",
    "specs": [
      {
        "label": "Languages",
        "value": "English, Simplified Chinese, Japanese, CN+EN, JP+EN"
      },
      {
        "label": "Diagnostics",
        "value": "Live confidence score, character count, and line count"
      },
      {
        "label": "Output",
        "value": "Editable text pane, one-click copy, and .txt download"
      }
    ],
    "steps": [
      "Drop or paste a screenshot, invoice, or document photo.",
      "Select the matching recognition language pack and click \"Extract Text (OCR)\".",
      "Review or edit the recognized text, then copy or download as a .txt file."
    ]
  },
  "zh-CN": {
    "summary": "基于 Tesseract.js WebAssembly 的纯前端图片文字识别工具，天然支持简体中文、英文、日语及双语混合识别，敏感文档不上传云端。",
    "specs": [
      {
        "label": "识别语言",
        "value": "简体中文、英文、日语、中英混合、日英混合"
      },
      {
        "label": "质量统计",
        "value": "展示平均置信度、识别字符数与有效行数"
      },
      {
        "label": "导出方式",
        "value": "支持在线修改润色、一键复制或导出 .txt 文件"
      }
    ],
    "steps": [
      "拖入或粘贴（⌘V / Ctrl+V）需要识字的截图或照片。",
      "选择对应的语言包并点击「开始识别文字」。",
      "识别完成后可直接编辑校对，一键复制或导出 .txt。"
    ]
  },
  "ja": {
    "summary": "Tesseract.js WASM によるブラウザ完結型OCRツール。日本語・英語・中国語の書類やスクリーンショットから安全に文字を抽出します。",
    "specs": [
      {
        "label": "対応言語",
        "value": "日本語・英語・中国語（簡体字）・日英混在・中英混在"
      },
      {
        "label": "解析情報",
        "value": "信頼度スコア・文字数・行数を表示"
      },
      {
        "label": "出力",
        "value": "編集可能なテキストエリア・コピー・.txt保存"
      }
    ],
    "steps": [
      "文字を抽出したい画像をドロップまたは貼り付けます。",
      "言語を選択して「文字を抽出する」をクリックします。",
      "抽出されたテキストを確認し、コピーまたは保存します。"
    ]
  }
}

export default guide
