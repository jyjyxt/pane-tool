import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate and inspect lexicographically sortable distributed IDs locally in your browser. Supports monotonic ULID (Crockford Base32), KSUID (Base62), and 64-bit Snowflake IDs (Twitter, Discord, Instagram, or custom epochs) with live timestamp extraction and 64-bit field breakdown.',
    specs: [
      {
        label: 'ULID with Monotonic Mode',
        value: '48-bit millisecond timestamp + 80-bit Web Crypto CSPRNG randomness, with UUIDv4-compatible 128-bit view',
      },
      {
        label: 'KSUID Base62 Engine',
        value: '27-character Base62 IDs combining a 32-bit KSUID epoch timestamp and 128-bit cryptographic random payload',
      },
      {
        label: 'Snowflake Bitfield Studio',
        value: 'Presets for Twitter, Discord, Instagram, and custom epochs with visual sign/timestamp/shard/worker/sequence bars',
      },
      {
        label: 'Batch Auto-Detect Decoder',
        value: 'Paste mixed ULID, KSUID, and Snowflake IDs line-by-line to extract UTC timestamps, Unix ms, and raw hex',
      },
    ],
  },
  'zh-CN': {
    summary:
      '浏览器本地分布式有序 ID 生成与通用解析工坊。支持单调递增 ULID（Crockford Base32）、KSUID（Base62）以及 Twitter/Discord/Instagram/自定义纪元 Snowflake 64 位雪花 ID 的批量生成、时间戳反解与二进制位段可视化拆解。',
    specs: [
      {
        label: 'ULID 单调递增生成',
        value: '48 位毫秒时间戳 + 80 位 Web Crypto 密码学随机熵，支持同毫秒单调递增并展示 128 位 UUID 兼容格式',
      },
      {
        label: 'KSUID Base62 编解码',
        value: '27 位定长 Base62 编码，内置 32 位 KSUID 纪元时间戳与 128 位随机负载十六进制提取',
      },
      {
        label: 'Snowflake 64 位位段拆解',
        value: '内置 Twitter、Discord、Instagram 与自定义纪元预设，彩色展示符号位、时间戳、分片、Worker 与序列号',
      },
      {
        label: '多格式混合自动解析',
        value: '每行粘贴任意 ULID / KSUID / Snowflake ID 即可自动识别类型并批量反解精确 UTC 时间与毫秒戳',
      },
    ],
  },
  ja: {
    summary:
      '辞書順ソート可能な分散 ID をブラウザ内で生成・解析できるローカルツール。単調増加対応 ULID（Crockford Base32）、KSUID（Base62）、Twitter/Discord/Instagram/カスタムエポックの Snowflake ID に対応し、時刻抽出と 64 ビット構成の可視化を行えます。',
    specs: [
      {
        label: '単調増加 ULID 生成',
        value: '48ビット時刻 + 80ビット Web Crypto CSPRNG 乱数を生成し、128ビット UUID 互換表現も併記',
      },
      {
        label: 'KSUID Base62 対応',
        value: '32ビット KSUID エポック時刻と 128ビット暗号学的乱数ペイロードを 27文字 Base62 で生成・復元',
      },
      {
        label: 'Snowflake ビット可視化',
        value: 'Twitter / Discord / Instagram / カスタム構成の時刻・シャード・ワーカー・シーケンスの各ビットを色分け表示',
      },
      {
        label: '一括自動判別デコーダ',
        value: 'ULID・KSUID・Snowflake が混在する複数行入力を自動判別し、UTC 日時と Unix ミリ秒を即座に抽出',
      },
    ],
  },
}

export default guide
