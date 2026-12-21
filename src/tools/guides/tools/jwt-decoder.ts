import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  "en": {
    "summary": "Decodes JSON Web Tokens into formatted Header, Payload, and Signature views with automatic iat/exp expiration checks.",
    "specs": [
      {
        "label": "Decoded Parts",
        "value": "Header JSON, Payload claims & Base64URL signature"
      },
      {
        "label": "Time Checks",
        "value": "Human-readable exp/iat/nbf & expiration status"
      },
      {
        "label": "Compatibility",
        "value": "HS256, RS256, ES256 & standard RFC 7519 JWTs"
      },
      {
        "label": "Security",
        "value": "Tokens stay strictly local — safe for production debug"
      }
    ],
    "note": "Decoding inspects Base64URL claims locally without verifying the cryptographic signature against a secret or JWKS key.",
    "steps": [
      "Paste a 3-part JWT (header.payload.signature) into the token field.",
      "Inspect the decoded JSON header (alg, kid) and payload claims (sub, iss, aud, iat, exp).",
      "Check the live expiration status badge and human-readable UTC/local timestamps."
    ],
    "faq": [
      {
        "question": "Does decoding a JWT verify that its signature is authentic?",
        "answer": "No. JWT headers and payloads are only Base64URL-encoded, so anyone can read them without a key. Always verify the cryptographic signature on your backend before trusting any claim."
      },
      {
        "question": "Why are exp, iat, and nbf shown as 10-digit numbers?",
        "answer": "RFC 7519 defines NumericDate claims as Unix epoch timestamps in UTC seconds. The inspector automatically converts them into readable local and UTC dates and flags expired tokens."
      },
      {
        "question": "Is it safe to inspect live Bearer access tokens here?",
        "answer": "Yes. Decoding happens purely in browser RAM with zero server calls, though as general hygiene you should still avoid pasting long-lived production secrets on shared machines."
      }
    ]
  },
  "zh-CN": {
    "summary": "本地解析 JSON Web Token 的 Header、Payload 与 Signature，并自动换算 iat/exp 过期时间状态。",
    "specs": [
      {
        "label": "解析结构",
        "value": "Header JSON、Payload 声明与 Base64URL 签名段"
      },
      {
        "label": "时间校验",
        "value": "自动转换 exp/iat/nbf 并标示是否过期"
      },
      {
        "label": "兼容性",
        "value": "兼容 HS256、RS256、ES256 等标准 RFC 7519 JWT"
      },
      {
        "label": "安全边界",
        "value": "令牌仅在本地解析，可放心排查线上认证问题"
      }
    ],
    "note": "本工具在本地解码展示 Base64URL 载荷内容，不会在未提供密钥/公钥的情况下校验数字签名真伪。",
    "steps": [
      "将三段式 JWT 令牌（header.payload.signature）粘贴到输入框。",
      "即时查看解码后的 Header（alg、kid 等）与 Payload 声明（sub、iss、aud、iat、exp）。",
      "核对自动换算的本地/UTC 时间戳与过期状态标记。"
    ],
    "faq": [
      {
        "question": "不需要密钥就能解码 JWT，那解码成功代表令牌合法吗？",
        "answer": "不代表。JWT 的 Header 和 Payload 只是 Base64URL 编码而非加密，任何人都能解码查看；真正防篡改必须由服务端使用密钥校验第三段 Signature。"
      },
      {
        "question": "Payload 里的 exp、iat、nbf 为什么是 10 位数字？",
        "answer": "RFC 7519 规定这些时间字段统一采用秒级 UTC Unix 时间戳。工具会自动将其换算为可读日期，并标出是否已过期。"
      },
      {
        "question": "把线上真实的 Bearer Token 贴进来会不会泄露？",
        "answer": "所有 Base64URL 解码都在浏览器本地内存执行，零网络上报；但在公共电脑上使用后仍建议及时清空页面。"
      }
    ]
  },
  "ja": {
    "summary": "JWTのHeader・Payload・Signatureを整形表示し、iat/expなどの有効期限ステータスを自動判定します。",
    "specs": [
      {
        "label": "解析内容",
        "value": "Header JSON、Payload クレーム、Base64URL 署名"
      },
      {
        "label": "期限確認",
        "value": "exp/iat/nbf の日時変換と期限切れ判定"
      },
      {
        "label": "互換性",
        "value": "HS256, RS256, ES256 など標準 RFC 7519 JWT"
      },
      {
        "label": "安全性",
        "value": "トークンはローカルのみで解析・外部送信ゼロ"
      }
    ],
    "note": "ローカルでBase64URL内容をデコード表示します（秘密鍵やJWKSによる署名検証は行いません）。",
    "steps": [
      "3部構成の JWT（header.payload.signature）を入力欄に貼り付けます。",
      "デコードされた Header（alg・kid）と Payload（sub・iss・exp など）を確認します。",
      "自動変換されたローカル／UTC 日時と有効期限ステータスをチェックします。"
    ],
    "faq": [
      {
        "question": "鍵なしで JWT をデコードできるのはなぜですか？署名検証も行われますか？",
        "answer": "JWT のヘッダーとペイロードは暗号化ではなく Base64URL エンコードされているだけなので誰でも読めます。ただし署名の正当性は必ずサーバー側で秘密鍵／公開鍵を使って検証する必要があります。"
      },
      {
        "question": "exp や iat が 10 桁の数値なのはなぜですか？",
        "answer": "RFC 7519 では秒単位の UTC Unix タイムスタンプと定義されています。本ツールでは自動的に可読日時と期限切れ判定を表示します。"
      },
      {
        "question": "本番の Bearer トークンを貼り付けても外部送信されませんか？",
        "answer": "はい。デコード処理はブラウザ内メモリのみで完結し、外部通信は一切発生しません。"
      }
    ]
  }
}

export default guide
