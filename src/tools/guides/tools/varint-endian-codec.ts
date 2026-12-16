import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect and convert 64-bit BigInt integers across Protobuf Varint (ULEB128), Signed LEB128, ZigZag-encoded sint64, and fixed-width Little-Endian / Big-Endian byte orders with bit-level continuation visualization and raw hex stream decoding.',
    specs: [
      {
        label: 'ULEB128, SLEB128 & ZigZag Bit Inspector',
        value: 'Highlights each byte’s MSB continuation bit (bit 7) and 7-bit LSB-first payload chunk so Protobuf, WebAssembly, and DWARF encodings are crystal clear',
      },
      {
        label: 'Little-Endian vs Big-Endian Matrix',
        value: 'Displays exact 8-bit, 16-bit, 32-bit, and 64-bit representations in both host Little-Endian and network Big-Endian byte orders',
      },
      {
        label: 'Exact 64-Bit BigInt Arithmetic',
        value: 'Handles large 64-bit unsigned and negative integers (decimal or 0x hex) without JavaScript Number floating-point precision loss',
      },
      {
        label: 'Sequential Hex Stream Decoder',
        value: 'Paste raw hex bytes to unpack consecutive Varints, ZigZag integers, or fixed UInt16/UInt32 values with byte offsets and copyable code literals',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向 Protobuf、WebAssembly、gRPC 与底层网络协议开发的 64 位整数二进制编解码实验室。精确转换无符号 LEB128、有符号 SLEB128、ZigZag 编码及 8/16/32/64 位大小端字节序，并提供逐位续传比特图解与 Hex 字节流连续解包。',
    specs: [
      {
        label: 'Varint / LEB128 / ZigZag 逐位剖析',
        value: '高亮展示每个字节的最高位续传标志（MSB bit 7）与低 7 位有效载荷，直观理解 Protobuf sint64 与 WASM 变长编码',
      },
      {
        label: '定长大小端字节序实时对照',
        value: '同步输出 8/16/32/64 位小端序（x86/ARM）与大端序（网络字节序）十六进制字节，支持一键复制',
      },
      {
        label: '全量 64 位 BigInt 精确计算',
        value: '支持十进制正负数与 0x 十六进制输入，彻底避免 JS 53 位安全整数精度丢失问题',
      },
      {
        label: 'Hex 字节流顺序解包与代码片段',
        value: '粘贴原始字节流即可按偏移连续解码多个 Varint 或定长整数，并生成 \\x 转义、Uint8Array 与 Rust &[u8] 片段',
      },
    ],
  },
  ja: {
    summary:
      'Protobuf・WebAssembly・ネットワークプロトコル開発向けの 64-bit 整数バイナリ変換ラボ。ULEB128・SLEB128・ZigZag（sint64）および 8/16/32/64-bit リトル／ビッグエンディアンをビット単位で可視化し、連続 Hex ストリームのデコードにも対応します。',
    specs: [
      {
        label: 'Varint / LEB128 / ZigZag ビット分解',
        value: '各バイトの継続ビット（MSB）と 7-bit ペイロードを色分け表示し、Protobuf や WASM の可変長表現を直感的に確認できます',
      },
      {
        label: 'リトル／ビッグエンディアン対照表',
        value: '8・16・32・64 ビット固定長整数のリトルエンディアンおよびネットワークバイトオーダー（ビッグエンディアン）を一覧表示',
      },
      {
        label: '高精度 64-bit BigInt 演算',
        value: '大きな 64 ビット整数・負数・0x 16進数入力を精度落ちゼロで処理します',
      },
      {
        label: '連続 Hex ストリーム展開＆コード出力',
        value: '生の 16 進バイト列から連続する Varint や固定長整数をオフセット付きで展開し、Uint8Array や Rust &[u8] 形式でコピー可能',
      },
    ],
  },
}

export default guide
