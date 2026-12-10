import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Split sensitive secrets, seed phrases, or recovery keys into N cryptographic shares requiring any M shares to reconstruct using Shamir Secret Sharing over GF(256). Runs 100% locally with Web Crypto CSPRNG and embedded CRC-16 integrity verification.',
    specs: [
      {
        label: 'Information-Theoretic M-of-N',
        value: 'Uses GF(256) polynomial interpolation (AES irreducible polynomial 0x11B); fewer than M shares leak zero information',
      },
      {
        label: 'Web Crypto CSPRNG',
        value: 'Random polynomial coefficients are generated directly via browser crypto.getRandomValues() with zero network calls',
      },
      {
        label: 'Embedded Integrity Check',
        value: 'Stores a 16-bit CRC inside the split payload to detect corrupted, mismatched, or tampered shares upon recovery',
      },
      {
        label: 'Flexible Presets (2-to-20)',
        value: 'Quickly configure 2-of-3, 3-of-5, 4-of-7, or custom M-of-N thresholds and test reconstruction immediately',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于 GF(256) 有限域与拉格朗日插值的本地 Shamir 门限密钥分片工具（M-of-N）。可将助记词、恢复密钥或机密文本拆分为 N 份分片码，凑齐任意 M 份即可还原，少于 M 份在信息论上零泄露，并内置 CRC-16 完整性校验。',
    specs: [
      {
        label: '信息论安全 M-of-N 门限',
        value: '采用与 AES 同源的 GF(256) 不可约多项式 0x11B 构造随机多项式，少于 M 份无法推断任何明文比特',
      },
      {
        label: 'Web Crypto 真随机生成',
        value: '所有多项式随机系数均由浏览器原生 crypto.getRandomValues() 生成，纯离线无网络传输',
      },
      {
        label: '密文内置 CRC-16 校验',
        value: '校验码封装在明文载荷内部参与拆分，不泄露明文哈希，还原时自动识别篡改或混用分片',
      },
      {
        label: '支持 2–20 片与一键测试',
        value: '内置 2-of-3、3-of-5、4-of-7 等常用方案，支持逐片复制与一键代入前 M 份验证还原流程',
      },
    ],
  },
  ja: {
    summary:
      'GF(256) 有限体上の Shamir 秘密分散法（M-of-N）により、シードフレーズやマスターキーをローカルで N 枚のシェアに分割・復元。Web Crypto CSPRNG と内蔵 CRC-16 整合性検証により安全かつオフラインで完結します。',
    specs: [
      {
        label: '情報理論的安全な M-of-N 分散',
        value: 'GF(256) 多項式補間（既約多項式 0x11B）を採用し、M 枚未満のシェアからは一切の情報が漏洩しません',
      },
      {
        label: 'Web Crypto 暗号論的乱数',
        value: 'ブラウザ標準の crypto.getRandomValues() で係数を生成し、外部送信ゼロで動作',
      },
      {
        label: '内蔵 CRC-16 整合性チェック',
        value: 'ペイロード内部に CRC-16 を埋め込むことで、復元時の破損・改ざん・別シークレット混入を自動検知',
      },
      {
        label: '2〜20 シェア＆即時復元テスト',
        value: '2-of-3 / 3-of-5 / 4-of-7 プリセットと最初の M 枚を使ったワンクリック復元検証を搭載',
      },
    ],
  },
}

export default guide
