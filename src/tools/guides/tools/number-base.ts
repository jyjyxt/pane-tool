import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Converts arbitrarily large integers across Binary, Octal, Decimal, Hexadecimal, and custom radix 2–36 using BigInt.",
    specs: [
      {
        label: "Bases",
        value: "Binary (2), Octal (8), Decimal (10), Hex (16), Radix 2–36",
      },
      {
        label: "Precision",
        value: "JavaScript BigInt — no 53-bit overflow limit",
      },
      {
        label: "Readability",
        value: "Live bit length & synchronized multi-base views",
      },
      {
        label: "Runtime",
        value: "Instant local calculation",
      },
    ],
  },
  'zh-CN': {
    summary: "基于 BigInt 实现超大整数在二进制、八进制、十进制、十六进制及 2–36 任意进制间的同步换算。",
    specs: [
      {
        label: "支持进制",
        value: "二进制、八进制、十进制、十六进制及 2–36 任意进制",
      },
      {
        label: "大数精度",
        value: "JavaScript BigInt，突破 53 位精度上限",
      },
      {
        label: "同步展示",
        value: "任意输入框修改即实时同步其余进制与位宽",
      },
      {
        label: "运行方式",
        value: "纯本地即时计算",
      },
    ],
  },
  ja: {
    summary: "BigIntにより巨大な整数を2進・8進・10進・16進および任意の2〜36進数間でオーバーフローなく相互変換します。",
    specs: [
      {
        label: "対応進数",
        value: "2進・8進・10進・16進・カスタム2〜36進",
      },
      {
        label: "精度",
        value: "JavaScript BigInt（53bit 制限なし）",
      },
      {
        label: "表示",
        value: "全進数リアルタイム連動 + ビット長表示",
      },
      {
        label: "動作",
        value: "ローカル即時計算",
      },
    ],
  },
}

export default guide
