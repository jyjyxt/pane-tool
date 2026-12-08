import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Parse, filter, inspect, and convert newline-delimited JSON (JSONL / NDJSON) logs and LLM datasets locally in your browser. Tolerates malformed lines with per-line error callouts, supports full-text and key=value filtering, renders an auto-column table preview, and exports filtered records to JSON, CSV, or clean JSONL.',
    specs: [
      {
        label: 'Fault-Tolerant Line Parser',
        value: 'Parses each line independently and reports exact line numbers for any malformed JSON without blocking valid records',
      },
      {
        label: 'Keyword & key=value Filtering',
        value: 'Filter structured logs by global search, specific column selector, or inline key=value expressions like level=error',
      },
      {
        label: 'Auto-Column Table View',
        value: 'Discovers union keys across heterogeneous objects and displays a scrollable tabular preview',
      },
      {
        label: 'JSON / CSV / Clean JSONL Export',
        value: 'Copy or download filtered records as a pretty JSON array, quoted CSV table, or sanitized JSONL stream',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 JSONL / NDJSON 结构化日志流与大模型数据集解析筛选器。支持逐行容错解析并定位坏行行号、全文及 key=value 字段级过滤、自动提取列头的表格预览，以及将筛选结果一键导出为 JSON 数组、CSV 或纯净 JSONL。',
    specs: [
      {
        label: '逐行容错解析与坏行定位',
        value: '单行语法错误不会阻断整份日志解析，独立标注异常行号与具体错误信息',
      },
      {
        label: '关键词与 key=value 精准筛选',
        value: '支持全局检索、指定字段下拉过滤以及 level=error / service=edge-ssr 形式的键值查询',
      },
      {
        label: '自动聚合列头表格预览',
        value: '自动汇总多行异构 JSON 对象的字段并集，生成清晰可滚动的表格视图',
      },
      {
        label: '三格式一键导出下载',
        value: '可将筛选后的命中记录导出为标准 JSON 数组 (.json)、CSV 表格 (.csv) 或清洗后的 .jsonl',
      },
    ],
  },
  ja: {
    summary:
      '改行区切り JSON（JSONL / NDJSON）のログや LLM データセットをブラウザ内で解析・絞り込み・変換するローカルツール。不正行のスキップ表示、key=value フィルタリング、自動カラムテーブル表示、JSON / CSV / JSONL 出力に対応します。',
    specs: [
      {
        label: '行単位の耐障害パース',
        value: '壊れた JSON 行があっても他行の解析を止めず、行番号とエラー内容を明示します',
      },
      {
        label: '全文＆key=value 検索',
        value: 'キーワード検索・フィールド指定・level=error 形式の条件フィルタで瞬時にログを抽出',
      },
      {
        label: '自動カラム・テーブル表示',
        value: '全レコードのキーを自動集計して一覧性の高い表形式でプレビュー可能',
      },
      {
        label: 'JSON / CSV / JSONL エクスポート',
        value: '絞り込んだデータだけを整形済み JSON 配列・CSV・クリーン JSONL として保存できます',
      },
    ],
  },
}

export default guide
