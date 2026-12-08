import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Local browser-based hexadecimal file viewer and binary inspector. Inspect UTF-8, hex, Base64, or uploaded binary files up to 64 KiB with automatic magic-byte file type detection, Shannon entropy analysis, interactive byte decoding (int/uint/float32 in LE & BE), hex/ASCII search, and xxd/C/JS/Rust/Python export.',
    specs: [
      {
        label: 'Multi-Source Input',
        value: 'Load local binary files or paste UTF-8 text, Hex strings, or Base64 payloads with built-in PNG/ELF/WASM presets',
      },
      {
        label: 'Magic Signature & Entropy',
        value: 'Detects PNG, JPEG, GIF, WebP, PDF, ZIP, GZIP, ELF, WASM, SQLite, PE/MZ headers and calculates Shannon entropy',
      },
      {
        label: 'Interactive Byte Inspector',
        value: 'Click any byte to inspect binary bits, signed/unsigned 8/16/32-bit integers, and IEEE 754 float32 in both endiannesses',
      },
      {
        label: 'Code & xxd Export',
        value: 'Export inspected byte arrays directly as xxd text dumps, C arrays, JS Uint8Array, Rust slices, or Python bytes',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地十六进制查看器与二进制转储分析工具。支持拖入本地文件或粘贴 UTF-8 / Hex / Base64 数据，自动识别文件头魔数与香农信息熵，点击任意字节即可查看大小端整数与浮点解析，并支持检索与导出为 xxd / C / JS / Rust / Python 代码数组。',
    specs: [
      {
        label: '多源输入与预设',
        value: '支持本地文件上传、UTF-8 文本、Hex 与 Base64 粘贴，内置 PNG / ELF64 / WASM 示例样本',
      },
      {
        label: '魔数嗅探与信息熵',
        value: '自动识别 PNG/JPEG/PDF/ZIP/GZIP/ELF/WASM/SQLite 等文件头签名，并实时计算香农熵与可打印字符比例',
      },
      {
        label: '字节级交互解析器',
        value: '点击任意偏移字节即可查看 8 位二进制、Int8/Uint8/16/32 以及 IEEE 754 Float32 的大端与小端值',
      },
      {
        label: '多语言字节数组导出',
        value: '一键导出为 xxd 文本转储、C unsigned char[]、JS Uint8Array、Rust [u8; N] 或 Python bytes 字面量',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ内で動作するローカル16進ダンプ・バイナリ解析ツール。UTF-8 / Hex / Base64 文字列やローカルファイルを読み込み、マジックバイトによる形式判定、シャノンエントロピー計測、クリックしたバイトのエンディアン別数値デコード、xxd / C / JS / Rust / Python 配列出力に対応します。',
    specs: [
      {
        label: '多様な入力モード',
        value: 'ローカルファイル・UTF-8・Hex・Base64 入力に加え、PNG / ELF64 / WASM のサンプルを内蔵',
      },
      {
        label: 'マジックバイト & エントロピー',
        value: 'PNG/JPEG/PDF/ZIP/GZIP/ELF/WASM/SQLite などのファイル署名を自動判定し情報エントロピーを算出',
      },
      {
        label: 'バイト単位インスペクタ',
        value: '任意のバイトをクリックして2進ビット、リトル/ビッグエンディアン整数、IEEE 754 float32 を即時確認',
      },
      {
        label: 'コード形式エクスポート',
        value: 'xxd テキスト・C 配列・JS Uint8Array・Rust スライス・Python bytes リテラルとしてそのままコピー可能',
      },
    ],
  },
}

export default guide
