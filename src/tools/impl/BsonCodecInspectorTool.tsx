import {
  AlertCircle,
  ArrowRight,
  Binary,
  Clock,
  Code2,
  Download,
  FileCode2,
  Fingerprint,
  Layers,
  Sparkles,
  Trash2,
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
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

// ============================================================================
// Types
// ============================================================================

type TabMode = 'encode' | 'decode'
type DecodeInputEncoding = 'auto' | 'hex' | 'base64'
type OutputJsonMode = 'canonical' | 'relaxed' | 'ndjson'
type ByteRole = 'size' | 'type' | 'key' | 'value' | 'eoo'

interface ByteMeta {
  role: ByteRole
  fieldId: string | null
  label: string
}

interface ObjectIdInfo {
  hex: string
  timestampSec: number
  isoDate: string
  randomHex: string
  counterHex: string
  counterNum: number
}

interface TimestampInfo {
  t: number
  i: number
  isoDate: string
}

interface BinaryInfo {
  subType: number
  subTypeHex: string
  subTypeName: string
  byteLength: number
  uuidFormatted?: string
  md5Hex?: string
}

interface DateInfo {
  ms: string
  isoDate: string
}

interface BsonFieldEntry {
  id: string
  docIndex: number
  path: string
  key: string
  depth: number
  typeCode: number
  typeHex: string
  typeName: string
  startOffset: number
  endOffset: number
  tagRange: [number, number]
  keyRange: [number, number]
  valueRange: [number, number]
  displayValue: string
  oidInfo?: ObjectIdInfo
  timestampInfo?: TimestampInfo
  binaryInfo?: BinaryInfo
  dateInfo?: DateInfo
}

interface DecodedBsonDocument {
  docIndex: number
  startOffset: number
  endOffset: number
  byteLength: number
  canonical: Record<string, unknown>
  relaxed: Record<string, unknown>
  fields: BsonFieldEntry[]
  byteMap: ByteMeta[]
  objectIds: Array<{ fieldId: string; path: string; info: ObjectIdInfo }>
}

interface UploadedBsonFile {
  name: string
  bytes: Uint8Array
}

// ============================================================================
// Pure-TS SSR-Safe Binary / Hex / Base64 Helpers
// ============================================================================

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const B64_LOOKUP = new Int16Array(128).fill(-1)
for (let i = 0; i < B64_CHARS.length; i++) {
  B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i
}

const UTF8_ENC = new TextEncoder()
const UTF8_DEC = new TextDecoder('utf-8', { fatal: true })
const UTF8_DEC_LOOSE = new TextDecoder('utf-8')

function bytesToHex(bytes: Uint8Array, grouped: boolean): string {
  if (bytes.length === 0) return ''
  const parts: string[] = new Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) {
    parts[i] = bytes[i].toString(16).padStart(2, '0')
  }
  return grouped ? parts.join(' ') : parts.join('')
}

function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.length === 0) return ''
  const out: string[] = []
  let i = 0
  const len = bytes.length
  while (i + 2 < len) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2]
    out.push(
      B64_CHARS[(n >>> 18) & 63],
      B64_CHARS[(n >>> 12) & 63],
      B64_CHARS[(n >>> 6) & 63],
      B64_CHARS[n & 63],
    )
    i += 3
  }
  const rem = len - i
  if (rem === 1) {
    const n = bytes[i] << 16
    out.push(B64_CHARS[(n >>> 18) & 63], B64_CHARS[(n >>> 12) & 63], '==')
  } else if (rem === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8)
    out.push(
      B64_CHARS[(n >>> 18) & 63],
      B64_CHARS[(n >>> 12) & 63],
      B64_CHARS[(n >>> 6) & 63],
      '=',
    )
  }
  return out.join('')
}

function base64ToBytes(raw: string): Uint8Array {
  const clean = raw.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  if (!clean) return new Uint8Array(0)
  const padded = clean.length % 4 === 0 ? clean : clean + '='.repeat(4 - (clean.length % 4))
  if (padded.length % 4 !== 0) {
    throw new Error('Invalid Base64 string length')
  }
  let padCount = 0
  if (padded.endsWith('==')) padCount = 2
  else if (padded.endsWith('=')) padCount = 1

  const outLen = (padded.length / 4) * 3 - padCount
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
      throw new Error(`Invalid Base64 character near index ${i}`)
    }

    const n = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3
    if (outPos < outLen) out[outPos++] = (n >>> 16) & 0xff
    if (outPos < outLen) out[outPos++] = (n >>> 8) & 0xff
    if (outPos < outLen) out[outPos++] = n & 0xff
  }

  return out
}

function hexToBytesStrict(raw: string): Uint8Array {
  const clean = raw
    .replace(/0x/gi, '')
    .replace(/\\x/gi, '')
    .replace(/[\s,:-]+/g, '')
  if (clean.length === 0) return new Uint8Array(0)
  if (!/^[0-9a-fA-F]+$/.test(clean)) {
    throw new Error('Invalid hex character found (expected 0-9, a-f)')
  }
  if (clean.length % 2 !== 0) {
    throw new Error('Odd number of hex nibbles')
  }
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function parseDecodeInput(
  raw: string,
  mode: DecodeInputEncoding,
): { bytes: Uint8Array; detected: 'hex' | 'base64' } {
  const trimmed = raw.trim()
  if (!trimmed) return { bytes: new Uint8Array(0), detected: 'hex' }

  const strippedHex = trimmed
    .replace(/0x/gi, '')
    .replace(/\\x/gi, '')
    .replace(/[\s,:-]+/g, '')

  const looksLikeHex =
    strippedHex.length >= 2 &&
    strippedHex.length % 2 === 0 &&
    /^[0-9a-fA-F]+$/.test(strippedHex)

  const useHex = mode === 'hex' || (mode === 'auto' && looksLikeHex)
  if (useHex) {
    return { bytes: hexToBytesStrict(trimmed), detected: 'hex' }
  }
  return { bytes: base64ToBytes(trimmed), detected: 'base64' }
}

function downloadBlob(data: BlobPart, filename: string, mime: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const blob = new Blob([data], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function formatByteDelta(bsonBytes: number, jsonBytes: number): string {
  if (jsonBytes <= 0) return '0%'
  const pct = ((bsonBytes - jsonBytes) / jsonBytes) * 100
  const sign = pct > 0 ? '+' : ''
  return `${sign}${pct.toFixed(1)}%`
}

// ============================================================================
// BSON 1.1 Constants & Metadata Helpers
// ============================================================================

const BSON_TYPE_NAMES: Record<number, string> = {
  0x01: 'Double',
  0x02: 'UTF-8 String',
  0x03: 'Document',
  0x04: 'Array',
  0x05: 'Binary',
  0x06: 'Undefined',
  0x07: 'ObjectId',
  0x08: 'Boolean',
  0x09: 'UTC Datetime',
  0x0a: 'Null',
  0x0b: 'RegExp',
  0x0d: 'JS Code',
  0x0e: 'Symbol',
  0x0f: 'JS Code w/ Scope',
  0x10: 'Int32',
  0x11: 'Timestamp',
  0x12: 'Int64',
  0x13: 'Decimal128',
  0x7f: 'MaxKey',
  0xff: 'MinKey',
}

function getBinarySubtypeName(sub: number): string {
  switch (sub) {
    case 0x00:
      return 'Generic'
    case 0x01:
      return 'Function'
    case 0x02:
      return 'Binary (Old)'
    case 0x03:
      return 'UUID (Old)'
    case 0x04:
      return 'UUID'
    case 0x05:
      return 'MD5'
    case 0x06:
      return 'Encrypted'
    case 0x07:
      return 'Compressed Column'
    case 0x08:
      return 'Sensitive'
    case 0x09:
      return 'Vector'
    default:
      return sub >= 0x80 ? 'User Defined' : `Subtype 0x${sub.toString(16).padStart(2, '0')}`
  }
}

function formatUuidFromBytes(bytes: Uint8Array): string {
  const h = bytesToHex(bytes, false)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`
}

function safeIsoFromMs(ms: bigint): string {
  const num = Number(ms)
  if (!Number.isFinite(num) || num < -8.64e15 || num > 8.64e15) {
    return `${ms.toString()} ms`
  }
  const d = new Date(num)
  return Number.isNaN(d.getTime()) ? `${ms.toString()} ms` : d.toISOString()
}

function formatCanonicalDouble(v: number): string {
  if (Number.isNaN(v)) return 'NaN'
  if (v === Infinity) return 'Infinity'
  if (v === -Infinity) return '-Infinity'
  if (Object.is(v, -0)) return '-0.0'
  const s = String(v)
  return s.includes('.') || s.includes('e') || s.includes('E') ? s : `${s}.0`
}

// ============================================================================
// Pure-TS BSON Spec 1.1 Encoder (Supports MongoDB Extended JSON v2 & Multi-Doc)
// ============================================================================

const INT32_MIN = -2147483648
const INT32_MAX = 2147483647
const INT64_MIN = -(1n << 63n)
const INT64_MAX = (1n << 63n) - 1n
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER)
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER)

function writeInt32LE(out: number[], value: number) {
  out.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
}

function writeUint32LE(out: number[], value: number) {
  out.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
}

function writeFloat64LE(out: number[], value: number) {
  const buf = new ArrayBuffer(8)
  new DataView(buf).setFloat64(0, value, true)
  const arr = new Uint8Array(buf)
  for (let i = 0; i < 8; i++) out.push(arr[i])
}

function writeBigInt64LE(out: number[], value: bigint) {
  if (value < INT64_MIN || value > INT64_MAX) {
    throw new Error(`Int64 value out of range: ${value.toString()}`)
  }
  const buf = new ArrayBuffer(8)
  new DataView(buf).setBigInt64(0, value, true)
  const arr = new Uint8Array(buf)
  for (let i = 0; i < 8; i++) out.push(arr[i])
}

function writeCString(out: number[], str: string, contextLabel: string) {
  if (str.includes('\0')) {
    throw new Error(`C-String ${contextLabel} cannot contain NUL (0x00) byte`)
  }
  const utf8 = UTF8_ENC.encode(str)
  for (let i = 0; i < utf8.length; i++) out.push(utf8[i])
  out.push(0x00)
}

function writeBsonString(out: number[], str: string) {
  const utf8 = UTF8_ENC.encode(str)
  writeInt32LE(out, utf8.length + 1)
  for (let i = 0; i < utf8.length; i++) out.push(utf8[i])
  out.push(0x00)
}

function parseInt64String(raw: unknown, label: string): bigint {
  if (typeof raw === 'bigint') return raw
  if (typeof raw === 'number' && Number.isInteger(raw)) return BigInt(raw)
  if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) {
    const val = BigInt(raw.trim())
    if (val < INT64_MIN || val > INT64_MAX) {
      throw new Error(`${label} exceeds signed 64-bit integer range`)
    }
    return val
  }
  throw new Error(`Invalid ${label}: expected integer string`)
}

function encodeBsonElement(out: number[], key: string, value: unknown, depth: number) {
  if (depth > 64) {
    throw new Error('Maximum BSON nesting depth (64) exceeded')
  }

  if (value === null) {
    out.push(0x0a)
    writeCString(out, key, `key "${key}"`)
    return
  }

  if (value === undefined) {
    out.push(0x06)
    writeCString(out, key, `key "${key}"`)
    return
  }

  if (typeof value === 'boolean') {
    out.push(0x08)
    writeCString(out, key, `key "${key}"`)
    out.push(value ? 0x01 : 0x00)
    return
  }

  if (typeof value === 'string') {
    out.push(0x02)
    writeCString(out, key, `key "${key}"`)
    writeBsonString(out, value)
    return
  }

  if (typeof value === 'number') {
    if (
      !Number.isFinite(value) ||
      Object.is(value, -0) ||
      !Number.isInteger(value)
    ) {
      out.push(0x01)
      writeCString(out, key, `key "${key}"`)
      writeFloat64LE(out, value)
    } else if (value >= INT32_MIN && value <= INT32_MAX) {
      out.push(0x10)
      writeCString(out, key, `key "${key}"`)
      writeInt32LE(out, value)
    } else if (Number.isSafeInteger(value)) {
      out.push(0x12)
      writeCString(out, key, `key "${key}"`)
      writeBigInt64LE(out, BigInt(value))
    } else {
      out.push(0x01)
      writeCString(out, key, `key "${key}"`)
      writeFloat64LE(out, value)
    }
    return
  }

  if (Array.isArray(value)) {
    out.push(0x04)
    writeCString(out, key, `key "${key}"`)
    const docBytes = encodeArrayDocument(value, depth + 1)
    for (let i = 0; i < docBytes.length; i++) out.push(docBytes[i])
    return
  }

  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>
    const keys = Object.keys(obj)

    // MongoDB Extended JSON v2 wrappers
    if (
      keys.length === 2 &&
      Object.prototype.hasOwnProperty.call(obj, '$code') &&
      Object.prototype.hasOwnProperty.call(obj, '$scope')
    ) {
      if (typeof obj.$code !== 'string') {
        throw new Error(`Invalid $code for "${key}": expected string`)
      }
      if (!obj.$scope || typeof obj.$scope !== 'object' || Array.isArray(obj.$scope)) {
        throw new Error(`Invalid $scope for "${key}": expected document object`)
      }
      const codeBuf: number[] = []
      writeBsonString(codeBuf, obj.$code)
      const scopeBytes = encodeBsonDocument(obj.$scope as Record<string, unknown>, depth + 1)
      const totalLen = 4 + codeBuf.length + scopeBytes.length
      out.push(0x0f)
      writeCString(out, key, `key "${key}"`)
      writeInt32LE(out, totalLen)
      for (let i = 0; i < codeBuf.length; i++) out.push(codeBuf[i])
      for (let i = 0; i < scopeBytes.length; i++) out.push(scopeBytes[i])
      return
    }

    if (keys.length === 1) {
      const k0 = keys[0]

      if (k0 === '$oid') {
        const hex = obj.$oid
        if (typeof hex !== 'string' || !/^[0-9a-fA-F]{24}$/.test(hex)) {
          throw new Error(`Invalid $oid for "${key}": must be 24 hex characters`)
        }
        out.push(0x07)
        writeCString(out, key, `key "${key}"`)
        const oidBytes = hexToBytesStrict(hex)
        for (let i = 0; i < 12; i++) out.push(oidBytes[i])
        return
      }

      if (k0 === '$date') {
        const rawDate = obj.$date
        let ms: bigint
        if (typeof rawDate === 'string') {
          const parsed = Date.parse(rawDate)
          if (Number.isNaN(parsed)) {
            throw new Error(`Invalid ISO $date string for "${key}": "${rawDate}"`)
          }
          ms = BigInt(parsed)
        } else if (typeof rawDate === 'number' && Number.isFinite(rawDate)) {
          ms = BigInt(Math.trunc(rawDate))
        } else if (
          rawDate &&
          typeof rawDate === 'object' &&
          '$numberLong' in (rawDate as Record<string, unknown>)
        ) {
          ms = parseInt64String((rawDate as Record<string, unknown>).$numberLong, `$date.$numberLong ("${key}")`)
        } else {
          throw new Error(`Invalid $date value for "${key}"`)
        }
        out.push(0x09)
        writeCString(out, key, `key "${key}"`)
        writeBigInt64LE(out, ms)
        return
      }

      if (k0 === '$binary') {
        const binObj = obj.$binary as Record<string, unknown> | null
        if (!binObj || typeof binObj !== 'object' || typeof binObj.base64 !== 'string') {
          throw new Error(`Invalid $binary for "${key}": expected { base64, subType }`)
        }
        const payload = base64ToBytes(binObj.base64)
        let subType = 0x00
        if (typeof binObj.subType === 'string') {
          const trimmedSub = binObj.subType.trim()
          if (!/^[0-9a-fA-F]{1,2}$/.test(trimmedSub)) {
            throw new Error(`Invalid $binary.subType for "${key}": expected 2-digit hex`)
          }
          subType = Number.parseInt(trimmedSub, 16)
        } else if (typeof binObj.subType === 'number') {
          if (!Number.isInteger(binObj.subType) || binObj.subType < 0 || binObj.subType > 255) {
            throw new Error(`Invalid $binary.subType for "${key}": expected 0..255`)
          }
          subType = binObj.subType
        }
        out.push(0x05)
        writeCString(out, key, `key "${key}"`)
        writeInt32LE(out, payload.length)
        out.push(subType & 0xff)
        for (let i = 0; i < payload.length; i++) out.push(payload[i])
        return
      }

      if (k0 === '$uuid') {
        const uuidRaw = obj.$uuid
        if (typeof uuidRaw !== 'string') {
          throw new Error(`Invalid $uuid for "${key}": expected UUID string`)
        }
        const cleanHex = uuidRaw.replace(/-/g, '')
        if (!/^[0-9a-fA-F]{32}$/.test(cleanHex)) {
          throw new Error(`Invalid $uuid for "${key}": expected 32 hex digits`)
        }
        const payload = hexToBytesStrict(cleanHex)
        out.push(0x05)
        writeCString(out, key, `key "${key}"`)
        writeInt32LE(out, 16)
        out.push(0x04)
        for (let i = 0; i < 16; i++) out.push(payload[i])
        return
      }

      if (k0 === '$numberInt') {
        const rawInt = obj.$numberInt
        let n: number
        if (typeof rawInt === 'number') {
          n = rawInt
        } else if (typeof rawInt === 'string' && /^-?\d+$/.test(rawInt.trim())) {
          n = Number(rawInt.trim())
        } else {
          throw new Error(`Invalid $numberInt for "${key}": must be signed 32-bit integer`)
        }
        if (!Number.isInteger(n) || n < INT32_MIN || n > INT32_MAX) {
          throw new Error(`Invalid $numberInt for "${key}": must be signed 32-bit integer`)
        }
        out.push(0x10)
        writeCString(out, key, `key "${key}"`)
        writeInt32LE(out, n)
        return
      }

      if (k0 === '$numberLong') {
        const n64 = parseInt64String(obj.$numberLong, `$numberLong ("${key}")`)
        out.push(0x12)
        writeCString(out, key, `key "${key}"`)
        writeBigInt64LE(out, n64)
        return
      }

      if (k0 === '$numberDouble') {
        const rawD = obj.$numberDouble
        let d: number
        if (typeof rawD === 'number') {
          d = rawD
        } else if (typeof rawD === 'string') {
          const trimmed = rawD.trim()
          if (trimmed.length === 0) {
            throw new Error(`Invalid $numberDouble value for "${key}": "${rawD}"`)
          }
          if (trimmed === 'NaN') d = Number.NaN
          else if (trimmed === 'Infinity') d = Number.POSITIVE_INFINITY
          else if (trimmed === '-Infinity') d = Number.NEGATIVE_INFINITY
          else if (trimmed === '-0.0' || trimmed === '-0') d = -0
          else {
            d = Number(trimmed)
            if (Number.isNaN(d)) {
              throw new Error(`Invalid $numberDouble value for "${key}": "${rawD}"`)
            }
          }
        } else {
          throw new Error(`Invalid $numberDouble for "${key}"`)
        }
        out.push(0x01)
        writeCString(out, key, `key "${key}"`)
        writeFloat64LE(out, d)
        return
      }

      if (k0 === '$regularExpression') {
        const rx = obj.$regularExpression as Record<string, unknown> | null
        if (!rx || typeof rx !== 'object' || typeof rx.pattern !== 'string') {
          throw new Error(`Invalid $regularExpression for "${key}": expected { pattern, options }`)
        }
        const options = typeof rx.options === 'string' ? rx.options : ''
        out.push(0x0b)
        writeCString(out, key, `key "${key}"`)
        writeCString(out, rx.pattern, `regex pattern ("${key}")`)
        writeCString(out, options, `regex options ("${key}")`)
        return
      }

      if (k0 === '$timestamp') {
        const ts = obj.$timestamp as Record<string, unknown> | null
        if (
          !ts ||
          typeof ts !== 'object' ||
          typeof ts.t !== 'number' ||
          typeof ts.i !== 'number' ||
          !Number.isInteger(ts.t) ||
          !Number.isInteger(ts.i) ||
          ts.t < 0 ||
          ts.t > 0xffffffff ||
          ts.i < 0 ||
          ts.i > 0xffffffff
        ) {
          throw new Error(`Invalid $timestamp for "${key}": expected { t: uint32, i: uint32 }`)
        }
        out.push(0x11)
        writeCString(out, key, `key "${key}"`)
        // BSON 1.1: increment (i) first (uint32 LE), then timestamp seconds (t) (uint32 LE)
        writeUint32LE(out, ts.i)
        writeUint32LE(out, ts.t)
        return
      }

      if (k0 === '$minKey') {
        out.push(0xff)
        writeCString(out, key, `key "${key}"`)
        return
      }

      if (k0 === '$maxKey') {
        out.push(0x7f)
        writeCString(out, key, `key "${key}"`)
        return
      }

      if (k0 === '$undefined') {
        out.push(0x06)
        writeCString(out, key, `key "${key}"`)
        return
      }

      if (k0 === '$code') {
        if (typeof obj.$code !== 'string') {
          throw new Error(`Invalid $code for "${key}": expected string`)
        }
        out.push(0x0d)
        writeCString(out, key, `key "${key}"`)
        writeBsonString(out, obj.$code)
        return
      }

      if (k0 === '$symbol') {
        if (typeof obj.$symbol !== 'string') {
          throw new Error(`Invalid $symbol for "${key}": expected string`)
        }
        out.push(0x0e)
        writeCString(out, key, `key "${key}"`)
        writeBsonString(out, obj.$symbol)
        return
      }
    }

    // Standard Embedded Document (0x03)
    out.push(0x03)
    writeCString(out, key, `key "${key}"`)
    const docBytes = encodeBsonDocument(obj, depth + 1)
    for (let i = 0; i < docBytes.length; i++) out.push(docBytes[i])
    return
  }

  throw new Error(`Unsupported value type for key "${key}"`)
}

function encodeArrayDocument(arr: unknown[], depth: number): Uint8Array {
  const body: number[] = []
  for (let i = 0; i < arr.length; i++) {
    encodeBsonElement(body, String(i), arr[i], depth)
  }
  const totalSize = 4 + body.length + 1
  const out: number[] = []
  writeInt32LE(out, totalSize)
  for (let i = 0; i < body.length; i++) out.push(body[i])
  out.push(0x00)
  return new Uint8Array(out)
}

function encodeBsonDocument(doc: Record<string, unknown>, depth = 0): Uint8Array {
  const body: number[] = []
  for (const [k, v] of Object.entries(doc)) {
    encodeBsonElement(body, k, v, depth)
  }
  const totalSize = 4 + body.length + 1
  const out: number[] = []
  writeInt32LE(out, totalSize)
  for (let i = 0; i < body.length; i++) out.push(body[i])
  out.push(0x00)
  return new Uint8Array(out)
}

function encodeJsonInputToBson(parsed: unknown): { bytes: Uint8Array; docCount: number } {
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const bytes = encodeBsonDocument(parsed as Record<string, unknown>, 0)
    return { bytes, docCount: 1 }
  }
  if (
    Array.isArray(parsed) &&
    parsed.length > 0 &&
    parsed.every((item) => item !== null && typeof item === 'object' && !Array.isArray(item))
  ) {
    const chunks = parsed.map((item) => encodeBsonDocument(item as Record<string, unknown>, 0))
    const total = chunks.reduce((sum, c) => sum + c.byteLength, 0)
    const merged = new Uint8Array(total)
    let offset = 0
    for (const c of chunks) {
      merged.set(c, offset)
      offset += c.byteLength
    }
    return { bytes: merged, docCount: chunks.length }
  }
  throw new Error(
    'Top-level BSON input must be a JSON object { ... } (or an array of JSON objects for a multi-doc BSON stream).',
  )
}

// ============================================================================
// Pure-TS BSON Spec 1.1 Stream Decoder & Byte Anatomy Builder
// ============================================================================

function decodeBsonStream(bytes: Uint8Array): DecodedBsonDocument[] {
  if (bytes.length === 0) return []
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const docs: DecodedBsonDocument[] = []
  let pos = 0
  let docIndex = 0

  while (pos < bytes.length) {
    if (pos + 5 > bytes.length) {
      throw new Error(
        `Truncated BSON document #${docIndex + 1} at offset 0x${pos.toString(16)}: need at least 5 bytes`,
      )
    }
    const docStart = pos
    const docSize = view.getInt32(docStart, true)
    if (docSize < 5) {
      throw new Error(
        `Invalid BSON document size (${docSize}) at offset 0x${docStart.toString(16)}`,
      )
    }
    const docEnd = docStart + docSize
    if (docEnd > bytes.length) {
      throw new Error(
        `Document #${docIndex + 1} declares ${docSize} bytes at 0x${docStart.toString(16)}, but only ${bytes.length - docStart} bytes remain`,
      )
    }
    if (bytes[docEnd - 1] !== 0x00) {
      throw new Error(
        `Missing EOO terminator (0x00) at end of document #${docIndex + 1} (offset 0x${(docEnd - 1).toString(16)})`,
      )
    }

    const byteMap: ByteMeta[] = new Array(docSize)
    for (let i = 0; i < docSize; i++) {
      byteMap[i] = { role: 'value', fieldId: null, label: '' }
    }
    const fields: BsonFieldEntry[] = []
    const objectIds: Array<{ fieldId: string; path: string; info: ObjectIdInfo }> = []
    let fieldSeq = 0

    const markRange = (
      absStart: number,
      absEnd: number,
      role: ByteRole,
      fieldId: string | null,
      label: string,
    ) => {
      for (let p = absStart; p < absEnd; p++) {
        const rel = p - docStart
        if (rel >= 0 && rel < docSize) {
          byteMap[rel] = { role, fieldId, label }
        }
      }
    }

    const readCString = (cursor: number, limit: number): { text: string; next: number } => {
      let end = cursor
      while (end < limit && bytes[end] !== 0x00) end++
      if (end >= limit) {
        throw new Error(`Unterminated C-String at offset 0x${cursor.toString(16)}`)
      }
      const slice = bytes.subarray(cursor, end)
      let text: string
      try {
        text = UTF8_DEC.decode(slice)
      } catch {
        text = UTF8_DEC_LOOSE.decode(slice)
      }
      return { text, next: end + 1 }
    }

    const decodeDoc = (
      start: number,
      isArray: boolean,
      parentPath: string,
      depth: number,
      ownerFieldId: string | null,
    ): {
      canonical: Record<string, unknown> | unknown[]
      relaxed: Record<string, unknown> | unknown[]
      end: number
    } => {
      if (depth > 64) {
        throw new Error('Maximum BSON nesting depth (64) exceeded')
      }
      if (start < docStart || start + 5 > docEnd) {
        throw new Error(`Truncated nested BSON document at offset 0x${start.toString(16)}`)
      }
      const size = view.getInt32(start, true)
      if (size < 5 || start + size > docEnd) {
        throw new Error(
          `Invalid nested document size (${size}) at offset 0x${start.toString(16)}`,
        )
      }
      const end = start + size
      if (bytes[end - 1] !== 0x00) {
        throw new Error(`Missing nested EOO (0x00) at offset 0x${(end - 1).toString(16)}`)
      }

      markRange(
        start,
        start + 4,
        'size',
        ownerFieldId,
        `${parentPath || '(root)'} size = ${size} B (int32 LE)`,
      )
      markRange(
        end - 1,
        end,
        'eoo',
        ownerFieldId,
        `${parentPath || '(root)'} EOO (0x00)`,
      )

      const canonicalObj: Record<string, unknown> = {}
      const relaxedObj: Record<string, unknown> = {}
      const canonicalArr: unknown[] = []
      const relaxedArr: unknown[] = []

      let cursor = start + 4
      while (cursor < end - 1) {
        const elemStart = cursor
        const typeCode = bytes[cursor++]
        const typeHex = `0x${typeCode.toString(16).padStart(2, '0')}`
        const typeName = BSON_TYPE_NAMES[typeCode] ?? `Unknown (${typeHex})`

        const keyStart = cursor
        const { text: key, next: afterKey } = readCString(cursor, end - 1)
        const keyEnd = afterKey
        cursor = afterKey

        const fieldPath = parentPath
          ? isArray
            ? `${parentPath}[${key}]`
            : `${parentPath}.${key}`
          : key

        const fieldId = `d${docIndex}-f${fieldSeq++}`
        const valStart = cursor

        markRange(elemStart, elemStart + 1, 'type', fieldId, `${fieldPath} · Tag ${typeHex} (${typeName})`)
        markRange(keyStart, keyEnd, 'key', fieldId, `${fieldPath} · Key "${key}"\\0`)

        let canonicalVal: unknown
        let relaxedVal: unknown
        let displayValue = ''
        let oidInfo: ObjectIdInfo | undefined
        let timestampInfo: TimestampInfo | undefined
        let binaryInfo: BinaryInfo | undefined
        let dateInfo: DateInfo | undefined
        let entryInsertedEarly = false

        const ensureVal = (n: number) => {
          if (cursor + n > end - 1) {
            throw new Error(
              `Truncated ${typeName} value for "${fieldPath}" at offset 0x${cursor.toString(16)}`,
            )
          }
        }

        switch (typeCode) {
          case 0x01: {
            // Double (float64 LE)
            ensureVal(8)
            const v = view.getFloat64(cursor, true)
            cursor += 8
            canonicalVal = { $numberDouble: formatCanonicalDouble(v) }
            relaxedVal = Number.isFinite(v) ? v : { $numberDouble: formatCanonicalDouble(v) }
            displayValue = Object.is(v, -0) ? '-0.0' : String(v)
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} = ${displayValue} (float64 LE)`)
            break
          }

          case 0x02:
          case 0x0d:
          case 0x0e: {
            // UTF-8 String / JS Code / Symbol
            ensureVal(4)
            const strLen = view.getInt32(cursor, true)
            if (strLen < 1 || cursor + 4 + strLen > end - 1) {
              throw new Error(`Invalid string length (${strLen}) for "${fieldPath}"`)
            }
            const strBytesStart = cursor + 4
            const strBytesEnd = strBytesStart + strLen - 1
            if (bytes[strBytesEnd] !== 0x00) {
              throw new Error(`String missing NUL terminator for "${fieldPath}"`)
            }
            const slice = bytes.subarray(strBytesStart, strBytesEnd)
            let str: string
            try {
              str = UTF8_DEC.decode(slice)
            } catch {
              str = UTF8_DEC_LOOSE.decode(slice)
            }
            cursor = strBytesStart + strLen
            if (typeCode === 0x02) {
              canonicalVal = str
              relaxedVal = str
              displayValue = JSON.stringify(str)
            } else if (typeCode === 0x0d) {
              canonicalVal = { $code: str }
              relaxedVal = { $code: str }
              displayValue = `JS: ${str.slice(0, 60)}`
            } else {
              canonicalVal = { $symbol: str }
              relaxedVal = str
              displayValue = `Symbol(${JSON.stringify(str)})`
            }
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} = ${displayValue}`)
            break
          }

          case 0x03:
          case 0x04: {
            // Embedded Document or Array
            const childIsArray = typeCode === 0x04
            ensureVal(5)
            const childSize = view.getInt32(cursor, true)
            const childEnd = cursor + childSize
            if (childSize < 5 || childEnd > end - 1) {
              throw new Error(`Invalid nested container size (${childSize}) for "${fieldPath}"`)
            }

            const entry: BsonFieldEntry = {
              id: fieldId,
              docIndex,
              path: fieldPath,
              key,
              depth,
              typeCode,
              typeHex,
              typeName,
              startOffset: elemStart,
              endOffset: childEnd,
              tagRange: [elemStart, elemStart + 1],
              keyRange: [keyStart, keyEnd],
              valueRange: [valStart, childEnd],
              displayValue: childIsArray ? `[Array · ${childSize} B]` : `{Document · ${childSize} B}`,
            }
            fields.push(entry)
            entryInsertedEarly = true

            const nested = decodeDoc(cursor, childIsArray, fieldPath, depth + 1, fieldId)
            cursor = nested.end
            canonicalVal = nested.canonical
            relaxedVal = nested.relaxed
            if (childIsArray) {
              const count = (nested.relaxed as unknown[]).length
              entry.displayValue = `[${count} items · ${childSize} B]`
            } else {
              const count = Object.keys(nested.relaxed as Record<string, unknown>).length
              entry.displayValue = `{${count} keys · ${childSize} B}`
            }
            break
          }

          case 0x05: {
            // Binary
            ensureVal(5)
            const binLen = view.getInt32(cursor, true)
            if (binLen < 0 || cursor + 5 + binLen > end - 1) {
              throw new Error(`Invalid binary length (${binLen}) for "${fieldPath}"`)
            }
            const subType = bytes[cursor + 4]
            const payload = bytes.subarray(cursor + 5, cursor + 5 + binLen)
            cursor += 5 + binLen

            const subTypeHex = subType.toString(16).padStart(2, '0')
            const subTypeName = getBinarySubtypeName(subType)
            const b64 = bytesToBase64(payload)

            const uuidFormatted =
              (subType === 0x04 || subType === 0x03) && payload.length === 16
                ? formatUuidFromBytes(payload)
                : undefined
            const md5Hex =
              subType === 0x05 && payload.length === 16 ? bytesToHex(payload, false) : undefined

            binaryInfo = {
              subType,
              subTypeHex,
              subTypeName,
              byteLength: binLen,
              uuidFormatted,
              md5Hex,
            }

            const ejsonBin = { $binary: { base64: b64, subType: subTypeHex } }
            canonicalVal = ejsonBin
            relaxedVal = ejsonBin
            displayValue = uuidFormatted
              ? `UUID(${uuidFormatted})`
              : md5Hex
                ? `MD5(${md5Hex})`
                : `Bin[0x${subTypeHex} ${subTypeName}, ${binLen} B] ${b64.slice(0, 28)}${b64.length > 28 ? '…' : ''}`

            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} · ${displayValue}`)
            break
          }

          case 0x06: {
            // Undefined (deprecated)
            canonicalVal = { $undefined: true }
            relaxedVal = { $undefined: true }
            displayValue = 'undefined'
            break
          }

          case 0x07: {
            // ObjectId (12 bytes)
            ensureVal(12)
            const oidSlice = bytes.subarray(cursor, cursor + 12)
            const hex = bytesToHex(oidSlice, false)
            const timestampSec = view.getUint32(cursor, false) // Big-endian uint32
            const randomHex = bytesToHex(bytes.subarray(cursor + 4, cursor + 9), false)
            const counterNum =
              (bytes[cursor + 9] << 16) | (bytes[cursor + 10] << 8) | bytes[cursor + 11]
            const counterHex = bytesToHex(bytes.subarray(cursor + 9, cursor + 12), false)
            const isoDate = new Date(timestampSec * 1000).toISOString()
            cursor += 12

            oidInfo = {
              hex,
              timestampSec,
              isoDate,
              randomHex,
              counterHex,
              counterNum,
            }
            objectIds.push({ fieldId, path: fieldPath, info: oidInfo })

            const ejsonOid = { $oid: hex }
            canonicalVal = ejsonOid
            relaxedVal = ejsonOid
            displayValue = `ObjectId("${hex}") · ${isoDate}`
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} = ObjectId(${hex})`)
            break
          }

          case 0x08: {
            // Boolean (1 byte)
            ensureVal(1)
            const b = bytes[cursor++]
            if (b !== 0x00 && b !== 0x01) {
              throw new Error(`Invalid boolean byte 0x${b.toString(16)} for "${fieldPath}"`)
            }
            const boolVal = b === 0x01
            canonicalVal = boolVal
            relaxedVal = boolVal
            displayValue = String(boolVal)
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} = ${displayValue}`)
            break
          }

          case 0x09: {
            // UTC Datetime (int64 LE ms)
            ensureVal(8)
            const ms = view.getBigInt64(cursor, true)
            cursor += 8
            const isoDate = safeIsoFromMs(ms)
            dateInfo = { ms: ms.toString(), isoDate }
            canonicalVal = { $date: { $numberLong: ms.toString() } }
            relaxedVal =
              ms >= 0n && ms <= 253402300799999n
                ? { $date: isoDate }
                : { $date: { $numberLong: ms.toString() } }
            displayValue = `${isoDate} (${ms.toString()} ms)`
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} = ${isoDate}`)
            break
          }

          case 0x0a: {
            // Null (0 bytes)
            canonicalVal = null
            relaxedVal = null
            displayValue = 'null'
            break
          }

          case 0x0b: {
            // Regular Expression (pattern cstring + options cstring)
            const pat = readCString(cursor, end - 1)
            const opts = readCString(pat.next, end - 1)
            cursor = opts.next
            const ejsonRx = {
              $regularExpression: { pattern: pat.text, options: opts.text },
            }
            canonicalVal = ejsonRx
            relaxedVal = ejsonRx
            displayValue = `/${pat.text}/${opts.text}`
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} = ${displayValue}`)
            break
          }

          case 0x0f: {
            // JavaScript Code w/ Scope
            ensureVal(4)
            const totalLen = view.getInt32(cursor, true)
            const elemEnd = cursor + totalLen
            if (totalLen < 14 || elemEnd > end - 1) {
              throw new Error(`Invalid JS Code w/ Scope length for "${fieldPath}"`)
            }
            const codeLen = view.getInt32(cursor + 4, true)
            const codeStart = cursor + 8
            const scopeStart = codeStart + codeLen
            if (codeLen < 1 || scopeStart + 5 > elemEnd) {
              throw new Error(
                `Invalid JS Code w/ Scope code length (${codeLen}) for "${fieldPath}"`,
              )
            }
            if (bytes[scopeStart - 1] !== 0x00) {
              throw new Error(`JS Code w/ Scope missing NUL terminator for "${fieldPath}"`)
            }
            const expectedScopeSize = elemEnd - scopeStart
            const actualScopeSize = view.getInt32(scopeStart, true)
            if (actualScopeSize < 5 || actualScopeSize !== expectedScopeSize) {
              throw new Error(
                `Invalid JS Code w/ Scope document size (${actualScopeSize}, expected ${expectedScopeSize}) for "${fieldPath}"`,
              )
            }
            const codeStr = UTF8_DEC_LOOSE.decode(
              bytes.subarray(codeStart, scopeStart - 1),
            )
            markRange(
              valStart,
              scopeStart,
              'value',
              fieldId,
              `${fieldPath} · CodeWithScope header + code (${codeLen - 1} B)`,
            )
            const scopeRes = decodeDoc(scopeStart, false, `${fieldPath}.$scope`, depth + 1, fieldId)
            if (scopeRes.end !== elemEnd) {
              throw new Error(`JS Code w/ Scope size mismatch for "${fieldPath}"`)
            }
            cursor = elemEnd
            canonicalVal = { $code: codeStr, $scope: scopeRes.canonical }
            relaxedVal = { $code: codeStr, $scope: scopeRes.relaxed }
            displayValue = `CodeWithScope(${codeStr.slice(0, 40)})`
            break
          }

          case 0x10: {
            // Int32 (int32 LE)
            ensureVal(4)
            const v = view.getInt32(cursor, true)
            cursor += 4
            canonicalVal = { $numberInt: String(v) }
            relaxedVal = v
            displayValue = String(v)
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} = ${v} (int32 LE)`)
            break
          }

          case 0x11: {
            // MongoDB Timestamp (uint32 inc LE + uint32 sec LE)
            ensureVal(8)
            const inc = view.getUint32(cursor, true)
            const sec = view.getUint32(cursor + 4, true)
            cursor += 8
            const isoDate = new Date(sec * 1000).toISOString()
            timestampInfo = { t: sec, i: inc, isoDate }
            const ejsonTs = { $timestamp: { t: sec, i: inc } }
            canonicalVal = ejsonTs
            relaxedVal = ejsonTs
            displayValue = `t=${sec} (${isoDate}), i=${inc}`
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} · Timestamp(t=${sec}, i=${inc})`)
            break
          }

          case 0x12: {
            // Int64 (int64 LE using BigInt)
            ensureVal(8)
            const v = view.getBigInt64(cursor, true)
            cursor += 8
            canonicalVal = { $numberLong: v.toString() }
            relaxedVal =
              v >= MIN_SAFE_BIGINT && v <= MAX_SAFE_BIGINT
                ? Number(v)
                : { $numberLong: v.toString() }
            displayValue = `${v.toString()}n`
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} = ${v.toString()} (int64 LE)`)
            break
          }

          case 0x13: {
            // Decimal128 (16 raw bytes)
            ensureVal(16)
            const rawHex = bytesToHex(bytes.subarray(cursor, cursor + 16), false)
            cursor += 16
            canonicalVal = { $numberDecimal: `0x${rawHex}` }
            relaxedVal = { $numberDecimal: `0x${rawHex}` }
            displayValue = `Decimal128(0x${rawHex})`
            markRange(valStart, cursor, 'value', fieldId, `${fieldPath} = Decimal128`)
            break
          }

          case 0x7f: {
            canonicalVal = { $maxKey: 1 }
            relaxedVal = { $maxKey: 1 }
            displayValue = 'MaxKey'
            break
          }

          case 0xff: {
            canonicalVal = { $minKey: 1 }
            relaxedVal = { $minKey: 1 }
            displayValue = 'MinKey'
            break
          }

          default:
            throw new Error(
              `Unsupported BSON element type ${typeHex} for key "${fieldPath}" at offset 0x${elemStart.toString(16)}`,
            )
        }

        if (!entryInsertedEarly) {
          fields.push({
            id: fieldId,
            docIndex,
            path: fieldPath,
            key,
            depth,
            typeCode,
            typeHex,
            typeName,
            startOffset: elemStart,
            endOffset: cursor,
            tagRange: [elemStart, elemStart + 1],
            keyRange: [keyStart, keyEnd],
            valueRange: [valStart, cursor],
            displayValue,
            oidInfo,
            timestampInfo,
            binaryInfo,
            dateInfo,
          })
        }

        if (isArray) {
          canonicalArr.push(canonicalVal)
          relaxedArr.push(relaxedVal)
        } else {
          Object.defineProperty(canonicalObj, key, {
            value: canonicalVal,
            enumerable: true,
            configurable: true,
            writable: true,
          })
          Object.defineProperty(relaxedObj, key, {
            value: relaxedVal,
            enumerable: true,
            configurable: true,
            writable: true,
          })
        }
      }

      return {
        canonical: isArray ? canonicalArr : canonicalObj,
        relaxed: isArray ? relaxedArr : relaxedObj,
        end,
      }
    }

    const decoded = decodeDoc(docStart, false, '', 0, null)
    docs.push({
      docIndex,
      startOffset: docStart,
      endOffset: docEnd,
      byteLength: docSize,
      canonical: decoded.canonical as Record<string, unknown>,
      relaxed: decoded.relaxed as Record<string, unknown>,
      fields,
      byteMap,
      objectIds,
    })

    pos = docEnd
    docIndex++
  }

  return docs
}

// ============================================================================
// Realistic MongoDB Extended JSON v2 Presets
// ============================================================================

const PRESET_JSON: Record<'user' | 'order' | 'sensor', string> = {
  user: JSON.stringify(
    {
      _id: { $oid: '67d54a18a3f9c210e48b1c07' },
      username: 'elena_k',
      email: 'elena@panetool.dev',
      active: true,
      loginCount: { $numberInt: '42' },
      createdAt: { $date: '2025-03-15T09:34:16.420Z' },
      avatarHash: {
        $binary: { base64: '2jmj7l5rSw0yVb/vlWAYkK/YBwk=', subType: '00' },
      },
      sessionUuid: {
        $binary: { base64: 'V2aY2l/cR1O7x6p0X9b8qQ==', subType: '04' },
      },
      deletedAt: null,
    },
    null,
    2,
  ),
  order: JSON.stringify(
    {
      _id: { $oid: '67d55190b72e41880f3a9d22' },
      orderNo: 'ORD-2025-88419',
      ledgerSeq: { $numberLong: '9007199254740995' },
      totalUsd: { $numberDouble: '249.95' },
      paid: true,
      placedAt: { $date: '2025-03-15T10:06:08.000Z' },
      items: [
        { sku: 'KB-MECH-75', qty: 1, unitPrice: 189.95 },
        { sku: 'CABLE-COIL', qty: 2, unitPrice: 30.0 },
      ],
      tags: ['priority', 'insured', 'gift'],
    },
    null,
    2,
  ),
  sensor: JSON.stringify(
    {
      _id: { $oid: '67d558c44c910a7732e10009' },
      deviceId: 'gw-tokyo-04',
      opTime: { $timestamp: { t: 1742035140, i: 3 } },
      sampledAt: { $date: '2025-03-15T10:39:00.125Z' },
      tempC: 23.45,
      rssi: { $numberInt: '-61' },
      alertFilter: {
        $regularExpression: { pattern: '^(ERR|CRIT)_TEMP_[0-9]+$', options: 'im' },
      },
      checksumMd5: {
        $binary: { base64: '1B2M2Y8AsgTpgAmY7PhCfg==', subType: '05' },
      },
      ok: true,
    },
    null,
    2,
  ),
}

function buildMultiDocSampleHex(): string {
  const doc1 = JSON.parse(PRESET_JSON.user) as Record<string, unknown>
  const doc2 = JSON.parse(PRESET_JSON.sensor) as Record<string, unknown>
  const res = encodeJsonInputToBson([doc1, doc2])
  return bytesToHex(res.bytes, true)
}

// ============================================================================
// Trilingual Copy (en, zh-CN, ja)
// ============================================================================

interface BsonCopy {
  tabEncode: string
  tabDecode: string
  encodeTitle: string
  encodeEyebrow: string
  decodeTitle: string
  decodeEyebrow: string
  presetUser: string
  presetOrder: string
  presetSensor: string
  loadMultiDocSample: string
  jsonInputLabel: string
  jsonInputHint: string
  hexOutputLabel: string
  b64OutputLabel: string
  groupedHexToggle: string
  downloadBson: string
  sendToInspector: string
  decodeInputLabel: string
  decodeInputPlaceholderHex: string
  decodeInputPlaceholderB64: string
  inputEncodingLabel: string
  encAuto: string
  encHex: string
  encBase64: string
  uploadBson: string
  dropHint: string
  clearBtn: string
  fileLoadedBadge: (name: string, size: number) => string
  outputFormatLabel: string
  fmtCanonical: string
  fmtRelaxed: string
  fmtNdjson: string
  decodedOutputLabel: string
  downloadJson: string
  statBsonSize: string
  statJsonSize: string
  statDelta: string
  statDocs: string
  statFields: string
  multiDocStreamBadge: (n: number) => string
  docSelectorLabel: string
  docChip: (idx: number, size: number) => string
  anatomyTitle: string
  anatomyEyebrow: string
  legendSize: string
  legendType: string
  legendKey: string
  legendValue: string
  legendEoo: string
  hexGridTitle: string
  hexGridSubtitle: (shown: number, total: number) => string
  showAllBytes: string
  collapseBytes: string
  hoverInspectorIdle: string
  pinnedBadge: string
  unpinBtn: string
  tableTitle: string
  colOffset: string
  colType: string
  colPath: string
  colValue: string
  oidPanelTitle: string
  oidPanelEyebrow: string
  oidCreated: string
  oidUnixSec: string
  oidRandom: string
  oidCounter: string
  oidFieldLabel: string
  errorTitle: string
  emptyDecodeHint: string
  roleLabels: Record<ByteRole, string>
}

const COPY: Record<LocaleId, BsonCopy> = {
  en: {
    tabEncode: 'Encode (JSON → BSON)',
    tabDecode: 'Decode & Byte Inspector',
    encodeTitle: 'BSON Spec 1.1 Encoder',
    encodeEyebrow: 'JSON / MONGODB EXTENDED JSON V2 · LITTLE-ENDIAN WIRE FORMAT',
    decodeTitle: 'BSON Decoder & Stream Parser',
    decodeEyebrow: 'HEX · BASE64 · MONGODUMP .BSON MULTI-DOCUMENT STREAMS',
    presetUser: 'MongoDB User',
    presetOrder: 'E-Commerce Order',
    presetSensor: 'Sensor Event',
    loadMultiDocSample: 'Load 2-Doc Stream Sample',
    jsonInputLabel: 'JSON / Extended JSON v2 Input',
    jsonInputHint: 'Object { } → single BSON doc · Array [{ }, ...] → multi-doc stream',
    hexOutputLabel: 'Encoded BSON Hex',
    b64OutputLabel: 'Encoded BSON Base64',
    groupedHexToggle: 'Spaced Hex',
    downloadBson: 'Download .bson',
    sendToInspector: 'Send to Inspector',
    decodeInputLabel: 'BSON Binary Input (Hex / Base64 / Drop .bson)',
    decodeInputPlaceholderHex: 'Paste BSON hex (e.g. 16 00 00 00 02 68 65 6c 6c 6f ...) or drop a .bson file',
    decodeInputPlaceholderB64: 'Paste Base64-encoded BSON bytes or drop a .bson file',
    inputEncodingLabel: 'Input Format',
    encAuto: 'Auto-detect',
    encHex: 'Hex',
    encBase64: 'Base64',
    uploadBson: 'Upload .bson',
    dropHint: 'Drag & drop any local .bson file (including mongodump streams) here',
    clearBtn: 'Clear',
    fileLoadedBadge: (name, size) => `File: ${name} (${size.toLocaleString()} B)`,
    outputFormatLabel: 'JSON Format',
    fmtCanonical: 'Canonical EJSON',
    fmtRelaxed: 'Relaxed JSON',
    fmtNdjson: 'NDJSON / JSONL',
    decodedOutputLabel: 'Decoded Extended JSON Output',
    downloadJson: 'Download',
    statBsonSize: 'BSON Size',
    statJsonSize: 'Minified JSON UTF-8',
    statDelta: 'Size Delta',
    statDocs: 'Documents',
    statFields: 'Elements',
    multiDocStreamBadge: (n) => `Multi-Doc Stream · ${n} docs`,
    docSelectorLabel: 'Inspect Document',
    docChip: (idx, size) => `Doc #${idx + 1} (${size} B)`,
    anatomyTitle: 'Interactive Byte Anatomy & Field Breakdown',
    anatomyEyebrow: 'HOVER OR CLICK ANY ELEMENT OR BYTE TO CROSS-HIGHLIGHT EXACT RANGES',
    legendSize: 'Doc Size (int32 LE)',
    legendType: 'Type Tag (0x..)',
    legendKey: 'C-String Key',
    legendValue: 'Payload Value',
    legendEoo: 'EOO (0x00)',
    hexGridTitle: 'Color-Coded Hex & ASCII Map',
    hexGridSubtitle: (shown, total) =>
      shown < total ? `Showing first ${shown} of ${total} bytes` : `${total} bytes`,
    showAllBytes: 'Show All Bytes',
    collapseBytes: 'Show First 512 B',
    hoverInspectorIdle: 'Hover or click a byte cell or table row to inspect its exact offset & encoding.',
    pinnedBadge: 'Pinned',
    unpinBtn: 'Unpin',
    tableTitle: 'Structured Field Breakdown',
    colOffset: 'Offset / Len',
    colType: 'BSON Type',
    colPath: 'Field Path',
    colValue: 'Decoded Value',
    oidPanelTitle: 'ObjectId (0x07) 12-Byte Anatomy',
    oidPanelEyebrow: '4B BIG-ENDIAN TIMESTAMP · 5B RANDOM · 3B COUNTER',
    oidCreated: 'Creation Time (UTC)',
    oidUnixSec: 'Unix Timestamp',
    oidRandom: '5-Byte Random',
    oidCounter: '3-Byte Counter',
    oidFieldLabel: 'Field',
    errorTitle: 'BSON Codec Error',
    emptyDecodeHint: 'Paste BSON Hex/Base64, upload a .bson file, or send encoded bytes from the Encode tab.',
    roleLabels: {
      size: 'Doc Size (int32 LE)',
      type: 'Type Tag',
      key: 'C-String Key',
      value: 'Payload Value',
      eoo: 'EOO (0x00)',
    },
  },
  'zh-CN': {
    tabEncode: '编码 (JSON → BSON)',
    tabDecode: '解码与字节剖析',
    encodeTitle: 'BSON 1.1 规范编码器',
    encodeEyebrow: 'JSON / MONGODB EXTENDED JSON V2 · 小端序二进制编码',
    decodeTitle: 'BSON 解码器与多文档流解析',
    decodeEyebrow: 'HEX · BASE64 · MONGODUMP .BSON 多文档连续流',
    presetUser: 'MongoDB 用户文档',
    presetOrder: '电商订单 (Int64)',
    presetSensor: '传感器事件 (正则/时间戳)',
    loadMultiDocSample: '载入双文档流示例',
    jsonInputLabel: 'JSON / Extended JSON v2 输入',
    jsonInputHint: '对象 { } → 单文档 BSON · 数组 [{ }, ...] → 连续多文档流',
    hexOutputLabel: '编码结果（十六进制 Hex）',
    b64OutputLabel: '编码结果（Base64）',
    groupedHexToggle: '按字节空格分组',
    downloadBson: '下载 .bson 文件',
    sendToInspector: '发送到剖析器',
    decodeInputLabel: 'BSON 二进制输入（Hex / Base64 / 拖入 .bson 文件）',
    decodeInputPlaceholderHex: '粘贴 BSON 十六进制字节（如 16 00 00 00 02 ...）或直接拖入本地 .bson 文件',
    decodeInputPlaceholderB64: '粘贴 Base64 编码的 BSON 数据，或直接拖入 .bson 文件',
    inputEncodingLabel: '输入编码',
    encAuto: '自动识别',
    encHex: '十六进制 Hex',
    encBase64: 'Base64',
    uploadBson: '上传 .bson',
    dropHint: '支持拖拽任意本地 .bson 文件（含 mongodump 导出的多文档流）到此处',
    clearBtn: '清空',
    fileLoadedBadge: (name, size) => `已加载文件：${name}（${size.toLocaleString()} B）`,
    outputFormatLabel: '输出格式',
    fmtCanonical: '标准 Extended JSON',
    fmtRelaxed: '宽松 Relaxed JSON',
    fmtNdjson: 'NDJSON / JSONL',
    decodedOutputLabel: '解码后的 Extended JSON 输出',
    downloadJson: '下载',
    statBsonSize: 'BSON 体积',
    statJsonSize: '压缩 JSON (UTF-8)',
    statDelta: '体积变化',
    statDocs: '文档数',
    statFields: '字段元素数',
    multiDocStreamBadge: (n) => `多文档流 · 共 ${n} 篇文档`,
    docSelectorLabel: '选择要剖析的文档',
    docChip: (idx, size) => `文档 #${idx + 1} (${size} B)`,
    anatomyTitle: '交互式彩色字节解剖与字段明细',
    anatomyEyebrow: '悬停或点击任意字段行或字节格，实时双向高亮精确字节区间',
    legendSize: '文档长度头 (int32 LE)',
    legendType: '类型标签 (0x..)',
    legendKey: 'C-String 键名',
    legendValue: '值载荷 Payload',
    legendEoo: '结束符 EOO (0x00)',
    hexGridTitle: '分色 Hex & ASCII 字节视图',
    hexGridSubtitle: (shown, total) =>
      shown < total ? `当前展示前 ${shown} / 共 ${total} 字节` : `共 ${total} 字节`,
    showAllBytes: '展开全部字节',
    collapseBytes: '收起至前 512 B',
    hoverInspectorIdle: '将鼠标悬停或点击任意字节格或字段行，查看精确偏移量与结构详情。',
    pinnedBadge: '已锁定',
    unpinBtn: '取消锁定',
    tableTitle: '结构化字段拆解表',
    colOffset: '偏移 / 长度',
    colType: 'BSON 类型',
    colPath: '字段路径',
    colValue: '解码值',
    oidPanelTitle: 'ObjectId (0x07) 12 字节结构拆解',
    oidPanelEyebrow: '4B 大端创建时间戳 · 5B 随机值 · 3B 计数器',
    oidCreated: '创建时间 (UTC)',
    oidUnixSec: 'Unix 时间戳（秒）',
    oidRandom: '5 字节随机值',
    oidCounter: '3 字节计数器',
    oidFieldLabel: '所属字段',
    errorTitle: 'BSON 编解码错误',
    emptyDecodeHint: '请粘贴 BSON Hex / Base64、上传本地 .bson 文件，或在编码页点击“发送到剖析器”。',
    roleLabels: {
      size: '文档长度头 (int32 LE)',
      type: '类型标签',
      key: 'C-String 键名',
      value: '值载荷',
      eoo: 'EOO (0x00)',
    },
  },
  ja: {
    tabEncode: 'エンコード (JSON → BSON)',
    tabDecode: 'デコード＆バイト解析',
    encodeTitle: 'BSON Spec 1.1 エンコーダ',
    encodeEyebrow: 'JSON / MONGODB EXTENDED JSON V2 · リトルエンディアン出力',
    decodeTitle: 'BSON デコーダ＆ストリーム解析',
    decodeEyebrow: 'HEX · BASE64 · MONGODUMP .BSON マルチドキュメント対応',
    presetUser: 'MongoDB ユーザー',
    presetOrder: 'EC 注文 (Int64)',
    presetSensor: 'センサーイベント',
    loadMultiDocSample: '2文書ストリーム例を読込',
    jsonInputLabel: 'JSON / Extended JSON v2 入力',
    jsonInputHint: 'オブジェクト { } → 単一 BSON · 配列 [{ }, ...] → 連結マルチドキュメント',
    hexOutputLabel: 'エンコード済み Hex',
    b64OutputLabel: 'エンコード済み Base64',
    groupedHexToggle: 'バイト区切り表示',
    downloadBson: '.bson を保存',
    sendToInspector: '解析ビューへ送る',
    decodeInputLabel: 'BSON バイナリ入力 (Hex / Base64 / .bson ドロップ)',
    decodeInputPlaceholderHex: 'BSON の Hex 文字列を貼り付けるか、ローカルの .bson ファイルをドロップ',
    decodeInputPlaceholderB64: 'Base64 形式の BSON を貼り付けるか、.bson ファイルをドロップ',
    inputEncodingLabel: '入力形式',
    encAuto: '自動判定',
    encHex: 'Hex',
    encBase64: 'Base64',
    uploadBson: '.bson 読込',
    dropHint: 'ローカルの .bson ファイル（mongodump 含む）をここへドラッグ＆ドロップ',
    clearBtn: 'クリア',
    fileLoadedBadge: (name, size) => `読込済: ${name} (${size.toLocaleString()} B)`,
    outputFormatLabel: '出力形式',
    fmtCanonical: 'Canonical EJSON',
    fmtRelaxed: 'Relaxed JSON',
    fmtNdjson: 'NDJSON / JSONL',
    decodedOutputLabel: 'デコード結果 (Extended JSON)',
    downloadJson: '保存',
    statBsonSize: 'BSON サイズ',
    statJsonSize: '圧縮 JSON (UTF-8)',
    statDelta: 'サイズ差分',
    statDocs: 'ドキュメント数',
    statFields: '要素数',
    multiDocStreamBadge: (n) => `マルチドキュメント · ${n} 件`,
    docSelectorLabel: '解析するドキュメント',
    docChip: (idx, size) => `Doc #${idx + 1} (${size} B)`,
    anatomyTitle: 'インタラクティブ色分けバイト解剖＆フィールド一覧',
    anatomyEyebrow: '要素またはバイトをホバー／クリックして正確なバイト範囲を連動ハイライト',
    legendSize: '文書長 (int32 LE)',
    legendType: '型タグ (0x..)',
    legendKey: 'C-String キー',
    legendValue: '値ペイロード',
    legendEoo: 'EOO (0x00)',
    hexGridTitle: '色分け Hex & ASCII マップ',
    hexGridSubtitle: (shown, total) =>
      shown < total ? `先頭 ${shown} / 全 ${total} バイトを表示` : `全 ${total} バイト`,
    showAllBytes: '全バイトを表示',
    collapseBytes: '先頭 512 B に戻す',
    hoverInspectorIdle: 'バイトセルまたはフィールド行をホバー／クリックすると詳細オフセットを表示します。',
    pinnedBadge: '固定中',
    unpinBtn: '固定解除',
    tableTitle: '構造化フィールド解析テーブル',
    colOffset: 'オフセット / 長さ',
    colType: 'BSON 型',
    colPath: 'フィールドパス',
    colValue: 'デコード値',
    oidPanelTitle: 'ObjectId (0x07) 12 バイト構造解析',
    oidPanelEyebrow: '4B ビッグエンディアン時刻 · 5B 乱数 · 3B カウンタ',
    oidCreated: '作成日時 (UTC)',
    oidUnixSec: 'Unix タイムスタンプ',
    oidRandom: '5 バイト乱数',
    oidCounter: '3 バイトカウンタ',
    oidFieldLabel: '対象フィールド',
    errorTitle: 'BSON コーデックエラー',
    emptyDecodeHint: 'Hex / Base64 を貼り付けるか .bson ファイルを読み込み、またはエンコードから送信してください。',
    roleLabels: {
      size: '文書長 (int32 LE)',
      type: '型タグ',
      key: 'C-String キー',
      value: '値ペイロード',
      eoo: 'EOO (0x00)',
    },
  },
}

// ============================================================================
// Theme-Adaptive Byte Role Styling (Light, Dark, E-Ink compatible via CSS vars)
// ============================================================================

const ROLE_CELL_STYLE: Record<ByteRole, string> = {
  size: 'border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)]/18 text-[var(--pt-ink)] font-bold border-solid',
  type: 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/22 text-[var(--pt-accent)] font-bold border-solid',
  key: 'border-[var(--pt-warning)] bg-[var(--pt-warning)]/16 text-[var(--pt-ink)] border-dashed',
  value: 'border-[var(--pt-success)]/65 bg-[var(--pt-success)]/12 text-[var(--pt-ink-soft)] border-solid',
  eoo: 'border-[var(--pt-danger)] bg-[var(--pt-danger)]/20 text-[var(--pt-danger)] font-bold border-dotted',
}

const ROLE_CHIP_STYLE: Record<ByteRole, string> = {
  size: 'border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)]/18 text-[var(--pt-ink)] border-solid',
  type: 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/20 text-[var(--pt-accent)] border-solid',
  key: 'border-[var(--pt-warning)] bg-[var(--pt-warning)]/16 text-[var(--pt-ink)] border-dashed',
  value: 'border-[var(--pt-success)] bg-[var(--pt-success)]/14 text-[var(--pt-ink)] border-solid',
  eoo: 'border-[var(--pt-danger)] bg-[var(--pt-danger)]/18 text-[var(--pt-danger)] border-dotted',
}

// ============================================================================
// Component
// ============================================================================

export function BsonCodecInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [tab, setTab] = useState<TabMode>('encode')

  // Encode state
  const [jsonInput, setJsonInput] = useState<string>('')
  const [groupedHex, setGroupedHex] = useState<boolean>(true)

  // Decode state
  const [decodeEncoding, setDecodeEncoding] = useState<DecodeInputEncoding>('auto')
  const sampleDecodeHex = useMemo(() => {
    try {
      const parsed = JSON.parse(PRESET_JSON.user) as Record<string, unknown>
      return bytesToHex(encodeBsonDocument(parsed), true)
    } catch {
      return ''
    }
  }, [])
  const [decodeText, setDecodeText] = useState<string>('')
  const [uploadedFile, setUploadedFile] = useState<UploadedBsonFile | null>(null)
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const [outputMode, setOutputMode] = useState<OutputJsonMode>('canonical')
  const [selectedDocIndex, setSelectedDocIndex] = useState<number>(0)

  // Interactive Byte Anatomy state
  const [pinnedFieldId, setPinnedFieldId] = useState<string | null>(null)
  const [hoveredFieldId, setHoveredFieldId] = useState<string | null>(null)
  const [hoveredByteRel, setHoveredByteRel] = useState<number | null>(null)
  const [expandAllBytes, setExpandAllBytes] = useState<boolean>(false)

  // ---------- Encode Computation ----------
  const encodeResult = useMemo(() => {
    const trimmed = jsonInput.trim()
    if (!trimmed) {
      return {
        bytes: new Uint8Array(0),
        hex: '',
        base64: '',
        jsonUtf8Size: 0,
        docCount: 0,
        error: null as string | null,
      }
    }
    try {
      const parsed: unknown = JSON.parse(trimmed)
      const { bytes, docCount } = encodeJsonInputToBson(parsed)
      const minifiedJson = JSON.stringify(parsed)
      const jsonUtf8Size = UTF8_ENC.encode(minifiedJson).byteLength
      return {
        bytes,
        hex: bytesToHex(bytes, groupedHex),
        base64: bytesToBase64(bytes),
        jsonUtf8Size,
        docCount,
        error: null as string | null,
      }
    } catch (err) {
      return {
        bytes: new Uint8Array(0),
        hex: '',
        base64: '',
        jsonUtf8Size: 0,
        docCount: 0,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }, [jsonInput, groupedHex])

  // ---------- Decode Computation ----------
  const decodeResult = useMemo(() => {
    try {
      let bytes: Uint8Array
      let detected: 'hex' | 'base64' | 'file' = 'hex'

      if (uploadedFile) {
        bytes = uploadedFile.bytes
        detected = 'file'
      } else {
        const parsed = parseDecodeInput(decodeText, decodeEncoding)
        bytes = parsed.bytes
        detected = parsed.detected
      }

      if (bytes.length === 0) {
        return {
          bytes,
          detected,
          docs: [] as DecodedBsonDocument[],
          outputText: '',
          jsonUtf8Size: 0,
          totalFields: 0,
          error: null as string | null,
        }
      }

      const docs = decodeBsonStream(bytes)
      const totalFields = docs.reduce((acc, d) => acc + d.fields.length, 0)

      let outputText = ''
      if (outputMode === 'ndjson') {
        outputText = docs.map((d) => JSON.stringify(d.relaxed)).join('\n')
      } else if (outputMode === 'canonical') {
        const payload = docs.length === 1 ? docs[0].canonical : docs.map((d) => d.canonical)
        outputText = JSON.stringify(payload, null, 2)
      } else {
        const payload = docs.length === 1 ? docs[0].relaxed : docs.map((d) => d.relaxed)
        outputText = JSON.stringify(payload, null, 2)
      }

      const compactForSize =
        docs.length === 1
          ? JSON.stringify(docs[0].relaxed)
          : JSON.stringify(docs.map((d) => d.relaxed))
      const jsonUtf8Size = UTF8_ENC.encode(compactForSize).byteLength

      return {
        bytes,
        detected,
        docs,
        outputText,
        jsonUtf8Size,
        totalFields,
        error: null as string | null,
      }
    } catch (err) {
      return {
        bytes: new Uint8Array(0),
        detected: 'hex' as const,
        docs: [] as DecodedBsonDocument[],
        outputText: '',
        jsonUtf8Size: 0,
        totalFields: 0,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }, [decodeText, decodeEncoding, uploadedFile, outputMode])

  const safeDocIndex =
    decodeResult.docs.length > 0
      ? Math.min(selectedDocIndex, decodeResult.docs.length - 1)
      : 0
  const activeDoc = decodeResult.docs[safeDocIndex] ?? null

  const activeFieldId = hoveredFieldId ?? pinnedFieldId
  const activeField = useMemo(() => {
    if (!activeDoc || !activeFieldId) return null
    return activeDoc.fields.find((f) => f.id === activeFieldId) ?? null
  }, [activeDoc, activeFieldId])

  const activeDocBytes = useMemo(() => {
    if (!activeDoc) return new Uint8Array(0)
    return decodeResult.bytes.subarray(activeDoc.startOffset, activeDoc.endOffset)
  }, [activeDoc, decodeResult.bytes])

  const visibleByteCount = useMemo(() => {
    if (expandAllBytes || activeDocBytes.length <= 512) return activeDocBytes.length
    return 512
  }, [activeDocBytes.length, expandAllBytes])

  const hexRows = useMemo(() => {
    const rows: number[] = []
    for (let i = 0; i < visibleByteCount; i += 16) rows.push(i)
    return rows
  }, [visibleByteCount])

  const hoveredByteMeta =
    activeDoc && hoveredByteRel !== null ? activeDoc.byteMap[hoveredByteRel] ?? null : null

  // ---------- Handlers ----------
  const handleSendToInspector = () => {
    if (encodeResult.bytes.length === 0) return
    setUploadedFile(null)
    setDecodeEncoding('hex')
    setDecodeText(bytesToHex(encodeResult.bytes, true))
    setSelectedDocIndex(0)
    setPinnedFieldId(null)
    setHoveredFieldId(null)
    setExpandAllBytes(false)
    setTab('decode')
  }

  const handleLoadFile = async (file: File) => {
    const ab = await file.arrayBuffer()
    const bytes = new Uint8Array(ab)
    setUploadedFile({ name: file.name, bytes })
    if (bytes.length <= 16384) {
      setDecodeEncoding('hex')
      setDecodeText(bytesToHex(bytes, true))
    } else {
      setDecodeText('')
    }
    setSelectedDocIndex(0)
    setPinnedFieldId(null)
    setHoveredFieldId(null)
    setExpandAllBytes(false)
    setTab('decode')
  }

  const handleClearDecode = () => {
    setUploadedFile(null)
    setDecodeText('')
    setSelectedDocIndex(0)
    setPinnedFieldId(null)
    setHoveredFieldId(null)
  }

  const handleLoadMultiDocSample = () => {
    setUploadedFile(null)
    setDecodeEncoding('hex')
    setDecodeText(buildMultiDocSampleHex())
    setSelectedDocIndex(0)
    setPinnedFieldId(null)
    setHoveredFieldId(null)
    setExpandAllBytes(false)
  }

  const activeBsonSize =
    tab === 'encode' ? encodeResult.bytes.byteLength : decodeResult.bytes.byteLength
  const activeJsonSize =
    tab === 'encode' ? encodeResult.jsonUtf8Size : decodeResult.jsonUtf8Size
  const activeDocCount =
    tab === 'encode' ? encodeResult.docCount : decodeResult.docs.length
  const deltaStr = formatByteDelta(activeBsonSize, activeJsonSize)
  const deltaTone: 'success' | 'neutral' | 'accent' =
    activeJsonSize === 0
      ? 'neutral'
      : activeBsonSize <= activeJsonSize
        ? 'success'
        : 'accent'

  return (
    <div className="space-y-4">
      {/* Top KPI Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statBsonSize}
          value={activeBsonSize > 0 ? `${activeBsonSize.toLocaleString()} B` : '—'}
        />
        <StatTile
          label={copy.statJsonSize}
          value={activeJsonSize > 0 ? `${activeJsonSize.toLocaleString()} B` : '—'}
        />
        <StatTile
          label={copy.statDelta}
          value={activeJsonSize > 0 ? deltaStr : '—'}
          sub={
            activeJsonSize > 0
              ? `${activeBsonSize} B vs ${activeJsonSize} B`
              : undefined
          }
        />
        <StatTile
          label={tab === 'decode' ? `${copy.statDocs} / ${copy.statFields}` : copy.statDocs}
          value={
            tab === 'decode'
              ? `${decodeResult.docs.length} / ${decodeResult.totalFields}`
              : activeDocCount
          }
        />
      </div>

      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolButton
            variant={tab === 'encode' ? 'primary' : 'ghost'}
            size="md"
            onClick={() => setTab('encode')}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>{copy.tabEncode}</span>
          </ToolButton>
          <ToolButton
            variant={tab === 'decode' ? 'primary' : 'ghost'}
            size="md"
            onClick={() => setTab('decode')}
          >
            <Binary className="h-3.5 w-3.5" />
            <span>{copy.tabDecode}</span>
          </ToolButton>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeDocCount > 1 && (
            <ToolBadge tone="accent2">
              <Layers className="h-3 w-3" />
              <span>{copy.multiDocStreamBadge(activeDocCount)}</span>
            </ToolBadge>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".bson,application/bson,application/octet-stream"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void handleLoadFile(f)
              e.currentTarget.value = ''
            }}
          />
          <ToolButton
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{copy.uploadBson}</span>
          </ToolButton>
        </div>
      </div>

      {/* ================= TAB 1: ENCODE ================= */}
      {tab === 'encode' && (
        <ToolPanel
          title={copy.encodeTitle}
          eyebrow={copy.encodeEyebrow}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setJsonInput(PRESET_JSON.user)}
              >
                <Sparkles className="h-3 w-3" />
                <span>{copy.presetUser}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setJsonInput(PRESET_JSON.order)}
              >
                <Sparkles className="h-3 w-3" />
                <span>{copy.presetOrder}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setJsonInput(PRESET_JSON.sensor)}
              >
                <Sparkles className="h-3 w-3" />
                <span>{copy.presetSensor}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <ToolField label={copy.jsonInputLabel} hint={copy.jsonInputHint}>
              <ToolTextarea
                rows={16}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder={PRESET_JSON.user}
                spellCheck={false}
                className="pt-mono text-xs leading-relaxed"
              />
            </ToolField>

            <div className="flex flex-col gap-3.5">
              <ToolField
                label={copy.hexOutputLabel}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    {encodeResult.jsonUtf8Size > 0 && (
                      <ToolBadge tone={deltaTone}>
                        {encodeResult.bytes.byteLength} B ({deltaStr})
                      </ToolBadge>
                    )}
                    <ToolToggle
                      checked={groupedHex}
                      onChange={setGroupedHex}
                      label={copy.groupedHexToggle}
                    />
                  </div>
                }
              >
                <CodeOutput
                  value={encodeResult.hex}
                  className="max-h-48 min-h-[108px] overflow-auto"
                />
              </ToolField>

              <ToolField label={copy.b64OutputLabel}>
                <CodeOutput
                  value={encodeResult.base64}
                  className="max-h-36 min-h-[84px] overflow-auto"
                />
              </ToolField>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <ToolButton
                  variant="primary"
                  size="md"
                  disabled={encodeResult.bytes.byteLength === 0}
                  onClick={handleSendToInspector}
                >
                  <span>{copy.sendToInspector}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="md"
                  disabled={encodeResult.bytes.byteLength === 0}
                  onClick={() =>
                    downloadBlob(
                      encodeResult.bytes.slice().buffer,
                      encodeResult.docCount > 1 ? 'stream.bson' : 'document.bson',
                      'application/octet-stream',
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadBson}</span>
                </ToolButton>
              </div>
            </div>
          </div>

          {encodeResult.error && (
            <div className="mt-3 flex items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2.5 text-xs text-[var(--pt-danger)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-bold">{copy.errorTitle}</div>
                <div className="pt-mono mt-0.5">{encodeResult.error}</div>
              </div>
            </div>
          )}
        </ToolPanel>
      )}

      {/* ================= TAB 2: DECODE & BYTE INSPECTOR ================= */}
      {tab === 'decode' && (
        <>
          <ToolPanel
            title={copy.decodeTitle}
            eyebrow={copy.decodeEyebrow}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={handleLoadMultiDocSample}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>{copy.loadMultiDocSample}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={handleClearDecode}>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.clearBtn}</span>
                </ToolButton>
              </div>
            }
          >
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Left: Input + Drag-and-Drop .bson zone */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="pt-label">{copy.decodeInputLabel}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.inputEncodingLabel}
                    </span>
                    <ToolSelect
                      size="sm"
                      value={decodeEncoding}
                      onChange={(e) => {
                        setUploadedFile(null)
                        setDecodeEncoding(e.target.value as DecodeInputEncoding)
                      }}
                      className="w-auto max-w-full"
                    >
                      <option value="auto">{copy.encAuto}</option>
                      <option value="hex">{copy.encHex}</option>
                      <option value="base64">{copy.encBase64}</option>
                    </ToolSelect>
                  </div>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setIsDragging(false)
                    const file = e.dataTransfer.files?.[0]
                    if (file) void handleLoadFile(file)
                  }}
                  className={cn(
                    'border p-2 transition-colors',
                    isDragging
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]',
                  )}
                >
                  {uploadedFile && (
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 pt-mono font-semibold text-[var(--pt-ink)]">
                        <FileCode2 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                        {copy.fileLoadedBadge(uploadedFile.name, uploadedFile.bytes.byteLength)}
                      </span>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setUploadedFile(null)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </ToolButton>
                    </div>
                  )}

                  <ToolTextarea
                    rows={10}
                    value={decodeText}
                    onChange={(e) => {
                      setUploadedFile(null)
                      setDecodeText(e.target.value)
                      setSelectedDocIndex(0)
                      setPinnedFieldId(null)
                    }}
                    spellCheck={false}
                    placeholder={
                      decodeEncoding === 'base64'
                        ? copy.decodeInputPlaceholderB64
                        : sampleDecodeHex || copy.decodeInputPlaceholderHex
                    }
                    className="pt-mono text-xs leading-relaxed"
                  />
                  <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-xs text-[var(--pt-ink-muted)]">
                    <span>{copy.dropHint}</span>
                    {!uploadedFile && decodeResult.bytes.length > 0 && (
                      <ToolBadge tone="neutral">{decodeResult.detected}</ToolBadge>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Decoded JSON Output + Format Toggle */}
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="pt-label">{copy.decodedOutputLabel}</span>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['canonical', 'relaxed', 'ndjson'] as const).map((mode) => (
                      <ToolButton
                        key={mode}
                        variant={outputMode === mode ? 'secondary' : 'ghost'}
                        size="sm"
                        onClick={() => setOutputMode(mode)}
                      >
                        {mode === 'canonical'
                          ? copy.fmtCanonical
                          : mode === 'relaxed'
                            ? copy.fmtRelaxed
                            : copy.fmtNdjson}
                      </ToolButton>
                    ))}
                  </div>
                </div>

                <CodeOutput
                  value={decodeResult.outputText}
                  placeholder={copy.emptyDecodeHint}
                  copyable={false}
                  className="max-h-[268px] min-h-[224px] flex-1 overflow-auto"
                />

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <CopyButton value={decodeResult.outputText} />
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={!decodeResult.outputText}
                    onClick={() =>
                      downloadBlob(
                        decodeResult.outputText,
                        outputMode === 'ndjson' ? 'decoded.ndjson' : 'decoded.json',
                        outputMode === 'ndjson'
                          ? 'application/x-ndjson'
                          : 'application/json',
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {copy.downloadJson} {outputMode === 'ndjson' ? '.ndjson' : '.json'}
                    </span>
                  </ToolButton>
                </div>
              </div>
            </div>

            {decodeResult.error && (
              <div className="mt-3 flex items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2.5 text-xs text-[var(--pt-danger)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-bold">{copy.errorTitle}</div>
                  <div className="pt-mono mt-0.5">{decodeResult.error}</div>
                </div>
              </div>
            )}
          </ToolPanel>

          {/* ================= INTERACTIVE BYTE ANATOMY VIEW ================= */}
          {activeDoc && (
            <ToolPanel
              title={copy.anatomyTitle}
              eyebrow={copy.anatomyEyebrow}
              actions={
                decodeResult.docs.length > 1 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.docSelectorLabel}:
                    </span>
                    {decodeResult.docs.map((d) => (
                      <ToolButton
                        key={d.docIndex}
                        variant={d.docIndex === safeDocIndex ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={() => {
                          setSelectedDocIndex(d.docIndex)
                          setPinnedFieldId(null)
                          setHoveredFieldId(null)
                          setHoveredByteRel(null)
                          setExpandAllBytes(false)
                        }}
                      >
                        {copy.docChip(d.docIndex, d.byteLength)}
                      </ToolButton>
                    ))}
                  </div>
                ) : undefined
              }
            >
              {/* Color-Coded Anatomy Legend */}
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {(
                    [
                      ['size', copy.legendSize],
                      ['type', copy.legendType],
                      ['key', copy.legendKey],
                      ['value', copy.legendValue],
                      ['eoo', copy.legendEoo],
                    ] as Array<[ByteRole, string]>
                  ).map(([role, label]) => (
                    <span
                      key={role}
                      className={cn(
                        'inline-flex items-center gap-1.5 border px-2 py-0.5 pt-mono text-xs font-medium',
                        ROLE_CHIP_STYLE[role],
                      )}
                    >
                      {label}
                    </span>
                  ))}
                </div>

                {pinnedFieldId && (
                  <div className="flex items-center gap-1.5">
                    <ToolBadge tone="accent">{copy.pinnedBadge}</ToolBadge>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => setPinnedFieldId(null)}
                    >
                      {copy.unpinBtn}
                    </ToolButton>
                  </div>
                )}
              </div>

              {/* Active Selection / Hover Status Bar */}
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs">
                {hoveredByteRel !== null && hoveredByteMeta ? (
                  <div className="flex flex-wrap items-center gap-2 pt-mono">
                    <ToolBadge tone="accent2">
                      0x{(activeDoc.startOffset + hoveredByteRel).toString(16).padStart(4, '0')}
                    </ToolBadge>
                    <span className="font-bold text-[var(--pt-ink)]">
                      0x{activeDocBytes[hoveredByteRel].toString(16).padStart(2, '0').toUpperCase()}
                    </span>
                    <span
                      className={cn(
                        'border px-1.5 py-0.5 text-xs',
                        ROLE_CHIP_STYLE[hoveredByteMeta.role],
                      )}
                    >
                      {copy.roleLabels[hoveredByteMeta.role]}
                    </span>
                    <span className="text-[var(--pt-ink-soft)]">{hoveredByteMeta.label}</span>
                  </div>
                ) : activeField ? (
                  <div className="flex flex-wrap items-center gap-2 pt-mono">
                    <ToolBadge tone="accent">{activeField.typeHex}</ToolBadge>
                    <span className="font-bold text-[var(--pt-ink)]">{activeField.path}</span>
                    <span className="text-[var(--pt-ink-muted)]">
                      [0x{activeField.startOffset.toString(16).padStart(4, '0')}..0x
                      {(activeField.endOffset - 1).toString(16).padStart(4, '0')}] (
                      {activeField.endOffset - activeField.startOffset} B)
                    </span>
                    <span className="truncate text-[var(--pt-ink-soft)]">
                      = {activeField.displayValue}
                    </span>
                  </div>
                ) : (
                  <span className="text-[var(--pt-ink-muted)]">{copy.hoverInspectorIdle}</span>
                )}
              </div>

              {/* Split View: Interactive Hex Grid + Structured Field Breakdown Table */}
              <div className="grid gap-4 xl:grid-cols-12">
                {/* Interactive Color-Coded 16-Col Hex + ASCII Grid */}
                <div className="xl:col-span-6">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="pt-label">{copy.hexGridTitle}</span>
                    <div className="flex items-center gap-2">
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {copy.hexGridSubtitle(visibleByteCount, activeDocBytes.length)}
                      </span>
                      {activeDocBytes.length > 512 && (
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => setExpandAllBytes((v) => !v)}
                        >
                          {expandAllBytes ? copy.collapseBytes : copy.showAllBytes}
                        </ToolButton>
                      )}
                    </div>
                  </div>

                  <div className="max-h-[460px] overflow-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2.5 pt-mono text-xs">
                    <div className="min-w-[500px] space-y-1">
                      {hexRows.map((rowStart) => {
                        const rowEnd = Math.min(rowStart + 16, visibleByteCount)
                        const absRowOffset = activeDoc.startOffset + rowStart
                        return (
                          <div
                            key={rowStart}
                            className="grid grid-cols-[44px_1fr_118px] items-center gap-2"
                          >
                            {/* Offset */}
                            <span className="select-none text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {absRowOffset.toString(16).padStart(4, '0')}
                            </span>

                            {/* 16 Color-Coded Byte Cells */}
                            <div className="flex items-center gap-0.5">
                              {Array.from({ length: 16 }, (_, col) => {
                                const relIdx = rowStart + col
                                if (relIdx >= rowEnd) {
                                  return (
                                    <span
                                      key={col}
                                      className={cn(
                                        'inline-block w-[22px] text-center',
                                        col === 8 && 'ml-1.5',
                                      )}
                                    />
                                  )
                                }
                                const absIdx = activeDoc.startOffset + relIdx
                                const b = activeDocBytes[relIdx]
                                const meta = activeDoc.byteMap[relIdx]
                                const inActiveField =
                                  activeField !== null &&
                                  absIdx >= activeField.startOffset &&
                                  absIdx < activeField.endOffset

                                return (
                                  <button
                                    key={col}
                                    type="button"
                                    onMouseEnter={() => {
                                      setHoveredByteRel(relIdx)
                                      if (meta?.fieldId) setHoveredFieldId(meta.fieldId)
                                    }}
                                    onMouseLeave={() => {
                                      setHoveredByteRel(null)
                                      setHoveredFieldId(null)
                                    }}
                                    onClick={() => {
                                      if (!meta?.fieldId) return
                                      setPinnedFieldId((prev) =>
                                        prev === meta.fieldId ? null : meta.fieldId,
                                      )
                                    }}
                                    title={`0x${absIdx.toString(16).padStart(4, '0')} · ${meta?.label ?? ''}`}
                                    className={cn(
                                      'inline-flex h-[20px] w-[22px] cursor-pointer items-center justify-center border text-[0.75rem] leading-none transition-transform',
                                      col === 8 && 'ml-1.5',
                                      ROLE_CELL_STYLE[meta?.role ?? 'value'],
                                      inActiveField &&
                                        'z-10 scale-105 ring-2 ring-[var(--pt-ink)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] border-[var(--pt-accent)] font-bold',
                                    )}
                                  >
                                    {b.toString(16).padStart(2, '0')}
                                  </button>
                                )
                              })}
                            </div>

                            {/* ASCII Sidebar */}
                            <div className="select-none border-l border-[var(--pt-border-subtle)] pl-2 tracking-tight text-[var(--pt-ink-muted)]">
                              {Array.from({ length: rowEnd - rowStart }, (_, col) => {
                                const relIdx = rowStart + col
                                const absIdx = activeDoc.startOffset + relIdx
                                const b = activeDocBytes[relIdx]
                                const ch = b >= 32 && b <= 126 ? String.fromCharCode(b) : '·'
                                const inActiveField =
                                  activeField !== null &&
                                  absIdx >= activeField.startOffset &&
                                  absIdx < activeField.endOffset
                                return (
                                  <span
                                    key={col}
                                    className={cn(
                                      inActiveField &&
                                        'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] font-bold',
                                    )}
                                  >
                                    {ch}
                                  </span>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Structured Field Breakdown Table */}
                <div className="xl:col-span-6">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="pt-label">{copy.tableTitle}</span>
                    <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {activeDoc.fields.length} {copy.statFields}
                    </span>
                  </div>

                  <div className="max-h-[460px] overflow-auto border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-[var(--pt-surface-alt)]">
                        <tr className="border-b border-[var(--pt-border)] text-[0.75rem] uppercase tracking-wider text-[var(--pt-ink-muted)]">
                          <th className="px-2 py-2">{copy.colOffset}</th>
                          <th className="px-2 py-2">{copy.colType}</th>
                          <th className="px-2 py-2">{copy.colPath}</th>
                          <th className="px-2 py-2">{copy.colValue}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono">
                        {activeDoc.fields.map((field) => {
                          const isHighlighted = activeFieldId === field.id
                          const isPinned = pinnedFieldId === field.id
                          const len = field.endOffset - field.startOffset
                          return (
                            <tr
                              key={field.id}
                              onMouseEnter={() => setHoveredFieldId(field.id)}
                              onMouseLeave={() => setHoveredFieldId(null)}
                              onClick={() =>
                                setPinnedFieldId((prev) => (prev === field.id ? null : field.id))
                              }
                              className={cn(
                                'cursor-pointer transition-colors',
                                isHighlighted
                                  ? 'bg-[var(--pt-accent-soft)]'
                                  : 'hover:bg-[var(--pt-surface-alt)]',
                              )}
                            >
                              <td className="whitespace-nowrap px-2 py-1.5 text-xs text-[var(--pt-ink-muted)]">
                                0x{field.startOffset.toString(16).padStart(4, '0')}
                                <span className="ml-1 opacity-75">(+{len})</span>
                              </td>
                              <td className="whitespace-nowrap px-2 py-1.5">
                                <ToolBadge
                                  tone={
                                    field.typeCode === 0x07
                                      ? 'accent'
                                      : field.typeCode === 0x03 || field.typeCode === 0x04
                                        ? 'accent2'
                                        : 'neutral'
                                  }
                                >
                                  {field.typeHex} {field.typeName}
                                </ToolBadge>
                              </td>
                              <td className="whitespace-nowrap px-2 py-1.5 font-semibold text-[var(--pt-ink)]">
                                <span
                                  style={{ paddingLeft: `${field.depth * 12}px` }}
                                  className="inline-flex items-center gap-1"
                                >
                                  {isPinned && (
                                    <span className="inline-block h-1.5 w-1.5 bg-[var(--pt-accent)]" />
                                  )}
                                  {field.path}
                                </span>
                              </td>
                              <td
                                className="max-w-[210px] truncate px-2 py-1.5 text-[var(--pt-ink-soft)]"
                                title={field.displayValue}
                              >
                                {field.displayValue}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* ObjectId (0x07) Timestamp & Byte Breakdown Cards */}
              {activeDoc.objectIds.length > 0 && (
                <div className="mt-4 border-t border-[var(--pt-border-subtle)] pt-4">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Fingerprint className="h-4 w-4 text-[var(--pt-accent)]" />
                      <div>
                        <div className="pt-display text-sm font-bold text-[var(--pt-ink)]">
                          {copy.oidPanelTitle}
                        </div>
                        <div className="pt-label text-[0.75rem]">{copy.oidPanelEyebrow}</div>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {activeDoc.objectIds.map(({ fieldId, path, info }) => {
                      const isActive = activeFieldId === fieldId
                      return (
                        <button
                          key={fieldId}
                          type="button"
                          onMouseEnter={() => setHoveredFieldId(fieldId)}
                          onMouseLeave={() => setHoveredFieldId(null)}
                          onClick={() =>
                            setPinnedFieldId((prev) => (prev === fieldId ? null : fieldId))
                          }
                          className={cn(
                            'cursor-pointer border p-3 text-left transition-colors',
                            isActive
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-border-strong)]',
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                              {copy.oidFieldLabel}: {path}
                            </span>
                            <ToolBadge tone="accent">0x07 ObjectId</ToolBadge>
                          </div>

                          {/* 3-segment visual byte split */}
                          <div className="mt-2 flex flex-wrap items-center gap-1 pt-mono text-xs">
                            <span className="border border-[var(--pt-accent)] bg-[var(--pt-accent)]/15 px-1.5 py-0.5 font-bold text-[var(--pt-accent)]">
                              {info.hex.slice(0, 8)}
                            </span>
                            <span className="border border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)]/15 px-1.5 py-0.5 text-[var(--pt-ink)]">
                              {info.hex.slice(8, 18)}
                            </span>
                            <span className="border border-[var(--pt-success)] bg-[var(--pt-success)]/15 px-1.5 py-0.5 text-[var(--pt-ink)]">
                              {info.hex.slice(18, 24)}
                            </span>
                          </div>

                          <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                            <div className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-2 py-1.5">
                              <div className="flex items-center gap-1 text-[var(--pt-ink-muted)]">
                                <Clock className="h-3 w-3" />
                                <span>{copy.oidCreated}</span>
                              </div>
                              <div className="pt-mono mt-0.5 font-semibold text-[var(--pt-ink)]">
                                {info.isoDate}
                              </div>
                            </div>
                            <div className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-2 py-1.5">
                              <div className="text-[var(--pt-ink-muted)]">{copy.oidUnixSec}</div>
                              <div className="pt-mono mt-0.5 font-semibold text-[var(--pt-ink)]">
                                {info.timestampSec} (0x{info.hex.slice(0, 8)})
                              </div>
                            </div>
                            <div className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-2 py-1.5">
                              <div className="text-[var(--pt-ink-muted)]">{copy.oidRandom}</div>
                              <div className="pt-mono mt-0.5 font-semibold text-[var(--pt-ink)]">
                                0x{info.randomHex}
                              </div>
                            </div>
                            <div className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-2 py-1.5">
                              <div className="text-[var(--pt-ink-muted)]">{copy.oidCounter}</div>
                              <div className="pt-mono mt-0.5 font-semibold text-[var(--pt-ink)]">
                                #{info.counterNum.toLocaleString()} (0x{info.counterHex})
                              </div>
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </ToolPanel>
          )}
        </>
      )}
    </div>
  )
}
