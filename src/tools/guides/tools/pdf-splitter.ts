import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Split PDFs and extract individual pages 100% locally in your browser with visual PDF.js page thumbnails — pick pages by clicking or range expressions (1-3, 5, odd, even), split every N pages, or burst every page into a ready-to-download ZIP archive.",
    "specs": [
      {
        "label": "Visual Thumbnail Page Picker",
        "value": "Renders page previews via PDF.js so you can visually click pages to include or exclude without guessing page numbers"
      },
      {
        "label": "Three Practical Split Modes",
        "value": "Extract selected pages into a single PDF, split into fixed N-page chunks, or burst every page into separate PDFs"
      },
      {
        "label": "Quick Range Expressions & Filters",
        "value": "Select pages instantly with expressions like 1-3, 5, 8-end plus one-click All, Odd, Even, Clear, and Invert helpers"
      },
      {
        "label": "Local ZIP Bundling & Zero Uploads",
        "value": "Multi-file splits are automatically packaged into a local ZIP archive directly in browser memory with zero server traffic"
      }
    ],
    "steps": [
      "Drop a PDF file to render visual page thumbnails locally via PDF.js.",
      "Click pages visually, enter a range expression (e.g. 1-3, 5, odd, even), or choose fixed N-page chunking.",
      "Export extracted pages as a clean PDF or an automatic ZIP archive with zero uploads."
    ],
    "faq": [
      {
        "question": "Does splitting a PDF preserve searchable text, links, and print quality?",
        "answer": "Yes. Extracted pages are copied losslessly via pdf-lib without rasterization, so text remains selectable and crisp at any zoom level."
      },
      {
        "question": "How do I split a 100-page PDF into single pages or 10-page chunks?",
        "answer": "Switch to Burst Single Pages or Fixed N-Page Chunks—all resulting PDFs are automatically packed into one convenient local ZIP download."
      }
    ]
  },
  "zh-CN": {
    "summary": "基于 pdf-lib 与 PDF.js 的纯浏览器本地 PDF 拆分与页面提取工具：自动生成逐页缩略图网格，支持点击勾选或页码表达式提取为新 PDF、按每 N 页定长拆分、或逐页拆散并自动打包 ZIP 下载，全程零上传。",
    "specs": [
      {
        "label": "可视化逐页缩略图勾选",
        "value": "通过 PDF.js 实时渲染每页预览缩略图，直观点击勾选或取消页面，告别盲猜页码"
      },
      {
        "label": "三种高频拆分模式",
        "value": "支持自由提取勾选页为单个 PDF、按每 N 页定长切分、以及逐页拆分为独立 PDF"
      },
      {
        "label": "页码表达式与快捷筛选",
        "value": "支持输入 1-3, 5, 8-end 一键批量选中，并提供全选、奇数页、偶数页、清空与反选按钮"
      },
      {
        "label": "纯本地 ZIP 自动打包",
        "value": "产生多份拆分文件时直接在内存中打包为 .zip 下载，敏感合同与文档绝不离开本机"
      }
    ],
    "steps": [
      "拖入 PDF 文件，本地通过 PDF.js 渲染全部页面缩略图。",
      "直接点选页面、输入页码表达式（如 1-3, 5, odd, even）或选择按固定 N 页均分。",
      "点击导出，单份提取直出 PDF，多份拆分自动本地打包 ZIP 下载。"
    ],
    "faq": [
      {
        "question": "拆分出来的 PDF 会保留可选中文字和高清打印效果吗？",
        "answer": "会的。工具使用 pdf-lib 无损拷贝原始页面结构，不转图片，文字、矢量图形和清晰度完全无损。"
      },
      {
        "question": "如何把几十页的 PDF 拆成每页一个文件或每 10 页一份？",
        "answer": "切换到「逐页拆分」或「按固定页数分块」，生成的多份 PDF 会自动打包成一个 ZIP 文件方便一次下载。"
      }
    ]
  },
  "ja": {
    "summary": "pdf-lib と PDF.js によりブラウザ内だけで PDF を視覚的に分割・ページ抽出。サムネイル一覧からのクリック選択や範囲指定（1-3, 5, odd, even）、Nページごとの分割、全ページ個別化＋ZIP 一括保存に対応します。",
    "specs": [
      {
        "label": "サムネイル一覧から直感選択",
        "value": "PDF.js で各ページをプレビュー表示し、必要なページをクリックで簡単にチェック可能"
      },
      {
        "label": "3種類の実用分割モード",
        "value": "選択ページを1ファイルへ抽出、Nページごとの均等分割、全ページの1頁別分割に対応"
      },
      {
        "label": "範囲式＆ワンクリック選択補助",
        "value": "1-3, 5 などの範囲指定のほか、全選択・奇数・偶数・反転・解除ボタンを搭載"
      },
      {
        "label": "完全ローカル ZIP まとめ保存",
        "value": "複数 PDF に分割した場合は自動でローカル ZIP にまとめて即ダウンロード"
      }
    ],
    "steps": [
      "PDF をドロップすると PDF.js で全ページのサムネイルがローカル表示されます。",
      "ページを直接クリックするか、範囲式（1-3, 5, odd, even）または固定ページ数分割を選びます。",
      "抽出した PDF を直接保存、または複数ファイルを自動 ZIP 圧縮してダウンロードします。"
    ],
    "faq": [
      {
        "question": "分割後もテキスト検索や印刷品質は保たれますか？",
        "answer": "はい。pdf-lib で元ページを無劣化コピーするため、テキスト選択やベクター描画の鮮明さは損なわれません。"
      },
      {
        "question": "大量のページを 1 ページごと、または 10 ページ単位で分割できますか？",
        "answer": "単ページ分割や固定ページ数チャンクモードを選べば、分割された全 PDF を自動で 1 つの ZIP にまとめて保存できます。"
      }
    ]
  }
}

export default guide
