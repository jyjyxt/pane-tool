import { Download, FileImage, ShieldOff, Sparkles, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob, downloadText } from '#/lib/download'

interface RawChunkMeta {
  chunkType: string
  keyword: string
  value: string
}

interface ParsedAiInfo {
  format: 'png' | 'webp' | 'jpeg' | 'other'
  width: number
  height: number
  fileSize: number
  sourceEngine: 'Automatic1111 / Forge' | 'ComfyUI' | 'NovelAI' | 'Generic Metadata' | 'None'
  positivePrompt: string
  negativePrompt: string
  params: Record<string, string>
  comfyWorkflowJson: string | null
  comfyPromptJson: string | null
  rawChunks: RawChunkMeta[]
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[i] = c >>> 0
  }
  return t
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function isPng(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false
  for (let i = 0; i < 8; i++) if (bytes[i] !== PNG_SIG[i]) return false
  return true
}

async function inflateZlib(compressed: Uint8Array): Promise<string> {
  try {
    if (typeof DecompressionStream === 'undefined') return ''
    const ds = new DecompressionStream('deflate')
    const stream = new Blob([new Uint8Array(compressed)]).stream().pipeThrough(ds)
    const out = await new Response(stream).arrayBuffer()
    return new TextDecoder('utf-8').decode(out)
  } catch {
    return ''
  }
}

function bytesIndexOf(haystack: Uint8Array, needle: number[], fromIndex = 0): number {
  const limit = haystack.length - needle.length
  outer: for (let i = Math.max(0, fromIndex); i <= limit; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer
    }
    return i
  }
  return -1
}

function decodeUtf16Auto(payload: Uint8Array, preferLittleEndian: boolean): string {
  if (payload.length < 2) return ''
  if (payload[0] === 0xfe && payload[1] === 0xff) {
    const body = payload.subarray(2)
    return new TextDecoder('utf-16be').decode(body.subarray(0, body.length - (body.length % 2))).replace(/\0+$/, '')
  }
  if (payload[0] === 0xff && payload[1] === 0xfe) {
    const body = payload.subarray(2)
    return new TextDecoder('utf-16le').decode(body.subarray(0, body.length - (body.length % 2))).replace(/\0+$/, '')
  }

  const evenLen = payload.length - (payload.length % 2)
  const slice = payload.subarray(0, evenLen)
  const be = new TextDecoder('utf-16be').decode(slice).replace(/\0+$/, '')
  const le = new TextDecoder('utf-16le').decode(slice).replace(/\0+$/, '')

  const hasPromptMarker = (s: string) =>
    /\bSteps:\s*\d+/i.test(s) || /\bSampler:\s*/i.test(s) || s.includes('Negative prompt:') || s.trimStart().startsWith('{')

  const beHas = hasPromptMarker(be)
  const leHas = hasPromptMarker(le)
  if (beHas && !leHas) return be
  if (leHas && !beHas) return le

  let evenZeros = 0
  let oddZeros = 0
  const inspectLen = Math.min(slice.length, 512)
  for (let i = 0; i < inspectLen; i += 2) {
    if (slice[i] === 0 && slice[i + 1] !== 0) evenZeros++
    else if (slice[i + 1] === 0 && slice[i] !== 0) oddZeros++
  }
  if (evenZeros !== oddZeros) return evenZeros > oddZeros ? be : le
  return preferLittleEndian ? le : be
}

function decodeExifUserComment(raw: Uint8Array, tiffLittleEndian: boolean): string {
  if (raw.length === 0) return ''
  const ascii = new TextDecoder('latin1')
  if (raw.length >= 8) {
    const prefix = ascii.decode(raw.subarray(0, 8))
    if (prefix === 'UNICODE\0') {
      return decodeUtf16Auto(raw.subarray(8), tiffLittleEndian).trim()
    }
    if (prefix === 'ASCII\0\0\0' || prefix === '\0\0\0\0\0\0\0\0') {
      return new TextDecoder('utf-8').decode(raw.subarray(8)).replace(/\0+$/, '').trim()
    }
  }
  return new TextDecoder('utf-8').decode(raw).replace(/\0+$/, '').trim()
}

function parseExifTiff(tiff: Uint8Array): RawChunkMeta[] {
  if (tiff.length < 8) return []
  const littleEndian =
    tiff[0] === 0x49 && tiff[1] === 0x49
      ? true
      : tiff[0] === 0x4d && tiff[1] === 0x4d
        ? false
        : null
  if (littleEndian === null) return []

  const dv = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength)
  if (dv.getUint16(2, littleEndian) !== 42) return []

  const results: RawChunkMeta[] = []
  const readValueBytes = (entryOffset: number, byteCount: number): Uint8Array | null => {
    if (byteCount <= 0) return null
    if (byteCount <= 4) {
      return tiff.subarray(entryOffset + 8, Math.min(tiff.length, entryOffset + 8 + byteCount))
    }
    const valOffset = dv.getUint32(entryOffset + 8, littleEndian)
    if (valOffset >= tiff.length) return null
    return tiff.subarray(valOffset, Math.min(tiff.length, valOffset + byteCount))
  }

  const readIfd = (ifdOffset: number, isExifSubIfd: boolean) => {
    if (ifdOffset < 8 || ifdOffset + 2 > tiff.length) return
    const entryCount = dv.getUint16(ifdOffset, littleEndian)
    for (let i = 0; i < entryCount; i++) {
      const entryOffset = ifdOffset + 2 + i * 12
      if (entryOffset + 12 > tiff.length) break
      const tag = dv.getUint16(entryOffset, littleEndian)
      const count = dv.getUint32(entryOffset + 4, littleEndian)

      if (!isExifSubIfd && tag === 0x8769) {
        const exifIfdOffset = dv.getUint32(entryOffset + 8, littleEndian)
        readIfd(exifIfdOffset, true)
      } else if (isExifSubIfd && tag === 0x9286) {
        const raw = readValueBytes(entryOffset, count)
        if (raw) {
          const decoded = decodeExifUserComment(raw, littleEndian)
          if (decoded) results.push({ chunkType: 'EXIF', keyword: 'UserComment', value: decoded })
        }
      } else if (!isExifSubIfd && (tag === 0x010e || tag === 0x010f)) {
        const raw = readValueBytes(entryOffset, count)
        if (raw) {
          const text = new TextDecoder('utf-8').decode(raw).replace(/\0+$/, '').trim()
          if (text) {
            results.push({
              chunkType: 'EXIF',
              keyword: tag === 0x010e ? 'ImageDescription' : 'Make',
              value: text,
            })
          }
        }
      }
    }
  }

  const ifd0Offset = dv.getUint32(4, littleEndian)
  readIfd(ifd0Offset, false)
  return results
}

function extractNonPngMetadata(bytes: Uint8Array): {
  format: 'webp' | 'jpeg' | 'other'
  chunks: RawChunkMeta[]
} {
  const ascii = new TextDecoder('latin1')
  const chunks: RawChunkMeta[] = []
  let format: 'webp' | 'jpeg' | 'other' = 'other'

  // JPEG container (SOI: FF D8)
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    format = 'jpeg'
    let offset = 2
    while (offset + 4 <= bytes.length) {
      while (offset < bytes.length && bytes[offset] === 0xff) offset++
      if (offset >= bytes.length) break
      const marker = bytes[offset++]
      if (marker === 0xd9 || marker === 0xda) break // EOI or SOS
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue
      if (offset + 2 > bytes.length) break
      const segLen = (bytes[offset] << 8) | bytes[offset + 1]
      if (segLen < 2) break
      const segStart = offset + 2
      const segEnd = Math.min(bytes.length, offset + segLen)
      const payload = bytes.subarray(segStart, segEnd)

      if (marker === 0xe1 && payload.length > 6 && ascii.decode(payload.subarray(0, 6)) === 'Exif\0\0') {
        chunks.push(...parseExifTiff(payload.subarray(6)))
      } else if (marker === 0xfe && payload.length > 0) {
        const comment = new TextDecoder('utf-8').decode(payload).replace(/\0+$/, '').trim()
        if (comment) chunks.push({ chunkType: 'JPEG', keyword: 'COM', value: comment })
      }
      offset = segEnd
    }
  } else if (
    // WebP container (RIFF .... WEBP)
    bytes.length >= 12 &&
    ascii.decode(bytes.subarray(0, 4)) === 'RIFF' &&
    ascii.decode(bytes.subarray(8, 12)) === 'WEBP'
  ) {
    format = 'webp'
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    let offset = 12
    while (offset + 8 <= bytes.length) {
      const chunkId = ascii.decode(bytes.subarray(offset, offset + 4))
      const chunkSize = dv.getUint32(offset + 4, true)
      const payloadStart = offset + 8
      const payloadEnd = Math.min(bytes.length, payloadStart + chunkSize)
      if (chunkId === 'EXIF' && payloadEnd > payloadStart) {
        const payload = bytes.subarray(payloadStart, payloadEnd)
        const tiff =
          payload.length > 6 && ascii.decode(payload.subarray(0, 6)) === 'Exif\0\0'
            ? payload.subarray(6)
            : payload
        chunks.push(...parseExifTiff(tiff))
      }
      offset = payloadStart + chunkSize + (chunkSize & 1)
    }
  }

  // Fallback byte scan if container EXIF IFD parsing found no UserComment
  if (!chunks.some((c) => c.keyword === 'UserComment')) {
    const unicodeSig = [0x55, 0x4e, 0x49, 0x43, 0x4f, 0x44, 0x45, 0x00] // "UNICODE\0"
    const uIdx = bytesIndexOf(bytes, unicodeSig)
    if (uIdx >= 0) {
      const start = uIdx + 8
      let end = bytes.length
      for (let i = start; i + 1 < bytes.length; i += 2) {
        if (bytes[i] === 0 && bytes[i + 1] === 0) {
          end = i
          break
        }
      }
      const decoded = decodeUtf16Auto(bytes.subarray(start, end), false).trim()
      if (decoded) chunks.push({ chunkType: 'EXIF', keyword: 'UserComment', value: decoded })
    } else {
      const asciiSig = [0x41, 0x53, 0x43, 0x49, 0x49, 0x00, 0x00, 0x00] // "ASCII\0\0\0"
      const aIdx = bytesIndexOf(bytes, asciiSig)
      if (aIdx >= 0) {
        const start = aIdx + 8
        const nul = bytes.indexOf(0, start)
        const end = nul >= 0 ? nul : bytes.length
        const decoded = new TextDecoder('utf-8').decode(bytes.subarray(start, end)).trim()
        if (decoded) chunks.push({ chunkType: 'EXIF', keyword: 'UserComment', value: decoded })
      }
    }
  }

  return { format, chunks }
}

async function extractPngChunks(bytes: Uint8Array): Promise<{
  width: number
  height: number
  chunks: RawChunkMeta[]
}> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const latin1 = new TextDecoder('latin1')
  const utf8 = new TextDecoder('utf-8')
  let offset = 8
  let width = 0
  let height = 0
  const chunks: RawChunkMeta[] = []

  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset, false)
    const type = latin1.decode(bytes.subarray(offset + 4, offset + 8))
    const dataStart = offset + 8
    const dataEnd = Math.min(bytes.length, dataStart + length)
    const data = bytes.subarray(dataStart, dataEnd)

    if (type === 'IHDR' && data.length >= 8) {
      const dv = new DataView(data.buffer, data.byteOffset, data.byteLength)
      width = dv.getUint32(0, false)
      height = dv.getUint32(4, false)
    } else if (type === 'tEXt') {
      const nul = data.indexOf(0)
      if (nul > 0) {
        const keyword = latin1.decode(data.subarray(0, nul))
        const rawText = utf8.decode(data.subarray(nul + 1))
        chunks.push({ chunkType: 'tEXt', keyword, value: rawText })
      }
    } else if (type === 'zTXt') {
      const nul = data.indexOf(0)
      if (nul > 0 && nul + 2 < data.length) {
        const keyword = latin1.decode(data.subarray(0, nul))
        const text = await inflateZlib(data.subarray(nul + 2))
        if (text) chunks.push({ chunkType: 'zTXt', keyword, value: text })
      }
    } else if (type === 'iTXt') {
      const nul1 = data.indexOf(0)
      if (nul1 > 0 && nul1 + 3 < data.length) {
        const keyword = latin1.decode(data.subarray(0, nul1))
        const compFlag = data[nul1 + 1]
        const nul2 = data.indexOf(0, nul1 + 3)
        const nul3 = nul2 >= 0 ? data.indexOf(0, nul2 + 1) : -1
        if (nul3 >= 0) {
          const payload = data.subarray(nul3 + 1)
          const text = compFlag === 1 ? await inflateZlib(payload) : utf8.decode(payload)
          if (text) chunks.push({ chunkType: 'iTXt', keyword, value: text })
        }
      }
    }

    offset = dataEnd + 4
    if (type === 'IEND') break
  }

  return { width, height, chunks }
}

function parseA1111Parameters(raw: string): {
  positive: string
  negative: string
  params: Record<string, string>
} {
  const text = raw.replace(/\r\n?/g, '\n').trim()
  const lines = text.split('\n')
  const params: Record<string, string> = {}

  let paramLineIdx = -1
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/\bSteps:\s*\d+/i.test(lines[i]) || /\bSampler:\s*/i.test(lines[i])) {
      paramLineIdx = i
      break
    }
  }

  if (paramLineIdx >= 0) {
    const paramLine = lines[paramLineIdx]
    const matches = paramLine.matchAll(/([^,:]+?):\s*("[^"]*"|[^,]+)(?:,\s*|$)/g)
    for (const m of matches) {
      params[m[1].trim()] = m[2].trim().replace(/^"|"$/g, '')
    }
  }

  const body = (paramLineIdx >= 0 ? lines.slice(0, paramLineIdx) : lines).join('\n')
  const negIdx = body.indexOf('Negative prompt:')
  if (negIdx >= 0) {
    return {
      positive: body.slice(0, negIdx).trim(),
      negative: body.slice(negIdx + 'Negative prompt:'.length).trim(),
      params,
    }
  }
  return { positive: body.trim(), negative: '', params }
}

function extractComfyFields(promptJsonStr: string): {
  positive: string
  negative: string
  params: Record<string, string>
} {
  try {
    const obj = JSON.parse(promptJsonStr) as Record<
      string,
      { class_type?: string; inputs?: Record<string, unknown> }
    >
    const positives: string[] = []
    const negatives: string[] = []
    const params: Record<string, string> = {}

    for (const node of Object.values(obj)) {
      const ct = node.class_type ?? ''
      const inp = node.inputs ?? {}
      if (ct.includes('KSampler')) {
        if (inp.seed !== undefined) params.Seed = String(inp.seed)
        if (inp.steps !== undefined) params.Steps = String(inp.steps)
        if (inp.cfg !== undefined) params['CFG scale'] = String(inp.cfg)
        if (inp.sampler_name !== undefined) params.Sampler = String(inp.sampler_name)
        if (inp.scheduler !== undefined) params.Scheduler = String(inp.scheduler)
        if (inp.denoise !== undefined) params.Denoise = String(inp.denoise)
      }
      if (ct.includes('CheckpointLoader') && inp.ckpt_name) {
        params.Model = String(inp.ckpt_name)
      }
      if (ct.includes('CLIPTextEncode') && typeof inp.text === 'string' && inp.text.trim()) {
        const lower = inp.text.toLowerCase()
        if (
          lower.includes('lowres') ||
          lower.includes('bad anatomy') ||
          lower.includes('worst quality') ||
          lower.includes('blurry')
        ) {
          negatives.push(inp.text.trim())
        } else {
          positives.push(inp.text.trim())
        }
      }
    }
    return {
      positive: positives.join('\n\n'),
      negative: negatives.join('\n\n'),
      params,
    }
  } catch {
    return { positive: '', negative: '', params: {} }
  }
}

/**
 * Losslessly removes metadata chunks (tEXt, iTXt, zTXt, eXIf, tIME) from a PNG.
 */
function stripPngMetadataLossless(bytes: Uint8Array): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const latin1 = new TextDecoder('latin1')
  const dropTypes = new Set(['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME'])
  const kept: Uint8Array[] = [bytes.subarray(0, 8)]

  let offset = 8
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset, false)
    const type = latin1.decode(bytes.subarray(offset + 4, offset + 8))
    const total = 12 + length
    if (!dropTypes.has(type)) {
      kept.push(bytes.subarray(offset, Math.min(bytes.length, offset + total)))
    }
    offset += total
    if (type === 'IEND') break
  }

  const totalLen = kept.reduce((s, u) => s + u.byteLength, 0)
  const out = new Uint8Array(totalLen)
  let pos = 0
  for (const part of kept) {
    out.set(part, pos)
    pos += part.byteLength
  }
  return out
}

function makePngTextChunk(keyword: string, text: string): Uint8Array {
  const enc = new TextEncoder()
  const kw = enc.encode(keyword)
  const val = enc.encode(text)
  const data = new Uint8Array(kw.length + 1 + val.length)
  data.set(kw, 0)
  data[kw.length] = 0
  data.set(val, kw.length + 1)

  const chunk = new Uint8Array(12 + data.length)
  const dv = new DataView(chunk.buffer)
  dv.setUint32(0, data.length, false)
  chunk.set(enc.encode('tEXt'), 4)
  chunk.set(data, 8)
  const crc = crc32(chunk.subarray(4, 8 + data.length))
  dv.setUint32(8 + data.length, crc, false)
  return chunk
}

async function generateSampleAiPng(): Promise<Uint8Array> {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  let drewPhoto = false
  if (typeof fetch === 'function') {
    try {
      const res = await fetch('/qr-gallery/kyoto-sakura.jpg')
      if (res.ok) {
        const srcBlob = await res.blob()
        const objUrl = URL.createObjectURL(srcBlob)
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image()
            el.onload = () => resolve(el)
            el.onerror = () => reject(new Error('decode'))
            el.src = objUrl
          })
          ctx.drawImage(img, 0, 0, 512, 512)
          drewPhoto = true
        } finally {
          URL.revokeObjectURL(objUrl)
        }
      }
    } catch {
      // Fallback to gradient below
    }
  }

  if (!drewPhoto) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512)
    grad.addColorStop(0, '#0f172a')
    grad.addColorStop(0.5, '#6d28d9')
    grad.addColorStop(1, '#f43f5e')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 512, 512)
  }

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), 'image/png'),
  )
  const raw = new Uint8Array(await blob.arrayBuffer())

  const a1111Text =
    'vermilion torii gate on a stone shrine path in Kyoto under blooming cherry blossoms, sunlit morning mist, stone lanterns, painterly anime background illustration, ultra detailed\nNegative prompt: lowres, bad anatomy, worst quality, blurry, watermark, text signature\nSteps: 28, Sampler: DPM++ 2M Karras, CFG scale: 6.5, Seed: 3849201442, Size: 512x512, Model: juggernautXL_v9Rundiffusion, Model hash: 9a4f31bc2e, Clip skip: 2'
  const comfyPrompt = JSON.stringify({
    '3': {
      class_type: 'KSampler',
      inputs: {
        seed: 3849201442,
        steps: 28,
        cfg: 6.5,
        sampler_name: 'dpmpp_2m',
        scheduler: 'karras',
        denoise: 1,
      },
    },
    '4': {
      class_type: 'CheckpointLoaderSimple',
      inputs: { ckpt_name: 'juggernautXL_v9Rundiffusion.safetensors' },
    },
    '6': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: 'vermilion torii gate on a stone shrine path in Kyoto under blooming cherry blossoms, sunlit morning mist, stone lanterns',
      },
    },
    '7': {
      class_type: 'CLIPTextEncode',
      inputs: { text: 'lowres, bad anatomy, worst quality, blurry, watermark' },
    },
  })

  // Inject right before IEND (last 12 bytes)
  const c1 = makePngTextChunk('parameters', a1111Text)
  const c2 = makePngTextChunk('prompt', comfyPrompt)
  const head = raw.subarray(0, raw.length - 12)
  const iend = raw.subarray(raw.length - 12)
  const out = new Uint8Array(head.length + c1.length + c2.length + iend.length)
  out.set(head, 0)
  out.set(c1, head.length)
  out.set(c2, head.length + c1.length)
  out.set(iend, head.length + c1.length + c2.length)
  return out
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickImg: string
    loadDemo: string
    stripBtn: string
    statEngine: string
    statChunks: string
    statDimensions: string
    statSize: string
    previewTitle: string
    previewEyebrow: string
    promptsTitle: string
    promptsEyebrow: string
    positiveLabel: string
    negativeLabel: string
    paramsLabel: string
    comfyTitle: string
    comfyEyebrow: string
    rawChunksTitle: string
    rawChunksEyebrow: string
    noMetaTitle: string
    noMetaHint: string
    strippedDone: (saved: string) => string
    emptyTitle: string
    emptyHint: string
  }
> = {
  en: {
    dropTitle: 'Drop a Stable Diffusion / ComfyUI / NovelAI PNG image here',
    dropSub: 'Reads PNG tEXt / iTXt / zTXt chunks — inspect prompts, seeds, samplers, ComfyUI JSON workflows, or strip all metadata losslessly',
    pickImg: 'Select Image',
    loadDemo: 'Load Sample AI PNG',
    stripBtn: 'Strip Metadata & Download Clean PNG',
    statEngine: 'Detected Source',
    statChunks: 'Metadata Chunks',
    statDimensions: 'Dimensions',
    statSize: 'File Size',
    previewTitle: 'Image Preview & Privacy Strip',
    previewEyebrow: 'LOSSLESS CHUNK REMOVAL',
    promptsTitle: 'Extracted Prompts & Generation Parameters',
    promptsEyebrow: 'POSITIVE · NEGATIVE · SEED · SAMPLER · MODEL',
    positiveLabel: 'Positive Prompt',
    negativeLabel: 'Negative Prompt',
    paramsLabel: 'Generation Parameters',
    comfyTitle: 'ComfyUI Workflow / Prompt JSON',
    comfyEyebrow: 'FORMATTED GRAPH JSON',
    rawChunksTitle: 'Raw Binary Text Chunks',
    rawChunksEyebrow: 'PNG TEXT / ITXT / ZTXT INSPECTOR',
    noMetaTitle: 'No AI generation metadata found',
    noMetaHint: 'This image either has no embedded PNG text chunks or was already re-compressed by a social platform (which strips PNG info).',
    strippedDone: (s) => `Stripped all metadata chunks losslessly (saved ${s}). Clean PNG downloaded.`,
    emptyTitle: 'No image loaded yet',
    emptyHint: 'Drop an AI-generated PNG above or click "Load Sample AI PNG" to inspect prompts & workflow metadata.',
  },
  'zh-CN': {
    dropTitle: '拖入 Stable Diffusion / ComfyUI / NovelAI 生成的 PNG 图片',
    dropSub: '解析 PNG tEXt / iTXt / zTXt 数据块：提取正反向提示词、种子、采样器与 ComfyUI 工作流 JSON，或无损一键抹除隐私元数据',
    pickImg: '选择图片文件',
    loadDemo: '加载示例 AI 图片',
    stripBtn: '无损抹除元数据并下载干净 PNG',
    statEngine: '识别来源',
    statChunks: '元数据块数',
    statDimensions: '图像尺寸',
    statSize: '文件体积',
    previewTitle: '图像预览与无损脱敏',
    previewEyebrow: '零重压缩无损剔除文本块',
    promptsTitle: '提示词与出图参数解析',
    promptsEyebrow: '正向提示词 · 反向提示词 · 种子 · 采样器 · 模型',
    positiveLabel: '正向提示词 (Positive Prompt)',
    negativeLabel: '反向提示词 (Negative Prompt)',
    paramsLabel: '出图核心参数',
    comfyTitle: 'ComfyUI 节点工作流 / Prompt JSON',
    comfyEyebrow: '格式化节点 JSON（支持一键复制导入）',
    rawChunksTitle: '原始 PNG 文本数据块明细',
    rawChunksEyebrow: 'TEXT / ITXT / ZTXT 二进制块直读',
    noMetaTitle: '未检测到 AI 绘图元数据',
    noMetaHint: '该图片未包含 PNG 文本信息块，或已被微信/社媒平台二次压缩抹除。',
    strippedDone: (s) => `已无损清除所有元数据块（减少 ${s}），干净 PNG 已开始下载。`,
    emptyTitle: '尚未载入图片',
    emptyHint: '拖入 AI 绘图 PNG，或点击「加载示例 AI 图片」立即体验提示词解析与隐私清除。',
  },
  ja: {
    dropTitle: 'Stable Diffusion / ComfyUI / NovelAI の PNG 画像をドロップ',
    dropSub: 'PNG の tEXt / iTXt / zTXt チャンクを解析。プロンプト・シード・ComfyUI ワークフロー JSON の確認と無劣化メタデータ削除に対応',
    pickImg: '画像を選択',
    loadDemo: 'サンプル AI PNG を読込',
    stripBtn: 'メタデータを無劣化削除して保存',
    statEngine: '検出エンジン',
    statChunks: 'メタデータ数',
    statDimensions: '解像度',
    statSize: 'ファイルサイズ',
    previewTitle: '画像プレビュー＆プライバシー削除',
    previewEyebrow: '再圧縮なしの無劣化チャンク削除',
    promptsTitle: '抽出されたプロンプト・生成設定',
    promptsEyebrow: 'ポジティブ・ネガティブ・シード・サンプラー',
    positiveLabel: 'ポジティブプロンプト',
    negativeLabel: 'ネガティブプロンプト',
    paramsLabel: '生成パラメータ',
    comfyTitle: 'ComfyUI ワークフロー / Prompt JSON',
    comfyEyebrow: '整形済み JSON データ',
    rawChunksTitle: '生 PNG テキストチャンク一覧',
    rawChunksEyebrow: 'TEXT / ITXT / ZTXT バイナリ検査',
    noMetaTitle: 'AI 生成メタデータが見つかりませんでした',
    noMetaHint: 'この画像には PNG テキストチャンクが含まれていないか、SNS 送信時に削除されています。',
    strippedDone: (s) => `すべてのメタデータを無劣化削除しました（${s} 削減）。クリーン PNG を保存しました。`,
    emptyTitle: '画像が読み込まれていません',
    emptyHint: 'PNG 画像をドロップするか、「サンプル AI PNG を読込」で解析を試せます。',
  },
}

export function AiImagePromptInspectorTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [fileName, setFileName] = useState('')
  const [rawBytes, setRawBytes] = useState<Uint8Array | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [info, setInfo] = useState<ParsedAiInfo | null>(null)
  const [stripStatus, setStripStatus] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const inspectBuffer = async (name: string, bytes: Uint8Array, mime = 'image/png') => {
    setStripStatus(null)
    setFileName(name)
    setRawBytes(bytes)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    const blobUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mime }))
    setPreviewUrl(blobUrl)

    if (isPng(bytes)) {
      const { width, height, chunks } = await extractPngChunks(bytes)
      let sourceEngine: ParsedAiInfo['sourceEngine'] = chunks.length > 0 ? 'Generic Metadata' : 'None'
      let positivePrompt = ''
      let negativePrompt = ''
      let params: Record<string, string> = {}
      let comfyWorkflowJson: string | null = null
      let comfyPromptJson: string | null = null

      const paramChunk = chunks.find((c) => c.keyword === 'parameters')
      const promptChunk = chunks.find((c) => c.keyword === 'prompt')
      const workflowChunk = chunks.find((c) => c.keyword === 'workflow')
      const commentChunk = chunks.find((c) => c.keyword === 'Comment')
      const descChunk = chunks.find((c) => c.keyword === 'Description')

      if (paramChunk) {
        sourceEngine = 'Automatic1111 / Forge'
        const parsed = parseA1111Parameters(paramChunk.value)
        positivePrompt = parsed.positive
        negativePrompt = parsed.negative
        params = parsed.params
      }

      if (promptChunk || workflowChunk) {
        if (!paramChunk) sourceEngine = 'ComfyUI'
        if (promptChunk) {
          try {
            comfyPromptJson = JSON.stringify(JSON.parse(promptChunk.value), null, 2)
          } catch {
            comfyPromptJson = promptChunk.value
          }
          if (!positivePrompt) {
            const c = extractComfyFields(promptChunk.value)
            positivePrompt = c.positive
            negativePrompt = c.negative
            params = { ...params, ...c.params }
          }
        }
        if (workflowChunk) {
          try {
            comfyWorkflowJson = JSON.stringify(JSON.parse(workflowChunk.value), null, 2)
          } catch {
            comfyWorkflowJson = workflowChunk.value
          }
        }
      } else if (commentChunk && descChunk) {
        sourceEngine = 'NovelAI'
        positivePrompt = descChunk.value
        try {
          const obj = JSON.parse(commentChunk.value) as Record<string, unknown>
          if (typeof obj.uc === 'string') negativePrompt = obj.uc
          if (obj.steps) params.Steps = String(obj.steps)
          if (obj.sampler) params.Sampler = String(obj.sampler)
          if (obj.scale) params['CFG scale'] = String(obj.scale)
          if (obj.seed) params.Seed = String(obj.seed)
        } catch {
          // ignore
        }
      }

      setInfo({
        format: 'png',
        width,
        height,
        fileSize: bytes.byteLength,
        sourceEngine,
        positivePrompt,
        negativePrompt,
        params,
        comfyWorkflowJson,
        comfyPromptJson,
        rawChunks: chunks,
      })
    } else {
      // Non-PNG parser: read EXIF UserComment (UTF-16BE/LE UNICODE\0 or ASCII/UTF-8) & JPEG/WebP metadata
      const extracted = extractNonPngMetadata(bytes)
      const chunks: RawChunkMeta[] = [...extracted.chunks]
      let positivePrompt = ''
      let negativePrompt = ''
      let params: Record<string, string> = {}
      let comfyWorkflowJson: string | null = null
      let comfyPromptJson: string | null = null
      let sourceEngine: ParsedAiInfo['sourceEngine'] = chunks.length > 0 ? 'Generic Metadata' : 'None'

      const userComment =
        chunks.find((c) => c.keyword === 'UserComment') ??
        chunks.find((c) => c.keyword === 'COM' && (/\bSteps:\s*\d+/i.test(c.value) || /\bSampler:\s*/i.test(c.value)))

      if (userComment && (/\bSteps:\s*\d+/i.test(userComment.value) || /\bSampler:\s*/i.test(userComment.value))) {
        const parsed = parseA1111Parameters(userComment.value)
        positivePrompt = parsed.positive
        negativePrompt = parsed.negative
        params = parsed.params
        sourceEngine = 'Automatic1111 / Forge'
      }

      // Support ComfyUI WebP EXIF tags (Make: "Prompt:{...}", ImageDescription: "Workflow:{...}")
      for (const c of chunks) {
        if (/^Prompt:\s*\{/i.test(c.value)) {
          const jsonText = c.value.replace(/^Prompt:\s*/i, '')
          try {
            comfyPromptJson = JSON.stringify(JSON.parse(jsonText), null, 2)
          } catch {
            comfyPromptJson = jsonText
          }
          if (!positivePrompt) {
            const cf = extractComfyFields(jsonText)
            positivePrompt = cf.positive
            negativePrompt = cf.negative
            params = { ...params, ...cf.params }
          }
          if (sourceEngine !== 'Automatic1111 / Forge') sourceEngine = 'ComfyUI'
        } else if (/^Workflow:\s*\{/i.test(c.value)) {
          const jsonText = c.value.replace(/^Workflow:\s*/i, '')
          try {
            comfyWorkflowJson = JSON.stringify(JSON.parse(jsonText), null, 2)
          } catch {
            comfyWorkflowJson = jsonText
          }
          if (sourceEngine !== 'Automatic1111 / Forge') sourceEngine = 'ComfyUI'
        }
      }

      // Final UTF-8 fallback only if structured EXIF/COM extraction found no A1111/ComfyUI metadata
      if (sourceEngine === 'None' || sourceEngine === 'Generic Metadata') {
        const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
        const markerMatch = /\bSteps:\s*\d+/i.exec(utf8Text)
        if (markerMatch && markerMatch.index > 0) {
          const markerIdx = markerMatch.index
          // Walk backwards to the nearest control/replacement boundary so binary headers don't leak in
          let start = markerIdx
          const minStart = Math.max(0, markerIdx - 4000)
          while (start > minStart) {
            const cp = utf8Text.charCodeAt(start - 1)
            if (cp === 0xfffd || (cp < 0x20 && cp !== 0x0a && cp !== 0x0d && cp !== 0x09)) break
            start--
          }
          let end = markerIdx + markerMatch[0].length
          const maxEnd = Math.min(utf8Text.length, markerIdx + 1000)
          while (end < maxEnd) {
            const cp = utf8Text.charCodeAt(end)
            if (cp === 0xfffd || (cp < 0x20 && cp !== 0x0a && cp !== 0x0d && cp !== 0x09)) break
            end++
          }
          const snippet = utf8Text.slice(start, end).trim()
          if (snippet) {
            const parsed = parseA1111Parameters(snippet)
            positivePrompt = parsed.positive
            negativePrompt = parsed.negative
            params = parsed.params
            sourceEngine = 'Automatic1111 / Forge'
            chunks.push({ chunkType: 'EXIF', keyword: 'UserComment', value: snippet })
          }
        }
      }

      const detectedFormat: ParsedAiInfo['format'] =
        extracted.format !== 'other'
          ? extracted.format
          : name.toLowerCase().endsWith('.webp')
            ? 'webp'
            : name.toLowerCase().endsWith('.jpg') || name.toLowerCase().endsWith('.jpeg')
              ? 'jpeg'
              : 'other'

      setInfo({
        format: detectedFormat,
        width: 0,
        height: 0,
        fileSize: bytes.byteLength,
        sourceEngine,
        positivePrompt,
        negativePrompt,
        params,
        comfyWorkflowJson,
        comfyPromptJson,
        rawChunks: chunks,
      })
    }
  }

  const handleStripAndDownload = () => {
    if (!rawBytes || !isPng(rawBytes)) return
    const clean = stripPngMetadataLossless(rawBytes)
    const saved = Math.max(0, rawBytes.byteLength - clean.byteLength)
    const base = fileName.replace(/\.png$/i, '') || 'image'
    downloadBlob(new Blob([new Uint8Array(clean)], { type: 'image/png' }), `${base}-clean.png`)
    setStripStatus(copy.strippedDone(formatBytes(saved)))
  }

  return (
    <div className="space-y-4">
      <ToolPanel>
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const f = e.dataTransfer.files[0]
            if (f) {
              void f.arrayBuffer().then((buf) => inspectBuffer(f.name, new Uint8Array(buf), f.type))
            }
          }}
          className={`flex flex-col items-center justify-center gap-3 rounded-[var(--pt-radius-card)] border-2 border-dashed px-4 py-6 text-center transition-colors ${
            dragging
              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
          }`}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)]">
            <Upload className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[var(--pt-ink)]">{copy.dropTitle}</div>
            <p className="max-w-xl text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/webp,image/jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) {
                  void f
                    .arrayBuffer()
                    .then((buf) => inspectBuffer(f.name, new Uint8Array(buf), f.type))
                }
                e.target.value = ''
              }}
            />
            <ToolButton variant="primary" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {copy.pickImg}
            </ToolButton>
            <ToolButton
              variant="secondary"
              onClick={() =>
                void generateSampleAiPng().then((bytes) =>
                  inspectBuffer('cyberpunk-teahouse-sdxl.png', bytes, 'image/png'),
                )
              }
            >
              <Sparkles className="h-3.5 w-3.5" />
              {copy.loadDemo}
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statEngine} value={info?.sourceEngine ?? '—'} />
        <StatTile label={copy.statChunks} value={info ? info.rawChunks.length : 0} />
        <StatTile
          label={copy.statDimensions}
          value={info && info.width > 0 ? `${info.width} × ${info.height}` : '—'}
        />
        <StatTile label={copy.statSize} value={info ? formatBytes(info.fileSize) : '—'} />
      </div>

      {!info ? (
        <ToolPanel>
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <FileImage className="h-8 w-8 text-[var(--pt-ink-muted)] opacity-60" />
            <div className="text-sm font-semibold text-[var(--pt-ink)]">{copy.emptyTitle}</div>
            <p className="max-w-md text-xs text-[var(--pt-ink-muted)]">{copy.emptyHint}</p>
          </div>
        </ToolPanel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Preview + Stripper */}
          <ToolPanel
            className="lg:col-span-4"
            eyebrow={copy.previewEyebrow}
            title={copy.previewTitle}
          >
            <div className="space-y-3">
              {previewUrl && (
                <div className="overflow-hidden rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
                  <img
                    src={previewUrl}
                    alt={fileName}
                    className="max-h-72 w-full object-contain"
                  />
                </div>
              )}
              <div className="truncate pt-mono text-xs text-[var(--pt-ink-muted)]">{fileName}</div>

              {info.format === 'png' && (
                <ToolButton
                  variant="primary"
                  className="w-full"
                  onClick={handleStripAndDownload}
                >
                  <ShieldOff className="h-4 w-4" />
                  {copy.stripBtn}
                </ToolButton>
              )}

              {stripStatus && (
                <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 px-3 py-2 text-xs text-[var(--pt-ink)]">
                  {stripStatus}
                </div>
              )}
            </div>
          </ToolPanel>

          {/* Parsed Prompts & Workflow */}
          <div className="space-y-4 lg:col-span-8">
            <ToolPanel eyebrow={copy.promptsEyebrow} title={copy.promptsTitle}>
              {info.rawChunks.length === 0 ? (
                <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 text-xs">
                  <div className="font-semibold text-[var(--pt-ink)]">{copy.noMetaTitle}</div>
                  <p className="mt-1 text-[var(--pt-ink-muted)]">{copy.noMetaHint}</p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {info.positivePrompt && (
                    <ToolField label={copy.positiveLabel}>
                      <CodeOutput value={info.positivePrompt} />
                    </ToolField>
                  )}

                  {info.negativePrompt && (
                    <ToolField label={copy.negativeLabel}>
                      <CodeOutput value={info.negativePrompt} />
                    </ToolField>
                  )}

                  {Object.keys(info.params).length > 0 && (
                    <ToolField label={copy.paramsLabel}>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(info.params).map(([k, v]) => (
                          <div
                            key={k}
                            className="inline-flex items-center gap-1.5 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs"
                          >
                            <span className="text-[var(--pt-ink-muted)]">{k}:</span>
                            <span className="pt-mono font-semibold text-[var(--pt-ink)]">{v}</span>
                          </div>
                        ))}
                      </div>
                    </ToolField>
                  )}
                </div>
              )}
            </ToolPanel>

            {(info.comfyPromptJson || info.comfyWorkflowJson) && (
              <ToolPanel
                eyebrow={copy.comfyEyebrow}
                title={copy.comfyTitle}
                actions={
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      downloadText(
                        info.comfyWorkflowJson ?? info.comfyPromptJson ?? '{}',
                        'comfyui-workflow.json',
                        'application/json',
                        { brand: true },
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    workflow.json
                  </ToolButton>
                }
              >
                <div className="max-h-72 overflow-y-auto">
                  <CodeOutput value={info.comfyWorkflowJson ?? info.comfyPromptJson ?? ''} />
                </div>
              </ToolPanel>
            )}

            {info.rawChunks.length > 0 && (
              <ToolPanel eyebrow={copy.rawChunksEyebrow} title={copy.rawChunksTitle}>
                <div className="space-y-2.5">
                  {info.rawChunks.map((ch, idx) => (
                    <div
                      key={`${ch.keyword}-${idx}`}
                      className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <ToolBadge tone="accent2">{ch.chunkType}</ToolBadge>
                          <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                            {ch.keyword}
                          </span>
                        </div>
                        <CopyButton value={ch.value} />
                      </div>
                      <pre className="max-h-40 overflow-auto pt-mono text-xs whitespace-pre-wrap text-[var(--pt-ink-soft)]">
                        {ch.value}
                      </pre>
                    </div>
                  ))}
                </div>
              </ToolPanel>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
