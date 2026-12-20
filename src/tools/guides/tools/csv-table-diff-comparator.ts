import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Compare two CSV, TSV, delimited, or JSON array tables 100% locally in your browser with primary or composite key alignment, automatic schema diffing, inline cell-level visual diffs, and automatic numeric delta badges. Detect added, removed, modified, and reordered rows, ignore floating-point rounding noise with configurable ε tolerance, and export audit-ready Markdown reports, delta-only CSVs, or JSON reconciliation patches.',
    specs: [
      {
        label: 'RFC 4180 CSV / TSV / JSON Auto-Parser',
        value:
          'Paste or drop local .csv, .tsv, or .json files with automatic format and delimiter detection (comma, tab, semicolon, pipe, or JSON arrays with optional nested object flattening), preserving quoted fields, escaped "" quotes, embedded commas, and multiline cells',
      },
      {
        label: 'Smart Primary & Composite Key Alignment',
        value:
          'Auto-suggests the highest-uniqueness primary key column, supports multi-column composite primary keys and Row Index fallback mode, and flags duplicate keys while deterministically pairing them via occurrence suffixes (#1, #2)',
      },
      {
        label: 'Tolerance Rules & Cell-Level Visual Diff',
        value:
          'Configure whitespace trimming, case-insensitive matching, column ignore chips, and numeric tolerance (ε) to filter rounding noise while highlighting inline old → new changes alongside automatic numeric delta (+Δ / %) badges',
      },
      {
        label: 'Exportable Audit & Reconciliation Reports',
        value:
          'Filter by status or keyword, switch between All Columns and Key + Changed Columns Only, and copy or download Markdown Diff Reports, Delta-Only CSVs, and structured JSON Reconciliation Patches offline',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的 CSV / TSV / JSON 表格结构化差异对比工坊。支持自动识别分隔符与 RFC 4180 引号嵌套语法，可按单列或复合主键（亦支持行号回退）精准对齐乱序行，实时展示表结构增删列、单元格级新旧对比与数值涨跌百分比徽章，并可一键导出 Markdown 审计报告、仅差异 CSV 与 JSON 对账补丁。',
    specs: [
      {
        label: 'RFC 4180 多格式自动解析',
        value:
          '支持直接粘贴或拖放本地 .csv / .tsv / .json 文件，自动识别逗号、制表符、分号、竖线与 JSON 对象数组（支持嵌套对象点号展开），完整兼容引号包裹、"" 转义、内嵌逗号与多行单元格',
      },
      {
        label: '智能主键推荐与复合主键对齐',
        value:
          '自动分析共有列唯一性与命名特征推荐最佳主键，支持多列组合复合主键及按行号对齐模式；若存在重复主键则高亮告警并按出现次序（#1、#2）无损配对',
      },
      {
        label: '数值容差（ε）与单元格涨跌徽章',
        value:
          '支持忽略首尾空白、忽略大小写、按列排除干扰字段及自定义数值容差 ε（过滤 19.990 与 19.99 等浮点尾差），修改单元格同时呈现旧值 → 新值与自动计算的数值差额及百分比徽章',
      },
      {
        label: '多视图筛选与审计报告导出',
        value:
          '支持按新增/删除/修改/无变更状态与关键词即时筛选、宽表一键切换「仅显示主键 + 变更列」，并可纯本地复制或下载 Markdown 差异报告、仅差异 CSV 与 JSON 对账补丁',
      },
    ],
  },
  ja: {
    summary:
      'CSV・TSV・区切りテキストおよび JSON 配列テーブルをブラウザ内だけで高速に構造比較できるローカル差分監査ツールです。単一・複合主キーによる行順非依存マッチング、スキーマ差分バナー、セル単位の旧→新インライン差分と数値増減（Δ / %）バッジを備え、Markdown レポート・差分のみ CSV・JSON 照合パッチをオフラインで書き出せます。',
    specs: [
      {
        label: 'RFC 4180 準拠 CSV / TSV / JSON 自動解析',
        value:
          'ローカルの .csv / .tsv / .json ファイルを貼り付けまたはドロップするだけで区切り文字（カンマ・タブ・セミコロン・パイプ）や JSON 配列（ネスト展開対応）を自動判定し、引用符・"" エスケープ・セル内改行を正確に処理',
      },
      {
        label: '主キー自動提案＆複合キー・重複検知',
        value:
          '共通列の一意性と列名から最適な主キーを自動提案し、複数列の複合主キーや行番号モードにも対応。重複キーがある場合も警告しつつ出現順サフィックス（#1, #2）で全行を欠損なく比較',
      },
      {
        label: '数値許容誤差 (ε) と数値増減バッジ',
        value:
          '前後空白トリム・大文字小文字無視・列除外チップに加え、数値許容誤差 ε で丸め誤差や末尾ゼロ差（19.990 と 19.99）を吸収。変更セルには旧値 → 新値とともに数値差分・増減率バッジを自動表示',
      },
      {
        label: '監査向けエクスポート＆ワイド表フィルター',
        value:
          'ステータス別フィルター・キーワード検索・「キー＋変更列のみ」切替に対応し、Markdown 差分レポート・差分のみ CSV・JSON 照合パッチを完全オフラインでコピー／ダウンロード可能',
      },
    ],
  },
}

export default guide
