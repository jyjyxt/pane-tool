import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Audits .env and INI configuration files locally—catching duplicate definitions, comparing against .env.example for missing variables, and converting to JSON or YAML.",
    "specs": [
      {
        "label": "Diagnostics",
        "value": "Flags duplicate keys, empty values & malformed assignment lines"
      },
      {
        "label": "Diff Mode",
        "value": "Compares .env against .env.example to list missing & extra vars"
      },
      {
        "label": "Exports",
        "value": "JSON, YAML, or secret-stripped .env.example template"
      },
      {
        "label": "Privacy",
        "value": "100% browser-local — safe for production secrets & API keys"
      }
    ]
  },
  "zh-CN": {
    "summary": "专为前后端部署打造的 .env / INI 配置文件工作台，排查重复覆盖键、核对缺失环境变量或一键脱敏生成 .env.example。",
    "specs": [
      {
        "label": "配置诊断",
        "value": "自动检测重复键名、空值变量与格式异常行号"
      },
      {
        "label": "模板比对",
        "value": "对比 .env 与 .env.example，秒找缺失变量与多余键"
      },
      {
        "label": "格式转换",
        "value": "支持导出 JSON、YAML 或去除敏感值的 .env.example"
      },
      {
        "label": "隐私安全",
        "value": "纯本地处理，线上密钥与数据库连接串绝不外泄"
      }
    ]
  },
  "ja": {
    "summary": ".env や INI ファイルをローカルで解析し、重複定義の警告、.env.example との不足キー照合、JSON/YAML 変換を行います。",
    "specs": [
      {
        "label": "診断",
        "value": "重複キー・空の値・構文エラー行を自動検出"
      },
      {
        "label": "差分比較",
        "value": ".env と .env.example を比較し不足・余剰キーを抽出"
      },
      {
        "label": "出力形式",
        "value": "JSON、YAML、値を伏せた .env.example テンプレート"
      },
      {
        "label": "プライバシー",
        "value": "100% ローカル処理で機密キーも安全"
      }
    ]
  }
}

export default guide
