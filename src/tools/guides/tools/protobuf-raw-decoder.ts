import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Decode raw Protocol Buffers (Protobuf) binary wire-format payloads from Hex or Base64 completely offline without a .proto schema. Recursively inspects varints, ZigZag sint64, fixed32/fixed64 floats, UTF-8 strings, packed arrays, and nested sub-messages while inferring a draft .proto3 definition.',
    specs: [
      {
        label: 'Schema-Less Wire Decoding',
        value: 'Parses wire types 0 (Varint), 1 (64-bit), 2 (Length-Delimited), and 5 (32-bit) with exact byte offsets and lengths',
      },
      {
        label: 'Multi-Type Interpretations',
        value: 'Simultaneously displays uint64, ZigZag sint64, signed int64, bool, IEEE-754 float/double, UTF-8 string, and packed varints',
      },
      {
        label: 'Recursive Nested Messages',
        value: 'Automatically detects embedded sub-messages inside length-delimited fields and renders an interactive collapsible tree',
      },
      {
        label: 'Draft .proto3 & JSON Export',
        value: 'Synthesizes a starter proto3 message schema and structured JSON preview directly from the decoded wire tree',
      },
    ],
  },
  'zh-CN': {
    summary:
      '无需 .proto 文件即可纯本地解析 Protocol Buffers 二进制 Wire Format 载荷（支持 Hex 与 Base64）。自动递归识别 Varint、ZigZag、Float/Double、UTF-8 字符串、Packed 数组与嵌套子消息，并反向推断 .proto3 草案与 JSON 视图。',
    specs: [
      {
        label: '完整 Wire Format 无 Schema 解析',
        value: '支持 Wire Type 0 (Varint)、1 (64-bit)、2 (Length-Delimited)、5 (32-bit)，精确标出字节偏移与长度',
      },
      {
        label: '多类型并行视图',
        value: '同一字段同步呈现 uint64、ZigZag sint64、有符号 int64、bool、IEEE-754 浮点数、UTF-8 文本与 packed 数组',
      },
      {
        label: '嵌套子消息递归展开',
        value: '自动嗅探长度分隔字段中的嵌套 Protobuf 消息并以可折叠树状结构展示',
      },
      {
        label: '自动推断 .proto3 与 JSON',
        value: '根据解析结果一键生成 proto3 结构定义草案与 JSON 预览，便于逆向联调与抓包排错',
      },
    ],
  },
  ja: {
    summary:
      '.proto スキーマなしで Protocol Buffers のバイナリ Wire Format（Hex / Base64）をローカル解析。Varint・ZigZag・Float/Double・UTF-8 文字列・Packed 配列・ネストされたサブメッセージを再帰展開し、.proto3 ドラフトと JSON を自動生成します。',
    specs: [
      {
        label: 'スキーマレス Wire デコード',
        value: 'Wire Type 0 / 1 / 2 / 5 をバイトオフセットと長さ付きで正確に分解',
      },
      {
        label: '複数型での同時解釈',
        value: 'uint64 / ZigZag sint64 / int64 / bool / float / double / UTF-8 / packed varint を一覧表示',
      },
      {
        label: 'ネスト構造の自動再帰解析',
        value: 'Length-Delimited 内の埋め込みメッセージを自動検出し折りたたみツリーで可視化',
      },
      {
        label: '.proto3 推定＆JSON 出力',
        value: '解析ツリーから proto3 メッセージ定義ドラフトと JSON プレビューを即座に生成',
      },
    ],
  },
}

export default guide
