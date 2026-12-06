import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Encrypts and decrypts text in the browser using Web Crypto AES-256-GCM with random salt, 96-bit IV, and configurable PBKDF2-SHA256 iterations.",
    "specs": [
      {
        "label": "Cipher Suite",
        "value": "AES-256-GCM with 128-bit authentication tag"
      },
      {
        "label": "Key Derivation",
        "value": "PBKDF2-SHA256 with random 16-byte salt"
      },
      {
        "label": "Payload Format",
        "value": "Self-contained Base64 PT1 string (salt + IV + ciphertext)"
      },
      {
        "label": "Privacy",
        "value": "100% browser-local Web Crypto — passphrases never leave your device"
      }
    ]
  },
  "zh-CN": {
    "summary": "使用浏览器原生 Web Crypto API 进行 AES-256-GCM 认证加解密，每次加密自动生成随机盐值与 96 位 IV，防篡改且便携易传。",
    "specs": [
      {
        "label": "加密算法",
        "value": "AES-256-GCM（带 128 位完整性认证标签）"
      },
      {
        "label": "密钥派生",
        "value": "PBKDF2-SHA256 + 16 字节随机盐值，可自定义轮数"
      },
      {
        "label": "输出格式",
        "value": "自包含 PT1 Base64 密文载荷，一键复制还原"
      },
      {
        "label": "隐私安全",
        "value": "100% 本地运算，口令与明文绝不上传网络"
      }
    ]
  },
  "ja": {
    "summary": "ブラウザ標準の Web Crypto API で AES-256-GCM 認証付き暗号化を実行します。ソルトと IV を毎回ランダム生成します。",
    "specs": [
      {
        "label": "暗号方式",
        "value": "AES-256-GCM（128ビット認証タグ付き）"
      },
      {
        "label": "鍵導出",
        "value": "PBKDF2-SHA256（16バイトランダムソルト）"
      },
      {
        "label": "形式",
        "value": "自己完結型 PT1 Base64 ペイロード"
      },
      {
        "label": "プライバシー",
        "value": "100% ローカル処理・パスフレーズ外部送信なし"
      }
    ]
  }
}

export default guide
