/**
 * Shared helpers for Office (.pptx / .docx / .xlsx / .csv) merger engines and UIs.
 */

import type { ZipArchive } from './zipCodec'

export const OFFICE_ACCENT_COLORS = [
  '#E03303',
  '#7C3AED',
  '#059669',
  '#0891B2',
  '#D97706',
  '#4F46E5',
  '#C026D3',
  '#DC2626',
] as const

export function formatOfficeBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/** Strip only the final extension (safe for multi-dot filenames). */
export function stripOfficeExt(fileName: string): string {
  const trimmed = fileName.trim()
  if (!trimmed) return 'document'
  return trimmed.replace(/\.[^.]+$/, '') || 'document'
}

export function ensureExtension(name: string, ext: string, fallback: string): string {
  const clean = name.trim() || fallback
  const dotExt = ext.startsWith('.') ? ext : `.${ext}`
  return clean.toLowerCase().endsWith(dotExt.toLowerCase()) ? clean : `${clean}${dotExt}`
}

export function isZipMagic(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b
}

export function isOle2Magic(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  )
}

export function parseXml(xmlText: string): Document {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml')
  const err = doc.getElementsByTagName('parsererror')[0]
  if (err) {
    throw new Error('Invalid or corrupted XML inside Office archive.')
  }
  return doc
}

export function serializeXml(doc: Document): string {
  let out = new XMLSerializer().serializeToString(doc)
  if (!out.startsWith('<?xml')) {
    out = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${out}`
  }
  return out
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Resolve an OOXML relationship target relative to the owning part's directory. */
export function resolveOoxmlTarget(ownerDir: string, target: string): string {
  const clean = target.replace(/\\/g, '/')
  if (clean.startsWith('/')) {
    return clean.replace(/^\/+/, '')
  }
  const baseParts = ownerDir.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean)
  const relParts = clean.split('/')
  for (const seg of relParts) {
    if (!seg || seg === '.') continue
    if (seg === '..') baseParts.pop()
    else baseParts.push(seg)
  }
  return baseParts.join('/')
}

/** Count words accurately across both Latin space-separated text and CJK characters. */
export function countMixedWords(text: string): number {
  const cjk = text.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/g)
  const cjkCount = cjk ? cjk.length : 0
  const nonCjk = text
    .replace(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/g, ' ')
    .trim()
  const latinCount = nonCjk ? nonCjk.split(/\s+/).filter(Boolean).length : 0
  return cjkCount + latinCount
}

/** Update dc:title in docProps/core.xml when present and title is non-empty. */
export function updateCoreTitleXml(zip: ZipArchive, title: string): void {
  const trimmed = title.trim()
  if (!trimmed) return
  const coreStr = zip.getText('docProps/core.xml')
  if (!coreStr) return
  try {
    const doc = parseXml(coreStr)
    const dcNs = 'http://purl.org/dc/elements/1.1/'
    let titleEl = doc.getElementsByTagNameNS(dcNs, 'title')[0]
    if (!titleEl) {
      titleEl = doc.createElementNS(dcNs, 'dc:title')
      doc.documentElement.appendChild(titleEl)
    }
    titleEl.textContent = trimmed
    zip.setText('docProps/core.xml', serializeXml(doc))
  } catch {
    // Non-fatal metadata update
  }
}

/** Generate a clean unique ID for UI queue items. */
export function makeUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

const RANDOM_SLUG_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'

/** Generate a readable, collision-resistant default output filename with `-panetool-`. */
export function makeDefaultOfficeFilename(
  kind: 'ppt' | 'word' | 'excel',
  ext: string,
): string {
  const dotExt = ext.startsWith('.') ? ext : `.${ext}`
  let token = ''
  const buf = new Uint8Array(4)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(buf)
    for (let i = 0; i < buf.length; i++) {
      token += RANDOM_SLUG_CHARS[buf[i] % RANDOM_SLUG_CHARS.length]
    }
  } else {
    for (let i = 0; i < 4; i++) {
      token += RANDOM_SLUG_CHARS[Math.floor(Math.random() * RANDOM_SLUG_CHARS.length)]
    }
  }
  return `${kind}-panetool-${token}${dotExt}`
}
