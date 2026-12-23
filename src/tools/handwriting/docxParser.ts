import type { ParagraphBlock, TextAlign } from './types'

/**
 * Pure-browser zero-dependency .docx paragraph & formatting parser.
 * Reads ZIP Central Directory / Local File Headers, decompresses word/document.xml
 * via native DecompressionStream('deflate-raw') (or STORE), and extracts paragraphs
 * with alignment, first-line indent, and heading hints.
 */

interface ZipEntryHeader {
  name: string
  compressionMethod: number
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
}

function findEocdOffset(view: DataView): number {
  const minOffset = Math.max(0, view.byteLength - 65557)
  for (let i = view.byteLength - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      return i
    }
  }
  return -1
}

function parseZipEntries(buffer: ArrayBuffer): ZipEntryHeader[] {
  const view = new DataView(buffer)
  const eocdOffset = findEocdOffset(view)
  if (eocdOffset < 0) {
    throw new Error('Invalid ZIP / DOCX container: missing End of Central Directory.')
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true)
  const centralDirOffset = view.getUint32(eocdOffset + 16, true)
  const decoder = new TextDecoder('utf-8')
  const entries: ZipEntryHeader[] = []

  let cursor = centralDirOffset
  for (let i = 0; i < totalEntries && cursor + 46 <= view.byteLength; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break
    const compressionMethod = view.getUint16(cursor + 10, true)
    const compressedSize = view.getUint32(cursor + 20, true)
    const uncompressedSize = view.getUint32(cursor + 24, true)
    const nameLen = view.getUint16(cursor + 28, true)
    const extraLen = view.getUint16(cursor + 30, true)
    const commentLen = view.getUint16(cursor + 32, true)
    const localHeaderOffset = view.getUint32(cursor + 42, true)

    const nameBytes = new Uint8Array(buffer, cursor + 46, nameLen)
    const name = decoder.decode(nameBytes)
    entries.push({
      name,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    })

    cursor += 46 + nameLen + extraLen + commentLen
  }

  return entries
}

async function extractZipEntryBytes(
  buffer: ArrayBuffer,
  entry: ZipEntryHeader,
): Promise<Uint8Array> {
  const view = new DataView(buffer)
  const offset = entry.localHeaderOffset
  if (offset + 30 > view.byteLength || view.getUint32(offset, true) !== 0x04034b50) {
    throw new Error(`Corrupt local header for ${entry.name}`)
  }

  const nameLen = view.getUint16(offset + 26, true)
  const extraLen = view.getUint16(offset + 28, true)
  const dataStart = offset + 30 + nameLen + extraLen
  const compressed = new Uint8Array(buffer, dataStart, entry.compressedSize)

  if (entry.compressionMethod === 0) {
    return compressed
  }

  if (entry.compressionMethod === 8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser does not support DecompressionStream for DOCX extraction.')
    }
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    const ab = await new Response(stream).arrayBuffer()
    return new Uint8Array(ab)
  }

  throw new Error(`Unsupported ZIP compression method: ${entry.compressionMethod}`)
}

function mapDocxAlignment(jcVal: string | null): TextAlign | undefined {
  if (!jcVal) return undefined
  const v = jcVal.toLowerCase()
  if (v === 'center') return 'center'
  if (v === 'right' || v === 'end') return 'right'
  if (v === 'left' || v === 'start' || v === 'both' || v === 'distribute') return 'left'
  return undefined
}

function getAttrLocal(el: Element | null, localName: string): string | null {
  if (!el) return null
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i]
    if (attr.localName === localName || attr.name === localName || attr.name.endsWith(`:${localName}`)) {
      return attr.value
    }
  }
  return null
}

function findFirstChildLocal(parent: Element | null, localName: string): Element | null {
  if (!parent) return null
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i]
    if (child.localName === localName || child.tagName.endsWith(`:${localName}`)) {
      return child
    }
  }
  return null
}

function localNameOf(el: Element): string {
  return el.localName || el.tagName.split(':').pop() || ''
}

function collectParagraphText(pEl: Element): string {
  let out = ''
  const walk = (node: Node) => {
    if (node.nodeType !== 1) return
    const el = node as Element
    const ln = localNameOf(el)
    if (ln === 't') {
      out += el.textContent ?? ''
      return
    }
    if (ln === 'tab') {
      out += '    '
      return
    }
    if (ln === 'br' || ln === 'cr') {
      out += '\n'
      return
    }
    // Skip deleted text in tracked changes, field instructions, paragraph props,
    // mc:Fallback branches, and embedded drawing/textbox/nested-paragraph subtrees
    // (whose own <p> nodes are collected separately).
    if (
      ln === 'delText' ||
      ln === 'instrText' ||
      ln === 'del' ||
      ln === 'pPr' ||
      ln === 'Fallback' ||
      ln === 'p' ||
      ln === 'txbxContent' ||
      ln === 'drawing' ||
      ln === 'pict'
    ) {
      return
    }
    if (ln === 'AlternateContent') {
      const choice = findFirstChildLocal(el, 'Choice')
      const branch = choice ?? findFirstChildLocal(el, 'Fallback')
      if (branch) {
        for (let i = 0; i < branch.childNodes.length; i++) {
          walk(branch.childNodes[i])
        }
      }
      return
    }
    for (let i = 0; i < el.childNodes.length; i++) {
      walk(el.childNodes[i])
    }
  }
  for (let i = 0; i < pEl.childNodes.length; i++) {
    walk(pEl.childNodes[i])
  }
  return out
}

interface CollectedParagraph {
  el: Element
  hasNestedParagraphs: boolean
}

function collectParagraphElements(root: Element): CollectedParagraph[] {
  const results: CollectedParagraph[] = []

  const walk = (el: Element): boolean => {
    const ln = localNameOf(el)
    if (ln === 'Fallback' || ln === 'del') {
      return false
    }
    if (ln === 'AlternateContent') {
      const choice = findFirstChildLocal(el, 'Choice')
      const branch = choice ?? findFirstChildLocal(el, 'Fallback')
      if (!branch) return false
      let found = false
      for (let i = 0; i < branch.children.length; i++) {
        if (walk(branch.children[i])) found = true
      }
      return found
    }
    if (ln === 'p') {
      const entry: CollectedParagraph = { el, hasNestedParagraphs: false }
      results.push(entry)
      for (let i = 0; i < el.children.length; i++) {
        if (walk(el.children[i])) {
          entry.hasNestedParagraphs = true
        }
      }
      return true
    }
    let found = false
    for (let i = 0; i < el.children.length; i++) {
      if (walk(el.children[i])) found = true
    }
    return found
  }

  for (let i = 0; i < root.children.length; i++) {
    walk(root.children[i])
  }
  return results
}

export interface DocxParseResult {
  blocks: ParagraphBlock[]
  plainText: string
  paragraphCount: number
  preservedAlignCount: number
  preservedIndentCount: number
}

export async function parseDocxFile(file: File): Promise<DocxParseResult> {
  const buffer = await file.arrayBuffer()
  const entries = parseZipEntries(buffer)
  const docEntry = entries.find((e) => e.name === 'word/document.xml')
  if (!docEntry) {
    throw new Error('Not a valid .docx document (missing word/document.xml).')
  }

  const xmlBytes = await extractZipEntryBytes(buffer, docEntry)
  const xmlText = new TextDecoder('utf-8').decode(xmlBytes)
  const parser = new DOMParser()
  const doc = parser.parseFromString(xmlText, 'application/xml')

  const parseError = doc.querySelector('parsererror')
  if (parseError) {
    throw new Error('Failed to parse word/document.xml.')
  }

  const body =
    doc.getElementsByTagNameNS('*', 'body')[0] ??
    doc.getElementsByTagName('w:body')[0] ??
    doc.documentElement

  const pEntries = collectParagraphElements(body)
  const blocks: ParagraphBlock[] = []
  let preservedAlignCount = 0
  let preservedIndentCount = 0

  for (let i = 0; i < pEntries.length; i++) {
    const { el: p, hasNestedParagraphs } = pEntries[i]
    const rawText = collectParagraphText(p).replace(/\r\n/g, '\n')
    if (hasNestedParagraphs && rawText.trim().length === 0) {
      continue
    }
    const pPr = findFirstChildLocal(p, 'pPr')
    const jcEl = findFirstChildLocal(pPr, 'jc')
    const indEl = findFirstChildLocal(pPr, 'ind')
    const pStyleEl = findFirstChildLocal(pPr, 'pStyle')

    const align = mapDocxAlignment(getAttrLocal(jcEl, 'val'))
    if (align && align !== 'left') preservedAlignCount++

    let indentChars: number | undefined
    if (!align || align === 'left') {
      const firstLineCharsStr = getAttrLocal(indEl, 'firstLineChars')
      const firstLineTwipsStr = getAttrLocal(indEl, 'firstLine')
      if (firstLineCharsStr) {
        const val = Number.parseInt(firstLineCharsStr, 10)
        if (Number.isFinite(val)) {
          // OOXML stores firstLineChars in 1/100th of a character (200 = 2 chars)
          indentChars = Math.max(0, Math.round(val / 100))
          if (indentChars > 0) preservedIndentCount++
        }
      } else if (firstLineTwipsStr) {
        const twips = Number.parseInt(firstLineTwipsStr, 10)
        if (Number.isFinite(twips) && twips > 0) {
          // ~210-240 twips per CJK char at 10.5-12pt
          indentChars = Math.max(1, Math.min(8, Math.round(twips / 220)))
          preservedIndentCount++
        }
      }
    }

    const styleVal = (getAttrLocal(pStyleEl, 'val') ?? '').toLowerCase()
    const isHeading =
      styleVal.includes('heading') || styleVal.includes('title') || styleVal === 'subtitle'

    // Split embedded manual line breaks into lines while keeping block props
    const subLines = rawText.split('\n')
    for (let s = 0; s < subLines.length; s++) {
      blocks.push({
        text: subLines[s],
        align,
        indentChars: s === 0 ? indentChars : 0,
        isHeading,
      })
    }
  }

  // Trim trailing completely empty paragraphs
  while (blocks.length > 1 && blocks[blocks.length - 1].text.trim() === '') {
    blocks.pop()
  }

  const plainText = blocks.map((b) => b.text).join('\n')
  return {
    blocks,
    plainText,
    paragraphCount: blocks.filter((b) => b.text.trim().length > 0).length,
    preservedAlignCount,
    preservedIndentCount,
  }
}

export function plainTextToBlocks(
  text: string,
  defaultAlign: TextAlign,
  defaultIndent: number,
): ParagraphBlock[] {
  const normalized = text.replace(/\r\n/g, '\n')
  return normalized.split('\n').map((line) => ({
    text: line,
    align: defaultAlign,
    indentChars: line.trim().length === 0 || defaultAlign !== 'left' ? 0 : defaultIndent,
  }))
}
