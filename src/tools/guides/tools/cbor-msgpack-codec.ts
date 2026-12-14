import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Encode JSON into MessagePack or CBOR (RFC 8949), decode Hex/Base64/binary files back to formatted JSON, compare binary payload size savings side-by-side, and inspect every wire-format byte in an annotated token table.',
    specs: [
      {
        label: 'Dual MessagePack & CBOR (RFC 8949) Engine',
        value: 'Pure zero-dependency TypeScript codecs supporting integers, floats, UTF-8 strings, byte strings, arrays, maps, booleans, null, and CBOR semantic tags',
      },
      {
        label: 'Annotated Byte-Level Token Inspector',
        value: 'Breaks down every decoded structure by hex offset, byte length, protocol wire type tag, nesting depth, and decoded value',
      },
      {
        label: 'Side-by-Side Size Comparison',
        value: 'Shows minified JSON size versus MessagePack and CBOR byte sizes plus exact percentage savings in real time',
      },
      {
        label: 'Hex, Base64 & Binary File Import/Export',
        value: 'Paste Hex or Base64, import .msgpack / .cbor files directly, or download encoded binary payloads locally',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 MessagePack 与 CBOR（RFC 8949）双向编解码与字节剖析工具：支持 JSON 转二进制、Hex/Base64/文件反解为 JSON、同负载压缩率对比，并生成逐字节偏移与类型标签的 Wire Format 解析树。',
    specs: [
      {
        label: '双协议 MessagePack + CBOR 完整编解码',
        value: '零第三方依赖实现正负整数、浮点数、UTF-8 字符串、字节串、嵌套数组/Map 与 CBOR 语义标签（MT6）解析',
      },
      {
        label: '逐字节 Wire Format 结构剖析表',
        value: '按偏移量（Offset）、原始十六进制字节、协议类型标记（fixmap/MT5 等）与嵌套层级清晰展示每一项值',
      },
      {
        label: 'JSON / MessagePack / CBOR 实时体积对比',
        value: '一键查看相同数据结构在三种格式下的精确字节数与体积压缩百分比',
      },
      {
        label: '支持 Hex、Base64 与二进制文件导入导出',
        value: '可直接拖入 .msgpack / .cbor 文件调试 WebAuthn、IoT 或游戏协议包，或导出编码后的二进制文件',
      },
    ],
  },
  ja: {
    summary:
      'MessagePack と CBOR (RFC 8949) の双方向エンコード・デコードおよびバイト単位解析ツール。JSON とのサイズ比較、Hex/Base64/ファイル入出力、オフセット付き Wire Format トークン表をローカルで即座に表示します。',
    specs: [
      {
        label: 'MessagePack ＆ CBOR 両対応',
        value: '整数・浮動小数・文字列・バイト列・配列・マップ・CBOR セマンティックタグ（MT6）を完全ローカル解析',
      },
      {
        label: 'バイト単位 Wire Format トークン表',
        value: '各要素のオフセット、Raw Hex、プロトコル型タグ、ネスト階層、デコード値を一覧で可視化',
      },
      {
        label: 'リアルタイムサイズ削減率比較',
        value: 'Minified JSON・MessagePack・CBOR のバイト数と削減パーセンテージを同時に比較表示',
      },
      {
        label: 'Hex / Base64 / バイナリファイル対応',
        value: '.msgpack / .cbor ファイルの読み込みや、エンコード済みバイナリの直接ダウンロードに対応',
      },
    ],
  },
}

export default guide
