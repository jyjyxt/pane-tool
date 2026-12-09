import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive IEEE 754 Binary32 (Float32) and Binary64 (Float64) bit-level visualizer. Toggle individual sign, exponent, and mantissa bits, inspect Big/Little-Endian hex, step by ±1 ULP, and explore classic floating-point edge cases like 0.1 + 0.2 !== 0.3.',
    specs: [
      {
        label: 'Clickable 32-Bit & 64-Bit Matrix',
        value: 'Color-coded Sign, Exponent, and Mantissa bit tiles that recalculate the exact stored decimal and hex on every click',
      },
      {
        label: '±1 ULP Precision Stepping',
        value: 'Step directly to the next or previous representable IEEE 754 float to inspect rounding gaps across magnitudes',
      },
      {
        label: 'Normalized Formula & Special Values',
        value: 'Classifies Normal, Subnormal, ±0, ±Infinity, and NaN with unbiased exponent and exact scientific expansion',
      },
      {
        label: 'Big-Endian & Little-Endian Hex',
        value: 'Edit hex bytes directly or copy memory byte sequences for C/C++/Rust/WASM debugging',
      },
    ],
  },
  'zh-CN': {
    summary:
      '交互式 IEEE 754 单精度 (Float32) 与双精度 (Float64) 浮点数二进制位结构可视化器。点击任意符号位、指数位与尾数位实时翻转，支持 ±1 ULP 步进、大小端十六进制互转，直观揭示 0.1 + 0.2 !== 0.3 浮点精度原理。',
    specs: [
      {
        label: '32 / 64 位可点击位矩阵',
        value: '分色展示 Sign 符号位、Exponent 指数位与 Mantissa 尾数位，点击任意位立即重算实际存储十进制与十六进制',
      },
      {
        label: '±1 ULP 最小精度步进',
        value: '一键前后跳到相邻的可表示浮点数，直观观察不同数量级下的精度间隔',
      },
      {
        label: '特殊值与科学公式拆解',
        value: '自动分类规格化数、非规格化数、±0、±Infinity 与 NaN，并展开 (-1)^s × 2^(e-bias) × (1+m)',
      },
      {
        label: '大端 / 小端字节序对照',
        value: '支持直接输入 Hex 反向解码，便于 C/C++/Rust/嵌入式与网络协议二进制调试',
      },
    ],
  },
  ja: {
    summary:
      'IEEE 754 単精度（Float32）・倍精度（Float64）浮動小数点のビット構造を可視化するインタラクティブツール。符号・指数・仮数の各ビットをクリックで反転し、±1 ULP ステップやビッグ/リトルエンディアン 16 進数を確認できます。',
    specs: [
      {
        label: '32bit / 64bit クリック式ビット配列',
        value: '符号部・指数部・仮数部を色分け表示し、1 ビット単位で 0/1 を切り替えながら格納値を即時再計算',
      },
      {
        label: '±1 ULP 精度ステッピング',
        value: '前後 1 ULP の表現可能な浮動小数点数へワンクリック移動し丸め誤差を体感',
      },
      {
        label: '特殊値判定＆展開式',
        value: '正規化数・非正規化数・±0・±Infinity・NaN を自動判定し計算式とバイアス差を表示',
      },
      {
        label: '0.1 + 0.2 !== 0.3 比較ラボ',
        value: '0.1・0.1+0.2・0.3 の 64bit 16進数表現を並べて精度差を直感的に解説',
      },
    ],
  },
}

export default guide
