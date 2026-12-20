import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate cryptographically valid, RFC 5280 ASN.1 DER X.509 v3 self-signed certificates and two-tier Local Dev Root CA + Signed Leaf chains completely inside your browser via WebCrypto. Configure ECDSA P-256/P-384 or RSA-2048 keys, Subject DN, DNS/IPv4/IPv6 Subject Alternative Names, Basic Constraints, Key Usage, Extended Key Usage, and SKI/AKI extensions, then inspect fingerprints and copy OS trust or OpenSSL verification commands.',
    specs: [
      {
        label: 'Real ASN.1 DER X.509 v3 & WebCrypto Signing',
        value: 'Builds strict DER-encoded TBSCertificates and signs them locally via crypto.subtle using ECDSA P-256 (SHA-256), ECDSA P-384 (SHA-384), or RSA-2048 (RSASSA-PKCS1-v1_5 SHA-256), with proper IEEE P1363-to-DER ECDSA signature conversion and PKCS#8/SPKI key exports',
      },
      {
        label: 'Single Cert & Local Dev Root CA Chain Modes',
        value: 'Switch between a single self-signed dev HTTPS certificate or a full Root CA + CA-signed Leaf bundle outputting Leaf Cert, Leaf Key, Root CA Cert, Root CA Key, and fullchain.pem with linked Authority/Subject Key Identifiers',
      },
      {
        label: 'Full X.509 v3 Extensions & Presets',
        value: 'Encodes critical basicConstraints (with optional pathLenConstraint), critical keyUsage bit strings, extKeyUsage (serverAuth, clientAuth, codeSigning, emailProtection), multi-type SAN (DNS, IPv4, IPv6), and SHA-1 SKI/AKI, with four one-click dev presets',
      },
      {
        label: 'Fingerprints, Downloads & OS Trust Snippets',
        value: 'Displays SHA-256/SHA-1 fingerprints, hex serial numbers, validity windows, and ready-to-run OpenSSL verify, macOS Keychain, Linux update-ca-certificates, Windows certutil, and Node.js NODE_EXTRA_CA_CERTS commands',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地基于 WebCrypto 生成符合 RFC 5280 ASN.1 DER 标准的 X.509 v3 自签名证书，以及「本地开发根 CA + CA 签发叶子证书」双层证书链。支持 ECDSA P-256/P-384 与 RSA-2048 算法、主题 DN、DNS/IPv4/IPv6 多类型 SAN、Basic Constraints、Key Usage、EKU 及 SKI/AKI 扩展，并即时输出指纹、下载包与各平台信任命令。',
    specs: [
      {
        label: '真 ASN.1 DER 编码与 WebCrypto 签名',
        value: '严格按照 X.509 v3 规范构造 DER 字节流并在浏览器内存中调用 crypto.subtle 签发，支持 ECDSA P-256 (SHA-256)、ECDSA P-384 (SHA-384)（自动完成 IEEE P1363 到 ASN.1 DER 签名转换）与 RSA-2048 (SHA-256)',
      },
      {
        label: '单证书与本地根 CA + 叶子链双模式',
        value: '既可一键生成本地开发单张自签名 HTTPS 证书，也可生成完整的根 CA 与受签发叶子证书套件，导出 Leaf Cert、Leaf Key、Root CA Cert、Root CA Key 及 fullchain.pem',
      },
      {
        label: '完整 X.509 v3 扩展与开发预设',
        value: '内置 critical basicConstraints（含可选路径长度限制）、critical keyUsage 位串、extKeyUsage（serverAuth/clientAuth/codeSigning/emailProtection）、DNS/IPv4/IPv6 SAN 及 SHA-1 SKI/AKI 链式匹配，附带 4 套常用预设',
      },
      {
        label: '指纹检视、一键下载与 DevOps 命令',
        value: '实时展示 SHA-256 / SHA-1 指纹、十六进制序列号与有效期，并提供 OpenSSL 验签、macOS 钥匙串、Linux CA 更新、Windows certutil 与 Node.js NODE_EXTRA_CA_CERTS 信任命令',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ内の WebCrypto のみで RFC 5280 準拠の ASN.1 DER X.509 v3 自己署名証明書、および「ローカル開発用ルート CA＋署名済みリーフ証明書」チェーンを生成する完全オフライン工房です。ECDSA P-256/P-384・RSA-2048、Subject DN、DNS/IPv4/IPv6 の SAN、各種 X.509 v3 拡張、フィンガープリント確認、OS 信頼ストア登録コマンドまで一括対応します。',
    specs: [
      {
        label: '厳密な ASN.1 DER X.509 v3 ＆ WebCrypto 署名',
        value: 'crypto.subtle を用いて ECDSA P-256 (SHA-256)、ECDSA P-384 (SHA-384)（IEEE P1363 から ASN.1 DER への署名変換込み）、RSA-2048 (SHA-256) でローカル署名し、SPKI / PKCS#8 PEM を生成',
      },
      {
        label: '単体自己署名 ＆ ルート CA＋リーフ証明書チェーン',
        value: '手軽な単体開発用証明書モードに加え、ルート CA と CA 署名済みリーフ証明書を同時発行するモードを搭載し、Leaf / Root CA 証明書・秘密鍵および fullchain.pem を出力',
      },
      {
        label: 'X.509 v3 拡張フィールドと実践プリセット',
        value: 'critical basicConstraints（pathLenConstraint 対応）、critical keyUsage、extKeyUsage（serverAuth / clientAuth / codeSigning / emailProtection）、DNS・IPv4・IPv6 対応 SAN、SHA-1 SKI/AKI 紐付けと 4 種のプリセットを搭載',
      },
      {
        label: 'フィンガープリント・書き出し・信頼登録スニペット',
        value: 'SHA-256 / SHA-1 フィンガープリントとシリアル番号を表示し、OpenSSL 検証・macOS Keychain・Linux update-ca-certificates・Windows certutil・Node.js NODE_EXTRA_CA_CERTS コマンドを即座にコピー可能',
      },
    ],
  },
}

export default guide
