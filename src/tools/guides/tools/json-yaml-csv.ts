import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Converts structured data bidirectionally between JSON, YAML configuration files, and tabular CSV datasets locally.",
    specs: [
      {
        label: "Conversions",
        value: "JSON ↔ YAML ↔ CSV bidirectional support",
      },
      {
        label: "Use Cases",
        value: "Kubernetes/CI YAML configs & spreadsheet CSV data",
      },
      {
        label: "Validation",
        value: "Immediate parse diagnostics before export",
      },
      {
        label: "Privacy",
        value: "Processed locally with zero server uploads",
      },
    ],
    steps: [
      "Choose source and target formats (JSON, YAML, or CSV).",
      "Paste your structured input to validate and convert instantaneously.",
      "Copy or download the converted output.",
    ],
  },
  'zh-CN': {
    summary: "在浏览器本地完成 JSON、YAML 配置文件与 CSV 表格数据之间的双向无损格式转换。",
    specs: [
      {
        label: "转换矩阵",
        value: "JSON ↔ YAML ↔ CSV 双向互转",
      },
      {
        label: "适用场景",
        value: "K8s/CI YAML 配置整理与表格数据导入导出",
      },
      {
        label: "语法校验",
        value: "实时解析报错，确保输出结果结构有效",
      },
      {
        label: "隐私安全",
        value: "纯本地运算，零服务器上传",
      },
    ],
    steps: [
      "选定源格式与目标格式（JSON、YAML 或 CSV）。",
      "粘贴待转换的数据内容，系统自动校验并即时转换。",
      "复制或下载转换后的标准格式文件。",
    ],
  },
  ja: {
    summary: "JSON・YAML設定ファイル・CSV表データ間をブラウザ内で双方向変換します。",
    specs: [
      {
        label: "相互変換",
        value: "JSON ↔ YAML ↔ CSV 双方向対応",
      },
      {
        label: "用途",
        value: "K8s/CI YAML設定やスプレッドシートCSV整形",
      },
      {
        label: "検証",
        value: "変換前に構文エラーを即時表示",
      },
      {
        label: "プライバシー",
        value: "ローカル完結・外部送信ゼロ",
      },
    ],
    steps: [
      "変換元と変換先の形式（JSON / YAML / CSV）を選択します。",
      "データを貼り付けると自動で検証・変換されます。",
      "変換結果をコピーまたはファイル保存します。",
    ],
  },
}

export default guide
