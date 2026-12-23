import {
  AlertTriangle,
  CheckCircle2,
  FileKey2,
  Fingerprint,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SAMPLE_PEM = `-----BEGIN CERTIFICATE-----
MIIC2zCCAoGgAwIBAgIUH9Yo4FvEu2ZsP5KQxJb5ZWt51powCgYIKoZIzj0EAwIw
gY4xCzAJBgNVBAYTAlVTMRMwEQYDVQQIDApDYWxpZm9ybmlhMRYwFAYDVQQHDA1T
YW4gRnJhbmNpc2NvMRwwGgYDVQQKDBNQYW5lVG9vbCBMb2NhbCBMYWJzMR0wGwYD
VQQLDBRTZWN1cml0eSBFbmdpbmVlcmluZzEVMBMGA1UEAwwMcGFuZXRvb2wuY29t
MB4XDTI2MTIwOTExNTAwM1oXDTI4MTIwODExNTAwM1owgY4xCzAJBgNVBAYTAlVT
MRMwEQYDVQQIDApDYWxpZm9ybmlhMRYwFAYDVQQHDA1TYW4gRnJhbmNpc2NvMRww
GgYDVQQKDBNQYW5lVG9vbCBMb2NhbCBMYWJzMR0wGwYDVQQLDBRTZWN1cml0eSBF
bmdpbmVlcmluZzEVMBMGA1UEAwwMcGFuZXRvb2wuY29tMFkwEwYHKoZIzj0CAQYI
KoZIzj0DAQcDQgAE0mYF1ENZvoKBv04Q8N6AAFZp+fzQpFL9Yf9iUE38QBt2Mui7
mq/GCqn3NXROog+YouUjQuTUAgzSOAsWVyGC4aOBujCBtzAdBgNVHQ4EFgQUfLJi
q9OSApIKwtI8ol8ExEU8bjQwHwYDVR0jBBgwFoAUfLJiq9OSApIKwtI8ol8ExEU8
bjQwOAYDVR0RBDEwL4IMcGFuZXRvb2wuY29tgg4qLnBhbmV0b29sLmNvbYIJbG9j
YWxob3N0hwR/AAABMAwGA1UdEwEB/wQCMAAwDgYDVR0PAQH/BAQDAgWgMB0GA1Ud
JQQWMBQGCCsGAQUFBwMBBggrBgEFBQcDAjAKBggqhkjOPQQDAgNIADBFAiEA2ZWe
vugwq1DAJxaPdrSTmFx2a+hu8nnD6j7dq3Yi250CIAHk/1rGjzB4NFef76BGTHn3
L2JJkXOB+xTKHNHJELF6
-----END CERTIFICATE-----`

const OID_NAMES: Record<string, string> = {
  '2.5.4.3': 'CN',
  '2.5.4.6': 'C',
  '2.5.4.7': 'L',
  '2.5.4.8': 'ST',
  '2.5.4.10': 'O',
  '2.5.4.11': 'OU',
  '1.2.840.113549.1.9.1': 'emailAddress',
  '1.2.840.113549.1.1.1': 'RSA',
  '1.2.840.113549.1.1.5': 'SHA1withRSA',
  '1.2.840.113549.1.1.11': 'SHA256withRSA',
  '1.2.840.113549.1.1.12': 'SHA384withRSA',
  '1.2.840.113549.1.1.13': 'SHA512withRSA',
  '1.2.840.10045.2.1': 'EC Public Key',
  '1.2.840.10045.3.1.7': 'P-256 (prime256v1)',
  '1.3.132.0.34': 'P-384 (secp384r1)',
  '1.3.132.0.35': 'P-521 (secp521r1)',
  '1.2.840.10045.4.3.2': 'ECDSAwithSHA256',
  '1.2.840.10045.4.3.3': 'ECDSAwithSHA384',
  '1.2.840.10045.4.3.4': 'ECDSAwithSHA512',
  '1.3.101.112': 'Ed25519',
  '2.5.29.14': 'Subject Key Identifier',
  '2.5.29.15': 'Key Usage',
  '2.5.29.17': 'Subject Alternative Name',
  '2.5.29.19': 'Basic Constraints',
  '2.5.29.31': 'CRL Distribution Points',
  '2.5.29.32': 'Certificate Policies',
  '2.5.29.35': 'Authority Key Identifier',
  '2.5.29.37': 'Extended Key Usage',
  '1.3.6.1.5.5.7.1.1': 'Authority Info Access',
  '1.3.6.1.5.5.7.3.1': 'serverAuth (TLS Web Server)',
  '1.3.6.1.5.5.7.3.2': 'clientAuth (TLS Web Client)',
  '1.3.6.1.5.5.7.3.3': 'codeSigning',
  '1.3.6.1.5.5.7.3.4': 'emailProtection',
  '1.3.6.1.5.5.7.3.8': 'timeStamping',
}

interface Asn1Node {
  tag: number
  tagClass: number
  constructed: boolean
  tagNum: number
  offset: number
  headerLen: number
  length: number
  value: Uint8Array
  children: Asn1Node[]
}

function parseAsn1(bytes: Uint8Array, start = 0, limit = bytes.length): Asn1Node {
  if (start >= limit) throw new Error('Unexpected end of ASN.1 data')
  const tag = bytes[start]
  const tagClass = (tag >> 6) & 0x03
  const constructed = (tag & 0x20) !== 0
  let tagNum = tag & 0x1f
  let pos = start + 1

  if (tagNum === 0x1f) {
    tagNum = 0
    while (pos < limit) {
      const b = bytes[pos++]
      tagNum = (tagNum << 7) | (b & 0x7f)
      if ((b & 0x80) === 0) break
    }
  }

  if (pos >= limit) throw new Error('Truncated ASN.1 length')
  let lenByte = bytes[pos++]
  let length = 0
  if (lenByte < 0x80) {
    length = lenByte
  } else {
    const numOctets = lenByte & 0x7f
    if (numOctets === 0 || pos + numOctets > limit) {
      throw new Error('Unsupported indefinite or truncated ASN.1 length')
    }
    for (let i = 0; i < numOctets; i++) {
      length = length * 256 + bytes[pos++]
    }
  }

  const headerLen = pos - start
  const end = pos + length
  if (end > limit) throw new Error('ASN.1 element exceeds buffer length')

  const value = bytes.subarray(pos, end)
  const children: Asn1Node[] = []

  if (constructed) {
    let cursor = pos
    while (cursor < end) {
      const child = parseAsn1(bytes, cursor, end)
      children.push(child)
      cursor += child.headerLen + child.length
    }
  }

  return { tag, tagClass, constructed, tagNum, offset: start, headerLen, length, value, children }
}

function decodeOid(bytes: Uint8Array): string {
  if (bytes.length === 0) return ''
  const parts: string[] = []
  let val = 0n
  let isFirst = true
  for (let i = 0; i < bytes.length; i++) {
    val = (val << 7n) | BigInt(bytes[i] & 0x7f)
    if ((bytes[i] & 0x80) === 0) {
      if (isFirst) {
        if (val < 40n) {
          parts.push('0', val.toString(10))
        } else if (val < 80n) {
          parts.push('1', (val - 40n).toString(10))
        } else {
          parts.push('2', (val - 80n).toString(10))
        }
        isFirst = false
      } else {
        parts.push(val.toString(10))
      }
      val = 0n
    }
  }
  return parts.join('.')
}

function bytesToHex(bytes: Uint8Array, sep = ':'): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(sep)
}

function decodeText(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
}

function decodeAsn1Time(node: Asn1Node): Date | null {
  const s = decodeText(node.value)
  if (node.tag === 0x17) {
    // UTCTime YYMMDDHHMMSSZ
    const m = s.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/)
    if (!m) return null
    const yy = Number(m[1])
    const year = yy >= 50 ? 1900 + yy : 2000 + yy
    return new Date(Date.UTC(year, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])))
  }
  if (node.tag === 0x18) {
    // GeneralizedTime YYYYMMDDHHMMSSZ
    const m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/)
    if (!m) return null
    return new Date(
      Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])),
    )
  }
  return null
}

function decodeDn(seq: Asn1Node): Array<{ key: string; value: string }> {
  const entries: Array<{ key: string; value: string }> = []
  for (const rdn of seq.children) {
    for (const atv of rdn.children) {
      if (atv.children.length >= 2) {
        const oid = decodeOid(atv.children[0].value)
        const key = OID_NAMES[oid] ?? oid
        const value = decodeText(atv.children[1].value)
        entries.push({ key, value })
      }
    }
  }
  return entries
}

function decodeKeyUsage(bitString: Uint8Array): string[] {
  if (bitString.length < 2) return []
  const names = [
    'digitalSignature',
    'nonRepudiation',
    'keyEncipherment',
    'dataEncipherment',
    'keyAgreement',
    'keyCertSign',
    'cRLSign',
    'encipherOnly',
    'decipherOnly',
  ]
  const out: string[] = []
  const b1 = bitString[1] ?? 0
  const b2 = bitString[2] ?? 0
  for (let i = 0; i < 8; i++) {
    if (b1 & (0x80 >> i)) out.push(names[i])
  }
  if (b2 & 0x80) out.push(names[8])
  return out
}

interface ParsedCertificate {
  der: Uint8Array
  version: number
  serialHex: string
  sigAlgorithm: string
  subject: Array<{ key: string; value: string }>
  issuer: Array<{ key: string; value: string }>
  notBefore: Date | null
  notAfter: Date | null
  publicKeyAlg: string
  publicKeyDetail: string
  sans: string[]
  isCa: boolean | null
  keyUsage: string[]
  extKeyUsage: string[]
  extensions: Array<{ oid: string; name: string; critical: boolean; summary: string }>
  asn1Summary: string
}

function formatAsn1Tree(node: Asn1Node, depth = 0, maxDepth = 4): string {
  if (depth > maxDepth) return ''
  const indent = '  '.repeat(depth)
  let label = `TAG 0x${node.tag.toString(16).padStart(2, '0').toUpperCase()}`
  let extra = ''
  if (node.tag === 0x30) label = 'SEQUENCE'
  else if (node.tag === 0x31) label = 'SET'
  else if (node.tag === 0x02) {
    label = 'INTEGER'
    extra = node.length <= 24 ? ` = ${bytesToHex(node.value, '')}` : ` (${node.length} bytes)`
  } else if (node.tag === 0x03) label = `BIT STRING (${node.length} B)`
  else if (node.tag === 0x04) label = `OCTET STRING (${node.length} B)`
  else if (node.tag === 0x05) label = 'NULL'
  else if (node.tag === 0x06) {
    const oid = decodeOid(node.value)
    label = 'OID'
    extra = ` ${oid}${OID_NAMES[oid] ? ` (${OID_NAMES[oid]})` : ''}`
  } else if (node.tag === 0x0c || node.tag === 0x13 || node.tag === 0x16) {
    label = 'STRING'
    extra = ` "${decodeText(node.value)}"`
  } else if (node.tag === 0x17 || node.tag === 0x18) {
    label = 'TIME'
    extra = ` ${decodeText(node.value)}`
  } else if (node.tagClass === 2) {
    label = `[${node.tagNum}]`
  }

  const line = `${indent}${label} (len=${node.length})${extra}`
  if (!node.constructed || node.children.length === 0) return line
  const kids = node.children
    .slice(0, 16)
    .map((c) => formatAsn1Tree(c, depth + 1, maxDepth))
    .filter(Boolean)
  return [line, ...kids].join('\n')
}

function parseX509Certificate(der: Uint8Array): ParsedCertificate {
  const root = parseAsn1(der)
  if (root.tag !== 0x30 || root.children.length < 3) {
    throw new Error('Invalid X.509 certificate structure (expected top-level SEQUENCE)')
  }

  const tbs = root.children[0]
  const sigAlgNode = root.children[1]
  const sigOid = sigAlgNode.children[0] ? decodeOid(sigAlgNode.children[0].value) : ''
  const sigAlgorithm = OID_NAMES[sigOid] ?? (sigOid || 'Unknown')

  let idx = 0
  let version = 1
  if (tbs.children[0]?.tagClass === 2 && tbs.children[0].tagNum === 0) {
    const vNode = tbs.children[0].children[0]
    version = vNode && vNode.value.length > 0 ? vNode.value[vNode.value.length - 1] + 1 : 1
    idx = 1
  }

  const serialNode = tbs.children[idx++]
  const serialHex = serialNode ? bytesToHex(serialNode.value) : ''

  idx += 1 // tbs signature alg
  const issuerNode = tbs.children[idx++]
  const validityNode = tbs.children[idx++]
  const subjectNode = tbs.children[idx++]
  const spkiNode = tbs.children[idx++]

  const issuer = issuerNode ? decodeDn(issuerNode) : []
  const subject = subjectNode ? decodeDn(subjectNode) : []
  const notBefore = validityNode?.children[0] ? decodeAsn1Time(validityNode.children[0]) : null
  const notAfter = validityNode?.children[1] ? decodeAsn1Time(validityNode.children[1]) : null

  let publicKeyAlg = 'Unknown'
  let publicKeyDetail = ''
  if (spkiNode?.children.length >= 2) {
    const algSeq = spkiNode.children[0]
    const keyBitStr = spkiNode.children[1]
    const pkOid = algSeq.children[0] ? decodeOid(algSeq.children[0].value) : ''
    publicKeyAlg = OID_NAMES[pkOid] ?? pkOid
    const paramOid = algSeq.children[1]?.tag === 0x06 ? decodeOid(algSeq.children[1].value) : ''
    if (pkOid === '1.2.840.10045.2.1') {
      publicKeyDetail = OID_NAMES[paramOid] ?? paramOid
    } else if (pkOid === '1.2.840.113549.1.1.1') {
      try {
        const rsaSeq = parseAsn1(keyBitStr.value.subarray(1))
        const mod = rsaSeq.children[0]?.value
        if (mod) {
          const effectiveBytes = mod[0] === 0 ? mod.length - 1 : mod.length
          publicKeyDetail = `${effectiveBytes * 8}-bit`
        }
      } catch {
        publicKeyDetail = `${(keyBitStr.length - 1) * 8} bits`
      }
    } else if (pkOid === '1.3.101.112') {
      publicKeyDetail = '256-bit EdDSA'
    }
  }

  const sans: string[] = []
  let isCa: boolean | null = null
  const keyUsage: string[] = []
  const extKeyUsage: string[] = []
  const extensions: Array<{ oid: string; name: string; critical: boolean; summary: string }> = []

  const extWrapper = tbs.children.find((c) => c.tagClass === 2 && c.tagNum === 3)
  const extSeq = extWrapper?.children[0]
  if (extSeq) {
    for (const ext of extSeq.children) {
      if (ext.children.length < 2) continue
      const oid = decodeOid(ext.children[0].value)
      const name = OID_NAMES[oid] ?? oid
      let critical = false
      let octNode = ext.children[1]
      if (ext.children[1].tag === 0x01 && ext.children[2]) {
        critical = ext.children[1].value[0] !== 0
        octNode = ext.children[2]
      }
      let summary = `${octNode.length} bytes`
      try {
        const inner = parseAsn1(octNode.value)
        if (oid === '2.5.29.17') {
          for (const gn of inner.children) {
            if (gn.tagNum === 2) sans.push(`DNS:${decodeText(gn.value)}`)
            else if (gn.tagNum === 1) sans.push(`Email:${decodeText(gn.value)}`)
            else if (gn.tagNum === 6) sans.push(`URI:${decodeText(gn.value)}`)
            else if (gn.tagNum === 7) {
              if (gn.value.length === 4) {
                sans.push(`IP:${Array.from(gn.value).join('.')}`)
              } else if (gn.value.length === 16) {
                const groups: string[] = []
                for (let g = 0; g < 16; g += 2) {
                  groups.push(((gn.value[g] << 8) | gn.value[g + 1]).toString(16))
                }
                sans.push(`IP:${groups.join(':')}`)
              }
            }
          }
          summary = sans.join(', ')
        } else if (oid === '2.5.29.19') {
          isCa = inner.children[0]?.tag === 0x01 ? inner.children[0].value[0] !== 0 : false
          summary = `CA:${isCa ? 'TRUE' : 'FALSE'}`
        } else if (oid === '2.5.29.15') {
          const usages = decodeKeyUsage(inner.value)
          keyUsage.push(...usages)
          summary = usages.join(', ')
        } else if (oid === '2.5.29.37') {
          const ekus = inner.children.map((c) => {
            const o = decodeOid(c.value)
            return OID_NAMES[o] ?? o
          })
          extKeyUsage.push(...ekus)
          summary = ekus.join(', ')
        } else if (oid === '2.5.29.14') {
          summary = bytesToHex(inner.value)
        }
      } catch {
        // leave byte summary
      }
      extensions.push({ oid, name, critical, summary })
    }
  }

  return {
    der,
    version,
    serialHex,
    sigAlgorithm,
    subject,
    issuer,
    notBefore,
    notAfter,
    publicKeyAlg,
    publicKeyDetail,
    sans,
    isCa,
    keyUsage,
    extKeyUsage,
    extensions,
    asn1Summary: formatAsn1Tree(root, 0, 4),
  }
}

function extractDerBlocks(input: string): Uint8Array[] {
  const pemMatches = Array.from(
    input.matchAll(/-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g),
  )
  const b64List =
    pemMatches.length > 0
      ? pemMatches.map((m) => m[1].replace(/\s+/g, ''))
      : [input.replace(/\s+/g, '')].filter(Boolean)

  return b64List.map((b64) => {
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  })
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    inputLabel: string
    uploadBtn: string
    sampleBtn: string
    clearBtn: string
    certChainLabel: string
    statusValid: string
    statusExpired: string
    statusNotYet: string
    subjectTitle: string
    issuerTitle: string
    sanTitle: string
    fpTitle: string
    extTitle: string
    asn1Title: string
    jsonExport: string
    daysLeft: string
    daysAgo: string
    parseError: string
  }
> = {
  en: {
    inputTitle: 'X.509 Certificate PEM / Base64 / DER Input',
    inputLabel: 'Paste PEM certificate (supports multi-cert chains) or upload .pem / .crt / .der',
    uploadBtn: 'Load File',
    sampleBtn: 'Sample Cert',
    clearBtn: 'Clear',
    certChainLabel: 'Certificate Chain',
    statusValid: 'VALID',
    statusExpired: 'EXPIRED',
    statusNotYet: 'NOT YET VALID',
    subjectTitle: 'Subject (Entity)',
    issuerTitle: 'Issuer (CA)',
    sanTitle: 'Subject Alternative Names (SAN)',
    fpTitle: 'Cryptographic Fingerprints',
    extTitle: 'X.509 v3 Extensions',
    asn1Title: 'ASN.1 / DER Structure Tree',
    jsonExport: 'Copy JSON',
    daysLeft: 'days remaining',
    daysAgo: 'days expired',
    parseError: 'Unable to parse X.509 DER certificate',
  },
  'zh-CN': {
    inputTitle: 'X.509 证书 PEM / Base64 / DER 输入',
    inputLabel: '粘贴 PEM 证书文本（支持多级证书链）或直接拖入 .pem / .crt / .der 文件',
    uploadBtn: '打开证书文件',
    sampleBtn: '示例证书',
    clearBtn: '清空',
    certChainLabel: '证书链条目',
    statusValid: '有效期内',
    statusExpired: '已过期',
    statusNotYet: '尚未生效',
    subjectTitle: '使用者信息 (Subject)',
    issuerTitle: '签发机构 (Issuer)',
    sanTitle: '备用域名与 IP (SAN)',
    fpTitle: '证书数字指纹 (SHA-256 / SHA-1)',
    extTitle: 'X.509 v3 扩展字段',
    asn1Title: 'ASN.1 / DER 二进制结构树',
    jsonExport: '复制 JSON',
    daysLeft: '天后到期',
    daysAgo: '天前已过期',
    parseError: '无法解析 X.509 DER 证书数据',
  },
  ja: {
    inputTitle: 'X.509 証明書 PEM / Base64 / DER 入力',
    inputLabel: 'PEM 証明書（証明書チェーン対応）を貼り付け、または .pem / .crt / .der を選択',
    uploadBtn: 'ファイル読込',
    sampleBtn: 'サンプル証明書',
    clearBtn: 'クリア',
    certChainLabel: '証明書チェーン',
    statusValid: '有効期間内',
    statusExpired: '期限切れ',
    statusNotYet: '有効期間前',
    subjectTitle: 'サブジェクト (Subject)',
    issuerTitle: '発行者 (Issuer)',
    sanTitle: 'サブジェクト代替名 (SAN)',
    fpTitle: 'フィンガープリント (SHA-256 / SHA-1)',
    extTitle: 'X.509 v3 拡張領域',
    asn1Title: 'ASN.1 / DER 構造ツリー',
    jsonExport: 'JSON コピー',
    daysLeft: '日残り',
    daysAgo: '日経過（期限切れ）',
    parseError: 'X.509 DER 証明書の解析に失敗しました',
  },
}

export function X509CertDecoderTool() {
  const copy = useLocalizedCopy(COPY)
  const [pemInput, setPemInput] = useState('')
  const [binaryDer, setBinaryDer] = useState<Uint8Array | null>(null)
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [fingerprints, setFingerprints] = useState<{ sha256: string; sha1: string }>({
    sha256: '',
    sha1: '',
  })
  const fileRef = useRef<HTMLInputElement | null>(null)

  const parsedResult = useMemo(() => {
    try {
      const blocks = binaryDer ? [binaryDer] : extractDerBlocks(pemInput)
      if (blocks.length === 0) return { certs: [] as ParsedCertificate[], error: '' }
      const certs = blocks.map((b) => parseX509Certificate(b))
      return { certs, error: '' }
    } catch (err) {
      return {
        certs: [] as ParsedCertificate[],
        error: err instanceof Error ? err.message : copy.parseError,
      }
    }
  }, [pemInput, binaryDer, copy.parseError])

  const activeCert = parsedResult.certs[selectedIdx] ?? parsedResult.certs[0] ?? null

  useEffect(() => {
    if (!activeCert || typeof window === 'undefined' || !window.crypto?.subtle) {
      setFingerprints({ sha256: '', sha1: '' })
      return
    }
    let cancelled = false
    const copyBuf = new Uint8Array(activeCert.der).buffer
    void Promise.all([
      window.crypto.subtle.digest('SHA-256', copyBuf),
      window.crypto.subtle.digest('SHA-1', copyBuf),
    ]).then(([s256, s1]) => {
      if (cancelled) return
      setFingerprints({
        sha256: bytesToHex(new Uint8Array(s256)),
        sha1: bytesToHex(new Uint8Array(s1)),
      })
    })
    return () => {
      cancelled = true
    }
  }, [activeCert])

  const handleFileChange = async (file?: File) => {
    if (!file) return
    const buf = new Uint8Array(await file.arrayBuffer())
    const fullText = new TextDecoder('utf-8', { fatal: false }).decode(buf)
    const hasPemArmor =
      fullText.includes('-----BEGIN CERTIFICATE-----') &&
      fullText.includes('-----END CERTIFICATE-----')
    const stripped = fullText.replace(/^\uFEFF/, '').replace(/\s+/g, '')
    const looksLikeBase64 =
      buf[0] !== 0x30 &&
      stripped.length > 0 &&
      /^[A-Za-z0-9+/]+={0,2}$/.test(stripped)

    if (hasPemArmor || looksLikeBase64) {
      setBinaryDer(null)
      setPemInput(fullText)
    } else {
      setBinaryDer(buf)
      setPemInput(`[Binary DER loaded: ${file.name} (${buf.length} bytes)]`)
    }
    setSelectedIdx(0)
  }

  const now = Date.now()
  const validityInfo = useMemo(() => {
    if (!activeCert?.notBefore || !activeCert.notAfter) return null
    const nb = activeCert.notBefore.getTime()
    const na = activeCert.notAfter.getTime()
    if (now < nb) {
      return { tone: 'accent' as const, label: copy.statusNotYet, sub: activeCert.notBefore.toISOString() }
    }
    if (now > na) {
      const days = Math.floor((now - na) / 86_400_000)
      return { tone: 'danger' as const, label: copy.statusExpired, sub: `${days} ${copy.daysAgo}` }
    }
    const days = Math.ceil((na - now) / 86_400_000)
    return { tone: 'success' as const, label: copy.statusValid, sub: `${days} ${copy.daysLeft}` }
  }, [activeCert, now, copy])

  const jsonExportStr = useMemo(() => {
    if (!activeCert) return ''
    return JSON.stringify(
      {
        version: `v${activeCert.version}`,
        serialHex: activeCert.serialHex,
        signatureAlgorithm: activeCert.sigAlgorithm,
        subject: Object.fromEntries(activeCert.subject.map((e) => [e.key, e.value])),
        issuer: Object.fromEntries(activeCert.issuer.map((e) => [e.key, e.value])),
        notBefore: activeCert.notBefore?.toISOString() ?? null,
        notAfter: activeCert.notAfter?.toISOString() ?? null,
        publicKey: `${activeCert.publicKeyAlg} ${activeCert.publicKeyDetail}`.trim(),
        sans: activeCert.sans,
        isCa: activeCert.isCa,
        fingerprints,
      },
      null,
      2,
    )
  }, [activeCert, fingerprints])

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="X.509 / PEM DECODER"
        title={copy.inputTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={fileRef}
              type="file"
              accept=".pem,.crt,.cer,.der,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                void handleFileChange(file)
              }}
            />
            <ToolButton size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {copy.uploadBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setBinaryDer(null)
                setPemInput(SAMPLE_PEM)
                setSelectedIdx(0)
              }}
            >
              <Sparkles className="h-3 w-3" />
              {copy.sampleBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setBinaryDer(null)
                setPemInput('')
                setSelectedIdx(0)
              }}
            >
              {copy.clearBtn}
            </ToolButton>
          </div>
        }
      >
        <ToolField label={copy.inputLabel}>
          <ToolTextarea
            rows={7}
            className="pt-mono text-xs"
            value={pemInput}
            placeholder={SAMPLE_PEM}
            onChange={(e) => {
              setBinaryDer(null)
              setPemInput(e.target.value)
              setSelectedIdx(0)
            }}
          />
        </ToolField>

        {parsedResult.error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--pt-danger)]/50 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {parsedResult.error}
          </div>
        )}

        {parsedResult.certs.length > 1 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="pt-label mr-1">{copy.certChainLabel}:</span>
            {parsedResult.certs.map((c, idx) => {
              const cn = c.subject.find((x) => x.key === 'CN')?.value ?? `#${idx + 1}`
              return (
                <ToolButton
                  key={idx}
                  size="sm"
                  variant={idx === selectedIdx ? 'primary' : 'ghost'}
                  onClick={() => setSelectedIdx(idx)}
                >
                  #{idx + 1} {cn}
                </ToolButton>
              )
            })}
          </div>
        )}
      </ToolPanel>

      {activeCert && (
        <>
          <ToolPanel
            eyebrow="CERTIFICATE OVERVIEW"
            title={activeCert.subject.find((x) => x.key === 'CN')?.value ?? 'X.509 Certificate'}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {validityInfo && (
                  <ToolBadge tone={validityInfo.tone}>
                    {validityInfo.tone === 'success' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <AlertTriangle className="h-3 w-3" />
                    )}
                    {validityInfo.label} · {validityInfo.sub}
                  </ToolBadge>
                )}
                <CopyButton value={jsonExportStr} label={copy.jsonExport} />
              </div>
            }
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile
                label="Version / CA"
                value={`X.509 v${activeCert.version}`}
                sub={activeCert.isCa === null ? '—' : activeCert.isCa ? 'CA: TRUE' : 'End-Entity'}
              />
              <StatTile
                label="Public Key"
                value={activeCert.publicKeyAlg}
                sub={activeCert.publicKeyDetail || '—'}
              />
              <StatTile label="Signature" value={activeCert.sigAlgorithm} />
              <StatTile
                label="Validity Window"
                value={
                  activeCert.notBefore && activeCert.notAfter
                    ? `${Math.round((activeCert.notAfter.getTime() - activeCert.notBefore.getTime()) / 86_400_000)}d`
                    : '—'
                }
                sub={activeCert.notAfter ? activeCert.notAfter.toISOString().slice(0, 10) : '—'}
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/45 p-3">
                <div className="pt-label mb-2 flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.subjectTitle}
                </div>
                <dl className="space-y-1 text-xs">
                  {activeCert.subject.map((e, i) => (
                    <div key={i} className="flex justify-between gap-2">
                      <dt className="pt-mono text-[var(--pt-ink-muted)]">{e.key}</dt>
                      <dd className="pt-mono font-semibold text-[var(--pt-ink)]">{e.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/45 p-3">
                <div className="pt-label mb-2 flex items-center gap-1.5">
                  <FileKey2 className="h-3.5 w-3.5 text-[var(--pt-accent-2)]" />
                  {copy.issuerTitle}
                </div>
                <dl className="space-y-1 text-xs">
                  {activeCert.issuer.map((e, i) => (
                    <div key={i} className="flex justify-between gap-2">
                      <dt className="pt-mono text-[var(--pt-ink-muted)]">{e.key}</dt>
                      <dd className="pt-mono font-semibold text-[var(--pt-ink)]">{e.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-3 text-xs">
                <div className="pt-label mb-1">Not Before / Not After (UTC)</div>
                <div className="pt-mono text-[var(--pt-ink)]">
                  {activeCert.notBefore?.toISOString() ?? '—'}
                </div>
                <div className="pt-mono text-[var(--pt-ink)]">
                  {activeCert.notAfter?.toISOString() ?? '—'}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 p-3 text-xs">
                <div className="pt-label mb-1">Serial Number (Hex)</div>
                <div className="pt-mono break-all text-[var(--pt-ink)]">
                  {activeCert.serialHex || '—'}
                </div>
              </div>
            </div>

            {activeCert.sans.length > 0 && (
              <div className="mt-4">
                <div className="pt-label mb-2">{copy.sanTitle}</div>
                <div className="flex flex-wrap gap-1.5">
                  {activeCert.sans.map((san, idx) => (
                    <ToolBadge key={idx} tone="neutral">
                      {san}
                    </ToolBadge>
                  ))}
                </div>
              </div>
            )}
          </ToolPanel>

          <ToolPanel
            eyebrow="FINGERPRINTS & EXTENSIONS"
            title={copy.fpTitle}
            actions={<Fingerprint className="h-4 w-4 text-[var(--pt-accent)]" />}
          >
            <div className="space-y-3">
              <ToolField label="SHA-256 Fingerprint">
                <CodeOutput value={fingerprints.sha256} />
              </ToolField>
              <ToolField label="SHA-1 Fingerprint">
                <CodeOutput value={fingerprints.sha1} />
              </ToolField>

              {activeCert.extensions.length > 0 && (
                <div>
                  <div className="pt-label mb-2">{copy.extTitle}</div>
                  <div className="divide-y divide-[var(--pt-border)]/60 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40">
                    {activeCert.extensions.map((ext, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[var(--pt-ink)]">{ext.name}</span>
                          <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                            ({ext.oid})
                          </span>
                          {ext.critical && <ToolBadge tone="accent">CRITICAL</ToolBadge>}
                        </div>
                        <span className="pt-mono text-xs text-[var(--pt-ink-soft)] break-all">
                          {ext.summary}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ToolPanel>

          <ToolPanel eyebrow="ASN.1 INSPECTOR" title={copy.asn1Title}>
            <CodeOutput value={activeCert.asn1Summary} />
          </ToolPanel>
        </>
      )}
    </div>
  )
}
