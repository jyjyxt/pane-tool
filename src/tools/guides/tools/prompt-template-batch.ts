import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Write reusable LLM prompt templates with {{variable}} and {{variable|default}} placeholders, import CSV or JSON rows locally, preview every expanded prompt with missing-field checks, and export ready-to-run JSONL or Markdown.',
    specs: [
      {
        label: 'Placeholder Detection & Fallback Syntax',
        value: 'Automatically detects {{var}} tokens as clickable chips and supports inline defaults via {{var|fallback}}',
      },
      {
        label: 'CSV & JSON Batch Variable Input',
        value: 'Includes a full RFC-4180 quoted CSV parser and JSON array parser with curated copywriting and code-eval examples',
      },
      {
        label: 'Missing Field Validation',
        value: 'Flags any row missing required template variables so incomplete prompts never slip into batch API runs',
      },
      {
        label: 'Per-Prompt Copy, JSONL & Markdown Export',
        value: 'Copy any single expanded prompt, copy all combined, or download structured .jsonl / .md files locally',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向提示词工程与批量评测的本地 Prompt 模板展开器：编写含 {{variable}} 与 {{variable|默认值}} 的模板，导入 CSV 或 JSON 变量表，实时渲染每一条完整提示词、检测缺失字段，并支持逐条复制或导出 JSONL / Markdown。',
    specs: [
      {
        label: '自动识别占位符与默认值兜底',
        value: '实时提取模板内所有 {{变量}} 为可点击插入标签，支持 {{变量|默认值}} 兜底语法',
      },
      {
        label: '兼容 CSV 与 JSON 数组数据源',
        value: '内置完整 RFC-4180 引号转义 CSV 解析器与 JSON 解析器，附带文案生成与代码评测示例',
      },
      {
        label: '缺失变量实时告警',
        value: '逐条核对每行数据是否缺漏必填占位符，避免残缺 Prompt 流入批量调用',
      },
      {
        label: '逐条复制与 JSONL / MD 批量导出',
        value: '每条结果可单独复制，也可一键全部复制或导出标准 .jsonl / .md 文件',
      },
    ],
  },
  ja: {
    summary:
      '{{variable}} および {{variable|既定値}} 形式のプロンプトテンプレートに CSV / JSON のバッチデータを流し込み、全件をローカルで一括展開。未設定項目チェックと JSONL / Markdown 書き出しに対応します。',
    specs: [
      {
        label: '変数自動抽出＆デフォルト値構文',
        value: 'テンプレート内の {{var}} をチップ表示し、{{var|default}} によるフォールバック値も利用可能',
      },
      {
        label: 'CSV / JSON 配列バッチ入力',
        value: '引用符対応の CSV パーサーと JSON 配列入力に対応し、実用サンプルも内蔵',
      },
      {
        label: '欠損フィールドの即時検出',
        value: '必須変数が空の行をカードごとに警告表示し、バッチ実行前のミスを防止',
      },
      {
        label: '個別コピー＆JSONL / MD エクスポート',
        value: '1件ごとのコピー、全件連結コピー、構造化 .jsonl / .md ダウンロードに対応',
      },
    ],
  },
}

export default guide
