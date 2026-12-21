import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Computes MD5, SHA-1, SHA-256, SHA-384, and SHA-512 cryptographic digests simultaneously in HEX or Base64.",
    "specs": [
      {
        "label": "Algorithms",
        "value": "MD5, SHA-1, SHA-256, SHA-384, SHA-512"
      },
      {
        "label": "Output",
        "value": "Lowercase/uppercase HEX & Base64"
      },
      {
        "label": "Engine",
        "value": "Native Web Crypto API (SubtleCrypto)"
      },
      {
        "label": "Privacy",
        "value": "Hashed strictly in local memory — zero network calls"
      }
    ],
    "note": "Use SHA-256 or SHA-512 for integrity checks; MD5 and SHA-1 are provided for legacy checksum compatibility.",
    "steps": [
      "Paste text or drop a local file to compute digests simultaneously.",
      "Review MD5, SHA-1, SHA-256, SHA-384, and SHA-512 outputs in hex or uppercase.",
      "Compare against an expected checksum to verify file integrity with zero uploads."
    ],
    "faq": [
      {
        "question": "Can a SHA-256 or MD5 hash be decrypted back to the original text?",
        "answer": "No. Cryptographic hashes are one-way digests—you cannot reverse them mathematically. However, unsalted MD5/SHA hashes of weak passwords can still be cracked via rainbow tables, so always use Argon2, Scrypt, or PBKDF2 for passwords."
      },
      {
        "question": "Does hashing a file here produce the exact same result as shasum -a 256?",
        "answer": "Yes. Files are hashed byte-for-byte via standard Web Crypto API, matching macOS shasum -a 256, Linux sha256sum, and Windows CertUtil output identically."
      }
    ]
  },
  "zh-CN": {
    "summary": "在浏览器本地同时计算 MD5、SHA-1、SHA-256、SHA-384 与 SHA-512 摘要，支持 HEX 与 Base64 输出。",
    "specs": [
      {
        "label": "支持算法",
        "value": "MD5、SHA-1、SHA-256、SHA-384、SHA-512"
      },
      {
        "label": "输出格式",
        "value": "大小写 HEX 与 Base64 编码"
      },
      {
        "label": "计算引擎",
        "value": "浏览器原生 Web Crypto API（SubtleCrypto）"
      },
      {
        "label": "隐私安全",
        "value": "输入文本仅在本地内存运算，不发任何请求"
      }
    ],
    "note": "数据完整性校验建议优先使用 SHA-256 / SHA-512；MD5 与 SHA-1 仅用于兼容历史校验场景。",
    "steps": [
      "粘贴文本或拖入本地文件，一次性计算全部常用哈希值。",
      "同步查看 MD5、SHA-1、SHA-256、SHA-384 与 SHA-512 结果。",
      "直接复制摘要或与官方校验值比对，验证下载文件是否完整无篡改。"
    ],
    "faq": [
      {
        "question": "MD5 或 SHA-256 哈希值能反向「解密」出原文吗？",
        "answer": "不能。哈希是不可逆的单向摘要算法；但简单密码的不加盐 MD5/SHA 容易被彩虹表碰撞，存储用户密码应使用 Argon2、Scrypt 或 PBKDF2。"
      },
      {
        "question": "这里算出的文件 SHA-256 和命令行 shasum -a 256 一致吗？",
        "answer": "完全一致。工具直接读取本地文件原始字节流经标准 Web Crypto 计算，结果与 macOS shasum -a 256、Linux sha256sum 逐位相同。"
      }
    ]
  },
  "ja": {
    "summary": "MD5・SHA-1・SHA-256・SHA-384・SHA-512ダイジェストをHEX/Base64形式で同時にローカル計算します。",
    "specs": [
      {
        "label": "アルゴリズム",
        "value": "MD5, SHA-1, SHA-256, SHA-384, SHA-512"
      },
      {
        "label": "出力形式",
        "value": "大文字/小文字 HEX および Base64"
      },
      {
        "label": "エンジン",
        "value": "ブラウザ標準 Web Crypto API (SubtleCrypto)"
      },
      {
        "label": "プライバシー",
        "value": "入力文字列はローカルメモリ内のみでハッシュ化"
      }
    ],
    "note": "改ざん検知には SHA-256 / SHA-512 を推奨します（MD5/SHA-1 はレガシー互換用途向け）。",
    "steps": [
      "テキストを貼り付けるかローカルファイルをドロップします。",
      "MD5・SHA-1・SHA-256・SHA-384・SHA-512 のハッシュ値を同時に確認します。",
      "配布元のチェックサムと比較して改ざんや破損がないか検証できます。"
    ],
    "faq": [
      {
        "question": "MD5 や SHA-256 のハッシュ値から元の文字列を復号できますか？",
        "answer": "いいえ、暗号学的ハッシュは一方向関数であり復号できません。ただしパスワード保存には単純なハッシュではなく Argon2 や Scrypt・PBKDF2 を使用してください。"
      },
      {
        "question": "ファイルの SHA-256 は macOS の shasum -a 256 と一致しますか？",
        "answer": "はい。ファイルの生バイト列を標準 Web Crypto API で計算するため、shasum -a 256 や sha256sum と完全に一致します。"
      }
    ]
  }
}

export default guide
