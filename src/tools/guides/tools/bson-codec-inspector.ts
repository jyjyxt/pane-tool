import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Encode JSON or MongoDB Extended JSON v2 into BSON Spec 1.1 binary payloads, decode Hex, Base64, or multi-document mongodump .bson files, and inspect every little-endian byte range through a color-coded hex anatomy grid and ObjectId timestamp decoder.',
    specs: [
      {
        label: 'Complete Pure-TS BSON Spec 1.1 Codec',
        value:
          'Encodes and decodes Double (0x01), UTF-8 String (0x02), Embedded Document (0x03), Array (0x04), Binary with subtypes (0x05), ObjectId (0x07), Boolean (0x08), UTC Datetime (0x09), Null (0x0A), RegExp (0x0B), Int32 (0x10), Timestamp (0x11), and BigInt Int64 (0x12) with zero external dependencies',
      },
      {
        label: 'MongoDB Extended JSON v2 & Multi-Doc Streams',
        value:
          'Round-trips $oid, $date, $binary, $numberInt, $numberLong, $numberDouble, $regularExpression, and $timestamp, and parses concatenated mongodump .bson streams into Canonical EJSON, Relaxed JSON, or NDJSON / JSONL',
      },
      {
        label: 'Interactive Color-Coded Byte Anatomy',
        value:
          'Highlights Doc Size Header (int32 LE), Type Tag, C-String Key, Payload Value, and EOO (0x00) across a 16-column hex + ASCII grid synced live with the structured Field Breakdown Table',
      },
      {
        label: 'ObjectId & Binary Subtype Deep Inspector',
        value:
          'Automatically unpacks 12-byte ObjectIds into big-endian Unix creation timestamps (ISO UTC), 5-byte random process values, and 3-byte counters, plus UUID (0x04) and MD5 (0x05) binary formatting',
      },
    ],
  },
  'zh-CN': {
    summary:
      '零外部依赖的纯 TypeScript BSON 1.1 编解码与字节级剖析工具。支持 JSON / MongoDB Extended JSON v2 双向转换、Hex / Base64 / 本地 mongodump `.bson` 多文档流解析，并提供按字段着色的交互式十六进制解剖视图与 ObjectId 时间戳拆解。',
    specs: [
      {
        label: '完整 BSON 1.1 规范纯 TS 编解码器',
        value:
          '按小端序完整支持 Double (0x01)、UTF-8 字符串 (0x02)、嵌套文档 (0x03)、数组 (0x04)、Binary 子类型 (0x05)、ObjectId (0x07)、Boolean (0x08)、UTC Datetime (0x09)、Null (0x0A)、正则 (0x0B)、Int32 (0x10)、Timestamp (0x11) 与 BigInt Int64 (0x12)',
      },
      {
        label: 'MongoDB Extended JSON v2 与多文档流',
        value:
          '双向支持 $oid、$date、$binary、$numberInt、$numberLong、$regularExpression、$timestamp，可连续解码 mongodump `.bson` 多文档流并切换 Canonical EJSON、Relaxed JSON 与 NDJSON / JSONL 导出',
      },
      {
        label: '交互式彩色字节解剖与字段联动',
        value:
          '将文档长度头（int32 LE）、类型标签、C-String 键名、值载荷与 EOO (0x00) 分色呈现；悬停或点击字段表即可在 16 列 Hex/ASCII 网格中精准高亮对应字节区间',
      },
      {
        label: 'ObjectId 时间戳与 Binary 子类型拆解',
        value:
          '自动提取 12 字节 ObjectId 的 4 字节创建时间（Unix 秒与 ISO UTC）、5 字节随机值与 3 字节计数器，并格式化展示 UUID (0x04) 与 MD5 (0x05) 二进制载荷',
      },
    ],
  },
  ja: {
    summary:
      '外部依存ゼロの純 TypeScript 製 BSON 1.1 エンコーダ／デコーダ＆バイト解析ツール。JSON や MongoDB Extended JSON v2 の双方向変換、Hex / Base64 / mongodump の `.bson` マルチドキュメント読込、色分けされたバイト解剖グリッドと ObjectId タイムスタンプ抽出に対応します。',
    specs: [
      {
        label: 'BSON Spec 1.1 フル準拠の純 TS コーデック',
        value:
          'Double (0x01)・UTF-8 文字列 (0x02)・組込ドキュメント (0x03)・配列 (0x04)・Binary サブタイプ (0x05)・ObjectId (0x07)・Boolean (0x08)・UTC Datetime (0x09)・Null (0x0A)・正規表現 (0x0B)・Int32 (0x10)・Timestamp (0x11)・BigInt Int64 (0x12) をリトルエンディアンで正確に処理',
      },
      {
        label: 'Extended JSON v2＆マルチドキュメントストリーム',
        value:
          '$oid / $date / $binary / $numberInt / $numberLong / $regularExpression / $timestamp を双方向サポートし、連続した .bson ファイルを Canonical EJSON・Relaxed JSON・NDJSON で出力',
      },
      {
        label: 'インタラクティブ色分けバイト解剖ビュー',
        value:
          'ドキュメント長ヘッダ (int32 LE)・型タグ・C-String キー・値ペイロード・EOO (0x00) を色別表示。フィールド一覧のホバー／クリックで 16 進ダンプ上の正確なバイト範囲をハイライト',
      },
      {
        label: 'ObjectId 生成時刻＆Binary サブタイプ解析',
        value:
          '12 バイト ObjectId から作成日時（Unix 秒＋ISO UTC）・5 バイト乱数・3 バイトカウンタを自動抽出し、UUID (0x04) や MD5 (0x05) も見やすく整形表示',
      },
    ],
  },
}

export default guide
