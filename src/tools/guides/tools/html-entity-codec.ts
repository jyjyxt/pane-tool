import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Converts special characters between plain text and HTML named, minimal syntax, decimal (&#169;), or hex (&#xA9;) entities locally.",
    "specs": [
      {
        "label": "Encoding Modes",
        "value": "Named + non-ASCII, minimal HTML syntax, decimal & hex"
      },
      {
        "label": "Decoding",
        "value": "Supports named entities, decimal & hexadecimal numeric references"
      },
      {
        "label": "Reference Grid",
        "value": "Filterable table of 24 common typography & math entities"
      },
      {
        "label": "Execution",
        "value": "Instant pure-TypeScript processing"
      }
    ]
  },
  "zh-CN": {
    "summary": "支持 HTML 命名实体、最小语法转义及十进制/十六进制数字实体双向编解码，附带可搜索点击插入的常用符号表。",
    "specs": [
      {
        "label": "编码模式",
        "value": "命名实体+非 ASCII、仅语法符、十进制与十六进制实体"
      },
      {
        "label": "解码支持",
        "value": "兼容常见命名实体、&#...; 十进制与 &#x...; 十六进制"
      },
      {
        "label": "速查面板",
        "value": "内置 24 个高频排版、货币与数学实体，点击即插"
      },
      {
        "label": "运行方式",
        "value": "100% 本地即时转换"
      }
    ]
  },
  "ja": {
    "summary": "HTML 特殊文字の名前付き・最小・10進・16進エンティティ変換と逆変換をローカルで高速実行します。",
    "specs": [
      {
        "label": "変換形式",
        "value": "名前付き、最小構文文字、10進数値、16進数値"
      },
      {
        "label": "デコード",
        "value": "名前付き・10進・16進の混在文字列に対応"
      },
      {
        "label": "早見表",
        "value": "頻出24種のエンティティを検索してワンクリック挿入"
      },
      {
        "label": "実行環境",
        "value": "100% ブラウザローカル処理"
      }
    ]
  }
}

export default guide
