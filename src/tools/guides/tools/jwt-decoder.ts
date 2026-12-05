import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Decodes JSON Web Tokens into formatted Header, Payload, and Signature views with automatic iat/exp expiration checks.",
    specs: [
      {
        label: "Decoded Parts",
        value: "Header JSON, Payload claims & Base64URL signature",
      },
      {
        label: "Time Checks",
        value: "Human-readable exp/iat/nbf & expiration status",
      },
      {
        label: "Compatibility",
        value: "HS256, RS256, ES256 & standard RFC 7519 JWTs",
      },
      {
        label: "Security",
        value: "Tokens stay strictly local — safe for production debug",
      },
    ],
    note: "Decoding inspects Base64URL claims locally without verifying the cryptographic signature against a secret or JWKS key.",
  },
  'zh-CN': {
    summary: "本地解析 JSON Web Token 的 Header、Payload 与 Signature，并自动换算 iat/exp 过期时间状态。",
    specs: [
      {
        label: "解析结构",
        value: "Header JSON、Payload 声明与 Base64URL 签名段",
      },
      {
        label: "时间校验",
        value: "自动转换 exp/iat/nbf 并标示是否过期",
      },
      {
        label: "兼容性",
        value: "兼容 HS256、RS256、ES256 等标准 RFC 7519 JWT",
      },
      {
        label: "安全边界",
        value: "令牌仅在本地解析，可放心排查线上认证问题",
      },
    ],
    note: "本工具在本地解码展示 Base64URL 载荷内容，不会在未提供密钥/公钥的情况下校验数字签名真伪。",
  },
  ja: {
    summary: "JWTのHeader・Payload・Signatureを整形表示し、iat/expなどの有効期限ステータスを自動判定します。",
    specs: [
      {
        label: "解析内容",
        value: "Header JSON、Payload クレーム、Base64URL 署名",
      },
      {
        label: "期限確認",
        value: "exp/iat/nbf の日時変換と期限切れ判定",
      },
      {
        label: "互換性",
        value: "HS256, RS256, ES256 など標準 RFC 7519 JWT",
      },
      {
        label: "安全性",
        value: "トークンはローカルのみで解析・外部送信ゼロ",
      },
    ],
    note: "ローカルでBase64URL内容をデコード表示します（秘密鍵やJWKSによる署名検証は行いません）。",
  },
}

export default guide
