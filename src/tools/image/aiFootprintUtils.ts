export type FootprintMediaKind = 'image' | 'video'

export type FootprintFormat =
  | 'JPEG'
  | 'PNG'
  | 'WebP'
  | 'HEIC'
  | 'AVIF'
  | 'MP4'
  | 'MOV'
  | 'M4V'
  | 'OTHER'

export type FootprintCategory =
  | 'c2pa'
  | 'ai-tag'
  | 'ai-prompt'
  | 'gps'
  | 'device'
  | 'software'
  | 'xmp-iptc'
  | 'comment'
  | 'container'

export type FootprintSeverity = 'high' | 'medium' | 'low'

export type CleanStrategy =
  | 'lossless-jpeg'
  | 'lossless-png'
  | 'lossless-webp'
  | 'ffmpeg-remux'
  | 'heic-convert'
  | 'canvas-reencode'

export interface FootprintFinding {
  id: string
  category: FootprintCategory
  severity: FootprintSeverity
  key: string
  value: string
  location: string
}

export interface BinaryBlockInfo {
  name: string
  bytes: number
  classification: 'pixel' | 'color' | 'metadata' | 'c2pa' | 'ai'
  willStrip: boolean
  note?: string
}

export interface FootprintReport {
  fileName: string
  fileSize: number
  mediaKind: FootprintMediaKind
  format: FootprintFormat
  riskLevel: 'high' | 'medium' | 'low' | 'clean'
  aiDetected: boolean
  c2paDetected: boolean
  gpsDetected: boolean
  gpsCoords: { lat: number; lng: number } | null
  detectedSources: string[]
  findings: FootprintFinding[]
  blocks: BinaryBlockInfo[]
  metadataBytes: number
  hasIccProfile: boolean
  cleanStrategy: CleanStrategy
}

export interface ScrubOptions {
  preserveIcc: boolean
  sanitizeFilename: boolean
}

export interface ScrubResult {
  blob: Blob
  fileName: string
  mimeType: string
  strategy: CleanStrategy
  originalBytes: number
  cleanedBytes: number
  savedBytes: number
  verifiedReport: FootprintReport
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

const C2PA_JUMBF_UUID_HEX = 'd8fec3d61b0e483c92975828877ec481'
const ADOBE_XMP_UUID_HEX = 'be7acfcb97a942e89c71999491e3afac'

const AI_SIGNATURE_RULES: Array<{ label: string; pattern: RegExp }> = [
  { label: 'ChatGPT / OpenAI', pattern: /\b(openai|chatgpt|dall[\s-]?e|gpt-image|sora)\b/i },
  { label: 'Midjourney', pattern: /\bmidjourney\b/i },
  { label: 'Google Gemini / Imagen', pattern: /\b(google\s+ai|gemini|imagen|veo|made with google ai)\b/i },
  { label: 'Adobe Firefly', pattern: /\b(firefly|adobe\s+generative)\b/i },
  { label: 'Stable Diffusion / A1111', pattern: /\b(stable\s+diffusion|automatic1111|sd-webui|sdxl|flux\.1|cfg scale:|negative prompt:)\b/i },
  { label: 'ComfyUI', pattern: /\b(comfyui|ksampler|cliptextencode)\b/i },
  { label: 'NovelAI', pattern: /\bnovelai\b/i },
  { label: 'Ideogram', pattern: /\bideogram\b/i },
  { label: 'Grok / xAI', pattern: /\b(grok|aurora\s+xai|xai)\b/i },
  { label: 'Runway', pattern: /\brunway(\s*ml|\s*gen)?\b/i },
  { label: 'Kling AI', pattern: /\b(kling|kuaishou\s+ai)\b/i },
  { label: 'Luma Dream Machine', pattern: /\b(luma\s*ai|dream\s*machine)\b/i },
  { label: 'Pika', pattern: /\bpika(\s*labs|\s*art)?\b/i },
  { label: 'Hailuo / MiniMax', pattern: /\b(hailuo|minimax)\b/i },
  { label: 'ByteDance / Jimeng / Seedance', pattern: /\b(jimeng|seedance|seedream|doubao|dreamina)\b/i },
  { label: 'Trained Algorithmic Media (IPTC)', pattern: /trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|algorithmicMedia/i },
  { label: 'C2PA Content Credentials', pattern: /\b(c2pa|content\s+credentials|cai\.contentauthenticity|jumbf)\b/i },
]

const IFD0_TAGS: Record<number, string> = {
  0x010e: 'ImageDescription',
  0x010f: 'Camera Make',
  0x0110: 'Camera Model',
  0x0112: 'Orientation',
  0x0131: 'Software',
  0x0132: 'Modify Date',
  0x013b: 'Artist',
  0x8298: 'Copyright',
  0x9c9b: 'XPTitle',
  0x9c9c: 'XPComment',
  0x9c9d: 'XPAuthor',
  0x9c9e: 'XPKeywords',
}

const EXIF_SUB_TAGS: Record<number, string> = {
  0x9003: 'Date Taken',
  0x9004: 'Date Digitized',
  0x9286: 'UserComment',
  0xa431: 'BodySerialNumber',
  0xa433: 'Lens Make',
  0xa434: 'Lens Model',
}

const MP4_ATOM_LABELS: Record<string, string> = {
  '\u00a9nam': 'Title',
  '\u00a9ART': 'Artist',
  '\u00a9alb': 'Album',
  '\u00a9day': 'Creation Date',
  '\u00a9too': 'Encoder / Software',
  '\u00a9swr': 'Software',
  '\u00a9cmt': 'Comment',
  '\u00a9des': 'Description',
  '\u00a9mak': 'Device Make',
  '\u00a9mod': 'Device Model',
  '\u00a9xyz': 'GPS Location (ISO 6709)',
  'desc': 'Description',
  'ldes': 'Long Description',
  'cprt': 'Copyright',
  'purd': 'Purchase Date',
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  const end = Math.min(bytes.length, offset + length)
  let out = ''
  for (let i = offset; i < end; i++) {
    const code = bytes[i]
    if (code === 0) break
    if (code >= 32 && code <= 126) out += String.fromCharCode(code)
  }
  return out
}

function readLatin1(bytes: Uint8Array, offset: number, length: number): string {
  const end = Math.min(bytes.length, offset + length)
  let out = ''
  for (let i = offset; i < end; i++) {
    out += String.fromCharCode(bytes[i])
  }
  return out
}

function toHex(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0')
  }
  return out
}

function truncateValue(str: string, max = 600): string {
  const cleaned = str.replace(/\0+/g, '').trim()
  if (cleaned.length <= max) return cleaned
  return `${cleaned.slice(0, max)}… (${cleaned.length.toLocaleString()} chars)`
}

function detectAiMatches(text: string): string[] {
  const matched: string[] = []
  for (const rule of AI_SIGNATURE_RULES) {
    if (rule.pattern.test(text)) {
      matched.push(rule.label)
    }
  }
  return matched
}

function extractReadableStrings(bytes: Uint8Array, maxBytes = 65536): string {
  const slice = bytes.subarray(0, Math.min(bytes.length, maxBytes))
  const chunks: string[] = []
  let current = ''
  for (let i = 0; i < slice.length; i++) {
    const b = slice[i]
    if (b >= 32 && b <= 126) {
      current += String.fromCharCode(b)
    } else {
      if (current.length >= 4) chunks.push(current)
      current = ''
    }
  }
  if (current.length >= 4) chunks.push(current)
  return chunks.join(' ')
}

function summarizeC2paPayload(bytes: Uint8Array): string {
  const text = extractReadableStrings(bytes, 131072)
  const highlights: string[] = []
  const genMatch = text.match(/claim_generator[_\s:="-]*([A-Za-z0-9 ._/-]{3,60})/i)
  if (genMatch?.[1]) highlights.push(`Generator: ${genMatch[1].trim()}`)

  const actionMatches = text.match(/c2pa\.(created|edited|converted|transcoded|placed)/gi)
  if (actionMatches && actionMatches.length > 0) {
    const uniqueActions = [...new Set(actionMatches.map((a) => a.toLowerCase()))]
    highlights.push(`Actions: ${uniqueActions.join(', ')}`)
  }

  const dsMatch = text.match(
    /(trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|algorithmicMedia|digitalCapture|digitalArt)/i,
  )
  if (dsMatch?.[1]) highlights.push(`DigitalSourceType: ${dsMatch[1]}`)

  for (const label of detectAiMatches(text)) {
    if (label !== 'C2PA Content Credentials' && !highlights.includes(label)) {
      highlights.push(label)
    }
  }

  if (highlights.length === 0) {
    return `JUMBF C2PA manifest (${bytes.byteLength.toLocaleString()} bytes)`
  }
  return `${highlights.join(' · ')} (${bytes.byteLength.toLocaleString()} bytes)`
}

async function inflateZlib(compressed: Uint8Array): Promise<string> {
  try {
    if (typeof DecompressionStream === 'undefined') return ''
    const stream = new Blob([new Uint8Array(compressed)])
      .stream()
      .pipeThrough(new DecompressionStream('deflate'))
    const out = await new Response(stream).arrayBuffer()
    return new TextDecoder('utf-8').decode(out)
  } catch {
    return ''
  }
}

function decodeUserComment(raw: Uint8Array): string {
  if (raw.length <= 8) return ''
  const prefix = readLatin1(raw, 0, 8)
  const payload = raw.subarray(8)
  if (prefix.startsWith('UNICODE')) {
    try {
      // Heuristic: UTF-16BE if first byte is 0 and second is printable ASCII
      const isBe = payload.length >= 2 && payload[0] === 0 && payload[1] >= 32
      return new TextDecoder(isBe ? 'utf-16be' : 'utf-16le')
        .decode(payload)
        .replace(/\0+/g, '')
        .trim()
    } catch {
      return ''
    }
  }
  return new TextDecoder('utf-8', { fatal: false })
    .decode(prefix.startsWith('ASCII') ? payload : raw)
    .replace(/\0+/g, '')
    .trim()
}

function parseTiffExif(
  bytes: Uint8Array,
  tiffStart: number,
  location: string,
  addFinding: (
    category: FootprintCategory,
    severity: FootprintSeverity,
    key: string,
    value: string,
    loc: string,
  ) => void,
  onGps: (coords: { lat: number; lng: number }) => void,
): void {
  if (tiffStart + 8 > bytes.length) return
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const byteOrder = view.getUint16(tiffStart, false)
  if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) return
  const little = byteOrder === 0x4949
  const firstIfdOffset = view.getUint32(tiffStart + 4, little)

  const readIfd = (
    ifdRelOffset: number,
    tagMap: Record<number, string>,
  ): { exifPtr?: number; gpsPtr?: number } => {
    const abs = tiffStart + ifdRelOffset
    if (abs < tiffStart || abs + 2 > bytes.length) return {}
    const count = view.getUint16(abs, little)
    let exifPtr: number | undefined
    let gpsPtr: number | undefined

    for (let i = 0; i < count; i++) {
      const entryOff = abs + 2 + i * 12
      if (entryOff + 12 > bytes.length) break
      const tag = view.getUint16(entryOff, little)
      const type = view.getUint16(entryOff + 2, little)
      const num = view.getUint32(entryOff + 4, little)
      const valFieldOff = entryOff + 8

      if (tag === 0x8769) {
        exifPtr = view.getUint32(valFieldOff, little)
        continue
      }
      if (tag === 0x8825) {
        gpsPtr = view.getUint32(valFieldOff, little)
        continue
      }

      const label = tagMap[tag]
      if (!label) continue

      const typeSizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 }
      const elemSize = typeSizes[type] ?? 1
      const totalBytes = num * elemSize
      const dataOff =
        totalBytes <= 4 ? valFieldOff : tiffStart + view.getUint32(valFieldOff, little)
      if (dataOff < tiffStart || dataOff + totalBytes > bytes.length) continue

      let val = ''
      if (type === 2) {
        val = new TextDecoder('utf-8', { fatal: false })
          .decode(bytes.subarray(dataOff, dataOff + totalBytes))
          .replace(/\0+/g, '')
          .trim()
      } else if (tag === 0x9286 && type === 7) {
        val = decodeUserComment(bytes.subarray(dataOff, dataOff + totalBytes))
      } else if (type === 1 && tag >= 0x9c9b && tag <= 0x9c9e) {
        try {
          val = new TextDecoder('utf-16le')
            .decode(bytes.subarray(dataOff, dataOff + totalBytes))
            .replace(/\0+/g, '')
            .trim()
        } catch {
          val = ''
        }
      } else if (type === 3 && num === 1) {
        val = String(view.getUint16(dataOff, little))
      } else if (type === 4 && num === 1) {
        val = String(view.getUint32(dataOff, little))
      }

      if (!val) continue
      const aiHits = detectAiMatches(val)
      if (aiHits.length > 0 || (tag === 0x9286 && /steps:|negative prompt:|sampler:/i.test(val))) {
        addFinding(
          tag === 0x9286 ? 'ai-prompt' : 'ai-tag',
          'high',
          label,
          truncateValue(val),
          location,
        )
      } else if (
        label === 'Software' ||
        label === 'Artist' ||
        label === 'Copyright' ||
        label === 'ImageDescription'
      ) {
        addFinding('software', 'medium', label, truncateValue(val), location)
      } else {
        addFinding('device', 'low', label, truncateValue(val), location)
      }
    }

    return { exifPtr, gpsPtr }
  }

  const ifd0 = readIfd(firstIfdOffset, IFD0_TAGS)
  if (ifd0.exifPtr) {
    readIfd(ifd0.exifPtr, EXIF_SUB_TAGS)
  }
  if (ifd0.gpsPtr) {
    const gpsAbs = tiffStart + ifd0.gpsPtr
    if (gpsAbs + 2 <= bytes.length) {
      const count = view.getUint16(gpsAbs, little)
      let latRef = 'N'
      let lngRef = 'E'
      let latVals: number[] | null = null
      let lngVals: number[] | null = null
      const readRationals3 = (off: number): number[] | null => {
        if (off < tiffStart || off + 24 > bytes.length) return null
        const out: number[] = []
        for (let k = 0; k < 3; k++) {
          const n = view.getUint32(off + k * 8, little)
          const d = view.getUint32(off + k * 8 + 4, little)
          out.push(d ? n / d : 0)
        }
        return out
      }
      for (let i = 0; i < count; i++) {
        const e = gpsAbs + 2 + i * 12
        if (e + 12 > bytes.length) break
        const tag = view.getUint16(e, little)
        const valOff = view.getUint32(e + 8, little)
        if (tag === 1) latRef = String.fromCharCode(view.getUint8(e + 8))
        else if (tag === 2) latVals = readRationals3(tiffStart + valOff)
        else if (tag === 3) lngRef = String.fromCharCode(view.getUint8(e + 8))
        else if (tag === 4) lngVals = readRationals3(tiffStart + valOff)
      }
      if (latVals && lngVals) {
        const lat = (latVals[0] + latVals[1] / 60 + latVals[2] / 3600) * (latRef === 'S' ? -1 : 1)
        const lng = (lngVals[0] + lngVals[1] / 60 + lngVals[2] / 3600) * (lngRef === 'W' ? -1 : 1)
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          onGps({ lat, lng })
          addFinding(
            'gps',
            'high',
            'GPS Coordinates',
            `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
            `${location} / GPS IFD`,
          )
        }
      }
    }
  }
}

function parseXmpXml(
  xmpText: string,
  location: string,
  addFinding: (
    category: FootprintCategory,
    severity: FootprintSeverity,
    key: string,
    value: string,
    loc: string,
  ) => void,
): void {
  const patterns: Array<{
    key: string
    regex: RegExp
    defaultCategory: FootprintCategory
    defaultSeverity: FootprintSeverity
  }> = [
    {
      key: 'IPTC DigitalSourceType',
      regex: /(?:iptcExt|plus):DigitalSourceType\s*=\s*["']([^"']+)["']|<(?:iptcExt|plus):DigitalSourceType[^>]*>([^<]+)</i,
      defaultCategory: 'xmp-iptc',
      defaultSeverity: 'low',
    },
    {
      key: 'XMP CreatorTool',
      regex: /xmp:CreatorTool\s*=\s*["']([^"']+)["']|<xmp:CreatorTool[^>]*>([^<]+)</i,
      defaultCategory: 'software',
      defaultSeverity: 'medium',
    },
    {
      key: 'Photoshop Credit',
      regex: /photoshop:Credit\s*=\s*["']([^"']+)["']|<photoshop:Credit[^>]*>([^<]+)</i,
      defaultCategory: 'xmp-iptc',
      defaultSeverity: 'medium',
    },
    {
      key: 'TIFF Software (XMP)',
      regex: /tiff:Software\s*=\s*["']([^"']+)["']|<tiff:Software[^>]*>([^<]+)</i,
      defaultCategory: 'software',
      defaultSeverity: 'medium',
    },
    {
      key: 'DC Description (XMP)',
      regex: /<dc:description>[\s\S]*?<rdf:li[^>]*>([^<]+)<\/rdf:li>/i,
      defaultCategory: 'xmp-iptc',
      defaultSeverity: 'medium',
    },
    {
      key: 'DC Creator (XMP)',
      regex: /<dc:creator>[\s\S]*?<rdf:li[^>]*>([^<]+)<\/rdf:li>/i,
      defaultCategory: 'xmp-iptc',
      defaultSeverity: 'low',
    },
    {
      key: 'C2PA / Provenance (XMP)',
      regex: /(?:c2pa|dcterms):(?:provenance|manifest|claim_generator)\s*=\s*["']([^"']+)["']|<(?:c2pa|dcterms):(?:provenance|manifest|claim_generator)[^>]*>([^<]+)</i,
      defaultCategory: 'c2pa',
      defaultSeverity: 'high',
    },
  ]

  let foundSpecific = false
  for (const item of patterns) {
    const match = xmpText.match(item.regex)
    const rawVal = (match?.[1] ?? match?.[2] ?? '').trim()
    if (!rawVal) continue
    foundSpecific = true
    const aiHits = detectAiMatches(rawVal)
    const category: FootprintCategory =
      item.defaultCategory === 'c2pa'
        ? 'c2pa'
        : aiHits.length > 0
          ? 'ai-tag'
          : item.defaultCategory
    const severity: FootprintSeverity =
      category === 'c2pa' || category === 'ai-tag' ? 'high' : item.defaultSeverity
    addFinding(category, severity, item.key, truncateValue(rawVal), location)
  }

  // Fallback check if XMP contains AI keywords not captured by specific tags
  const rawAi = detectAiMatches(xmpText)
  if (!foundSpecific) {
    addFinding(
      rawAi.length > 0 ? 'ai-tag' : 'xmp-iptc',
      rawAi.length > 0 ? 'high' : 'medium',
      'XMP Packet',
      rawAi.length > 0
        ? `Matched: ${rawAi.join(', ')} (${xmpText.length.toLocaleString()} chars)`
        : `Embedded Adobe XMP packet (${xmpText.length.toLocaleString()} chars)`,
      location,
    )
  } else if (rawAi.includes('Trained Algorithmic Media (IPTC)') && !/DigitalSourceType/i.test(xmpText)) {
    addFinding('ai-tag', 'high', 'IPTC AI Marker', 'trainedAlgorithmicMedia', location)
  }
}

function detectFormat(bytes: Uint8Array, file: File): {
  format: FootprintFormat
  mediaKind: FootprintMediaKind
} {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return { format: 'JPEG', mediaKind: 'image' }
  }
  if (bytes.length >= 8 && PNG_SIG.every((b, idx) => bytes[idx] === b)) {
    return { format: 'PNG', mediaKind: 'image' }
  }
  if (
    bytes.length >= 12 &&
    readLatin1(bytes, 0, 4) === 'RIFF' &&
    readLatin1(bytes, 8, 4) === 'WEBP'
  ) {
    return { format: 'WebP', mediaKind: 'image' }
  }
  if (bytes.length >= 12 && readLatin1(bytes, 4, 4) === 'ftyp') {
    const majorBrand = readLatin1(bytes, 8, 4).toLowerCase()
    const ext = file.name.toLowerCase()
    if (
      majorBrand === 'heic' ||
      majorBrand === 'heix' ||
      majorBrand === 'hevc' ||
      majorBrand === 'mif1' ||
      majorBrand === 'msf1' ||
      ext.endsWith('.heic') ||
      ext.endsWith('.heif')
    ) {
      return { format: 'HEIC', mediaKind: 'image' }
    }
    if (majorBrand === 'avif' || majorBrand === 'avis' || ext.endsWith('.avif')) {
      return { format: 'AVIF', mediaKind: 'image' }
    }
    if (majorBrand === 'qt  ' || ext.endsWith('.mov')) {
      return { format: 'MOV', mediaKind: 'video' }
    }
    if (majorBrand === 'm4v ' || ext.endsWith('.m4v')) {
      return { format: 'M4V', mediaKind: 'video' }
    }
    return { format: 'MP4', mediaKind: 'video' }
  }

  const lower = file.name.toLowerCase()
  if (file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv)$/.test(lower)) {
    return {
      format: lower.endsWith('.mov') ? 'MOV' : lower.endsWith('.m4v') ? 'M4V' : 'MP4',
      mediaKind: 'video',
    }
  }
  return { format: 'OTHER', mediaKind: 'image' }
}

function parseQuickTimeKeys(
  bytes: Uint8Array,
  payloadStart: number,
  payloadEnd: number,
): string[] {
  if (payloadStart + 8 > payloadEnd) return []
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const entryCount = dv.getUint32(payloadStart + 4, false)
  const keys: string[] = []
  let pos = payloadStart + 8
  const maxEntries = Math.min(entryCount, 4096)
  for (let i = 0; i < maxEntries && pos + 8 <= payloadEnd; i++) {
    const keySize = dv.getUint32(pos, false)
    if (keySize < 8 || pos + keySize > payloadEnd) break
    const keyVal = new TextDecoder('utf-8', { fatal: false })
      .decode(bytes.subarray(pos + 8, pos + keySize))
      .replace(/\0+/g, '')
      .trim()
    keys.push(keyVal)
    pos += keySize
  }
  return keys
}

function decodeIlstItemValue(inner: Uint8Array): string {
  if (inner.length >= 16 && readLatin1(inner, 4, 4) === 'data') {
    const dv = new DataView(inner.buffer, inner.byteOffset, inner.byteLength)
    const dataSize = dv.getUint32(0, false)
    const dataEnd = dataSize >= 16 && dataSize <= inner.length ? dataSize : inner.length
    const typeIndicator = dv.getUint32(8, false)
    const payload = inner.subarray(16, dataEnd)
    if (typeIndicator === 2) {
      try {
        return new TextDecoder('utf-16be').decode(payload).replace(/\0+/g, '').trim()
      } catch {
        // Fall through to UTF-8 decoding
      }
    }
    return new TextDecoder('utf-8', { fatal: false })
      .decode(payload)
      .replace(/\0+/g, '')
      .trim()
  }
  return extractReadableStrings(inner, 4096).trim()
}

function inspectIsoBmffBoxes(
  bytes: Uint8Array,
  start: number,
  end: number,
  parentPath: string,
  depth: number,
  addFinding: (
    category: FootprintCategory,
    severity: FootprintSeverity,
    key: string,
    value: string,
    loc: string,
  ) => void,
  blocks: BinaryBlockInfo[],
  onIcc: () => void,
  onMetaBytes: (n: number) => void,
  onGps: (coords: { lat: number; lng: number }) => void,
  mdtaKeys?: string[],
  inIlst = false,
): void {
  if (depth > 6) return
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = start

  while (offset + 8 <= end) {
    let size = view.getUint32(offset, false)
    const boxType = readLatin1(bytes, offset + 4, 4)
    let headerSize = 8
    if (size === 1) {
      if (offset + 16 > end) break
      const hi = view.getUint32(offset + 8, false)
      const lo = view.getUint32(offset + 12, false)
      size = hi * 2 ** 32 + lo
      headerSize = 16
    } else if (size === 0) {
      size = end - offset
    }
    if (size < headerSize || offset + size > end) break

    const payloadStart = offset + headerSize
    const payloadEnd = offset + size
    const boxPath = parentPath ? `${parentPath} / ${boxType}` : boxType

    if (depth === 0) {
      let classification: BinaryBlockInfo['classification'] = 'pixel'
      let willStrip = false
      if (boxType === 'uuid' || boxType === 'jumb' || boxType === 'XMP_') {
        classification = 'metadata'
        willStrip = true
      } else if (boxType === 'meta' || boxType === 'udta') {
        classification = 'metadata'
        willStrip = true
      }
      blocks.push({
        name: boxType,
        bytes: size,
        classification,
        willStrip,
      })
    }

    if (boxType === 'uuid' && payloadEnd - payloadStart >= 16) {
      const uuidHex = toHex(bytes.subarray(payloadStart, payloadStart + 16))
      const inner = bytes.subarray(payloadStart + 16, payloadEnd)
      onMetaBytes(size)
      if (uuidHex === C2PA_JUMBF_UUID_HEX || readLatin1(inner, 0, Math.min(64, inner.length)).includes('c2pa')) {
        if (depth === 0 && blocks.length > 0) blocks[blocks.length - 1].classification = 'c2pa'
        addFinding('c2pa', 'high', 'C2PA JUMBF Box', summarizeC2paPayload(inner), boxPath)
      } else if (uuidHex === ADOBE_XMP_UUID_HEX) {
        const xml = new TextDecoder('utf-8', { fatal: false }).decode(inner)
        parseXmpXml(xml, boxPath, addFinding)
      } else {
        const text = extractReadableStrings(inner, 8192)
        const aiHits = detectAiMatches(text)
        if (aiHits.length > 0) {
          if (depth === 0 && blocks.length > 0) blocks[blocks.length - 1].classification = 'ai'
          addFinding('ai-tag', 'high', `UUID Box (${uuidHex.slice(0, 8)}…)`, aiHits.join(', '), boxPath)
        } else {
          addFinding('container', 'low', `UUID Box (${uuidHex.slice(0, 8)}…)`, `${size.toLocaleString()} bytes`, boxPath)
        }
      }
    } else if (boxType === 'jumb') {
      onMetaBytes(size)
      const inner = bytes.subarray(payloadStart, payloadEnd)
      if (depth === 0 && blocks.length > 0) blocks[blocks.length - 1].classification = 'c2pa'
      addFinding('c2pa', 'high', 'JUMBF / C2PA Box', summarizeC2paPayload(inner), boxPath)
    } else if (boxType === 'XMP_') {
      onMetaBytes(size)
      const xml = new TextDecoder('utf-8', { fatal: false }).decode(
        bytes.subarray(payloadStart, payloadEnd),
      )
      parseXmpXml(xml, boxPath, addFinding)
    } else if (boxType === 'colr') {
      const colorType = readLatin1(bytes, payloadStart, 4)
      if (colorType === 'prof' || colorType === 'rICC') onIcc()
    } else if (boxType === 'udta') {
      onMetaBytes(size)
      inspectIsoBmffBoxes(
        bytes,
        payloadStart,
        payloadEnd,
        boxPath,
        depth + 1,
        addFinding,
        blocks,
        onIcc,
        onMetaBytes,
        onGps,
      )
    } else if (boxType === 'meta') {
      // QuickTime .mov meta atoms omit the 4-byte ISO-BMFF FullBox version/flags header
      const probeType =
        payloadStart + 8 <= payloadEnd ? readLatin1(bytes, payloadStart + 4, 4) : ''
      const probeSize =
        payloadStart + 8 <= payloadEnd ? view.getUint32(payloadStart, false) : 0
      const isQtNonFullBoxMeta =
        (probeType === 'hdlr' || probeType === 'keys' || probeType === 'ilst') &&
        probeSize >= 8 &&
        payloadStart + probeSize <= payloadEnd
      const childStart = isQtNonFullBoxMeta ? payloadStart : payloadStart + 4
      if (childStart < payloadEnd) {
        // Pre-scan direct children for QuickTime mdta `keys` so `ilst` entries can resolve 1-based IDs
        let localKeys: string[] | undefined
        let scanOff = childStart
        while (scanOff + 8 <= payloadEnd) {
          let cSize = view.getUint32(scanOff, false)
          const cType = readLatin1(bytes, scanOff + 4, 4)
          let cHeader = 8
          if (cSize === 1) {
            if (scanOff + 16 > payloadEnd) break
            cSize =
              view.getUint32(scanOff + 8, false) * 2 ** 32 + view.getUint32(scanOff + 12, false)
            cHeader = 16
          } else if (cSize === 0) {
            cSize = payloadEnd - scanOff
          }
          if (cSize < cHeader || scanOff + cSize > payloadEnd) break
          if (cType === 'keys') {
            const parsed = parseQuickTimeKeys(bytes, scanOff + cHeader, scanOff + cSize)
            if (parsed.length > 0) localKeys = parsed
            break
          }
          scanOff += cSize
        }

        inspectIsoBmffBoxes(
          bytes,
          childStart,
          payloadEnd,
          boxPath,
          depth + 1,
          addFinding,
          blocks,
          onIcc,
          onMetaBytes,
          onGps,
          localKeys ?? mdtaKeys,
        )
      }
    } else if (boxType === 'ilst') {
      inspectIsoBmffBoxes(
        bytes,
        payloadStart,
        payloadEnd,
        boxPath,
        depth + 1,
        addFinding,
        blocks,
        onIcc,
        onMetaBytes,
        onGps,
        mdtaKeys,
        true,
      )
    } else if (boxType === 'moov' || boxType === 'trak' || boxType === 'iprp' || boxType === 'ipco') {
      inspectIsoBmffBoxes(
        bytes,
        payloadStart,
        payloadEnd,
        boxPath,
        depth + 1,
        addFinding,
        blocks,
        onIcc,
        onMetaBytes,
        onGps,
      )
    } else if (boxType in MP4_ATOM_LABELS) {
      onMetaBytes(size)
      const val = decodeIlstItemValue(bytes.subarray(payloadStart, payloadEnd))
      if (val) {
        if (boxType === '\u00a9xyz') {
          const m = val.match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/)
          if (m) {
            const lat = Number(m[1])
            const lng = Number(m[2])
            if (Number.isFinite(lat) && Number.isFinite(lng)) onGps({ lat, lng })
          }
          addFinding('gps', 'high', MP4_ATOM_LABELS[boxType], truncateValue(val), boxPath)
        } else {
          const aiHits = detectAiMatches(val)
          addFinding(
            aiHits.length > 0 ? 'ai-tag' : 'software',
            aiHits.length > 0 ? 'high' : 'medium',
            MP4_ATOM_LABELS[boxType],
            truncateValue(val),
            boxPath,
          )
        }
      }
    } else if (inIlst && mdtaKeys && mdtaKeys.length > 0) {
      const keyIndex = view.getUint32(offset + 4, false)
      if (keyIndex >= 1 && keyIndex <= mdtaKeys.length) {
        const keyName = mdtaKeys[keyIndex - 1]
        onMetaBytes(size)
        const val = decodeIlstItemValue(bytes.subarray(payloadStart, payloadEnd))
        if (val) {
          const itemPath = parentPath ? `${parentPath} / ${keyName}` : keyName
          if (/location|iso6709|gps/i.test(keyName)) {
            const m = val.match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/)
            if (m) {
              const lat = Number(m[1])
              const lng = Number(m[2])
              if (Number.isFinite(lat) && Number.isFinite(lng)) onGps({ lat, lng })
            }
            addFinding('gps', 'high', keyName, truncateValue(val), itemPath)
          } else {
            const aiHits = detectAiMatches(val)
            addFinding(
              aiHits.length > 0 ? 'ai-tag' : 'software',
              aiHits.length > 0 ? 'high' : 'medium',
              keyName,
              truncateValue(val),
              itemPath,
            )
          }
        }
      }
    } else if (boxType === 'keys' || boxType === 'mdta') {
      const text = extractReadableStrings(bytes.subarray(payloadStart, payloadEnd), 16384)
      if (text.includes('com.apple.quicktime') || detectAiMatches(text).length > 0) {
        onMetaBytes(size)
        const aiHits = detectAiMatches(text)
        addFinding(
          aiHits.length > 0 ? 'ai-tag' : 'container',
          aiHits.length > 0 ? 'high' : 'medium',
          'QuickTime Metadata Keys',
          truncateValue(text, 280),
          boxPath,
        )
      }
    }

    offset = payloadEnd
  }
}

export async function inspectFootprints(file: File): Promise<FootprintReport> {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  const { format, mediaKind } = detectFormat(bytes, file)

  const findings: FootprintFinding[] = []
  const blocks: BinaryBlockInfo[] = []
  const detectedSourcesSet = new Set<string>()
  let gpsCoords: { lat: number; lng: number } | null = null
  let hasIccProfile = false
  let metadataBytes = 0
  let findingSeq = 0

  const addFinding = (
    category: FootprintCategory,
    severity: FootprintSeverity,
    key: string,
    value: string,
    location: string,
  ) => {
    const cleanVal = value.trim()
    if (!cleanVal) return
    findings.push({
      id: `f_${++findingSeq}`,
      category,
      severity,
      key,
      value: cleanVal,
      location,
    })
    for (const label of detectAiMatches(`${key} ${cleanVal}`)) {
      detectedSourcesSet.add(label)
    }
    if (category === 'c2pa') {
      detectedSourcesSet.add('C2PA Content Credentials')
    }
  }

  // Check filename hints too (non-invasive informational check)
  const filenameAiHints = detectAiMatches(file.name)
  if (filenameAiHints.length > 0) {
    addFinding(
      'ai-tag',
      'low',
      'Filename AI Clue',
      `${file.name} (${filenameAiHints.join(', ')})`,
      'Filename',
    )
  }

  if (format === 'JPEG') {
    let offset = 2
    while (offset + 2 <= bytes.length) {
      if (bytes[offset] !== 0xff) break
      let markerOffset = offset + 1
      while (markerOffset < bytes.length && bytes[markerOffset] === 0xff) {
        markerOffset++
      }
      if (markerOffset >= bytes.length) break
      const marker = bytes[markerOffset]
      if (marker === 0x00) break
      if (marker === 0xda || marker === 0xd9) {
        blocks.push({
          name: marker === 0xda ? 'SOS (Compressed Image Data)' : 'EOI',
          bytes: bytes.length - offset,
          classification: 'pixel',
          willStrip: false,
        })
        break
      }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
        offset = markerOffset + 1
        continue
      }
      const lenOffset = markerOffset + 1
      if (lenOffset + 2 > bytes.length) break
      const segLen = view.getUint16(lenOffset, false)
      const segStart = lenOffset + 2
      const segEnd = lenOffset + segLen
      const segTotal = segEnd - offset
      if (segLen < 2 || segEnd > bytes.length) break

      const payload = bytes.subarray(segStart, segEnd)

      if (marker >= 0xe0 && marker <= 0xef) {
        const appNum = marker - 0xe0
        const prefix = readAscii(payload, 0, Math.min(32, payload.length))
        const isExif = marker === 0xe1 && readLatin1(payload, 0, 6) === 'Exif\0\0'
        const isXmp =
          marker === 0xe1 &&
          (prefix.startsWith('http://ns.adobe.com/xap/1.0/') ||
            prefix.startsWith('http://ns.adobe.com/xmp/extension/'))
        const isIcc = marker === 0xe2 && prefix.startsWith('ICC_PROFILE')
        const isJumbC2pa =
          marker === 0xeb &&
          (readLatin1(payload, 0, 2) === 'JP' ||
            extractReadableStrings(payload, 512).toLowerCase().includes('c2pa'))
        const isPhotoshop = marker === 0xed && prefix.startsWith('Photoshop')

        let classification: BinaryBlockInfo['classification'] = 'pixel'
        let willStrip = false
        let note: string | undefined

        if (marker === 0xe0 || marker === 0xee) {
          classification = 'pixel'
          willStrip = false
          note = marker === 0xe0 ? 'JFIF Header' : 'Adobe Color Transform'
        } else if (isIcc) {
          hasIccProfile = true
          classification = 'color'
          willStrip = false
          note = 'ICC Color Profile'
        } else if (isJumbC2pa) {
          classification = 'c2pa'
          willStrip = true
          metadataBytes += segTotal
          note = 'C2PA / JUMBF Credentials'
          addFinding('c2pa', 'high', 'C2PA Content Credentials', summarizeC2paPayload(payload), 'JPEG APP11 (JUMBF)')
        } else if (isExif) {
          classification = 'metadata'
          willStrip = true
          metadataBytes += segTotal
          note = 'EXIF / GPS'
          parseTiffExif(bytes, segStart + 6, 'JPEG APP1 (EXIF)', addFinding, (c) => {
            gpsCoords = c
          })
        } else if (isXmp) {
          classification = 'metadata'
          willStrip = true
          metadataBytes += segTotal
          note = 'Adobe XMP / IPTC'
          const nul = payload.indexOf(0)
          const xml = new TextDecoder('utf-8', { fatal: false }).decode(
            nul >= 0 ? payload.subarray(nul + 1) : payload,
          )
          const beforeCount = findings.length
          parseXmpXml(xml, 'JPEG APP1 (XMP)', addFinding)
          if (findings.slice(beforeCount).some((f) => f.category === 'ai-tag' || f.category === 'c2pa')) {
            classification = 'ai'
          }
        } else if (isPhotoshop) {
          classification = 'metadata'
          willStrip = true
          metadataBytes += segTotal
          note = 'Photoshop / IPTC IRB'
          addFinding(
            'xmp-iptc',
            'medium',
            'Photoshop / IPTC IRB',
            `${segTotal.toLocaleString()} bytes of IPTC / Photoshop metadata`,
            'JPEG APP13',
          )
        } else if (marker >= 0xe1 && marker <= 0xed) {
          classification = 'metadata'
          willStrip = true
          metadataBytes += segTotal
          const readable = extractReadableStrings(payload, 2048)
          const aiHits = detectAiMatches(readable)
          if (aiHits.length > 0) {
            classification = 'ai'
            addFinding('ai-tag', 'high', `APP${appNum} Segment`, aiHits.join(', '), `JPEG APP${appNum}`)
          } else {
            addFinding(
              'container',
              'low',
              `APP${appNum} Segment`,
              prefix || `${segTotal.toLocaleString()} bytes`,
              `JPEG APP${appNum}`,
            )
          }
        }

        blocks.push({
          name: `APP${appNum}`,
          bytes: segTotal,
          classification,
          willStrip,
          note,
        })
      } else if (marker === 0xfe) {
        metadataBytes += segTotal
        const comment = new TextDecoder('utf-8', { fatal: false }).decode(payload).trim()
        const aiHits = detectAiMatches(comment)
        blocks.push({
          name: 'COM',
          bytes: segTotal,
          classification: aiHits.length > 0 ? 'ai' : 'metadata',
          willStrip: true,
          note: 'JPEG Comment',
        })
        if (comment) {
          addFinding(
            aiHits.length > 0 ? 'ai-tag' : 'comment',
            aiHits.length > 0 ? 'high' : 'medium',
            'JPEG Comment',
            truncateValue(comment),
            'JPEG COM',
          )
        }
      } else {
        blocks.push({
          name: `0xFF${marker.toString(16).toUpperCase()}`,
          bytes: segTotal,
          classification: 'pixel',
          willStrip: false,
        })
      }

      offset = segEnd
    }
  } else if (format === 'PNG') {
    let offset = 8
    while (offset + 12 <= bytes.length) {
      const length = view.getUint32(offset, false)
      const chunkType = readLatin1(bytes, offset + 4, 4)
      const chunkTotal = 12 + length
      const dataStart = offset + 8
      const dataEnd = Math.min(bytes.length, dataStart + length)
      const data = bytes.subarray(dataStart, dataEnd)

      if (chunkType === 'caBX') {
        metadataBytes += chunkTotal
        blocks.push({
          name: 'caBX',
          bytes: chunkTotal,
          classification: 'c2pa',
          willStrip: true,
          note: 'C2PA Content Credentials',
        })
        addFinding('c2pa', 'high', 'C2PA Content Credentials', summarizeC2paPayload(data), 'PNG caBX')
      } else if (chunkType === 'tEXt' || chunkType === 'zTXt' || chunkType === 'iTXt') {
        metadataBytes += chunkTotal
        let keyword = ''
        let text = ''
        if (chunkType === 'tEXt') {
          const nul = data.indexOf(0)
          if (nul > 0) {
            keyword = readLatin1(data, 0, nul)
            text = new TextDecoder('utf-8', { fatal: false }).decode(data.subarray(nul + 1))
          }
        } else if (chunkType === 'zTXt') {
          const nul = data.indexOf(0)
          if (nul > 0 && nul + 2 < data.length) {
            keyword = readLatin1(data, 0, nul)
            text = await inflateZlib(data.subarray(nul + 2))
          }
        } else {
          const nul1 = data.indexOf(0)
          if (nul1 > 0 && nul1 + 3 < data.length) {
            keyword = readLatin1(data, 0, nul1)
            const compFlag = data[nul1 + 1]
            const nul2 = data.indexOf(0, nul1 + 3)
            const nul3 = nul2 >= 0 ? data.indexOf(0, nul2 + 1) : -1
            if (nul3 >= 0) {
              const payload = data.subarray(nul3 + 1)
              text =
                compFlag === 1
                  ? await inflateZlib(payload)
                  : new TextDecoder('utf-8', { fatal: false }).decode(payload)
            }
          }
        }

        const isXmpChunk = keyword.toLowerCase().includes('com.adobe.xmp') || text.includes('<x:xmpmeta')
        const isPromptKey = /^(parameters|prompt|workflow|comment|description)$/i.test(keyword)
        const aiHits = detectAiMatches(`${keyword} ${text}`)

        blocks.push({
          name: `${chunkType} (${keyword || 'text'})`,
          bytes: chunkTotal,
          classification: aiHits.length > 0 || isPromptKey ? 'ai' : 'metadata',
          willStrip: true,
          note: isXmpChunk ? 'Adobe XMP' : keyword || undefined,
        })

        if (isXmpChunk) {
          parseXmpXml(text, `PNG ${chunkType} (${keyword})`, addFinding)
        } else if (keyword || text) {
          const isAiPrompt =
            keyword === 'parameters' ||
            keyword === 'prompt' ||
            keyword === 'workflow' ||
            /steps:\s*\d+/i.test(text)
          addFinding(
            isAiPrompt ? 'ai-prompt' : aiHits.length > 0 ? 'ai-tag' : 'comment',
            isAiPrompt || aiHits.length > 0 ? 'high' : 'medium',
            keyword || chunkType,
            truncateValue(text || `${length} bytes`),
            `PNG ${chunkType}`,
          )
        }
      } else if (chunkType === 'eXIf') {
        metadataBytes += chunkTotal
        blocks.push({
          name: 'eXIf',
          bytes: chunkTotal,
          classification: 'metadata',
          willStrip: true,
          note: 'Embedded EXIF',
        })
        const before = findings.length
        parseTiffExif(bytes, dataStart, 'PNG eXIf', addFinding, (c) => {
          gpsCoords = c
        })
        if (findings.length === before) {
          addFinding('device', 'medium', 'PNG EXIF Chunk', `${length.toLocaleString()} bytes`, 'PNG eXIf')
        }
      } else if (chunkType === 'tIME') {
        metadataBytes += chunkTotal
        blocks.push({
          name: 'tIME',
          bytes: chunkTotal,
          classification: 'metadata',
          willStrip: true,
          note: 'Modification Timestamp',
        })
        if (data.length >= 7) {
          const dv = new DataView(data.buffer, data.byteOffset, data.byteLength)
          const yr = dv.getUint16(0, false)
          const mo = String(data[2]).padStart(2, '0')
          const dy = String(data[3]).padStart(2, '0')
          const hr = String(data[4]).padStart(2, '0')
          const mi = String(data[5]).padStart(2, '0')
          const sc = String(data[6]).padStart(2, '0')
          addFinding('device', 'low', 'PNG Timestamp', `${yr}-${mo}-${dy} ${hr}:${mi}:${sc} UTC`, 'PNG tIME')
        }
      } else if (chunkType === 'iCCP') {
        hasIccProfile = true
        blocks.push({
          name: 'iCCP',
          bytes: chunkTotal,
          classification: 'color',
          willStrip: false,
          note: 'ICC Color Profile',
        })
      } else {
        blocks.push({
          name: chunkType,
          bytes: chunkTotal,
          classification: 'pixel',
          willStrip: false,
        })
      }

      offset = dataEnd + 4
      if (chunkType === 'IEND') break
    }
  } else if (format === 'WebP') {
    let offset = 12
    while (offset + 8 <= bytes.length) {
      const fourcc = readLatin1(bytes, offset, 4)
      const size = view.getUint32(offset + 4, true)
      const padded = size + (size % 2)
      const chunkTotal = 8 + padded
      const dataStart = offset + 8
      const dataEnd = Math.min(bytes.length, dataStart + size)
      const data = bytes.subarray(dataStart, dataEnd)

      if (fourcc === 'C2PA' || fourcc === 'JUMB') {
        metadataBytes += chunkTotal
        blocks.push({
          name: fourcc,
          bytes: chunkTotal,
          classification: 'c2pa',
          willStrip: true,
          note: 'C2PA Content Credentials',
        })
        addFinding('c2pa', 'high', 'C2PA Content Credentials', summarizeC2paPayload(data), `WebP ${fourcc}`)
      } else if (fourcc === 'EXIF') {
        metadataBytes += chunkTotal
        blocks.push({
          name: 'EXIF',
          bytes: chunkTotal,
          classification: 'metadata',
          willStrip: true,
          note: 'EXIF / GPS',
        })
        const tiffOffset =
          readLatin1(data, 0, 6) === 'Exif\0\0' ? dataStart + 6 : dataStart
        const before = findings.length
        parseTiffExif(bytes, tiffOffset, 'WebP EXIF', addFinding, (c) => {
          gpsCoords = c
        })
        if (findings.length === before) {
          addFinding('device', 'medium', 'WebP EXIF Chunk', `${size.toLocaleString()} bytes`, 'WebP EXIF')
        }
      } else if (fourcc === 'XMP ') {
        metadataBytes += chunkTotal
        const xml = new TextDecoder('utf-8', { fatal: false }).decode(data)
        const before = findings.length
        parseXmpXml(xml, 'WebP XMP', addFinding)
        const hasAi = findings
          .slice(before)
          .some((f) => f.category === 'ai-tag' || f.category === 'c2pa')
        blocks.push({
          name: 'XMP',
          bytes: chunkTotal,
          classification: hasAi ? 'ai' : 'metadata',
          willStrip: true,
          note: 'Adobe XMP / IPTC',
        })
      } else if (fourcc === 'ICCP') {
        hasIccProfile = true
        blocks.push({
          name: 'ICCP',
          bytes: chunkTotal,
          classification: 'color',
          willStrip: false,
          note: 'ICC Color Profile',
        })
      } else {
        blocks.push({
          name: fourcc.trim(),
          bytes: chunkTotal,
          classification: 'pixel',
          willStrip: false,
        })
      }

      offset += chunkTotal
    }
  } else if (format === 'HEIC' || format === 'AVIF' || mediaKind === 'video') {
    inspectIsoBmffBoxes(
      bytes,
      0,
      bytes.length,
      '',
      0,
      addFinding,
      blocks,
      () => {
        hasIccProfile = true
      },
      (n) => {
        metadataBytes += n
      },
      (c) => {
        gpsCoords = c
      },
    )
  }

  const c2paDetected = findings.some((f) => f.category === 'c2pa')
  const aiDetected =
    c2paDetected ||
    findings.some((f) => f.category === 'ai-tag' || f.category === 'ai-prompt')
  const gpsDetected = gpsCoords !== null || findings.some((f) => f.category === 'gps')

  let riskLevel: FootprintReport['riskLevel'] = 'clean'
  if (findings.some((f) => f.severity === 'high')) {
    riskLevel = 'high'
  } else if (findings.some((f) => f.severity === 'medium')) {
    riskLevel = 'medium'
  } else if (findings.length > 0) {
    riskLevel = 'low'
  }

  let cleanStrategy: CleanStrategy = 'canvas-reencode'
  if (format === 'JPEG') cleanStrategy = 'lossless-jpeg'
  else if (format === 'PNG') cleanStrategy = 'lossless-png'
  else if (format === 'WebP') cleanStrategy = 'lossless-webp'
  else if (format === 'HEIC') cleanStrategy = 'heic-convert'
  else if (mediaKind === 'video') cleanStrategy = 'ffmpeg-remux'

  return {
    fileName: file.name,
    fileSize: file.size,
    mediaKind,
    format,
    riskLevel,
    aiDetected,
    c2paDetected,
    gpsDetected,
    gpsCoords,
    detectedSources: [...detectedSourcesSet],
    findings,
    blocks,
    metadataBytes,
    hasIccProfile,
    cleanStrategy,
  }
}

export function stripJpegFootprintsLossless(
  bytes: Uint8Array,
  preserveIcc: boolean,
): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 4 || view.getUint16(0, false) !== 0xffd8) return bytes

  const kept: Uint8Array[] = [bytes.subarray(0, 2)]
  let offset = 2

  while (offset + 2 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      kept.push(bytes.subarray(offset))
      break
    }
    let markerOffset = offset + 1
    while (markerOffset < bytes.length && bytes[markerOffset] === 0xff) {
      markerOffset++
    }
    if (markerOffset >= bytes.length) {
      kept.push(bytes.subarray(offset))
      break
    }
    const marker = bytes[markerOffset]
    if (marker === 0x00 || marker === 0xda || marker === 0xd9) {
      kept.push(bytes.subarray(offset))
      break
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      kept.push(bytes.subarray(offset, markerOffset + 1))
      offset = markerOffset + 1
      continue
    }
    const lenOffset = markerOffset + 1
    if (lenOffset + 2 > bytes.length) {
      kept.push(bytes.subarray(offset))
      break
    }
    const segLen = view.getUint16(lenOffset, false)
    const segStart = lenOffset + 2
    const segEnd = lenOffset + segLen
    if (segLen < 2 || segEnd > bytes.length) {
      kept.push(bytes.subarray(offset))
      break
    }

    const isIcc =
      marker === 0xe2 && readAscii(bytes.subarray(segStart, segEnd), 0, 11) === 'ICC_PROFILE'

    // Strip APP1..APP13 (EXIF, XMP, C2PA APP11 JUMBF, IPTC/Photoshop) & COM (0xFE)
    const shouldStrip =
      ((marker >= 0xe1 && marker <= 0xed) || marker === 0xfe) && !(preserveIcc && isIcc)

    if (!shouldStrip) {
      kept.push(bytes.subarray(offset, segEnd))
    }
    offset = segEnd
  }

  return concatUint8Arrays(kept)
}

export function stripPngFootprintsLossless(
  bytes: Uint8Array,
  preserveIcc: boolean,
): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const dropTypes = new Set(['tEXt', 'iTXt', 'zTXt', 'eXIf', 'caBX', 'tIME'])
  if (!preserveIcc) dropTypes.add('iCCP')

  const kept: Uint8Array[] = [bytes.subarray(0, 8)]
  let offset = 8

  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset, false)
    const chunkType = readLatin1(bytes, offset + 4, 4)
    const total = 12 + length
    if (offset + total > bytes.length) break
    if (!dropTypes.has(chunkType)) {
      kept.push(bytes.subarray(offset, offset + total))
    }
    offset += total
    if (chunkType === 'IEND') break
  }

  return concatUint8Arrays(kept)
}

export function stripWebpFootprintsLossless(
  bytes: Uint8Array,
  preserveIcc: boolean,
): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 12) return bytes

  const dropChunks = new Set(['EXIF', 'XMP ', 'C2PA', 'JUMB'])
  if (!preserveIcc) dropChunks.add('ICCP')

  const keptChunks: Uint8Array[] = []
  let hasIccKept = false
  let offset = 12

  while (offset + 8 <= bytes.length) {
    const fourcc = readLatin1(bytes, offset, 4)
    const size = view.getUint32(offset + 4, true)
    const padded = size + (size % 2)
    const total = 8 + padded
    if (offset + total > bytes.length) break

    if (!dropChunks.has(fourcc)) {
      if (fourcc === 'ICCP') hasIccKept = true
      const copy = new Uint8Array(bytes.subarray(offset, offset + total))
      keptChunks.push(copy)
    }
    offset += total
  }

  // Update VP8X flags if present so decoders don't expect removed EXIF/XMP/ICC chunks
  for (const chunk of keptChunks) {
    if (readLatin1(chunk, 0, 4) === 'VP8X' && chunk.length >= 18) {
      let flags = chunk[8]
      // Bit 3 (0x08) = EXIF, Bit 2 (0x04) = XMP, Bit 5 (0x20) = ICC
      flags &= ~0x08
      flags &= ~0x04
      if (!hasIccKept) flags &= ~0x20
      chunk[8] = flags
    }
  }

  const bodyLen = keptChunks.reduce((sum, c) => sum + c.byteLength, 0)
  const header = new Uint8Array(12)
  const hv = new DataView(header.buffer)
  header.set([0x52, 0x49, 0x46, 0x46], 0) // RIFF
  hv.setUint32(4, 4 + bodyLen, true)
  header.set([0x57, 0x45, 0x42, 0x50], 8) // WEBP

  return concatUint8Arrays([header, ...keptChunks])
}

function concatUint8Arrays(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.byteLength, 0)
  const out = new Uint8Array(total)
  let pos = 0
  for (const part of parts) {
    out.set(part, pos)
    pos += part.byteLength
  }
  return out
}

export function buildCleanFileName(
  originalName: string,
  extOverride: string | undefined,
  sanitizeFilename: boolean,
): string {
  const extMatch = originalName.match(/\.([a-z0-9]{1,8})$/i)
  const ext = (extOverride ?? extMatch?.[1] ?? 'bin').toLowerCase()
  if (sanitizeFilename) {
    const id = Math.random().toString(36).slice(2, 8)
    return `clean_${id}.${ext}`
  }
  const stem = originalName.replace(/\.[^/.]+$/, '') || 'media'
  return `${stem}-clean.${ext}`
}

async function reencodeImageToCleanBlob(
  file: File,
  targetMime: 'image/png' | 'image/jpeg',
): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error(`Unable to decode image: ${file.name}`))
      el.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || img.width
    canvas.height = img.naturalHeight || img.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context unavailable')
    if (targetMime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(img, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, 0.94),
    )
    if (!blob) throw new Error('Failed to encode clean image')
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function scrubImageFootprints(
  file: File,
  report: FootprintReport,
  options: ScrubOptions,
): Promise<ScrubResult> {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)

  let blob: Blob
  let mimeType = file.type || 'application/octet-stream'
  let extOverride: string | undefined

  if (report.format === 'JPEG') {
    const stripped = stripJpegFootprintsLossless(bytes, options.preserveIcc)
    mimeType = 'image/jpeg'
    blob = new Blob([stripped as BlobPart], { type: mimeType })
    extOverride = 'jpg'
  } else if (report.format === 'PNG') {
    const stripped = stripPngFootprintsLossless(bytes, options.preserveIcc)
    mimeType = 'image/png'
    blob = new Blob([stripped as BlobPart], { type: mimeType })
    extOverride = 'png'
  } else if (report.format === 'WebP') {
    const stripped = stripWebpFootprintsLossless(bytes, options.preserveIcc)
    mimeType = 'image/webp'
    blob = new Blob([stripped as BlobPart], { type: mimeType })
    extOverride = 'webp'
  } else if (report.format === 'HEIC') {
    const { heicTo } = await import('heic-to')
    const converted = await heicTo({
      blob: file,
      type: 'image/jpeg',
      quality: 0.94,
    })
    const convBytes = new Uint8Array(await converted.arrayBuffer())
    const stripped = stripJpegFootprintsLossless(convBytes, options.preserveIcc)
    mimeType = 'image/jpeg'
    blob = new Blob([stripped as BlobPart], { type: mimeType })
    extOverride = 'jpg'
  } else {
    mimeType = 'image/png'
    blob = await reencodeImageToCleanBlob(file, 'image/png')
    extOverride = 'png'
  }

  const fileName = buildCleanFileName(file.name, extOverride, options.sanitizeFilename)
  const cleanFile = new File([blob], fileName, { type: mimeType })
  const verifiedReport = await inspectFootprints(cleanFile)

  return {
    blob,
    fileName,
    mimeType,
    strategy: report.cleanStrategy,
    originalBytes: file.size,
    cleanedBytes: blob.size,
    savedBytes: Math.max(0, file.size - blob.size),
    verifiedReport,
  }
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const enc = new TextEncoder()
  const chunk = new Uint8Array(12 + data.length)
  const dv = new DataView(chunk.buffer)
  dv.setUint32(0, data.length, false)
  chunk.set(enc.encode(type), 4)
  chunk.set(data, 8)
  const crc = crc32(chunk.subarray(4, 8 + data.length))
  dv.setUint32(8 + data.length, crc, false)
  return chunk
}

function makePngTextChunk(keyword: string, text: string): Uint8Array {
  const enc = new TextEncoder()
  const kw = enc.encode(keyword)
  const val = enc.encode(text)
  const data = new Uint8Array(kw.length + 1 + val.length)
  data.set(kw, 0)
  data[kw.length] = 0
  data.set(val, kw.length + 1)
  return makePngChunk('tEXt', data)
}

/**
 * Generates an in-memory demo PNG embedded with realistic C2PA caBX, XMP IPTC
 * trainedAlgorithmicMedia, Stable Diffusion prompt, and timestamp chunks so
 * users can test detection & lossless stripping immediately.
 */
export async function generateSampleAiFootprintFile(): Promise<File> {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 420
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  const grad = ctx.createLinearGradient(0, 0, 640, 420)
  grad.addColorStop(0, '#0f172a')
  grad.addColorStop(0.55, '#1e3a5f')
  grad.addColorStop(1, '#c2410c')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 640, 420)

  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.beginPath()
  ctx.arc(490, 120, 96, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#f8fafc'
  ctx.font = 'bold 28px sans-serif'
  ctx.fillText('AI Footprint Test Asset', 40, 195)
  ctx.font = '15px monospace'
  ctx.fillStyle = 'rgba(248,250,252,0.85)'
  ctx.fillText('Embedded: C2PA caBX + XMP trainedAlgorithmicMedia + Prompt', 40, 235)
  ctx.fillText('Strip losslessly in PaneTool — pixels stay 100% identical', 40, 265)

  const baseBlob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png'),
  )
  const raw = new Uint8Array(await baseBlob.arrayBuffer())
  const view = new DataView(raw.buffer)

  // Insert metadata chunks right after IHDR
  const ihdrLen = view.getUint32(8, false)
  const splitAt = 8 + 12 + ihdrLen

  const enc = new TextEncoder()
  const c2paPayload = enc.encode(
    'jumb\0\0\0\0c2pa claim_generator="ChatGPT / OpenAI Image Generator 2.0" c2pa.created DigitalSourceType=trainedAlgorithmicMedia cai.contentauthenticity',
  )
  const xmpXml = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:iptcExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmp:CreatorTool="ChatGPT / DALL-E 3" photoshop:Credit="Made with Google AI / OpenAI" iptcExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/></rdf:RDF></x:xmpmeta>`
  const xmpItxtData = concatUint8Arrays([
    enc.encode('XML:com.adobe.xmp'),
    new Uint8Array([0, 0, 0, 0, 0]),
    enc.encode(xmpXml),
  ])

  const extraChunks = [
    makePngChunk('caBX', c2paPayload),
    makePngChunk('iTXt', xmpItxtData),
    makePngTextChunk(
      'parameters',
      'cinematic studio product photography, ceramic dial hardware, soft daylight\nNegative prompt: blurry, watermark, lowres\nSteps: 28, Sampler: DPM++ 2M, CFG scale: 6.5, Seed: 42910821, Model: flux1-dev',
    ),
    makePngTextChunk('Software', 'ComfyUI / Automatic1111'),
    makePngChunk('tIME', new Uint8Array([0x07, 0xea, 0x0c, 0x12, 0x08, 0x1e, 0x00])),
  ]

  const finalBytes = concatUint8Arrays([
    raw.subarray(0, splitAt),
    ...extraChunks,
    raw.subarray(splitAt),
  ])

  return new File([finalBytes as BlobPart], 'ai-footprint-sample.png', {
    type: 'image/png',
  })
}
