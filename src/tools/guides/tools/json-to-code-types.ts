import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Infers nested object structures, optional array fields, and integer vs float types from raw JSON to emit ready-to-compile data models in five languages.",
    "specs": [
      {
        "label": "Targets",
        "value": "TypeScript Interface, Zod Schema, Go Struct, Rust Serde, Python Dataclass"
      },
      {
        "label": "Inference",
        "value": "Merges heterogeneous array objects & detects optional keys automatically"
      },
      {
        "label": "Conventions",
        "value": "Emits Go json tags, Rust #[serde(rename)] & Python snake_case fields"
      },
      {
        "label": "Privacy",
        "value": "100% local — safe for internal API payloads"
      }
    ]
  },
  "zh-CN": {
    "summary": "自动递归推导嵌套对象结构、数组元素合并可选字段以及整型/浮点型，输出五种主流语言的即用数据模型代码。",
    "specs": [
      {
        "label": "支持目标",
        "value": "TypeScript Interface、Zod Schema、Go Struct、Rust Serde、Python Dataclass"
      },
      {
        "label": "智能推导",
        "value": "自动合并数组多元素结构并识别缺失的可选字段"
      },
      {
        "label": "命名规范",
        "value": "自动生成 Go json tag、Rust serde rename 与 Python snake_case"
      },
      {
        "label": "隐私安全",
        "value": "100% 本地生成，放心粘贴内部业务接口 JSON"
      }
    ]
  },
  "ja": {
    "summary": "JSON のネスト構造や配列内オブジェクトの任意プロパティを自動推論し、5言語のモデル定義コードを即座に出力します。",
    "specs": [
      {
        "label": "対応言語",
        "value": "TypeScript, Zod, Go Struct, Rust Serde, Python Dataclass"
      },
      {
        "label": "型推論",
        "value": "配列内オブジェクトのマージとオプショナル項目検出に対応"
      },
      {
        "label": "命名規則",
        "value": "Go json タグ、Rust serde rename、Python snake_case を自動付与"
      },
      {
        "label": "プライバシー",
        "value": "100% ローカル処理"
      }
    ]
  }
}

export default guide
