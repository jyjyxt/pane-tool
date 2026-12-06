import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Write and preview GitHub-Flavored Markdown side-by-side locally with sanitized HTML rendering, CJK/word counts, and one-click file export.",
    "specs": [
      {
        "label": "Syntax",
        "value": "Headings, GFM tables, task lists, blockquotes, links & fenced code"
      },
      {
        "label": "Outputs",
        "value": "Rendered preview, copyable raw HTML, standalone .html & .md download"
      },
      {
        "label": "Stats",
        "value": "Combined word/CJK count, character count & reading time estimate"
      },
      {
        "label": "Safety",
        "value": "Sanitized URL handling & 100% offline processing"
      }
    ]
  },
  "zh-CN": {
    "summary": "打开即用的纯本地 Markdown 双栏写作与预览台，支持表格、任务列表与代码块排版，可一键复制或下载独立 HTML 文档。",
    "specs": [
      {
        "label": "语法支持",
        "value": "标题、GFM 表格、任务列表、引用块、行内/围栏代码块与链接"
      },
      {
        "label": "导出格式",
        "value": "实时排版预览、原始 HTML 源码、独立 .html 与 .md 文件下载"
      },
      {
        "label": "实时统计",
        "value": "中英混合字数/词数统计、总字符数与预计阅读分钟数"
      },
      {
        "label": "安全隐私",
        "value": "链接协议安全过滤，文稿完全保留在本地"
      }
    ]
  },
  "ja": {
    "summary": "Markdown の入力とプレビューを並列表示し、文字数・読了時間の計測や独立 HTML ファイル書き出しをローカルで行えます。",
    "specs": [
      {
        "label": "対応記法",
        "value": "見出し、GFM テーブル、タスクリスト、引用、コードブロック"
      },
      {
        "label": "出力",
        "value": "プレビュー表示、生 HTML コピー、.md / .html ダウンロード"
      },
      {
        "label": "統計",
        "value": "単語・文字数カウント、推定読了時間"
      },
      {
        "label": "安全性",
        "value": "安全な URL サニタイズ＆完全オフライン動作"
      }
    ]
  }
}

export default guide
