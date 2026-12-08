import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate RSA, ECDSA, and Ed25519 public/private keypairs locally with the browser Web Crypto API. Export SPKI/PKCS#8 PEM and JWK keys, inspect SHA-256 fingerprints, and test digital signing, verification, or RSA-OAEP encryption offline.',
    specs: [
      {
        label: 'Supported Algorithms',
        value: 'ECDSA (P-256/384/521), Ed25519, RSA-PSS, RSASSA-PKCS1-v1_5, and RSA-OAEP (2048–4096 bit)',
      },
      {
        label: 'Key Export Formats',
        value: 'Instant SPKI Public PEM, PKCS#8 Private PEM, JWK JSON, SHA-256 fingerprint, and file downloads',
      },
      {
        label: 'Sign & Verify Lab',
        value: 'Sign arbitrary UTF-8 messages in Base64 or Hex and verify with active or external SPKI PEM keys',
      },
      {
        label: '100% Local Privacy',
        value: 'Uses native crypto.subtle directly in your browser tab — private keys never touch any network',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器原生 Web Crypto API 离线生成 RSA、ECDSA 与 Ed25519 公私钥对。支持导出 SPKI/PKCS#8 PEM 与 JWK 格式、查看 SHA-256 公钥指纹，并内置消息数字签名/验签与 RSA-OAEP 公私钥加解密测试。',
    specs: [
      {
        label: '主流非对称算法',
        value: '支持 ECDSA (P-256/384/521)、Ed25519、RSA-PSS、RSASSA-PKCS1-v1_5 与 RSA-OAEP (2048–4096 位)',
      },
      {
        label: '多格式密钥导出',
        value: '同步输出标准 SPKI 公钥 PEM、PKCS#8 私钥 PEM、JWK JSON、SHA-256 指纹并支持一键下载',
      },
      {
        label: '签名与加解密联调',
        value: '支持 Base64/Hex 签名与验签（可粘贴外部公钥 PEM），以及 RSA-OAEP 原文加密/解密验证',
      },
      {
        label: '零上传纯本地',
        value: '完全调用浏览器原生 crypto.subtle 计算，私钥绝不离开当前标签页',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ標準の Web Crypto API で RSA・ECDSA・Ed25519 鍵ペアをローカル生成。SPKI/PKCS#8 PEM や JWK 出力、SHA-256 フィンガープリント確認に加え、署名・検証および RSA-OAEP 暗号化/復号テストに対応します。',
    specs: [
      {
        label: '対応アルゴリズム',
        value: 'ECDSA (P-256/384/521)・Ed25519・RSA-PSS・RSASSA-PKCS1-v1_5・RSA-OAEP (2048–4096bit)',
      },
      {
        label: '鍵エクスポート',
        value: 'SPKI/PKCS#8 PEM・JWK JSON・SHA-256 フィンガープリント表示とファイル保存に対応',
      },
      {
        label: '署名・暗号化テスト',
        value: 'Base64/Hex での署名・外部公開鍵検証、および RSA-OAEP の暗号化/復号を即座に確認',
      },
      {
        label: '完全ローカル処理',
        value: 'crypto.subtle のみで動作し、秘密鍵がサーバーへ送信されることはありません',
      },
    ],
  },
}

export default guide
