import {
  ArrowLeftRight,
  Binary,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const OID_NAMES: Record<string, string> = {
  // Algorithms & Curves
  '1.2.840.113549.1.1.1': 'rsaEncryption',
  '1.2.840.113549.1.1.5': 'sha1WithRSAEncryption',
  '1.2.840.113549.1.1.10': 'rsassaPss',
  '1.2.840.113549.1.1.11': 'sha256WithRSAEncryption',
  '1.2.840.113549.1.1.12': 'sha384WithRSAEncryption',
  '1.2.840.113549.1.1.13': 'sha512WithRSAEncryption',
  '1.2.840.10045.2.1': 'ecPublicKey',
  '1.2.840.10045.3.1.7': 'prime256v1 (P-256)',
  '1.3.132.0.10': 'secp256k1',
  '1.3.132.0.34': 'secp384r1 (P-384)',
  '1.3.132.0.35': 'secp521r1 (P-521)',
  '1.2.840.10045.4.3.2': 'ecdsa-with-SHA256',
  '1.2.840.10045.4.3.3': 'ecdsa-with-SHA384',
  '1.2.840.10045.4.3.4': 'ecdsa-with-SHA512',
  '1.3.101.110': 'X25519',
  '1.3.101.111': 'X448',
  '1.3.101.112': 'Ed25519',
  '1.3.101.113': 'Ed448',
  // Digests & Symmetric
  '1.3.14.3.2.26': 'sha1',
  '2.16.840.1.101.3.4.2.1': 'sha256',
  '2.16.840.1.101.3.4.2.2': 'sha384',
  '2.16.840.1.101.3.4.2.3': 'sha512',
  '2.16.840.1.101.3.4.1.2': 'aes128-CBC',
  '2.16.840.1.101.3.4.1.6': 'aes128-GCM',
  '2.16.840.1.101.3.4.1.42': 'aes256-CBC',
  '2.16.840.1.101.3.4.1.46': 'aes256-GCM',
  // X.500 Distinguished Name
  '2.5.4.3': 'commonName (CN)',
  '2.5.4.4': 'surname (SN)',
  '2.5.4.5': 'serialNumber',
  '2.5.4.6': 'countryName (C)',
  '2.5.4.7': 'localityName (L)',
  '2.5.4.8': 'stateOrProvinceName (ST)',
  '2.5.4.9': 'streetAddress',
  '2.5.4.10': 'organizationName (O)',
  '2.5.4.11': 'organizationalUnitName (OU)',
  '2.5.4.12': 'title',
  '1.2.840.113549.1.9.1': 'emailAddress',
  '1.2.840.113549.1.9.14': 'extensionRequest (PKCS#9)',
  // X.509 Extensions
  '2.5.29.14': 'subjectKeyIdentifier',
  '2.5.29.15': 'keyUsage',
  '2.5.29.17': 'subjectAltName (SAN)',
  '2.5.29.19': 'basicConstraints',
  '2.5.29.31': 'cRLDistributionPoints',
  '2.5.29.32': 'certificatePolicies',
  '2.5.29.35': 'authorityKeyIdentifier',
  '2.5.29.37': 'extKeyUsage',
  '1.3.6.1.5.5.7.1.1': 'authorityInfoAccess',
  '1.3.6.1.5.5.7.3.1': 'id-kp-serverAuth',
  '1.3.6.1.5.5.7.3.2': 'id-kp-clientAuth',
  '1.3.6.1.5.5.7.3.3': 'id-kp-codeSigning',
  '1.3.6.1.5.5.7.3.4': 'id-kp-emailProtection',
  '1.3.6.1.5.5.7.3.8': 'id-kp-timeStamping',
  '1.3.6.1.5.5.7.48.1': 'id-ad-ocsp',
  '1.3.6.1.5.5.7.48.2': 'id-ad-caIssuers',
  // PKCS#7 / CMS
  '1.2.840.113549.1.7.1': 'data (PKCS#7)',
  '1.2.840.113549.1.7.2': 'signedData (PKCS#7)',
  '1.2.840.113549.1.7.3': 'envelopedData (PKCS#7)',
}

const UNIVERSAL_TAGS: Record<number, string> = {
  0x01: 'BOOLEAN',
  0x02: 'INTEGER',
  0x03: 'BIT STRING',
  0x04: 'OCTET STRING',
  0x05: 'NULL',
  0x06: 'OBJECT IDENTIFIER',
  0x0a: 'ENUMERATED',
  0x0c: 'UTF8String',
  0x10: 'SEQUENCE',
  0x11: 'SET',
  0x12: 'NumericString',
  0x13: 'PrintableString',
  0x14: 'TeletexString',
  0x16: 'IA5String',
  0x17: 'UTCTime',
  0x18: 'GeneralizedTime',
  0x1a: 'VisibleString',
  0x1e: 'BMPString',
}

interface Asn1Node {
  id: string
  tagClass: 'Universal' | 'Application' | 'Context' | 'Private'
  tagNumber: number
  tagHex: string
  tagName: string
  constructed: boolean
  headerStart: number
  headerLen: number
  valueStart: number
  valueLen: number
  totalLen: number
  summary: string
  rawValueHex: string
  children?: Asn1Node[]
  encapsulated?: Asn1Node[]
}

function bytesToHex(bytes: Uint8Array, sep = ''): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(sep)
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '')
  if (clean.length === 0 || clean.length % 2 !== 0) {
    throw new Error('Hex input must contain an even number of hexadecimal digits.')
  }
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function parseInputToBytes(raw: string): { bytes: Uint8Array; detectedFormat: string } {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('Empty input')

  const pemMatch = trimmed.match(/-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/)
  if (pemMatch) {
    const b64 = pemMatch[2].replace(/\s+/g, '')
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return { bytes: out, detectedFormat: `PEM (${pemMatch[1].trim()})` }
  }

  const noSpace = trimmed.replace(/[\s:,-]/g, '')
  if (/^(?:0x)?[0-9a-fA-F]+$/.test(noSpace) && noSpace.replace(/^0x/, '').length % 2 === 0) {
    const clean = noSpace.replace(/^0x/, '')
    return { bytes: hexToBytes(clean), detectedFormat: 'Hexadecimal DER' }
  }

  // Try Base64 / Base64URL
  const b64Norm = trimmed.replace(/\s+/g, '').replaceAll('-', '+').replaceAll('_', '/')
  const padded = b64Norm.length % 4 === 0 ? b64Norm : b64Norm + '='.repeat(4 - (b64Norm.length % 4))
  try {
    const bin = atob(padded)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return { bytes: out, detectedFormat: 'Base64 DER' }
  } catch {
    throw new Error('Could not parse input as PEM, Hex, or Base64.')
  }
}

function decodeOid(bytes: Uint8Array): string {
  if (bytes.length === 0) return '(empty OID)'
  const subids: bigint[] = []
  let val = 0n
  let inSubid = false
  for (let i = 0; i < bytes.length; i++) {
    val = (val << 7n) | BigInt(bytes[i] & 0x7f)
    inSubid = true
    if ((bytes[i] & 0x80) === 0) {
      subids.push(val)
      val = 0n
      inSubid = false
    }
  }
  if (inSubid || subids.length === 0) {
    throw new Error('Truncated OID subidentifier (unterminated base-128 VLQ).')
  }
  const toArc = (n: bigint): number | bigint =>
    n <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(n) : n
  const v0 = subids[0]
  const arcs: Array<number | bigint> =
    v0 < 40n
      ? [0, toArc(v0)]
      : v0 < 80n
        ? [1, toArc(v0 - 40n)]
        : [2, toArc(v0 - 80n)]
  for (let i = 1; i < subids.length; i++) {
    arcs.push(toArc(subids[i]))
  }
  return arcs.join('.')
}

function decodeAsn1Time(str: string, isUtc: boolean): string {
  if (isUtc && str.length >= 12) {
    const yy = Number.parseInt(str.slice(0, 2), 10)
    const year = yy >= 50 ? 1900 + yy : 2000 + yy
    return `${year}-${str.slice(2, 4)}-${str.slice(4, 6)} ${str.slice(6, 8)}:${str.slice(8, 10)}:${str.slice(10, 12)} UTC`
  }
  if (!isUtc && str.length >= 14) {
    return `${str.slice(0, 4)}-${str.slice(4, 6)}-${str.slice(6, 8)} ${str.slice(8, 10)}:${str.slice(10, 12)}:${str.slice(12, 14)} UTC`
  }
  return str
}

function decodeIntegerSummary(valBytes: Uint8Array): string {
  if (valBytes.length === 0) return '0'
  if (valBytes.length <= 8) {
    let n = 0n
    for (const b of valBytes) n = (n << 8n) | BigInt(b)
    if ((valBytes[0] & 0x80) !== 0) {
      n -= 1n << BigInt(valBytes.length * 8)
    }
    return `${n.toString(10)} (0x${bytesToHex(valBytes)})`
  }
  const bits = valBytes.length * 8 - (valBytes[0] === 0 ? 8 : 0)
  return `${bits} bits · 0x${bytesToHex(valBytes.subarray(0, 10))}…`
}

function parseAsn1Range(
  buf: Uint8Array,
  start: number,
  end: number,
  pathPrefix: string,
  depth = 0,
): Asn1Node[] {
  if (depth > 32) throw new Error('Maximum ASN.1 nesting depth (32) exceeded.')
  const nodes: Asn1Node[] = []
  let pos = start
  let siblingIdx = 0

  while (pos < end) {
    const headerStart = pos
    const firstTagByte = buf[pos++]
    const classBits = (firstTagByte >> 6) & 0x03
    const tagClass: Asn1Node['tagClass'] =
      classBits === 0
        ? 'Universal'
        : classBits === 1
          ? 'Application'
          : classBits === 2
            ? 'Context'
            : 'Private'
    const constructed = (firstTagByte & 0x20) !== 0
    let tagNumber = firstTagByte & 0x1f

    if (tagNumber === 0x1f) {
      tagNumber = 0
      while (pos < end) {
        const b = buf[pos++]
        tagNumber = (tagNumber << 7) | (b & 0x7f)
        if ((b & 0x80) === 0) break
      }
    }

    if (pos >= end) throw new Error(`Unexpected end of buffer at byte ${pos} while reading length.`)
    const lenByte = buf[pos++]
    let valueLen = 0
    if ((lenByte & 0x80) === 0) {
      valueLen = lenByte
    } else {
      const numLenBytes = lenByte & 0x7f
      if (numLenBytes === 0) {
        throw new Error(`Indefinite length BER at offset ${headerStart} is not supported in strict DER mode.`)
      }
      if (numLenBytes > 6 || pos + numLenBytes > end) {
        throw new Error(`Invalid ASN.1 length encoding at offset ${headerStart}.`)
      }
      for (let i = 0; i < numLenBytes; i++) {
        valueLen = valueLen * 256 + buf[pos++]
      }
    }

    const valueStart = pos
    const valueEnd = valueStart + valueLen
    if (valueEnd > end) {
      throw new Error(
        `Truncated ASN.1 element at offset ${headerStart}: declared ${valueLen} bytes, only ${end - valueStart} available.`,
      )
    }

    const id = `${pathPrefix}.${siblingIdx++}`
    const tagName =
      tagClass === 'Universal'
        ? (UNIVERSAL_TAGS[tagNumber] ?? `UNIVERSAL [${tagNumber}]`)
        : `${tagClass.toUpperCase()} [${tagNumber}]`

    const valBytes = buf.subarray(valueStart, valueEnd)
    let children: Asn1Node[] | undefined
    let encapsulated: Asn1Node[] | undefined
    let summary = `${valueLen} byte(s)`

    if (constructed) {
      children = parseAsn1Range(buf, valueStart, valueEnd, id, depth + 1)
      summary = `${children.length} element${children.length === 1 ? '' : 's'} (${valueLen} B)`
    } else if (tagClass === 'Universal') {
      switch (tagNumber) {
        case 0x01:
          summary = valBytes[0] ? 'TRUE' : 'FALSE'
          break
        case 0x02:
        case 0x0a:
          summary = decodeIntegerSummary(valBytes)
          break
        case 0x03: {
          const unused = valBytes[0] ?? 0
          const bitPayload = valBytes.subarray(1)
          const bitLen = Math.max(0, bitPayload.length * 8 - unused)
          summary = `${bitLen} bits (unused: ${unused})`
          // Try peeking encapsulated ASN.1 inside BIT STRING (common in SPKI public keys!)
          if (unused === 0 && bitPayload.length >= 2 && (bitPayload[0] === 0x30 || bitPayload[0] === 0x02)) {
            try {
              const inner = parseAsn1Range(buf, valueStart + 1, valueEnd, `${id}.enc`, depth + 1)
              if (inner.length > 0 && inner[inner.length - 1].headerStart + inner[inner.length - 1].totalLen === valueEnd) {
                encapsulated = inner
              }
            } catch {
              // not encapsulated ASN.1
            }
          }
          break
        }
        case 0x04: {
          summary = `${valueLen} bytes · ${bytesToHex(valBytes.subarray(0, 12))}${valueLen > 12 ? '…' : ''}`
          if (valBytes.length >= 2 && (valBytes[0] === 0x30 || valBytes[0] === 0x04 || valBytes[0] === 0x02)) {
            try {
              const inner = parseAsn1Range(buf, valueStart, valueEnd, `${id}.enc`, depth + 1)
              if (inner.length > 0 && inner[inner.length - 1].headerStart + inner[inner.length - 1].totalLen === valueEnd) {
                encapsulated = inner
              }
            } catch {
              // raw octet string
            }
          }
          break
        }
        case 0x05:
          summary = 'NULL'
          break
        case 0x06: {
          const oid = decodeOid(valBytes)
          const name = OID_NAMES[oid]
          summary = name ? `${oid} (${name})` : oid
          break
        }
        case 0x0c:
        case 0x12:
        case 0x13:
        case 0x14:
        case 0x16:
        case 0x1a: {
          summary = `"${new TextDecoder().decode(valBytes)}"`
          break
        }
        case 0x17:
          summary = decodeAsn1Time(new TextDecoder().decode(valBytes), true)
          break
        case 0x18:
          summary = decodeAsn1Time(new TextDecoder().decode(valBytes), false)
          break
      }
    } else {
      // Context-specific primitive (e.g., SAN DNSName [2])
      const text = new TextDecoder().decode(valBytes)
      const printable = /^[\x20-\x7e]+$/.test(text)
      summary = printable && text.length > 0 ? `"${text}"` : `${valueLen} B · ${bytesToHex(valBytes.subarray(0, 12))}`
    }

    nodes.push({
      id,
      tagClass,
      tagNumber,
      tagHex: firstTagByte.toString(16).padStart(2, '0').toUpperCase(),
      tagName,
      constructed,
      headerStart,
      headerLen: valueStart - headerStart,
      valueStart,
      valueLen,
      totalLen: valueEnd - headerStart,
      summary,
      rawValueHex: bytesToHex(valBytes),
      children,
      encapsulated,
    })

    pos = valueEnd
  }

  return nodes
}

function flattenNodes(nodes: Asn1Node[]): Asn1Node[] {
  const out: Asn1Node[] = []
  const walk = (list: Asn1Node[]) => {
    for (const n of list) {
      out.push(n)
      if (n.children) walk(n.children)
      if (n.encapsulated) walk(n.encapsulated)
    }
  }
  walk(nodes)
  return out
}

// ECDSA Signature DER <-> P1363 Raw R||S converter
function encodeDerLength(len: number): number[] {
  if (len < 0x80) return [len]
  const bytes: number[] = []
  let tmp = len
  while (tmp > 0) {
    bytes.unshift(tmp & 0xff)
    tmp >>= 8
  }
  return [0x80 | bytes.length, ...bytes]
}

function encodeDerInt(rawUnsigned: Uint8Array): Uint8Array {
  let start = 0
  while (start < rawUnsigned.length - 1 && rawUnsigned[start] === 0) start++
  const trimmed = rawUnsigned.subarray(start)
  const needsPad = (trimmed[0] & 0x80) !== 0
  const body = new Uint8Array(trimmed.length + (needsPad ? 1 : 0))
  body.set(trimmed, needsPad ? 1 : 0)
  const lenBytes = encodeDerLength(body.length)
  const out = new Uint8Array(1 + lenBytes.length + body.length)
  out[0] = 0x02
  out.set(lenBytes, 1)
  out.set(body, 1 + lenBytes.length)
  return out
}

function ecdsaP1363ToDer(rawHex: string, coordBytes: number): string {
  const bytes = hexToBytes(rawHex)
  if (bytes.length !== coordBytes * 2) {
    throw new Error(`Expected ${coordBytes * 2} raw bytes (${coordBytes * 4} hex chars) for selected curve.`)
  }
  const rDer = encodeDerInt(bytes.subarray(0, coordBytes))
  const sDer = encodeDerInt(bytes.subarray(coordBytes))
  const seqLen = encodeDerLength(rDer.length + sDer.length)
  const out = new Uint8Array(1 + seqLen.length + rDer.length + sDer.length)
  out[0] = 0x30
  out.set(seqLen, 1)
  out.set(rDer, 1 + seqLen.length)
  out.set(sDer, 1 + seqLen.length + rDer.length)
  return bytesToHex(out)
}

function ecdsaDerToP1363(derHex: string, coordBytes: number): string {
  const bytes = hexToBytes(derHex)
  const parsed = parseAsn1Range(bytes, 0, bytes.length, 'sig')
  if (parsed.length !== 1 || parsed[0].tagNumber !== 0x10 || parsed[0].children?.length !== 2) {
    throw new Error('DER signature must be a SEQUENCE of two INTEGERs (r, s).')
  }
  const [rNode, sNode] = parsed[0].children
  if (rNode.tagNumber !== 0x02 || sNode.tagNumber !== 0x02) {
    throw new Error('DER signature children must both be INTEGER.')
  }
  const fitCoord = (hexVal: string): Uint8Array => {
    let b = hexToBytes(hexVal)
    while (b.length > coordBytes && b[0] === 0) b = b.subarray(1)
    if (b.length > coordBytes) {
      throw new Error(`Coordinate length (${b.length} B) exceeds curve size (${coordBytes} B).`)
    }
    const out = new Uint8Array(coordBytes)
    out.set(b, coordBytes - b.length)
    return out
  }
  const r = fitCoord(rNode.rawValueHex)
  const s = fitCoord(sNode.rawValueHex)
  const combined = new Uint8Array(coordBytes * 2)
  combined.set(r, 0)
  combined.set(s, coordBytes)
  return bytesToHex(combined)
}

type SampleId = 'ed25519-spki' | 'ecdsa-sig' | 'x509-dn' | 'p256-spki'

const SAMPLES: Record<SampleId, string> = {
  'ed25519-spki': `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAGb9ECWmEzf6FQbrBZ9w7lshQhqowtrbLDFw4rXAxZuE=
-----END PUBLIC KEY-----`,
  'p256-spki': `-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEhV3+avNyqxTXO7NK0x1TirkQNDjW
48z+YRAfUWes7OoVVSeKj31EbXK2NzRLAy39S5b+/+zpgj0KhXrRzNhM9Q==
-----END PUBLIC KEY-----`,
  'ecdsa-sig':
    '3045022100c49d360886e704936a6678e1139d26b7819f7e9021000011223344556677889902203f7a9d411c72e2d4f0196e553b8a771c89d1b64234a59e7710a24b3c5d6e7f80',
  'x509-dn':
    '304c310b300906035504061302555331153013060355040a0c0c50616e65546f6f6c204c61623115301306035504030c0c70616e65746f6f6c2e636f6d300f170d3236303130313030303030305a',
}

interface CopyBundle {
  samplesTitle: string
  samplesEyebrow: string
  sampleNames: Record<SampleId, string>
  uploadBtn: string
  inputTitle: string
  inputEyebrow: string
  inputPlaceholder: string
  statFormat: string
  statBytes: string
  statNodes: string
  statOids: string
  treeTitle: string
  treeEyebrow: string
  hexTitle: string
  hexEyebrow: string
  selectedNodeInfo: string
  headerLegend: string
  valueLegend: string
  copyJson: string
  ecdsaTitle: string
  ecdsaEyebrow: string
  ecdsaCurve: string
  ecdsaDir: string
  derToRaw: string
  rawToDer: string
  ecdsaInLabel: string
  ecdsaOutLabel: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    samplesTitle: 'Sample ASN.1 Payloads & Binary File Drop',
    samplesEyebrow: 'LOAD INSTANT EXAMPLES OR DROP .DER / .CER / .PEM / .CSR FILES',
    sampleNames: {
      'ed25519-spki': 'Ed25519 SPKI Public Key',
      'p256-spki': 'EC P-256 SPKI Key',
      'ecdsa-sig': 'ECDSA DER Signature',
      'x509-dn': 'X.509 Subject DN & UTCTime',
    },
    uploadBtn: 'Load Binary File',
    inputTitle: 'ASN.1 DER / PEM / Base64 / Hex Input',
    inputEyebrow: 'ITU-T X.690 TAG-LENGTH-VALUE (TLV) PARSER',
    inputPlaceholder: 'Paste PEM, Base64, or Hexadecimal ASN.1 DER bytes...',
    statFormat: 'Detected Input',
    statBytes: 'Total Bytes',
    statNodes: 'TLV Nodes',
    statOids: 'Resolved OIDs',
    treeTitle: 'Interactive ASN.1 TLV Tree',
    treeEyebrow: 'CLICK ANY NODE TO HIGHLIGHT HEADER & VALUE BYTES IN HEX INSPECTOR',
    hexTitle: 'Synchronized Hex & ASCII Byte Map',
    hexEyebrow: 'BLUE = TAG + LENGTH HEADER · ACCENT = VALUE PAYLOAD',
    selectedNodeInfo: 'Selected Node',
    headerLegend: 'Header (Tag+Len)',
    valueLegend: 'Value Bytes',
    copyJson: 'Copy JSON AST',
    ecdsaTitle: 'ECDSA Signature Format Converter (ASN.1 DER ↔ IEEE P1363 Raw R||S)',
    ecdsaEyebrow: 'BRIDGE OPENSSL / GO / JAVA DER SIGNATURES WITH WEB CRYPTO / JWT RAW R||S',
    ecdsaCurve: 'Curve Size',
    ecdsaDir: 'Direction',
    derToRaw: 'ASN.1 DER → IEEE P1363 Raw (R||S)',
    rawToDer: 'IEEE P1363 Raw (R||S) → ASN.1 DER',
    ecdsaInLabel: 'Input Signature (Hex)',
    ecdsaOutLabel: 'Converted Signature (Hex)',
  },
  'zh-CN': {
    samplesTitle: '内置 ASN.1 示例与本地二进制文件加载',
    samplesEyebrow: '一键加载经典结构，或导入 .der / .cer / .pem / .csr 文件',
    sampleNames: {
      'ed25519-spki': 'Ed25519 SPKI 公钥',
      'p256-spki': 'EC P-256 公钥结构',
      'ecdsa-sig': 'ECDSA DER 签名',
      'x509-dn': 'X.509 主题 DN 与时间',
    },
    uploadBtn: '加载二进制文件',
    inputTitle: 'ASN.1 DER / PEM / Base64 / Hex 输入',
    inputEyebrow: 'ITU-T X.690 递归 TLV 字节结构解析器',
    inputPlaceholder: '粘贴 PEM、Base64 或十六进制 ASN.1 DER 数据…',
    statFormat: '识别格式',
    statBytes: '总字节数',
    statNodes: 'TLV 节点数',
    statOids: '已解析 OID',
    treeTitle: '交互式 ASN.1 TLV 结构树',
    treeEyebrow: '点击任意节点，右侧十六进制视图将联动高亮其头部与负载字节区间',
    hexTitle: '联动十六进制与 ASCII 字节图谱',
    hexEyebrow: '蓝框 = Tag + Length 头部 · 高亮 = Value 负载字节',
    selectedNodeInfo: '当前选中节点',
    headerLegend: '头部 (Tag+Len)',
    valueLegend: '内容负载 (Value)',
    copyJson: '复制 JSON 结构',
    ecdsaTitle: 'ECDSA 签名格式互转（ASN.1 DER ↔ IEEE P1363 原始 R||S）',
    ecdsaEyebrow: '打通 OpenSSL / Go / Java DER 格式与 Web Crypto / JWT 裸拼接签名',
    ecdsaCurve: '椭圆曲线位宽',
    ecdsaDir: '转换方向',
    derToRaw: 'ASN.1 DER → IEEE P1363 原始 R||S',
    rawToDer: 'IEEE P1363 原始 R||S → ASN.1 DER',
    ecdsaInLabel: '输入签名（Hex）',
    ecdsaOutLabel: '转换结果（Hex）',
  },
  ja: {
    samplesTitle: 'ASN.1 サンプル＆バイナリファイル読込',
    samplesEyebrow: '定番構造の即ロード、または .der / .cer / .pem / .csr ファイルに対応',
    sampleNames: {
      'ed25519-spki': 'Ed25519 SPKI 公開鍵',
      'p256-spki': 'EC P-256 公開鍵',
      'ecdsa-sig': 'ECDSA DER 署名',
      'x509-dn': 'X.509 サブジェクト DN',
    },
    uploadBtn: 'バイナリ読込',
    inputTitle: 'ASN.1 DER / PEM / Base64 / Hex 入力',
    inputEyebrow: 'ITU-T X.690 再帰 TLV パーサー',
    inputPlaceholder: 'PEM・Base64・16進数 ASN.1 DER を貼り付け…',
    statFormat: '検出形式',
    statBytes: '総バイト数',
    statNodes: 'TLV ノード数',
    statOids: '解決 OID 数',
    treeTitle: 'インタラクティブ ASN.1 TLV ツリー',
    treeEyebrow: 'ノードをクリックすると右側の 16進ダンプでヘッダと値の範囲をハイライト',
    hexTitle: '連動 16進ダンプ＆ASCII バイトマップ',
    hexEyebrow: '青 = Tag+Length ヘッダ · アクセント = Value ペイロード',
    selectedNodeInfo: '選択ノード',
    headerLegend: 'ヘッダ (Tag+Len)',
    valueLegend: '値バイト (Value)',
    copyJson: 'JSON AST コピー',
    ecdsaTitle: 'ECDSA 署名形式変換（ASN.1 DER ↔ IEEE P1363 生 R||S）',
    ecdsaEyebrow: 'OpenSSL / Go / Java の DER 署名と Web Crypto / JWT の R||S 形式を相互変換',
    ecdsaCurve: '曲線サイズ',
    ecdsaDir: '変換方向',
    derToRaw: 'ASN.1 DER → IEEE P1363 生 R||S',
    rawToDer: 'IEEE P1363 生 R||S → ASN.1 DER',
    ecdsaInLabel: '入力署名 (Hex)',
    ecdsaOutLabel: '変換後の署名 (Hex)',
  },
}

function TreeRow({
  node,
  depth,
  selectedId,
  collapsed,
  onToggle,
  onSelect,
}: {
  node: Asn1Node
  depth: number
  selectedId: string | null
  collapsed: Set<string>
  onToggle: (id: string) => void
  onSelect: (id: string) => void
}) {
  const nested = node.children ?? node.encapsulated
  const hasChildren = Boolean(nested && nested.length > 0)
  const isCollapsed = collapsed.has(node.id)
  const isSelected = selectedId === node.id

  return (
    <div>
      <div
        onClick={() => onSelect(node.id)}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        className={`flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-xs transition-colors ${
          isSelected
            ? 'bg-[var(--pt-accent)]/15 ring-1 ring-[var(--pt-accent)]'
            : 'hover:bg-[var(--pt-surface-alt)]'
        }`}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggle(node.id)
            }}
            className="text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
          >
            {isCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <span className="inline-block w-3.5" />
        )}

        <span className="pt-mono rounded bg-[var(--pt-surface-alt)] px-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
          @{node.headerStart}
        </span>
        <span className="pt-mono font-bold text-[var(--pt-accent)]">{node.tagName}</span>
        {node.encapsulated && <ToolBadge tone="accent2">encapsulated</ToolBadge>}
        <span className="pt-mono truncate text-[var(--pt-ink)]">{node.summary}</span>
      </div>

      {hasChildren &&
        !isCollapsed &&
        nested!.map((child) => (
          <TreeRow
            key={child.id}
            node={child}
            depth={depth + 1}
            selectedId={selectedId}
            collapsed={collapsed}
            onToggle={onToggle}
            onSelect={onSelect}
          />
        ))}
    </div>
  )
}

export function Asn1DerDecoderTool() {
  const copy = useLocalizedCopy(COPY)
  const [input, setInput] = useState<string>('')
  const [selectedId, setSelectedId] = useState<string | null>('root.0')
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const fileRef = useRef<HTMLInputElement | null>(null)

  // ECDSA DER <-> P1363 sub-converter state
  const [ecdsaCurveBytes, setEcdsaCurveBytes] = useState<number>(32)
  const [ecdsaDir, setEcdsaDir] = useState<'der-to-raw' | 'raw-to-der'>('der-to-raw')
  const [ecdsaInput, setEcdsaInput] = useState<string>('')

  const parsed = useMemo(() => {
    if (!input.trim()) return { nodes: [] as Asn1Node[], bytes: new Uint8Array(), format: '', error: '' }
    try {
      const { bytes, detectedFormat } = parseInputToBytes(input)
      const nodes = parseAsn1Range(bytes, 0, bytes.length, 'root')
      return { nodes, bytes, format: detectedFormat, error: '' }
    } catch (err) {
      return {
        nodes: [] as Asn1Node[],
        bytes: new Uint8Array(),
        format: '',
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }, [input])

  const allNodes = useMemo(() => flattenNodes(parsed.nodes), [parsed.nodes])
  const selectedNode = useMemo(
    () => allNodes.find((n) => n.id === selectedId) ?? parsed.nodes[0] ?? null,
    [allNodes, parsed.nodes, selectedId],
  )
  const oidCount = useMemo(
    () => allNodes.filter((n) => n.tagClass === 'Universal' && n.tagNumber === 0x06).length,
    [allNodes],
  )

  const jsonAst = useMemo(() => {
    if (parsed.nodes.length === 0) return ''
    return JSON.stringify(parsed.nodes, null, 2)
  }, [parsed.nodes])

  const ecdsaResult = useMemo(() => {
    if (!ecdsaInput.trim()) return { output: '', error: '' }
    try {
      const out =
        ecdsaDir === 'der-to-raw'
          ? ecdsaDerToP1363(ecdsaInput, ecdsaCurveBytes)
          : ecdsaP1363ToDer(ecdsaInput, ecdsaCurveBytes)
      return { output: out, error: '' }
    } catch (err) {
      return { output: '', error: err instanceof Error ? err.message : String(err) }
    }
  }, [ecdsaCurveBytes, ecdsaDir, ecdsaInput])

  const handleToggleCollapse = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return
    const buf = new Uint8Array(await file.arrayBuffer())
    // Check if text PEM
    const asText = new TextDecoder().decode(buf)
    if (asText.includes('-----BEGIN')) {
      setInput(asText)
    } else {
      setInput(bytesToHex(buf, ' '))
    }
    setSelectedId('root.0')
  }

  // Build 16-byte rows for Hex Dump (limit display cleanly to first 2048 bytes if huge)
  const hexRows = useMemo(() => {
    const maxBytes = Math.min(parsed.bytes.length, 2048)
    const rows: Array<{ offset: number; slice: Uint8Array }> = []
    for (let off = 0; off < maxBytes; off += 16) {
      rows.push({ offset: off, slice: parsed.bytes.subarray(off, Math.min(maxBytes, off + 16)) })
    }
    return rows
  }, [parsed.bytes])

  return (
    <div className="space-y-4">
      <ToolPanel
        title={copy.samplesTitle}
        eyebrow={copy.samplesEyebrow}
        actions={
          <ToolButton variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            <span>{copy.uploadBtn}</span>
          </ToolButton>
        }
      >
        <div className="flex flex-wrap gap-2">
          {(['ed25519-spki', 'p256-spki', 'ecdsa-sig', 'x509-dn'] as SampleId[]).map((id) => (
            <ToolButton
              key={id}
              variant="secondary"
              size="sm"
              onClick={() => {
                setInput(SAMPLES[id])
                setSelectedId('root.0')
                setCollapsed(new Set())
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.sampleNames[id]}</span>
            </ToolButton>
          ))}
        </div>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            void handleFileUpload(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </ToolPanel>

      <ToolPanel title={copy.inputTitle} eyebrow={copy.inputEyebrow}>
        <ToolTextarea
          rows={5}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={SAMPLES['ed25519-spki']}
          className="pt-mono text-xs"
          spellCheck={false}
        />
        {parsed.error && (
          <div className="mt-3 rounded border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            {parsed.error}
          </div>
        )}
      </ToolPanel>

      {parsed.nodes.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statFormat} value={parsed.format} />
            <StatTile label={copy.statBytes} value={`${parsed.bytes.length} B`} />
            <StatTile label={copy.statNodes} value={allNodes.length} />
            <StatTile label={copy.statOids} value={oidCount} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel
              title={copy.treeTitle}
              eyebrow={copy.treeEyebrow}
              actions={<CopyButton value={jsonAst} label={copy.copyJson} />}
            >
              <div className="max-h-[420px] space-y-0.5 overflow-auto rounded border border-[var(--pt-border)] p-2">
                {parsed.nodes.map((node) => (
                  <TreeRow
                    key={node.id}
                    node={node}
                    depth={0}
                    selectedId={selectedNode?.id ?? null}
                    collapsed={collapsed}
                    onToggle={handleToggleCollapse}
                    onSelect={setSelectedId}
                  />
                ))}
              </div>
            </ToolPanel>

            <ToolPanel title={copy.hexTitle} eyebrow={copy.hexEyebrow}>
              {selectedNode && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Binary className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                    <span className="font-bold text-[var(--pt-ink)]">{selectedNode.tagName}</span>
                    <ToolBadge tone="neutral">Tag 0x{selectedNode.tagHex}</ToolBadge>
                    <ToolBadge tone="neutral">
                      Offset {selectedNode.headerStart} ({selectedNode.headerLen}+{selectedNode.valueLen} B)
                    </ToolBadge>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm bg-blue-500/35 ring-1 ring-blue-500" />
                      {copy.headerLegend}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--pt-accent)]/30 ring-1 ring-[var(--pt-accent)]" />
                      {copy.valueLegend}
                    </span>
                  </div>
                </div>
              )}

              <div className="max-h-[340px] overflow-auto rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5 pt-mono text-xs">
                {hexRows.map((row) => (
                  <div key={row.offset} className="flex items-center gap-3 py-0.5">
                    <span className="w-10 shrink-0 select-none text-[var(--pt-ink-muted)]">
                      {row.offset.toString(16).padStart(4, '0')}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {Array.from(row.slice).map((b, i) => {
                        const abs = row.offset + i
                        const inHeader =
                          selectedNode &&
                          abs >= selectedNode.headerStart &&
                          abs < selectedNode.headerStart + selectedNode.headerLen
                        const inValue =
                          selectedNode &&
                          abs >= selectedNode.valueStart &&
                          abs < selectedNode.valueStart + selectedNode.valueLen
                        return (
                          <span
                            key={abs}
                            className={`rounded px-0.5 ${
                              inHeader
                                ? 'bg-blue-500/30 font-bold text-[var(--pt-ink)] ring-1 ring-blue-500'
                                : inValue
                                  ? 'bg-[var(--pt-accent)]/25 font-semibold text-[var(--pt-ink)]'
                                  : 'text-[var(--pt-ink-muted)]'
                            }`}
                          >
                            {b.toString(16).padStart(2, '0')}
                          </span>
                        )
                      })}
                    </div>
                    <span className="ml-auto hidden shrink-0 text-[var(--pt-ink-muted)] sm:inline">
                      {Array.from(row.slice, (b) =>
                        b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.',
                      ).join('')}
                    </span>
                  </div>
                ))}
              </div>
            </ToolPanel>
          </div>
        </>
      )}

      <ToolPanel title={copy.ecdsaTitle} eyebrow={copy.ecdsaEyebrow}>
        <div className="grid gap-3 sm:grid-cols-2">
          <ToolField label={copy.ecdsaDir}>
            <ToolSelect
              value={ecdsaDir}
              onChange={(e) => setEcdsaDir(e.target.value as 'der-to-raw' | 'raw-to-der')}
            >
              <option value="der-to-raw">{copy.derToRaw}</option>
              <option value="raw-to-der">{copy.rawToDer}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.ecdsaCurve}>
            <ToolSelect
              value={String(ecdsaCurveBytes)}
              onChange={(e) => setEcdsaCurveBytes(Number(e.target.value))}
            >
              <option value="32">P-256 / secp256k1 (32 B × 2 = 64 B)</option>
              <option value="48">P-384 (48 B × 2 = 96 B)</option>
              <option value="66">P-521 (66 B × 2 = 132 B)</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <ToolField label={copy.ecdsaInLabel}>
            <ToolTextarea
              rows={3}
              value={ecdsaInput}
              onChange={(e) => setEcdsaInput(e.target.value)}
              placeholder={SAMPLES['ecdsa-sig']}
              className="pt-mono text-xs"
              spellCheck={false}
            />
          </ToolField>

          <ToolField
            label={copy.ecdsaOutLabel}
            actions={
              ecdsaResult.output && (
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEcdsaInput(ecdsaResult.output)
                    setEcdsaDir((d) => (d === 'der-to-raw' ? 'raw-to-der' : 'der-to-raw'))
                  }}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Swap</span>
                </ToolButton>
              )
            }
          >
            {ecdsaResult.error ? (
              <div className="rounded border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
                {ecdsaResult.error}
              </div>
            ) : (
              <CodeOutput value={ecdsaResult.output} />
            )}
          </ToolField>
        </div>
      </ToolPanel>
    </div>
  )
}
