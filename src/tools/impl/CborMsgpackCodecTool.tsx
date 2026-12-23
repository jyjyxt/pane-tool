import {
  ArrowLeftRight,
  Binary,
  Download,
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

type CodecFormat = 'msgpack' | 'cbor'
type Direction = 'encode' | 'decode'
type BinaryInputMode = 'hex' | 'base64'

interface ByteToken {
  offset: number
  length: number
  hex: string
  typeLabel: string
  summary: string
  depth: number
}

// ---------- Binary Helpers ----------

function bytesToHex(bytes: Uint8Array, spaced = true): string {
  const arr = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
  return spaced ? arr.join(' ') : arr.join('')
}

function hexToBytes(raw: string): Uint8Array {
  const clean = raw.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '')
  if (clean.length === 0) return new Uint8Array(0)
  if (clean.length % 2 !== 0) throw new Error('Odd number of hex characters')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function base64ToBytes(raw: string): Uint8Array {
  const clean = raw.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(clean)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function downloadBytes(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

// ---------- MessagePack Encoder & Annotated Decoder ----------

function encodeMsgPack(val: unknown): Uint8Array {
  const out: number[] = []
  const textEnc = new TextEncoder()

  const pushUint16 = (n: number) => out.push((n >> 8) & 0xff, n & 0xff)
  const pushUint32 = (n: number) =>
    out.push((n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff)

  const write = (v: unknown) => {
    if (v === null || v === undefined) {
      out.push(0xc0)
    } else if (typeof v === 'boolean') {
      out.push(v ? 0xc3 : 0xc2)
    } else if (typeof v === 'number') {
      if (Number.isInteger(v)) {
        if (v >= 0 && v <= 0x7f) {
          out.push(v)
        } else if (v < 0 && v >= -32) {
          out.push(v & 0xff)
        } else if (v >= 0 && v <= 0xff) {
          out.push(0xcc, v)
        } else if (v >= 0 && v <= 0xffff) {
          out.push(0xcd)
          pushUint16(v)
        } else if (v >= 0 && v <= 0xffffffff) {
          out.push(0xce)
          pushUint32(v)
        } else if (v >= -128 && v < 0) {
          out.push(0xd0, v & 0xff)
        } else if (v >= -32768 && v < 0) {
          out.push(0xd1)
          pushUint16(v & 0xffff)
        } else if (v >= -2147483648 && v < 0) {
          out.push(0xd2)
          pushUint32(v >>> 0)
        } else {
          out.push(0xcb)
          const buf = new ArrayBuffer(8)
          new DataView(buf).setFloat64(0, v, false)
          out.push(...new Uint8Array(buf))
        }
      } else {
        out.push(0xcb)
        const buf = new ArrayBuffer(8)
        new DataView(buf).setFloat64(0, v, false)
        out.push(...new Uint8Array(buf))
      }
    } else if (typeof v === 'string') {
      const utf8 = textEnc.encode(v)
      const len = utf8.length
      if (len <= 31) out.push(0xa0 | len)
      else if (len <= 0xff) out.push(0xd9, len)
      else if (len <= 0xffff) {
        out.push(0xda)
        pushUint16(len)
      } else {
        out.push(0xdb)
        pushUint32(len)
      }
      for (const b of utf8) out.push(b)
    } else if (Array.isArray(v)) {
      const len = v.length
      if (len <= 15) out.push(0x90 | len)
      else if (len <= 0xffff) {
        out.push(0xdc)
        pushUint16(len)
      } else {
        out.push(0xdd)
        pushUint32(len)
      }
      for (const item of v) write(item)
    } else if (typeof v === 'object') {
      const entries = Object.entries(v as Record<string, unknown>)
      const len = entries.length
      if (len <= 15) out.push(0x80 | len)
      else if (len <= 0xffff) {
        out.push(0xde)
        pushUint16(len)
      } else {
        out.push(0xdf)
        pushUint32(len)
      }
      for (const [k, val2] of entries) {
        write(k)
        write(val2)
      }
    }
  }

  write(val)
  return new Uint8Array(out)
}

function decodeMsgPack(bytes: Uint8Array): { value: unknown; tokens: ByteToken[]; consumed: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const textDec = new TextDecoder()
  const tokens: ByteToken[] = []
  let pos = 0

  const ensure = (n: number) => {
    if (pos + n > bytes.length) throw new Error(`Unexpected EOF at offset ${pos}`)
  }

  const pushTok = (start: number, end: number, typeLabel: string, summary: string, depth: number) => {
    const slice = bytes.subarray(start, Math.min(end, start + 12))
    const suffix = end - start > 12 ? ' …' : ''
    tokens.push({
      offset: start,
      length: end - start,
      hex: bytesToHex(slice, true) + suffix,
      typeLabel,
      summary,
      depth,
    })
  }

  const read = (depth: number): unknown => {
    ensure(1)
    const start = pos
    const b = bytes[pos++]

    if (b <= 0x7f) {
      pushTok(start, pos, 'pos fixint', String(b), depth)
      return b
    }
    if (b >= 0xe0) {
      const v = b - 256
      pushTok(start, pos, 'neg fixint', String(v), depth)
      return v
    }
    if ((b & 0xf0) === 0x80) {
      const len = b & 0x0f
      pushTok(start, pos, 'fixmap', `{${len} pairs}`, depth)
      const obj: Record<string, unknown> = {}
      for (let i = 0; i < len; i++) {
        const k = String(read(depth + 1))
        obj[k] = read(depth + 1)
      }
      return obj
    }
    if ((b & 0xf0) === 0x90) {
      const len = b & 0x0f
      pushTok(start, pos, 'fixarray', `[${len} items]`, depth)
      const arr: unknown[] = []
      for (let i = 0; i < len; i++) arr.push(read(depth + 1))
      return arr
    }
    if ((b & 0xe0) === 0xa0) {
      const len = b & 0x1f
      ensure(len)
      const s = textDec.decode(bytes.subarray(pos, pos + len))
      pos += len
      pushTok(start, pos, `fixstr(${len})`, JSON.stringify(s), depth)
      return s
    }

    switch (b) {
      case 0xc0:
        pushTok(start, pos, 'nil', 'null', depth)
        return null
      case 0xc2:
        pushTok(start, pos, 'bool', 'false', depth)
        return false
      case 0xc3:
        pushTok(start, pos, 'bool', 'true', depth)
        return true
      case 0xc4:
      case 0xc5:
      case 0xc6: {
        const len =
          b === 0xc4
            ? (ensure(1), bytes[pos++])
            : b === 0xc5
              ? (ensure(2), (pos += 2, view.getUint16(pos - 2, false)))
              : (ensure(4), (pos += 4, view.getUint32(pos - 4, false)))
        ensure(len)
        const bin = bytes.subarray(pos, pos + len)
        pos += len
        const label = `<bin ${len}B: ${bytesToHex(bin.subarray(0, 8), false)}${len > 8 ? '…' : ''}>`
        pushTok(start, pos, `bin(${len})`, label, depth)
        return `base64:${bytesToBase64(bin)}`
      }
      case 0xca: {
        ensure(4)
        const v = view.getFloat32(pos, false)
        pos += 4
        pushTok(start, pos, 'float32', String(v), depth)
        return v
      }
      case 0xcb: {
        ensure(8)
        const v = view.getFloat64(pos, false)
        pos += 8
        pushTok(start, pos, 'float64', String(v), depth)
        return v
      }
      case 0xcc: {
        ensure(1)
        const v = bytes[pos++]
        pushTok(start, pos, 'uint8', String(v), depth)
        return v
      }
      case 0xcd: {
        ensure(2)
        const v = view.getUint16(pos, false)
        pos += 2
        pushTok(start, pos, 'uint16', String(v), depth)
        return v
      }
      case 0xce: {
        ensure(4)
        const v = view.getUint32(pos, false)
        pos += 4
        pushTok(start, pos, 'uint32', String(v), depth)
        return v
      }
      case 0xcf: {
        ensure(8)
        const v = Number(view.getBigUint64(pos, false))
        pos += 8
        pushTok(start, pos, 'uint64', String(v), depth)
        return v
      }
      case 0xd0: {
        ensure(1)
        const v = view.getInt8(pos++)
        pushTok(start, pos, 'int8', String(v), depth)
        return v
      }
      case 0xd1: {
        ensure(2)
        const v = view.getInt16(pos, false)
        pos += 2
        pushTok(start, pos, 'int16', String(v), depth)
        return v
      }
      case 0xd2: {
        ensure(4)
        const v = view.getInt32(pos, false)
        pos += 4
        pushTok(start, pos, 'int32', String(v), depth)
        return v
      }
      case 0xd3: {
        ensure(8)
        const v = Number(view.getBigInt64(pos, false))
        pos += 8
        pushTok(start, pos, 'int64', String(v), depth)
        return v
      }
      case 0xd9:
      case 0xda:
      case 0xdb: {
        const len =
          b === 0xd9
            ? (ensure(1), bytes[pos++])
            : b === 0xda
              ? (ensure(2), (pos += 2, view.getUint16(pos - 2, false)))
              : (ensure(4), (pos += 4, view.getUint32(pos - 4, false)))
        ensure(len)
        const s = textDec.decode(bytes.subarray(pos, pos + len))
        pos += len
        pushTok(start, pos, `str(${len})`, JSON.stringify(s), depth)
        return s
      }
      case 0xdc:
      case 0xdd: {
        const len =
          b === 0xdc
            ? (ensure(2), (pos += 2, view.getUint16(pos - 2, false)))
            : (ensure(4), (pos += 4, view.getUint32(pos - 4, false)))
        pushTok(start, pos, 'array', `[${len} items]`, depth)
        const arr: unknown[] = []
        for (let i = 0; i < len; i++) arr.push(read(depth + 1))
        return arr
      }
      case 0xde:
      case 0xdf: {
        const len =
          b === 0xde
            ? (ensure(2), (pos += 2, view.getUint16(pos - 2, false)))
            : (ensure(4), (pos += 4, view.getUint32(pos - 4, false)))
        pushTok(start, pos, 'map', `{${len} pairs}`, depth)
        const obj: Record<string, unknown> = {}
        for (let i = 0; i < len; i++) {
          const k = String(read(depth + 1))
          obj[k] = read(depth + 1)
        }
        return obj
      }
      default:
        throw new Error(`Unsupported MessagePack tag 0x${b.toString(16)} at offset ${start}`)
    }
  }

  const value = read(0)
  return { value, tokens, consumed: pos }
}

// ---------- CBOR (RFC 8949) Encoder & Annotated Decoder ----------

function encodeCbor(val: unknown): Uint8Array {
  const out: number[] = []
  const textEnc = new TextEncoder()

  const writeHead = (major: number, n: number) => {
    const m = major << 5
    if (n < 24) {
      out.push(m | n)
    } else if (n <= 0xff) {
      out.push(m | 24, n)
    } else if (n <= 0xffff) {
      out.push(m | 25, (n >> 8) & 0xff, n & 0xff)
    } else if (n <= 0xffffffff) {
      out.push(m | 26, (n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff)
    } else {
      out.push(m | 27)
      const buf = new ArrayBuffer(8)
      new DataView(buf).setBigUint64(0, BigInt(n), false)
      out.push(...new Uint8Array(buf))
    }
  }

  const write = (v: unknown) => {
    if (v === null) {
      out.push(0xf6)
    } else if (v === undefined) {
      out.push(0xf7)
    } else if (typeof v === 'boolean') {
      out.push(v ? 0xf5 : 0xf4)
    } else if (typeof v === 'number') {
      if (Number.isInteger(v) && Number.isSafeInteger(v)) {
        if (v >= 0) writeHead(0, v)
        else writeHead(1, -1 - v)
      } else {
        out.push(0xfb)
        const buf = new ArrayBuffer(8)
        new DataView(buf).setFloat64(0, v, false)
        out.push(...new Uint8Array(buf))
      }
    } else if (typeof v === 'string') {
      const utf8 = textEnc.encode(v)
      writeHead(3, utf8.length)
      for (const b of utf8) out.push(b)
    } else if (Array.isArray(v)) {
      writeHead(4, v.length)
      for (const item of v) write(item)
    } else if (typeof v === 'object') {
      const entries = Object.entries(v as Record<string, unknown>)
      writeHead(5, entries.length)
      for (const [k, val2] of entries) {
        write(k)
        write(val2)
      }
    }
  }

  write(val)
  return new Uint8Array(out)
}

function decodeFloat16(bits: number): number {
  const sign = (bits & 0x8000) !== 0 ? -1 : 1
  const exp = (bits >>> 10) & 0x1f
  const frac = bits & 0x03ff
  if (exp === 0) {
    return sign * frac * 2 ** -24
  }
  if (exp === 31) {
    return frac === 0 ? sign * Infinity : Number.NaN
  }
  return sign * 2 ** (exp - 15) * (1 + frac / 1024)
}

function decodeCbor(bytes: Uint8Array): { value: unknown; tokens: ByteToken[]; consumed: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const textDec = new TextDecoder()
  const tokens: ByteToken[] = []
  let pos = 0

  const ensure = (n: number) => {
    if (pos + n > bytes.length) throw new Error(`Unexpected EOF at offset ${pos}`)
  }

  const pushTok = (start: number, end: number, typeLabel: string, summary: string, depth: number) => {
    const slice = bytes.subarray(start, Math.min(end, start + 12))
    const suffix = end - start > 12 ? ' …' : ''
    tokens.push({
      offset: start,
      length: end - start,
      hex: bytesToHex(slice, true) + suffix,
      typeLabel,
      summary,
      depth,
    })
  }

  const readArg = (ai: number): number => {
    if (ai < 24) return ai
    if (ai === 24) {
      ensure(1)
      return bytes[pos++]
    }
    if (ai === 25) {
      ensure(2)
      const v = view.getUint16(pos, false)
      pos += 2
      return v
    }
    if (ai === 26) {
      ensure(4)
      const v = view.getUint32(pos, false)
      pos += 4
      return v
    }
    if (ai === 27) {
      ensure(8)
      const v = Number(view.getBigUint64(pos, false))
      pos += 8
      return v
    }
    throw new Error(`Unsupported CBOR additional info ${ai} at offset ${pos - 1}`)
  }

  const read = (depth: number): unknown => {
    ensure(1)
    const start = pos
    const initial = bytes[pos++]
    const major = initial >> 5
    const ai = initial & 0x1f

    if (major === 0) {
      const v = readArg(ai)
      pushTok(start, pos, 'MT0 uint', String(v), depth)
      return v
    }
    if (major === 1) {
      const v = -1 - readArg(ai)
      pushTok(start, pos, 'MT1 negint', String(v), depth)
      return v
    }
    if (major === 2) {
      const len = readArg(ai)
      ensure(len)
      const bin = bytes.subarray(pos, pos + len)
      pos += len
      pushTok(start, pos, `MT2 bytes(${len})`, `0x${bytesToHex(bin.subarray(0, 8), false)}${len > 8 ? '…' : ''}`, depth)
      return `hex:${bytesToHex(bin, false)}`
    }
    if (major === 3) {
      const len = readArg(ai)
      ensure(len)
      const s = textDec.decode(bytes.subarray(pos, pos + len))
      pos += len
      pushTok(start, pos, `MT3 text(${len})`, JSON.stringify(s), depth)
      return s
    }
    if (major === 4) {
      const len = readArg(ai)
      pushTok(start, pos, 'MT4 array', `[${len} items]`, depth)
      const arr: unknown[] = []
      for (let i = 0; i < len; i++) arr.push(read(depth + 1))
      return arr
    }
    if (major === 5) {
      const len = readArg(ai)
      pushTok(start, pos, 'MT5 map', `{${len} pairs}`, depth)
      const obj: Record<string, unknown> = {}
      for (let i = 0; i < len; i++) {
        const k = String(read(depth + 1))
        obj[k] = read(depth + 1)
      }
      return obj
    }
    if (major === 6) {
      const tag = readArg(ai)
      pushTok(start, pos, `MT6 tag(${tag})`, `CBOR Semantic Tag #${tag}`, depth)
      return { [`@cborTag(${tag})`]: read(depth + 1) }
    }
    if (major === 7) {
      if (ai === 20) {
        pushTok(start, pos, 'MT7 false', 'false', depth)
        return false
      }
      if (ai === 21) {
        pushTok(start, pos, 'MT7 true', 'true', depth)
        return true
      }
      if (ai === 22) {
        pushTok(start, pos, 'MT7 null', 'null', depth)
        return null
      }
      if (ai === 23) {
        pushTok(start, pos, 'MT7 undef', 'undefined', depth)
        return null
      }
      if (ai === 25) {
        ensure(2)
        const v = decodeFloat16(view.getUint16(pos, false))
        pos += 2
        pushTok(start, pos, 'MT7 float16', String(v), depth)
        return v
      }
      if (ai === 26) {
        ensure(4)
        const v = view.getFloat32(pos, false)
        pos += 4
        pushTok(start, pos, 'MT7 float32', String(v), depth)
        return v
      }
      if (ai === 27) {
        ensure(8)
        const v = view.getFloat64(pos, false)
        pos += 8
        pushTok(start, pos, 'MT7 float64', String(v), depth)
        return v
      }
      throw new Error(`Unsupported CBOR MT7 simple value ${ai} at offset ${start}`)
    }
    throw new Error(`Invalid CBOR major type ${major}`)
  }

  const value = read(0)
  return { value, tokens, consumed: pos }
}

const PRESETS: Record<string, { label: string; json: string }> = {
  iot: {
    label: 'IoT Telemetry',
    json: JSON.stringify(
      {
        device: 'sensor-a07',
        ts: 1734163200,
        ok: true,
        tempC: 23.45,
        metrics: [12, 18, -4, 1024],
        meta: { fw: '2.4.1', battery: 94 },
      },
      null,
      2,
    ),
  },
  webauthn: {
    label: 'WebAuthn / COSE Key',
    json: JSON.stringify(
      {
        fmt: 'packed',
        rpId: 'panetool.com',
        alg: -7,
        signCount: 42,
        flags: { up: true, uv: true, be: false },
      },
      null,
      2,
    ),
  },
  game: {
    label: 'Game State Packet',
    json: JSON.stringify(
      {
        tick: 98120,
        players: [
          { id: 1, x: 12.5, y: -3.25, hp: 100 },
          { id: 2, x: -4.0, y: 19.75, hp: 74 },
        ],
        paused: false,
      },
      null,
      2,
    ),
  },
}

const COPY: Record<
  LocaleId,
  {
    controlsTitle: string
    controlsEyebrow: string
    formatLabel: string
    directionEncode: string
    directionDecode: string
    binaryModeLabel: string
    uploadBin: string
    jsonInputLabel: string
    binInputLabel: string
    hexOutputLabel: string
    b64OutputLabel: string
    decodedJsonLabel: string
    downloadBin: string
    statJsonSize: string
    statBinSize: string
    statSavings: string
    statTokens: string
    treeTitle: string
    treeEyebrow: string
    colOffset: string
    colHex: string
    colType: string
    colValue: string
    compareNote: (mp: number, cbor: number) => string
  }
> = {
  en: {
    controlsTitle: 'Codec Mode & Payload',
    controlsEyebrow: 'MESSAGEPACK · CBOR (RFC 8949) · ZERO-DEPENDENCY LOCAL CODEC',
    formatLabel: 'Binary Format',
    directionEncode: 'JSON → Binary',
    directionDecode: 'Binary → JSON',
    binaryModeLabel: 'Input Encoding',
    uploadBin: 'Import .msgpack / .cbor',
    jsonInputLabel: 'JSON Payload',
    binInputLabel: 'Binary Input (Hex or Base64)',
    hexOutputLabel: 'Encoded Hex Dump',
    b64OutputLabel: 'Encoded Base64',
    decodedJsonLabel: 'Decoded JSON Output',
    downloadBin: 'Download Binary',
    statJsonSize: 'Minified JSON',
    statBinSize: 'Encoded Binary',
    statSavings: 'Size Reduction',
    statTokens: 'Decoded Tokens',
    treeTitle: 'Annotated Byte-Level Token Inspector',
    treeEyebrow: 'OFFSET · RAW HEX · WIRE TYPE · DECODED VALUE',
    colOffset: 'Offset',
    colHex: 'Bytes (Hex)',
    colType: 'Wire Type',
    colValue: 'Value',
    compareNote: (mp, cbor) => `Side-by-side: MessagePack = ${mp} B · CBOR = ${cbor} B`,
  },
  'zh-CN': {
    controlsTitle: '编解码模式与数据输入',
    controlsEyebrow: 'MESSAGEPACK · CBOR (RFC 8949) · 纯本地二进制序列化剖析',
    formatLabel: '二进制协议格式',
    directionEncode: 'JSON → 编码为二进制',
    directionDecode: '二进制 → 解码为 JSON',
    binaryModeLabel: '二进制输入格式',
    uploadBin: '导入 .msgpack / .cbor 文件',
    jsonInputLabel: 'JSON 输入内容',
    binInputLabel: '二进制数据（Hex 或 Base64）',
    hexOutputLabel: '编码结果（Hex 十六进制）',
    b64OutputLabel: '编码结果（Base64）',
    decodedJsonLabel: '解码后的 JSON',
    downloadBin: '下载二进制文件',
    statJsonSize: '压缩 JSON 体积',
    statBinSize: '二进制编码体积',
    statSavings: '体积压缩率',
    statTokens: '解析节点数',
    treeTitle: '逐字节 Wire Format 结构树剖析',
    treeEyebrow: '字节偏移 · 原始十六进制 · 协议类型标签 · 解析值',
    colOffset: '偏移',
    colHex: '原始字节 (Hex)',
    colType: '类型标记',
    colValue: '解码值',
    compareNote: (mp, cbor) => `同负载对比：MessagePack = ${mp} B · CBOR = ${cbor} B`,
  },
  ja: {
    controlsTitle: 'コーデック切替＆ペイロード入力',
    controlsEyebrow: 'MESSAGEPACK · CBOR (RFC 8949) · ローカルバイナリ解析',
    formatLabel: 'フォーマット',
    directionEncode: 'JSON → バイナリ',
    directionDecode: 'バイナリ → JSON',
    binaryModeLabel: '入力エンコード',
    uploadBin: '.msgpack / .cbor 読込',
    jsonInputLabel: 'JSON ペイロード',
    binInputLabel: 'バイナリ入力 (Hex / Base64)',
    hexOutputLabel: 'エンコード結果 (Hex)',
    b64OutputLabel: 'エンコード結果 (Base64)',
    decodedJsonLabel: 'デコード結果 (JSON)',
    downloadBin: 'バイナリ保存',
    statJsonSize: 'JSON サイズ',
    statBinSize: 'バイナリサイズ',
    statSavings: '削減率',
    statTokens: 'トークン数',
    treeTitle: 'バイト単位 Wire Format トークン解析',
    treeEyebrow: 'オフセット · RAW HEX · 型タグ · デコード値',
    colOffset: 'Offset',
    colHex: 'Bytes (Hex)',
    colType: '型タグ',
    colValue: '値',
    compareNote: (mp, cbor) => `比較: MessagePack = ${mp} B · CBOR = ${cbor} B`,
  },
}

export function CborMsgpackCodecTool() {
  const copy = useLocalizedCopy(COPY)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const [format, setFormat] = useState<CodecFormat>('msgpack')
  const [direction, setDirection] = useState<Direction>('encode')
  const [binInputMode, setBinInputMode] = useState<BinaryInputMode>('hex')
  const [jsonText, setJsonText] = useState('')
  const [binText, setBinText] = useState('')

  const computed = useMemo(() => {
    try {
      if (direction === 'encode') {
        if (!jsonText.trim()) {
          return {
            error: null,
            bytes: new Uint8Array(0),
            hex: '',
            b64: '',
            decodedJson: '',
            tokens: [] as ByteToken[],
            jsonSize: 0,
            binSize: 0,
            mpSize: 0,
            cborSize: 0,
          }
        }
        const parsed = JSON.parse(jsonText)
        const minJsonBytes = new TextEncoder().encode(JSON.stringify(parsed)).byteLength
        const mpBytes = encodeMsgPack(parsed)
        const cborBytes = encodeCbor(parsed)
        const activeBytes = format === 'msgpack' ? mpBytes : cborBytes
        const inspected =
          format === 'msgpack' ? decodeMsgPack(activeBytes) : decodeCbor(activeBytes)
        return {
          error: null,
          bytes: activeBytes,
          hex: bytesToHex(activeBytes, true),
          b64: bytesToBase64(activeBytes),
          decodedJson: JSON.stringify(inspected.value, null, 2),
          tokens: inspected.tokens,
          jsonSize: minJsonBytes,
          binSize: activeBytes.byteLength,
          mpSize: mpBytes.byteLength,
          cborSize: cborBytes.byteLength,
        }
      } else {
        const rawBytes =
          binInputMode === 'hex' ? hexToBytes(binText) : base64ToBytes(binText)
        if (rawBytes.byteLength === 0) {
          return {
            error: null,
            bytes: rawBytes,
            hex: '',
            b64: '',
            decodedJson: '',
            tokens: [] as ByteToken[],
            jsonSize: 0,
            binSize: 0,
            mpSize: 0,
            cborSize: 0,
          }
        }
        const res = format === 'msgpack' ? decodeMsgPack(rawBytes) : decodeCbor(rawBytes)
        const pretty = JSON.stringify(res.value, null, 2)
        const minJsonSize = new TextEncoder().encode(JSON.stringify(res.value)).byteLength
        return {
          error: null,
          bytes: rawBytes,
          hex: bytesToHex(rawBytes, true),
          b64: bytesToBase64(rawBytes),
          decodedJson: pretty,
          tokens: res.tokens,
          jsonSize: minJsonSize,
          binSize: rawBytes.byteLength,
          mpSize: 0,
          cborSize: 0,
        }
      }
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : String(e),
        bytes: new Uint8Array(0),
        hex: '',
        b64: '',
        decodedJson: '',
        tokens: [] as ByteToken[],
        jsonSize: 0,
        binSize: 0,
        mpSize: 0,
        cborSize: 0,
      }
    }
  }, [direction, format, jsonText, binText, binInputMode])

  const savingsPct =
    computed.jsonSize > 0
      ? (((computed.jsonSize - computed.binSize) / computed.jsonSize) * 100).toFixed(1)
      : '0.0'

  const switchDirection = (nextDir: Direction) => {
    if (nextDir === 'decode' && direction === 'encode' && computed.hex) {
      setBinInputMode('hex')
      setBinText(computed.hex)
    } else if (nextDir === 'encode' && direction === 'decode' && computed.decodedJson) {
      setJsonText(computed.decodedJson)
    }
    setDirection(nextDir)
  }

  const handleFileUpload = async (file: File) => {
    const ab = await file.arrayBuffer()
    const bytes = new Uint8Array(ab)
    if (file.name.toLowerCase().endsWith('.cbor')) setFormat('cbor')
    else if (file.name.toLowerCase().endsWith('.msgpack') || file.name.toLowerCase().endsWith('.mpk')) {
      setFormat('msgpack')
    }
    setDirection('decode')
    setBinInputMode('hex')
    setBinText(bytesToHex(bytes, true))
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statJsonSize} value={computed.jsonSize ? `${computed.jsonSize} B` : '—'} />
        <StatTile label={copy.statBinSize} value={computed.binSize ? `${computed.binSize} B` : '—'} />
        <StatTile
          label={copy.statSavings}
          value={computed.jsonSize ? `${Number(savingsPct) >= 0 ? '-' : '+'}${Math.abs(Number(savingsPct))}%` : '—'}
        />
        <StatTile label={copy.statTokens} value={computed.tokens.length} />
      </div>

      <ToolPanel
        title={copy.controlsTitle}
        eyebrow={copy.controlsEyebrow}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant={format === 'msgpack' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setFormat('msgpack')}
            >
              MessagePack
            </ToolButton>
            <ToolButton
              variant={format === 'cbor' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setFormat('cbor')}
            >
              CBOR (RFC 8949)
            </ToolButton>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <ToolButton
              variant={direction === 'encode' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => switchDirection('encode')}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{copy.directionEncode}</span>
            </ToolButton>
            <ToolButton
              variant={direction === 'decode' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => switchDirection('decode')}
            >
              <Binary className="h-3.5 w-3.5" />
              <span>{copy.directionDecode}</span>
            </ToolButton>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {Object.entries(PRESETS).map(([key, preset]) => (
              <ToolButton
                key={key}
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDirection('encode')
                  setJsonText(preset.json)
                }}
              >
                <Sparkles className="h-3 w-3" />
                <span>{preset.label}</span>
              </ToolButton>
            ))}
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void handleFileUpload(file)
                e.currentTarget.value = ''
              }}
            />
            <ToolButton variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              <span>{copy.uploadBin}</span>
            </ToolButton>
          </div>
        </div>

        {direction === 'encode' ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <ToolField
              label={copy.jsonInputLabel}
              hint={
                computed.mpSize > 0
                  ? copy.compareNote(computed.mpSize, computed.cborSize)
                  : undefined
              }
            >
              <ToolTextarea
                rows={11}
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                placeholder={PRESETS.iot.json}
                className="pt-mono text-xs"
              />
            </ToolField>

            <div className="space-y-3">
              <ToolField
                label={copy.hexOutputLabel}
                actions={
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={computed.bytes.byteLength === 0}
                    onClick={() =>
                      downloadBytes(
                        computed.bytes,
                        `payload.${format === 'msgpack' ? 'msgpack' : 'cbor'}`,
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.downloadBin}</span>
                  </ToolButton>
                }
              >
                <CodeOutput value={computed.hex} className="max-h-36 overflow-auto" />
              </ToolField>

              <ToolField label={copy.b64OutputLabel}>
                <CodeOutput value={computed.b64} className="max-h-28 overflow-auto" />
              </ToolField>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="pt-label">{copy.binInputLabel}</span>
                <ToolSelect
                  value={binInputMode}
                  onChange={(e) => setBinInputMode(e.target.value as BinaryInputMode)}
                  className="w-32 py-1 text-xs"
                >
                  <option value="hex">Hex</option>
                  <option value="base64">Base64</option>
                </ToolSelect>
              </div>
              <ToolTextarea
                rows={10}
                value={binText}
                placeholder={binInputMode === 'hex' ? '86 a6 64 65 76 69 63 65 …' : 'hqZkZXZpY2U='}
                onChange={(e) => setBinText(e.target.value)}
                className="pt-mono text-xs"
              />
            </div>

            <ToolField
              label={copy.decodedJsonLabel}
              actions={computed.decodedJson ? <CopyButton value={computed.decodedJson} /> : undefined}
            >
              <CodeOutput value={computed.decodedJson} className="max-h-64 overflow-auto" />
            </ToolField>
          </div>
        )}

        {computed.error && (
          <div className="mt-3 rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs font-medium text-[var(--pt-danger)]">
            {computed.error}
          </div>
        )}
      </ToolPanel>

      {computed.tokens.length > 0 && (
        <ToolPanel title={copy.treeTitle} eyebrow={copy.treeEyebrow}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-xs uppercase tracking-wider text-[var(--pt-ink-muted)]">
                  <th className="px-2 py-2">{copy.colOffset}</th>
                  <th className="px-2 py-2">{copy.colType}</th>
                  <th className="px-2 py-2">{copy.colHex}</th>
                  <th className="px-2 py-2">{copy.colValue}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pt-border-subtle)] pt-mono">
                {computed.tokens.slice(0, 120).map((tok, i) => (
                  <tr key={`${tok.offset}-${i}`} className="hover:bg-[var(--pt-surface-alt)]">
                    <td className="whitespace-nowrap px-2 py-1.5 text-[var(--pt-ink-muted)]">
                      0x{tok.offset.toString(16).padStart(4, '0')} (+{tok.length})
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5">
                      <span style={{ paddingLeft: `${tok.depth * 14}px` }}>
                        <ToolBadge tone={tok.depth === 0 ? 'accent' : 'neutral'}>
                          {tok.typeLabel}
                        </ToolBadge>
                      </span>
                    </td>
                    <td className="px-2 py-1.5 text-[var(--pt-ink-soft)]">{tok.hex}</td>
                    <td className="max-w-xs truncate px-2 py-1.5 font-semibold text-[var(--pt-ink)]">
                      {tok.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
