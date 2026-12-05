import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Computes MD5, SHA-1, SHA-256, SHA-384, and SHA-512 cryptographic digests simultaneously in HEX or Base64.",
    specs: [
      {
        label: "Algorithms",
        value: "MD5, SHA-1, SHA-256, SHA-384, SHA-512",
      },
      {
        label: "Output",
        value: "Lowercase/uppercase HEX & Base64",
      },
      {
        label: "Engine",
        value: "Native Web Crypto API (SubtleCrypto)",
      },
      {
        label: "Privacy",
        value: "Hashed strictly in local memory — zero network calls",
      },
    ],
    note: "Use SHA-256 or SHA-512 for integrity checks; MD5 and SHA-1 are provided for legacy checksum compatibility.",
  },
  'zh-CN': {
    summary: "在浏览器本地同时计算 MD5、SHA-1、SHA-256、SHA-384 与 SHA-512 摘要，支持 HEX 与 Base64 输出。",
    specs: [
      {
        label: "支持算法",
        value: "MD5、SHA-1、SHA-256、SHA-384、SHA-512",
      },
      {
        label: "输出格式",
        value: "大小写 HEX 与 Base64 编码",
      },
      {
        label: "计算引擎",
        value: "浏览器原生 Web Crypto API（SubtleCrypto）",
      },
      {
        label: "隐私安全",
        value: "输入文本仅在本地内存运算，不发任何请求",
      },
    ],
    note: "数据完整性校验建议优先使用 SHA-256 / SHA-512；MD5 与 SHA-1 仅用于兼容历史校验场景。",
  },
  ja: {
    summary: "MD5・SHA-1・SHA-256・SHA-384・SHA-512ダイジェストをHEX/Base64形式で同時にローカル計算します。",
    specs: [
      {
        label: "アルゴリズム",
        value: "MD5, SHA-1, SHA-256, SHA-384, SHA-512",
      },
      {
        label: "出力形式",
        value: "大文字/小文字 HEX および Base64",
      },
      {
        label: "エンジン",
        value: "ブラウザ標準 Web Crypto API (SubtleCrypto)",
      },
      {
        label: "プライバシー",
        value: "入力文字列はローカルメモリ内のみでハッシュ化",
      },
    ],
    note: "改ざん検知には SHA-256 / SHA-512 を推奨します（MD5/SHA-1 はレガシー互換用途向け）。",
  },
}

export default guide
