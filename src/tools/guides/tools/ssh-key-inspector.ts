import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect OpenSSH public keys (ssh-ed25519, ssh-rsa, ecdsa-sha2-nistp256/384/521) locally to verify SHA-256 and MD5 fingerprints, bit sizes, comments, and ssh-keygen visual randomart — or generate new ECDSA / RSA SSH keypairs offline with Web Crypto API.',
    specs: [
      {
        label: 'OpenSSH Wire Parser',
        value: 'Decodes ssh-ed25519, ssh-rsa, and ECDSA NIST-P public key blobs, validating header types, modulus/curve bit sizes, and comments',
      },
      {
        label: 'SHA-256 & MD5 Fingerprints',
        value: 'Computes both standard OpenSSH SHA256 base64 fingerprints and legacy colon-separated MD5 hex digests',
      },
      {
        label: 'Drunken Bishop Randomart',
        value: 'Renders the exact 17×9 ASCII visual fingerprint box produced by ssh-keygen -lv for fast human verification',
      },
      {
        label: 'Offline Web Crypto Keygen',
        value: 'Generates fresh ECDSA P-256, RSA-2048, or RSA-4096 OpenSSH public keys and PKCS#8 PEM private keys completely locally',
      },
    ],
  },
  'zh-CN': {
    summary:
      '本地解析与校验 OpenSSH 公钥（支持 ssh-ed25519、ssh-rsa、ecdsa-sha2-nistp256/384/521），即时计算 SHA-256 / MD5 指纹、密钥位数与 ssh-keygen -lv 可视化 Randomart 字符画，同时支持离线生成全新 ECDSA / RSA SSH 密钥对。',
    specs: [
      {
        label: 'OpenSSH 二进制格式解析',
        value: '自动解析公钥算法头、密钥位数、二进制字节长度与备注字段，校验头部类型与二进制载荷一致性',
      },
      {
        label: '双格式指纹计算',
        value: '同步输出 OpenSSH 标准 SHA256 Base64 指纹与传统冒号分隔 MD5 十六进制指纹，便于对照 GitHub / 服务器记录',
      },
      {
        label: '可视化 Randomart 字符画',
        value: '严格按照 OpenSSH Drunken Bishop 算法生成 17×9 指纹字符画，与终端 ssh-keygen -lv 完全一致',
      },
      {
        label: '浏览器离线密钥生成',
        value: '基于 Web Crypto API 本地生成 ECDSA P-256 / RSA-2048 / RSA-4096 公私钥对，私钥绝不离端',
      },
    ],
  },
  ja: {
    summary:
      'OpenSSH 公開鍵（ssh-ed25519 / ssh-rsa / ecdsa）をブラウザ内で解析し、SHA-256・MD5 フィンガープリント、鍵長、コメント、ssh-keygen -lv 互換の Randomart を即座に表示。Web Crypto API によるローカル鍵ペア生成にも対応します。',
    specs: [
      {
        label: 'OpenSSH 公開鍵デコーダー',
        value: 'ssh-ed25519 / ssh-rsa / ECDSA 公開鍵バイナリを解析し、アルゴリズム・鍵長・コメントを検証',
      },
      {
        label: 'SHA-256 / MD5 フィンガープリント',
        value: '標準の SHA256 Base64 形式と従来のコロン区切り MD5 形式の両方を瞬時に算出',
      },
      {
        label: 'Randomart ビジュアル指紋',
        value: 'ssh-keygen -lv と同じ 17×9 ASCII ランダムアートを描画して目視確認を支援',
      },
      {
        label: 'オフライン鍵ペア生成',
        value: 'ECDSA P-256 / RSA-2048 / RSA-4096 の OpenSSH 公開鍵と PKCS#8 PEM 秘密鍵を完全ローカル生成',
      },
    ],
  },
}

export default guide
