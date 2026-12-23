import {
  CheckCircle2,
  KeyRound,
  ShieldAlert,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const PACKET_TAGS: Record<number, string> = {
  1: 'Public-Key Encrypted Session Key (PKESK)',
  2: 'Signature',
  3: 'Symmetric-Key Encrypted Session Key (SKESK)',
  4: 'One-Pass Signature',
  5: 'Secret Key',
  6: 'Public Key',
  7: 'Secret Subkey',
  8: 'Compressed Data',
  9: 'Symmetrically Encrypted Data',
  10: 'Marker Packet',
  11: 'Literal Data',
  12: 'Trust Packet',
  13: 'User ID',
  14: 'Public Subkey',
  17: 'User Attribute',
  18: 'Sym. Encrypted & Integrity Protected Data (SEIPD)',
  19: 'Modification Detection Code (MDC)',
  20: 'AEAD Encrypted Data (RFC 9580)',
}

const PUB_ALGOS: Record<number, string> = {
  1: 'RSA (Encrypt or Sign)',
  2: 'RSA Encrypt-Only',
  3: 'RSA Sign-Only',
  16: 'Elgamal',
  17: 'DSA',
  18: 'ECDH',
  19: 'ECDSA',
  22: 'EdDSA (Legacy)',
  25: 'X25519',
  26: 'X448',
  27: 'Ed25519',
  28: 'Ed448',
}

const HASH_ALGOS: Record<number, string> = {
  1: 'MD5',
  2: 'SHA-1',
  3: 'RIPEMD-160',
  8: 'SHA-256',
  9: 'SHA-384',
  10: 'SHA-512',
  11: 'SHA-224',
  12: 'SHA3-256',
  14: 'SHA3-512',
}

const SIG_TYPES: Record<number, string> = {
  0x00: 'Binary Document (0x00)',
  0x01: 'Canonical Text Document (0x01)',
  0x02: 'Standalone Signature (0x02)',
  0x10: 'Generic Certification (0x10)',
  0x11: 'Persona Certification (0x11)',
  0x12: 'Casual Certification (0x12)',
  0x13: 'Positive Certification (0x13)',
  0x18: 'Subkey Binding (0x18)',
  0x19: 'Primary Key Binding (0x19)',
  0x1f: 'Direct Key Signature (0x1F)',
  0x20: 'Key Revocation (0x20)',
  0x28: 'Subkey Revocation (0x28)',
  0x30: 'Certification Revocation (0x30)',
}

const CURVE_OIDS: Record<string, string> = {
  '2b06010401da470f01': 'Ed25519 (1.3.6.1.4.1.11591.15.1)',
  '2b060104019755010501': 'Curve25519 (1.3.6.1.4.1.3029.1.5.1)',
  '2a8648ce3d030107': 'NIST P-256',
  '2b81040022': 'NIST P-384',
  '2b81040023': 'NIST P-521',
  '2b8104000a': 'secp256k1',
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '')
  const bin = atob(clean)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** RFC 4880 Section 6.1 CRC-24 checksum */
function computeCrc24(data: Uint8Array): number {
  let crc = 0xb704ce
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i] << 16
    for (let j = 0; j < 8; j++) {
      crc <<= 1
      if (crc & 0x1000000) crc ^= 0x1864cfb
    }
  }
  return crc & 0xffffff
}

function encodeCrc24Armor(crc: number): string {
  const b = new Uint8Array([(crc >> 16) & 0xff, (crc >> 8) & 0xff, crc & 0xff])
  return '=' + bytesToBase64(b)
}

function wrapArmor(label: string, payload: Uint8Array, headers: Record<string, string> = {}): string {
  const b64 = bytesToBase64(payload)
  const lines = b64.match(/.{1,64}/g) ?? []
  const hdrLines = Object.entries(headers).map(([k, v]) => `${k}: ${v}`)
  const crcStr = encodeCrc24Armor(computeCrc24(payload))
  return [
    `-----BEGIN ${label}-----`,
    ...hdrLines,
    '',
    ...lines,
    crcStr,
    `-----END ${label}-----`,
  ].join('\n')
}

function makeNewPacket(tag: number, body: Uint8Array): Uint8Array {
  const len = body.length
  let header: number[]
  if (len < 192) {
    header = [0xc0 | tag, len]
  } else if (len < 8384) {
    const adj = len - 192
    header = [0xc0 | tag, ((adj >> 8) & 0xff) + 192, adj & 0xff]
  } else {
    header = [0xc0 | tag, 255, (len >>> 24) & 0xff, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff]
  }
  const out = new Uint8Array(header.length + body.length)
  out.set(header, 0)
  out.set(body, header.length)
  return out
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0)
  const out = new Uint8Array(total)
  let off = 0
  for (const p of parts) {
    out.set(p, off)
    off += p.length
  }
  return out
}

function u32be(v: number): number[] {
  return [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]
}

function buildSamplePublicKeyArmor(): string {
  // Valid RFC 4880 v4 EdDSA (Legacy) Public Key + User ID + Positive Certification Signature
  const created = 1767225600 // 2026-01-01 00:00:00 UTC
  const edOid = [0x09, 0x2b, 0x06, 0x01, 0x04, 0x01, 0xda, 0x47, 0x0f, 0x01]
  // MPI for Ed25519 point: 263 bits (0x01, 0x07), prefix 0x40 + 32 bytes
  const pubPoint = new Uint8Array(32)
  for (let i = 0; i < 32; i++) pubPoint[i] = (i * 19 + 0x3b) & 0xff
  const pubKeyBody = new Uint8Array([4, ...u32be(created), 22, ...edOid, 0x01, 0x07, 0x40, ...pubPoint])

  const uidBytes = new TextEncoder().encode('PaneTool Security Lab <security@panetool.com>')

  // Build hashed subpackets: creation time (2), key flags (27: Certify + Sign = 0x03), expiration (9: 2 years)
  const subCreation = new Uint8Array([5, 2, ...u32be(created)])
  const subFlags = new Uint8Array([2, 27, 0x03])
  const subExpire = new Uint8Array([5, 9, ...u32be(63072000)])
  const hashedSubs = concatBytes([subCreation, subFlags, subExpire])
  const unhashedSubs = new Uint8Array([9, 16, 0x91, 0xa2, 0xb3, 0xc4, 0xd5, 0xe6, 0xf7, 0x08])
  const sigBody = concatBytes([
    new Uint8Array([4, 0x13, 22, 8]), // v4, Positive Cert, EdDSA, SHA-256
    new Uint8Array([(hashedSubs.length >> 8) & 0xff, hashedSubs.length & 0xff]),
    hashedSubs,
    new Uint8Array([(unhashedSubs.length >> 8) & 0xff, unhashedSubs.length & 0xff]),
    unhashedSubs,
    new Uint8Array([0xab, 0xcd, 0x01, 0x00, ...new Uint8Array(32).fill(0x42), 0x01, 0x00, ...new Uint8Array(32).fill(0x24)]),
  ])

  const raw = concatBytes([
    makeNewPacket(6, pubKeyBody),
    makeNewPacket(13, uidBytes),
    makeNewPacket(2, sigBody),
  ])
  return wrapArmor('PGP PUBLIC KEY BLOCK', raw, {
    Comment: 'Generated sample Ed25519 OpenPGP block for local inspection',
  })
}

function buildSampleSignatureArmor(): string {
  const created = 1775001600 // 2026-04-01 UTC
  const subCreation = new Uint8Array([5, 2, ...u32be(created)])
  const subIssuerFp = new Uint8Array([22, 33, 4, ...new Uint8Array(20).map((_, i) => (i * 11 + 0x5a) & 0xff)])
  const hashedSubs = concatBytes([subCreation, subIssuerFp])
  const sigBody = concatBytes([
    new Uint8Array([4, 0x00, 1, 8]), // v4, Binary Doc, RSA, SHA-256
    new Uint8Array([(hashedSubs.length >> 8) & 0xff, hashedSubs.length & 0xff]),
    hashedSubs,
    new Uint8Array([0, 0]),
    new Uint8Array([0x7f, 0x12, 0x08, 0x00, ...new Uint8Array(64).fill(0x9a)]),
  ])
  return wrapArmor('PGP SIGNATURE', makeNewPacket(2, sigBody), {
    Version: 'OpenPGP RFC 4880 Sample',
  })
}

function buildSampleEncryptedArmor(): string {
  // PKESK (Tag 1) + SEIPD (Tag 18)
  const pkeskBody = new Uint8Array([
    3, // v3
    0x12, 0x34, 0x56, 0x78, 0x9a, 0xbc, 0xde, 0xf0, // Recipient Key ID
    1, // RSA
    0x01, 0x00, ...new Uint8Array(32).fill(0x55),
  ])
  const seipdBody = new Uint8Array([1, ...new Uint8Array(48).map((_, i) => (i * 7 + 0x13) & 0xff)])
  const raw = concatBytes([makeNewPacket(1, pkeskBody), makeNewPacket(18, seipdBody)])
  return wrapArmor('PGP MESSAGE', raw, { Comment: 'Encrypted Session Sample' })
}

interface ParsedPacket {
  index: number
  tag: number
  tagName: string
  format: 'new' | 'old'
  offset: number
  headerLen: number
  bodyLen: number
  fields: Array<{ label: string; value: string }>
  fingerprint?: string
  keyId?: string
  userId?: string
}

interface ParsedArmorResult {
  armorType: string
  armorHeaders: Array<{ key: string; value: string }>
  crcFound?: string
  crcExpected: string
  crcValid: boolean | null
  totalBytes: number
  packets: ParsedPacket[]
  primaryFingerprint?: string
  primaryKeyId?: string
  userIds: string[]
}

function readU32(bytes: Uint8Array, off: number): number {
  return (
    ((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3]) >>> 0
  )
}

function formatUtc(unixSec: number): string {
  try {
    return new Date(unixSec * 1000).toISOString().replace('T', ' ').replace('.000Z', ' UTC')
  } catch {
    return String(unixSec)
  }
}

function parseSubpackets(bytes: Uint8Array, start: number, len: number): Array<{ label: string; value: string }> {
  const out: Array<{ label: string; value: string }> = []
  let pos = start
  const end = Math.min(bytes.length, start + len)
  while (pos < end) {
    let subLen = bytes[pos++]
    if (subLen >= 192 && subLen < 255) {
      if (pos >= end) break
      subLen = ((subLen - 192) << 8) + bytes[pos++] + 192
    } else if (subLen === 255) {
      if (pos + 4 > end) break
      subLen = readU32(bytes, pos)
      pos += 4
    }
    if (subLen <= 0 || pos + subLen > end) break
    const subType = bytes[pos] & 0x7f
    const data = bytes.subarray(pos + 1, pos + subLen)
    pos += subLen

    if (subType === 2 && data.length >= 4) {
      out.push({ label: 'Signature Created', value: formatUtc(readU32(data, 0)) })
    } else if (subType === 9 && data.length >= 4) {
      const secs = readU32(data, 0)
      out.push({
        label: 'Key Expiration',
        value: secs === 0 ? 'Never' : `+${Math.round(secs / 86400)} days (${secs}s)`,
      })
    } else if (subType === 16 && data.length >= 8) {
      out.push({ label: 'Issuer Key ID', value: bytesToHex(data.subarray(0, 8)) })
    } else if (subType === 27 && data.length >= 1) {
      const f = data[0]
      const flags: string[] = []
      if (f & 0x01) flags.push('Certify')
      if (f & 0x02) flags.push('Sign')
      if (f & 0x04) flags.push('Encrypt Comms')
      if (f & 0x08) flags.push('Encrypt Storage')
      if (f & 0x20) flags.push('Authenticate')
      out.push({ label: 'Key Flags', value: flags.length ? flags.join(', ') : `0x${f.toString(16)}` })
    } else if (subType === 33 && data.length >= 21) {
      out.push({ label: 'Issuer Fingerprint', value: bytesToHex(data.subarray(1)) })
    }
  }
  return out
}

async function computeV4Fingerprint(body: Uint8Array): Promise<{ fingerprint: string; keyId: string }> {
  const material = new Uint8Array(3 + body.length)
  material[0] = 0x99
  material[1] = (body.length >> 8) & 0xff
  material[2] = body.length & 0xff
  material.set(body, 3)
  const digest = await crypto.subtle.digest('SHA-1', material)
  const hex = bytesToHex(new Uint8Array(digest))
  return { fingerprint: hex, keyId: hex.slice(-16) }
}

async function parseOpenPgpInput(rawInput: string): Promise<ParsedArmorResult> {
  const trimmed = rawInput.trim()
  if (!trimmed) throw new Error('Empty input')

  let armorType = 'Raw Binary OpenPGP'
  const armorHeaders: Array<{ key: string; value: string }> = []
  let crcFound: string | undefined
  let bytes: Uint8Array

  const normalizedInput = trimmed.replace(/\r\n/g, '\n')
  const armorMatch = normalizedInput.match(
    /(?:^|\n)[ \t]*-----BEGIN (PGP [A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/,
  )

  if (armorMatch) {
    armorType = armorMatch[1].trim()
    const inner = armorMatch[2]
    const lines = inner.split('\n')

    let idx = 0
    // Skip leading empty line immediately after BEGIN
    while (idx < lines.length && lines[idx].trim() === '') idx++
    // Read RFC 4880 Armor Header lines until blank line
    while (idx < lines.length && lines[idx].includes(':') && !lines[idx].startsWith('=')) {
      const colon = lines[idx].indexOf(':')
      armorHeaders.push({
        key: lines[idx].slice(0, colon).trim(),
        value: lines[idx].slice(colon + 1).trim(),
      })
      idx++
    }
    const b64Parts: string[] = []
    for (; idx < lines.length; idx++) {
      const l = lines[idx].trim()
      if (!l) continue
      if (l.startsWith('=') && l.length === 5) {
        crcFound = l
        break
      }
      b64Parts.push(l)
    }
    bytes = base64ToBytes(b64Parts.join(''))
  } else {
    // Try raw base64 or hex
    const cleanHex = trimmed.replace(/\s+/g, '')
    if (/^[0-9a-fA-F]+$/.test(cleanHex) && cleanHex.length % 2 === 0) {
      bytes = new Uint8Array(cleanHex.length / 2)
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = Number.parseInt(cleanHex.slice(i * 2, i * 2 + 2), 16)
      }
    } else {
      bytes = base64ToBytes(trimmed)
    }
  }

  const crcExpected = encodeCrc24Armor(computeCrc24(bytes))
  const crcValid = crcFound ? crcFound === crcExpected : null

  const packets: ParsedPacket[] = []
  const userIds: string[] = []
  let primaryFingerprint: string | undefined
  let primaryKeyId: string | undefined

  let pos = 0
  let pktIdx = 0
  while (pos < bytes.length) {
    const start = pos
    const first = bytes[pos++]
    if ((first & 0x80) === 0) {
      throw new Error(`Invalid OpenPGP packet tag byte 0x${first.toString(16)} at offset ${start}.`)
    }
    const isNew = (first & 0x40) !== 0
    let tag: number
    let headerLen = 0
    let body: Uint8Array

    if (isNew) {
      tag = first & 0x3f
      if (pos >= bytes.length) break
      const l1 = bytes[pos++]
      if (l1 < 192) {
        headerLen = pos - start
        const bodyLen = l1
        body = bytes.subarray(pos, Math.min(bytes.length, pos + bodyLen))
        pos += body.length
      } else if (l1 < 224) {
        if (pos >= bytes.length) break
        const bodyLen = ((l1 - 192) << 8) + bytes[pos++] + 192
        headerLen = pos - start
        body = bytes.subarray(pos, Math.min(bytes.length, pos + bodyLen))
        pos += body.length
      } else if (l1 === 255) {
        if (pos + 4 > bytes.length) break
        const bodyLen = readU32(bytes, pos)
        pos += 4
        headerLen = pos - start
        body = bytes.subarray(pos, Math.min(bytes.length, pos + bodyLen))
        pos += body.length
      } else {
        // RFC 4880 §4.2.2.4: Partial Body Length (224..254) followed by continuation
        // partial chunks and a terminating fixed-length chunk
        headerLen = pos - start
        const chunks: Uint8Array[] = []
        let lenByte = l1
        while (true) {
          if (lenByte >= 224 && lenByte <= 254) {
            const chunkLen = 1 << (lenByte & 0x1f)
            const chunk = bytes.subarray(pos, Math.min(bytes.length, pos + chunkLen))
            chunks.push(chunk)
            pos += chunk.length
            if (pos >= bytes.length) break
            lenByte = bytes[pos++]
          } else {
            let finalLen = 0
            if (lenByte < 192) {
              finalLen = lenByte
            } else if (lenByte < 224) {
              if (pos >= bytes.length) break
              finalLen = ((lenByte - 192) << 8) + bytes[pos++] + 192
            } else if (lenByte === 255) {
              if (pos + 4 > bytes.length) break
              finalLen = readU32(bytes, pos)
              pos += 4
            }
            const finalChunk = bytes.subarray(pos, Math.min(bytes.length, pos + finalLen))
            chunks.push(finalChunk)
            pos += finalChunk.length
            break
          }
        }
        body = concatBytes(chunks)
      }
    } else {
      tag = (first >> 2) & 0x0f
      const lenType = first & 0x03
      let bodyLen = 0
      if (lenType === 0) {
        if (pos >= bytes.length) break
        bodyLen = bytes[pos++]
      } else if (lenType === 1) {
        if (pos + 2 > bytes.length) break
        bodyLen = (bytes[pos] << 8) | bytes[pos + 1]
        pos += 2
      } else if (lenType === 2) {
        if (pos + 4 > bytes.length) break
        bodyLen = readU32(bytes, pos)
        pos += 4
      } else {
        bodyLen = bytes.length - pos
      }
      headerLen = pos - start
      body = bytes.subarray(pos, Math.min(bytes.length, pos + bodyLen))
      pos += body.length
    }

    const fields: Array<{ label: string; value: string }> = []
    let fingerprint: string | undefined
    let keyId: string | undefined
    let userId: string | undefined

    if ((tag === 6 || tag === 14 || tag === 5 || tag === 7) && body.length >= 6) {
      const version = body[0]
      const created = readU32(body, 1)
      const algo = body[5]
      fields.push({ label: 'Packet Version', value: `v${version}` })
      fields.push({ label: 'Created', value: formatUtc(created) })
      fields.push({ label: 'Algorithm', value: PUB_ALGOS[algo] ?? `Algo #${algo}` })

      if (algo === 1 || algo === 2 || algo === 3) {
        if (body.length >= 8) {
          const bits = (body[6] << 8) | body[7]
          fields.push({ label: 'RSA Modulus', value: `${bits} bits` })
        }
      } else if ((algo === 18 || algo === 19 || algo === 22) && body.length > 7) {
        const oidLen = body[6]
        const oidHex = bytesToHex(body.subarray(7, 7 + oidLen)).toLowerCase()
        fields.push({ label: 'Curve OID', value: CURVE_OIDS[oidHex] ?? `0x${oidHex}` })
      }

      if (version === 4 && (tag === 6 || tag === 14)) {
        const fp = await computeV4Fingerprint(body)
        fingerprint = fp.fingerprint
        keyId = fp.keyId
        fields.push({ label: 'Key ID (64-bit)', value: fp.keyId })
        fields.push({ label: 'SHA-1 Fingerprint', value: fp.fingerprint })
        if (tag === 6 && !primaryFingerprint) {
          primaryFingerprint = fp.fingerprint
          primaryKeyId = fp.keyId
        }
      }
    } else if (tag === 13) {
      userId = new TextDecoder().decode(body)
      userIds.push(userId)
      fields.push({ label: 'User ID', value: userId })
    } else if (tag === 2 && body.length >= 6) {
      const version = body[0]
      fields.push({ label: 'Signature Version', value: `v${version}` })
      if (version === 4) {
        const sigType = body[1]
        const pubAlgo = body[2]
        const hashAlgo = body[3]
        fields.push({ label: 'Signature Type', value: SIG_TYPES[sigType] ?? `0x${sigType.toString(16)}` })
        fields.push({ label: 'Public-Key Algo', value: PUB_ALGOS[pubAlgo] ?? `Algo #${pubAlgo}` })
        fields.push({ label: 'Hash Algorithm', value: HASH_ALGOS[hashAlgo] ?? `Hash #${hashAlgo}` })
        const hashedLen = (body[4] << 8) | body[5]
        fields.push(...parseSubpackets(body, 6, hashedLen))
        const unhashedOff = 6 + hashedLen
        if (unhashedOff + 2 <= body.length) {
          const unhashedLen = (body[unhashedOff] << 8) | body[unhashedOff + 1]
          fields.push(...parseSubpackets(body, unhashedOff + 2, unhashedLen))
        }
      }
    } else if (tag === 1 && body.length >= 10) {
      fields.push({ label: 'PKESK Version', value: `v${body[0]}` })
      fields.push({ label: 'Recipient Key ID', value: bytesToHex(body.subarray(1, 9)) })
      fields.push({ label: 'Algorithm', value: PUB_ALGOS[body[9]] ?? `Algo #${body[9]}` })
    } else if (tag === 18 && body.length >= 1) {
      fields.push({ label: 'SEIPD Version', value: `v${body[0]}` })
      fields.push({ label: 'Ciphertext Length', value: `${Math.max(0, body.length - 1)} bytes` })
    } else {
      fields.push({ label: 'Payload Preview', value: `${bytesToHex(body.subarray(0, 16))}${body.length > 16 ? '…' : ''}` })
    }

    packets.push({
      index: pktIdx++,
      tag,
      tagName: PACKET_TAGS[tag] ?? `Packet Tag ${tag}`,
      format: isNew ? 'new' : 'old',
      offset: start,
      headerLen,
      bodyLen: body.length,
      fields,
      fingerprint,
      keyId,
      userId,
    })
  }

  return {
    armorType,
    armorHeaders,
    crcFound,
    crcExpected,
    crcValid,
    totalBytes: bytes.length,
    packets,
    primaryFingerprint,
    primaryKeyId,
    userIds,
  }
}

type SampleKind = 'pubkey' | 'signature' | 'encrypted'

interface CopyBundle {
  samplesTitle: string
  samplesEyebrow: string
  sampleNames: Record<SampleKind, string>
  uploadBtn: string
  inputTitle: string
  inputEyebrow: string
  inputPlaceholder: string
  statArmor: string
  statCrc: string
  statPackets: string
  statKeyId: string
  crcValid: string
  crcInvalid: string
  crcNone: string
  summaryTitle: string
  summaryEyebrow: string
  fingerprintLabel: string
  userIdsLabel: string
  armorHeadersLabel: string
  packetsTitle: string
  packetsEyebrow: string
  copyJson: string
  clearBtn: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    samplesTitle: 'Sample OpenPGP Blocks & File Import',
    samplesEyebrow: 'TEST PUBLIC KEYS, DETACHED SIGNATURES OR ENCRYPTED MESSAGES LOCALLY',
    sampleNames: {
      pubkey: 'Ed25519 Public Key + UID',
      signature: 'Detached RSA Signature',
      encrypted: 'Encrypted PGP Message',
    },
    uploadBtn: 'Load .asc / .gpg File',
    inputTitle: 'ASCII-Armored OpenPGP / GPG Input',
    inputEyebrow: 'RFC 4880 / 9580 PACKET STREAM & CRC-24 VERIFIER · 100% LOCAL',
    inputPlaceholder:
      'Paste -----BEGIN PGP PUBLIC KEY BLOCK-----, PGP SIGNATURE, or PGP MESSAGE...',
    statArmor: 'Armor Type',
    statCrc: 'CRC-24 Checksum',
    statPackets: 'Packets',
    statKeyId: 'Primary Key ID',
    crcValid: 'VALID',
    crcInvalid: 'MISMATCH',
    crcNone: 'Raw Binary',
    summaryTitle: 'Identity & Primary Fingerprint',
    summaryEyebrow: 'COMPUTED LOCALLY VIA WEB CRYPTO SHA-1 (RFC 4880 V4)',
    fingerprintLabel: '40-Char SHA-1 Fingerprint',
    userIdsLabel: 'User IDs',
    armorHeadersLabel: 'Armor Headers',
    packetsTitle: 'Decoded OpenPGP Packet Stream',
    packetsEyebrow: 'TAGS, SUBPACKETS, KEY FLAGS, ISSUER IDs & BYTE OFFSETS',
    copyJson: 'Copy JSON Report',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    samplesTitle: '内置 OpenPGP 示例与本地文件导入',
    samplesEyebrow: '支持 .asc / .gpg / .pgp 公钥、签名与加密消息本地拆解',
    sampleNames: {
      pubkey: 'Ed25519 公钥 + UID 示例',
      signature: 'RSA 分离签名示例',
      encrypted: 'PGP 加密消息包示例',
    },
    uploadBtn: '导入 .asc / .gpg 文件',
    inputTitle: 'ASCII Armor OpenPGP / GPG 输入区',
    inputEyebrow: 'RFC 4880 / 9580 二进制数据包流解析与 CRC-24 校验 · 零上传',
    inputPlaceholder:
      '粘贴 -----BEGIN PGP PUBLIC KEY BLOCK-----、PGP SIGNATURE 或 PGP MESSAGE…',
    statArmor: '封装类型',
    statCrc: 'CRC-24 校验',
    statPackets: '数据包总数',
    statKeyId: '主密钥 Key ID',
    crcValid: '校验通过',
    crcInvalid: '校验失败',
    crcNone: '裸二进制',
    summaryTitle: '身份信息与主密钥指纹',
    summaryEyebrow: '基于 Web Crypto 本地按 RFC 4880 v4 规范计算 40 位指纹',
    fingerprintLabel: '40 位 SHA-1 密钥指纹',
    userIdsLabel: '用户身份 (User ID)',
    armorHeadersLabel: 'Armor 头部字段',
    packetsTitle: 'OpenPGP 数据包逐层解析',
    packetsEyebrow: '完整展示包标签、算法、子包属性、Key Flags 与字节偏移',
    copyJson: '复制 JSON 报告',
    clearBtn: '清空',
  },
  ja: {
    samplesTitle: 'OpenPGP サンプル＆ファイル読込',
    samplesEyebrow: '公開鍵・署名・暗号化メッセージを 100% ブラウザ内でローカル解析',
    sampleNames: {
      pubkey: 'Ed25519 公開鍵 + UID',
      signature: 'RSA 分離署名サンプル',
      encrypted: '暗号化 PGP メッセージ',
    },
    uploadBtn: '.asc / .gpg 読込',
    inputTitle: 'ASCII Armor OpenPGP / GPG 入力',
    inputEyebrow: 'RFC 4880 / 9580 パケットストリーム解析＆CRC-24 検証',
    inputPlaceholder:
      '-----BEGIN PGP PUBLIC KEY BLOCK----- / PGP SIGNATURE / PGP MESSAGE を貼り付け…',
    statArmor: 'Armor 種別',
    statCrc: 'CRC-24 検証',
    statPackets: 'パケット数',
    statKeyId: '主鍵 Key ID',
    crcValid: '正常 (VALID)',
    crcInvalid: '不一致',
    crcNone: '生バイナリ',
    summaryTitle: 'ID 情報＆主鍵フィンガープリント',
    summaryEyebrow: 'Web Crypto SHA-1 により RFC 4880 v4 フィンガープリントをローカル算出',
    fingerprintLabel: '40 桁 SHA-1 フィンガープリント',
    userIdsLabel: 'ユーザー ID',
    armorHeadersLabel: 'Armor ヘッダ',
    packetsTitle: 'デコード済み OpenPGP パケット一覧',
    packetsEyebrow: 'タグ・アルゴリズム・サブパケット・Key Flags・バイトオフセット',
    copyJson: 'JSON レポートコピー',
    clearBtn: 'クリア',
  },
}

export function OpenPgpPacketInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const sampleArmor = useMemo(() => buildSamplePublicKeyArmor(), [])
  const [input, setInput] = useState<string>('')
  const [parsed, setParsed] = useState<ParsedArmorResult | null>(null)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!input.trim()) {
      setParsed(null)
      setError('')
      return
    }
    let cancelled = false
    void parseOpenPgpInput(input)
      .then((res) => {
        if (cancelled) return
        setParsed(res)
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        setParsed(null)
        setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [input])

  const loadSample = (kind: SampleKind) => {
    if (kind === 'pubkey') setInput(buildSamplePublicKeyArmor())
    else if (kind === 'signature') setInput(buildSampleSignatureArmor())
    else setInput(buildSampleEncryptedArmor())
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    const bytes = new Uint8Array(await file.arrayBuffer())
    const text = new TextDecoder().decode(bytes)
    if (text.includes('-----BEGIN PGP')) setInput(text)
    else setInput(bytesToHex(bytes))
  }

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
          {(['pubkey', 'signature', 'encrypted'] as SampleKind[]).map((k) => (
            <ToolButton key={k} variant="secondary" size="sm" onClick={() => loadSample(k)}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.sampleNames[k]}</span>
            </ToolButton>
          ))}
        </div>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            void handleFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </ToolPanel>

      <ToolPanel
        title={copy.inputTitle}
        eyebrow={copy.inputEyebrow}
        actions={
          <ToolButton variant="ghost" size="sm" onClick={() => setInput('')}>
            {copy.clearBtn}
          </ToolButton>
        }
      >
        <ToolTextarea
          rows={8}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={sampleArmor}
          className="pt-mono text-xs"
          spellCheck={false}
        />
        {error && (
          <div className="mt-3 rounded border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            {error}
          </div>
        )}
      </ToolPanel>

      {parsed && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statArmor} value={parsed.armorType.replace(/^PGP /, '')} />
            <StatTile
              label={copy.statCrc}
              value={
                parsed.crcValid === true
                  ? copy.crcValid
                  : parsed.crcValid === false
                    ? copy.crcInvalid
                    : copy.crcNone
              }
              sub={parsed.crcFound ? `${parsed.crcFound} / ${parsed.crcExpected}` : parsed.crcExpected}
            />
            <StatTile
              label={copy.statPackets}
              value={parsed.packets.length}
              sub={`${parsed.totalBytes} bytes`}
            />
            <StatTile
              label={copy.statKeyId}
              value={parsed.primaryKeyId ?? '—'}
            />
          </div>

          {(parsed.primaryFingerprint || parsed.userIds.length > 0 || parsed.armorHeaders.length > 0) && (
            <ToolPanel title={copy.summaryTitle} eyebrow={copy.summaryEyebrow}>
              <div className="space-y-3 text-xs">
                {parsed.primaryFingerprint && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
                    <div>
                      <div className="pt-label flex items-center gap-1.5">
                        <KeyRound className="h-3 w-3 text-[var(--pt-accent)]" />
                        <span>{copy.fingerprintLabel}</span>
                      </div>
                      <div className="pt-mono mt-1 text-sm font-bold tracking-wider text-[var(--pt-ink)]">
                        {parsed.primaryFingerprint.match(/.{1,4}/g)?.join(' ')}
                      </div>
                    </div>
                    <CopyButton value={parsed.primaryFingerprint} />
                  </div>
                )}

                {parsed.userIds.length > 0 && (
                  <div>
                    <div className="pt-label mb-1">{copy.userIdsLabel}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {parsed.userIds.map((uid, i) => (
                        <ToolBadge key={i} tone="accent">
                          {uid}
                        </ToolBadge>
                      ))}
                    </div>
                  </div>
                )}

                {parsed.armorHeaders.length > 0 && (
                  <div>
                    <div className="pt-label mb-1">{copy.armorHeadersLabel}</div>
                    <div className="flex flex-wrap gap-2">
                      {parsed.armorHeaders.map((h, i) => (
                        <ToolBadge key={i} tone="neutral">
                          {h.key}: {h.value}
                        </ToolBadge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ToolPanel>
          )}

          <ToolPanel
            title={copy.packetsTitle}
            eyebrow={copy.packetsEyebrow}
            actions={
              <div className="flex items-center gap-2">
                {parsed.crcValid !== null && (
                  <ToolBadge tone={parsed.crcValid ? 'success' : 'danger'}>
                    {parsed.crcValid ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    CRC-24 {parsed.crcValid ? 'OK' : 'FAIL'}
                  </ToolBadge>
                )}
                <CopyButton value={JSON.stringify(parsed, null, 2)} label={copy.copyJson} />
              </div>
            }
          >
            <div className="space-y-3">
              {parsed.packets.map((pkt) => (
                <div
                  key={pkt.index}
                  className="rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border)]/70 pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ToolBadge tone="accent">
                        <ShieldAlert className="h-3 w-3" />
                        Tag {pkt.tag}
                      </ToolBadge>
                      <span className="text-xs font-bold text-[var(--pt-ink)]">{pkt.tagName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                      <span>@{pkt.offset}</span>
                      <span>·</span>
                      <span>
                        {pkt.headerLen}+{pkt.bodyLen} B ({pkt.format})
                      </span>
                    </div>
                  </div>

                  <dl className="grid gap-2 text-xs sm:grid-cols-2">
                    {pkt.fields.map((f, i) => (
                      <div key={i} className="min-w-0">
                        <dt className="pt-label">{f.label}</dt>
                        <dd className="pt-mono mt-0.5 break-all font-medium text-[var(--pt-ink)]">
                          {f.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
