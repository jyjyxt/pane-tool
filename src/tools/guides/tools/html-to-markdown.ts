import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert raw HTML snippets or rich text copied straight from websites, Notion, or Google Docs into clean, readable Markdown locally in your browser. Preserves headings, nested lists, GitHub-Flavored Markdown tables, task checkboxes, blockquotes, and language-tagged fenced code blocks.',
    specs: [
      {
        label: 'Direct Rich-Text Paste',
        value: 'Paste formatted web pages or documents into the capture box to automatically extract underlying clipboard text/html',
      },
      {
        label: 'GFM Tables & Task Lists',
        value: 'Converts HTML tables into pipe-escaped GFM tables and checkbox inputs into Markdown task lists ([x]/[ ])',
      },
      {
        label: 'Clean Code & Structure',
        value: 'Detects language-* classes for fenced code blocks and strips script/style noise for compact LLM-ready Markdown',
      },
      {
        label: 'Customizable Output',
        value: 'Configure ATX vs Setext headings, list bullet style, code fence syntax, and link/image retention, then export .md',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 HTML 与网页富文本转干净 Markdown 工具。支持直接从网页、公众号、Notion 或文档复制后粘贴捕获底层 HTML，完整保留多级标题、嵌套列表、GFM 表格、任务复选框、引用块与带语言标识的代码围栏，并支持一键下载 .md 文件。',
    specs: [
      {
        label: '剪贴板富文本直贴',
        value: '支持直接粘贴网页或文档中的富文本内容，自动读取剪贴板 text/html 源码并实时转为 Markdown',
      },
      {
        label: 'GFM 表格与待办列表',
        value: '自动将 HTML 表格转为标准 GFM 管道表格并转义竖线，复选框列表自动转为 [x]/[ ] 任务清单',
      },
      {
        label: '纯净降噪与代码识别',
        value: '自动剔除 script/style 等干扰标签，提取 language-* 代码语言标注，适合整理知识库与大模型语料',
      },
      {
        label: '灵活排版选项',
        value: '可切换 ATX/Setext 标题风格、列表符号、代码围栏风格以及是否保留超链接与图片，支持导出 .md',
      },
    ],
  },
  ja: {
    summary:
      'HTML コードや Web ページ・Notion・Google ドキュメントからコピーしたリッチテキストを、ブラウザ内でクリーンな Markdown に変換するローカルツール。見出し・ネストリスト・GFM テーブル・チェックボックス・言語付きコードブロックを正確に保持します。',
    specs: [
      {
        label: 'リッチテキスト直接貼り付け',
        value: '専用エリアに Web 記事やドキュメントを貼り付けるだけでクリップボードの text/html を自動取得',
      },
      {
        label: 'GFM テーブル＆タスク対応',
        value: 'HTML テーブルを GFM パイプ記法へ変換し、チェックボックス付きリストも [x]/[ ] 形式で出力',
      },
      {
        label: 'ノイズ除去＆コード言語判定',
        value: 'script/style タグを除外し language-* クラスからフェンスドコードブロックの言語名を自動抽出',
      },
      {
        label: '出力スタイル設定＆保存',
        value: 'ATX/Setext 見出し・箇条書き記号・リンク/画像保持を自由に調整して .md ファイルとして保存可能',
      },
    ],
  },
}

export default guide
