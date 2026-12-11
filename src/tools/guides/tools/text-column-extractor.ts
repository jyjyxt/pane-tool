import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Split multi-line logs, CLI outputs, or CSV/TSV tables by whitespace, comma, tab, pipe, colon, or custom regex, pick and reorder columns interactively like awk/cut, and reformat into custom templates, Markdown tables, SQL IN/VALUES, or JSON.',
    specs: [
      {
        label: 'Flexible Delimiter & Regex Parsing',
        value: 'Splits by whitespace (awk-style), CSV (quote-aware), TSV, pipe, colon, or any custom JavaScript regular expression',
      },
      {
        label: 'Click-to-Order Column Chips',
        value: 'Toggle `$1`..`$N` column chips with live header/sample previews—click order controls output column order',
      },
      {
        label: 'Awk-Style Custom Row Templates',
        value: 'Format every row using `$1..$N`, `$NF` (last column), `$NR` (row number), and `$0` (original raw line)',
      },
      {
        label: 'Instant Markdown / SQL / JSON Export',
        value: 'One-click conversion into Markdown tables, SQL `IN (...)` lists, `INSERT VALUES`, or JSON arrays with deduplication',
      },
    ],
  },
  'zh-CN': {
    summary:
      '浏览器本地类 Awk/Cut 文本分列提取与重组工具。支持按空白符、逗号、制表符、竖线、冒号或自定义正则拆分多行日志与命令输出，可视化点选调整列顺序，一键重组为自定义模板、Markdown 表格、SQL IN/VALUES 或 JSON。',
    specs: [
      {
        label: '多种分隔符与正则分列',
        value: '内置空白符（适配 kubectl/ls/日志）、CSV 引号解析、TSV、竖线、冒号及自定义正则表达式分列',
      },
      {
        label: '可视化列标签点选排序',
        value: '自动识别 `$1..$N` 各列表头与示例值，按点击先后顺序自由筛选和重排列顺序',
      },
      {
        label: '类 Awk 行模板自由重组',
        value: '支持 `$1..$N` 列变量、`$NF` 末列、`$NR` 行号与 `$0` 原文，快速拼装脚本命令或配置行',
      },
      {
        label: '一键导出 Markdown / SQL / JSON',
        value: '支持直接输出 Markdown 表格、SQL `IN (...)`、`INSERT VALUES` 及 JSON 数组，并支持结果去重下载',
      },
    ],
  },
  ja: {
    summary:
      '複数行ログや CLI 出力・CSV/TSV を空白・カンマ・タブ・正規表現で列分割し、awk/cut のように必要な列だけをクリック抽出・並び替え。カスタムテンプレート、Markdown 表、SQL IN/VALUES、JSON 配列へ即時整形します。',
    specs: [
      {
        label: '多彩な区切り文字＆正規表現分割',
        value: '空白区切り（kubectl/ログ対応）・引用符対応 CSV・TSV・パイプ・コロン・正規表現をサポート',
      },
      {
        label: 'クリック順で列を抽出＆並び替え',
        value: '`$1`〜`$N` の列チップをクリックした順序でそのまま出力列を組み立て可能',
      },
      {
        label: 'awk 風カスタムテンプレート整形',
        value: '`$1..$N`・`$NF`（最終列）・`$NR`（行番号）・`$0`（元行）を使って柔軟に行を組み立て',
      },
      {
        label: 'Markdown / SQL / JSON ワンクリック出力',
        value: 'Markdown テーブル、SQL `IN (...)` / `INSERT VALUES`、JSON 配列変換と重複除去・ファイル保存に対応',
      },
    ],
  },
}

export default guide
