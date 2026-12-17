import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect, audit, encrypt, and decrypt 5-segment RFC 7516 JSON Web Encryption (JWE) tokens 100% locally via the native Web Crypto API. Supports dir, A128KW, A256KW, RSA-OAEP, RSA-OAEP-256, and PBES2-HS256+A128KW with AES-GCM authenticated encryption.',
    specs: [
      {
        label: '5-Segment Compact JWE Anatomy & Audit',
        value: 'Splits and validates Protected Header, Encrypted Key, IV, Ciphertext, and Auth Tag with byte-length and RFC 7518 security checks',
      },
      {
        label: '6 Key Management Algorithms (Web Crypto)',
        value: 'Encrypt and decrypt locally with dir, A128KW, A256KW, RSA-OAEP, RSA-OAEP-256, and PBES2-HS256+A128KW using A256GCM or A128GCM',
      },
      {
        label: 'Strict RFC 7516 AAD & GCM Tag Verification',
        value: 'Binds ASCII(BASE64URL(Protected Header)) as AES-GCM Additional Authenticated Data so header tampering is caught immediately',
      },
      {
        label: 'Built-In Key Generators & Live Demos',
        value: 'Generate CSPRNG symmetric keys (Base64URL/Hex/JWK) or RSA-2048 PEM pairs in one click, and export both Compact and Flattened JSON JWEs',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器原生 Web Crypto API 的纯本地 RFC 7516 JWE（JSON Web Encryption）五段式加密令牌解析、加密与验签解密实验室。支持 dir、A128KW/A256KW、RSA-OAEP/RSA-OAEP-256 与 PBES2 口令模式，零密钥外传。',
    specs: [
      {
        label: '五段式 JWE 结构拆解与规范审计',
        value: '自动拆分 Protected Header、Encrypted Key、IV、Ciphertext 与 Auth Tag，校验字节长度、算法组合及弱算法风险',
      },
      {
        label: '覆盖 6 种主流密钥管理算法',
        value: '原生支持 dir 直连对称密钥、A128KW/A256KW 密钥封装、RSA-OAEP(-256) 非对称加密与 PBES2-HS256+A128KW 口令派生',
      },
      {
        label: '严格遵循 RFC 7516 AAD 与 GCM 认证',
        value: '自动将 Base64URL Protected Header 作为 AES-GCM 附加认证数据 (AAD)，任何头部或密文篡改都会即时校验失败',
      },
      {
        label: '一键生成测试密钥、RSA-2048 与双格式输出',
        value: '支持 Base64URL/Hex/JWK 对称密钥与 RSA-2048 PEM 密钥对一键生成，同时输出 Compact 与 Flattened JSON 两种 JWE 格式',
      },
    ],
  },
  ja: {
    summary:
      'ネイティブ Web Crypto API で RFC 7516 JWE（5 セグメント暗号化 JWT）をローカル完結で解析・監査・暗号化・復号。dir・A128KW/A256KW・RSA-OAEP(-256)・PBES2-HS256+A128KW と AES-GCM 認証付き暗号に対応します。',
    specs: [
      {
        label: '5 セグメント構造解析＆RFC 7518 チェック',
        value: 'Protected Header・Encrypted Key・IV・Ciphertext・Auth Tag を分解し、バイト長や非推奨アルゴリズムを自動診断',
      },
      {
        label: '6 種の鍵管理アルゴリズムをローカル実行',
        value: 'dir・A128KW・A256KW・RSA-OAEP・RSA-OAEP-256・PBES2-HS256+A128KW と A256GCM / A128GCM をブラウザ内で完結',
      },
      {
        label: 'RFC 7516 準拠の AAD＆GCM タグ検証',
        value: 'Protected Header の Base64URL 文字列を AES-GCM の追加認証データ (AAD) として検証し、改ざんを確実に検知',
      },
      {
        label: '鍵生成＆Compact / JSON デュアル出力',
        value: 'CSPRNG 共通鍵（Base64URL/Hex/JWK）と RSA-2048 PEM 鍵ペアをワンクリック生成し、即座に復号テスト可能',
      },
    ],
  },
}

export default guide
