import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visualize C/Rust struct memory alignment and wasted padding bytes on an 8-byte grid, optimize field ordering in one click, pack/unpack live binary Hex streams in Little- or Big-Endian, and export ready-to-use C, Rust, Python struct, and JavaScript DataView code.',
    specs: [
      {
        label: '8-Byte Memory Alignment & Padding Grid',
        value: 'Computes exact field offsets, internal padding, and tail alignment under Natural C ABI or #pragma pack(1/2/4) with live byte previews',
      },
      {
        label: 'One-Click Struct Field Reordering',
        value: 'Calculates exact bytes wasted by poor alignment and reorders fields by alignment descending to minimize sizeof(struct)',
      },
      {
        label: 'Live Binary Pack & Raw Hex Unpacker',
        value: 'Encodes u8–u64, i8–i64, f32/f64, bool, char[N], and bytes[N] into Hex, C uint8_t[], and Base64, or unpacks pasted hex back into fields',
      },
      {
        label: '4-Language Code Generator & Protocol Presets',
        value: 'Exports C typedef struct, Rust #[repr(C)], Python struct format strings, and JS DataView readers with WAV, UDP, and sensor presets',
      },
    ],
  },
  'zh-CN': {
    summary:
      '面向系统编程、嵌入式与二进制协议开发的 C/Rust 结构体内存对齐与二进制打包实验室。以 8 字节网格直观标出每个字段偏移与对齐填充浪费，一键重排省字节，支持大小端实时 Hex 打包/反解包及四语言代码导出。',
    specs: [
      {
        label: '8 字节内存对齐与 Padding 浪费可视化',
        value: '精确计算自然 C ABI 及 #pragma pack(1/2/4) 下的字段偏移、中间填充与尾部对齐，格子内同步展示真实打包 Hex 字节',
      },
      {
        label: '一键字段重排优化结构体体积',
        value: '自动测算当前结构体的对齐浪费字节数，点击即可按对齐粒度降序重排，直观展示优化前后的 sizeof 差值',
      },
      {
        label: '大小端实时打包与 Hex 报文反向解包',
        value: '支持 u8–u64、i8–i64、f32/f64、bool、char[N] 与 bytes[N]，实时输出 Hex、C 数组、Base64，并可粘贴十六进制流一键反解字段值',
      },
      {
        label: 'C / Rust / Python / JS 代码生成与协议模板',
        value: '内置对齐浪费示例、传感器报文、WAV RIFF 与 UDP 首部模板，一键导出 C struct、Rust #[repr(C)]、Python struct 与 JS DataView 解析器',
      },
    ],
  },
  ja: {
    summary:
      'C / Rust 構造体のメモリアライメントとパディング損失を 8 バイトグリッドで可視化。ワンクリックのフィールド最適化、リトル／ビッグエンディアンでのバイナリ Pack / Unpack、C・Rust・Python・JS DataView コード生成に対応します。',
    specs: [
      {
        label: '8 バイト単位のアライメント＆パディング可視化',
        value: '自然 C ABI や #pragma pack(1/2/4) ごとのオフセット・内部パディング・末尾パディングを実バイト値つきで表示',
      },
      {
        label: 'ワンクリック最小サイズ並び替え',
        value: 'パディング由来の無駄バイト数を自動検出し、アライメント降順ソートで削減可能な sizeof を即反映',
      },
      {
        label: 'ライブ Hex パック＆生バイト列アンパック',
        value: 'u8〜u64・i8〜i64・f32/f64・bool・char[N]・bytes[N] を Hex / C配列 / Base64 へ変換し、逆に Hex からフィールド値へ復元可能',
      },
      {
        label: '4 言語コード出力＆プロトコルプリセット',
        value: 'WAV ヘッダ・UDP ヘッダ・センサー電文などの雛形を内蔵し、C・Rust #[repr(C)]・Python struct・JS DataView コードを生成',
      },
    ],
  },
}

export default guide
