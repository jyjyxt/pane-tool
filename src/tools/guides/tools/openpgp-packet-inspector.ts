import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect OpenPGP / GPG ASCII-armored public keys, detached signatures, and encrypted messages locally in your browser. Verifies RFC 4880 CRC-24 checksums, decodes packet streams & signature subpackets, and computes v4 40-char SHA-1 fingerprints via Web Crypto.',
    specs: [
      {
        label: 'RFC 4880 / 9580 Packet Stream Parser',
        value: 'Decodes Public/Secret Keys, Subkeys, User IDs, Signatures (including key flags, expiration, issuer IDs), PKESK, and SEIPD packets',
      },
      {
        label: 'CRC-24 Armor Integrity Verification',
        value: 'Automatically validates the Radix-64 ASCII Armor CRC-24 checksum and lists all Armor headers (Version, Comment)',
      },
      {
        label: 'Local v4 SHA-1 Fingerprint & Key ID',
        value: 'Computes the exact 40-character RFC 4880 v4 SHA-1 fingerprint and 64-bit long Key ID locally via Web Crypto API',
      },
      {
        label: 'Built-In Samples & File Import',
        value: 'Load .asc / .gpg / .pgp / .sig files or test with included Ed25519 key, RSA signature, and encrypted message blocks',
      },
    ],
  },
  'zh-CN': {
    summary:
      '100% 浏览器本地 OpenPGP / GPG 密钥、签名与加密数据包剖析器：校验 RFC 4880 ASCII Armor CRC-24 校验和，逐层拆解密钥/子密钥、User ID、签名子包及权限标志，并通过 Web Crypto 本地计算 40 位 v4 SHA-1 指纹与 Key ID。',
    specs: [
      {
        label: 'RFC 4880 / 9580 数据包逐层解析',
        value: '精准解析公钥/子密钥、用户身份 (UID)、签名算法与子包（创建时间、过期天数、Key Flags、签发者 ID）及加密会话包',
      },
      {
        label: 'CRC-24 完整性校验',
        value: '自动核验 ASCII Armor 尾部 `=xxxx` CRC-24 校验码并提取 Version / Comment 等头部信息',
      },
      {
        label: '本地计算 40 位 SHA-1 指纹与 Key ID',
        value: '使用浏览器原生 Web Crypto 按规范计算主密钥与子密钥的 40 位指纹和 16 位长 Key ID，零数据上传',
      },
      {
        label: '文件导入与一键示例',
        value: '支持导入本地 .asc / .gpg / .pgp 文件，内置 Ed25519 公钥、RSA 分离签名与加密消息示例一键体验',
      },
    ],
  },
  ja: {
    summary:
      'OpenPGP / GPG の ASCII Armor 公開鍵・分離署名・暗号化メッセージをブラウザ内でローカル解析。RFC 4880 CRC-24 チェックサム検証、パケット＆サブパケット分解、Web Crypto による 40 桁 v4 SHA-1 フィンガープリント算出に対応します。',
    specs: [
      {
        label: 'RFC 4880 / 9580 パケットストリーム解析',
        value: '公開鍵・サブ鍵・ユーザー ID・署名サブパケット（有効期限・Key Flags・Issuer ID）・暗号化パケットを詳細表示',
      },
      {
        label: 'CRC-24 チェックサム自動検証',
        value: 'ASCII Armor 末尾の CRC-24 整合性をリアルタイム検証し、ヘッダ情報とバイナリサイズを確認',
      },
      {
        label: 'ローカル v4 SHA-1 フィンガープリント算出',
        value: 'Web Crypto API を用いて 40 桁の主鍵フィンガープリントと 64-bit 長鍵 ID を完全オフライン計算',
      },
      {
        label: '.asc / .gpg 読込＆サンプル搭載',
        value: 'ローカルファイルの読込に加え、Ed25519 公開鍵・RSA 署名・暗号化メッセージの即試用サンプルを内蔵',
      },
    ],
  },
}

export default guide
