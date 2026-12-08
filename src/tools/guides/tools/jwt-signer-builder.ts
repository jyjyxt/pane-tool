import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Build, sign, and verify JSON Web Tokens (JWT) locally using the browser Web Crypto API with HMAC (HS256/HS384/HS512), RSA (RS256), and ECDSA (ES256) keys—zero secrets ever leave your device.',
    specs: [
      {
        label: 'Algorithms',
        value: 'HS256, HS384, HS512 (HMAC) plus asymmetric RS256 (RSA-2048) & ES256 (P-256)',
      },
      {
        label: 'Keypair Generation',
        value: 'One-click local PKCS#8 Private Key & SPKI Public Key PEM generation via Web Crypto',
      },
      {
        label: 'Claim Helpers',
        value: 'Quick exp presets (+15m/+1h/+24h/+7d), iat refresh, UUID jti, and exp/nbf checks',
      },
      {
        label: 'Privacy',
        value: '100% offline in-browser signing and verification—keys are never transmitted',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器原生 Web Crypto API 本地签发并校验 JSON Web Token（JWT），支持 HS256/HS384/HS512 对称密钥以及 RS256/ES256 非对称 PEM 公私钥对，密钥绝不上传。',
    specs: [
      {
        label: '支持算法',
        value: 'HS256 / HS384 / HS512 (HMAC) 与 RS256 (RSA-2048) / ES256 (ECDSA P-256)',
      },
      {
        label: '密钥对生成',
        value: '一键本地生成标准 PKCS#8 私钥与 SPKI 公钥 PEM，也支持粘贴已有 PEM',
      },
      {
        label: '快捷声明',
        value: '一键填充 +15m/+1h/+24h/+7d 过期时间、刷新 iat、生成 UUID jti 及 exp/nbf 有效性检测',
      },
      {
        label: '安全隐私',
        value: '100% 浏览器本地签名与验签，绝不向任何服务器发送令牌或私钥',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ内蔵の Web Crypto API を用いて JWT の生成・署名・検証を完全ローカル実行。HS256/384/512 および RS256/ES256 の PEM 鍵ペア生成に対応します。',
    specs: [
      {
        label: '対応アルゴリズム',
        value: 'HS256 / HS384 / HS512 (HMAC)、RS256 (RSA-2048)、ES256 (ECDSA P-256)',
      },
      {
        label: '鍵ペア生成',
        value: 'ワンクリックで PKCS#8 秘密鍵・SPKI 公開鍵 PEM をブラウザ内で生成',
      },
      {
        label: 'クレーム補助',
        value: '有効期限プリセット (+15m/+1h/+24h/+7d)、iat 更新、UUID jti 追加、exp/nbf 検証',
      },
      {
        label: 'プライバシー',
        value: '署名鍵やトークンは一切外部送信せずローカルで完結',
      },
    ],
  },
}

export default guide
