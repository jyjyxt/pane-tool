import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Interactive two-party ECDH (P-256, P-384, P-521) & X25519 key agreement and end-to-end encryption lab powered by Web Crypto API. Independently derive shared secrets on Alice and Bob sides, compare 60-digit safety numbers, stretch session keys via HKDF-SHA-256, and test AES-256-GCM tamper detection.',
    specs: [
      {
        label: 'NIST Curves & X25519 Key Agreement',
        value: 'Generate ephemeral P-256, P-384, P-521, or X25519 keypairs locally and paste external peer public JWKs for real cross-device handshakes',
      },
      {
        label: 'Dual-Side Diffie-Hellman Proof & Safety Number',
        value: 'Computes ECDH(Alice.priv, Bob.pub) and ECDH(Bob.priv, Alice.pub) independently, verifies byte-level equality, and builds a 60-digit SHA-256 fingerprint',
      },
      {
        label: 'HKDF-SHA-256 → AES-256-GCM E2EE Channel',
        value: 'Derives a 256-bit AES-GCM session key with editable salt and info context, encrypts with AAD, and decrypts on Bob’s side',
      },
      {
        label: '1-Bit Tamper Test & Web Crypto Code Export',
        value: 'Flip a single bit in the wire ciphertext to watch AEAD authentication reject tampering, plus copy clean TypeScript Web Crypto code',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器原生 Web Crypto API 的 Alice ↔ Bob 椭圆曲线密钥协商与端到端加密实验室。支持 P-256/P-384/P-521 与 X25519 临时密钥对、双端独立共享密钥比对、60 位防中间人安全码、HKDF-SHA-256 会话密钥派生与 AES-256-GCM 篡改检测。',
    specs: [
      {
        label: '多椭圆曲线 ECDH 与 X25519 密钥对',
        value: '本地即时生成 P-256、P-384、P-521 或 X25519 临时密钥对，公钥 JWK 支持直接编辑或粘贴真实对端公钥进行协商',
      },
      {
        label: '双端独立验算 + 60 位防中间人安全码',
        value: '分别独立计算 Alice 与 Bob 的共享密钥并验证逐字节一致，同时输出类 Signal 的 60 位 SHA-256 安全指纹',
      },
      {
        label: 'HKDF-SHA-256 派生与 AES-256-GCM 端到端加密',
        value: '自定义 Salt 与 Info 派生 256 位会话密钥，附加 AAD 认证数据完成完整加密信封传输与 Bob 端解密验签',
      },
      {
        label: '1 比特篡改演示与 TypeScript 工程代码',
        value: '一键翻转密文 1 比特直观演示 AEAD 鉴权拒绝机制，并附带可直接复用的 Web Crypto TypeScript 握手代码',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto API によるローカル完結の ECDH（P-256/P-384/P-521）＆ X25519 鍵共有・E2EE 検証ラボ。Alice / Bob 両端の独立した共有鍵導出、60桁セーフティナンバー照合、HKDF-SHA-256、AES-256-GCM 改ざん検知を体感できます。',
    specs: [
      {
        label: 'NIST 曲線＆X25519 エフェメラル鍵生成',
        value: 'P-256 / P-384 / P-521 / X25519 の鍵ペアをローカル生成し、外部ピアの公開鍵 JWK を貼り付けて検証可能',
      },
      {
        label: '両端独立 DH 検証＆60桁セーフティナンバー',
        value: 'Alice・Bob 双方で独立算出した共有シークレットの一致を証明し、MITM 対策用 SHA-256 指紋を表示',
      },
      {
        label: 'HKDF-SHA-256 → AES-256-GCM 暗号通信',
        value: '任意の Salt・Info でセッション鍵を導出し、AAD 付き暗号文エンベロープの作成と Bob 側復号を実行',
      },
      {
        label: '1ビット改ざん検知テスト＆実装コード出力',
        value: '暗号文を1ビット反転させて GCM 認証タグ拒否を即確認でき、TypeScript Web Crypto コードもコピー可能',
      },
    ],
  },
}

export default guide
