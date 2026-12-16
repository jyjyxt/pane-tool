import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Derive cryptographic keys locally using RFC 5869 HKDF (HMAC-SHA-256 / SHA-384 / SHA-512) with transparent Extract (PRK) and Expand (T(1)..T(N)) block inspection, Web Crypto cross-verification, official RFC test vectors, and a multi-subkey domain separation splitter.',
    specs: [
      {
        label: 'Full RFC 5869 Extract & Expand Transparency',
        value: 'Displays intermediate PRK (`HMAC(salt, IKM)`), every counter-tagged expansion block `T(1)..T(N)`, and final truncated OKM bytes',
      },
      {
        label: 'Native Web Crypto Cross-Verification',
        value: 'Cross-checks step-by-step HMAC derivation against native `crypto.subtle.deriveBits("HKDF")` and includes official RFC 5869 Appendix A test vectors',
      },
      {
        label: 'Multi-Subkey Domain Separation Splitter',
        value: 'Derive independent encryption, MAC, and IV/nonce keys simultaneously from a single master secret using distinct UTF-8 `info` labels',
      },
      {
        label: 'Flexible Encodings & Code Export',
        value: 'Accepts Hex or UTF-8 for IKM, Salt, and Info, generates CSPRNG inputs, and outputs Hex, Base64, Base64URL, JS `Uint8Array`, Rust `[u8; N]`, and JSON',
      },
    ],
  },
  'zh-CN': {
    summary:
      '基于浏览器原生 Web Crypto API 的 RFC 5869 HKDF（HMAC-SHA-256 / 384 / 512）密钥派生与调试实验室。透明拆解 Extract（PRK）与 Expand（T(1)..T(N)）每轮输出，内置官方测试向量一键校验及多子密钥域隔离派生台。',
    specs: [
      {
        label: 'Extract 与 Expand 两阶段透明拆解',
        value: '完整呈现中间伪随机密钥 PRK、带轮次计数器字节（0x01..0xNN）的每个 T(i) 块与最终 OKM 密钥材料',
      },
      {
        label: 'Web Crypto 原生交叉校验与 RFC 向量',
        value: '自动与浏览器 `crypto.subtle.deriveBits("HKDF")` 原生实现逐位比对，内置 RFC 5869 附录 A 三组官方测试向量',
      },
      {
        label: '多子密钥域隔离派生台',
        value: '在同一主密钥与 Salt 下按不同 `info` 标签同步派生加密密钥、认证 MAC 密钥与 IV/Nonce，并支持一键导出 JSON',
      },
      {
        label: '多编码输入与代码片段输出',
        value: 'IKM / Salt / Info 均支持 Hex 与 UTF-8 切换及 CSPRNG 随机生成，输出 Hex、Base64、Base64URL 与 JS/Rust 字节数组',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ標準 Web Crypto API を用いた RFC 5869 HKDF（SHA-256 / 384 / 512）鍵導出ラボ。Extract 段階の PRK と Expand 段階の各 T(i) ブロックを可視化し、公式テストベクタ検証や用途別サブ鍵の一括導出に対応します。',
    specs: [
      {
        label: 'Extract / Expand 段階の完全可視化',
        value: '中間鍵 PRK とカウンタバイト付き拡張ブロック T(1)..T(N)、最終 OKM をすべて 16 進表示でトレース可能',
      },
      {
        label: 'Web Crypto クロス検証＆公式ベクタ',
        value: 'ネイティブ `crypto.subtle.deriveBits("HKDF")` と自動照合し、RFC 5869 Appendix A の 3 テストケースをワンクリック検証',
      },
      {
        label: 'ドメイン分離サブ鍵スプリッター',
        value: '単一のマスター IKM＋Salt から異なる `info` ラベルで暗号鍵・MAC 鍵・IV を安全に同時導出し JSON コピー可能',
      },
      {
        label: '柔軟な入力形式とコード出力',
        value: 'Hex／UTF-8 入力と CSPRNG 乱数生成に対応し、Hex・Base64・Base64URL・JS/Rust バイト配列を即出力',
      },
    ],
  },
}

export default guide
