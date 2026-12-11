import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect, edit, sort, filter, and clean CSV or TSV files locally in an interactive spreadsheet table, then export clean results to CSV, TSV, typed JSON, or Markdown tables without uploading a single row.',
    specs: [
      {
        label: 'RFC 4180 Parser & Auto-Delimiter',
        value: 'Handles quoted fields, embedded newlines, and auto-detects comma, tab, semicolon, or pipe delimiters from pasted text or local files',
      },
      {
        label: 'One-Click Cleaning Toolkit',
        value: 'Trim whitespace across all cells, drop empty rows, deduplicate exact rows or by a key column, and bulk-fill empty cells',
      },
      {
        label: 'Interactive Sorting & Profiling',
        value: 'Edit headers and cells inline, sort numerically or alphabetically, search by column, and inspect unique counts and numeric min/avg/max',
      },
      {
        label: 'Multi-Format Export',
        value: 'Copy or download the cleaned dataset as CSV, TSV, JSON array of objects, or a formatted Markdown table',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 CSV / TSV 可视化表格编辑、清洗与去重工具。支持自动识别分隔符、在线单元格编辑、数字感知排序与按列筛选，并提供一键去空格、删空行、整行/按列去重、补全空值及多格式导出。',
    specs: [
      {
        label: 'RFC 4180 解析与分隔符识别',
        value: '完整处理带引号与换行的字段，支持拖拽上传或粘贴文本，自动识别逗号、制表符、分号与竖线分隔符',
      },
      {
        label: '高频数据清洗一键完成',
        value: '内置首尾去空格、删除全空行、整行去重、按指定主键列去重及批量填充空单元格',
      },
      {
        label: '交互表格编辑与列统计',
        value: '支持直接修改表头与单元格、增删行列、智能排序、关键词筛选，并自动计算各列非空数、唯一值及数值最小/均值/最大值',
      },
      {
        label: '四格式一键导出',
        value: '清洗结果可即时复制或下载为 CSV、TSV、JSON 对象数组或 Markdown 表格',
      },
    ],
  },
  ja: {
    summary:
      'CSV / TSV データをブラウザ内で即座に表形式表示し、セル編集・ソート・検索・重複削除・空欄補完を行えるローカルデータクレンジングツールです。CSV・TSV・JSON・Markdown 表への書き出しに対応します。',
    specs: [
      {
        label: 'RFC 4180 準拠パーサー',
        value: '引用符や改行を含むセルを正確に解析し、カンマ・タブ・セミコロン・パイプ区切りを自動判定',
      },
      {
        label: 'ワンクリック整形機能',
        value: '全セルの前後空白トリム、空行削除、完全重複削除、指定列での重複削除、空セル一括補完を搭載',
      },
      {
        label: 'リアルタイム表編集＆列統計',
        value: '見出し・セルの直接編集、数値対応ソート、列指定検索に加え、ユニーク件数や最小/平均/最大値を自動集計',
      },
      {
        label: '4形式エクスポート',
        value: '整形済みデータを CSV・TSV・JSON オブジェクト配列・Markdown テーブルとして即コピー／保存可能',
      },
    ],
  },
}

export default guide
