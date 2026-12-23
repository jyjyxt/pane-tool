import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileKey2,
  Fingerprint,
  KeyRound,
  Lock,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Upload,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

/* -------------------------------------------------------------------------- */
/*  Constants & Sample CSR (RFC 2986 ECDSA P-256, verified with OpenSSL)      */
/* -------------------------------------------------------------------------- */

const SAMPLE_CSR_PEM = `-----BEGIN CERTIFICATE REQUEST-----
MIIB9zCCAZ4CAQAwgbYxCzAJBgNVBAYTAlVTMRMwEQYDVQQIDApDYWxpZm9ybmlh
MRYwFAYDVQQHDA1TYW4gRnJhbmNpc2NvMRwwGgYDVQQKDBNQYW5lVG9vbCBMb2Nh
bCBMYWJzMR0wGwYDVQQLDBRTZWN1cml0eSBFbmdpbmVlcmluZzEXMBUGA1UEAwwO
Ki5wYW5ldG9vbC5kZXYxJDAiBgkqhkiG9w0BCQEWFXNlY3VyaXR5QHBhbmV0b29s
LmRldjBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABHnS9H0nfLqiCd3tfWk8HNPj
rJbceeTyIauHBnNjTPb+2xEfdQGMIYxthsWA25UP9REynB8ka1fLRfq3vmURx3Og
gYQwgYEGCSqGSIb3DQEJDjF0MHIwRAYDVR0RBD0wO4IOKi5wYW5ldG9vbC5kZXaC
DHBhbmV0b29sLmRldocECgAKGYEVc2VjdXJpdHlAcGFuZXRvb2wuZGV2MAsGA1Ud
DwQEAwIFoDAdBgNVHSUEFjAUBggrBgEFBQcDAQYIKwYBBQUHAwIwCgYIKoZIzj0E
AwIDRwAwRAIgOgcbBMlfECAcXg0v2WxU0ZXgKUFNf46XJq7rnlm4ssICIFpZxbre
zlJChpdC49CN1cuSRrctC89kJUGmlQA8VfRO
-----END CERTIFICATE REQUEST-----`

const OID_DB: Record<string, { short: string; name: string }> = {
  // Subject Distinguished Name (X.500 / PKCS#9)
  '2.5.4.3': { short: 'CN', name: 'commonName' },
  '2.5.4.4': { short: 'SN', name: 'surname' },
  '2.5.4.5': { short: 'serialNumber', name: 'serialNumber' },
  '2.5.4.6': { short: 'C', name: 'countryName' },
  '2.5.4.7': { short: 'L', name: 'localityName' },
  '2.5.4.8': { short: 'ST', name: 'stateOrProvinceName' },
  '2.5.4.9': { short: 'STREET', name: 'streetAddress' },
  '2.5.4.10': { short: 'O', name: 'organizationName' },
  '2.5.4.11': { short: 'OU', name: 'organizationalUnitName' },
  '2.5.4.12': { short: 'title', name: 'title' },
  '2.5.4.42': { short: 'GN', name: 'givenName' },
  '0.9.2342.19200300.100.1.25': { short: 'DC', name: 'domainComponent' },
  '1.2.840.113549.1.9.1': { short: 'emailAddress', name: 'emailAddress' },
  // PKCS#9 Attributes
  '1.2.840.113549.1.9.7': { short: 'challengePassword', name: 'pkcs-9-at-challengePassword' },
  '1.2.840.113549.1.9.14': { short: 'extensionRequest', name: 'pkcs-9-at-extensionRequest' },
  // Public Key Algorithms & Curves
  '1.2.840.113549.1.1.1': { short: 'RSA', name: 'rsaEncryption' },
  '1.2.840.10045.2.1': { short: 'EC', name: 'id-ecPublicKey' },
  '1.2.840.10045.3.1.7': { short: 'P-256', name: 'prime256v1 (secp256r1)' },
  '1.3.132.0.10': { short: 'secp256k1', name: 'secp256k1' },
  '1.3.132.0.34': { short: 'P-384', name: 'secp384r1' },
  '1.3.132.0.35': { short: 'P-521', name: 'secp521r1' },
  '1.3.101.112': { short: 'Ed25519', name: 'id-Ed25519' },
  '1.3.101.113': { short: 'Ed448', name: 'id-Ed448' },
  // Signature Algorithms
  '1.2.840.113549.1.1.4': { short: 'MD5withRSA', name: 'md5WithRSAEncryption' },
  '1.2.840.113549.1.1.5': { short: 'SHA1withRSA', name: 'sha1WithRSAEncryption' },
  '1.2.840.113549.1.1.10': { short: 'RSASSA-PSS', name: 'rsassaPss' },
  '1.2.840.113549.1.1.11': { short: 'SHA256withRSA', name: 'sha256WithRSAEncryption' },
  '1.2.840.113549.1.1.12': { short: 'SHA384withRSA', name: 'sha384WithRSAEncryption' },
  '1.2.840.113549.1.1.13': { short: 'SHA512withRSA', name: 'sha512WithRSAEncryption' },
  '1.2.840.10045.4.1': { short: 'ECDSA-SHA1', name: 'ecdsa-with-SHA1' },
  '1.2.840.10045.4.3.2': { short: 'ECDSA-SHA256', name: 'ecdsa-with-SHA256' },
  '1.2.840.10045.4.3.3': { short: 'ECDSA-SHA384', name: 'ecdsa-with-SHA384' },
  '1.2.840.10045.4.3.4': { short: 'ECDSA-SHA512', name: 'ecdsa-with-SHA512' },
  // X.509 Extensions
  '2.5.29.14': { short: 'subjectKeyIdentifier', name: 'Subject Key Identifier' },
  '2.5.29.15': { short: 'keyUsage', name: 'Key Usage' },
  '2.5.29.17': { short: 'subjectAltName', name: 'Subject Alternative Name' },
  '2.5.29.19': { short: 'basicConstraints', name: 'Basic Constraints' },
  '2.5.29.31': { short: 'cRLDistributionPoints', name: 'CRL Distribution Points' },
  '2.5.29.32': { short: 'certificatePolicies', name: 'Certificate Policies' },
  '2.5.29.35': { short: 'authorityKeyIdentifier', name: 'Authority Key Identifier' },
  '2.5.29.37': { short: 'extKeyUsage', name: 'Extended Key Usage' },
  '1.3.6.1.5.5.7.1.1': { short: 'authorityInfoAccess', name: 'Authority Info Access' },
  // Extended Key Usage Purposes
  '1.3.6.1.5.5.7.3.1': { short: 'serverAuth', name: 'TLS Web Server Authentication' },
  '1.3.6.1.5.5.7.3.2': { short: 'clientAuth', name: 'TLS Web Client Authentication' },
  '1.3.6.1.5.5.7.3.3': { short: 'codeSigning', name: 'Code Signing' },
  '1.3.6.1.5.5.7.3.4': { short: 'emailProtection', name: 'E-mail Protection (S/MIME)' },
  '1.3.6.1.5.5.7.3.8': { short: 'timeStamping', name: 'Time Stamping' },
  '1.3.6.1.5.5.7.3.9': { short: 'OCSPSigning', name: 'OCSP Signing' },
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

const KEY_USAGE_BITS = [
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

/* -------------------------------------------------------------------------- */
/*  Pure SSR-Safe Binary, Base64, Hex, IP & PEM Utilities                     */
/* -------------------------------------------------------------------------- */

const B64_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const B64_LOOKUP = (() => {
  const table = new Int16Array(128).fill(-1)
  for (let i = 0; i < B64_ALPHA.length; i++) table[B64_ALPHA.charCodeAt(i)] = i
  return table
})()

function bytesToBase64(bytes: Uint8Array): string {
  let out = ''
  const len = bytes.length
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i]
    const b1 = i + 1 < len ? bytes[i + 1] : 0
    const b2 = i + 2 < len ? bytes[i + 2] : 0
    const triplet = (b0 << 16) | (b1 << 8) | b2
    out += B64_ALPHA[(triplet >> 18) & 0x3f]
    out += B64_ALPHA[(triplet >> 12) & 0x3f]
    out += i + 1 < len ? B64_ALPHA[(triplet >> 6) & 0x3f] : '='
    out += i + 2 < len ? B64_ALPHA[triplet & 0x3f] : '='
  }
  return out
}

function base64ToBytes(input: string): Uint8Array {
  const clean = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  if (clean.length === 0) throw new Error('Empty Base64 payload')
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4)
  let padding = 0
  if (padded.endsWith('==')) padding = 2
  else if (padded.endsWith('=')) padding = 1

  const outLen = (padded.length / 4) * 3 - padding
  const out = new Uint8Array(outLen)
  let outPos = 0

  for (let i = 0; i < padded.length; i += 4) {
    const c0 = padded.charCodeAt(i)
    const c1 = padded.charCodeAt(i + 1)
    const c2 = padded.charCodeAt(i + 2)
    const c3 = padded.charCodeAt(i + 3)
    const v0 = c0 < 128 ? B64_LOOKUP[c0] : -1
    const v1 = c1 < 128 ? B64_LOOKUP[c1] : -1
    const v2 = c2 === 61 ? 0 : c2 < 128 ? B64_LOOKUP[c2] : -1
    const v3 = c3 === 61 ? 0 : c3 < 128 ? B64_LOOKUP[c3] : -1
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) {
      throw new Error('Invalid Base64 character in PEM/Base64 data')
    }
    const triplet = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3
    if (outPos < outLen) out[outPos++] = (triplet >> 16) & 0xff
    if (outPos < outLen) out[outPos++] = (triplet >> 8) & 0xff
    if (outPos < outLen) out[outPos++] = triplet & 0xff
  }
  return out
}

function bytesToHex(bytes: Uint8Array, sep = ''): string {
  const parts: string[] = []
  for (let i = 0; i < bytes.length; i++) {
    parts.push(bytes[i].toString(16).padStart(2, '0'))
  }
  return parts.join(sep)
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '')
  if (clean.length === 0 || clean.length % 2 !== 0) {
    throw new Error('Invalid hex string')
  }
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  let total = 0
  for (const c of chunks) total += c.length
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.length
  }
  return out
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(buf).set(bytes)
  return buf
}

function utf8Encode(str: string): Uint8Array {
  return new TextEncoder().encode(str)
}

function utf8Decode(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
}

const PRINTABLE_ASCII_RE = /^[\x20-\x7e]+$/

function asciiEncode(str: string): Uint8Array {
  const out = new Uint8Array(str.length)
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    if (code < 0x20 || code > 0x7e) {
      throw new Error('IA5String / ASCII field must contain only 7-bit printable ASCII characters')
    }
    out[i] = code
  }
  return out
}

function formatPem(bytes: Uint8Array, label: string): string {
  const b64 = bytesToBase64(bytes)
  const lines = b64.match(/.{1,64}/g) ?? []
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function parseIpv4(ip: string): Uint8Array | null {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  const out = new Uint8Array(4)
  for (let i = 0; i < 4; i++) {
    if (!/^\d{1,3}$/.test(parts[i])) return null
    const n = Number(parts[i])
    if (n < 0 || n > 255 || (parts[i].length > 1 && parts[i].startsWith('0'))) return null
    out[i] = n
  }
  return out
}

function parseIpv6(ip: string): Uint8Array | null {
  if (!ip.includes(':')) return null
  const raw = ip.trim().toLowerCase()
  const halves = raw.split('::')
  if (halves.length > 2) return null

  const parseGroups = (segment: string): number[] | null => {
    if (!segment) return []
    const parts = segment.split(':')
    const nums: number[] = []
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]
      if (i === parts.length - 1 && part.includes('.')) {
        const v4 = parseIpv4(part)
        if (!v4) return null
        nums.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3])
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(part)) return null
        nums.push(Number.parseInt(part, 16))
      }
    }
    return nums
  }

  const left = parseGroups(halves[0])
  if (!left) return null
  let groups: number[]
  if (halves.length === 2) {
    const right = parseGroups(halves[1])
    if (!right) return null
    const missing = 8 - left.length - right.length
    if (missing < 1) return null
    groups = [...left, ...new Array<number>(missing).fill(0), ...right]
  } else {
    if (left.length !== 8) return null
    groups = left
  }

  const out = new Uint8Array(16)
  for (let i = 0; i < 8; i++) {
    out[i * 2] = (groups[i] >> 8) & 0xff
    out[i * 2 + 1] = groups[i] & 0xff
  }
  return out
}

function formatIpBytes(bytes: Uint8Array): string {
  if (bytes.length === 4) {
    return `${bytes[0]}.${bytes[1]}.${bytes[2]}.${bytes[3]}`
  }
  if (bytes.length === 16) {
    const groups: number[] = []
    for (let i = 0; i < 16; i += 2) {
      groups.push((bytes[i] << 8) | bytes[i + 1])
    }
    let bestStart = -1
    let bestLen = 0
    let curStart = -1
    let curLen = 0
    for (let i = 0; i < 8; i++) {
      if (groups[i] === 0) {
        if (curStart === -1) curStart = i
        curLen++
        if (curLen > bestLen) {
          bestStart = curStart
          bestLen = curLen
        }
      } else {
        curStart = -1
        curLen = 0
      }
    }
    if (bestLen < 2) return groups.map((g) => g.toString(16)).join(':')
    const head = groups.slice(0, bestStart).map((g) => g.toString(16)).join(':')
    const tail = groups
      .slice(bestStart + bestLen)
      .map((g) => g.toString(16))
      .join(':')
    return `${head}::${tail}`
  }
  return bytesToHex(bytes, ':')
}

/* -------------------------------------------------------------------------- */
/*  RFC 2986 / ITU-T X.690 ASN.1 DER Encoder                                  */
/* -------------------------------------------------------------------------- */

function derLength(len: number): Uint8Array {
  if (len < 0x80) return new Uint8Array([len])
  const octets: number[] = []
  let rem = len
  while (rem > 0) {
    octets.unshift(rem & 0xff)
    rem = Math.floor(rem / 256)
  }
  return new Uint8Array([0x80 | octets.length, ...octets])
}

function derTlv(tag: number, content: Uint8Array): Uint8Array {
  return concatBytes(new Uint8Array([tag]), derLength(content.length), content)
}

function derSequence(...items: Uint8Array[]): Uint8Array {
  return derTlv(0x30, concatBytes(...items))
}

function compareLex(a: Uint8Array, b: Uint8Array): number {
  const min = Math.min(a.length, b.length)
  for (let i = 0; i < min; i++) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return a.length - b.length
}

function derSet(...items: Uint8Array[]): Uint8Array {
  const sorted = [...items].sort(compareLex)
  return derTlv(0x31, concatBytes(...sorted))
}

function derIntegerUnsigned(bytes: Uint8Array): Uint8Array {
  let start = 0
  while (start < bytes.length - 1 && bytes[start] === 0) start++
  const trimmed = bytes.subarray(start)
  const needsZeroPad = (trimmed[0] & 0x80) !== 0
  const payload = needsZeroPad ? concatBytes(new Uint8Array([0x00]), trimmed) : trimmed
  return derTlv(0x02, payload)
}

function derSmallInt(val: number): Uint8Array {
  if (val === 0) return new Uint8Array([0x02, 0x01, 0x00])
  const octets: number[] = []
  let rem = val
  while (rem > 0) {
    octets.unshift(rem & 0xff)
    rem = Math.floor(rem / 256)
  }
  return derIntegerUnsigned(new Uint8Array(octets))
}

function derNull(): Uint8Array {
  return new Uint8Array([0x05, 0x00])
}

function derOctetString(bytes: Uint8Array): Uint8Array {
  return derTlv(0x04, bytes)
}

function derBitString(bytes: Uint8Array, unusedBits = 0): Uint8Array {
  return derTlv(0x03, concatBytes(new Uint8Array([unusedBits]), bytes))
}

function derOid(oid: string): Uint8Array {
  const arcs = oid.split('.').map((s) => BigInt(s))
  if (arcs.length < 2) throw new Error(`Invalid OID: ${oid}`)
  const out: number[] = [Number(arcs[0] * 40n + arcs[1])]
  for (let i = 2; i < arcs.length; i++) {
    let val = arcs[i]
    if (val === 0n) {
      out.push(0)
      continue
    }
    const base128: number[] = []
    while (val > 0n) {
      base128.unshift(Number(val & 0x7fn))
      val >>= 7n
    }
    for (let j = 0; j < base128.length - 1; j++) {
      out.push(base128[j] | 0x80)
    }
    out.push(base128[base128.length - 1])
  }
  return derTlv(0x06, new Uint8Array(out))
}

function derUtf8String(str: string): Uint8Array {
  return derTlv(0x0c, utf8Encode(str))
}

function derPrintableString(str: string): Uint8Array {
  return derTlv(0x13, asciiEncode(str))
}

function derIa5String(str: string): Uint8Array {
  return derTlv(0x16, asciiEncode(str))
}

function ecdsaRawP1363ToDer(rawSig: Uint8Array): Uint8Array {
  if (rawSig.length === 0 || rawSig.length % 2 !== 0) {
    throw new Error('Invalid IEEE P1363 ECDSA signature length')
  }
  const half = rawSig.length / 2
  const r = rawSig.subarray(0, half)
  const s = rawSig.subarray(half)
  return derSequence(derIntegerUnsigned(r), derIntegerUnsigned(s))
}

/* -------------------------------------------------------------------------- */
/*  ASN.1 DER Parser & TLV Tree Builder                                       */
/* -------------------------------------------------------------------------- */

interface Asn1TreeNode {
  id: string
  tag: number
  tagClass: 'Universal' | 'Application' | 'Context' | 'Private'
  tagNum: number
  tagHex: string
  tagName: string
  constructed: boolean
  offset: number
  headerLen: number
  valueOffset: number
  valueLen: number
  totalLen: number
  rawBytes: Uint8Array
  value: Uint8Array
  summary: string
  oid?: string
  oidName?: string
  children: Asn1TreeNode[]
  encapsulated?: Asn1TreeNode[]
}

function decodeOidBytes(bytes: Uint8Array): string {
  if (bytes.length === 0) return ''
  const first = bytes[0]
  const arcs: string[] = []
  if (first < 40) {
    arcs.push('0', String(first))
  } else if (first < 80) {
    arcs.push('1', String(first - 40))
  } else {
    arcs.push('2', String(first - 80))
  }
  let acc = 0n
  let inProgress = false
  for (let i = 1; i < bytes.length; i++) {
    const b = bytes[i]
    acc = (acc << 7n) | BigInt(b & 0x7f)
    inProgress = true
    if ((b & 0x80) === 0) {
      arcs.push(acc.toString())
      acc = 0n
      inProgress = false
    }
  }
  if (inProgress) arcs.push(acc.toString())
  return arcs.join('.')
}

function parseAsn1Node(
  bytes: Uint8Array,
  start: number,
  limit: number,
  path: string,
  depth = 0,
): Asn1TreeNode {
  if (depth > 28) throw new Error('ASN.1 nesting depth limit exceeded')
  if (start >= limit) throw new Error(`Unexpected end of ASN.1 data at offset ${start}`)

  const firstTag = bytes[start]
  const clsIndex = (firstTag >> 6) & 0x03
  const tagClass = (['Universal', 'Application', 'Context', 'Private'] as const)[clsIndex]
  const constructed = (firstTag & 0x20) !== 0
  let tagNum = firstTag & 0x1f
  let pos = start + 1

  if (tagNum === 0x1f) {
    tagNum = 0
    while (pos < limit) {
      const b = bytes[pos++]
      tagNum = (tagNum << 7) | (b & 0x7f)
      if ((b & 0x80) === 0) break
    }
  }

  if (pos >= limit) throw new Error(`Truncated ASN.1 length at offset ${start}`)
  const lenByte = bytes[pos++]
  let valueLen = 0
  if (lenByte < 0x80) {
    valueLen = lenByte
  } else {
    const numOctets = lenByte & 0x7f
    if (numOctets === 0 || numOctets > 4 || pos + numOctets > limit) {
      throw new Error(`Invalid or indefinite ASN.1 length at offset ${start}`)
    }
    for (let i = 0; i < numOctets; i++) {
      valueLen = valueLen * 256 + bytes[pos++]
    }
  }

  const valueOffset = pos
  const headerLen = valueOffset - start
  const end = valueOffset + valueLen
  if (end > limit) {
    throw new Error(`ASN.1 element at offset ${start} exceeds bounds (${end} > ${limit})`)
  }

  const value = bytes.subarray(valueOffset, end)
  const rawBytes = bytes.subarray(start, end)
  const tagHex = `0x${firstTag.toString(16).padStart(2, '0').toUpperCase()}`
  const tagName =
    tagClass === 'Universal'
      ? (UNIVERSAL_TAGS[tagNum] ?? `UNIVERSAL(${tagNum})`)
      : `${tagClass.toUpperCase()} [${tagNum}]${constructed ? ' CONSTRUCTED' : ''}`

  const children: Asn1TreeNode[] = []
  if (constructed) {
    let cursor = valueOffset
    let idx = 0
    while (cursor < end) {
      const child = parseAsn1Node(bytes, cursor, end, `${path}.${idx}`, depth + 1)
      children.push(child)
      cursor += child.totalLen
      idx++
    }
  }

  let oid: string | undefined
  let oidName: string | undefined
  let summary = ''
  let encapsulated: Asn1TreeNode[] | undefined

  if (tagClass === 'Universal') {
    if (tagNum === 0x06) {
      oid = decodeOidBytes(value)
      const known = OID_DB[oid]
      oidName = known ? `${known.short} (${known.name})` : undefined
      summary = known ? `${oid} · ${known.short}` : oid
    } else if (tagNum === 0x02) {
      if (value.length <= 6) {
        let num = 0n
        for (const b of value) num = (num << 8n) | BigInt(b)
        summary = num.toString()
      } else {
        const trimmed = value[0] === 0 ? value.subarray(1) : value
        summary = `${trimmed.length * 8} bits (${bytesToHex(trimmed.subarray(0, 8))}…)`
      }
    } else if (tagNum === 0x01) {
      summary = value[0] === 0 ? 'FALSE' : 'TRUE'
    } else if (tagNum === 0x05) {
      summary = 'NULL'
    } else if (
      tagNum === 0x0c ||
      tagNum === 0x13 ||
      tagNum === 0x16 ||
      tagNum === 0x14 ||
      tagNum === 0x1a ||
      tagNum === 0x12
    ) {
      summary = `"${utf8Decode(value)}"`
    } else if (tagNum === 0x1e) {
      // BMPString (UTF-16BE)
      let chars = ''
      for (let i = 0; i + 1 < value.length; i += 2) {
        chars += String.fromCharCode((value[i] << 8) | value[i + 1])
      }
      summary = `"${chars}"`
    } else if (tagNum === 0x03 && value.length >= 1) {
      const unused = value[0]
      const payload = value.subarray(1)
      summary = `${payload.length} B (${unused} unused bits)`
      if (unused === 0 && payload.length > 2 && payload[0] === 0x30) {
        try {
          const inner = parseAsn1Node(payload, 0, payload.length, `${path}.enc`, depth + 1)
          if (inner.totalLen === payload.length) encapsulated = [inner]
        } catch {
          // Not an encapsulated DER sequence
        }
      }
    } else if (tagNum === 0x04) {
      summary = `${value.length} B`
      if (value.length > 2 && (value[0] === 0x30 || value[0] === 0x03 || value[0] === 0x04)) {
        try {
          const inner = parseAsn1Node(value, 0, value.length, `${path}.enc`, depth + 1)
          if (inner.totalLen === value.length) encapsulated = [inner]
        } catch {
          // Raw octet string
        }
      }
    } else if (tagNum === 0x10 || tagNum === 0x11) {
      summary = `${children.length} elem`
    }
  } else if (tagClass === 'Context' && !constructed) {
    if (tagNum === 1 || tagNum === 2 || tagNum === 6) {
      summary = `"${utf8Decode(value)}"`
    } else if (tagNum === 7 && (value.length === 4 || value.length === 16)) {
      summary = formatIpBytes(value)
    } else {
      summary = `${value.length} B`
    }
  } else if (constructed) {
    summary = `${children.length} elem`
  }

  return {
    id: path,
    tag: firstTag,
    tagClass,
    tagNum,
    tagHex,
    tagName,
    constructed,
    offset: start,
    headerLen,
    valueOffset,
    valueLen,
    totalLen: end - start,
    rawBytes,
    value,
    summary,
    oid,
    oidName,
    children,
    encapsulated,
  }
}

/* -------------------------------------------------------------------------- */
/*  CSR Types, SAN Parsing, OpenSSL Config & Generation                       */
/* -------------------------------------------------------------------------- */

type KeyProfileId = 'ec-p256' | 'ec-p384' | 'rsa-2048' | 'rsa-4096'

interface SubjectForm {
  cn: string
  o: string
  ou: string
  l: string
  st: string
  c: string
  email: string
}

interface ParsedSanEntry {
  raw: string
  type: 'DNS' | 'IP' | 'EMAIL'
  value: string
  ipBytes?: Uint8Array
  ipVersion?: 4 | 6
  valid: boolean
  reason?: string
}

interface GeneratedCsrBundle {
  csrPem: string
  privateKeyPem: string
  publicKeyPem: string
  spkiSha256Colon: string
  spkiSha256Hex: string
  keyProfile: KeyProfileId
  derByteLength: number
  generatedMs: number
  sanCount: number
}

interface ParsedDnItem {
  oid: string
  short: string
  name: string
  value: string
  tagName: string
}

interface ParsedSanItem {
  type: 'DNS' | 'IP' | 'EMAIL' | 'URI' | 'OTHER'
  value: string
}

interface ParsedExtensionItem {
  oid: string
  short: string
  name: string
  critical: boolean
  summary: string
  details: string[]
}

interface ParsedCsrInfo {
  derBytes: Uint8Array
  tree: Asn1TreeNode
  version: number
  subject: ParsedDnItem[]
  subjectLine: string
  spkiBytes: Uint8Array
  spkiPem: string
  publicKeyAlgOid: string
  publicKeyAlgName: string
  publicKeyCurve?: 'P-256' | 'P-384' | 'P-521' | 'secp256k1'
  publicKeyBits: number | null
  rsaExponent?: string
  sigAlgOid: string
  sigAlgName: string
  sigAlgShort: string
  signatureBytes: Uint8Array
  criBytes: Uint8Array
  sans: ParsedSanItem[]
  keyUsages: string[]
  extKeyUsages: string[]
  extensions: ParsedExtensionItem[]
  extraAttributes: Array<{ oid: string; name: string; summary: string }>
}

type VerifyStatus = 'idle' | 'verifying' | 'valid' | 'invalid' | 'unsupported'

const KEY_PROFILES: Record<
  KeyProfileId,
  {
    sigOid: string
    sigName: string
    family: 'ECDSA' | 'RSA'
    curve?: 'P-256' | 'P-384'
    rsaBits?: 2048 | 4096
    hash: 'SHA-256' | 'SHA-384'
    opensslNewKey: string
    bitsLabel: string
  }
> = {
  'ec-p256': {
    sigOid: '1.2.840.10045.4.3.2',
    sigName: 'ecdsa-with-SHA256',
    family: 'ECDSA',
    curve: 'P-256',
    hash: 'SHA-256',
    opensslNewKey: 'ec -pkeyopt ec_paramgen_curve:prime256v1',
    bitsLabel: 'ECDSA P-256',
  },
  'ec-p384': {
    sigOid: '1.2.840.10045.4.3.3',
    sigName: 'ecdsa-with-SHA384',
    family: 'ECDSA',
    curve: 'P-384',
    hash: 'SHA-384',
    opensslNewKey: 'ec -pkeyopt ec_paramgen_curve:secp384r1',
    bitsLabel: 'ECDSA P-384',
  },
  'rsa-2048': {
    sigOid: '1.2.840.113549.1.1.11',
    sigName: 'sha256WithRSAEncryption',
    family: 'RSA',
    rsaBits: 2048,
    hash: 'SHA-256',
    opensslNewKey: 'rsa:2048',
    bitsLabel: 'RSA-2048',
  },
  'rsa-4096': {
    sigOid: '1.2.840.113549.1.1.11',
    sigName: 'sha256WithRSAEncryption',
    family: 'RSA',
    rsaBits: 4096,
    hash: 'SHA-256',
    opensslNewKey: 'rsa:4096',
    bitsLabel: 'RSA-4096',
  },
}

function parseSanInputList(raw: string): ParsedSanEntry[] {
  const tokens = raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const seen = new Set<string>()
  const entries: ParsedSanEntry[] = []

  for (const token of tokens) {
    let forcedType: 'DNS' | 'IP' | 'EMAIL' | null = null
    let val = token

    const prefixMatch = token.match(/^(dns|ip|email|rfc822)\s*:\s*(.+)$/i)
    if (prefixMatch) {
      const p = prefixMatch[1].toLowerCase()
      val = prefixMatch[2].trim()
      if (p === 'dns') forcedType = 'DNS'
      else if (p === 'ip') forcedType = 'IP'
      else forcedType = 'EMAIL'
    }

    const v4 = parseIpv4(val)
    const v6 = v4 ? null : parseIpv6(val)
    const isIp = Boolean(v4 || v6)
    const isEmail =
      val.includes('@') &&
      PRINTABLE_ASCII_RE.test(val) &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)

    let resolvedType: 'DNS' | 'IP' | 'EMAIL'
    if (forcedType) {
      resolvedType = forcedType
    } else if (isIp) {
      resolvedType = 'IP'
    } else if (val.includes('@')) {
      resolvedType = 'EMAIL'
    } else {
      resolvedType = 'DNS'
    }

    const dedupeKey = `${resolvedType}:${val.toLowerCase()}`
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)

    if (resolvedType === 'IP') {
      const ipBytes = v4 ?? v6 ?? undefined
      entries.push({
        raw: token,
        type: 'IP',
        value: ipBytes ? formatIpBytes(ipBytes) : val,
        ipBytes,
        ipVersion: v4 ? 4 : v6 ? 6 : undefined,
        valid: Boolean(ipBytes),
        reason: ipBytes ? undefined : 'invalid-ip',
      })
    } else if (resolvedType === 'EMAIL') {
      entries.push({
        raw: token,
        type: 'EMAIL',
        value: val,
        valid: isEmail,
        reason: isEmail ? undefined : 'invalid-email',
      })
    } else {
      const validDns =
        val.length > 0 &&
        val.length <= 253 &&
        /^(\*\.)?[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(
          val,
        )
      entries.push({
        raw: token,
        type: 'DNS',
        value: val,
        valid: validDns,
        reason: validDns ? undefined : 'invalid-dns',
      })
    }
  }

  return entries
}

function buildSubjectDer(subject: SubjectForm): Uint8Array {
  const rdns: Uint8Array[] = []
  const pushAttr = (oid: string, value: string, encoding: 'utf8' | 'printable' | 'ia5') => {
    const trimmed = value.trim()
    if (!trimmed) return
    const valDer =
      encoding === 'printable'
        ? derPrintableString(trimmed.toUpperCase())
        : encoding === 'ia5'
          ? derIa5String(trimmed)
          : derUtf8String(trimmed)
    rdns.push(derSet(derSequence(derOid(oid), valDer)))
  }

  pushAttr('2.5.4.6', subject.c, 'printable')
  pushAttr('2.5.4.8', subject.st, 'utf8')
  pushAttr('2.5.4.7', subject.l, 'utf8')
  pushAttr('2.5.4.10', subject.o, 'utf8')
  pushAttr('2.5.4.11', subject.ou, 'utf8')
  pushAttr('2.5.4.3', subject.cn, 'utf8')
  pushAttr('1.2.840.113549.1.9.1', subject.email, 'ia5')

  return derSequence(...rdns)
}

function buildExtensionRequestAttributes(sans: ParsedSanEntry[]): Uint8Array {
  const validSans = sans.filter((s) => s.valid)
  if (validSans.length === 0) {
    // [0] IMPLICIT Attributes (empty)
    return derTlv(0xa0, new Uint8Array(0))
  }

  const generalNames: Uint8Array[] = []
  for (const san of validSans) {
    if (san.type === 'DNS') {
      // dNSName [2] IMPLICIT IA5String -> 0x82
      generalNames.push(derTlv(0x82, asciiEncode(san.value)))
    } else if (san.type === 'EMAIL') {
      // rfc822Name [1] IMPLICIT IA5String -> 0x81
      generalNames.push(derTlv(0x81, asciiEncode(san.value)))
    } else if (san.type === 'IP' && san.ipBytes) {
      // iPAddress [7] IMPLICIT OCTET STRING -> 0x87
      generalNames.push(derTlv(0x87, san.ipBytes))
    }
  }

  const sanExtValue = derSequence(...generalNames)
  const sanExtension = derSequence(derOid('2.5.29.17'), derOctetString(sanExtValue))
  const extensionsSeq = derSequence(sanExtension)

  const extRequestAttr = derSequence(
    derOid('1.2.840.113549.1.9.14'),
    derSet(extensionsSeq),
  )

  // attributes [0] IMPLICIT Attributes
  return derTlv(0xa0, extRequestAttr)
}

function buildOpenSslArtifacts(
  subject: SubjectForm,
  profile: KeyProfileId,
  sans: ParsedSanEntry[],
): { cli: string; cnf: string } {
  const meta = KEY_PROFILES[profile]
  const validSans = sans.filter((s) => s.valid)

  const escapeSubj = (v: string) => v.trim().replace(/\//g, '\\/')
  const subjParts: string[] = []
  if (subject.c.trim()) subjParts.push(`C=${escapeSubj(subject.c.toUpperCase())}`)
  if (subject.st.trim()) subjParts.push(`ST=${escapeSubj(subject.st)}`)
  if (subject.l.trim()) subjParts.push(`L=${escapeSubj(subject.l)}`)
  if (subject.o.trim()) subjParts.push(`O=${escapeSubj(subject.o)}`)
  if (subject.ou.trim()) subjParts.push(`OU=${escapeSubj(subject.ou)}`)
  if (subject.cn.trim()) subjParts.push(`CN=${escapeSubj(subject.cn)}`)
  if (subject.email.trim()) subjParts.push(`emailAddress=${escapeSubj(subject.email)}`)

  const subjStr = `/${subjParts.join('/')}`
  const safeBase = (subject.cn.trim() || 'server')
    .replace(/^\*\./, 'wildcard.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .toLowerCase()

  const addExtArg =
    validSans.length > 0
      ? ` \\\n  -addext "subjectAltName=${validSans
          .map((s) => `${s.type === 'EMAIL' ? 'email' : s.type}:${s.value}`)
          .join(',')}"`
      : ''

  const digestFlag = meta.hash === 'SHA-384' ? '-sha384' : '-sha256'
  const cli = [
    `openssl req -new -newkey ${meta.opensslNewKey} -nodes ${digestFlag} \\`,
    `  -keyout ${safeBase}.key \\`,
    `  -out ${safeBase}.csr \\`,
    `  -subj "${subjStr}"${addExtArg}`,
  ].join('\n')

  const dnLines: string[] = []
  if (subject.c.trim()) dnLines.push(`C  = ${subject.c.trim().toUpperCase()}`)
  if (subject.st.trim()) dnLines.push(`ST = ${subject.st.trim()}`)
  if (subject.l.trim()) dnLines.push(`L  = ${subject.l.trim()}`)
  if (subject.o.trim()) dnLines.push(`O  = ${subject.o.trim()}`)
  if (subject.ou.trim()) dnLines.push(`OU = ${subject.ou.trim()}`)
  if (subject.cn.trim()) dnLines.push(`CN = ${subject.cn.trim()}`)
  if (subject.email.trim()) dnLines.push(`emailAddress = ${subject.email.trim()}`)

  const cnfLines: string[] = [
    '[req]',
    'default_md         = ' + (meta.hash === 'SHA-384' ? 'sha384' : 'sha256'),
    'prompt             = no',
    'utf8               = yes',
    'distinguished_name = dn',
  ]
  if (validSans.length > 0) {
    cnfLines.push('req_extensions     = req_ext')
  }
  cnfLines.push('', '[dn]', ...dnLines)

  if (validSans.length > 0) {
    cnfLines.push('', '[req_ext]', 'subjectAltName = @alt_names', '', '[alt_names]')
    let dnsIdx = 1
    let ipIdx = 1
    let emailIdx = 1
    for (const s of validSans) {
      if (s.type === 'DNS') cnfLines.push(`DNS.${dnsIdx++}   = ${s.value}`)
      else if (s.type === 'IP') cnfLines.push(`IP.${ipIdx++}    = ${s.value}`)
      else cnfLines.push(`email.${emailIdx++} = ${s.value}`)
    }
  }

  return { cli, cnf: cnfLines.join('\n') }
}

async function generatePkcs10Csr(
  subject: SubjectForm,
  profileId: KeyProfileId,
  sans: ParsedSanEntry[],
): Promise<GeneratedCsrBundle> {
  const startedAt = performance.now()
  const profile = KEY_PROFILES[profileId]

  let keyPair: CryptoKeyPair
  if (profile.family === 'ECDSA') {
    keyPair = (await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: profile.curve! },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair
  } else {
    keyPair = (await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: profile.rsaBits!,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: profile.hash,
      },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair
  }

  const spkiBuf = await crypto.subtle.exportKey('spki', keyPair.publicKey)
  const pkcs8Buf = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey)
  const spkiBytes = new Uint8Array(spkiBuf)
  const pkcs8Bytes = new Uint8Array(pkcs8Buf)

  // CertificationRequestInfo ::= SEQUENCE { version, subject, subjectPKInfo, attributes [0] }
  const versionDer = derSmallInt(0)
  const subjectDer = buildSubjectDer(subject)
  const attributesDer = buildExtensionRequestAttributes(sans)
  const criDer = derSequence(versionDer, subjectDer, spkiBytes, attributesDer)

  // Sign CertificationRequestInfo DER bytes
  let sigBytesForBitString: Uint8Array
  let sigAlgDer: Uint8Array
  if (profile.family === 'ECDSA') {
    const rawSigBuf = await crypto.subtle.sign(
      { name: 'ECDSA', hash: { name: profile.hash } },
      keyPair.privateKey,
      toArrayBuffer(criDer),
    )
    sigBytesForBitString = ecdsaRawP1363ToDer(new Uint8Array(rawSigBuf))
    // RFC 5758 §3.2: ECDSA AlgorithmIdentifier omits parameters
    sigAlgDer = derSequence(derOid(profile.sigOid))
  } else {
    const rawSigBuf = await crypto.subtle.sign(
      { name: 'RSASSA-PKCS1-v1_5' },
      keyPair.privateKey,
      toArrayBuffer(criDer),
    )
    sigBytesForBitString = new Uint8Array(rawSigBuf)
    // RFC 3279 / RFC 8017: RSA PKCS#1 v1.5 includes NULL parameters
    sigAlgDer = derSequence(derOid(profile.sigOid), derNull())
  }

  const csrDer = derSequence(criDer, sigAlgDer, derBitString(sigBytesForBitString, 0))

  const spkiDigestBuf = await crypto.subtle.digest('SHA-256', spkiBuf)
  const spkiDigest = new Uint8Array(spkiDigestBuf)

  return {
    csrPem: formatPem(csrDer, 'CERTIFICATE REQUEST'),
    privateKeyPem: formatPem(pkcs8Bytes, 'PRIVATE KEY'),
    publicKeyPem: formatPem(spkiBytes, 'PUBLIC KEY'),
    spkiSha256Colon: bytesToHex(spkiDigest, ':').toUpperCase(),
    spkiSha256Hex: bytesToHex(spkiDigest, ''),
    keyProfile: profileId,
    derByteLength: csrDer.length,
    generatedMs: Math.max(1, Math.round(performance.now() - startedAt)),
    sanCount: sans.filter((s) => s.valid).length,
  }
}

/* -------------------------------------------------------------------------- */
/*  CSR Decoder & Live Web Crypto RFC 2986 Verifier                           */
/* -------------------------------------------------------------------------- */

function extractCsrDerBytes(raw: string): Uint8Array {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('Empty CSR input')

  const pemMatch = trimmed.match(
    /-----BEGIN ((?:NEW )?CERTIFICATE REQUEST)-----([\s\S]*?)-----END \1-----/,
  )
  if (pemMatch) {
    return base64ToBytes(pemMatch[2])
  }

  const genericPem = trimmed.match(/-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/)
  if (genericPem) {
    throw new Error(`Expected CERTIFICATE REQUEST PEM, got "${genericPem[1].trim()}"`)
  }

  const compactHex = trimmed.replace(/[\s:,-]/g, '')
  if (/^(?:0x)?30[0-9a-fA-F]+$/i.test(compactHex) && compactHex.replace(/^0x/i, '').length % 2 === 0) {
    return hexToBytes(compactHex.replace(/^0x/i, ''))
  }

  return base64ToBytes(trimmed)
}

function decodeBitStringKeyUsages(bitStringNode: Asn1TreeNode): string[] {
  if (bitStringNode.value.length < 2) return []
  const unusedBits = bitStringNode.value[0]
  const payload = bitStringNode.value.subarray(1)
  const totalBits = payload.length * 8 - unusedBits
  const usages: string[] = []
  for (let bit = 0; bit < Math.min(totalBits, KEY_USAGE_BITS.length); bit++) {
    const byteIdx = Math.floor(bit / 8)
    const mask = 0x80 >> (bit % 8)
    if ((payload[byteIdx] & mask) !== 0) {
      usages.push(KEY_USAGE_BITS[bit])
    }
  }
  return usages
}

function computeUnsignedBitLength(bytes: Uint8Array): number {
  let start = 0
  while (start < bytes.length && bytes[start] === 0) start++
  if (start >= bytes.length) return 0
  const first = bytes[start]
  const leading = 32 - Math.clz32(first)
  return (bytes.length - start - 1) * 8 + leading
}

function parseCsrDocument(raw: string): ParsedCsrInfo {
  const derBytes = extractCsrDerBytes(raw)
  const tree = parseAsn1Node(derBytes, 0, derBytes.length, '0')
  if (tree.tagClass !== 'Universal' || tree.tagNum !== 0x10 || tree.children.length < 3) {
    throw new Error('Not a valid PKCS#10 CertificationRequest SEQUENCE')
  }

  const [criNode, sigAlgNode, sigBitNode] = tree.children
  if (criNode.tagClass !== 'Universal' || criNode.tagNum !== 0x10 || criNode.children.length < 3) {
    throw new Error('Malformed CertificationRequestInfo structure')
  }
  if (sigAlgNode.tagClass !== 'Universal' || sigAlgNode.tagNum !== 0x10 || !sigAlgNode.children[0]?.oid) {
    throw new Error('Malformed signatureAlgorithm AlgorithmIdentifier')
  }
  if (sigBitNode.tagClass !== 'Universal' || sigBitNode.tagNum !== 0x03 || sigBitNode.value.length < 2) {
    throw new Error('Malformed signature BIT STRING')
  }

  const versionNode = criNode.children[0]
  const subjectNode = criNode.children[1]
  const spkiNode = criNode.children[2]
  const attrsNode = criNode.children[3]

  const version = versionNode.value.length > 0 ? versionNode.value[versionNode.value.length - 1] : 0

  // Parse Subject DN
  const subject: ParsedDnItem[] = []
  for (const rdnSet of subjectNode.children) {
    for (const atv of rdnSet.children) {
      const oidNode = atv.children[0]
      const valNode = atv.children[1]
      if (!oidNode?.oid || !valNode) continue
      const known = OID_DB[oidNode.oid]
      let decoded = ''
      if (valNode.tagNum === 0x1e) {
        for (let i = 0; i + 1 < valNode.value.length; i += 2) {
          decoded += String.fromCharCode((valNode.value[i] << 8) | valNode.value[i + 1])
        }
      } else {
        decoded = utf8Decode(valNode.value)
      }
      subject.push({
        oid: oidNode.oid,
        short: known?.short ?? oidNode.oid,
        name: known?.name ?? oidNode.oid,
        value: decoded,
        tagName: valNode.tagName,
      })
    }
  }
  const subjectLine = subject.map((d) => `${d.short}=${d.value}`).join(', ')

  // Parse SubjectPublicKeyInfo
  const spkiBytes = spkiNode.rawBytes
  const spkiPem = formatPem(spkiBytes, 'PUBLIC KEY')
  const pkAlgSeq = spkiNode.children[0]
  const pkBitNode = spkiNode.children[1]
  const publicKeyAlgOid = pkAlgSeq?.children[0]?.oid ?? ''
  const pkParamOid = pkAlgSeq?.children[1]?.oid

  let publicKeyAlgName = OID_DB[publicKeyAlgOid]?.short ?? publicKeyAlgOid
  let publicKeyCurve: ParsedCsrInfo['publicKeyCurve']
  let publicKeyBits: number | null = null
  let rsaExponent: string | undefined

  if (publicKeyAlgOid === '1.2.840.113549.1.1.1' && pkBitNode && pkBitNode.value.length > 1) {
    publicKeyAlgName = 'RSA'
    try {
      const rsaKeyPayload = pkBitNode.value.subarray(1)
      const rsaKeySeq = parseAsn1Node(rsaKeyPayload, 0, rsaKeyPayload.length, 'rsa')
      if (rsaKeySeq.children.length >= 2) {
        publicKeyBits = computeUnsignedBitLength(rsaKeySeq.children[0].value)
        let exp = 0n
        for (const b of rsaKeySeq.children[1].value) exp = (exp << 8n) | BigInt(b)
        rsaExponent = exp.toString()
      }
    } catch {
      // Fallback
    }
  } else if (publicKeyAlgOid === '1.2.840.10045.2.1') {
    publicKeyAlgName = 'ECDSA'
    if (pkParamOid === '1.2.840.10045.3.1.7') {
      publicKeyCurve = 'P-256'
      publicKeyBits = 256
    } else if (pkParamOid === '1.3.132.0.34') {
      publicKeyCurve = 'P-384'
      publicKeyBits = 384
    } else if (pkParamOid === '1.3.132.0.35') {
      publicKeyCurve = 'P-521'
      publicKeyBits = 521
    } else if (pkParamOid === '1.3.132.0.10') {
      publicKeyCurve = 'secp256k1'
      publicKeyBits = 256
    }
  } else if (publicKeyAlgOid === '1.3.101.112') {
    publicKeyAlgName = 'Ed25519'
    publicKeyBits = 256
  } else if (publicKeyAlgOid === '1.3.101.113') {
    publicKeyAlgName = 'Ed448'
    publicKeyBits = 456
  }

  // Parse Signature Algorithm & Bytes
  const sigAlgOid = sigAlgNode.children[0].oid!
  const sigAlgEntry = OID_DB[sigAlgOid]
  const sigAlgShort = sigAlgEntry?.short ?? sigAlgOid
  const sigAlgName = sigAlgEntry?.name ?? sigAlgOid
  const signatureBytes = sigBitNode.value.subarray(1)

  // Parse Attributes & Extensions
  const sans: ParsedSanItem[] = []
  const keyUsages: string[] = []
  const extKeyUsages: string[] = []
  const extensions: ParsedExtensionItem[] = []
  const extraAttributes: Array<{ oid: string; name: string; summary: string }> = []

  if (attrsNode && attrsNode.tagClass === 'Context' && attrsNode.tagNum === 0) {
    for (const attrSeq of attrsNode.children) {
      const attrOid = attrSeq.children[0]?.oid
      const attrSet = attrSeq.children[1]
      if (!attrOid || !attrSet) continue

      if (attrOid === '1.2.840.113549.1.9.14') {
        // extensionRequest -> SET OF SEQUENCE OF Extension
        const extSeqList = attrSet.children[0]
        if (!extSeqList) continue
        for (const ext of extSeqList.children) {
          const extOid = ext.children[0]?.oid
          if (!extOid) continue
          let critical = false
          let extValNode = ext.children[1]
          if (extValNode?.tagClass === 'Universal' && extValNode.tagNum === 0x01) {
            critical = extValNode.value[0] !== 0
            extValNode = ext.children[2]
          }
          if (!extValNode) continue

          const knownExt = OID_DB[extOid]
          const details: string[] = []
          let summary = `${extValNode.value.length} B`

          if (extOid === '2.5.29.17') {
            // subjectAltName
            try {
              const gnSeq = parseAsn1Node(extValNode.value, 0, extValNode.value.length, 'san')
              for (const gn of gnSeq.children) {
                if (gn.tagClass !== 'Context') continue
                if (gn.tagNum === 2) {
                  const v = utf8Decode(gn.value)
                  sans.push({ type: 'DNS', value: v })
                  details.push(`DNS:${v}`)
                } else if (gn.tagNum === 7) {
                  const v = formatIpBytes(gn.value)
                  sans.push({ type: 'IP', value: v })
                  details.push(`IP:${v}`)
                } else if (gn.tagNum === 1) {
                  const v = utf8Decode(gn.value)
                  sans.push({ type: 'EMAIL', value: v })
                  details.push(`email:${v}`)
                } else if (gn.tagNum === 6) {
                  const v = utf8Decode(gn.value)
                  sans.push({ type: 'URI', value: v })
                  details.push(`URI:${v}`)
                } else {
                  const v = bytesToHex(gn.value, ':')
                  sans.push({ type: 'OTHER', value: `[${gn.tagNum}] ${v}` })
                  details.push(`[${gn.tagNum}]:${v}`)
                }
              }
              summary = details.join(', ') || summary
            } catch {
              summary = bytesToHex(extValNode.value, ':')
            }
          } else if (extOid === '2.5.29.15') {
            // keyUsage
            try {
              const kuBits = parseAsn1Node(extValNode.value, 0, extValNode.value.length, 'ku')
              const parsedKu = decodeBitStringKeyUsages(kuBits)
              keyUsages.push(...parsedKu)
              details.push(...parsedKu)
              summary = parsedKu.join(', ') || summary
            } catch {
              summary = bytesToHex(extValNode.value, ':')
            }
          } else if (extOid === '2.5.29.37') {
            // extKeyUsage
            try {
              const ekuSeq = parseAsn1Node(extValNode.value, 0, extValNode.value.length, 'eku')
              for (const item of ekuSeq.children) {
                if (!item.oid) continue
                const label = OID_DB[item.oid]?.short ?? item.oid
                extKeyUsages.push(label)
                details.push(`${label} (${item.oid})`)
              }
              summary = extKeyUsages.join(', ') || summary
            } catch {
              summary = bytesToHex(extValNode.value, ':')
            }
          } else if (extOid === '2.5.29.19') {
            // basicConstraints
            try {
              const bcSeq = parseAsn1Node(extValNode.value, 0, extValNode.value.length, 'bc')
              const caFlag =
                bcSeq.children[0]?.tagNum === 0x01 ? bcSeq.children[0].value[0] !== 0 : false
              summary = `CA:${caFlag ? 'TRUE' : 'FALSE'}`
              details.push(summary)
            } catch {
              summary = bytesToHex(extValNode.value, ':')
            }
          } else {
            summary = bytesToHex(extValNode.value.subarray(0, 24), ':')
          }

          extensions.push({
            oid: extOid,
            short: knownExt?.short ?? extOid,
            name: knownExt?.name ?? extOid,
            critical,
            summary,
            details,
          })
        }
      } else {
        const knownAttr = OID_DB[attrOid]
        const firstVal = attrSet.children[0]
        extraAttributes.push({
          oid: attrOid,
          name: knownAttr?.short ?? attrOid,
          summary: firstVal?.summary || `${attrSet.value.length} B`,
        })
      }
    }
  }

  return {
    derBytes,
    tree,
    version,
    subject,
    subjectLine,
    spkiBytes,
    spkiPem,
    publicKeyAlgOid,
    publicKeyAlgName,
    publicKeyCurve,
    publicKeyBits,
    rsaExponent,
    sigAlgOid,
    sigAlgName,
    sigAlgShort,
    signatureBytes,
    criBytes: criNode.rawBytes,
    sans,
    keyUsages,
    extKeyUsages,
    extensions,
    extraAttributes,
  }
}

function derEcdsaToP1363(derSig: Uint8Array, coordLen: number): Uint8Array {
  const seq = parseAsn1Node(derSig, 0, derSig.length, 'ecdsa')
  if (seq.tagClass !== 'Universal' || seq.tagNum !== 0x10 || seq.children.length !== 2) {
    throw new Error('Malformed DER ECDSA signature SEQUENCE')
  }
  const [rNode, sNode] = seq.children
  if (rNode.tagNum !== 0x02 || sNode.tagNum !== 0x02) {
    throw new Error('ECDSA DER signature must contain two INTEGER values')
  }

  const stripLeadingZeros = (v: Uint8Array) => {
    let i = 0
    while (i < v.length && v[i] === 0) i++
    return v.subarray(i)
  }

  const r = stripLeadingZeros(rNode.value)
  const s = stripLeadingZeros(sNode.value)
  if (r.length > coordLen || s.length > coordLen) {
    throw new Error('ECDSA signature integer exceeds curve coordinate length')
  }

  const out = new Uint8Array(coordLen * 2)
  out.set(r, coordLen - r.length)
  out.set(s, coordLen * 2 - s.length)
  return out
}

async function verifyCsrSignature(
  parsed: ParsedCsrInfo,
): Promise<{ status: VerifyStatus; detail?: string }> {
  const rsaHashMap: Record<string, 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'> = {
    '1.2.840.113549.1.1.5': 'SHA-1',
    '1.2.840.113549.1.1.11': 'SHA-256',
    '1.2.840.113549.1.1.12': 'SHA-384',
    '1.2.840.113549.1.1.13': 'SHA-512',
  }

  const ecdsaHashMap: Record<string, 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'> = {
    '1.2.840.10045.4.1': 'SHA-1',
    '1.2.840.10045.4.3.2': 'SHA-256',
    '1.2.840.10045.4.3.3': 'SHA-384',
    '1.2.840.10045.4.3.4': 'SHA-512',
  }

  try {
    if (rsaHashMap[parsed.sigAlgOid]) {
      const hash = rsaHashMap[parsed.sigAlgOid]
      const key = await crypto.subtle.importKey(
        'spki',
        toArrayBuffer(parsed.spkiBytes),
        { name: 'RSASSA-PKCS1-v1_5', hash },
        false,
        ['verify'],
      )
      const ok = await crypto.subtle.verify(
        { name: 'RSASSA-PKCS1-v1_5' },
        key,
        toArrayBuffer(parsed.signatureBytes),
        toArrayBuffer(parsed.criBytes),
      )
      return { status: ok ? 'valid' : 'invalid' }
    }

    if (ecdsaHashMap[parsed.sigAlgOid]) {
      const hash = ecdsaHashMap[parsed.sigAlgOid]
      const curve = parsed.publicKeyCurve
      if (!curve || curve === 'secp256k1') {
        return {
          status: 'unsupported',
          detail: curve ?? parsed.publicKeyAlgName,
        }
      }
      const coordLen = curve === 'P-256' ? 32 : curve === 'P-384' ? 48 : 66
      const rawP1363 = derEcdsaToP1363(parsed.signatureBytes, coordLen)
      const key = await crypto.subtle.importKey(
        'spki',
        toArrayBuffer(parsed.spkiBytes),
        { name: 'ECDSA', namedCurve: curve },
        false,
        ['verify'],
      )
      const ok = await crypto.subtle.verify(
        { name: 'ECDSA', hash: { name: hash } },
        key,
        toArrayBuffer(rawP1363),
        toArrayBuffer(parsed.criBytes),
      )
      return { status: ok ? 'valid' : 'invalid' }
    }

    if (parsed.sigAlgOid === '1.3.101.112') {
      const key = await crypto.subtle.importKey(
        'spki',
        toArrayBuffer(parsed.spkiBytes),
        { name: 'Ed25519' },
        false,
        ['verify'],
      )
      const ok = await crypto.subtle.verify(
        'Ed25519',
        key,
        toArrayBuffer(parsed.signatureBytes),
        toArrayBuffer(parsed.criBytes),
      )
      return { status: ok ? 'valid' : 'invalid' }
    }

    return { status: 'unsupported', detail: parsed.sigAlgShort }
  } catch (err) {
    return {
      status: 'invalid',
      detail: err instanceof Error ? err.message : String(err),
    }
  }
}

/* -------------------------------------------------------------------------- */
/*  Presets & Localized Copy (en / zh-CN / ja)                                */
/* -------------------------------------------------------------------------- */

interface PresetDef {
  id: 'wildcard' | 'microservice' | 'client'
  profile: KeyProfileId
  subject: SubjectForm
  sans: string
}

const PRESETS: PresetDef[] = [
  {
    id: 'wildcard',
    profile: 'ec-p256',
    subject: {
      cn: '*.example.com',
      o: 'Acme Cloud Inc.',
      ou: 'Platform Engineering',
      l: 'San Francisco',
      st: 'California',
      c: 'US',
      email: '',
    },
    sans: 'DNS:*.example.com\nDNS:example.com',
  },
  {
    id: 'microservice',
    profile: 'ec-p384',
    subject: {
      cn: 'api.internal.local',
      o: 'Acme Internal Systems',
      ou: 'Service Mesh',
      l: 'Tokyo',
      st: 'Tokyo',
      c: 'JP',
      email: '',
    },
    sans: 'DNS:api.internal.local\nDNS:api-v2.internal.local\nIP:10.0.12.40\nIP:fd00::40',
  },
  {
    id: 'client',
    profile: 'rsa-2048',
    subject: {
      cn: 'release-bot@acme.dev',
      o: 'Acme Security Labs',
      ou: 'Release Signing',
      l: 'Seattle',
      st: 'Washington',
      c: 'US',
      email: 'release-bot@acme.dev',
    },
    sans: 'email:release-bot@acme.dev\nDNS:release-bot.acme.dev',
  },
]

interface CopyBundle {
  tabGenerate: string
  tabInspect: string
  localOnlyBadge: string
  presetsEyebrow: string
  presetsTitle: string
  presetWildcard: string
  presetMicroservice: string
  presetClient: string
  subjectEyebrow: string
  subjectTitle: string
  keyAlgLabel: string
  keyAlgHint: string
  optEcP256: string
  optEcP384: string
  optRsa2048: string
  optRsa4096: string
  cnLabel: string
  cnPlaceholder: string
  oLabel: string
  oPlaceholder: string
  ouLabel: string
  ouPlaceholder: string
  lLabel: string
  lPlaceholder: string
  stLabel: string
  stPlaceholder: string
  cLabel: string
  cHint: string
  emailLabel: string
  emailPlaceholder: string
  sanLabel: string
  sanHint: string
  sanPlaceholder: string
  sanAutoIncludeCn: string
  sanPreviewLabel: string
  sanInvalidTag: string
  generateBtn: string
  generatingBtn: string
  errorCnRequired: string
  errorCountryInvalid: string
  errorEmailInvalid: string
  errorSanInvalid: string
  errorWebCrypto: string
  outputEyebrow: string
  outputTitle: string
  inspectGeneratedBtn: string
  statKeyProfile: string
  statDerBytes: string
  statSans: string
  statGenTime: string
  csrPemLabel: string
  downloadCsr: string
  privateKeyLabel: string
  privateKeyHiddenNotice: string
  revealKey: string
  hideKey: string
  downloadKey: string
  publicKeyLabel: string
  spkiFingerprintLabel: string
  opensslEyebrow: string
  opensslTitle: string
  opensslCliLabel: string
  opensslCnfLabel: string
  downloadCnf: string
  inspectorInputEyebrow: string
  inspectorInputTitle: string
  loadSampleBtn: string
  uploadCsrBtn: string
  clearBtn: string
  inspectorPlaceholder: string
  parseErrorTitle: string
  verifyEyebrow: string
  verifyTitle: string
  verifyVerifying: string
  verifyValid: string
  verifyInvalid: string
  verifyUnsupported: string
  statVersion: string
  statPublicKey: string
  statSigAlg: string
  statSize: string
  checklistTitle: string
  checkSigLabel: string
  checkSigPass: string
  checkSigFail: string
  checkSigUnsupported: string
  checkSanLabel: string
  checkSanPass: string
  checkSanMissing: string
  checkSanCnMissing: string
  checkKeyStrengthLabel: string
  checkKeyStrengthPass: string
  checkKeyStrengthWeak: string
  checkHashLabel: string
  checkHashPass: string
  checkHashWeak: string
  dnTableTitle: string
  dnColAttr: string
  dnColOid: string
  dnColType: string
  dnColValue: string
  dnEmpty: string
  pubKeyPanelEyebrow: string
  pubKeyPanelTitle: string
  pubKeyExponent: string
  sigDetailsTitle: string
  sigBytesLabel: string
  sigHexPreview: string
  extPanelEyebrow: string
  extPanelTitle: string
  extSanTitle: string
  extKuTitle: string
  extEkuTitle: string
  extRawTitle: string
  extNone: string
  extCritical: string
  extraAttrsTitle: string
  asn1Eyebrow: string
  asn1Title: string
  asn1ShowTree: string
  asn1HideTree: string
  asn1ExpandAll: string
  asn1CollapseAll: string
  asn1OffsetPrefix: string
  asn1LenPrefix: string
  asn1Encapsulated: string
  bitsUnit: string
  bytesUnit: string
  emptyInspectHint: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    tabGenerate: 'Generate CSR & Key Pair',
    tabInspect: 'Decode & Verify CSR',
    localOnlyBadge: '100% Local · Keys Never Leave Browser',
    presetsEyebrow: 'QUICK TEMPLATES',
    presetsTitle: 'CSR Profiles & Presets',
    presetWildcard: 'Wildcard Web TLS (*.example.com)',
    presetMicroservice: 'Internal Microservice + IP SAN',
    presetClient: 'Code / Client Identity (RSA-2048)',
    subjectEyebrow: 'RFC 2986 CERTIFICATION REQUEST BUILDER',
    subjectTitle: 'Key Algorithm, Subject DN & SAN Extensions',
    keyAlgLabel: 'Key Pair & Signature Algorithm',
    keyAlgHint: 'Web Crypto API',
    optEcP256: 'ECDSA P-256 (ecdsa-with-SHA256) — Recommended',
    optEcP384: 'ECDSA P-384 (ecdsa-with-SHA384) — High Security',
    optRsa2048: 'RSA-2048 (sha256WithRSAEncryption) — Broad Compatibility',
    optRsa4096: 'RSA-4096 (sha256WithRSAEncryption) — Maximum RSA',
    cnLabel: 'Common Name (CN)',
    cnPlaceholder: '*.example.com or api.internal.local',
    oLabel: 'Organization (O)',
    oPlaceholder: 'Acme Cloud Inc.',
    ouLabel: 'Organizational Unit (OU)',
    ouPlaceholder: 'Platform Engineering',
    lLabel: 'Locality / City (L)',
    lPlaceholder: 'San Francisco',
    stLabel: 'State / Province (ST)',
    stPlaceholder: 'California',
    cLabel: 'Country (C)',
    cHint: '2-letter ISO',
    emailLabel: 'Email Address (emailAddress)',
    emailPlaceholder: 'ops@example.com (optional)',
    sanLabel: 'Subject Alternative Names (SANs)',
    sanHint: 'One per line or comma-separated · Auto-detects DNS / IPv4 / IPv6 / Email',
    sanPlaceholder: 'DNS:*.example.com\nDNS:example.com\nIP:10.0.12.40\nemail:ops@example.com',
    sanAutoIncludeCn: 'Auto-include Common Name (CN) in SANs',
    sanPreviewLabel: 'Parsed SAN Entries',
    sanInvalidTag: 'INVALID',
    generateBtn: 'Generate Key Pair & Sign CSR',
    generatingBtn: 'Generating Key Pair & Signing…',
    errorCnRequired: 'Common Name (CN) or at least one Subject DN field is required.',
    errorCountryInvalid: 'Country (C) must be a 2-letter ASCII ISO-3166 code (e.g., US, CN, JP).',
    errorEmailInvalid: 'Email Address (emailAddress) must contain only 7-bit printable ASCII characters (RFC 5280 IA5String).',
    errorSanInvalid: 'Fix invalid SAN entries before signing the CSR.',
    errorWebCrypto: 'Web Crypto API unavailable or failed while generating keys.',
    outputEyebrow: 'SIGNED PKCS#10 ARTIFACTS',
    outputTitle: 'Generated CSR, Private Key & Public Key Fingerprint',
    inspectGeneratedBtn: 'Inspect & Verify Generated CSR',
    statKeyProfile: 'Key Algorithm',
    statDerBytes: 'CSR DER Size',
    statSans: 'Encoded SANs',
    statGenTime: 'Keygen & Sign',
    csrPemLabel: 'Certificate Signing Request (PKCS#10 PEM)',
    downloadCsr: 'Download .csr',
    privateKeyLabel: 'Private Key (PKCS#8 PEM)',
    privateKeyHiddenNotice: 'Private key is masked on screen. Click Reveal to inspect, or Copy / Download directly.',
    revealKey: 'Reveal Key',
    hideKey: 'Hide Key',
    downloadKey: 'Download .key',
    publicKeyLabel: 'Subject Public Key Info (SPKI PEM)',
    spkiFingerprintLabel: 'Public Key SPKI SHA-256 Fingerprint',
    opensslEyebrow: 'CLI & CONFIG EQUIVALENT',
    opensslTitle: 'Equivalent OpenSSL Command & .cnf Config',
    opensslCliLabel: 'OpenSSL CLI One-Liner',
    opensslCnfLabel: 'OpenSSL Request Config (csr.cnf)',
    downloadCnf: 'Download .cnf',
    inspectorInputEyebrow: 'RFC 2986 ASN.1 DER PARSER & CRYPTO VERIFIER',
    inspectorInputTitle: 'Paste or Upload CSR (PEM / Base64 / Hex DER)',
    loadSampleBtn: 'Load Sample CSR',
    uploadCsrBtn: 'Upload .csr / .pem',
    clearBtn: 'Clear',
    inspectorPlaceholder: '-----BEGIN CERTIFICATE REQUEST-----\nMIIB...\n-----END CERTIFICATE REQUEST-----',
    parseErrorTitle: 'Unable to parse PKCS#10 CSR',
    verifyEyebrow: 'CRYPTOGRAPHIC VERIFICATION & AUDIT',
    verifyTitle: 'Signature Status & Security Checklist',
    verifyVerifying: 'Verifying via Web Crypto…',
    verifyValid: 'Signature Valid (RFC 2986 Verified)',
    verifyInvalid: 'Signature Invalid / Tampered',
    verifyUnsupported: 'Signature Algorithm Not Supported by Web Crypto',
    statVersion: 'PKCS#10 Version',
    statPublicKey: 'Public Key',
    statSigAlg: 'Signature Alg',
    statSize: 'ASN.1 DER Size',
    checklistTitle: 'CSR Compliance & Security Checklist',
    checkSigLabel: 'RFC 2986 Self-Signature',
    checkSigPass: 'Cryptographic signature matches CertificationRequestInfo and embedded SPKI public key.',
    checkSigFail: 'Signature verification failed — CSR payload or signature bytes were modified or corrupted.',
    checkSigUnsupported: 'Browser Web Crypto does not natively verify this curve/algorithm.',
    checkSanLabel: 'SAN Extension & CN Coverage',
    checkSanPass: 'SAN extension is present and covers the Common Name.',
    checkSanMissing: 'No subjectAltName (2.5.29.17) extension found. Modern browsers and CAs require SANs.',
    checkSanCnMissing: 'Common Name is not listed inside SANs. Add CN to SANs to avoid TLS hostname mismatch.',
    checkKeyStrengthLabel: 'Public Key Strength',
    checkKeyStrengthPass: 'Key size meets modern CA/Browser Forum baseline requirements.',
    checkKeyStrengthWeak: 'Key size is below modern recommendations (use RSA >= 2048-bit or ECDSA P-256/P-384).',
    checkHashLabel: 'Signature Digest Strength',
    checkHashPass: 'Uses a modern collision-resistant digest (SHA-256 / SHA-384 / SHA-512 / EdDSA).',
    checkHashWeak: 'Deprecated hash algorithm detected (SHA-1 / MD5). CAs will reject this CSR.',
    dnTableTitle: 'Subject Distinguished Name (DN)',
    dnColAttr: 'Attribute',
    dnColOid: 'OID',
    dnColType: 'ASN.1 Type',
    dnColValue: 'Value',
    dnEmpty: 'No Subject DN attributes present.',
    pubKeyPanelEyebrow: 'SUBJECT PUBLIC KEY & SIGNATURE',
    pubKeyPanelTitle: 'SPKI Fingerprint, Public Key PEM & Signature',
    pubKeyExponent: 'RSA Exponent',
    sigDetailsTitle: 'Signature Block',
    sigBytesLabel: 'Signature Length',
    sigHexPreview: 'Signature Hex Preview',
    extPanelEyebrow: 'PKCS#9 EXTENSION REQUEST (1.2.840.113549.1.9.14)',
    extPanelTitle: 'Parsed X.509 Extensions & Attributes',
    extSanTitle: 'Subject Alternative Names (2.5.29.17)',
    extKuTitle: 'Key Usage (2.5.29.15)',
    extEkuTitle: 'Extended Key Usage (2.5.29.37)',
    extRawTitle: 'All Requested Extensions',
    extNone: 'No X.509 extensions requested in this CSR.',
    extCritical: 'CRITICAL',
    extraAttrsTitle: 'Additional PKCS#9 Attributes',
    asn1Eyebrow: 'ITU-T X.690 DER STRUCTURE',
    asn1Title: 'Collapsible ASN.1 TLV Tree Inspector',
    asn1ShowTree: 'Show ASN.1 Tree',
    asn1HideTree: 'Hide ASN.1 Tree',
    asn1ExpandAll: 'Expand All',
    asn1CollapseAll: 'Collapse All',
    asn1OffsetPrefix: 'off',
    asn1LenPrefix: 'len',
    asn1Encapsulated: 'ENCAPSULATED DER',
    bitsUnit: 'bits',
    bytesUnit: 'B',
    emptyInspectHint: 'Paste a PKCS#10 PEM CSR above, upload a .csr file, or load the built-in verified sample CSR.',
  },
  'zh-CN': {
    tabGenerate: '生成 CSR 与密钥对',
    tabInspect: '解码与验签 CSR',
    localOnlyBadge: '100% 本地运算 · 私钥绝不离开浏览器',
    presetsEyebrow: '快捷模板',
    presetsTitle: 'CSR 常用场景预设',
    presetWildcard: '泛域名 Web TLS (*.example.com)',
    presetMicroservice: '内网微服务 + IP SAN',
    presetClient: '代码签名 / 客户端身份 (RSA-2048)',
    subjectEyebrow: 'RFC 2986 证书签名请求构建器',
    subjectTitle: '密钥算法、主题 DN 与 SAN 扩展配置',
    keyAlgLabel: '密钥对与签名算法',
    keyAlgHint: 'Web Crypto 原生生成',
    optEcP256: 'ECDSA P-256 (ecdsa-with-SHA256) — 推荐默认',
    optEcP384: 'ECDSA P-384 (ecdsa-with-SHA384) — 高强度椭圆曲线',
    optRsa2048: 'RSA-2048 (sha256WithRSAEncryption) — 广泛兼容',
    optRsa4096: 'RSA-4096 (sha256WithRSAEncryption) — 高位宽 RSA',
    cnLabel: '通用名称 (CN)',
    cnPlaceholder: '*.example.com 或 api.internal.local',
    oLabel: '组织名称 (O)',
    oPlaceholder: 'Acme Cloud Inc.',
    ouLabel: '部门 / 单位 (OU)',
    ouPlaceholder: 'Platform Engineering',
    lLabel: '城市 (L)',
    lPlaceholder: 'Shanghai / San Francisco',
    stLabel: '省 / 州 (ST)',
    stPlaceholder: 'California',
    cLabel: '国家代码 (C)',
    cHint: '2位 ISO 代码',
    emailLabel: '邮箱地址 (emailAddress)',
    emailPlaceholder: 'ops@example.com（可选）',
    sanLabel: '主题备用名称 (SAN)',
    sanHint: '每行或逗号分隔 · 自动识别 DNS / IPv4 / IPv6 / Email',
    sanPlaceholder: 'DNS:*.example.com\nDNS:example.com\nIP:10.0.12.40\nemail:ops@example.com',
    sanAutoIncludeCn: '自动将通用名称 (CN) 加入 SAN 列表',
    sanPreviewLabel: '已解析的 SAN 条目',
    sanInvalidTag: '格式错误',
    generateBtn: '生成密钥对并签署 CSR',
    generatingBtn: '正在生成密钥并签名…',
    errorCnRequired: '请至少填写通用名称 (CN) 或一项主题 DN 字段。',
    errorCountryInvalid: '国家代码 (C) 必须为 2 位英文字母 ISO-3166 代码（如 CN、US、JP）。',
    errorEmailInvalid: '邮箱地址 (emailAddress) 必须仅包含 7 位可打印 ASCII 字符（RFC 5280 IA5String 规范）。',
    errorSanInvalid: '请先修正格式错误的 SAN 条目后再生成 CSR。',
    errorWebCrypto: '当前环境不支持 Web Crypto API 或密钥生成失败。',
    outputEyebrow: '已签名的 PKCS#10 产物',
    outputTitle: '生成的 CSR、私钥与公钥指纹',
    inspectGeneratedBtn: '立即解码并验签此 CSR',
    statKeyProfile: '密钥算法',
    statDerBytes: 'CSR DER 大小',
    statSans: '已编码 SAN 数',
    statGenTime: '生成与签名耗时',
    csrPemLabel: '证书签名请求 (PKCS#10 PEM)',
    downloadCsr: '下载 .csr',
    privateKeyLabel: '私钥 (PKCS#8 PEM)',
    privateKeyHiddenNotice: '私钥默认已遮罩隐藏以防旁观泄露。点击“显示私钥”查看，或直接复制/下载。',
    revealKey: '显示私钥',
    hideKey: '隐藏私钥',
    downloadKey: '下载 .key',
    publicKeyLabel: '公钥信息 (SPKI PEM)',
    spkiFingerprintLabel: '公钥 SPKI SHA-256 指纹',
    opensslEyebrow: '命令行与配置对照',
    opensslTitle: '等效 OpenSSL 命令与 .cnf 配置文件',
    opensslCliLabel: 'OpenSSL 一行命令',
    opensslCnfLabel: 'OpenSSL 请求配置 (csr.cnf)',
    downloadCnf: '下载 .cnf',
    inspectorInputEyebrow: 'RFC 2986 ASN.1 DER 解析与密码学验签',
    inspectorInputTitle: '粘贴或上传 CSR（PEM / Base64 / Hex DER）',
    loadSampleBtn: '加载示例 CSR',
    uploadCsrBtn: '上传 .csr / .pem',
    clearBtn: '清空',
    inspectorPlaceholder: '-----BEGIN CERTIFICATE REQUEST-----\nMIIB...\n-----END CERTIFICATE REQUEST-----',
    parseErrorTitle: '无法解析 PKCS#10 CSR',
    verifyEyebrow: '密码学验签与合规检查',
    verifyTitle: '签名校验状态与安全清单',
    verifyVerifying: '正在通过 Web Crypto 验签…',
    verifyValid: '签名有效（RFC 2986 验签通过）',
    verifyInvalid: '签名无效或已被篡改',
    verifyUnsupported: '浏览器 Web Crypto 暂不支持此算法验签',
    statVersion: 'PKCS#10 版本',
    statPublicKey: '公钥算法',
    statSigAlg: '签名算法',
    statSize: 'ASN.1 DER 大小',
    checklistTitle: 'CSR 合规与安全检查项',
    checkSigLabel: 'RFC 2986 自签名验证',
    checkSigPass: '密码学签名与 CertificationRequestInfo 及内置 SPKI 公钥完全匹配。',
    checkSigFail: '签名验证失败——CSR 内容或签名字节可能已被修改或损坏。',
    checkSigUnsupported: '当前浏览器 Web Crypto 无法原生验证该曲线或算法。',
    checkSanLabel: 'SAN 扩展与 CN 覆盖度',
    checkSanPass: '已包含 SAN 扩展，且已覆盖通用名称 (CN)。',
    checkSanMissing: '未检测到 subjectAltName (2.5.29.17) 扩展，现代浏览器与 CA 均强制要求 SAN。',
    checkSanCnMissing: '通用名称 (CN) 未出现在 SAN 列表中，建议补充以避免 TLS 域名不匹配。',
    checkKeyStrengthLabel: '公钥密钥强度',
    checkKeyStrengthPass: '密钥长度满足现代 CA/Browser Forum 安全基线要求。',
    checkKeyStrengthWeak: '密钥强度低于推荐标准（建议使用 RSA ≥ 2048 位或 ECDSA P-256/P-384）。',
    checkHashLabel: '签名摘要算法强度',
    checkHashPass: '使用现代抗碰撞摘要算法（SHA-256 / SHA-384 / SHA-512 / EdDSA）。',
    checkHashWeak: '检测到已淘汰的摘要算法（SHA-1 / MD5），主流 CA 将拒绝签发。',
    dnTableTitle: '主题可分辨名称 (Subject DN)',
    dnColAttr: '属性',
    dnColOid: 'OID',
    dnColType: 'ASN.1 类型',
    dnColValue: '字段值',
    dnEmpty: '未包含主题 DN 属性。',
    pubKeyPanelEyebrow: '公钥信息与签名块',
    pubKeyPanelTitle: 'SPKI 公钥指纹、PEM 与签名详情',
    pubKeyExponent: 'RSA 公钥指数',
    sigDetailsTitle: '签名数据块',
    sigBytesLabel: '签名字节长度',
    sigHexPreview: '签名十六进制预览',
    extPanelEyebrow: 'PKCS#9 扩展请求 (1.2.840.113549.1.9.14)',
    extPanelTitle: '已解析的 X.509 扩展与属性',
    extSanTitle: '主题备用名称 SAN (2.5.29.17)',
    extKuTitle: '密钥用法 Key Usage (2.5.29.15)',
    extEkuTitle: '增强型密钥用法 EKU (2.5.29.37)',
    extRawTitle: '全部请求的扩展列表',
    extNone: '此 CSR 中未请求任何 X.509 扩展。',
    extCritical: '关键扩展',
    extraAttrsTitle: '其他 PKCS#9 属性',
    asn1Eyebrow: 'ITU-T X.690 DER 结构',
    asn1Title: '可折叠 ASN.1 TLV 结构树检查器',
    asn1ShowTree: '展开 ASN.1 树',
    asn1HideTree: '收起 ASN.1 树',
    asn1ExpandAll: '全部展开',
    asn1CollapseAll: '全部折叠',
    asn1OffsetPrefix: '偏移',
    asn1LenPrefix: '长度',
    asn1Encapsulated: '内嵌 DER 结构',
    bitsUnit: '位',
    bytesUnit: '字节',
    emptyInspectHint: '在上方粘贴 PKCS#10 PEM 文本、上传 .csr 文件，或点击“加载示例 CSR”体验完整验签。',
  },
  ja: {
    tabGenerate: 'CSR・鍵ペア生成',
    tabInspect: 'CSR デコード・署名検証',
    localOnlyBadge: '100% ローカル処理・秘密鍵はブラウザ外に送信されません',
    presetsEyebrow: 'クイックテンプレート',
    presetsTitle: 'CSR プリセット',
    presetWildcard: 'ワイルドカード Web TLS (*.example.com)',
    presetMicroservice: '内部マイクロサービス + IP SAN',
    presetClient: 'コード署名 / クライアント証明書 (RSA-2048)',
    subjectEyebrow: 'RFC 2986 証明書署名要求ビルダー',
    subjectTitle: '鍵アルゴリズム・Subject DN・SAN 拡張設定',
    keyAlgLabel: '鍵ペア・署名アルゴリズム',
    keyAlgHint: 'Web Crypto API',
    optEcP256: 'ECDSA P-256 (ecdsa-with-SHA256) — 推奨',
    optEcP384: 'ECDSA P-384 (ecdsa-with-SHA384) — 高セキュリティ',
    optRsa2048: 'RSA-2048 (sha256WithRSAEncryption) — 高い互換性',
    optRsa4096: 'RSA-4096 (sha256WithRSAEncryption) — 最大 RSA',
    cnLabel: 'コモンネーム (CN)',
    cnPlaceholder: '*.example.com または api.internal.local',
    oLabel: '組織名 (O)',
    oPlaceholder: 'Acme Cloud Inc.',
    ouLabel: '部署名 (OU)',
    ouPlaceholder: 'Platform Engineering',
    lLabel: '市区町村 (L)',
    lPlaceholder: 'Tokyo / San Francisco',
    stLabel: '都道府県 / 州 (ST)',
    stPlaceholder: 'Tokyo',
    cLabel: '国コード (C)',
    cHint: 'ISO 2文字',
    emailLabel: 'メールアドレス (emailAddress)',
    emailPlaceholder: 'ops@example.com（任意）',
    sanLabel: 'サブジェクト代替名 (SAN)',
    sanHint: '改行またはカンマ区切り・DNS / IPv4 / IPv6 / Email を自動判別',
    sanPlaceholder: 'DNS:*.example.com\nDNS:example.com\nIP:10.0.12.40\nemail:ops@example.com',
    sanAutoIncludeCn: 'コモンネーム (CN) を SAN に自動追加する',
    sanPreviewLabel: '解析済み SAN エントリ',
    sanInvalidTag: '無効',
    generateBtn: '鍵ペアを生成して CSR に署名',
    generatingBtn: '鍵ペア生成・署名中…',
    errorCnRequired: 'コモンネーム (CN) または Subject DN を1項目以上入力してください。',
    errorCountryInvalid: '国コード (C) は2文字の英字 ISO-3166 コード（例: JP, US）を指定してください。',
    errorEmailInvalid: 'メールアドレス (emailAddress) は 7 ビット印刷可能 ASCII 文字のみで入力してください（RFC 5280 IA5String）。',
    errorSanInvalid: '無効な SAN エントリを修正してから署名してください。',
    errorWebCrypto: 'Web Crypto API が利用できないか、鍵生成に失敗しました。',
    outputEyebrow: '署名済み PKCS#10 成果物',
    outputTitle: '生成された CSR・秘密鍵・公開鍵フィンガープリント',
    inspectGeneratedBtn: '生成した CSR を検証タブで解析',
    statKeyProfile: '鍵アルゴリズム',
    statDerBytes: 'CSR DER サイズ',
    statSans: '収録 SAN 数',
    statGenTime: '生成・署名時間',
    csrPemLabel: '証明書署名要求 (PKCS#10 PEM)',
    downloadCsr: '.csr を保存',
    privateKeyLabel: '秘密鍵 (PKCS#8 PEM)',
    privateKeyHiddenNotice: '秘密鍵は安全のためマスク表示されています。「表示」で閲覧、またはそのままコピー・保存できます。',
    revealKey: '秘密鍵を表示',
    hideKey: '秘密鍵を隠す',
    downloadKey: '.key を保存',
    publicKeyLabel: '公開鍵 (SPKI PEM)',
    spkiFingerprintLabel: '公開鍵 SPKI SHA-256 フィンガープリント',
    opensslEyebrow: 'CLI・設定ファイル出力',
    opensslTitle: '同等の OpenSSL コマンド＆.cnf 設定',
    opensslCliLabel: 'OpenSSL CLI ワンライナー',
    opensslCnfLabel: 'OpenSSL 設定ファイル (csr.cnf)',
    downloadCnf: '.cnf を保存',
    inspectorInputEyebrow: 'RFC 2986 ASN.1 DER パーサー＆暗号署名検証',
    inspectorInputTitle: 'CSR を貼り付け・アップロード（PEM / Base64 / Hex DER）',
    loadSampleBtn: 'サンプル CSR を読込',
    uploadCsrBtn: '.csr / .pem を選択',
    clearBtn: 'クリア',
    inspectorPlaceholder: '-----BEGIN CERTIFICATE REQUEST-----\nMIIB...\n-----END CERTIFICATE REQUEST-----',
    parseErrorTitle: 'PKCS#10 CSR の解析に失敗しました',
    verifyEyebrow: '暗号署名検証・セキュリティ監査',
    verifyTitle: '署名ステータス＆セキュリティチェックリスト',
    verifyVerifying: 'Web Crypto で署名を検証中…',
    verifyValid: '署名有効（RFC 2986 検証済み）',
    verifyInvalid: '署名無効 / 改ざん検出',
    verifyUnsupported: 'この署名アルゴリズムは Web Crypto 非対応です',
    statVersion: 'PKCS#10 バージョン',
    statPublicKey: '公開鍵',
    statSigAlg: '署名アルゴリズム',
    statSize: 'ASN.1 DER サイズ',
    checklistTitle: 'CSR コンプライアンス・セキュリティ診断',
    checkSigLabel: 'RFC 2986 自己署名検証',
    checkSigPass: '暗号署名が CertificationRequestInfo と SPKI 公開鍵に正しく一致しました。',
    checkSigFail: '署名検証に失敗しました。CSR 内容または署名バイトが改ざん・破損している可能性があります。',
    checkSigUnsupported: 'ブラウザの Web Crypto ではこの曲線・アルゴリズムを直接検証できません。',
    checkSanLabel: 'SAN 拡張と CN カバレッジ',
    checkSanPass: 'SAN 拡張が含まれており、コモンネームを適切にカバーしています。',
    checkSanMissing: 'subjectAltName (2.5.29.17) 拡張がありません。現行ブラウザ・CA では SAN が必須です。',
    checkSanCnMissing: 'コモンネーム (CN) が SAN に含まれていません。TLS ホスト名不一致を防ぐため追加を推奨します。',
    checkKeyStrengthLabel: '公開鍵の強度',
    checkKeyStrengthPass: '現行の CA/Browser Forum 基準を満たす鍵長です。',
    checkKeyStrengthWeak: '推奨基準を下回る鍵長です（RSA 2048bit 以上または ECDSA P-256/P-384 を推奨）。',
    checkHashLabel: '署名ハッシュ強度',
    checkHashPass: '安全なハッシュアルゴリズム（SHA-256 / SHA-384 / SHA-512 / EdDSA）を使用しています。',
    checkHashWeak: '非推奨のハッシュ（SHA-1 / MD5）が検出されました。多くの CA で拒否されます。',
    dnTableTitle: 'サブジェクト識別名 (Subject DN)',
    dnColAttr: '属性',
    dnColOid: 'OID',
    dnColType: 'ASN.1 型',
    dnColValue: '値',
    dnEmpty: 'Subject DN 属性は含まれていません。',
    pubKeyPanelEyebrow: '公開鍵情報・署名データ',
    pubKeyPanelTitle: 'SPKI フィンガープリント・公開鍵 PEM・署名詳細',
    pubKeyExponent: 'RSA 公開指数',
    sigDetailsTitle: '署名ブロック',
    sigBytesLabel: '署名バイト長',
    sigHexPreview: '署名 16進プレビュー',
    extPanelEyebrow: 'PKCS#9 拡張リクエスト (1.2.840.113549.1.9.14)',
    extPanelTitle: '解析済み X.509 拡張＆属性',
    extSanTitle: 'サブジェクト代替名 SAN (2.5.29.17)',
    extKuTitle: '鍵用途 Key Usage (2.5.29.15)',
    extEkuTitle: '拡張鍵用途 EKU (2.5.29.37)',
    extRawTitle: 'リクエスト済み拡張一覧',
    extNone: 'この CSR には X.509 拡張が含まれていません。',
    extCritical: 'CRITICAL',
    extraAttrsTitle: 'その他の PKCS#9 属性',
    asn1Eyebrow: 'ITU-T X.690 DER 構造',
    asn1Title: '折りたたみ式 ASN.1 TLV ツリーインスペクタ',
    asn1ShowTree: 'ASN.1 ツリーを表示',
    asn1HideTree: 'ASN.1 ツリーを隠す',
    asn1ExpandAll: 'すべて展開',
    asn1CollapseAll: 'すべて折りたたむ',
    asn1OffsetPrefix: '位置',
    asn1LenPrefix: '長さ',
    asn1Encapsulated: '内包 DER',
    bitsUnit: 'bit',
    bytesUnit: 'B',
    emptyInspectHint: '上に PKCS#10 PEM を貼り付けるか .csr ファイルを選択、または「サンプル CSR を読込」を押してください。',
  },
}

/* -------------------------------------------------------------------------- */
/*  ASN.1 TLV Recursive Tree Row                                              */
/* -------------------------------------------------------------------------- */

function collectExpandableIds(node: Asn1TreeNode, acc: Set<string>) {
  if (node.children.length > 0 || (node.encapsulated && node.encapsulated.length > 0)) {
    acc.add(node.id)
    for (const c of node.children) collectExpandableIds(c, acc)
    if (node.encapsulated) {
      for (const e of node.encapsulated) collectExpandableIds(e, acc)
    }
  }
}

function Asn1TreeView({
  node,
  depth,
  expandedIds,
  onToggle,
  offsetLabel,
  lenLabel,
  encapsulatedLabel,
}: {
  node: Asn1TreeNode
  depth: number
  expandedIds: Set<string>
  onToggle: (id: string) => void
  offsetLabel: string
  lenLabel: string
  encapsulatedLabel: string
}) {
  const hasNested = node.children.length > 0 || (node.encapsulated && node.encapsulated.length > 0)
  const isOpen = expandedIds.has(node.id)

  return (
    <div>
      <div
        className={cn(
          'flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded px-1.5 py-1 text-xs transition-colors hover:bg-[var(--pt-surface-alt)]',
        )}
        style={{ paddingLeft: `${depth * 16 + 6}px` }}
      >
        {hasNested ? (
          <button
            type="button"
            onClick={() => onToggle(node.id)}
            className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
            aria-label={node.tagName}
          >
            {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="inline-block h-4 w-4 shrink-0" />
        )}

        <span className="pt-mono font-semibold text-[var(--pt-accent)]">{node.tagName}</span>
        <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
          ({node.tagHex} · {offsetLabel}:{node.offset} · {lenLabel}:{node.valueLen})
        </span>
        {node.summary && (
          <span className="pt-mono break-all text-xs text-[var(--pt-ink)]">
            {node.summary}
          </span>
        )}
      </div>

      {hasNested && isOpen && (
        <div>
          {node.children.map((child) => (
            <Asn1TreeView
              key={child.id}
              node={child}
              depth={depth + 1}
              expandedIds={expandedIds}
              onToggle={onToggle}
              offsetLabel={offsetLabel}
              lenLabel={lenLabel}
              encapsulatedLabel={encapsulatedLabel}
            />
          ))}
          {node.encapsulated && node.encapsulated.length > 0 && (
            <div>
              <div
                className="pt-mono py-0.5 text-[0.75rem] font-semibold uppercase tracking-wider text-[var(--pt-accent-2)]"
                style={{ paddingLeft: `${(depth + 1) * 16 + 10}px` }}
              >
                ↳ {encapsulatedLabel}
              </div>
              {node.encapsulated.map((enc) => (
                <Asn1TreeView
                  key={enc.id}
                  node={enc}
                  depth={depth + 1}
                  expandedIds={expandedIds}
                  onToggle={onToggle}
                  offsetLabel={offsetLabel}
                  lenLabel={lenLabel}
                  encapsulatedLabel={encapsulatedLabel}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Main Component                                                            */
/* -------------------------------------------------------------------------- */

export function CsrGeneratorInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const [activeTab, setActiveTab] = useState<'generate' | 'inspect'>('generate')

  // Tab 1: Generator state
  const [keyProfile, setKeyProfile] = useState<KeyProfileId>('ec-p256')
  const [subject, setSubject] = useState<SubjectForm>(PRESETS[0].subject)
  const [sanRaw, setSanRaw] = useState<string>(PRESETS[0].sans)
  const [autoIncludeCn, setAutoIncludeCn] = useState<boolean>(true)
  const [generating, setGenerating] = useState<boolean>(false)
  const [genError, setGenError] = useState<string>('')
  const [generated, setGenerated] = useState<GeneratedCsrBundle | null>(null)
  const [showPrivateKey, setShowPrivateKey] = useState<boolean>(false)

  // Tab 2: Inspector state
  const [inspectInput, setInspectInput] = useState<string>('')
  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>('idle')
  const [verifyDetail, setVerifyDetail] = useState<string>('')
  const [inspectSpkiSha256, setInspectSpkiSha256] = useState<string>('')
  const [showAsn1Tree, setShowAsn1Tree] = useState<boolean>(false)
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(() => new Set(['0', '0.0']))
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const effectiveSans = useMemo(() => {
    const combined =
      autoIncludeCn && subject.cn.trim()
        ? `${subject.cn.trim()}\n${sanRaw}`
        : sanRaw
    return parseSanInputList(combined)
  }, [autoIncludeCn, subject.cn, sanRaw])

  const openSslArtifacts = useMemo(
    () => buildOpenSslArtifacts(subject, keyProfile, effectiveSans),
    [subject, keyProfile, effectiveSans],
  )

  const applyPreset = useCallback((preset: PresetDef) => {
    setKeyProfile(preset.profile)
    setSubject({ ...preset.subject })
    setSanRaw(preset.sans)
    setGenError('')
  }, [])

  const handleGenerate = useCallback(async () => {
    setGenError('')
    const hasAnyDn = Object.values(subject).some((v) => v.trim().length > 0)
    if (!hasAnyDn) {
      setGenError(copy.errorCnRequired)
      return
    }
    if (subject.c.trim() && !/^[a-zA-Z]{2}$/.test(subject.c.trim())) {
      setGenError(copy.errorCountryInvalid)
      return
    }
    if (subject.email.trim() && !PRINTABLE_ASCII_RE.test(subject.email.trim())) {
      setGenError(copy.errorEmailInvalid)
      return
    }
    if (effectiveSans.some((s) => !s.valid)) {
      setGenError(copy.errorSanInvalid)
      return
    }
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      setGenError(copy.errorWebCrypto)
      return
    }

    setGenerating(true)
    setShowPrivateKey(false)
    try {
      const bundle = await generatePkcs10Csr(subject, keyProfile, effectiveSans)
      setGenerated(bundle)
    } catch (err) {
      setGenError(err instanceof Error ? err.message : copy.errorWebCrypto)
    } finally {
      setGenerating(false)
    }
  }, [subject, keyProfile, effectiveSans, copy])

  const handleInspectGenerated = useCallback(() => {
    if (!generated) return
    setInspectInput(generated.csrPem)
    setActiveTab('inspect')
  }, [generated])

  // Parse CSR in Tab 2
  const parseResult = useMemo(() => {
    const trimmed = inspectInput.trim()
    if (!trimmed) return { parsed: null, error: '' }
    try {
      return { parsed: parseCsrDocument(trimmed), error: '' }
    } catch (err) {
      return {
        parsed: null,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }, [inspectInput])

  // Live Web Crypto Verification + SPKI SHA-256 Fingerprint (SSR-safe inside useEffect)
  useEffect(() => {
    const parsed = parseResult.parsed
    if (!parsed) {
      setVerifyStatus('idle')
      setVerifyDetail('')
      setInspectSpkiSha256('')
      return
    }

    if (typeof crypto === 'undefined' || !crypto.subtle) {
      setVerifyStatus('unsupported')
      setVerifyDetail('Web Crypto API')
      return
    }

    let cancelled = false
    setVerifyStatus('verifying')
    setVerifyDetail('')

    void (async () => {
      try {
        const digestBuf = await crypto.subtle.digest('SHA-256', toArrayBuffer(parsed.spkiBytes))
        if (!cancelled) {
          setInspectSpkiSha256(bytesToHex(new Uint8Array(digestBuf), ':').toUpperCase())
        }
      } catch {
        if (!cancelled) setInspectSpkiSha256('')
      }

      const res = await verifyCsrSignature(parsed)
      if (!cancelled) {
        setVerifyStatus(res.status)
        setVerifyDetail(res.detail ?? '')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [parseResult.parsed])

  // Reset initial tree expansion when CSR changes
  useEffect(() => {
    if (parseResult.parsed) {
      setExpandedNodes(new Set(['0', '0.0', '0.0.1', '0.0.2', '0.0.3']))
    }
  }, [parseResult.parsed])

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const buf = new Uint8Array(await file.arrayBuffer())
      const asText = utf8Decode(buf).replace(/^\uFEFF/, '')
      const trimmed = asText.trim()
      const isPrintableAsciiText =
        trimmed.length > 0 && /^[\t\n\r\x20-\x7e]+$/.test(trimmed)
      if (trimmed.includes('-----BEGIN') || isPrintableAsciiText) {
        setInspectInput(trimmed)
      } else {
        setInspectInput(formatPem(buf, 'CERTIFICATE REQUEST'))
      }
    } catch {
      // Ignore read errors
    } finally {
      e.target.value = ''
    }
  }

  const toggleTreeNode = useCallback((id: string) => {
    setExpandedNodes((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const expandAllTree = useCallback(() => {
    if (!parseResult.parsed) return
    const all = new Set<string>()
    collectExpandableIds(parseResult.parsed.tree, all)
    setExpandedNodes(all)
  }, [parseResult.parsed])

  const collapseAllTree = useCallback(() => {
    setExpandedNodes(new Set(['0']))
  }, [])

  // Security Checklist computation
  const checklist = useMemo(() => {
    const parsed = parseResult.parsed
    if (!parsed) return []

    const items: Array<{
      id: string
      label: string
      tone: 'success' | 'danger' | 'warn'
      detail: string
    }> = []

    // 1. Self-Signature
    if (verifyStatus === 'valid') {
      items.push({
        id: 'sig',
        label: copy.checkSigLabel,
        tone: 'success',
        detail: copy.checkSigPass,
      })
    } else if (verifyStatus === 'invalid') {
      items.push({
        id: 'sig',
        label: copy.checkSigLabel,
        tone: 'danger',
        detail: verifyDetail ? `${copy.checkSigFail} (${verifyDetail})` : copy.checkSigFail,
      })
    } else {
      items.push({
        id: 'sig',
        label: copy.checkSigLabel,
        tone: 'warn',
        detail: verifyDetail ? `${copy.checkSigUnsupported} (${verifyDetail})` : copy.checkSigUnsupported,
      })
    }

    // 2. SAN presence & CN coverage
    const cnEntry = parsed.subject.find((d) => d.oid === '2.5.4.3')
    const cnVal = cnEntry?.value.trim().toLowerCase() ?? ''
    const sanVals = new Set(parsed.sans.map((s) => s.value.trim().toLowerCase()))
    const cnLooksLikeHostOrIpOrEmail =
      cnVal.length > 0 && (cnVal.includes('.') || cnVal.includes(':') || cnVal.includes('@'))

    if (parsed.sans.length === 0) {
      items.push({
        id: 'san',
        label: copy.checkSanLabel,
        tone: 'warn',
        detail: copy.checkSanMissing,
      })
    } else if (cnLooksLikeHostOrIpOrEmail && !sanVals.has(cnVal)) {
      items.push({
        id: 'san',
        label: copy.checkSanLabel,
        tone: 'warn',
        detail: `${copy.checkSanCnMissing} (CN: ${cnEntry?.value})`,
      })
    } else {
      items.push({
        id: 'san',
        label: copy.checkSanLabel,
        tone: 'success',
        detail: copy.checkSanPass,
      })
    }

    // 3. Key Strength
    const isWeakKey =
      (parsed.publicKeyAlgName === 'RSA' && (parsed.publicKeyBits ?? 0) < 2048) ||
      (parsed.publicKeyAlgName === 'ECDSA' && (parsed.publicKeyBits ?? 0) < 256)
    items.push({
      id: 'key',
      label: copy.checkKeyStrengthLabel,
      tone: isWeakKey ? 'danger' : 'success',
      detail: isWeakKey ? copy.checkKeyStrengthWeak : copy.checkKeyStrengthPass,
    })

    // 4. Digest Strength
    const weakSigOids = new Set([
      '1.2.840.113549.1.1.4', // md5WithRSAEncryption
      '1.2.840.113549.1.1.5', // sha1WithRSAEncryption
      '1.2.840.10045.4.1', // ecdsa-with-SHA1
    ])
    const isWeakHash = weakSigOids.has(parsed.sigAlgOid)
    items.push({
      id: 'hash',
      label: copy.checkHashLabel,
      tone: isWeakHash ? 'danger' : 'success',
      detail: isWeakHash ? copy.checkHashWeak : copy.checkHashPass,
    })

    return items
  }, [parseResult.parsed, verifyStatus, verifyDetail, copy])

  const safeFileBase = (subject.cn.trim() || 'request')
    .replace(/^\*\./, 'wildcard.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .toLowerCase()

  const maskedPrivateKey = generated
    ? [
        '-----BEGIN PRIVATE KEY-----',
        '••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••',
        '••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••',
        '••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••',
        '-----END PRIVATE KEY-----',
      ].join('\n')
    : ''

  return (
    <div className="space-y-4">
      {/* Mode Switch Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-2">
          <ToolButton
            variant={activeTab === 'generate' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('generate')}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>{copy.tabGenerate}</span>
          </ToolButton>
          <ToolButton
            variant={activeTab === 'inspect' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('inspect')}
          >
            <SearchCheck className="h-3.5 w-3.5" />
            <span>{copy.tabInspect}</span>
          </ToolButton>
        </div>

        <ToolBadge tone="success">
          <Lock className="h-3 w-3" />
          <span>{copy.localOnlyBadge}</span>
        </ToolBadge>
      </div>

      {/* ================================================================== */}
      {/*  TAB 1: CSR GENERATOR                                              */}
      {/* ================================================================== */}
      {activeTab === 'generate' && (
        <div className="space-y-4">
          {/* Quick Presets */}
          <ToolPanel eyebrow={copy.presetsEyebrow} title={copy.presetsTitle}>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => {
                const label =
                  preset.id === 'wildcard'
                    ? copy.presetWildcard
                    : preset.id === 'microservice'
                      ? copy.presetMicroservice
                      : copy.presetClient
                return (
                  <ToolButton
                    key={preset.id}
                    variant="secondary"
                    size="sm"
                    onClick={() => applyPreset(preset)}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </ToolButton>
                )
              })}
            </div>
          </ToolPanel>

          {/* Subject DN + Key Algorithm + SANs */}
          <ToolPanel
            eyebrow={copy.subjectEyebrow}
            title={copy.subjectTitle}
            actions={
              <ToolButton
                variant="primary"
                onClick={handleGenerate}
                disabled={generating}
              >
                <FileKey2 className="h-3.5 w-3.5" />
                <span>{generating ? copy.generatingBtn : copy.generateBtn}</span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <ToolField label={copy.keyAlgLabel} hint={copy.keyAlgHint}>
                  <ToolSelect
                    value={keyProfile}
                    onChange={(e) => setKeyProfile(e.target.value as KeyProfileId)}
                  >
                    <option value="ec-p256">{copy.optEcP256}</option>
                    <option value="ec-p384">{copy.optEcP384}</option>
                    <option value="rsa-2048">{copy.optRsa2048}</option>
                    <option value="rsa-4096">{copy.optRsa4096}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.cnLabel}>
                  <ToolInput
                    value={subject.cn}
                    onChange={(e) => setSubject((s) => ({ ...s, cn: e.target.value }))}
                    placeholder={copy.cnPlaceholder}
                  />
                </ToolField>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <ToolField label={copy.oLabel}>
                  <ToolInput
                    value={subject.o}
                    onChange={(e) => setSubject((s) => ({ ...s, o: e.target.value }))}
                    placeholder={copy.oPlaceholder}
                  />
                </ToolField>

                <ToolField label={copy.ouLabel}>
                  <ToolInput
                    value={subject.ou}
                    onChange={(e) => setSubject((s) => ({ ...s, ou: e.target.value }))}
                    placeholder={copy.ouPlaceholder}
                  />
                </ToolField>

                <ToolField label={copy.emailLabel}>
                  <ToolInput
                    type="email"
                    value={subject.email}
                    onChange={(e) => setSubject((s) => ({ ...s, email: e.target.value }))}
                    placeholder={copy.emailPlaceholder}
                  />
                </ToolField>

                <ToolField label={copy.lLabel}>
                  <ToolInput
                    value={subject.l}
                    onChange={(e) => setSubject((s) => ({ ...s, l: e.target.value }))}
                    placeholder={copy.lPlaceholder}
                  />
                </ToolField>

                <ToolField label={copy.stLabel}>
                  <ToolInput
                    value={subject.st}
                    onChange={(e) => setSubject((s) => ({ ...s, st: e.target.value }))}
                    placeholder={copy.stPlaceholder}
                  />
                </ToolField>

                <ToolField label={copy.cLabel} hint={copy.cHint}>
                  <ToolInput
                    maxLength={2}
                    value={subject.c}
                    onChange={(e) =>
                      setSubject((s) => ({ ...s, c: e.target.value.toUpperCase() }))
                    }
                    placeholder="US"
                  />
                </ToolField>
              </div>

              {/* SAN Field */}
              <ToolField
                label={copy.sanLabel}
                hint={copy.sanHint}
                actions={
                  <ToolToggle
                    checked={autoIncludeCn}
                    onChange={setAutoIncludeCn}
                    label={copy.sanAutoIncludeCn}
                  />
                }
              >
                <ToolTextarea
                  rows={3}
                  value={sanRaw}
                  onChange={(e) => setSanRaw(e.target.value)}
                  placeholder={copy.sanPlaceholder}
                  className="pt-mono text-xs"
                />
              </ToolField>

              {/* Live Parsed SAN Preview */}
              {effectiveSans.length > 0 && (
                <div className="space-y-1.5">
                  <div className="pt-label">{copy.sanPreviewLabel}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {effectiveSans.map((entry, idx) => (
                      <ToolBadge
                        key={`${entry.type}-${entry.value}-${idx}`}
                        tone={
                          !entry.valid
                            ? 'danger'
                            : entry.type === 'IP'
                              ? 'accent2'
                              : entry.type === 'EMAIL'
                                ? 'accent'
                                : 'neutral'
                        }
                      >
                        <span>
                          {entry.type === 'IP' && entry.ipVersion
                            ? `IPv${entry.ipVersion}`
                            : entry.type}
                          : {entry.value}
                        </span>
                        {!entry.valid && <span>({copy.sanInvalidTag})</span>}
                      </ToolBadge>
                    ))}
                  </div>
                </div>
              )}

              {genError && (
                <div className="flex items-start gap-2 rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{genError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <ToolButton
                  variant="primary"
                  onClick={handleGenerate}
                  disabled={generating}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{generating ? copy.generatingBtn : copy.generateBtn}</span>
                </ToolButton>
                {generated && (
                  <ToolButton variant="secondary" onClick={handleInspectGenerated}>
                    <SearchCheck className="h-3.5 w-3.5" />
                    <span>{copy.inspectGeneratedBtn}</span>
                  </ToolButton>
                )}
              </div>
            </div>
          </ToolPanel>

          {/* Generated Artifacts */}
          {generated && (
            <ToolPanel
              eyebrow={copy.outputEyebrow}
              title={copy.outputTitle}
              actions={
                <ToolButton variant="primary" size="sm" onClick={handleInspectGenerated}>
                  <SearchCheck className="h-3.5 w-3.5" />
                  <span>{copy.inspectGeneratedBtn}</span>
                </ToolButton>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatTile
                    label={copy.statKeyProfile}
                    value={KEY_PROFILES[generated.keyProfile].bitsLabel}
                    sub={KEY_PROFILES[generated.keyProfile].sigName}
                  />
                  <StatTile
                    label={copy.statDerBytes}
                    value={`${generated.derByteLength} ${copy.bytesUnit}`}
                  />
                  <StatTile label={copy.statSans} value={generated.sanCount} />
                  <StatTile label={copy.statGenTime} value={`${generated.generatedMs} ms`} />
                </div>

                {/* CSR PEM */}
                <ToolField
                  label={copy.csrPemLabel}
                  actions={
                    <div className="flex items-center gap-1.5">
                      <CopyButton value={generated.csrPem} />
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() => downloadTextFile(`${safeFileBase}.csr`, generated.csrPem)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadCsr}</span>
                      </ToolButton>
                    </div>
                  }
                >
                  <CodeOutput value={generated.csrPem} copyable={false} />
                </ToolField>

                {/* Private Key PKCS#8 PEM with Eye/Hide Toggle */}
                <ToolField
                  label={copy.privateKeyLabel}
                  actions={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ToolBadge tone="accent2">
                        <Lock className="h-3 w-3" />
                        <span>{copy.localOnlyBadge}</span>
                      </ToolBadge>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowPrivateKey((v) => !v)}
                      >
                        {showPrivateKey ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        <span>{showPrivateKey ? copy.hideKey : copy.revealKey}</span>
                      </ToolButton>
                      <CopyButton value={generated.privateKeyPem} />
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          downloadTextFile(`${safeFileBase}.key`, generated.privateKeyPem)
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadKey}</span>
                      </ToolButton>
                    </div>
                  }
                >
                  {!showPrivateKey && (
                    <div className="mb-1.5 text-xs text-[var(--pt-ink-muted)]">
                      {copy.privateKeyHiddenNotice}
                    </div>
                  )}
                  <CodeOutput
                    value={showPrivateKey ? generated.privateKeyPem : maskedPrivateKey}
                    copyable={false}
                  />
                </ToolField>

                {/* Public Key SPKI PEM + Fingerprint */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <ToolField label={copy.publicKeyLabel}>
                    <CodeOutput value={generated.publicKeyPem} />
                  </ToolField>
                  <ToolField label={copy.spkiFingerprintLabel}>
                    <CodeOutput value={generated.spkiSha256Colon} />
                  </ToolField>
                </div>
              </div>
            </ToolPanel>
          )}

          {/* Equivalent OpenSSL CLI & .cnf Preview */}
          <ToolPanel
            eyebrow={copy.opensslEyebrow}
            title={copy.opensslTitle}
            actions={<Terminal className="h-4 w-4 text-[var(--pt-accent)]" />}
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ToolField label={copy.opensslCliLabel}>
                <CodeOutput value={openSslArtifacts.cli} />
              </ToolField>
              <ToolField
                label={copy.opensslCnfLabel}
                actions={
                  <div className="flex items-center gap-1.5">
                    <CopyButton value={openSslArtifacts.cnf} />
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => downloadTextFile(`${safeFileBase}.cnf`, openSslArtifacts.cnf)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadCnf}</span>
                    </ToolButton>
                  </div>
                }
              >
                <CodeOutput value={openSslArtifacts.cnf} copyable={false} />
              </ToolField>
            </div>
          </ToolPanel>
        </div>
      )}

      {/* ================================================================== */}
      {/*  TAB 2: CSR DECODER & CRYPTOGRAPHIC VERIFIER                       */}
      {/* ================================================================== */}
      {activeTab === 'inspect' && (
        <div className="space-y-4">
          {/* Input Panel */}
          <ToolPanel
            eyebrow={copy.inspectorInputEyebrow}
            title={copy.inspectorInputTitle}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setInspectInput(SAMPLE_CSR_PEM)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.loadSampleBtn}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{copy.uploadCsrBtn}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setInspectInput('')}
                  disabled={!inspectInput}
                >
                  <span>{copy.clearBtn}</span>
                </ToolButton>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csr,.pem,.der,.req,.txt"
                  onChange={handleUploadFile}
                  className="hidden"
                />
              </div>
            }
          >
            <ToolTextarea
              rows={7}
              value={inspectInput}
              onChange={(e) => setInspectInput(e.target.value)}
              placeholder={SAMPLE_CSR_PEM}
              className="pt-mono text-xs"
            />
            {!inspectInput.trim() && (
              <div className="mt-2 text-xs text-[var(--pt-ink-muted)]">
                {copy.emptyInspectHint}
              </div>
            )}
            {parseResult.error && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-semibold">{copy.parseErrorTitle}</div>
                  <div className="pt-mono mt-0.5 text-xs">{parseResult.error}</div>
                </div>
              </div>
            )}
          </ToolPanel>

          {parseResult.parsed && (
            <>
              {/* Cryptographic Verification Banner + Summary Stats + Security Checklist */}
              <ToolPanel
                eyebrow={copy.verifyEyebrow}
                title={copy.verifyTitle}
                actions={
                  verifyStatus === 'valid' ? (
                    <ToolBadge tone="success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{copy.verifyValid}</span>
                    </ToolBadge>
                  ) : verifyStatus === 'invalid' ? (
                    <ToolBadge tone="danger">
                      <XCircle className="h-3.5 w-3.5" />
                      <span>{copy.verifyInvalid}</span>
                    </ToolBadge>
                  ) : verifyStatus === 'unsupported' ? (
                    <ToolBadge tone="accent2">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{copy.verifyUnsupported}</span>
                    </ToolBadge>
                  ) : (
                    <ToolBadge tone="neutral">
                      <span>{copy.verifyVerifying}</span>
                    </ToolBadge>
                  )
                }
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <StatTile
                      label={copy.statVersion}
                      value={`v${parseResult.parsed.version + 1} (${parseResult.parsed.version})`}
                      sub="RFC 2986"
                    />
                    <StatTile
                      label={copy.statPublicKey}
                      value={
                        parseResult.parsed.publicKeyCurve
                          ? `${parseResult.parsed.publicKeyAlgName} ${parseResult.parsed.publicKeyCurve}`
                          : parseResult.parsed.publicKeyAlgName
                      }
                      sub={
                        parseResult.parsed.publicKeyBits
                          ? `${parseResult.parsed.publicKeyBits} ${copy.bitsUnit}`
                          : parseResult.parsed.publicKeyAlgOid
                      }
                    />
                    <StatTile
                      label={copy.statSigAlg}
                      value={parseResult.parsed.sigAlgShort}
                      sub={parseResult.parsed.sigAlgOid}
                    />
                    <StatTile
                      label={copy.statSize}
                      value={`${parseResult.parsed.derBytes.length} ${copy.bytesUnit}`}
                      sub={`${parseResult.parsed.sans.length} SAN`}
                    />
                  </div>

                  {/* Security Checklist */}
                  <div>
                    <div className="pt-label mb-2">{copy.checklistTitle}</div>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      {checklist.map((item) => (
                        <div
                          key={item.id}
                          className={cn(
                            'flex items-start gap-2.5 rounded-lg border p-2.5 text-xs',
                            item.tone === 'success' &&
                              'border-[var(--pt-success)]/40 bg-[var(--pt-success)]/5',
                            item.tone === 'danger' &&
                              'border-[var(--pt-danger)]/50 bg-[var(--pt-danger)]/10',
                            item.tone === 'warn' &&
                              'border-[var(--pt-accent-2)]/50 bg-[var(--pt-surface-alt)]',
                          )}
                        >
                          {item.tone === 'success' ? (
                            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                          ) : item.tone === 'danger' ? (
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
                          ) : (
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-accent-2)]" />
                          )}
                          <div>
                            <div className="font-semibold text-[var(--pt-ink)]">{item.label}</div>
                            <div className="mt-0.5 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                              {item.detail}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </ToolPanel>

              {/* Subject DN Table */}
              <ToolPanel
                title={copy.dnTableTitle}
                actions={
                  parseResult.parsed.subjectLine ? (
                    <CopyButton value={parseResult.parsed.subjectLine} />
                  ) : undefined
                }
              >
                {parseResult.parsed.subject.length === 0 ? (
                  <div className="text-xs text-[var(--pt-ink-muted)]">{copy.dnEmpty}</div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-[var(--pt-border)]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                        <tr>
                          <th className="pt-label px-3 py-2">{copy.dnColAttr}</th>
                          <th className="pt-label px-3 py-2">{copy.dnColOid}</th>
                          <th className="pt-label px-3 py-2">{copy.dnColType}</th>
                          <th className="pt-label px-3 py-2">{copy.dnColValue}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--pt-border)]/60">
                        {parseResult.parsed.subject.map((dn, idx) => (
                          <tr key={`${dn.oid}-${idx}`}>
                            <td className="px-3 py-2 font-semibold text-[var(--pt-ink)]">
                              <span className="pt-mono">{dn.short}</span>
                              {dn.name !== dn.short && (
                                <span className="ml-1.5 text-xs font-normal text-[var(--pt-ink-muted)]">
                                  ({dn.name})
                                </span>
                              )}
                            </td>
                            <td className="pt-mono px-3 py-2 text-xs text-[var(--pt-ink-muted)]">
                              {dn.oid}
                            </td>
                            <td className="pt-mono px-3 py-2 text-xs text-[var(--pt-ink-soft)]">
                              {dn.tagName}
                            </td>
                            <td className="pt-mono break-all px-3 py-2 font-semibold text-[var(--pt-ink)]">
                              {dn.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </ToolPanel>

              {/* Public Key SPKI & Signature Details */}
              <ToolPanel
                eyebrow={copy.pubKeyPanelEyebrow}
                title={copy.pubKeyPanelTitle}
                actions={<Fingerprint className="h-4 w-4 text-[var(--pt-accent)]" />}
              >
                <div className="space-y-4">
                  <ToolField label={copy.spkiFingerprintLabel}>
                    <CodeOutput value={inspectSpkiSha256} />
                  </ToolField>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <ToolField
                      label={copy.publicKeyLabel}
                      hint={
                        parseResult.parsed.rsaExponent
                          ? `${copy.pubKeyExponent}: ${parseResult.parsed.rsaExponent}`
                          : undefined
                      }
                    >
                      <CodeOutput value={parseResult.parsed.spkiPem} />
                    </ToolField>

                    <ToolField
                      label={copy.sigDetailsTitle}
                      hint={`${copy.sigBytesLabel}: ${parseResult.parsed.signatureBytes.length} ${copy.bytesUnit}`}
                    >
                      <CodeOutput
                        value={`${parseResult.parsed.sigAlgName} (${parseResult.parsed.sigAlgOid})\n\n${bytesToHex(
                          parseResult.parsed.signatureBytes,
                          ':',
                        ).toUpperCase()}`}
                      />
                    </ToolField>
                  </div>
                </div>
              </ToolPanel>

              {/* Parsed Extensions (SANs, KeyUsage, EKU, Raw OIDs) */}
              <ToolPanel eyebrow={copy.extPanelEyebrow} title={copy.extPanelTitle}>
                {parseResult.parsed.extensions.length === 0 &&
                parseResult.parsed.extraAttributes.length === 0 ? (
                  <div className="text-xs text-[var(--pt-ink-muted)]">{copy.extNone}</div>
                ) : (
                  <div className="space-y-4">
                    {parseResult.parsed.sans.length > 0 && (
                      <div>
                        <div className="pt-label mb-2">{copy.extSanTitle}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {parseResult.parsed.sans.map((san, idx) => (
                            <ToolBadge
                              key={`${san.type}-${san.value}-${idx}`}
                              tone={
                                san.type === 'IP'
                                  ? 'accent2'
                                  : san.type === 'EMAIL'
                                    ? 'accent'
                                    : 'neutral'
                              }
                            >
                              {san.type}: {san.value}
                            </ToolBadge>
                          ))}
                        </div>
                      </div>
                    )}

                    {parseResult.parsed.keyUsages.length > 0 && (
                      <div>
                        <div className="pt-label mb-2">{copy.extKuTitle}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {parseResult.parsed.keyUsages.map((ku) => (
                            <ToolBadge key={ku} tone="neutral">
                              {ku}
                            </ToolBadge>
                          ))}
                        </div>
                      </div>
                    )}

                    {parseResult.parsed.extKeyUsages.length > 0 && (
                      <div>
                        <div className="pt-label mb-2">{copy.extEkuTitle}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {parseResult.parsed.extKeyUsages.map((eku) => (
                            <ToolBadge key={eku} tone="accent">
                              {eku}
                            </ToolBadge>
                          ))}
                        </div>
                      </div>
                    )}

                    {parseResult.parsed.extensions.length > 0 && (
                      <div>
                        <div className="pt-label mb-2">{copy.extRawTitle}</div>
                        <div className="divide-y divide-[var(--pt-border)]/60 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40">
                          {parseResult.parsed.extensions.map((ext, idx) => (
                            <div
                              key={`${ext.oid}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-[var(--pt-ink)]">
                                  {ext.short}
                                </span>
                                <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                                  ({ext.oid})
                                </span>
                                {ext.critical && (
                                  <ToolBadge tone="danger">{copy.extCritical}</ToolBadge>
                                )}
                              </div>
                              <span className="pt-mono break-all text-xs text-[var(--pt-ink-soft)]">
                                {ext.summary}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {parseResult.parsed.extraAttributes.length > 0 && (
                      <div>
                        <div className="pt-label mb-2">{copy.extraAttrsTitle}</div>
                        <div className="divide-y divide-[var(--pt-border)]/60 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40">
                          {parseResult.parsed.extraAttributes.map((attr, idx) => (
                            <div
                              key={`${attr.oid}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-[var(--pt-ink)]">
                                  {attr.name}
                                </span>
                                <span className="pt-mono ml-1.5 text-[0.75rem] text-[var(--pt-ink-muted)]">
                                  ({attr.oid})
                                </span>
                              </div>
                              <span className="pt-mono text-xs text-[var(--pt-ink-soft)]">
                                {attr.summary}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </ToolPanel>

              {/* Collapsible ASN.1 TLV Tree Inspector */}
              <ToolPanel
                eyebrow={copy.asn1Eyebrow}
                title={copy.asn1Title}
                actions={
                  <div className="flex flex-wrap items-center gap-1.5">
                    {showAsn1Tree && (
                      <>
                        <ToolButton variant="ghost" size="sm" onClick={expandAllTree}>
                          <span>{copy.asn1ExpandAll}</span>
                        </ToolButton>
                        <ToolButton variant="ghost" size="sm" onClick={collapseAllTree}>
                          <span>{copy.asn1CollapseAll}</span>
                        </ToolButton>
                      </>
                    )}
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowAsn1Tree((v) => !v)}
                    >
                      <FileCode2 className="h-3.5 w-3.5" />
                      <span>{showAsn1Tree ? copy.asn1HideTree : copy.asn1ShowTree}</span>
                    </ToolButton>
                  </div>
                }
              >
                {showAsn1Tree && (
                  <div className="max-h-[480px] overflow-auto rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/35 p-2">
                    <Asn1TreeView
                      node={parseResult.parsed.tree}
                      depth={0}
                      expandedIds={expandedNodes}
                      onToggle={toggleTreeNode}
                      offsetLabel={copy.asn1OffsetPrefix}
                      lenLabel={copy.asn1LenPrefix}
                      encapsulatedLabel={copy.asn1Encapsulated}
                    />
                  </div>
                )}
              </ToolPanel>
            </>
          )}
        </div>
      )}
    </div>
  )
}
