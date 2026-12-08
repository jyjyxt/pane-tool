import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive 8/16/32/64-bit programmer bitwise calculator powered by BigInt. Toggle individual bits directly on the visual bit board, run AND/OR/XOR/NOT/shift/rotate operations, and inspect unsigned, signed, one’s/two’s complement, popcount, CLZ, and CTZ metrics.',
    specs: [
      {
        label: 'True 64-Bit Precision',
        value: 'Switch between 8, 16, 32, and 64-bit widths with exact BigInt masking and sign extension',
      },
      {
        label: 'Clickable Bit Board',
        value: 'Nibble-grouped bit cells with bit indices and MSB sign highlight — click any bit to flip 0 ↔ 1',
      },
      {
        label: '12 Bitwise Operators',
        value: 'Supports AND, OR, XOR, NAND, NOR, XNOR, NOT, SHL, arithmetic/logical right shift, ROL, and ROR',
      },
      {
        label: 'Complement & Metrics',
        value: 'Displays unsigned/signed decimal, hex, octal, binary, ~R, -R, popcount, CLZ, CTZ, and power-of-2 check',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向开发者的 8/16/32/64 位交互式位运算与补码计算器，基于 BigInt 精确无损计算。支持在可点击位板上直接翻转每一位，执行 AND/OR/XOR/NOT/算术移位/循环移位，并实时展示无符号、有符号补码、反码、Popcount 与前导/尾随零统计。',
    specs: [
      {
        label: '真 64 位精度',
        value: '支持 8、16、32、64 位宽自由切换，使用 BigInt 精确处理掩码与符号扩展',
      },
      {
        label: '可点击交互位板',
        value: '按 4 位半字节分组并标注位索引与 MSB 符号位，点击任意位即可实时翻转 0 ↔ 1',
      },
      {
        label: '12 种位运算',
        value: '覆盖 AND、OR、XOR、NAND、NOR、XNOR、NOT、左移、算术/逻辑右移与循环左/右移',
      },
      {
        label: '补码与位级指标',
        value: '同步展示无符号/有符号十进制、十六进制、八进制、反码、补码、置 1 位数、CLZ/CTZ 及 2 的幂判定',
      },
    ],
  },
  ja: {
    summary:
      'BigInt による正確な 8/16/32/64 ビット対応のプログラマ向けビット演算・2の補数計算機。ビットボード上で各ビットを直接クリック反転でき、AND/OR/XOR/シフト/ローテートと 1・2 の補数、Popcount、CLZ/CTZ を即座に表示します。',
    specs: [
      {
        label: '64 ビット厳密演算',
        value: '8・16・32・64 ビット幅を切替でき、BigInt による符号拡張とビットマスクを正確に処理',
      },
      {
        label: 'ビットボード操作',
        value: '4 ビット単位のグループとビット番号・MSB 表示付きで、クリックによる 0 ↔ 1 反転が可能',
      },
      {
        label: '12 種の演算子',
        value: 'AND / OR / XOR / NAND / NOR / XNOR / NOT / SHL / 算術・論理右シフト / ROL / ROR に対応',
      },
      {
        label: '補数 & ビット統計',
        value: '符号なし/あり 10進・16進・8進・2進・1の補数・2の補数・Popcount・CLZ/CTZ を一覧表示',
      },
    ],
  },
}

export default guide
