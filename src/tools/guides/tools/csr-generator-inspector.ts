import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate standards-compliant RFC 2986 (PKCS#10) SSL/TLS Certificate Signing Requests and private keys 100% locally in your browser using Web Crypto and pure TypeScript ASN.1 DER encoding, or decode any PEM/DER CSR to inspect Subject DN, SAN extensions, ASN.1 TLV trees, and cryptographically verify its self-signature.',
    specs: [
      {
        label: 'Real Web Crypto Keygen & RFC 2986 ASN.1 DER Signing',
        value: 'Generates ECDSA P-256, ECDSA P-384, RSA-2048, and RSA-4096 key pairs locally, converting IEEE P1363 ECDSA (r||s) signatures into strict ASN.1 DER SEQUENCE { INTEGER r, INTEGER s } inside PKCS#10',
      },
      {
        label: 'Full Subject DN & Multi-Type SAN Extensions',
        value: 'Encodes CN, O, OU, L, ST, PrintableString Country (C), IA5String Email, plus extensionRequest (1.2.840.113549.1.9.14) subjectAltName entries for DNS, 4-byte IPv4, 16-byte IPv6, and Email',
      },
      {
        label: 'Live Cryptographic Signature Verification & Audit',
        value: 'Imports any CSR SubjectPublicKeyInfo into crypto.subtle.verify() to validate RFC 2986 self-signatures and runs a security checklist for CN-in-SAN coverage, weak RSA keys, and SHA-1 deprecation',
      },
      {
        label: 'Exportable PEM Artifacts, OpenSSL CLI & ASN.1 TLV Tree',
        value: 'Exports .csr, masked local-only PKCS#8 .key, SPKI public key with SHA-256 fingerprint, equivalent openssl req command + .cnf config, and a collapsible ASN.1 TLV structure tree',
      },
    ],
  },
  'zh-CN': {
    summary:
      '100% 浏览器本地运行的 RFC 2986 (PKCS#10) SSL/TLS 证书签名请求（CSR）生成器与密码学验签解码器。基于 Web Crypto API 与纯 TypeScript ASN.1 DER 编解码，支持本地生成密钥对、配置多类型 SAN 扩展、导出等效 OpenSSL 命令，并对任意 PEM/DER CSR 进行实时验签与 ASN.1 树检查。',
    specs: [
      {
        label: '原生 Web Crypto 密钥生成与 RFC 2986 标准签名',
        value: '支持 ECDSA P-256/P-384 与 RSA-2048/4096 本地密钥生成，自动将 Web Crypto 原始 IEEE P1363 (r||s) 签名编码为标准 ASN.1 DER SEQUENCE { r, s } 结构',
      },
      {
        label: '完整 Subject DN 与 DNS / IPv4 / IPv6 / Email SAN 扩展',
        value: '支持 CN、O、OU、L、ST、ISO 国家代码 (C) 与邮箱字段，并在 extensionRequest (1.2.840.113549.1.9.14) 中规范编码多类型 subjectAltName 扩展',
      },
      {
        label: '实时密码学验签与安全合规检查清单',
        value: '直接解析 SPKI 公钥并调用 crypto.subtle.verify() 校验 RFC 2986 自签名真伪，同步检查 CN 是否覆盖于 SAN、密钥强度及 SHA-1 淘汰风险',
      },
      {
        label: '私钥遮罩保护、OpenSSL 对照与 ASN.1 TLV 结构树',
        value: '一键下载 .csr / .key / .cnf，私钥默认遮罩并明确标注本地离线处理，附带等效 openssl req 命令、SPKI SHA-256 指纹与可折叠 ASN.1 TLV 检查器',
      },
    ],
  },
  ja: {
    summary:
      'Web Crypto API と純粋な TypeScript 製 ASN.1 DER エンコーダにより、RFC 2986 (PKCS#10) 準拠の SSL/TLS CSR と秘密鍵を 100% ブラウザ内でローカル生成できるワークベンチ。任意の PEM/DER CSR のデコード、暗号署名検証、セキュリティ診断、ASN.1 TLV ツリー解析にも対応します。',
    specs: [
      {
        label: 'Web Crypto 鍵生成＆RFC 2986 準拠 ASN.1 DER 署名',
        value: 'ECDSA P-256 / P-384・RSA-2048 / 4096 鍵ペアをローカル生成し、IEEE P1363 形式の ECDSA 署名を厳密な ASN.1 DER SEQUENCE { r, s } へ変換して署名',
      },
      {
        label: 'Subject DN ＆ DNS / IPv4 / IPv6 / Email SAN 拡張',
        value: 'CN・O・OU・L・ST・国コード (C)・メールに加え、extensionRequest (1.2.840.113549.1.9.14) 内の subjectAltName に DNS・4バイト IPv4・16バイト IPv6・Email を正確に出力',
      },
      {
        label: 'リアルタイム暗号署名検証＆セキュリティチェックリスト',
        value: 'CSR の SPKI 公開鍵を crypto.subtle.verify() に取り込んで自己署名を検証し、SAN 内 CN カバレッジ・鍵長・SHA-1 非推奨などを自動診断',
      },
      {
        label: 'PEM/OpenSSL 出力＆折りたたみ式 ASN.1 TLV インスペクタ',
        value: '.csr / マスク付きローカル専用 PKCS#8 .key / SPKI 公開鍵＆SHA-256 指紋、同等の openssl req コマンド・.cnf 設定、ASN.1 TLV ツリーを提供',
      },
    ],
  },
}

export default guide
