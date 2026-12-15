import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert cryptographic keys bidirectionally between JWK / JWKS JSON and PEM (SPKI Public / PKCS#8 Private) locally via Web Crypto API. Supports RSA, EC (P-256/P-384/P-521), and Ed25519 with automatic public-key derivation and RFC 7638 JWK Thumbprint (kid) calculation.',
    specs: [
      {
        label: 'Bidirectional JWK / JWKS ↔ PEM',
        value: 'Auto-detects SPKI Public PEM, PKCS#8 Private PEM, single JWK, or multi-key .well-known/jwks.json bundles',
      },
      {
        label: 'RFC 7638 JWK Thumbprints (kid)',
        value: 'Computes canonical lexicographic JSON and Base64URL/Hex SHA-256, SHA-384, and SHA-512 key thumbprints',
      },
      {
        label: 'Private-to-Public Derivation',
        value: 'Paste a private PEM or JWK to automatically derive clean public SPKI PEM, public JWK, and ready-to-host JWKS JSON',
      },
      {
        label: '100% Web Crypto Local Execution',
        value: 'Includes one-click local test keypair generators (EC P-256/384, RSA-2048, Ed25519) with zero network transmission',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器 Web Crypto API 的 JWK / JWKS 与 PEM（SPKI 公钥 / PKCS#8 私钥）双向本地转换器：支持 RSA、EC（P-256/384/521）与 Ed25519，自动从私钥派生公钥并计算标准 RFC 7638 JWK Thumbprint（kid）指纹。',
    specs: [
      {
        label: 'JWK / JWKS ↔ PEM 双向互转',
        value: '自动识别 SPKI 公钥 PEM、PKCS#8 私钥 PEM、单个 JWK 或多密钥 .well-known/jwks.json 端点集合',
      },
      {
        label: 'RFC 7638 JWK 指纹 (kid) 计算',
        value: '按规范生成字典序规范 JSON，并计算 SHA-256 / SHA-384 / SHA-512 Base64URL 与十六进制指纹',
      },
      {
        label: '私钥自动派生安全公钥与 JWKS',
        value: '输入私钥后自动剥离敏感字段，一键输出可公开分发的 SPKI PEM、Public JWK 与 JWKS 文档',
      },
      {
        label: '100% 本地 Web Crypto 零泄漏',
        value: '内置 EC P-256/P-384、RSA-2048、Ed25519 本地测试密钥生成器，敏感私钥绝不触网',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto API によりブラウザ内で JWK / JWKS JSON と PEM（SPKI 公開鍵 / PKCS#8 秘密鍵）を双方向変換。RSA・EC（P-256/384/521）・Ed25519 に対応し、秘密鍵からの公開鍵導出と RFC 7638 サムプリント（kid）計算も自動化します。',
    specs: [
      {
        label: 'JWK / JWKS ↔ PEM 双方向変換',
        value: 'SPKI 公開鍵・PKCS#8 秘密鍵 PEM・単一 JWK・複数鍵を含む .well-known/jwks.json を自動判定して変換',
      },
      {
        label: 'RFC 7638 JWK サムプリント (kid)',
        value: '正規化 JSON から SHA-256 / SHA-384 / SHA-512（Base64URL / Hex）の安定した鍵 ID を算出',
      },
      {
        label: '秘密鍵から公開鍵と JWKS を自動導出',
        value: '秘密鍵の貼り付けだけで安全な公開 SPKI PEM・公開 JWK・JWKS JSON を一括生成',
      },
      {
        label: '100% ローカル Web Crypto 処理',
        value: 'EC P-256/384・RSA-2048・Ed25519 のサンプル鍵生成機能付きで秘密鍵を一切送信しません',
      },
    ],
  },
}

export default guide
