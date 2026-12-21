import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Converts arbitrarily large integers across Binary, Octal, Decimal, Hexadecimal, and custom radix 2–36 using BigInt.",
    "specs": [
      {
        "label": "Bases",
        "value": "Binary (2), Octal (8), Decimal (10), Hex (16), Radix 2–36"
      },
      {
        "label": "Precision",
        "value": "JavaScript BigInt — no 53-bit overflow limit"
      },
      {
        "label": "Readability",
        "value": "Live bit length & synchronized multi-base views"
      },
      {
        "label": "Runtime",
        "value": "Instant local calculation"
      }
    ],
    "steps": [
      "Enter an integer in binary, octal, decimal, hexadecimal, or any custom radix from 2 to 36.",
      "Inspect simultaneous arbitrary-precision BigInt conversions across all common bases.",
      "Copy the converted value with or without base prefixes (0x, 0b, 0o)."
    ],
    "faq": [
      {
        "question": "Why do other online base converters round 64-bit hex or Snowflake IDs?",
        "answer": "Standard JavaScript Number loses integer precision above 2^53 - 1 (9,007,199,254,740,991). PaneTool computes with arbitrary-precision BigInt so 64-bit, 128-bit, and 256-bit integers stay 100% exact."
      },
      {
        "question": "Can I paste prefixed values like 0xFF or negative numbers?",
        "answer": "Yes. Leading signs and standard prefixes (0x, 0b, 0o) are handled cleanly across radix 2 through 36."
      }
    ]
  },
  "zh-CN": {
    "summary": "基于 BigInt 实现超大整数在二进制、八进制、十进制、十六进制及 2–36 任意进制间的同步换算。",
    "specs": [
      {
        "label": "支持进制",
        "value": "二进制、八进制、十进制、十六进制及 2–36 任意进制"
      },
      {
        "label": "大数精度",
        "value": "JavaScript BigInt，突破 53 位精度上限"
      },
      {
        "label": "同步展示",
        "value": "任意输入框修改即实时同步其余进制与位宽"
      },
      {
        "label": "运行方式",
        "value": "纯本地即时计算"
      }
    ],
    "steps": [
      "输入二进制、八进制、十进制、十六进制或任意 2–36 进制整数。",
      "实时查看基于 BigInt 高精度计算的各进制同步转换结果。",
      "一键复制目标进制数值（可选带 0x / 0b / 0o 前缀）。"
    ],
    "faq": [
      {
        "question": "为什么很多网页进制转换器转 64 位十六进制或雪花 ID 会丢精度？",
        "answer": "普通 JS Number 最大安全整数仅为 2^53 - 1（约 16 位十进制），超出后低位会被四舍五入。本工具全程采用 BigInt 任意精度运算，64/128/256 位整数都能零误差转换。"
      },
      {
        "question": "支持带 0x / 0b 前缀或负数转换吗？",
        "answer": "支持。常见前缀与正负号均可自动识别，并在 2–36 任意进制间准确换算。"
      }
    ]
  },
  "ja": {
    "summary": "BigIntにより巨大な整数を2進・8進・10進・16進および任意の2〜36進数間でオーバーフローなく相互変換します。",
    "specs": [
      {
        "label": "対応進数",
        "value": "2進・8進・10進・16進・カスタム2〜36進"
      },
      {
        "label": "精度",
        "value": "JavaScript BigInt（53bit 制限なし）"
      },
      {
        "label": "表示",
        "value": "全進数リアルタイム連動 + ビット長表示"
      },
      {
        "label": "動作",
        "value": "ローカル即時計算"
      }
    ],
    "steps": [
      "2進・8進・10進・16進または 2〜36 の任意進数で整数を入力します。",
      "BigInt による任意精度の同時変換結果を各進数で確認します。",
      "必要に応じて 0x / 0b / 0o プレフィックス付きでコピーします。"
    ],
    "faq": [
      {
        "question": "他の変換サイトで 64bit の 16進数や Snowflake ID の下位桁がずれるのはなぜですか？",
        "answer": "JavaScript の通常 Number 型は 2^53 - 1 を超えると精度が失われるためです。本ツールは BigInt を使うため 64bit・128bit・256bit 整数も完全に正確です。"
      },
      {
        "question": "0x や 0b プレフィックス付きの値や負の数も変換できますか？",
        "answer": "はい。符号や標準プレフィックスを自動認識し、2〜36 進数で正確に変換します。"
      }
    ]
  }
}

export default guide
