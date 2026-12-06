import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Bidirectional browser-local Image ↔ PDF converter powered by pdf-lib and PDF.js — merge photos into clean PDFs or render PDF pages to crisp images without uploading sensitive documents.",
    "specs": [
      {
        "label": "Images → PDF",
        "value": "A4, US Letter, or Fit-to-Image pages, auto/portrait/landscape, margins & reorder"
      },
      {
        "label": "PDF → Images",
        "value": "1× to 3× DPI render scale, PNG/JPEG/WebP output, one-click ZIP"
      },
      {
        "label": "Privacy",
        "value": "100% local in-browser processing — ideal for contracts & IDs"
      }
    ],
    "steps": [
      "Switch between \"Images → PDF\" and \"PDF → Images\" tabs at the top.",
      "Configure page size/margins (for PDF output) or DPI scale/format (for image export).",
      "Download the merged PDF or grab all rendered pages in a single ZIP file."
    ]
  },
  "zh-CN": {
    "summary": "基于 pdf-lib 与 PDF.js 的纯浏览器双向转换工具：合并照片/扫描件为规范 PDF，或将合同、PPT、电子书 PDF 逐页导出高清图片，全程零上传。",
    "specs": [
      {
        "label": "图片转 PDF",
        "value": "支持 A4、Letter、自适应原图尺寸、横竖方向、页边距与页序调整"
      },
      {
        "label": "PDF 转图片",
        "value": "支持 1×–3× 清晰度倍率、PNG/JPEG/WebP 导出与一键 ZIP 打包"
      },
      {
        "label": "文档隐私",
        "value": "100% 本地渲染处理，发票、合同与证件文档绝不离开本机"
      }
    ],
    "steps": [
      "选择「多图合并转 PDF」或「PDF 逐页转图片」标签页。",
      "拖入多张图片排序设置纸张尺寸，或上传本地 PDF 选择渲染清晰度。",
      "一键下载生成的 PDF 文档或全部页面图片 ZIP 压缩包。"
    ]
  },
  "ja": {
    "summary": "pdf-lib と PDF.js によるローカル完結の双方向変換ツール。機密書類をサーバーへ送信せず安全にPDF結合・画像化できます。",
    "specs": [
      {
        "label": "画像 → PDF",
        "value": "A4・Letter・画像サイズ合わせ・向き・余白・ページ順変更"
      },
      {
        "label": "PDF → 画像",
        "value": "1x〜3x解像度・PNG/JPEG/WebP・ZIP一括ダウンロード"
      },
      {
        "label": "セキュリティ",
        "value": "完全ローカル処理（契約書・請求書も安心）"
      }
    ],
    "steps": [
      "「画像 → PDF」または「PDF → 画像」タブを選びます。",
      "用紙サイズや解像度を設定してファイルを読み込みます。",
      "生成されたPDFまたは画像ZIPをダウンロードします。"
    ]
  }
}

export default guide
