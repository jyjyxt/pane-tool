import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileKey2,
  Fingerprint,
  KeyRound,
  Link2,
  Lock,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Terminal,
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
/*  Types & Constants                                                         */
/* -------------------------------------------------------------------------- */

type CertMode = 'single' | 'ca-chain'
type KeyAlgorithmId = 'ECDSA-P256' | 'ECDSA-P384' | 'RSA-2048'
type PathLenOption = 'none' | '0' | '1' | '2'
type OutputTabId = 'leaf-cert' | 'leaf-key' | 'ca-cert' | 'ca-key' | 'fullchain' | 'snippets'
type PresetId = 'localhost' | 'lan-wildcard' | 'mtls-client' | 'root-ca-api'

interface SubjectFields {
  cn: string
  o: string
  ou: string
  c: string
  st: string
  l: string
  email: string
}

interface KeyUsageFlags {
  digitalSignature: boolean
  keyEncipherment: boolean
  keyCertSign: boolean
  cRLSign: boolean
}

interface ExtKeyUsageFlags {
  serverAuth: boolean
  clientAuth: boolean
  codeSigning: boolean
  emailProtection: boolean
}

interface RootCaConfig {
  cn: string
  o: string
  validityDays: number
  algorithm: KeyAlgorithmId
  pathLen: PathLenOption
}

interface CertFormState {
  mode: CertMode
  algorithm: KeyAlgorithmId
  validityDays: number
  subject: SubjectFields
  sanText: string
  isCaSingle: boolean
  singlePathLen: PathLenOption
  keyUsage: KeyUsageFlags
  extKeyUsage: ExtKeyUsageFlags
  rootCa: RootCaConfig
}

interface ParsedSanEntry {
  raw: string
  kind: 'dns' | 'ipv4' | 'ipv6' | 'invalid'
  value: string
  bytes?: Uint8Array
}

interface ExtensionSummaryItem {
  name: string
  oid: string
  critical: boolean
  detail: string
}

interface GeneratedCertArtifact {
  certPem: string
  keyPem: string
  serialHex: string
  subjectDn: string
  issuerDn: string
  notBeforeIso: string
  notAfterIso: string
  validityDays: number
  algorithm: KeyAlgorithmId
  signatureOid: string
  signatureLabel: string
  sha256Fingerprint: string
  sha1Fingerprint: string
  skiHex: string
  akiHex: string
  derByteLength: number
  sanEntries: ParsedSanEntry[]
  extensions: ExtensionSummaryItem[]
  verifiedLocally: boolean
}

interface GeneratedBundle {
  mode: CertMode
  leaf: GeneratedCertArtifact
  rootCa: GeneratedCertArtifact | null
  fullchainPem: string | null
  elapsedMs: number
  chainVerified: boolean
}

const OID = {
  // X.500 Subject / Issuer Attributes
  CN: '2.5.4.3',
  C: '2.5.4.6',
  L: '2.5.4.7',
  ST: '2.5.4.8',
  O: '2.5.4.10',
  OU: '2.5.4.11',
  EMAIL: '1.2.840.113549.1.9.1',
  // Signature Algorithms
  ECDSA_SHA256: '1.2.840.10045.4.3.2',
  ECDSA_SHA384: '1.2.840.10045.4.3.3',
  RSA_SHA256: '1.2.840.113549.1.1.11',
  // X.509 v3 Extensions
  SKI: '2.5.29.14',
  KEY_USAGE: '2.5.29.15',
  SAN: '2.5.29.17',
  BASIC_CONSTRAINTS: '2.5.29.19',
  AKI: '2.5.29.35',
  EXT_KEY_USAGE: '2.5.29.37',
  // Extended Key Usage Purposes
  EKU_SERVER_AUTH: '1.3.6.1.5.5.7.3.1',
  EKU_CLIENT_AUTH: '1.3.6.1.5.5.7.3.2',
  EKU_CODE_SIGNING: '1.3.6.1.5.5.7.3.3',
  EKU_EMAIL_PROTECTION: '1.3.6.1.5.5.7.3.4',
} as const

const ALGORITHM_META: Record<
  KeyAlgorithmId,
  {
    label: string
    shortLabel: string
    signatureOid: string
    signatureName: string
    isEcdsa: boolean
    namedCurve?: 'P-256' | 'P-384'
    hash: 'SHA-256' | 'SHA-384'
  }
> = {
  'ECDSA-P256': {
    label: 'ECDSA P-256 (SHA-256)',
    shortLabel: 'ECDSA P-256',
    signatureOid: OID.ECDSA_SHA256,
    signatureName: 'ecdsa-with-SHA256',
    isEcdsa: true,
    namedCurve: 'P-256',
    hash: 'SHA-256',
  },
  'ECDSA-P384': {
    label: 'ECDSA P-384 (SHA-384)',
    shortLabel: 'ECDSA P-384',
    signatureOid: OID.ECDSA_SHA384,
    signatureName: 'ecdsa-with-SHA384',
    isEcdsa: true,
    namedCurve: 'P-384',
    hash: 'SHA-384',
  },
  'RSA-2048': {
    label: 'RSA-2048 (RSASSA-PKCS1-v1_5 SHA-256)',
    shortLabel: 'RSA-2048',
    signatureOid: OID.RSA_SHA256,
    signatureName: 'sha256WithRSAEncryption',
    isEcdsa: false,
    hash: 'SHA-256',
  },
}

const VALIDITY_PRESETS = [90, 365, 397, 825, 3650] as const

const PRESET_CONFIGS: Record<PresetId, CertFormState> = {
  localhost: {
    mode: 'single',
    algorithm: 'ECDSA-P256',
    validityDays: 397,
    subject: {
      cn: 'localhost',
      o: 'PaneTool Local Dev',
      ou: 'Development',
      c: 'US',
      st: 'California',
      l: 'San Francisco',
      email: '',
    },
    sanText: 'localhost\n127.0.0.1\n::1',
    isCaSingle: false,
    singlePathLen: 'none',
    keyUsage: {
      digitalSignature: true,
      keyEncipherment: true,
      keyCertSign: false,
      cRLSign: false,
    },
    extKeyUsage: {
      serverAuth: true,
      clientAuth: true,
      codeSigning: false,
      emailProtection: false,
    },
    rootCa: {
      cn: 'PaneTool Local Dev Root CA',
      o: 'PaneTool Local Labs',
      validityDays: 3650,
      algorithm: 'ECDSA-P256',
      pathLen: '0',
    },
  },
  'lan-wildcard': {
    mode: 'single',
    algorithm: 'ECDSA-P256',
    validityDays: 397,
    subject: {
      cn: '*.dev.local',
      o: 'LAN Engineering Lab',
      ou: 'Infrastructure',
      c: 'US',
      st: 'Washington',
      l: 'Seattle',
      email: '',
    },
    sanText: '*.dev.local\ndev.local\n192.168.1.10\n10.0.0.10',
    isCaSingle: false,
    singlePathLen: 'none',
    keyUsage: {
      digitalSignature: true,
      keyEncipherment: true,
      keyCertSign: false,
      cRLSign: false,
    },
    extKeyUsage: {
      serverAuth: true,
      clientAuth: false,
      codeSigning: false,
      emailProtection: false,
    },
    rootCa: {
      cn: 'LAN Lab Root CA',
      o: 'LAN Engineering Lab',
      validityDays: 3650,
      algorithm: 'ECDSA-P256',
      pathLen: '0',
    },
  },
  'mtls-client': {
    mode: 'ca-chain',
    algorithm: 'ECDSA-P256',
    validityDays: 365,
    subject: {
      cn: 'worker-01.service.internal',
      o: 'PaneTool Mesh',
      ou: 'mTLS Workloads',
      c: 'US',
      st: 'New York',
      l: 'New York',
      email: 'ops@panetool.local',
    },
    sanText: 'worker-01.service.internal\nlocalhost\n127.0.0.1',
    isCaSingle: false,
    singlePathLen: 'none',
    keyUsage: {
      digitalSignature: true,
      keyEncipherment: false,
      keyCertSign: false,
      cRLSign: false,
    },
    extKeyUsage: {
      serverAuth: false,
      clientAuth: true,
      codeSigning: false,
      emailProtection: false,
    },
    rootCa: {
      cn: 'PaneTool mTLS Internal Root CA',
      o: 'PaneTool Mesh',
      validityDays: 3650,
      algorithm: 'ECDSA-P384',
      pathLen: '0',
    },
  },
  'root-ca-api': {
    mode: 'ca-chain',
    algorithm: 'ECDSA-P256',
    validityDays: 397,
    subject: {
      cn: 'api.local.dev',
      o: 'PaneTool Local Labs',
      ou: 'Platform API',
      c: 'US',
      st: 'California',
      l: 'San Francisco',
      email: '',
    },
    sanText: 'api.local.dev\n*.api.local.dev\nlocalhost\n127.0.0.1\n::1',
    isCaSingle: false,
    singlePathLen: 'none',
    keyUsage: {
      digitalSignature: true,
      keyEncipherment: true,
      keyCertSign: false,
      cRLSign: false,
    },
    extKeyUsage: {
      serverAuth: true,
      clientAuth: true,
      codeSigning: false,
      emailProtection: false,
    },
    rootCa: {
      cn: 'PaneTool Local Dev Root CA',
      o: 'PaneTool Local Labs',
      validityDays: 3650,
      algorithm: 'ECDSA-P256',
      pathLen: '0',
    },
  },
}

/* -------------------------------------------------------------------------- */
/*  Pure SSR-Safe Binary, Base64, Hex, IP & ASN.1 DER Utilities               */
/* -------------------------------------------------------------------------- */

const B64_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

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

function bytesToHex(bytes: Uint8Array, sep = ':'): string {
  const parts: string[] = []
  for (let i = 0; i < bytes.length; i++) {
    parts.push(bytes[i].toString(16).padStart(2, '0').toUpperCase())
  }
  return parts.join(sep)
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

function maskPrivateKeyPem(pem: string): string {
  const lines = pem.split('\n')
  if (lines.length <= 3) return pem
  const header = lines[0]
  const footer = lines[lines.length - 1]
  const bodyLines = lines.slice(1, -1)
  return [
    header,
    bodyLines[0].slice(0, 12) + '•'.repeat(Math.max(0, bodyLines[0].length - 12)),
    ...bodyLines.slice(1, -1).map((line) => '•'.repeat(line.length)),
    '•'.repeat(Math.max(0, bodyLines[bodyLines.length - 1].length - 8)) +
      bodyLines[bodyLines.length - 1].slice(-8),
    footer,
  ].join('\n')
}

function slugifyFilename(input: string, fallback: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/^\*\./, 'wildcard-')
    .replace(/[^a-z0-9.-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || fallback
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

/* -------------------------- IPv4 & IPv6 Parsers --------------------------- */

function parseIpv4(ip: string): Uint8Array | null {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  const out = new Uint8Array(4)
  for (let i = 0; i < 4; i++) {
    if (!/^\d{1,3}$/.test(parts[i])) return null
    if (parts[i].length > 1 && parts[i].startsWith('0')) return null
    const n = Number(parts[i])
    if (n < 0 || n > 255) return null
    out[i] = n
  }
  return out
}

function parseIpv6(ip: string): Uint8Array | null {
  if (!ip.includes(':')) return null
  const raw = ip.trim().toLowerCase()
  if (raw.startsWith(':') && !raw.startsWith('::')) return null
  if (raw.endsWith(':') && !raw.endsWith('::')) return null

  const halves = raw.split('::')
  if (halves.length > 2) return null

  const parseSegment = (seg: string, allowIpv4: boolean): number[] | null => {
    if (!seg) return []
    const tokens = seg.split(':')
    const words: number[] = []
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]
      if (tok.includes('.')) {
        if (!allowIpv4 || i !== tokens.length - 1) return null
        const v4 = parseIpv4(tok)
        if (!v4) return null
        words.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3])
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null
        words.push(Number.parseInt(tok, 16))
      }
    }
    return words
  }

  const left = parseSegment(halves[0], halves.length === 1)
  if (!left) return null
  const right = halves.length === 2 ? parseSegment(halves[1], true) : []
  if (!right) return null

  let words: number[]
  if (halves.length === 2) {
    const missing = 8 - (left.length + right.length)
    if (missing < 1) return null
    words = [...left, ...new Array<number>(missing).fill(0), ...right]
  } else {
    if (left.length !== 8) return null
    words = left
  }

  const out = new Uint8Array(16)
  for (let i = 0; i < 8; i++) {
    out[i * 2] = (words[i] >> 8) & 0xff
    out[i * 2 + 1] = words[i] & 0xff
  }
  return out
}

function isValidDnsName(name: string): boolean {
  if (!name || name.length > 253) return false
  if (name.includes('://') || name.includes('@') || name.includes(' ')) return false
  const labels = name.split('.')
  for (let i = 0; i < labels.length; i++) {
    const label = labels[i]
    if (!label || label.length > 63) return false
    if (label === '*') {
      if (i !== 0 || labels.length < 2) return false
      continue
    }
    if (!/^[a-zA-Z0-9_]([a-zA-Z0-9_-]*[a-zA-Z0-9_])?$/.test(label)) return false
  }
  return true
}

function parseSanInput(rawText: string): ParsedSanEntry[] {
  const tokens = rawText
    .split(/[\n,;]+/)
    .map((t) => t.trim())
    .filter(Boolean)

  const seen = new Set<string>()
  const entries: ParsedSanEntry[] = []

  for (const rawToken of tokens) {
    let explicitType: 'dns' | 'ip' | null = null
    let cleaned = rawToken
    const prefixMatch = /^(dns|ip)\s*:\s*(.+)$/i.exec(rawToken)
    if (prefixMatch) {
      explicitType = prefixMatch[1].toLowerCase() as 'dns' | 'ip'
      cleaned = prefixMatch[2].trim()
    }
    if (!cleaned) continue

    const v4 = parseIpv4(cleaned)
    if (v4 && explicitType !== 'dns') {
      const key = `ipv4:${cleaned}`
      if (!seen.has(key)) {
        seen.add(key)
        entries.push({ raw: rawToken, kind: 'ipv4', value: cleaned, bytes: v4 })
      }
      continue
    }

    const v6 = parseIpv6(cleaned)
    if (v6 && explicitType !== 'dns') {
      const key = `ipv6:${cleaned.toLowerCase()}`
      if (!seen.has(key)) {
        seen.add(key)
        entries.push({ raw: rawToken, kind: 'ipv6', value: cleaned.toLowerCase(), bytes: v6 })
      }
      continue
    }

    if (explicitType !== 'ip' && isValidDnsName(cleaned)) {
      const lower = cleaned.toLowerCase()
      const key = `dns:${lower}`
      if (!seen.has(key)) {
        seen.add(key)
        entries.push({ raw: rawToken, kind: 'dns', value: lower })
      }
      continue
    }

    entries.push({ raw: rawToken, kind: 'invalid', value: cleaned })
  }

  return entries
}

/* --------------------- Strict ASN.1 DER Encoding Helpers ------------------ */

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

function derWrap(tag: number, content: Uint8Array): Uint8Array {
  const lenBytes = derLength(content.length)
  const out = new Uint8Array(1 + lenBytes.length + content.length)
  out[0] = tag
  out.set(lenBytes, 1)
  out.set(content, 1 + lenBytes.length)
  return out
}

function derSequence(...items: Uint8Array[]): Uint8Array {
  return derWrap(0x30, concatBytes(...items))
}

function derSet(...items: Uint8Array[]): Uint8Array {
  return derWrap(0x31, concatBytes(...items))
}

function derExplicit(tagNum: number, content: Uint8Array): Uint8Array {
  return derWrap(0xa0 | tagNum, content)
}

function derImplicitPrimitive(tagNum: number, content: Uint8Array): Uint8Array {
  return derWrap(0x80 | tagNum, content)
}

function derBoolean(value: boolean): Uint8Array {
  return new Uint8Array([0x01, 0x01, value ? 0xff : 0x00])
}

function derNull(): Uint8Array {
  return new Uint8Array([0x05, 0x00])
}

function derInteger(input: number | Uint8Array): Uint8Array {
  let bytes: Uint8Array
  if (typeof input === 'number') {
    if (!Number.isInteger(input) || input < 0) {
      throw new Error('DER INTEGER helper expects non-negative integer')
    }
    if (input === 0) {
      bytes = new Uint8Array([0x00])
    } else {
      const arr: number[] = []
      let n = input
      while (n > 0) {
        arr.unshift(n & 0xff)
        n = Math.floor(n / 256)
      }
      bytes = new Uint8Array(arr)
    }
  } else {
    // Unsigned big-endian bytes: strip redundant leading 0x00 bytes
    let start = 0
    while (start < input.length - 1 && input[start] === 0x00) {
      start++
    }
    bytes = input.slice(start)
  }

  // Positive ASN.1 INTEGER requires leading 0x00 if MSB is 1
  if (bytes.length > 0 && (bytes[0] & 0x80) !== 0) {
    const padded = new Uint8Array(bytes.length + 1)
    padded[0] = 0x00
    padded.set(bytes, 1)
    bytes = padded
  }
  return derWrap(0x02, bytes)
}

function derBitString(bytes: Uint8Array, unusedBits = 0): Uint8Array {
  const content = new Uint8Array(bytes.length + 1)
  content[0] = unusedBits & 0x07
  content.set(bytes, 1)
  return derWrap(0x03, content)
}

function derOctetString(bytes: Uint8Array): Uint8Array {
  return derWrap(0x04, bytes)
}

function derOid(oidStr: string): Uint8Array {
  const arcs = oidStr.split('.').map((s) => Number.parseInt(s, 10))
  if (arcs.length < 2 || arcs.some((a) => !Number.isInteger(a) || a < 0)) {
    throw new Error(`Invalid OID: ${oidStr}`)
  }
  const out: number[] = [40 * arcs[0] + arcs[1]]
  for (let i = 2; i < arcs.length; i++) {
    let val = arcs[i]
    if (val === 0) {
      out.push(0)
      continue
    }
    const base128: number[] = []
    while (val > 0) {
      base128.unshift(val & 0x7f)
      val = Math.floor(val / 128)
    }
    for (let j = 0; j < base128.length; j++) {
      out.push(j < base128.length - 1 ? base128[j] | 0x80 : base128[j])
    }
  }
  return derWrap(0x06, new Uint8Array(out))
}

function derUtf8String(value: string): Uint8Array {
  return derWrap(0x0c, utf8Encode(value))
}

function derPrintableString(value: string): Uint8Array {
  return derWrap(0x13, asciiEncode(value))
}

function derIa5String(value: string): Uint8Array {
  return derWrap(0x16, asciiEncode(value))
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function derTime(date: Date): Uint8Array {
  const year = date.getUTCFullYear()
  const mm = pad2(date.getUTCMonth() + 1)
  const dd = pad2(date.getUTCDate())
  const hh = pad2(date.getUTCHours())
  const mi = pad2(date.getUTCMinutes())
  const ss = pad2(date.getUTCSeconds())

  // RFC 5280 §4.1.2.5: UTCTime through 2049, GeneralizedTime from 2050 onward
  if (year >= 1950 && year <= 2049) {
    const yy = pad2(year % 100)
    return derWrap(0x17, asciiEncode(`${yy}${mm}${dd}${hh}${mi}${ss}Z`))
  }
  const yyyy = String(year).padStart(4, '0')
  return derWrap(0x18, asciiEncode(`${yyyy}${mm}${dd}${hh}${mi}${ss}Z`))
}

function derAlgorithmIdentifier(alg: KeyAlgorithmId): Uint8Array {
  const meta = ALGORITHM_META[alg]
  if (meta.isEcdsa) {
    // RFC 5758 §3.2: ECDSA AlgorithmIdentifier parameters MUST be omitted
    return derSequence(derOid(meta.signatureOid))
  }
  // RFC 4055 / RFC 3279: RSASSA-PKCS1-v1_5 AlgorithmIdentifier includes NULL
  return derSequence(derOid(meta.signatureOid), derNull())
}

function encodeName(subject: SubjectFields): { der: Uint8Array; display: string } {
  const rdns: Uint8Array[] = []
  const displayParts: string[] = []

  const pushAttr = (
    label: string,
    oid: string,
    raw: string,
    encoder: (s: string) => Uint8Array,
  ) => {
    const trimmed = raw.trim()
    if (!trimmed) return
    rdns.push(derSet(derSequence(derOid(oid), encoder(trimmed))))
    displayParts.push(`${label}=${trimmed}`)
  }

  const cleanCountry = subject.c.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2)
  if (cleanCountry.length === 2) {
    pushAttr('C', OID.C, cleanCountry, derPrintableString)
  }
  pushAttr('ST', OID.ST, subject.st, derUtf8String)
  pushAttr('L', OID.L, subject.l, derUtf8String)
  pushAttr('O', OID.O, subject.o, derUtf8String)
  pushAttr('OU', OID.OU, subject.ou, derUtf8String)
  pushAttr('CN', OID.CN, subject.cn.trim() || 'localhost', derUtf8String)
  pushAttr('emailAddress', OID.EMAIL, subject.email, derIa5String)

  return {
    der: derSequence(...rdns),
    display: displayParts.join(', '),
  }
}

function readDerTlv(bytes: Uint8Array, offset: number): {
  tag: number
  headerLen: number
  contentStart: number
  contentLen: number
  totalEnd: number
} {
  if (offset >= bytes.length) throw new Error('Unexpected end of DER data')
  const tag = bytes[offset]
  const firstLen = bytes[offset + 1]
  let contentLen = 0
  let headerLen = 2
  if ((firstLen & 0x80) === 0) {
    contentLen = firstLen
  } else {
    const numOctets = firstLen & 0x7f
    if (numOctets === 0 || numOctets > 4) throw new Error('Unsupported DER length encoding')
    for (let i = 0; i < numOctets; i++) {
      contentLen = (contentLen << 8) | bytes[offset + 2 + i]
    }
    headerLen = 2 + numOctets
  }
  const contentStart = offset + headerLen
  const totalEnd = contentStart + contentLen
  if (totalEnd > bytes.length) throw new Error('DER element exceeds buffer length')
  return { tag, headerLen, contentStart, contentLen, totalEnd }
}

function extractSpkiPublicKeyBits(spkiDer: Uint8Array): Uint8Array {
  // SubjectPublicKeyInfo ::= SEQUENCE { algorithm AlgorithmIdentifier, subjectPublicKey BIT STRING }
  const outer = readDerTlv(spkiDer, 0)
  if (outer.tag !== 0x30) throw new Error('SPKI outer tag is not SEQUENCE')
  const algTlv = readDerTlv(spkiDer, outer.contentStart)
  const bitStringTlv = readDerTlv(spkiDer, algTlv.totalEnd)
  if (bitStringTlv.tag !== 0x03 || bitStringTlv.contentLen < 1) {
    throw new Error('SPKI second element is not a valid BIT STRING')
  }
  // Skip the unused-bits octet (RFC 5280 §4.2.1.2)
  return spkiDer.slice(bitStringTlv.contentStart + 1, bitStringTlv.totalEnd)
}

function derExtension(oid: string, critical: boolean, valueDer: Uint8Array): Uint8Array {
  if (critical) {
    return derSequence(derOid(oid), derBoolean(true), derOctetString(valueDer))
  }
  return derSequence(derOid(oid), derOctetString(valueDer))
}

function encodeBasicConstraints(isCa: boolean, pathLen: PathLenOption): {
  extDer: Uint8Array
  summary: ExtensionSummaryItem
} {
  let inner: Uint8Array
  let detail: string
  if (isCa) {
    if (pathLen !== 'none') {
      const depth = Number.parseInt(pathLen, 10)
      inner = derSequence(derBoolean(true), derInteger(depth))
      detail = `CA:TRUE, pathlen:${depth}`
    } else {
      inner = derSequence(derBoolean(true))
      detail = 'CA:TRUE'
    }
  } else {
    // RFC 5280 strict DER: cA DEFAULT FALSE MUST be omitted
    inner = derSequence()
    detail = 'CA:FALSE'
  }
  return {
    extDer: derExtension(OID.BASIC_CONSTRAINTS, true, inner),
    summary: {
      name: 'basicConstraints',
      oid: OID.BASIC_CONSTRAINTS,
      critical: true,
      detail,
    },
  }
}

function encodeKeyUsage(flags: KeyUsageFlags): {
  extDer: Uint8Array
  summary: ExtensionSummaryItem
} | null {
  const bitMap: Array<{ enabled: boolean; bit: number; label: string }> = [
    { enabled: flags.digitalSignature, bit: 0, label: 'digitalSignature' },
    { enabled: flags.keyEncipherment, bit: 2, label: 'keyEncipherment' },
    { enabled: flags.keyCertSign, bit: 5, label: 'keyCertSign' },
    { enabled: flags.cRLSign, bit: 6, label: 'cRLSign' },
  ]
  const active = bitMap.filter((b) => b.enabled)
  if (active.length === 0) return null

  const maxBit = Math.max(...active.map((b) => b.bit))
  const totalBits = maxBit + 1
  const byteCount = Math.ceil(totalBits / 8)
  const unusedBits = byteCount * 8 - totalBits
  const bytes = new Uint8Array(byteCount)

  for (const item of active) {
    const byteIdx = Math.floor(item.bit / 8)
    const bitInByte = 7 - (item.bit % 8)
    bytes[byteIdx] |= 1 << bitInByte
  }

  return {
    extDer: derExtension(OID.KEY_USAGE, true, derBitString(bytes, unusedBits)),
    summary: {
      name: 'keyUsage',
      oid: OID.KEY_USAGE,
      critical: true,
      detail: active.map((a) => a.label).join(', '),
    },
  }
}

function encodeExtKeyUsage(flags: ExtKeyUsageFlags): {
  extDer: Uint8Array
  summary: ExtensionSummaryItem
} | null {
  const items: Array<{ oid: string; label: string }> = []
  if (flags.serverAuth) items.push({ oid: OID.EKU_SERVER_AUTH, label: 'serverAuth' })
  if (flags.clientAuth) items.push({ oid: OID.EKU_CLIENT_AUTH, label: 'clientAuth' })
  if (flags.codeSigning) items.push({ oid: OID.EKU_CODE_SIGNING, label: 'codeSigning' })
  if (flags.emailProtection) {
    items.push({ oid: OID.EKU_EMAIL_PROTECTION, label: 'emailProtection' })
  }
  if (items.length === 0) return null

  const seq = derSequence(...items.map((i) => derOid(i.oid)))
  return {
    extDer: derExtension(OID.EXT_KEY_USAGE, false, seq),
    summary: {
      name: 'extKeyUsage',
      oid: OID.EXT_KEY_USAGE,
      critical: false,
      detail: items.map((i) => i.label).join(', '),
    },
  }
}

function encodeSubjectAltName(entries: ParsedSanEntry[]): {
  extDer: Uint8Array
  summary: ExtensionSummaryItem
} | null {
  const valid = entries.filter((e) => e.kind !== 'invalid')
  if (valid.length === 0) return null

  const generalNames: Uint8Array[] = []
  const labels: string[] = []
  for (const entry of valid) {
    if (entry.kind === 'dns') {
      // [2] IMPLICIT IA5String (dNSName)
      generalNames.push(derImplicitPrimitive(2, asciiEncode(entry.value)))
      labels.push(`DNS:${entry.value}`)
    } else if ((entry.kind === 'ipv4' || entry.kind === 'ipv6') && entry.bytes) {
      // [7] IMPLICIT OCTET STRING (iPAddress: 4 or 16 bytes)
      generalNames.push(derImplicitPrimitive(7, entry.bytes))
      labels.push(`IP:${entry.value}`)
    }
  }
  if (generalNames.length === 0) return null

  return {
    extDer: derExtension(OID.SAN, false, derSequence(...generalNames)),
    summary: {
      name: 'subjectAltName',
      oid: OID.SAN,
      critical: false,
      detail: labels.join(', '),
    },
  }
}

function encodeSki(skiBytes: Uint8Array): {
  extDer: Uint8Array
  summary: ExtensionSummaryItem
} {
  return {
    extDer: derExtension(OID.SKI, false, derOctetString(skiBytes)),
    summary: {
      name: 'subjectKeyIdentifier',
      oid: OID.SKI,
      critical: false,
      detail: bytesToHex(skiBytes, ':'),
    },
  }
}

function encodeAki(issuerSkiBytes: Uint8Array): {
  extDer: Uint8Array
  summary: ExtensionSummaryItem
} {
  const akiSeq = derSequence(derImplicitPrimitive(0, issuerSkiBytes))
  return {
    extDer: derExtension(OID.AKI, false, akiSeq),
    summary: {
      name: 'authorityKeyIdentifier',
      oid: OID.AKI,
      critical: false,
      detail: `keyid:${bytesToHex(issuerSkiBytes, ':')}`,
    },
  }
}

function convertEcdsaRawSigToDer(rawSig: Uint8Array): Uint8Array {
  if (rawSig.length % 2 !== 0 || rawSig.length === 0) {
    throw new Error(`Unexpected ECDSA raw signature length: ${rawSig.length}`)
  }
  const half = rawSig.length / 2
  const r = rawSig.slice(0, half)
  const s = rawSig.slice(half)
  return derSequence(derInteger(r), derInteger(s))
}

function generatePositiveSerialNumber(): Uint8Array {
  const bytes = new Uint8Array(16)
  globalThis.crypto.getRandomValues(bytes)
  // RFC 5280 §4.1.2.2: positive integer <= 20 octets; ensure MSB is 0 and first byte non-zero
  bytes[0] = (bytes[0] & 0x7f) | 0x01
  return bytes
}

/* --------------------- WebCrypto KeyGen & X.509 Signer -------------------- */

async function generateKeyPairForAlgorithm(alg: KeyAlgorithmId): Promise<CryptoKeyPair> {
  const subtle = globalThis.crypto.subtle
  const meta = ALGORITHM_META[alg]
  if (meta.isEcdsa && meta.namedCurve) {
    return subtle.generateKey(
      { name: 'ECDSA', namedCurve: meta.namedCurve },
      true,
      ['sign', 'verify'],
    )
  }
  return subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([0x01, 0x00, 0x01]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )
}

async function signTbs(
  tbsDer: Uint8Array,
  signerPrivateKey: CryptoKey,
  signerAlgorithm: KeyAlgorithmId,
): Promise<{ rawSig: Uint8Array; signatureValueDer: Uint8Array }> {
  const subtle = globalThis.crypto.subtle
  const meta = ALGORITHM_META[signerAlgorithm]

  if (meta.isEcdsa) {
    const rawBuf = await subtle.sign(
      { name: 'ECDSA', hash: meta.hash },
      signerPrivateKey,
      toArrayBuffer(tbsDer),
    )
    const rawSig = new Uint8Array(rawBuf)
    const derEcdsaSig = convertEcdsaRawSigToDer(rawSig)
    return {
      rawSig,
      signatureValueDer: derBitString(derEcdsaSig, 0),
    }
  }

  const rawBuf = await subtle.sign(
    'RSASSA-PKCS1-v1_5',
    signerPrivateKey,
    toArrayBuffer(tbsDer),
  )
  const rawSig = new Uint8Array(rawBuf)
  return {
    rawSig,
    signatureValueDer: derBitString(rawSig, 0),
  }
}

async function verifyTbs(
  tbsDer: Uint8Array,
  rawSig: Uint8Array,
  signerPublicKey: CryptoKey,
  signerAlgorithm: KeyAlgorithmId,
): Promise<boolean> {
  const subtle = globalThis.crypto.subtle
  const meta = ALGORITHM_META[signerAlgorithm]
  if (meta.isEcdsa) {
    return subtle.verify(
      { name: 'ECDSA', hash: meta.hash },
      signerPublicKey,
      toArrayBuffer(rawSig),
      toArrayBuffer(tbsDer),
    )
  }
  return subtle.verify(
    'RSASSA-PKCS1-v1_5',
    signerPublicKey,
    toArrayBuffer(rawSig),
    toArrayBuffer(tbsDer),
  )
}

interface IssueCertParams {
  subject: SubjectFields
  issuer: SubjectFields
  subjectKeyPair: CryptoKeyPair
  subjectAlgorithm: KeyAlgorithmId
  signerKeyPair: CryptoKeyPair
  signerAlgorithm: KeyAlgorithmId
  issuerSkiBytes: Uint8Array | null
  validityDays: number
  isCa: boolean
  pathLen: PathLenOption
  keyUsage: KeyUsageFlags
  extKeyUsage: ExtKeyUsageFlags | null
  sanEntries: ParsedSanEntry[]
}

async function issueX509Certificate(params: IssueCertParams): Promise<{
  artifact: GeneratedCertArtifact
  skiBytes: Uint8Array
}> {
  const subtle = globalThis.crypto.subtle

  // 1. Export SPKI & PKCS#8 directly via WebCrypto
  const [spkiBuf, pkcs8Buf] = await Promise.all([
    subtle.exportKey('spki', params.subjectKeyPair.publicKey),
    subtle.exportKey('pkcs8', params.subjectKeyPair.privateKey),
  ])
  const spkiDer = new Uint8Array(spkiBuf)
  const pkcs8Der = new Uint8Array(pkcs8Buf)

  // 2. Compute SKI (SHA-1 of SubjectPublicKey bit string) & AKI
  const pubKeyBits = extractSpkiPublicKeyBits(spkiDer)
  const skiBytes = new Uint8Array(await subtle.digest('SHA-1', toArrayBuffer(pubKeyBits)))
  const akiBytes = params.issuerSkiBytes ?? skiBytes

  // 3. Build Validity Window
  const rawDays = Number.isFinite(params.validityDays) ? params.validityDays : 365
  const clampedDays = Math.max(1, Math.min(36500, Math.round(rawDays)))
  const notBefore = new Date()
  notBefore.setUTCMilliseconds(0)
  const notAfter = new Date(notBefore.getTime() + clampedDays * 86_400_000)

  // 4. Build Extensions
  const extDerList: Uint8Array[] = []
  const extSummaries: ExtensionSummaryItem[] = []

  const bc = encodeBasicConstraints(params.isCa, params.pathLen)
  extDerList.push(bc.extDer)
  extSummaries.push(bc.summary)

  const effectiveKeyUsage: KeyUsageFlags = params.isCa
    ? params.keyUsage
    : { ...params.keyUsage, keyCertSign: false }
  const ku = encodeKeyUsage(effectiveKeyUsage)
  if (ku) {
    extDerList.push(ku.extDer)
    extSummaries.push(ku.summary)
  }

  if (params.extKeyUsage) {
    const eku = encodeExtKeyUsage(params.extKeyUsage)
    if (eku) {
      extDerList.push(eku.extDer)
      extSummaries.push(eku.summary)
    }
  }

  const san = encodeSubjectAltName(params.sanEntries)
  if (san) {
    extDerList.push(san.extDer)
    extSummaries.push(san.summary)
  }

  const ski = encodeSki(skiBytes)
  extDerList.push(ski.extDer)
  extSummaries.push(ski.summary)

  const aki = encodeAki(akiBytes)
  extDerList.push(aki.extDer)
  extSummaries.push(aki.summary)

  // 5. Assemble TBSCertificate (X.509 v3 -> version [0] EXPLICIT INTEGER 2)
  const serialBytes = generatePositiveSerialNumber()
  const sigAlgIdDer = derAlgorithmIdentifier(params.signerAlgorithm)
  const issuerName = encodeName(params.issuer)
  const subjectName = encodeName(params.subject)
  const validityDer = derSequence(derTime(notBefore), derTime(notAfter))
  const extensionsDer = derExplicit(3, derSequence(...extDerList))

  const tbsDer = derSequence(
    derExplicit(0, derInteger(2)),
    derInteger(serialBytes),
    sigAlgIdDer,
    issuerName.der,
    validityDer,
    subjectName.der,
    spkiDer,
    extensionsDer,
  )

  // 6. Sign TBSCertificate & Verify Signature Locally
  const { rawSig, signatureValueDer } = await signTbs(
    tbsDer,
    params.signerKeyPair.privateKey,
    params.signerAlgorithm,
  )
  const verifiedLocally = await verifyTbs(
    tbsDer,
    rawSig,
    params.signerKeyPair.publicKey,
    params.signerAlgorithm,
  )

  // 7. Assemble Final X.509 Certificate DER & Fingerprints
  const certDer = derSequence(tbsDer, sigAlgIdDer, signatureValueDer)
  const [sha256Buf, sha1Buf] = await Promise.all([
    subtle.digest('SHA-256', toArrayBuffer(certDer)),
    subtle.digest('SHA-1', toArrayBuffer(certDer)),
  ])

  const signerMeta = ALGORITHM_META[params.signerAlgorithm]
  return {
    skiBytes,
    artifact: {
      certPem: formatPem(certDer, 'CERTIFICATE'),
      keyPem: formatPem(pkcs8Der, 'PRIVATE KEY'),
      serialHex: bytesToHex(serialBytes, ':'),
      subjectDn: subjectName.display,
      issuerDn: issuerName.display,
      notBeforeIso: notBefore.toISOString().replace('.000Z', 'Z'),
      notAfterIso: notAfter.toISOString().replace('.000Z', 'Z'),
      validityDays: clampedDays,
      algorithm: params.subjectAlgorithm,
      signatureOid: signerMeta.signatureOid,
      signatureLabel: signerMeta.signatureName,
      sha256Fingerprint: bytesToHex(new Uint8Array(sha256Buf), ':'),
      sha1Fingerprint: bytesToHex(new Uint8Array(sha1Buf), ':'),
      skiHex: bytesToHex(skiBytes, ':'),
      akiHex: bytesToHex(akiBytes, ':'),
      derByteLength: certDer.length,
      sanEntries: params.sanEntries.filter((e) => e.kind !== 'invalid'),
      extensions: extSummaries,
      verifiedLocally,
    },
  }
}

/* -------------------------------------------------------------------------- */
/*  Trilingual Copy (en, zh-CN, ja)                                           */
/* -------------------------------------------------------------------------- */

interface ToolCopy {
  securityNoticeTitle: string
  securityNoticeBody: string
  modeEyebrow: string
  modeTitle: string
  modeSingle: string
  modeSingleDesc: string
  modeCaChain: string
  modeCaChainDesc: string
  presetsLabel: string
  presets: Record<PresetId, { name: string; sub: string }>
  configEyebrow: string
  configTitle: string
  rootCaEyebrow: string
  rootCaTitle: string
  keyAlgorithm: string
  validityDays: string
  validityHint: string
  daysSuffix: string
  subjectSection: string
  cnLabel: string
  cnPlaceholder: string
  oLabel: string
  ouLabel: string
  cLabel: string
  stLabel: string
  lLabel: string
  emailLabel: string
  emailPlaceholder: string
  sanLabel: string
  sanHint: string
  sanPlaceholder: string
  sanEmpty: string
  sanInvalidWarning: string
  extensionsSection: string
  basicConstraintsLabel: string
  isCaToggle: string
  pathLenLabel: string
  pathLenNone: string
  caModeBcNote: string
  keyUsageLabel: string
  extKeyUsageLabel: string
  rootCaCnLabel: string
  rootCaOLabel: string
  rootCaAlgLabel: string
  rootCaDaysLabel: string
  generateBtnSingle: string
  generateBtnCa: string
  generatingBtn: string
  generatedIn: string
  errorPrefix: string
  cryptoUnavailable: string
  emailInvalidAscii: string
  inspectEyebrow: string
  inspectTitle: string
  inspectBadgeVerified: string
  inspectBadgeChainLinked: string
  statKeyAlg: string
  statValidity: string
  statSans: string
  statMode: string
  statModeSingle: string
  statModeChain: string
  detailSerial: string
  detailSubject: string
  detailIssuer: string
  detailWindow: string
  detailSha256: string
  detailSha1: string
  detailSki: string
  detailAki: string
  detailExtensions: string
  criticalTag: string
  rootCaSummaryTitle: string
  outputsEyebrow: string
  outputsTitle: string
  tabLeafCertSingle: string
  tabLeafCertChain: string
  tabLeafKeySingle: string
  tabLeafKeyChain: string
  tabCaCert: string
  tabCaKey: string
  tabFullchain: string
  tabSnippets: string
  downloadLeafCert: string
  downloadLeafKey: string
  downloadCaCert: string
  downloadCaKey: string
  downloadFullchain: string
  revealKey: string
  maskKey: string
  keyMaskNotice: string
  snippetsIntroSingle: string
  snippetsIntroCa: string
  snippetOpenSslInspect: string
  snippetOpenSslVerify: string
  snippetOpenSslKeyMatch: string
  snippetMacOs: string
  snippetLinux: string
  snippetWindows: string
  snippetNodeJs: string
  emptyOutputPrompt: string
}

const COPY: Record<LocaleId, ToolCopy> = {
  en: {
    securityNoticeTitle: '100% Browser-Local WebCrypto · Zero Server Transmission',
    securityNoticeBody:
      'All key pairs, ASN.1 DER structures, and signatures are generated exclusively in your browser RAM via crypto.subtle. Intended for local HTTPS development, LAN labs, staging, and internal mTLS—not public CA replacement.',
    modeEyebrow: 'Issuance Mode & Quick Presets',
    modeTitle: 'X.509 v3 Certificate Architecture',
    modeSingle: 'Single Self-Signed Certificate',
    modeSingleDesc: 'Fast standalone dev HTTPS certificate signed by its own key.',
    modeCaChain: 'Local Dev Root CA + Signed Leaf',
    modeCaChainDesc: 'Generates a Root CA + CA-signed Leaf cert, keys & fullchain.pem.',
    presetsLabel: 'Quick Presets',
    presets: {
      localhost: { name: 'Localhost Dev', sub: 'localhost + 127.0.0.1 + ::1' },
      'lan-wildcard': { name: 'LAN Wildcard', sub: '*.dev.local + LAN IPs' },
      'mtls-client': { name: 'mTLS Client Auth', sub: 'Root CA + clientAuth Leaf' },
      'root-ca-api': { name: 'Root CA + API Server', sub: 'Dev CA + api.local.dev' },
    },
    configEyebrow: 'Leaf / Subject Parameters',
    configTitle: 'Identity, SANs & X.509 v3 Extensions',
    rootCaEyebrow: 'Issuer Authority',
    rootCaTitle: 'Local Dev Root CA Settings',
    keyAlgorithm: 'Key Algorithm & Signature',
    validityDays: 'Validity (Days)',
    validityHint: 'Apple/Chrome recommend ≤397d for TLS leaf',
    daysSuffix: 'd',
    subjectSection: 'Subject Distinguished Name (DN)',
    cnLabel: 'Common Name (CN)',
    cnPlaceholder: 'localhost or api.local.dev',
    oLabel: 'Organization (O)',
    ouLabel: 'Org Unit (OU)',
    cLabel: 'Country (C)',
    stLabel: 'State / Province (ST)',
    lLabel: 'Locality (L)',
    emailLabel: 'Email (Optional)',
    emailPlaceholder: 'dev@local.test',
    sanLabel: 'Subject Alternative Names (SAN)',
    sanHint: 'One per line or comma-separated (DNS, IPv4, IPv6)',
    sanPlaceholder: 'localhost\n127.0.0.1\n::1\n*.dev.local',
    sanEmpty: 'No SAN entries (browsers require SAN for TLS)',
    sanInvalidWarning: 'invalid SAN entries will be skipped',
    extensionsSection: 'X.509 v3 Extensions',
    basicConstraintsLabel: 'Basic Constraints (2.5.29.19 · critical)',
    isCaToggle: 'Mark as Certificate Authority (CA:TRUE)',
    pathLenLabel: 'Path Length Constraint',
    pathLenNone: 'Unlimited',
    caModeBcNote: 'Leaf is encoded as CA:FALSE (critical); Root CA is encoded as CA:TRUE (critical).',
    keyUsageLabel: 'Key Usage (2.5.29.15 · critical)',
    extKeyUsageLabel: 'Extended Key Usage (2.5.29.37)',
    rootCaCnLabel: 'Root CA Common Name (CN)',
    rootCaOLabel: 'Root CA Organization (O)',
    rootCaAlgLabel: 'Root CA Key Algorithm',
    rootCaDaysLabel: 'Root CA Validity (Days)',
    generateBtnSingle: 'Generate Self-Signed Certificate',
    generateBtnCa: 'Generate Root CA + Signed Leaf',
    generatingBtn: 'Generating via WebCrypto…',
    generatedIn: 'Generated in',
    errorPrefix: 'Generation failed:',
    cryptoUnavailable: 'WebCrypto API (crypto.subtle) is unavailable in this browser context.',
    emailInvalidAscii: 'Email (emailAddress) must contain only printable 7-bit ASCII characters (RFC 5280 IA5String).',
    inspectEyebrow: 'RFC 5280 Cryptographic Inspection',
    inspectTitle: 'Fingerprints, Chain & Extensions',
    inspectBadgeVerified: 'Signature Verified',
    inspectBadgeChainLinked: 'AKI → Root SKI Linked',
    statKeyAlg: 'Leaf Key / Sig',
    statValidity: 'Validity Window',
    statSans: 'SAN Entries',
    statMode: 'X.509 v3 Format',
    statModeSingle: 'Self-Signed',
    statModeChain: 'Root CA + Leaf',
    detailSerial: 'Serial Number (Hex)',
    detailSubject: 'Subject DN',
    detailIssuer: 'Issuer DN',
    detailWindow: 'Not Before → Not After (UTC)',
    detailSha256: 'SHA-256 Fingerprint',
    detailSha1: 'SHA-1 Fingerprint',
    detailSki: 'Subject Key Identifier (SKI)',
    detailAki: 'Authority Key Identifier (AKI)',
    detailExtensions: 'Encoded X.509 v3 Extensions',
    criticalTag: 'CRITICAL',
    rootCaSummaryTitle: 'Issuer Root CA Summary',
    outputsEyebrow: 'PEM Artifacts & DevOps Setup',
    outputsTitle: 'Certificates, Private Keys & Trust Commands',
    tabLeafCertSingle: 'Certificate (.crt)',
    tabLeafCertChain: 'Leaf Cert (.crt)',
    tabLeafKeySingle: 'Private Key (.key)',
    tabLeafKeyChain: 'Leaf Key (.key)',
    tabCaCert: 'Root CA (.crt)',
    tabCaKey: 'Root CA Key (.key)',
    tabFullchain: 'Fullchain (.pem)',
    tabSnippets: 'Trust & OpenSSL',
    downloadLeafCert: 'Download .crt',
    downloadLeafKey: 'Download .key',
    downloadCaCert: 'Root CA .crt',
    downloadCaKey: 'Root CA .key',
    downloadFullchain: 'fullchain.pem',
    revealKey: 'Reveal Key',
    maskKey: 'Mask Key',
    keyMaskNotice: 'Masked on screen for safety — Copy & Download always export the real PKCS#8 key.',
    snippetsIntroSingle: 'Inspect your self-signed certificate with OpenSSL or trust it locally on your OS / Node.js runtime:',
    snippetsIntroCa: 'Verify the CA → Leaf chain with OpenSSL, and trust ONLY rootCA.crt in your OS keychain so every leaf signed by it is trusted automatically:',
    snippetOpenSslInspect: 'Inspect X.509 v3 Extensions & Signature (OpenSSL)',
    snippetOpenSslVerify: 'Verify Leaf Certificate Against Root CA (OpenSSL)',
    snippetOpenSslKeyMatch: 'Verify Private Key Matches Certificate Public Key',
    snippetMacOs: 'macOS System Keychain Trust',
    snippetLinux: 'Linux (Debian / Ubuntu) CA Trust Store',
    snippetWindows: 'Windows Root Certificate Store (Admin PowerShell / CMD)',
    snippetNodeJs: 'Node.js Runtime Trust (NODE_EXTRA_CA_CERTS)',
    emptyOutputPrompt: 'Click Generate to build a real ASN.1 DER X.509 v3 certificate in your browser.',
  },
  'zh-CN': {
    securityNoticeTitle: '100% 浏览器本地 WebCrypto 生成 · 零网络上传',
    securityNoticeBody:
      '所有密钥对、ASN.1 DER 证书结构与数字签名均在浏览器内存中通过 crypto.subtle 完成，绝不离开本地设备。适用于本地 HTTPS 开发、局域网测试与内部 mTLS，请勿替代公网受信任 CA。',
    modeEyebrow: '签发模式与开发预设',
    modeTitle: 'X.509 v3 证书签发架构',
    modeSingle: '单张自签名证书',
    modeSingleDesc: '快速生成单张本地开发 HTTPS 自签名证书与私钥。',
    modeCaChain: '本地开发根 CA + 签发叶子证书',
    modeCaChainDesc: '同时生成 Root CA 与 CA 签发的叶子证书、私钥及 fullchain.pem。',
    presetsLabel: '一键预设',
    presets: {
      localhost: { name: 'Localhost 本地开发', sub: 'localhost + 127.0.0.1 + ::1' },
      'lan-wildcard': { name: '局域网泛域名', sub: '*.dev.local + 内网 IP' },
      'mtls-client': { name: 'mTLS 客户端认证', sub: '根 CA + clientAuth 叶子证书' },
      'root-ca-api': { name: '自定义根 CA + API', sub: '开发根 CA + api.local.dev' },
    },
    configEyebrow: '叶子 / 主题证书配置',
    configTitle: '主题信息、SAN 与 X.509 v3 扩展',
    rootCaEyebrow: '签发机构配置',
    rootCaTitle: '本地开发根 CA 参数',
    keyAlgorithm: '密钥算法与签名套件',
    validityDays: '有效期（天）',
    validityHint: 'macOS / Chrome 建议 TLS 叶子证书 ≤397 天',
    daysSuffix: '天',
    subjectSection: '主题可分辨名称（Subject DN）',
    cnLabel: '通用名 (CN)',
    cnPlaceholder: 'localhost 或 api.local.dev',
    oLabel: '组织 (O)',
    ouLabel: '部门 (OU)',
    cLabel: '国家代码 (C)',
    stLabel: '省 / 州 (ST)',
    lLabel: '城市 (L)',
    emailLabel: '邮箱（可选）',
    emailPlaceholder: 'dev@local.test',
    sanLabel: '主题备用名称（SAN）',
    sanHint: '每行一个或逗号分隔，自动识别 DNS、IPv4 与 IPv6',
    sanPlaceholder: 'localhost\n127.0.0.1\n::1\n*.dev.local',
    sanEmpty: '未填写 SAN（现代浏览器 TLS 校验必须包含 SAN）',
    sanInvalidWarning: '条无效 SAN 将被跳过',
    extensionsSection: 'X.509 v3 扩展字段',
    basicConstraintsLabel: '基本约束 basicConstraints (2.5.29.19 · critical)',
    isCaToggle: '标记为证书颁发机构 (CA:TRUE)',
    pathLenLabel: '路径长度限制 (pathLenConstraint)',
    pathLenNone: '不限制',
    caModeBcNote: '双层模式下：叶子证书自动编码为 CA:FALSE (critical)，根 CA 自动编码为 CA:TRUE (critical)。',
    keyUsageLabel: '密钥用法 keyUsage (2.5.29.15 · critical)',
    extKeyUsageLabel: '增强密钥用法 extKeyUsage (2.5.29.37)',
    rootCaCnLabel: '根 CA 通用名 (CN)',
    rootCaOLabel: '根 CA 组织 (O)',
    rootCaAlgLabel: '根 CA 密钥算法',
    rootCaDaysLabel: '根 CA 有效期（天）',
    generateBtnSingle: '生成自签名证书',
    generateBtnCa: '生成根 CA + 签发叶子证书',
    generatingBtn: '正在调用 WebCrypto 签发…',
    generatedIn: '签发耗时',
    errorPrefix: '生成失败：',
    cryptoUnavailable: '当前浏览器环境不支持 WebCrypto API (crypto.subtle)。',
    emailInvalidAscii: '邮箱地址 (emailAddress) 必须仅包含 7 位可打印 ASCII 字符（RFC 5280 IA5String 规范）。',
    inspectEyebrow: 'RFC 5280 证书密码学检视',
    inspectTitle: '指纹、信任链与扩展摘要',
    inspectBadgeVerified: '本地验签通过',
    inspectBadgeChainLinked: 'AKI → 根 CA SKI 已关联',
    statKeyAlg: '叶子密钥 / 签名',
    statValidity: '有效期窗口',
    statSans: 'SAN 条目',
    statMode: 'X.509 v3 模式',
    statModeSingle: '单证书自签',
    statModeChain: '根 CA + 叶子链',
    detailSerial: '序列号 (Hex)',
    detailSubject: '主题 DN (Subject)',
    detailIssuer: '签发者 DN (Issuer)',
    detailWindow: '生效时间 → 过期时间 (UTC)',
    detailSha256: 'SHA-256 指纹',
    detailSha1: 'SHA-1 指纹',
    detailSki: '主题密钥标识符 (SKI)',
    detailAki: '颁发机构密钥标识符 (AKI)',
    detailExtensions: '已编码的 X.509 v3 扩展',
    criticalTag: 'CRITICAL',
    rootCaSummaryTitle: '签发根 CA 摘要',
    outputsEyebrow: 'PEM 产物与运维命令',
    outputsTitle: '证书、私钥导出与系统信任指令',
    tabLeafCertSingle: '证书 (.crt)',
    tabLeafCertChain: '叶子证书 (.crt)',
    tabLeafKeySingle: '私钥 (.key)',
    tabLeafKeyChain: '叶子私钥 (.key)',
    tabCaCert: '根 CA (.crt)',
    tabCaKey: '根 CA 私钥 (.key)',
    tabFullchain: '完整链 (.pem)',
    tabSnippets: '信任与 OpenSSL',
    downloadLeafCert: '下载 .crt',
    downloadLeafKey: '下载 .key',
    downloadCaCert: '下载根 CA .crt',
    downloadCaKey: '下载根 CA .key',
    downloadFullchain: '下载 fullchain.pem',
    revealKey: '显示私钥',
    maskKey: '隐藏脱敏',
    keyMaskNotice: '屏幕显示已脱敏遮挡 — 点击复制或下载仍会导出完整的 PKCS#8 私钥。',
    snippetsIntroSingle: '使用 OpenSSL 检查 DER 编码与扩展字段，或将该自签名证书安装到本地操作系统 / Node.js 信任库：',
    snippetsIntroCa: '使用 OpenSSL 校验根 CA → 叶子证书链，并只需将 rootCA.crt 导入系统信任库即可自动信任其签发的所有叶子证书：',
    snippetOpenSslInspect: '使用 OpenSSL 解析 X.509 v3 扩展与签名',
    snippetOpenSslVerify: '使用 OpenSSL 验证叶子证书与根 CA 链',
    snippetOpenSslKeyMatch: '校验私钥与证书公钥是否配对',
    snippetMacOs: 'macOS 系统钥匙串添加信任',
    snippetLinux: 'Linux (Debian / Ubuntu) 导入 CA 信任库',
    snippetWindows: 'Windows 根证书存储（管理员 PowerShell / CMD）',
    snippetNodeJs: 'Node.js 运行时额外 CA 信任 (NODE_EXTRA_CA_CERTS)',
    emptyOutputPrompt: '点击「生成」按钮，在浏览器本地构建符合 RFC 5280 标准的 X.509 v3 证书。',
  },
  ja: {
    securityNoticeTitle: '100% ブラウザ内 WebCrypto 生成 · サーバー送信なし',
    securityNoticeBody:
      'すべての鍵ペア・ASN.1 DER 構造・署名はブラウザメモリ上の crypto.subtle で完結し、外部に送信されません。ローカル HTTPS 開発、LAN 検証、社内 mTLS 用途にお使いください。',
    modeEyebrow: '発行モード＆プリセット',
    modeTitle: 'X.509 v3 証明書アーキテクチャ',
    modeSingle: '単体 自己署名証明書',
    modeSingleDesc: '自身の秘密鍵で署名する手軽なローカル開発用 HTTPS 証明書。',
    modeCaChain: 'ローカル開発ルート CA＋署名済みリーフ',
    modeCaChainDesc: 'ルート CA と CA 署名済みリーフ証明書・秘密鍵・fullchain.pem を一括生成。',
    presetsLabel: 'クイックプリセット',
    presets: {
      localhost: { name: 'Localhost 開発', sub: 'localhost + 127.0.0.1 + ::1' },
      'lan-wildcard': { name: 'LAN ワイルドカード', sub: '*.dev.local + LAN IP' },
      'mtls-client': { name: 'mTLS クライアント認証', sub: 'ルート CA + clientAuth' },
      'root-ca-api': { name: 'ルート CA＋API サーバー', sub: '開発 CA + api.local.dev' },
    },
    configEyebrow: 'リーフ／サブジェクト設定',
    configTitle: 'DN・SAN・X.509 v3 拡張フィールド',
    rootCaEyebrow: '発行局設定',
    rootCaTitle: 'ローカル開発ルート CA 設定',
    keyAlgorithm: '鍵アルゴリズム＆署名方式',
    validityDays: '有効日数',
    validityHint: 'macOS / Chrome の TLS リーフは 397 日以下を推奨',
    daysSuffix: '日',
    subjectSection: 'Subject Distinguished Name (DN)',
    cnLabel: 'コモンネーム (CN)',
    cnPlaceholder: 'localhost または api.local.dev',
    oLabel: '組織名 (O)',
    ouLabel: '部門名 (OU)',
    cLabel: '国コード (C)',
    stLabel: '都道府県 / 州 (ST)',
    lLabel: '市区町村 (L)',
    emailLabel: 'メール（任意）',
    emailPlaceholder: 'dev@local.test',
    sanLabel: 'Subject Alternative Names (SAN)',
    sanHint: '改行またはカンマ区切り（DNS・IPv4・IPv6 を自動判定）',
    sanPlaceholder: 'localhost\n127.0.0.1\n::1\n*.dev.local',
    sanEmpty: 'SAN が未入力です（最新ブラウザの TLS では SAN が必須）',
    sanInvalidWarning: '件の無効な SAN はスキップされます',
    extensionsSection: 'X.509 v3 拡張',
    basicConstraintsLabel: 'Basic Constraints (2.5.29.19 · critical)',
    isCaToggle: '認証局としてマーク (CA:TRUE)',
    pathLenLabel: 'パス長制限 (pathLenConstraint)',
    pathLenNone: '制限なし',
    caModeBcNote: 'チェーンモードではリーフが CA:FALSE (critical)、ルート CA が CA:TRUE (critical) に設定されます。',
    keyUsageLabel: 'Key Usage (2.5.29.15 · critical)',
    extKeyUsageLabel: 'Extended Key Usage (2.5.29.37)',
    rootCaCnLabel: 'ルート CA コモンネーム (CN)',
    rootCaOLabel: 'ルート CA 組織名 (O)',
    rootCaAlgLabel: 'ルート CA 鍵アルゴリズム',
    rootCaDaysLabel: 'ルート CA 有効日数',
    generateBtnSingle: '自己署名証明書を生成',
    generateBtnCa: 'ルート CA＋リーフ証明書を生成',
    generatingBtn: 'WebCrypto で生成中…',
    generatedIn: '生成時間',
    errorPrefix: '生成エラー:',
    cryptoUnavailable: 'このブラウザ環境では WebCrypto API (crypto.subtle) を利用できません。',
    emailInvalidAscii: 'メールアドレス (emailAddress) は 7 ビット印刷可能 ASCII 文字のみで入力してください（RFC 5280 IA5String）。',
    inspectEyebrow: 'RFC 5280 暗号検証＆詳細',
    inspectTitle: 'フィンガープリント・チェーン・拡張一覧',
    inspectBadgeVerified: '署名検証済み',
    inspectBadgeChainLinked: 'AKI → ルート SKI 連携済み',
    statKeyAlg: 'リーフ鍵 / 署名',
    statValidity: '有効期間',
    statSans: 'SAN 件数',
    statMode: 'X.509 v3 構成',
    statModeSingle: '単体自己署名',
    statModeChain: 'ルート CA＋リーフ',
    detailSerial: 'シリアル番号 (Hex)',
    detailSubject: 'Subject DN',
    detailIssuer: 'Issuer DN',
    detailWindow: '開始日時 → 失効日時 (UTC)',
    detailSha256: 'SHA-256 フィンガープリント',
    detailSha1: 'SHA-1 フィンガープリント',
    detailSki: 'Subject Key Identifier (SKI)',
    detailAki: 'Authority Key Identifier (AKI)',
    detailExtensions: 'エンコード済み X.509 v3 拡張',
    criticalTag: 'CRITICAL',
    rootCaSummaryTitle: '発行元ルート CA 概要',
    outputsEyebrow: 'PEM 出力＆運用スニペット',
    outputsTitle: '証明書・秘密鍵・OS 信頼登録コマンド',
    tabLeafCertSingle: '証明書 (.crt)',
    tabLeafCertChain: 'リーフ証明書 (.crt)',
    tabLeafKeySingle: '秘密鍵 (.key)',
    tabLeafKeyChain: 'リーフ秘密鍵 (.key)',
    tabCaCert: 'ルート CA (.crt)',
    tabCaKey: 'ルート CA 鍵 (.key)',
    tabFullchain: 'フルチェーン (.pem)',
    tabSnippets: '信頼登録＆OpenSSL',
    downloadLeafCert: '.crt 保存',
    downloadLeafKey: '.key 保存',
    downloadCaCert: 'ルート CA .crt',
    downloadCaKey: 'ルート CA .key',
    downloadFullchain: 'fullchain.pem',
    revealKey: '秘密鍵を表示',
    maskKey: 'マスクする',
    keyMaskNotice: '画面表示をマスク中です — コピーおよび保存では実際の PKCS#8 秘密鍵が出力されます。',
    snippetsIntroSingle: 'OpenSSL で X.509 v3 構造を確認するか、お使いの OS / Node.js 環境に信頼登録できます：',
    snippetsIntroCa: 'OpenSSL で CA → リーフ署名チェーンを検証し、OS ストアには rootCA.crt のみを登録してください：',
    snippetOpenSslInspect: 'X.509 v3 拡張・署名の詳細確認 (OpenSSL)',
    snippetOpenSslVerify: 'ルート CA によるリーフ証明書チェーン検証 (OpenSSL)',
    snippetOpenSslKeyMatch: '秘密鍵と証明書公開鍵の一致確認',
    snippetMacOs: 'macOS キーチェーンへの信頼登録',
    snippetLinux: 'Linux (Debian / Ubuntu) CA ストア登録',
    snippetWindows: 'Windows ルート証明書ストア登録（管理者 PowerShell / CMD）',
    snippetNodeJs: 'Node.js 追加 CA 指定 (NODE_EXTRA_CA_CERTS)',
    emptyOutputPrompt: '「生成」ボタンを押すとブラウザ内で RFC 5280 準拠の X.509 v3 証明書を作成します。',
  },
}

/* -------------------------------------------------------------------------- */
/*  Sub-Components                                                            */
/* -------------------------------------------------------------------------- */

function CheckChip({
  checked,
  onClick,
  label,
  disabled = false,
}: {
  checked: boolean
  onClick: () => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={checked}
      className={cn(
        'inline-flex items-center gap-1.5 border px-2.5 py-1.5 pt-mono text-xs font-medium transition-colors',
        disabled
          ? 'cursor-not-allowed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] opacity-50'
          : checked
            ? 'cursor-pointer border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
            : 'cursor-pointer border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
      )}
    >
      <span
        className={cn(
          'inline-block h-2 w-2 border',
          checked
            ? 'border-[var(--pt-accent-ink)] bg-[var(--pt-accent-ink)]'
            : 'border-[var(--pt-ink-muted)] bg-transparent',
        )}
      />
      <span>{label}</span>
    </button>
  )
}

function DetailRow({
  label,
  value,
  copyValue,
  mono = true,
}: {
  label: string
  value: string
  copyValue?: string
  mono?: boolean
}) {
  return (
    <div className="flex flex-col gap-1 border-b border-[var(--pt-border)] py-2 last:border-b-0">
      <div className="flex items-center justify-between gap-2">
        <span className="pt-label">{label}</span>
        {copyValue && <CopyButton value={copyValue} size="sm" />}
      </div>
      <div
        className={cn(
          'text-xs text-[var(--pt-ink)] break-all',
          mono && 'pt-mono leading-relaxed',
        )}
      >
        {value}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Main Component                                                            */
/* -------------------------------------------------------------------------- */

export function X509SelfSignedCertGenTool() {
  const copy = useLocalizedCopy(COPY)

  const [form, setForm] = useState<CertFormState>(() => PRESET_CONFIGS.localhost)
  const [activePreset, setActivePreset] = useState<PresetId | null>('localhost')
  const [bundle, setBundle] = useState<GeneratedBundle | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<OutputTabId>('leaf-cert')
  const [maskPrivateKeys, setMaskPrivateKeys] = useState(false)

  const didAutoGenerateRef = useRef(false)
  const generationIdRef = useRef(0)

  const parsedSans = useMemo(() => parseSanInput(form.sanText), [form.sanText])
  const invalidSanCount = useMemo(
    () => parsedSans.filter((s) => s.kind === 'invalid').length,
    [parsedSans],
  )
  const validSans = useMemo(
    () => parsedSans.filter((s) => s.kind !== 'invalid'),
    [parsedSans],
  )
  const isEmailNonAscii = useMemo(() => {
    const trimmed = form.subject.email.trim()
    return trimmed.length > 0 && !PRINTABLE_ASCII_RE.test(trimmed)
  }, [form.subject.email])
  const canAssertKeyCertSign = form.mode === 'single' && form.isCaSingle

  const handleGenerate = useCallback(
    async (targetForm: CertFormState) => {
      const requestId = ++generationIdRef.current

      if (typeof window === 'undefined' || !globalThis.crypto?.subtle) {
        setErrorMsg(copy.cryptoUnavailable)
        setIsGenerating(false)
        return
      }

      const trimmedEmail = targetForm.subject.email.trim()
      if (trimmedEmail && !PRINTABLE_ASCII_RE.test(trimmedEmail)) {
        setErrorMsg(copy.emailInvalidAscii)
        setIsGenerating(false)
        return
      }

      setIsGenerating(true)
      setErrorMsg(null)
      const started = performance.now()

      try {
        const sanEntries = parseSanInput(targetForm.sanText)

        if (targetForm.mode === 'single') {
          const leafKeyPair = await generateKeyPairForAlgorithm(targetForm.algorithm)
          const issued = await issueX509Certificate({
            subject: targetForm.subject,
            issuer: targetForm.subject,
            subjectKeyPair: leafKeyPair,
            subjectAlgorithm: targetForm.algorithm,
            signerKeyPair: leafKeyPair,
            signerAlgorithm: targetForm.algorithm,
            issuerSkiBytes: null,
            validityDays: targetForm.validityDays,
            isCa: targetForm.isCaSingle,
            pathLen: targetForm.isCaSingle ? targetForm.singlePathLen : 'none',
            keyUsage: targetForm.isCaSingle
              ? targetForm.keyUsage
              : { ...targetForm.keyUsage, keyCertSign: false },
            extKeyUsage: targetForm.extKeyUsage,
            sanEntries,
          })

          if (requestId !== generationIdRef.current) return
          const elapsedMs = Math.max(1, Math.round(performance.now() - started))
          setBundle({
            mode: 'single',
            leaf: issued.artifact,
            rootCa: null,
            fullchainPem: null,
            elapsedMs,
            chainVerified: issued.artifact.verifiedLocally,
          })
          setActiveTab((prev) =>
            prev === 'ca-cert' || prev === 'ca-key' || prev === 'fullchain'
              ? 'leaf-cert'
              : prev,
          )
        } else {
          // Mode B: Generate Root CA + Signed Leaf Certificate
          const [rootKeyPair, leafKeyPair] = await Promise.all([
            generateKeyPairForAlgorithm(targetForm.rootCa.algorithm),
            generateKeyPairForAlgorithm(targetForm.algorithm),
          ])

          const rootSubject: SubjectFields = {
            cn: targetForm.rootCa.cn.trim() || 'PaneTool Local Dev Root CA',
            o: targetForm.rootCa.o.trim() || targetForm.subject.o.trim() || 'PaneTool Local Labs',
            ou: 'Local Certificate Authority',
            c: targetForm.subject.c,
            st: targetForm.subject.st,
            l: targetForm.subject.l,
            email: '',
          }

          const rootIssued = await issueX509Certificate({
            subject: rootSubject,
            issuer: rootSubject,
            subjectKeyPair: rootKeyPair,
            subjectAlgorithm: targetForm.rootCa.algorithm,
            signerKeyPair: rootKeyPair,
            signerAlgorithm: targetForm.rootCa.algorithm,
            issuerSkiBytes: null,
            validityDays: targetForm.rootCa.validityDays,
            isCa: true,
            pathLen: targetForm.rootCa.pathLen,
            keyUsage: {
              digitalSignature: true,
              keyEncipherment: false,
              keyCertSign: true,
              cRLSign: true,
            },
            extKeyUsage: null,
            sanEntries: [],
          })

          const leafIssued = await issueX509Certificate({
            subject: targetForm.subject,
            issuer: rootSubject,
            subjectKeyPair: leafKeyPair,
            subjectAlgorithm: targetForm.algorithm,
            signerKeyPair: rootKeyPair,
            signerAlgorithm: targetForm.rootCa.algorithm,
            issuerSkiBytes: rootIssued.skiBytes,
            validityDays: targetForm.validityDays,
            isCa: false,
            pathLen: 'none',
            keyUsage: { ...targetForm.keyUsage, keyCertSign: false },
            extKeyUsage: targetForm.extKeyUsage,
            sanEntries,
          })

          if (requestId !== generationIdRef.current) return
          const elapsedMs = Math.max(1, Math.round(performance.now() - started))
          setBundle({
            mode: 'ca-chain',
            leaf: leafIssued.artifact,
            rootCa: rootIssued.artifact,
            fullchainPem: `${leafIssued.artifact.certPem}\n${rootIssued.artifact.certPem}`,
            elapsedMs,
            chainVerified:
              rootIssued.artifact.verifiedLocally &&
              leafIssued.artifact.verifiedLocally &&
              leafIssued.artifact.akiHex === rootIssued.artifact.skiHex,
          })
        }
      } catch (err) {
        if (requestId !== generationIdRef.current) return
        setErrorMsg(err instanceof Error ? err.message : String(err))
      } finally {
        if (requestId === generationIdRef.current) {
          setIsGenerating(false)
        }
      }
    },
    [copy.cryptoUnavailable, copy.emailInvalidAscii],
  )

  // Client-only initial generation so SSR stays 100% pure and deterministic
  useEffect(() => {
    if (didAutoGenerateRef.current) return
    didAutoGenerateRef.current = true
    void handleGenerate(PRESET_CONFIGS.localhost)
  }, [handleGenerate])

  const applyPreset = (presetId: PresetId) => {
    const next = PRESET_CONFIGS[presetId]
    setForm(next)
    setActivePreset(presetId)
    void handleGenerate(next)
  }

  const updateSubject = <K extends keyof SubjectFields>(key: K, value: string) => {
    setActivePreset(null)
    setForm((prev) => ({
      ...prev,
      subject: { ...prev.subject, [key]: value },
    }))
  }

  const toggleKeyUsage = (key: keyof KeyUsageFlags) => {
    setActivePreset(null)
    setForm((prev) => {
      if (key === 'keyCertSign' && !(prev.mode === 'single' && prev.isCaSingle)) {
        return prev
      }
      return {
        ...prev,
        keyUsage: { ...prev.keyUsage, [key]: !prev.keyUsage[key] },
      }
    })
  }

  const toggleExtKeyUsage = (key: keyof ExtKeyUsageFlags) => {
    setActivePreset(null)
    setForm((prev) => ({
      ...prev,
      extKeyUsage: { ...prev.extKeyUsage, [key]: !prev.extKeyUsage[key] },
    }))
  }

  const fileSlug = useMemo(() => slugifyFilename(form.subject.cn, 'localhost'), [form.subject.cn])
  const leafCertFilename = `${fileSlug}.crt`
  const leafKeyFilename = `${fileSlug}.key`
  const caCertFilename = 'rootCA.crt'
  const caKeyFilename = 'rootCA.key'
  const fullchainFilename = 'fullchain.pem'

  const sanStatsSummary = useMemo(() => {
    const src = bundle ? bundle.leaf.sanEntries : validSans
    let dns = 0
    let v4 = 0
    let v6 = 0
    for (const s of src) {
      if (s.kind === 'dns') dns++
      else if (s.kind === 'ipv4') v4++
      else if (s.kind === 'ipv6') v6++
    }
    const parts: string[] = []
    if (dns > 0) parts.push(`${dns} DNS`)
    if (v4 > 0) parts.push(`${v4} IPv4`)
    if (v6 > 0) parts.push(`${v6} IPv6`)
    return {
      count: src.length,
      breakdown: parts.length > 0 ? parts.join(' · ') : 'CN only',
    }
  }, [bundle, validSans])

  const trustTargetFilename = bundle?.mode === 'ca-chain' ? caCertFilename : leafCertFilename

  const devopsSnippets = useMemo(() => {
    const inspectCmd = `openssl x509 -in ${leafCertFilename} -text -noout`
    const verifyCmd = `openssl verify -CAfile ${caCertFilename} ${leafCertFilename}`
    const matchCmd = [
      `openssl x509 -pubkey -noout -in ${leafCertFilename} | openssl sha256`,
      `openssl pkey -pubout -in ${leafKeyFilename} | openssl sha256`,
    ].join('\n')
    const macCmd = `sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain ${trustTargetFilename}`
    const linuxCmd = `sudo cp ${trustTargetFilename} /usr/local/share/ca-certificates/${fileSlug}-dev.crt && sudo update-ca-certificates`
    const winCmd = `certutil -addstore -f "ROOT" ${trustTargetFilename}`
    const nodeCmd = `NODE_EXTRA_CA_CERTS=./${trustTargetFilename} node server.js`
    return {
      inspectCmd,
      verifyCmd,
      matchCmd,
      macCmd,
      linuxCmd,
      winCmd,
      nodeCmd,
    }
  }, [caCertFilename, fileSlug, leafCertFilename, leafKeyFilename, trustTargetFilename])

  const tabs: Array<{ id: OutputTabId; label: string; icon: typeof FileCode2 }> = useMemo(() => {
    const isChain = bundle?.mode === 'ca-chain'
    const list: Array<{ id: OutputTabId; label: string; icon: typeof FileCode2 }> = [
      {
        id: 'leaf-cert',
        label: isChain ? copy.tabLeafCertChain : copy.tabLeafCertSingle,
        icon: FileCode2,
      },
      {
        id: 'leaf-key',
        label: isChain ? copy.tabLeafKeyChain : copy.tabLeafKeySingle,
        icon: FileKey2,
      },
    ]
    if (isChain) {
      list.push(
        { id: 'ca-cert', label: copy.tabCaCert, icon: Shield },
        { id: 'ca-key', label: copy.tabCaKey, icon: KeyRound },
        { id: 'fullchain', label: copy.tabFullchain, icon: Link2 },
      )
    }
    list.push({ id: 'snippets', label: copy.tabSnippets, icon: Terminal })
    return list
  }, [bundle?.mode, copy])

  const activePemData = useMemo(() => {
    if (!bundle) return null
    switch (activeTab) {
      case 'leaf-cert':
        return {
          raw: bundle.leaf.certPem,
          filename: leafCertFilename,
          isPrivateKey: false,
        }
      case 'leaf-key':
        return {
          raw: bundle.leaf.keyPem,
          filename: leafKeyFilename,
          isPrivateKey: true,
        }
      case 'ca-cert':
        return bundle.rootCa
          ? {
              raw: bundle.rootCa.certPem,
              filename: caCertFilename,
              isPrivateKey: false,
            }
          : null
      case 'ca-key':
        return bundle.rootCa
          ? {
              raw: bundle.rootCa.keyPem,
              filename: caKeyFilename,
              isPrivateKey: true,
            }
          : null
      case 'fullchain':
        return bundle.fullchainPem
          ? {
              raw: bundle.fullchainPem,
              filename: fullchainFilename,
              isPrivateKey: false,
            }
          : null
      default:
        return null
    }
  }, [
    activeTab,
    bundle,
    caCertFilename,
    caKeyFilename,
    fullchainFilename,
    leafCertFilename,
    leafKeyFilename,
  ])

  return (
    <div className="space-y-5">
      {/* Local-Dev Security Notice */}
      <div className="flex items-start gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
        <div className="space-y-0.5 text-xs">
          <div className="font-semibold text-[var(--pt-ink)]">{copy.securityNoticeTitle}</div>
          <p className="leading-relaxed text-[var(--pt-ink-muted)]">{copy.securityNoticeBody}</p>
        </div>
      </div>

      {/* Mode Switcher & Quick Presets */}
      <ToolPanel eyebrow={copy.modeEyebrow} title={copy.modeTitle}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setActivePreset(null)
                setForm((prev) => ({ ...prev, mode: 'single' }))
              }}
              className={cn(
                'flex cursor-pointer flex-col items-start gap-1 border p-3.5 text-left transition-colors',
                form.mode === 'single'
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] shadow-sm'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-accent)]',
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Lock className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.modeSingle}
                </span>
                {form.mode === 'single' && <ToolBadge tone="accent">ACTIVE</ToolBadge>}
              </div>
              <span className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                {copy.modeSingleDesc}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActivePreset(null)
                setForm((prev) => ({
                  ...prev,
                  mode: 'ca-chain',
                  keyUsage: { ...prev.keyUsage, keyCertSign: false },
                }))
              }}
              className={cn(
                'flex cursor-pointer flex-col items-start gap-1 border p-3.5 text-left transition-colors',
                form.mode === 'ca-chain'
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] shadow-sm'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-accent)]',
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Link2 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.modeCaChain}
                </span>
                {form.mode === 'ca-chain' && <ToolBadge tone="accent">ACTIVE</ToolBadge>}
              </div>
              <span className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                {copy.modeCaChainDesc}
              </span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 pt-label">
              <Sparkles className="h-3 w-3 text-[var(--pt-accent)]" />
              <span>{copy.presetsLabel}</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {(['localhost', 'lan-wildcard', 'mtls-client', 'root-ca-api'] as const).map(
                (presetId) => {
                  const p = copy.presets[presetId]
                  const isActive = activePreset === presetId
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => applyPreset(presetId)}
                      className={cn(
                        'flex cursor-pointer flex-col items-start gap-0.5 border px-3 py-2 text-left transition-colors',
                        isActive
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                      )}
                    >
                      <span className="text-xs font-semibold">{p.name}</span>
                      <span
                        className={cn(
                          'pt-mono text-[0.75rem]',
                          isActive
                            ? 'text-[var(--pt-accent-ink)] opacity-85'
                            : 'text-[var(--pt-ink-muted)]',
                        )}
                      >
                        {p.sub}
                      </span>
                    </button>
                  )
                },
              )}
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Main Two-Column Studio */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Certificate Configuration */}
        <div className="space-y-5 lg:col-span-5">
          <ToolPanel eyebrow={copy.configEyebrow} title={copy.configTitle}>
            <div className="space-y-4">
              {/* Algorithm & Validity */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ToolField label={copy.keyAlgorithm}>
                  <ToolSelect
                    value={form.algorithm}
                    onChange={(e) => {
                      setActivePreset(null)
                      setForm((prev) => ({
                        ...prev,
                        algorithm: e.target.value as KeyAlgorithmId,
                      }))
                    }}
                  >
                    <option value="ECDSA-P256">{ALGORITHM_META['ECDSA-P256'].label}</option>
                    <option value="ECDSA-P384">{ALGORITHM_META['ECDSA-P384'].label}</option>
                    <option value="RSA-2048">{ALGORITHM_META['RSA-2048'].label}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.validityDays}>
                  <ToolInput
                    type="number"
                    min={1}
                    max={36500}
                    value={form.validityDays}
                    onChange={(e) => {
                      setActivePreset(null)
                      const next = Number.parseInt(e.target.value, 10)
                      setForm((prev) => ({
                        ...prev,
                        validityDays: Number.isNaN(next) ? 1 : next,
                      }))
                    }}
                  />
                </ToolField>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {VALIDITY_PRESETS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setActivePreset(null)
                      setForm((prev) => ({ ...prev, validityDays: d }))
                    }}
                    className={cn(
                      'cursor-pointer border px-2 py-0.5 pt-mono text-xs transition-colors',
                      form.validityDays === d
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {d}
                    {copy.daysSuffix}
                  </button>
                ))}
                <span className="ml-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
                  {copy.validityHint}
                </span>
              </div>

              {/* Subject Distinguished Name */}
              <div className="space-y-3 border-t border-[var(--pt-border)] pt-3.5">
                <div className="pt-label">{copy.subjectSection}</div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.cnLabel}>
                    <ToolInput
                      value={form.subject.cn}
                      placeholder={copy.cnPlaceholder}
                      onChange={(e) => updateSubject('cn', e.target.value)}
                    />
                  </ToolField>
                  <ToolField label={copy.emailLabel}>
                    <ToolInput
                      value={form.subject.email}
                      placeholder={copy.emailPlaceholder}
                      onChange={(e) => updateSubject('email', e.target.value)}
                    />
                    {isEmailNonAscii && (
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--pt-danger)]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{copy.emailInvalidAscii}</span>
                      </div>
                    )}
                  </ToolField>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.oLabel}>
                    <ToolInput
                      value={form.subject.o}
                      onChange={(e) => updateSubject('o', e.target.value)}
                    />
                  </ToolField>
                  <ToolField label={copy.ouLabel}>
                    <ToolInput
                      value={form.subject.ou}
                      onChange={(e) => updateSubject('ou', e.target.value)}
                    />
                  </ToolField>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <ToolField label={copy.cLabel}>
                    <ToolInput
                      maxLength={2}
                      value={form.subject.c}
                      placeholder="US"
                      onChange={(e) => updateSubject('c', e.target.value.toUpperCase())}
                    />
                  </ToolField>
                  <ToolField label={copy.stLabel}>
                    <ToolInput
                      value={form.subject.st}
                      onChange={(e) => updateSubject('st', e.target.value)}
                    />
                  </ToolField>
                  <ToolField label={copy.lLabel}>
                    <ToolInput
                      value={form.subject.l}
                      onChange={(e) => updateSubject('l', e.target.value)}
                    />
                  </ToolField>
                </div>
              </div>

              {/* Subject Alternative Names */}
              <div className="space-y-2 border-t border-[var(--pt-border)] pt-3.5">
                <ToolField label={copy.sanLabel} hint={copy.sanHint}>
                  <ToolTextarea
                    rows={3}
                    value={form.sanText}
                    placeholder={copy.sanPlaceholder}
                    onChange={(e) => {
                      setActivePreset(null)
                      setForm((prev) => ({ ...prev, sanText: e.target.value }))
                    }}
                    className="pt-mono text-xs"
                  />
                </ToolField>

                {parsedSans.length === 0 ? (
                  <div className="text-xs text-[var(--pt-ink-muted)] italic">
                    {copy.sanEmpty}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {parsedSans.map((entry, idx) => (
                      <ToolBadge
                        key={`${entry.kind}-${entry.value}-${idx}`}
                        tone={
                          entry.kind === 'invalid'
                            ? 'danger'
                            : entry.kind === 'dns'
                              ? 'neutral'
                              : 'accent2'
                        }
                      >
                        {entry.kind.toUpperCase()}: {entry.value}
                      </ToolBadge>
                    ))}
                  </div>
                )}

                {invalidSanCount > 0 && (
                  <div className="flex items-center gap-1.5 text-xs text-[var(--pt-danger)]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {invalidSanCount} {copy.sanInvalidWarning}
                    </span>
                  </div>
                )}
              </div>

              {/* X.509 v3 Extensions */}
              <div className="space-y-3 border-t border-[var(--pt-border)] pt-3.5">
                <div className="pt-label">{copy.extensionsSection}</div>

                {/* Basic Constraints */}
                <div className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                  <div className="pt-label">{copy.basicConstraintsLabel}</div>
                  {form.mode === 'single' ? (
                    <div className="space-y-2.5">
                      <ToolToggle
                        checked={form.isCaSingle}
                        onChange={(next) => {
                          setActivePreset(null)
                          setForm((prev) => ({
                            ...prev,
                            isCaSingle: next,
                            keyUsage: next
                              ? { ...prev.keyUsage, keyCertSign: true, cRLSign: true }
                              : { ...prev.keyUsage, keyCertSign: false, cRLSign: false },
                          }))
                        }}
                        label={copy.isCaToggle}
                      />
                      {form.isCaSingle && (
                        <ToolField label={copy.pathLenLabel}>
                          <ToolSelect
                            value={form.singlePathLen}
                            onChange={(e) => {
                              setActivePreset(null)
                              setForm((prev) => ({
                                ...prev,
                                singlePathLen: e.target.value as PathLenOption,
                              }))
                            }}
                          >
                            <option value="none">{copy.pathLenNone}</option>
                            <option value="0">0</option>
                            <option value="1">1</option>
                            <option value="2">2</option>
                          </ToolSelect>
                        </ToolField>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                      {copy.caModeBcNote}
                    </p>
                  )}
                </div>

                {/* Key Usage */}
                <div className="space-y-2">
                  <div className="pt-label">{copy.keyUsageLabel}</div>
                  <div className="flex flex-wrap gap-1.5">
                    <CheckChip
                      checked={form.keyUsage.digitalSignature}
                      onClick={() => toggleKeyUsage('digitalSignature')}
                      label="digitalSignature"
                    />
                    <CheckChip
                      checked={form.keyUsage.keyEncipherment}
                      onClick={() => toggleKeyUsage('keyEncipherment')}
                      label="keyEncipherment"
                    />
                    <CheckChip
                      checked={canAssertKeyCertSign && form.keyUsage.keyCertSign}
                      onClick={() => toggleKeyUsage('keyCertSign')}
                      disabled={!canAssertKeyCertSign}
                      label="keyCertSign"
                    />
                    <CheckChip
                      checked={form.keyUsage.cRLSign}
                      onClick={() => toggleKeyUsage('cRLSign')}
                      label="cRLSign"
                    />
                  </div>
                </div>

                {/* Extended Key Usage */}
                <div className="space-y-2">
                  <div className="pt-label">{copy.extKeyUsageLabel}</div>
                  <div className="flex flex-wrap gap-1.5">
                    <CheckChip
                      checked={form.extKeyUsage.serverAuth}
                      onClick={() => toggleExtKeyUsage('serverAuth')}
                      label="serverAuth"
                    />
                    <CheckChip
                      checked={form.extKeyUsage.clientAuth}
                      onClick={() => toggleExtKeyUsage('clientAuth')}
                      label="clientAuth"
                    />
                    <CheckChip
                      checked={form.extKeyUsage.codeSigning}
                      onClick={() => toggleExtKeyUsage('codeSigning')}
                      label="codeSigning"
                    />
                    <CheckChip
                      checked={form.extKeyUsage.emailProtection}
                      onClick={() => toggleExtKeyUsage('emailProtection')}
                      label="emailProtection"
                    />
                  </div>
                </div>
              </div>
            </div>
          </ToolPanel>

          {/* Root CA Settings (CA Chain Mode) */}
          {form.mode === 'ca-chain' && (
            <ToolPanel eyebrow={copy.rootCaEyebrow} title={copy.rootCaTitle}>
              <div className="space-y-3">
                <ToolField label={copy.rootCaCnLabel}>
                  <ToolInput
                    value={form.rootCa.cn}
                    onChange={(e) => {
                      setActivePreset(null)
                      setForm((prev) => ({
                        ...prev,
                        rootCa: { ...prev.rootCa, cn: e.target.value },
                      }))
                    }}
                  />
                </ToolField>

                <ToolField label={copy.rootCaOLabel}>
                  <ToolInput
                    value={form.rootCa.o}
                    onChange={(e) => {
                      setActivePreset(null)
                      setForm((prev) => ({
                        ...prev,
                        rootCa: { ...prev.rootCa, o: e.target.value },
                      }))
                    }}
                  />
                </ToolField>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <ToolField label={copy.rootCaAlgLabel} className="sm:col-span-2">
                    <ToolSelect
                      value={form.rootCa.algorithm}
                      onChange={(e) => {
                        setActivePreset(null)
                        setForm((prev) => ({
                          ...prev,
                          rootCa: {
                            ...prev.rootCa,
                            algorithm: e.target.value as KeyAlgorithmId,
                          },
                        }))
                      }}
                    >
                      <option value="ECDSA-P256">{ALGORITHM_META['ECDSA-P256'].label}</option>
                      <option value="ECDSA-P384">{ALGORITHM_META['ECDSA-P384'].label}</option>
                      <option value="RSA-2048">{ALGORITHM_META['RSA-2048'].label}</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.pathLenLabel}>
                    <ToolSelect
                      value={form.rootCa.pathLen}
                      onChange={(e) => {
                        setActivePreset(null)
                        setForm((prev) => ({
                          ...prev,
                          rootCa: {
                            ...prev.rootCa,
                            pathLen: e.target.value as PathLenOption,
                          },
                        }))
                      }}
                    >
                      <option value="0">0</option>
                      <option value="1">1</option>
                      <option value="2">2</option>
                      <option value="none">{copy.pathLenNone}</option>
                    </ToolSelect>
                  </ToolField>
                </div>

                <ToolField label={copy.rootCaDaysLabel}>
                  <ToolInput
                    type="number"
                    min={1}
                    max={36500}
                    value={form.rootCa.validityDays}
                    onChange={(e) => {
                      setActivePreset(null)
                      const next = Number.parseInt(e.target.value, 10)
                      setForm((prev) => ({
                        ...prev,
                        rootCa: {
                          ...prev.rootCa,
                          validityDays: Number.isNaN(next) ? 3650 : next,
                        },
                      }))
                    }}
                  />
                </ToolField>
              </div>
            </ToolPanel>
          )}

          {/* Primary Generate Button */}
          <div className="space-y-2">
            <ToolButton
              variant="primary"
              className="w-full py-3 text-sm font-bold"
              disabled={isGenerating}
              onClick={() => void handleGenerate(form)}
            >
              <RefreshCw className={cn('h-4 w-4', isGenerating && 'animate-spin')} />
              <span>
                {isGenerating
                  ? copy.generatingBtn
                  : form.mode === 'ca-chain'
                    ? copy.generateBtnCa
                    : copy.generateBtnSingle}
              </span>
            </ToolButton>

            {errorMsg && (
              <div className="flex items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] p-3 text-xs text-[var(--pt-danger)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {copy.errorPrefix} {errorMsg}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Inspection, Fingerprints, PEM Tabs & DevOps Snippets */}
        <div className="space-y-5 lg:col-span-7">
          {/* Inspection & Fingerprints */}
          <ToolPanel
            eyebrow={copy.inspectEyebrow}
            title={copy.inspectTitle}
            actions={
              bundle && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {bundle.chainVerified && (
                    <ToolBadge tone="success">
                      <CheckCircle2 className="h-3 w-3" />
                      {bundle.mode === 'ca-chain'
                        ? copy.inspectBadgeChainLinked
                        : copy.inspectBadgeVerified}
                    </ToolBadge>
                  )}
                  <ToolBadge tone="neutral">
                    {copy.generatedIn} {bundle.elapsedMs}ms
                  </ToolBadge>
                </div>
              )
            }
          >
            {bundle ? (
              <div className="space-y-4">
                {/* Key StatTiles */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <StatTile
                    label={copy.statKeyAlg}
                    value={ALGORITHM_META[bundle.leaf.algorithm].shortLabel}
                    sub={bundle.leaf.signatureLabel}
                  />
                  <StatTile
                    label={copy.statValidity}
                    value={`${bundle.leaf.validityDays}${copy.daysSuffix}`}
                    sub={bundle.leaf.notAfterIso.slice(0, 10)}
                  />
                  <StatTile
                    label={copy.statSans}
                    value={sanStatsSummary.count}
                    sub={sanStatsSummary.breakdown}
                  />
                  <StatTile
                    label={copy.statMode}
                    value={
                      bundle.mode === 'ca-chain' ? copy.statModeChain : copy.statModeSingle
                    }
                    sub={`${bundle.leaf.derByteLength} B DER`}
                  />
                </div>

                {/* Structured Metadata & Fingerprints */}
                <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-1.5">
                  <DetailRow
                    label={copy.detailSerial}
                    value={bundle.leaf.serialHex}
                    copyValue={bundle.leaf.serialHex}
                  />
                  <DetailRow
                    label={copy.detailSubject}
                    value={bundle.leaf.subjectDn}
                    copyValue={bundle.leaf.subjectDn}
                  />
                  <DetailRow
                    label={copy.detailIssuer}
                    value={bundle.leaf.issuerDn}
                    copyValue={bundle.leaf.issuerDn}
                  />
                  <DetailRow
                    label={copy.detailWindow}
                    value={`${bundle.leaf.notBeforeIso}  →  ${bundle.leaf.notAfterIso}`}
                  />
                  <DetailRow
                    label={copy.detailSha256}
                    value={bundle.leaf.sha256Fingerprint}
                    copyValue={bundle.leaf.sha256Fingerprint}
                  />
                  <DetailRow
                    label={copy.detailSha1}
                    value={bundle.leaf.sha1Fingerprint}
                    copyValue={bundle.leaf.sha1Fingerprint}
                  />
                  <DetailRow
                    label={copy.detailSki}
                    value={bundle.leaf.skiHex}
                    copyValue={bundle.leaf.skiHex}
                  />
                  <DetailRow
                    label={copy.detailAki}
                    value={bundle.leaf.akiHex}
                    copyValue={bundle.leaf.akiHex}
                  />
                </div>

                {/* Extensions Summary Badges */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 pt-label">
                    <Fingerprint className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                    <span>{copy.detailExtensions}</span>
                  </div>
                  <div className="space-y-1.5">
                    {bundle.leaf.extensions.map((ext) => (
                      <div
                        key={ext.oid}
                        className="flex flex-wrap items-baseline justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                            {ext.name}
                          </span>
                          <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                            ({ext.oid})
                          </span>
                          {ext.critical && (
                            <ToolBadge tone="accent2">{copy.criticalTag}</ToolBadge>
                          )}
                        </div>
                        <span className="pt-mono text-xs text-[var(--pt-ink-muted)] break-all">
                          {ext.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Root CA Mini Summary in Chain Mode */}
                {bundle.rootCa && (
                  <div className="space-y-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 pt-label">
                        <Shield className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                        {copy.rootCaSummaryTitle}
                      </span>
                      <ToolBadge tone="accent">
                        {ALGORITHM_META[bundle.rootCa.algorithm].shortLabel} ·{' '}
                        {bundle.rootCa.validityDays}
                        {copy.daysSuffix}
                      </ToolBadge>
                    </div>
                    <div className="pt-mono text-xs text-[var(--pt-ink)]">
                      {bundle.rootCa.subjectDn}
                    </div>
                    <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] break-all">
                      SHA-256: {bundle.rootCa.sha256Fingerprint}
                    </div>
                    <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] break-all">
                      SKI: {bundle.rootCa.skiHex}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="border border-dashed border-[var(--pt-border)] px-4 py-10 text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.emptyOutputPrompt}
              </div>
            )}
          </ToolPanel>

          {/* PEM Artifacts & Trust / OpenSSL Snippets */}
          <ToolPanel eyebrow={copy.outputsEyebrow} title={copy.outputsTitle}>
            <div className="space-y-4">
              {/* Quick Download Bar */}
              {bundle && (
                <div className="flex flex-wrap items-center gap-2 border-b border-[var(--pt-border)] pb-3">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadTextFile(leafCertFilename, bundle.leaf.certPem)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.downloadLeafCert}</span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadTextFile(leafKeyFilename, bundle.leaf.keyPem)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.downloadLeafKey}</span>
                  </ToolButton>
                  {bundle.rootCa && (
                    <>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => downloadTextFile(caCertFilename, bundle.rootCa!.certPem)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadCaCert}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => downloadTextFile(caKeyFilename, bundle.rootCa!.keyPem)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadCaKey}</span>
                      </ToolButton>
                    </>
                  )}
                  {bundle.fullchainPem && (
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() => downloadTextFile(fullchainFilename, bundle.fullchainPem!)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadFullchain}</span>
                    </ToolButton>
                  )}
                </div>
              )}

              {/* Output Tabs */}
              <div className="flex flex-wrap gap-1.5" role="tablist">
                {tabs.map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                        isActive
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Active Tab Content */}
              {activeTab === 'snippets' ? (
                <div className="space-y-3.5">
                  <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                    {bundle?.mode === 'ca-chain'
                      ? copy.snippetsIntroCa
                      : copy.snippetsIntroSingle}
                  </p>

                  <ToolField label={copy.snippetOpenSslInspect}>
                    <CodeOutput value={devopsSnippets.inspectCmd} />
                  </ToolField>

                  {bundle?.mode === 'ca-chain' && (
                    <ToolField label={copy.snippetOpenSslVerify}>
                      <CodeOutput value={devopsSnippets.verifyCmd} />
                    </ToolField>
                  )}

                  <ToolField label={copy.snippetOpenSslKeyMatch}>
                    <CodeOutput value={devopsSnippets.matchCmd} />
                  </ToolField>

                  <ToolField label={copy.snippetMacOs}>
                    <CodeOutput value={devopsSnippets.macCmd} />
                  </ToolField>

                  <ToolField label={copy.snippetLinux}>
                    <CodeOutput value={devopsSnippets.linuxCmd} />
                  </ToolField>

                  <ToolField label={copy.snippetWindows}>
                    <CodeOutput value={devopsSnippets.winCmd} />
                  </ToolField>

                  <ToolField label={copy.snippetNodeJs}>
                    <CodeOutput value={devopsSnippets.nodeCmd} />
                  </ToolField>
                </div>
              ) : activePemData ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="pt-mono text-xs font-semibold text-[var(--pt-ink-muted)]">
                      {activePemData.filename}
                    </span>
                    <div className="flex items-center gap-2">
                      {activePemData.isPrivateKey && (
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => setMaskPrivateKeys((v) => !v)}
                        >
                          {maskPrivateKeys ? (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              <span>{copy.revealKey}</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              <span>{copy.maskKey}</span>
                            </>
                          )}
                        </ToolButton>
                      )}
                      <CopyButton value={activePemData.raw} size="sm" />
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => downloadTextFile(activePemData.filename, activePemData.raw)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{activePemData.filename}</span>
                      </ToolButton>
                    </div>
                  </div>

                  {activePemData.isPrivateKey && maskPrivateKeys && (
                    <div className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.keyMaskNotice}
                    </div>
                  )}

                  <CodeOutput
                    value={
                      activePemData.isPrivateKey && maskPrivateKeys
                        ? maskPrivateKeyPem(activePemData.raw)
                        : activePemData.raw
                    }
                    copyable={false}
                    className="max-h-96 overflow-y-auto"
                  />
                </div>
              ) : (
                <div className="border border-dashed border-[var(--pt-border)] px-4 py-8 text-center text-xs text-[var(--pt-ink-muted)]">
                  {copy.emptyOutputPrompt}
                </div>
              )}
            </div>
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
