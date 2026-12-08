import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visual spreadsheet-style Markdown table editor with CJK-aware column padding, per-column alignment, sorting, transpose, one-click import from Excel/TSV/CSV/Markdown/JSON, and export to Pretty/Compact Markdown, HTML, CSV, and LaTeX.',
    specs: [
      {
        label: 'Smart Import',
        value: 'Paste directly from Excel/Google Sheets (TSV), CSV, Markdown tables, or JSON arrays',
      },
      {
        label: 'Visual Editing',
        value: 'Add/remove rows & columns, cycle left/center/right alignment, sort by column, or transpose',
      },
      {
        label: 'CJK-Aware Padding',
        value: 'Calculates double-width CJK & Emoji visual widths so Pretty Markdown columns align cleanly',
      },
      {
        label: '5 Export Formats',
        value: 'Pretty Markdown, Compact Markdown, semantic HTML table, RFC 4180 CSV, and LaTeX tabular',
      },
    ],
  },
  'zh-CN': {
    summary:
      '像电子表格一样可视化编辑 Markdown 表格：支持直接粘贴 Excel/飞书表格（TSV）、CSV、JSON 或已有 Markdown 导入，按中日文双宽字符精准对齐排版，并一键导出美化 Markdown、HTML、CSV 与 LaTeX。',
    specs: [
      {
        label: '智能一键导入',
        value: '支持粘贴 Excel / Google Sheets 剪贴板（TSV）、CSV、现有 Markdown 表格与 JSON 数组',
      },
      {
        label: '可视化操作',
        value: '自由增删行列、单列切换左/中/右对齐、点击列排序以及一键行列转置',
      },
      {
        label: '中日文对齐排版',
        value: '自动按中日韩全角字符 2 倍视觉宽度计算空格填充，源码阅读整齐美观',
      },
      {
        label: '多格式导出',
        value: '支持美化对齐 Markdown、紧凑 Markdown、语义化 HTML 表格、CSV 与 LaTeX tabular',
      },
    ],
  },
  ja: {
    summary:
      'スプレッドシート感覚で Markdown テーブルを作成・整形できるローカルツール。Excel/CSV/JSON/MD の貼り付け取込、全角幅を考慮した列揃え、HTML/CSV/LaTeX 出力に対応します。',
    specs: [
      {
        label: 'スマート取込',
        value: 'Excel / スプレッドシートのコピー (TSV)、CSV、既存 Markdown、JSON 配列を自動解析',
      },
      {
        label: '直感的な編集',
        value: '行・列の追加削除、列ごとの左/中央/右揃え、ソート、行列転置をワンクリック操作',
      },
      {
        label: '全角幅対応整形',
        value: '日本語や絵文字の表示幅を考慮してパディング幅を計算し、崩れにくい表を生成',
      },
      {
        label: '5 種類の出力',
        value: '整形 Markdown、コンパクト MD、HTML テーブル、CSV、LaTeX tabular に対応',
      },
    ],
  },
}

export default guide
