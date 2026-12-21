import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Generates cryptographically random UUID v4, time-sortable UUID v7, and compact NanoIDs individually or in batches.",
    "specs": [
      {
        "label": "ID Types",
        "value": "UUID v4, time-ordered UUID v7, NanoID"
      },
      {
        "label": "Batch Mode",
        "value": "Single or bulk generation with one-click copy"
      },
      {
        "label": "Randomness",
        "value": "Hardware-backed crypto.getRandomValues()"
      },
      {
        "label": "Formatting",
        "value": "Toggle hyphens, uppercase & custom lengths"
      }
    ],
    "note": "Prefer UUID v7 for database primary keys to preserve chronological B-tree index locality.",
    "steps": [
      "Choose UUID v4 (random), UUID v7 (time-ordered), or NanoID.",
      "Set batch quantity, uppercase/lowercase formatting, or hyphen removal.",
      "Generate instantly via Web Crypto CSPRNG and copy single IDs or the full batch."
    ],
    "faq": [
      {
        "question": "Should I use UUID v4, UUID v7, or NanoID for database primary keys?",
        "answer": "Prefer UUID v7 for relational databases (PostgreSQL, MySQL) because its leading Unix timestamp keeps B-tree index inserts sequential and avoids random page splits. Use UUID v4 when you must hide creation time, or NanoID for shorter URL-safe IDs."
      },
      {
        "question": "What is the chance of a UUID v4 collision?",
        "answer": "UUID v4 has 122 random bits generated via Web Crypto CSPRNG. You would need to generate over 2.7 quintillion IDs to reach even a 50% chance of a single duplicate."
      }
    ]
  },
  "zh-CN": {
    "summary": "一键单个或批量生成密码学安全的 UUID v4、按时间递增的 UUID v7 以及轻量 NanoID。",
    "specs": [
      {
        "label": "标识类型",
        "value": "UUID v4、时间有序 UUID v7、NanoID"
      },
      {
        "label": "批量生成",
        "value": "支持单条或批量生成并一键全部复制"
      },
      {
        "label": "随机源",
        "value": "基于 crypto.getRandomValues() 密码学随机数"
      },
      {
        "label": "格式选项",
        "value": "可选连字符、大写与自定义长度"
      }
    ],
    "note": "数据库主键推荐选用 UUID v7，兼具全局唯一性与时间递增的 B-Tree 索引局部性。",
    "steps": [
      "选择标识符类型：UUID v4（纯随机）、UUID v7（按时间排序）或 NanoID。",
      "按需调整批量数量、大小写及是否去掉连字符。",
      "基于本地 Web Crypto CSPRNG 一键批量生成并复制。"
    ],
    "faq": [
      {
        "question": "数据库主键该选 UUID v4、UUID v7 还是 NanoID？",
        "answer": "PostgreSQL/MySQL 主键优先选 UUID v7，因为它自带递增时间戳前缀，能避免随机 UUID 导致的 B-Tree 索引页分裂；若不想暴露创建时间则用 UUID v4；短链与前端标识可选更紧凑的 NanoID。"
      },
      {
        "question": "UUID v4 会重复撞车吗？",
        "answer": "UUID v4 拥有 122 位密码学随机熵，在 Web Crypto CSPRNG 下需要生成约 270 亿亿个才有一半概率出现一次碰撞，工程中可视为唯一。"
      }
    ]
  },
  "ja": {
    "summary": "暗号論的に安全なUUID v4、時系列ソート可能なUUID v7、NanoIDを単発または一括で生成します。",
    "specs": [
      {
        "label": "ID種別",
        "value": "UUID v4、時系列順 UUID v7、NanoID"
      },
      {
        "label": "一括生成",
        "value": "1件〜複数件をワンクリック生成・一括コピー"
      },
      {
        "label": "乱数源",
        "value": "crypto.getRandomValues() による暗号論的乱数"
      },
      {
        "label": "書式調整",
        "value": "ハイフン有無・大文字化・長さ指定"
      }
    ],
    "note": "DB主キーには B-Tree インデックス効率の良い時系列順 UUID v7 が推奨されます。",
    "steps": [
      "UUID v4（ランダム）、UUID v7（時系列順）、または NanoID を選択します。",
      "一括生成数、大文字／小文字、ハイフンの有無を設定します。",
      "Web Crypto CSPRNG で即座に生成し、単体または一覧でコピーします。"
    ],
    "faq": [
      {
        "question": "DB の主キーには UUID v4・UUID v7・NanoID のどれを選ぶべきですか？",
        "answer": "RDB（PostgreSQL や MySQL）の主キーには時系列順で B-Tree インデックス断片化を抑えられる UUID v7 が推奨されます。生成時刻を隠したい場合は v4、短い URL 向け ID には NanoID が適しています。"
      },
      {
        "question": "UUID v4 が衝突（重複）する可能性はありますか？",
        "answer": "122 bit の暗号学的ランダム性を持つため、実用上の衝突確率は天文学的にゼロに近いです。"
      }
    ]
  }
}

export default guide
