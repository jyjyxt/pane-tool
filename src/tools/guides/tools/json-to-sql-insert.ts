import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert JSON arrays or CSV datasets into ready-to-run SQL CREATE TABLE DDL and batched INSERT statements locally in your browser. Supports PostgreSQL, MySQL, SQLite, and SQL Server dialects with automatic column type inference, proper identifier quoting, and optional UPSERT clauses.',
    specs: [
      {
        label: 'JSON & CSV Auto-Detection',
        value: 'Paste a JSON array of objects or comma-separated CSV rows with automatic numeric, boolean, and null parsing',
      },
      {
        label: '4 Major SQL Dialects',
        value: 'Adapts identifier quoting, boolean literals, JSON/JSONB types, and UPSERT syntax for PostgreSQL, MySQL, SQLite, and MSSQL',
      },
      {
        label: 'Automatic Schema Inference',
        value: 'Generates CREATE TABLE IF NOT EXISTS DDL inferring INTEGER, BIGINT, DECIMAL, BOOLEAN, TIMESTAMPTZ, VARCHAR, and JSONB',
      },
      {
        label: 'Batched INSERT & UPSERT',
        value: 'Configure batch size for multi-row VALUES, toggle ON CONFLICT / ON DUPLICATE KEY UPDATE, and download .sql',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 JSON / CSV 批量转 SQL 建表与插入语句生成器。自动推断字段类型并适配 PostgreSQL、MySQL、SQLite 与 SQL Server 四大方言，支持生成 CREATE TABLE DDL、多行合并 VALUES 批量 INSERT、UPSERT 冲突更新子句及 .sql 文件下载。',
    specs: [
      {
        label: 'JSON 与 CSV 自动识别',
        value: '直接粘贴对象数组 JSON 或标准 CSV 表格，自动解析数字、布尔值、空值与嵌套 JSON 字段',
      },
      {
        label: '四大主流 SQL 方言适配',
        value: '针对 PostgreSQL、MySQL、SQLite、SQL Server 自动调整标识符引号、布尔字面量与字段类型',
      },
      {
        label: '智能类型推断与建表 DDL',
        value: '自动分析全列数据推断 INTEGER / BIGINT / DECIMAL / BOOLEAN / DATETIME / VARCHAR / JSONB 与 NOT NULL',
      },
      {
        label: '批量插入与 UPSERT 导出',
        value: '支持自定义每批插入行数与 ON CONFLICT / ON DUPLICATE KEY UPDATE 子句，一键复制或下载 .sql',
      },
    ],
  },
  ja: {
    summary:
      'JSON 配列や CSV データから SQL の CREATE TABLE 文とバッチ INSERT 文をブラウザ内で自動生成するツール。PostgreSQL・MySQL・SQLite・SQL Server に対応し、型推論・識別子クォート・UPSERT 句生成および .sql ファイル出力を行えます。',
    specs: [
      {
        label: 'JSON / CSV 自動判別',
        value: 'JSON オブジェクト配列または CSV テキストを貼り付けるだけで数値・真偽値・NULL を自動パース',
      },
      {
        label: '4大 SQL 方言に対応',
        value: 'PostgreSQL / MySQL / SQLite / MSSQL 向けにクォート記号・型名・UPSERT 構文を最適化',
      },
      {
        label: '自動スキーマ型推論',
        value: '各カラムの値から INTEGER / BIGINT / DECIMAL / BOOLEAN / TIMESTAMPTZ / VARCHAR / JSONB を推定',
      },
      {
        label: '一括 INSERT & .sql 保存',
        value: '複数行 VALUES のバッチ分割数や UPSERT オプションを指定して .sql ファイルとして保存可能',
      },
    ],
  },
}

export default guide
