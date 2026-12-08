import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Encode and decode text or raw hexadecimal bytes across RFC 4648 Base32, Base32hex, Crockford Base32, Bitcoin Base58, Base58Check (double SHA-256), Adobe ASCII85, and ZeroMQ Z85 with a live multi-encoding comparison matrix.',
    specs: [
      {
        label: 'Base32 Variants',
        value: 'RFC 4648 Standard, Extended Hex (base32hex), and human-friendly Crockford Base32',
      },
      {
        label: 'Base58 & Checksum',
        value: 'Bitcoin/IPFS Base58 plus Base58Check with real Web Crypto double SHA-256 verification',
      },
      {
        label: 'Base85 Family',
        value: 'Adobe ASCII85 (with z zero-block compression and <~...~>) and ZeroMQ Z85',
      },
      {
        label: 'Hex & Matrix',
        value: 'Switch between UTF-8 text and raw Hex bytes with expansion ratio and all-format matrix',
      },
    ],
  },
  'zh-CN': {
    summary:
      '一站式本地编解码工具，支持 RFC 4648 Base32、Base32hex、Crockford Base32、比特币 Base58、带双重 SHA-256 校验和的 Base58Check、Adobe ASCII85 与 ZeroMQ Z85，并提供全格式横向对比矩阵。',
    specs: [
      {
        label: 'Base32 家族',
        value: 'RFC 4648 标准（可选 = 填充）、Base32hex 与容错易读的 Crockford Base32',
      },
      {
        label: 'Base58 与校验',
        value: '比特币 / IPFS 字母表 Base58，以及内置真实双重 SHA-256 校验的 Base58Check',
      },
      {
        label: 'Base85 家族',
        value: '支持零块 z 压缩与 <~...~> 定界符的 Adobe ASCII85 以及 ZeroMQ Z85',
      },
      {
        label: '字节视图与矩阵',
        value: '支持 UTF-8 与 Hex 原始字节输入输出、膨胀率统计与多编码同屏对比',
      },
    ],
  },
  ja: {
    summary:
      'RFC 4648 Base32 / Base32hex / Crockford Base32、Bitcoin Base58 / Base58Check（二重 SHA-256 検証）、ASCII85、ZeroMQ Z85 をブラウザ内で高速に相互変換・一括比較できます。',
    specs: [
      {
        label: 'Base32 系',
        value: 'RFC 4648 標準（パディング切替可）、Base32hex、誤読防止 Crockford Base32',
      },
      {
        label: 'Base58 / Check',
        value: 'Bitcoin/IPFS 準拠 Base58 および Web Crypto 二重 SHA-256 チェックサム検証',
      },
      {
        label: 'Base85 系',
        value: 'Adobe ASCII85（z 圧縮・<~...~> 対応）および ZeroMQ Z85',
      },
      {
        label: 'Hex・一括比較',
        value: 'UTF-8 / 16進バイト切替、膨張率計測、全エンコード同時比較マトリクス',
      },
    ],
  },
}

export default guide
