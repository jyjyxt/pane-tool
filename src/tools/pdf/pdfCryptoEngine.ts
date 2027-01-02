/**
 * Pure TypeScript ISO 32000-1 PDF Standard Security Handler (V=2/R=3 RC4 & V=4/R=4 AES-128-CBC).
 * - Encrypts pdf-lib documents with User/Owner passwords & granular permissions (AES-128-CBC).
 * - Losslessly decrypts/unlocks R=2, R=3, and R=4 encrypted PDFs back to clean vector PDFs.
 * - Inspects encryption metadata (version, revision, algorithm, permissions) on any PDF.
 */
import type { PDFDocument, PDFObject } from '@cantoo/pdf-lib'

export interface PdfPermissions {
  allowPrint: boolean
  allowHighResPrint: boolean
  allowCopy: boolean
  allowModify: boolean
  allowAnnotate: boolean
  allowFillForms: boolean
  allowAssemble: boolean
}

export const DEFAULT_PERMISSIONS: PdfPermissions = {
  allowPrint: true,
  allowHighResPrint: true,
  allowCopy: true,
  allowModify: false,
  allowAnnotate: true,
  allowFillForms: true,
  allowAssemble: false,
}

interface PdfEncryptOptions {
  userPassword: string
  ownerPassword: string
  permissions: PdfPermissions
}

export interface PdfSecurityInfo {
  encrypted: boolean
  version: number | null
  revision: number | null
  keyBits: number | null
  algorithm: string
  canDecryptLossless: boolean
  requiresUserPassword: boolean
  permissions: PdfPermissions
}

// ISO 32000-1 Table 24 — 32-byte Standard Security Handler padding string
const PDF_PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
])

// Standard MD5 (RFC 1321) — required by ISO 32000-1 Algorithms 1–5
const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]
const MD5_K = new Uint32Array(64)
for (let i = 0; i < 64; i++) {
  MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0
}

function md5(input: Uint8Array): Uint8Array {
  const bitLen = input.length * 8
  const padLen = ((56 - ((input.length + 1) % 64)) + 64) % 64
  const buf = new Uint8Array(input.length + 1 + padLen + 8)
  buf.set(input)
  buf[input.length] = 0x80
  const dv = new DataView(buf.buffer)
  dv.setUint32(buf.length - 8, bitLen >>> 0, true)
  dv.setUint32(buf.length - 4, Math.floor(bitLen / 0x100000000) >>> 0, true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  const M = new Uint32Array(16)
  for (let offset = 0; offset < buf.length; offset += 64) {
    for (let j = 0; j < 16; j++) {
      M[j] = dv.getUint32(offset + j * 4, true)
    }
    let A = a0
    let B = b0
    let C = c0
    let D = d0

    for (let i = 0; i < 64; i++) {
      let F: number
      let g: number
      if (i < 16) {
        F = (B & C) | (~B & D)
        g = i
      } else if (i < 32) {
        F = (D & B) | (~D & C)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        F = B ^ C ^ D
        g = (3 * i + 5) % 16
      } else {
        F = C ^ (B | ~D)
        g = (7 * i) % 16
      }
      const sum = (F + A + MD5_K[i] + M[g]) >>> 0
      const s = MD5_S[i]
      const rot = ((sum << s) | (sum >>> (32 - s))) >>> 0
      A = D
      D = C
      C = B
      B = (B + rot) >>> 0
    }
    a0 = (a0 + A) >>> 0
    b0 = (b0 + B) >>> 0
    c0 = (c0 + C) >>> 0
    d0 = (d0 + D) >>> 0
  }

  const out = new Uint8Array(16)
  const outDv = new DataView(out.buffer)
  outDv.setUint32(0, a0, true)
  outDv.setUint32(4, b0, true)
  outDv.setUint32(8, c0, true)
  outDv.setUint32(12, d0, true)
  return out
}

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const S = new Uint8Array(256)
  for (let i = 0; i < 256; i++) S[i] = i
  let j = 0
  for (let i = 0; i < 256; i++) {
    j = (j + S[i] + key[i % key.length]) & 0xff
    const tmp = S[i]
    S[i] = S[j]
    S[j] = tmp
  }
  const out = new Uint8Array(data.length)
  let i = 0
  j = 0
  for (let k = 0; k < data.length; k++) {
    i = (i + 1) & 0xff
    j = (j + S[i]) & 0xff
    const tmp = S[i]
    S[i] = S[j]
    S[j] = tmp
    out[k] = data[k] ^ S[(S[i] + S[j]) & 0xff]
  }
  return out
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((s, c) => s + c.length, 0)
  const out = new Uint8Array(total)
  let off = 0
  for (const c of chunks) {
    out.set(c, off)
    off += c.length
  }
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).toUpperCase().padStart(2, '0')
  }
  return out
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '')
  const padded = clean.length % 2 === 1 ? `${clean}0` : clean
  const out = new Uint8Array(padded.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(padded.slice(i * 2, i * 2 + 2), 16) & 0xff
  }
  return out
}

/** Encode password to PDFDocEncoding/Latin-1 bytes (padded/truncated to 32 bytes). */
function padPassword(password: string): Uint8Array {
  const raw = new TextEncoder().encode(password)
  const out = new Uint8Array(32)
  const len = Math.min(raw.length, 32)
  out.set(raw.subarray(0, len), 0)
  if (len < 32) {
    out.set(PDF_PADDING.subarray(0, 32 - len), len)
  }
  return out
}

function encodePermissionsFlag(p: PdfPermissions): number {
  // Bits 1–2 must be 0, bits 7–8 must be 1, bits 13–32 must be 1 (signed 32-bit negative int)
  let flags = 0xfffff0c0 | 0
  if (p.allowPrint) flags |= 1 << 2 // bit 3
  if (p.allowModify) flags |= 1 << 3 // bit 4
  if (p.allowCopy) flags |= 1 << 4 // bit 5
  if (p.allowAnnotate) flags |= 1 << 5 // bit 6
  if (p.allowFillForms) flags |= 1 << 8 // bit 9
  flags |= 1 << 9 // bit 10: accessibility extraction
  if (p.allowAssemble) flags |= 1 << 10 // bit 11
  if (p.allowPrint && p.allowHighResPrint) flags |= 1 << 11 // bit 12
  return flags | 0
}

function decodePermissionsFlag(flags: number): PdfPermissions {
  const u = flags >>> 0
  return {
    allowPrint: (u & (1 << 2)) !== 0,
    allowModify: (u & (1 << 3)) !== 0,
    allowCopy: (u & (1 << 4)) !== 0,
    allowAnnotate: (u & (1 << 5)) !== 0,
    allowFillForms: (u & (1 << 8)) !== 0,
    allowAssemble: (u & (1 << 10)) !== 0,
    allowHighResPrint: (u & (1 << 11)) !== 0,
  }
}

function computeOValue(
  ownerPassword: string,
  userPassword: string,
  revision: number,
  keyLenBytes: number,
): Uint8Array {
  const paddedOwner = padPassword(ownerPassword || userPassword)
  let hash = md5(paddedOwner)
  if (revision >= 3) {
    for (let i = 0; i < 50; i++) hash = md5(hash)
  }
  const rc4Key = hash.subarray(0, keyLenBytes)
  const paddedUser = padPassword(userPassword)
  let result = rc4(rc4Key, paddedUser)
  if (revision >= 3) {
    for (let i = 1; i <= 19; i++) {
      const iterKey = new Uint8Array(keyLenBytes)
      for (let j = 0; j < keyLenBytes; j++) iterKey[j] = rc4Key[j] ^ i
      result = rc4(iterKey, result)
    }
  }
  return result
}

function recoverUserPasswordFromOwner(
  ownerPassword: string,
  oBytes: Uint8Array,
  revision: number,
  keyLenBytes: number,
): Uint8Array {
  const paddedOwner = padPassword(ownerPassword)
  let hash = md5(paddedOwner)
  if (revision >= 3) {
    for (let i = 0; i < 50; i++) hash = md5(hash)
  }
  const rc4Key = hash.subarray(0, keyLenBytes)
  if (revision === 2) {
    return rc4(rc4Key, oBytes)
  }
  let data: Uint8Array = new Uint8Array(oBytes)
  for (let i = 19; i >= 0; i--) {
    const iterKey = new Uint8Array(keyLenBytes)
    for (let j = 0; j < keyLenBytes; j++) iterKey[j] = rc4Key[j] ^ i
    data = rc4(iterKey, data)
  }
  return data
}

function computeEncryptionKey(
  paddedUserBytes: Uint8Array,
  oBytes: Uint8Array,
  pFlag: number,
  id0: Uint8Array,
  revision: number,
  keyLenBytes: number,
  encryptMetadata: boolean,
): Uint8Array {
  const pBytes = new Uint8Array(4)
  new DataView(pBytes.buffer).setInt32(0, pFlag | 0, true)
  const parts = [paddedUserBytes, oBytes, pBytes, id0]
  if (revision >= 4 && !encryptMetadata) {
    parts.push(new Uint8Array([0xff, 0xff, 0xff, 0xff]))
  }
  let hash = md5(concatBytes(...parts))
  if (revision >= 3) {
    for (let i = 0; i < 50; i++) {
      hash = md5(hash.subarray(0, keyLenBytes))
    }
  }
  return hash.subarray(0, keyLenBytes)
}

function computeUValue(
  fileKey: Uint8Array,
  id0: Uint8Array,
  revision: number,
): Uint8Array {
  if (revision === 2) {
    return rc4(fileKey, PDF_PADDING)
  }
  let data = md5(concatBytes(PDF_PADDING, id0))
  data = rc4(fileKey, data)
  for (let i = 1; i <= 19; i++) {
    const iterKey = new Uint8Array(fileKey.length)
    for (let j = 0; j < fileKey.length; j++) iterKey[j] = fileKey[j] ^ i
    data = rc4(iterKey, data)
  }
  const u = new Uint8Array(32)
  u.set(data, 0)
  return u
}

function deriveObjectKey(
  fileKey: Uint8Array,
  objNum: number,
  genNum: number,
  useAes: boolean,
): Uint8Array {
  const suffix = new Uint8Array(useAes ? 9 : 5)
  suffix[0] = objNum & 0xff
  suffix[1] = (objNum >>> 8) & 0xff
  suffix[2] = (objNum >>> 16) & 0xff
  suffix[3] = genNum & 0xff
  suffix[4] = (genNum >>> 8) & 0xff
  if (useAes) {
    suffix[5] = 0x73 // 's'
    suffix[6] = 0x41 // 'A'
    suffix[7] = 0x6c // 'l'
    suffix[8] = 0x54 // 'T'
  }
  const digest = md5(concatBytes(fileKey, suffix))
  return digest.subarray(0, Math.min(fileKey.length + 5, 16))
}

async function aes128CbcEncrypt(key: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(16))
  const keyBuf = key.buffer.slice(key.byteOffset, key.byteOffset + key.byteLength) as ArrayBuffer
  const dataBuf = plaintext.buffer.slice(
    plaintext.byteOffset,
    plaintext.byteOffset + plaintext.byteLength,
  ) as ArrayBuffer
  const cryptoKey = await crypto.subtle.importKey('raw', keyBuf, { name: 'AES-CBC' }, false, [
    'encrypt',
  ])
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, cryptoKey, dataBuf),
  )
  return concatBytes(iv, cipher)
}

async function aes128CbcDecrypt(key: Uint8Array, payload: Uint8Array): Promise<Uint8Array> {
  if (payload.length < 32) return new Uint8Array(0)
  const iv = payload.subarray(0, 16)
  const cipher = payload.subarray(16)
  if (cipher.length === 0 || cipher.length % 16 !== 0) return new Uint8Array(0)
  const keyBuf = key.buffer.slice(key.byteOffset, key.byteOffset + key.byteLength) as ArrayBuffer
  const cipherBuf = cipher.buffer.slice(
    cipher.byteOffset,
    cipher.byteOffset + cipher.byteLength,
  ) as ArrayBuffer
  const ivCopy = new Uint8Array(16)
  ivCopy.set(iv)
  const cryptoKey = await crypto.subtle.importKey('raw', keyBuf, { name: 'AES-CBC' }, false, [
    'decrypt',
  ])
  const plain = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-CBC', iv: ivCopy }, cryptoKey, cipherBuf),
  )
  return plain
}

function bytesEqual(a: Uint8Array, b: Uint8Array, len: number): boolean {
  if (a.length < len || b.length < len) return false
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

/** Decode raw bytes stored inside a pdf-lib PDFString or PDFHexString. */
function pdfStringToRawBytes(
  obj: PDFObject,
  PDFStringCtor: typeof import('@cantoo/pdf-lib').PDFString,
  PDFHexStringCtor: typeof import('@cantoo/pdf-lib').PDFHexString,
): Uint8Array | null {
  if (obj instanceof PDFHexStringCtor) {
    return hexToBytes(obj.asString())
  }
  if (obj instanceof PDFStringCtor) {
    const bytes = obj.asBytes()
    return new Uint8Array(bytes)
  }
  return null
}

/**
 * Inspects a PDF's encryption metadata without modifying it.
 */
export async function inspectPdfSecurity(pdfBytes: Uint8Array): Promise<PdfSecurityInfo> {
  const { PDFDict, PDFDocument, PDFName, PDFNumber } = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
  const encryptObj = doc.context.trailerInfo.Encrypt
  const encryptDict = encryptObj ? doc.context.lookup(encryptObj) : undefined

  if (!(encryptDict instanceof PDFDict)) {
    return {
      encrypted: false,
      version: null,
      revision: null,
      keyBits: null,
      algorithm: 'None',
      canDecryptLossless: true,
      requiresUserPassword: false,
      permissions: {
        allowPrint: true,
        allowHighResPrint: true,
        allowCopy: true,
        allowModify: true,
        allowAnnotate: true,
        allowFillForms: true,
        allowAssemble: true,
      },
    }
  }

  const vObj = encryptDict.lookup(PDFName.of('V'))
  const rObj = encryptDict.lookup(PDFName.of('R'))
  const lenObj = encryptDict.lookup(PDFName.of('Length'))
  const pObj = encryptDict.lookup(PDFName.of('P'))

  const version = vObj instanceof PDFNumber ? vObj.asNumber() : 1
  const revision = rObj instanceof PDFNumber ? rObj.asNumber() : 2
  const keyBits =
    lenObj instanceof PDFNumber
      ? lenObj.asNumber()
      : version >= 5
        ? 256
        : version >= 2
          ? 128
          : 40
  const pFlag = pObj instanceof PDFNumber ? pObj.asNumber() : -4

  let algorithm = `RC4-${keyBits}`
  if (version === 5) {
    algorithm = 'AES-256'
  } else if (version === 4) {
    const cf = encryptDict.lookup(PDFName.of('CF'))
    if (cf instanceof PDFDict) {
      const stdCf = cf.lookup(PDFName.of('StdCF'))
      if (stdCf instanceof PDFDict) {
        const cfm = stdCf.lookup(PDFName.of('CFM'))
        if (cfm instanceof PDFName && cfm.asString().includes('AESV2')) {
          algorithm = 'AES-128-CBC'
        }
      }
    }
  }

  // Test whether empty user password works via pdfjs-dist or our R<=4 check
  const canDecryptLossless = version <= 4 && revision <= 4
  let requiresUserPassword = true
  if (canDecryptLossless) {
    try {
      const ok = await verifyStandardPassword(doc, '')
      requiresUserPassword = !ok
    } catch {
      requiresUserPassword = true
    }
  }

  return {
    encrypted: true,
    version,
    revision,
    keyBits,
    algorithm,
    canDecryptLossless,
    requiresUserPassword,
    permissions: decodePermissionsFlag(pFlag),
  }
}

async function verifyStandardPassword(doc: PDFDocument, password: string): Promise<boolean> {
  const { PDFArray, PDFBool, PDFDict, PDFHexString, PDFName, PDFNumber, PDFString } =
    await import('@cantoo/pdf-lib')
  const encryptDict = doc.context.lookup(doc.context.trailerInfo.Encrypt)
  if (!(encryptDict instanceof PDFDict)) return true

  const rObj = encryptDict.lookup(PDFName.of('R'))
  const lenObj = encryptDict.lookup(PDFName.of('Length'))
  const pObj = encryptDict.lookup(PDFName.of('P'))
  const oObj = encryptDict.lookup(PDFName.of('O'))
  const uObj = encryptDict.lookup(PDFName.of('U'))
  const metaObj = encryptDict.lookup(PDFName.of('EncryptMetadata'))

  const revision = rObj instanceof PDFNumber ? rObj.asNumber() : 2
  const keyLenBytes =
    lenObj instanceof PDFNumber ? Math.max(5, Math.floor(lenObj.asNumber() / 8)) : revision >= 3 ? 16 : 5
  const pFlag = pObj instanceof PDFNumber ? pObj.asNumber() : -4
  const encryptMetadata = metaObj instanceof PDFBool ? metaObj.asBoolean() : true

  const oBytes = oObj ? pdfStringToRawBytes(oObj, PDFString, PDFHexString) : null
  const uBytes = uObj ? pdfStringToRawBytes(uObj, PDFString, PDFHexString) : null

  const idArr = doc.context.lookup(doc.context.trailerInfo.ID)
  const id0Obj = idArr instanceof PDFArray ? idArr.get(0) : undefined
  const id0 = id0Obj ? pdfStringToRawBytes(id0Obj, PDFString, PDFHexString) : new Uint8Array(0)

  if (!oBytes || !uBytes || !id0) return false

  const tryPadded = (paddedUser: Uint8Array): boolean => {
    const fk = computeEncryptionKey(
      paddedUser,
      oBytes,
      pFlag,
      id0,
      revision,
      keyLenBytes,
      encryptMetadata,
    )
    const computedU = computeUValue(fk, id0, revision)
    return bytesEqual(computedU, uBytes, revision === 2 ? 32 : 16)
  }

  if (tryPadded(padPassword(password))) return true
  const recovered = recoverUserPasswordFromOwner(password, oBytes, revision, keyLenBytes)
  return tryPadded(recovered)
}

/**
 * Encrypts an unencrypted PDF using ISO 32000-1 Revision 4 (AES-128-CBC).
 */
export async function encryptPdfBytes(
  sourceBytes: Uint8Array,
  options: PdfEncryptOptions,
): Promise<Uint8Array> {
  const {
    PDFArray,
    PDFDict,
    PDFDocument,
    PDFHexString,
    PDFName,
    PDFNumber,
    PDFRawStream,
    PDFString,
  } = await import('@cantoo/pdf-lib')

  // Re-serialize first with useObjectStreams: false so every indirect object is top-level
  const baseDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false })
  const normalizedBytes = await baseDoc.save({ useObjectStreams: false })
  const doc = await PDFDocument.load(normalizedBytes)

  const fileId = crypto.getRandomValues(new Uint8Array(16))
  const idHex = bytesToHex(fileId)
  const idArray = PDFArray.withContext(doc.context)
  idArray.push(PDFHexString.of(idHex))
  idArray.push(PDFHexString.of(idHex))
  doc.context.trailerInfo.ID = idArray

  const revision = 4
  const keyLenBytes = 16
  const pFlag = encodePermissionsFlag(options.permissions)
  const ownerPwd = options.ownerPassword || options.userPassword || `owner-${idHex.slice(0, 8)}`
  const oBytes = computeOValue(ownerPwd, options.userPassword, revision, keyLenBytes)
  const fileKey = computeEncryptionKey(
    padPassword(options.userPassword),
    oBytes,
    pFlag,
    fileId,
    revision,
    keyLenBytes,
    true,
  )
  const uBytes = computeUValue(fileKey, fileId, revision)

  const encryptStringsInObj = async (
    obj: PDFObject,
    objKey: Uint8Array,
  ): Promise<PDFObject> => {
    if (obj instanceof PDFString || obj instanceof PDFHexString) {
      const raw = pdfStringToRawBytes(obj, PDFString, PDFHexString)
      if (!raw) return obj
      const enc = await aes128CbcEncrypt(objKey, raw)
      return PDFHexString.of(bytesToHex(enc))
    }
    if (obj instanceof PDFArray) {
      for (let i = 0; i < obj.size(); i++) {
        const item = obj.get(i)
        const updated = await encryptStringsInObj(item, objKey)
        if (updated !== item) obj.set(i, updated)
      }
      return obj
    }
    if (obj instanceof PDFDict) {
      for (const [k, v] of obj.entries()) {
        const updated = await encryptStringsInObj(v, objKey)
        if (updated !== v) obj.set(k, updated)
      }
      return obj
    }
    return obj
  }

  // Encrypt all indirect objects before registering /Encrypt dictionary
  const entries = doc.context.enumerateIndirectObjects()
  for (const [ref, obj] of entries) {
    const objKey = deriveObjectKey(fileKey, ref.objectNumber, ref.generationNumber, true)
    if (obj instanceof PDFRawStream) {
      // Encrypt strings inside stream dictionary too
      await encryptStringsInObj(obj.dict, objKey)
      const encStream = await aes128CbcEncrypt(objKey, obj.contents)
      const newStream = PDFRawStream.of(obj.dict, encStream)
      doc.context.assign(ref, newStream)
    } else {
      const updated = await encryptStringsInObj(obj, objKey)
      if (updated !== obj) {
        doc.context.assign(ref, updated)
      }
    }
  }

  // Build /Encrypt dictionary (V=4, R=4, AES-128-CBC)
  const stdCf = PDFDict.withContext(doc.context)
  stdCf.set(PDFName.of('AuthEvent'), PDFName.of('DocOpen'))
  stdCf.set(PDFName.of('CFM'), PDFName.of('AESV2'))
  stdCf.set(PDFName.of('Length'), PDFNumber.of(16))

  const cfDict = PDFDict.withContext(doc.context)
  cfDict.set(PDFName.of('StdCF'), stdCf)

  const encryptDict = PDFDict.withContext(doc.context)
  encryptDict.set(PDFName.of('Filter'), PDFName.of('Standard'))
  encryptDict.set(PDFName.of('V'), PDFNumber.of(4))
  encryptDict.set(PDFName.of('R'), PDFNumber.of(4))
  encryptDict.set(PDFName.of('Length'), PDFNumber.of(128))
  encryptDict.set(PDFName.of('P'), PDFNumber.of(pFlag))
  encryptDict.set(PDFName.of('O'), PDFHexString.of(bytesToHex(oBytes)))
  encryptDict.set(PDFName.of('U'), PDFHexString.of(bytesToHex(uBytes)))
  encryptDict.set(PDFName.of('CF'), cfDict)
  encryptDict.set(PDFName.of('StmF'), PDFName.of('StdCF'))
  encryptDict.set(PDFName.of('StrF'), PDFName.of('StdCF'))

  const encryptRef = doc.context.register(encryptDict)
  doc.context.trailerInfo.Encrypt = encryptRef

  return doc.save({ useObjectStreams: false })
}

type DecryptErrorCode = 'WRONG_PASSWORD' | 'UNSUPPORTED_AES256' | 'INVALID_PDF'

export class PdfDecryptError extends Error {
  code: DecryptErrorCode
  constructor(code: DecryptErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

/**
 * Losslessly decrypts an R=2, R=3, or R=4 encrypted PDF into a standard unencrypted vector PDF.
 */
export async function decryptPdfBytesLossless(
  sourceBytes: Uint8Array,
  password: string,
): Promise<Uint8Array> {
  const {
    PDFArray,
    PDFBool,
    PDFDict,
    PDFDocument,
    PDFHexString,
    PDFName,
    PDFNumber,
    PDFRawStream,
    PDFRef,
    PDFString,
  } = await import('@cantoo/pdf-lib')

  let doc: PDFDocument
  try {
    doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true })
  } catch {
    throw new PdfDecryptError('INVALID_PDF', 'Could not parse PDF file.')
  }

  const encryptRefOrObj = doc.context.trailerInfo.Encrypt
  const encryptDict = encryptRefOrObj ? doc.context.lookup(encryptRefOrObj) : undefined
  if (!(encryptDict instanceof PDFDict)) {
    // Already unencrypted
    return doc.save()
  }

  const vObj = encryptDict.lookup(PDFName.of('V'))
  const rObj = encryptDict.lookup(PDFName.of('R'))
  const lenObj = encryptDict.lookup(PDFName.of('Length'))
  const pObj = encryptDict.lookup(PDFName.of('P'))
  const oObj = encryptDict.lookup(PDFName.of('O'))
  const uObj = encryptDict.lookup(PDFName.of('U'))
  const metaObj = encryptDict.lookup(PDFName.of('EncryptMetadata'))

  const version = vObj instanceof PDFNumber ? vObj.asNumber() : 1
  const revision = rObj instanceof PDFNumber ? rObj.asNumber() : 2
  if (version >= 5 || revision >= 5) {
    throw new PdfDecryptError(
      'UNSUPPORTED_AES256',
      'AES-256 (V=5/R=6) lossless stream decryption requires rasterized unlock.',
    )
  }

  const keyLenBytes =
    lenObj instanceof PDFNumber
      ? Math.max(5, Math.floor(lenObj.asNumber() / 8))
      : revision >= 3
        ? 16
        : 5
  const pFlag = pObj instanceof PDFNumber ? pObj.asNumber() : -4
  const encryptMetadata = metaObj instanceof PDFBool ? metaObj.asBoolean() : true

  const oBytes = oObj ? pdfStringToRawBytes(oObj, PDFString, PDFHexString) : null
  const uBytes = uObj ? pdfStringToRawBytes(uObj, PDFString, PDFHexString) : null
  const idArr = doc.context.lookup(doc.context.trailerInfo.ID)
  const id0Obj = idArr instanceof PDFArray ? idArr.get(0) : undefined
  const id0 = id0Obj ? pdfStringToRawBytes(id0Obj, PDFString, PDFHexString) : new Uint8Array(0)
  if (!oBytes || !uBytes || !id0) {
    throw new PdfDecryptError('INVALID_PDF', 'Missing encryption parameters.')
  }

  // Determine AES vs RC4 for streams/strings
  let useAesStream = false
  let useAesString = false
  if (version === 4) {
    const cf = encryptDict.lookup(PDFName.of('CF'))
    const stmF = encryptDict.lookup(PDFName.of('StmF'))
    const strF = encryptDict.lookup(PDFName.of('StrF'))
    const isFilterAes = (nameObj: PDFObject | undefined): boolean => {
      if (!(cf instanceof PDFDict) || !(nameObj instanceof PDFName)) return false
      const keyName = nameObj.asString().replace(/^\//, '')
      if (keyName === 'Identity') return false
      const filterDict = cf.lookup(PDFName.of(keyName))
      if (!(filterDict instanceof PDFDict)) return false
      const cfm = filterDict.lookup(PDFName.of('CFM'))
      return cfm instanceof PDFName && cfm.asString().includes('AES')
    }
    useAesStream = isFilterAes(stmF)
    useAesString = isFilterAes(strF)
  }

  // Compute and verify file key (try user password first, then owner password)
  let fileKey: Uint8Array | null = null
  const tryKey = (padded: Uint8Array): Uint8Array | null => {
    const fk = computeEncryptionKey(
      padded,
      oBytes,
      pFlag,
      id0,
      revision,
      keyLenBytes,
      encryptMetadata,
    )
    const computedU = computeUValue(fk, id0, revision)
    return bytesEqual(computedU, uBytes, revision === 2 ? 32 : 16) ? fk : null
  }

  fileKey = tryKey(padPassword(password))
  if (!fileKey) {
    const recoveredUser = recoverUserPasswordFromOwner(password, oBytes, revision, keyLenBytes)
    fileKey = tryKey(recoveredUser)
  }
  if (!fileKey) {
    throw new PdfDecryptError('WRONG_PASSWORD', 'Incorrect password.')
  }

  const encryptRef = encryptRefOrObj instanceof PDFRef ? encryptRefOrObj : null

  const decryptStringsInObj = async (
    obj: PDFObject,
    objKey: Uint8Array,
    useAes: boolean,
  ): Promise<PDFObject> => {
    if (obj instanceof PDFString || obj instanceof PDFHexString) {
      const raw = pdfStringToRawBytes(obj, PDFString, PDFHexString)
      if (!raw) return obj
      const plain = useAes ? await aes128CbcDecrypt(objKey, raw) : rc4(objKey, raw)
      return PDFHexString.of(bytesToHex(plain))
    }
    if (obj instanceof PDFArray) {
      for (let i = 0; i < obj.size(); i++) {
        const item = obj.get(i)
        const updated = await decryptStringsInObj(item, objKey, useAes)
        if (updated !== item) obj.set(i, updated)
      }
      return obj
    }
    if (obj instanceof PDFDict) {
      for (const [k, v] of obj.entries()) {
        const updated = await decryptStringsInObj(v, objKey, useAes)
        if (updated !== v) obj.set(k, updated)
      }
      return obj
    }
    return obj
  }

  const entries = doc.context.enumerateIndirectObjects()
  for (const [ref, obj] of entries) {
    if (encryptRef && ref.objectNumber === encryptRef.objectNumber && ref.generationNumber === encryptRef.generationNumber) {
      continue
    }
    // Skip XRef streams and unencrypted Metadata streams when EncryptMetadata === false
    if (obj instanceof PDFRawStream) {
      const typeObj = obj.dict.lookup(PDFName.of('Type'))
      if (typeObj instanceof PDFName) {
        const t = typeObj.asString()
        if (t === '/XRef') continue
        if (t === '/Metadata' && !encryptMetadata) continue
      }
      const strKey = deriveObjectKey(fileKey, ref.objectNumber, ref.generationNumber, useAesString)
      await decryptStringsInObj(obj.dict, strKey, useAesString)

      const stmKey = deriveObjectKey(fileKey, ref.objectNumber, ref.generationNumber, useAesStream)
      const plainStream = useAesStream
        ? await aes128CbcDecrypt(stmKey, obj.contents)
        : rc4(stmKey, obj.contents)
      const newDict = obj.dict
      newDict.set(PDFName.of('Length'), PDFNumber.of(plainStream.byteLength))
      doc.context.assign(ref, PDFRawStream.of(newDict, plainStream))
    } else {
      const strKey = deriveObjectKey(fileKey, ref.objectNumber, ref.generationNumber, useAesString)
      const updated = await decryptStringsInObj(obj, strKey, useAesString)
      if (updated !== obj) {
        doc.context.assign(ref, updated)
      }
    }
  }

  delete doc.context.trailerInfo.Encrypt
  if (encryptRef) {
    doc.context.delete(encryptRef)
  }

  return doc.save()
}
