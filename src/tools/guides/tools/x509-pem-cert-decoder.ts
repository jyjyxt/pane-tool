import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Offline X.509 SSL/TLS certificate decoder supporting PEM chains, Base64, and binary DER files. Inspect Subject, Issuer, SAN domains/IPs, validity countdown, public key, extensions, SHA-256/SHA-1 fingerprints, and ASN.1 tree locally.',
    specs: [
      {
        label: 'Zero-Upload Privacy',
        value: 'Pure TypeScript ASN.1/DER parser runs entirely in your browser — never paste internal enterprise certificates into remote websites',
      },
      {
        label: 'Full Chain & DER Support',
        value: 'Handles multi-certificate PEM bundles as well as direct .pem, .crt, .cer, and binary .der file uploads',
      },
      {
        label: 'Rich X.509 v3 Inspection',
        value: 'Extracts Subject/Issuer DN, SAN DNS/IP/URI/Email, Basic Constraints (CA), Key Usage, EKU, and exact expiration status',
      },
      {
        label: 'Web Crypto Fingerprints & ASN.1 Tree',
        value: 'Computes real SHA-256 and SHA-1 certificate fingerprints via Web Crypto API alongside a structured ASN.1 dump and JSON export',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地运行的 X.509 SSL/TLS 证书与 PEM/DER 解析器。支持多级证书链与文件上传，离线提取 Subject、Issuer、SAN 备用域名/IP、有效期倒计时、公钥算法、v3 扩展、SHA-256/SHA-1 指纹与 ASN.1 结构树。',
    specs: [
      {
        label: '企业证书零上传解析',
        value: '纯 TypeScript 实现的 ASN.1/DER 解码器在浏览器本地执行，内网自签或生产证书绝不外传',
      },
      {
        label: '支持多级证书链与二进制 DER',
        value: '兼容包含多段 BEGIN CERTIFICATE 的完整证书链，以及 .pem / .crt / .cer / .der 文件直接读取',
      },
      {
        label: '完整 X.509 v3 关键字段提取',
        value: '清晰展示有效期剩余天数、SAN 域名与 IP、Basic Constraints (CA)、Key Usage 与 Extended Key Usage',
      },
      {
        label: 'Web Crypto 指纹与 JSON 导出',
        value: '调用浏览器原生 Web Crypto 计算真实 SHA-256 / SHA-1 指纹，并提供 ASN.1 树与结构化 JSON 一键复制',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ完結の X.509 SSL/TLS 証明書・PEM/DER デコーダー。証明書チェーンや .crt/.der ファイルから Subject・Issuer・SAN・有効期限残日数・公開鍵・v3 拡張・SHA-256/SHA-1 フィンガープリント・ASN.1 ツリーをオフライン解析。',
    specs: [
      {
        label: '完全ローカルの ASN.1/DER 解析',
        value: '社内証明書や本番 TLS 証明書を外部サーバーへ送信せず安全に中身を確認可能',
      },
      {
        label: 'マルチチェーン＆DER 読込対応',
        value: '複数証明書を含む PEM バンドルや .pem / .crt / .cer / .der ファイルの直接読み込みに対応',
      },
      {
        label: 'X.509 v3 拡張と期限チェック',
        value: '有効期限ステータス・SAN（DNS/IP）・Basic Constraints・Key Usage・EKU を一覧表示',
      },
      {
        label: 'フィンガープリント＆JSON 出力',
        value: 'Web Crypto API で SHA-256 / SHA-1 フィンガープリントを算出し、ASN.1 構造や JSON もコピー可能',
      },
    ],
  },
}

export default guide
