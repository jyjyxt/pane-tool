import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Decode ASN.1 DER / PEM / Base64 / Hex binary payloads into an interactive Tag-Length-Value (TLV) tree with 55+ resolved OIDs, encapsulated BIT/OCTET STRING inspection, synchronized hex byte highlighting, and an ECDSA DER ↔ IEEE P1363 (R||S) converter.',
    specs: [
      {
        label: 'Recursive X.690 TLV Decoder',
        value: 'Parses SEQUENCE, SET, INTEGER, BIT/OCTET STRING, OID, UTCTime, GeneralizedTime, and context-specific tags with automatic PEM/Base64/Hex detection',
      },
      {
        label: 'Synchronized Hex & ASCII Byte Map',
        value: 'Click any tree node to highlight its exact Tag+Length header bytes and Value payload range inside the hex dump',
      },
      {
        label: 'Built-In OID & Encapsulation Resolver',
        value: 'Resolves common RSA, ECDSA, Ed25519, SHA, X.500 DN, PKCS#7/9, and X.509 extension OIDs and peeks inside encapsulated BIT/OCTET STRINGs',
      },
      {
        label: 'ECDSA DER ↔ IEEE P1363 Converter',
        value: 'Converts P-256, secp256k1, P-384, and P-521 signatures between OpenSSL/Go ASN.1 DER and Web Crypto/JWT raw R||S',
      },
    ],
  },
  'zh-CN': {
    summary:
      '本地解析 ASN.1 DER / PEM / Base64 / 十六进制二进制数据：输出可折叠 Tag-Length-Value（TLV）结构树、55+ 常见 OID 语义翻译、BIT/OCTET STRING 嵌套透视、联动十六进制字节高亮，以及 ECDSA DER ↔ IEEE P1363 (R||S) 签名格式互转。',
    specs: [
      {
        label: '递归 X.690 TLV 结构解析',
        value: '自动识别 PEM、Base64 与 Hex 输入，精准拆解 SEQUENCE、INTEGER、OID、时间及上下文标签',
      },
      {
        label: '树节点与十六进制字节联动高亮',
        value: '点击树中任意节点即可在右侧 Hex Dump 中区分高亮 Tag+Length 头部区间与 Value 负载字节',
      },
      {
        label: 'OID 词典与嵌套封装透视',
        value: '自动翻译常见 RSA / ECDSA / Ed25519 / X.500 DN / X.509 扩展 OID，并自动展开公钥 BIT STRING 内部结构',
      },
      {
        label: 'ECDSA DER ↔ P1363 原始 R||S 互转',
        value: '支持 P-256 / secp256k1 / P-384 / P-521，轻松打通 OpenSSL/Go DER 签名与 Web Crypto/JWT 签名格式',
      },
    ],
  },
  ja: {
    summary:
      'ASN.1 DER / PEM / Base64 / 16進バイナリをインタラクティブな TLV ツリーへローカル解析。主要 OID の自動解決、BIT/OCTET STRING 内部のネスト展開、連動 16進バイトハイライト、ECDSA DER ↔ IEEE P1363 (R||S) 変換を搭載します。',
    specs: [
      {
        label: '再帰 X.690 TLV デコーダー',
        value: 'PEM・Base64・Hex を自動判定し、SEQUENCE・INTEGER・OID・時刻・コンテキストタグを正確に分解',
      },
      {
        label: 'ツリー連動 16進＆ASCII バイトマップ',
        value: '任意のノードをクリックすると、対応する Tag+Length ヘッダと Value バイト範囲をリアルタイム強調表示',
      },
      {
        label: 'OID 解決＆内包 ASN.1 自動展開',
        value: 'RSA・ECDSA・Ed25519・X.500 DN・X.509 拡張 OID を日本語/英語名称で表示し、BIT STRING 内の構造も解析',
      },
      {
        label: 'ECDSA DER ↔ IEEE P1363 (R||S) 変換',
        value: 'P-256 / secp256k1 / P-384 / P-521 署名を OpenSSL/Go 形式と Web Crypto/JWT 形式で相互変換',
      },
    ],
  },
}

export default guide
