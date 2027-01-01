/**
 * Pure-browser Word (.docx) OOXML parser, document merger, and sample document builder.
 */

import {
  OFFICE_ACCENT_COLORS,
  countMixedWords,
  escapeXml,
  isOle2Magic,
  isZipMagic,
  makeUid,
  parseXml,
  resolveOoxmlTarget,
  serializeXml,
  stripOfficeExt,
  updateCoreTitleXml,
} from './officeShared'
import { ZipArchive } from './zipCodec'

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const CT_NS = 'http://schemas.openxmlformats.org/package/2006/content-types'

type DocxErrorCode = 'LEGACY_DOC' | 'INVALID_DOCX' | 'EMPTY_DOCX'
export type DocxSeparatorMode = 'page-break' | 'blank-line' | 'none'

export class DocxEngineError extends Error {
  readonly code: DocxErrorCode
  constructor(code: DocxErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export interface ParsedDocxFile {
  id: string
  name: string
  size: number
  color: string
  buffer: ArrayBuffer
  paragraphCount: number
  wordCount: number
  imageCount: number
  previewTitle: string
  previewSnippet: string
  selected: boolean
}

function extractDocxSummary(
  xmlStr: string,
  fallbackName: string,
): { paragraphCount: number; wordCount: number; previewTitle: string; previewSnippet: string } {
  const doc = parseXml(xmlStr)
  const paragraphs = Array.from(doc.getElementsByTagName('*')).filter((el) => el.localName === 'p')
  const nonEmptyLines: string[] = []
  let allText = ''

  for (const p of paragraphs) {
    const texts = Array.from(p.getElementsByTagName('*'))
      .filter((el) => el.localName === 't')
      .map((el) => el.textContent ?? '')
    const line = texts.join('').replace(/\s+/g, ' ').trim()
    if (line) {
      nonEmptyLines.push(line)
      allText += `${line}\n`
    }
  }

  const first = nonEmptyLines[0] ?? stripOfficeExt(fallbackName)
  const rest = nonEmptyLines.slice(1).join(' ').trim()
  return {
    paragraphCount: Math.max(1, paragraphs.length),
    wordCount: countMixedWords(allText),
    previewTitle: first.length > 60 ? `${first.slice(0, 57)}…` : first,
    previewSnippet: rest.length > 100 ? `${rest.slice(0, 97)}…` : rest,
  }
}

export async function parseDocxFile(
  name: string,
  buffer: ArrayBuffer,
  colorIndex: number,
): Promise<ParsedDocxFile> {
  const head = new Uint8Array(buffer.slice(0, 8))
  if (isOle2Magic(head)) {
    throw new DocxEngineError(
      'LEGACY_DOC',
      `"${name}" is a legacy binary .doc file. Save it as .docx first.`,
    )
  }
  if (!isZipMagic(head)) {
    throw new DocxEngineError('INVALID_DOCX', `"${name}" is not a valid .docx document.`)
  }

  let archive: ZipArchive
  try {
    archive = await ZipArchive.fromBuffer(buffer)
  } catch {
    throw new DocxEngineError('INVALID_DOCX', `"${name}" could not be unpacked as a .docx archive.`)
  }

  const docXml = archive.getText('word/document.xml')
  if (!docXml) {
    throw new DocxEngineError('INVALID_DOCX', `"${name}" is missing word/document.xml.`)
  }

  const summary = extractDocxSummary(docXml, name)
  const imageCount = archive.listPaths().filter((p) => p.startsWith('word/media/')).length

  return {
    id: makeUid('doc'),
    name,
    size: buffer.byteLength,
    color: OFFICE_ACCENT_COLORS[colorIndex % OFFICE_ACCENT_COLORS.length],
    buffer,
    paragraphCount: summary.paragraphCount,
    wordCount: summary.wordCount,
    imageCount,
    previewTitle: summary.previewTitle,
    previewSnippet: summary.previewSnippet,
    selected: true,
  }
}

function syncRootNamespaces(targetRoot: Element, sourceRoot: Element): void {
  for (let i = 0; i < sourceRoot.attributes.length; i++) {
    const attr = sourceRoot.attributes[i]
    if (attr.name.startsWith('xmlns:') && !targetRoot.hasAttribute(attr.name)) {
      targetRoot.setAttribute(attr.name, attr.value)
    }
  }

  let ignorableAttrName: string | null = null
  for (let i = 0; i < targetRoot.attributes.length; i++) {
    if (targetRoot.attributes[i].localName === 'Ignorable') {
      ignorableAttrName = targetRoot.attributes[i].name
      break
    }
  }
  let srcIgnorable = ''
  for (let i = 0; i < sourceRoot.attributes.length; i++) {
    if (sourceRoot.attributes[i].localName === 'Ignorable') {
      srcIgnorable = sourceRoot.attributes[i].value
      if (!ignorableAttrName) ignorableAttrName = sourceRoot.attributes[i].name
      break
    }
  }

  if (ignorableAttrName) {
    const existing = targetRoot.getAttribute(ignorableAttrName) ?? ''
    const combined = `${existing} ${srcIgnorable}`.trim().split(/\s+/)
    const valid: string[] = []
    for (const prefix of combined) {
      if (prefix && !valid.includes(prefix) && targetRoot.hasAttribute(`xmlns:${prefix}`)) {
        valid.push(prefix)
      }
    }
    if (valid.length > 0) {
      targetRoot.setAttribute(ignorableAttrName, valid.join(' '))
    } else {
      targetRoot.removeAttribute(ignorableAttrName)
    }
  }
}

const STRIP_ATTR_LOCAL_NAMES = new Set([
  'paraId',
  'textId',
  'rsidR',
  'rsidRPr',
  'rsidRDefault',
  'rsidP',
  'rsidTr',
  'rsidSect',
])

function stripProblematicAttributes(rootEl: Element): void {
  const all = rootEl.getElementsByTagName('*')
  for (let i = 0; i < all.length; i++) {
    const el = all[i]
    const toRemove: string[] = []
    for (let a = 0; a < el.attributes.length; a++) {
      const attr = el.attributes[a]
      if (
        STRIP_ATTR_LOCAL_NAMES.has(attr.localName) ||
        attr.name.startsWith('w14:paraId') ||
        attr.name.startsWith('w14:textId')
      ) {
        toRemove.push(attr.name)
      }
    }
    for (const name of toRemove) el.removeAttribute(name)
  }
}

const REMOVABLE_DESCENDANT_NAMES = new Set([
  'sectPr',
  'headerReference',
  'footerReference',
  'commentRangeStart',
  'commentRangeEnd',
  'commentReference',
  'annotationRef',
  'footnoteReference',
  'endnoteReference',
  'bookmarkStart',
  'bookmarkEnd',
  'permStart',
  'permEnd',
  'proofErr',
  'moveFromRangeStart',
  'moveFromRangeEnd',
  'moveToRangeStart',
  'moveToRangeEnd',
])

const SKIP_TOP_BODY_NAMES = new Set([
  'sectPr',
  'bookmarkStart',
  'bookmarkEnd',
  'permStart',
  'permEnd',
  'moveFromRangeStart',
  'moveFromRangeEnd',
  'moveToRangeStart',
  'moveToRangeEnd',
])

function sanitizeAndRemapElement(
  el: Element,
  rIdMap: Map<string, string>,
  numIdMap: Map<string, string>,
): void {
  const descendants = Array.from(el.getElementsByTagName('*'))
  for (const node of descendants) {
    if (!node.parentNode) continue
    if (REMOVABLE_DESCENDANT_NAMES.has(node.localName)) {
      node.parentNode.removeChild(node)
      continue
    }
    if (node.localName === 'numId') {
      const val = node.getAttribute('w:val') ?? node.getAttribute('val')
      if (val) {
        const mapped = numIdMap.get(val)
        if (mapped) {
          node.setAttribute('w:val', mapped)
        } else {
          const numPr = node.parentNode
          if (numPr && numPr.nodeType === 1 && (numPr as Element).localName === 'numPr' && numPr.parentNode) {
            numPr.parentNode.removeChild(numPr)
          }
        }
      }
    }
  }

  const remaining = Array.from(el.getElementsByTagName('*'))
  for (const item of remaining) {
    if (!item.parentNode) continue
    const relAttrs: string[] = []
    for (let k = 0; k < item.attributes.length; k++) {
      const at = item.attributes[k]
      if (
        at.name === 'r:id' ||
        at.name === 'r:embed' ||
        at.name === 'r:link' ||
        (at.namespaceURI === R_NS &&
          (at.localName === 'id' || at.localName === 'embed' || at.localName === 'link'))
      ) {
        relAttrs.push(at.name)
      }
    }

    for (const rAttrName of relAttrs) {
      const oldRId = item.getAttribute(rAttrName) ?? ''
      const mapped = rIdMap.get(oldRId)
      if (mapped) {
        item.setAttribute(rAttrName, mapped)
      } else if (item.localName === 'hyperlink') {
        while (item.firstChild) {
          item.parentNode.insertBefore(item.firstChild, item)
        }
        item.parentNode.removeChild(item)
        break
      } else {
        let drawingParent: Node | null = item
        while (
          drawingParent &&
          drawingParent !== el &&
          drawingParent.nodeType === 1 &&
          !['drawing', 'pict', 'object'].includes((drawingParent as Element).localName)
        ) {
          drawingParent = drawingParent.parentNode
        }
        if (
          drawingParent &&
          drawingParent !== el &&
          drawingParent.parentNode &&
          drawingParent.nodeType === 1 &&
          ['drawing', 'pict', 'object'].includes((drawingParent as Element).localName)
        ) {
          drawingParent.parentNode.removeChild(drawingParent)
          break
        } else {
          item.removeAttribute(rAttrName)
        }
      }
    }
  }
}

interface DocxMergeOptions {
  separator: DocxSeparatorMode
  title?: string
  onProgress?: (pct: number) => void
}

export async function mergeDocxDocuments(
  docs: readonly ParsedDocxFile[],
  options: DocxMergeOptions,
): Promise<Blob> {
  if (docs.length === 0) {
    throw new DocxEngineError('EMPTY_DOCX', 'No documents selected to merge.')
  }

  const mergedZip = await ZipArchive.fromBuffer(docs[0].buffer)

  if (docs.length === 1) {
    if (options.title) updateCoreTitleXml(mergedZip, options.title)
    options.onProgress?.(100)
    return mergedZip.toBlob(DOCX_MIME)
  }

  const baseDocXmlStr = mergedZip.getText('word/document.xml')
  if (!baseDocXmlStr) {
    throw new DocxEngineError('INVALID_DOCX', 'Base document is missing word/document.xml.')
  }
  const baseDoc = parseXml(baseDocXmlStr)
  const baseRoot = baseDoc.documentElement
  stripProblematicAttributes(baseRoot)

  const baseBody =
    baseDoc.getElementsByTagNameNS(W_NS, 'body')[0] ?? baseDoc.getElementsByTagName('w:body')[0]
  if (!baseBody) {
    throw new DocxEngineError('INVALID_DOCX', 'Base document does not contain a valid Word body.')
  }

  let baseSectPr: Element | null = null
  for (let c = baseBody.childNodes.length - 1; c >= 0; c--) {
    const child = baseBody.childNodes[c]
    if (child.nodeType === 1 && (child as Element).localName === 'sectPr') {
      baseSectPr = child as Element
      break
    }
  }

  const baseRelsStr =
    mergedZip.getText('word/_rels/document.xml.rels') ??
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"/>`
  const baseRelsDoc = parseXml(baseRelsStr)
  const baseRelsRoot = baseRelsDoc.documentElement

  let maxRId = 0
  for (const rel of Array.from(baseRelsDoc.getElementsByTagName('*')).filter(
    (el) => el.localName === 'Relationship',
  )) {
    const idVal = rel.getAttribute('Id') ?? ''
    const m = idVal.match(/^rId(\d+)$/)
    if (m) maxRId = Math.max(maxRId, Number.parseInt(m[1], 10))
  }
  const nextRId = () => `rId${++maxRId}`

  const baseStylesStr = mergedZip.getText('word/styles.xml')
  const baseStylesDoc = baseStylesStr ? parseXml(baseStylesStr) : null
  const existingStyleIds = new Set<string>()
  if (baseStylesDoc) {
    for (const el of Array.from(baseStylesDoc.getElementsByTagName('*'))) {
      if (el.localName === 'style') {
        const sid = el.getAttribute('w:styleId') ?? el.getAttribute('styleId')
        if (sid) existingStyleIds.add(sid)
      }
    }
  }

  const baseNumStr = mergedZip.getText('word/numbering.xml')
  let baseNumDoc = baseNumStr ? parseXml(baseNumStr) : null
  let maxAbstractNumId = 0
  let maxNumId = 0
  if (baseNumDoc) {
    for (const el of Array.from(baseNumDoc.getElementsByTagName('*'))) {
      if (el.localName === 'abstractNum') {
        const aid = Number.parseInt(
          el.getAttribute('w:abstractNumId') ?? el.getAttribute('abstractNumId') ?? '0',
          10,
        )
        if (Number.isFinite(aid) && aid > maxAbstractNumId) maxAbstractNumId = aid
      } else if (el.localName === 'num') {
        const nid = Number.parseInt(el.getAttribute('w:numId') ?? el.getAttribute('numId') ?? '0', 10)
        if (Number.isFinite(nid) && nid > maxNumId) maxNumId = nid
      }
    }
  }

  const ctStr = mergedZip.getText('[Content_Types].xml')
  const ctDoc = ctStr ? parseXml(ctStr) : null

  options.onProgress?.(15)

  for (let docIdx = 1; docIdx < docs.length; docIdx++) {
    const srcZip = await ZipArchive.fromBuffer(docs[docIdx].buffer)
    const prefix = `doc${docIdx}_`

    // 1. Copy media & external hyperlinks and build rId remap table
    const rIdMap = new Map<string, string>()
    const srcRelsStr = srcZip.getText('word/_rels/document.xml.rels')
    if (srcRelsStr) {
      const srcRelsDoc = parseXml(srcRelsStr)
      const srcRels = Array.from(srcRelsDoc.getElementsByTagName('*')).filter(
        (el) => el.localName === 'Relationship',
      )
      for (const relEl of srcRels) {
        const oldId = relEl.getAttribute('Id')
        const type = relEl.getAttribute('Type') ?? ''
        const target = relEl.getAttribute('Target') ?? ''
        const targetMode = relEl.getAttribute('TargetMode') ?? ''
        if (!oldId || !target) continue

        if (type.endsWith('/image') && targetMode !== 'External') {
          const zipPath = resolveOoxmlTarget('word', target)
          const mediaBytes = srcZip.getBytes(zipPath)
          if (mediaBytes) {
            const baseName = zipPath.split('/').pop() ?? `img_${oldId}.bin`
            const newMediaRelPath = `media/${prefix}${baseName}`
            mergedZip.setBytes(`word/${newMediaRelPath}`, mediaBytes)

            const newImgRId = nextRId()
            const newRelNode = baseRelsDoc.createElementNS(REL_NS, 'Relationship')
            newRelNode.setAttribute('Id', newImgRId)
            newRelNode.setAttribute('Type', type)
            newRelNode.setAttribute('Target', newMediaRelPath)
            baseRelsRoot.appendChild(newRelNode)
            rIdMap.set(oldId, newImgRId)
          }
        } else if (type.endsWith('/hyperlink') && targetMode === 'External') {
          const newLinkRId = nextRId()
          const linkRelNode = baseRelsDoc.createElementNS(REL_NS, 'Relationship')
          linkRelNode.setAttribute('Id', newLinkRId)
          linkRelNode.setAttribute('Type', type)
          linkRelNode.setAttribute('Target', target)
          linkRelNode.setAttribute('TargetMode', 'External')
          baseRelsRoot.appendChild(linkRelNode)
          rIdMap.set(oldId, newLinkRId)
        }
      }
    }

    // 2. Merge numbering.xml (lists & bullets)
    const numIdMap = new Map<string, string>()
    const srcNumStr = srcZip.getText('word/numbering.xml')
    if (srcNumStr) {
      const srcNumDoc = parseXml(srcNumStr)
      if (!baseNumDoc) {
        baseNumDoc = parseXml(
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="${W_NS}"/>`,
        )
        const numRId = nextRId()
        const numRelEl = baseRelsDoc.createElementNS(REL_NS, 'Relationship')
        numRelEl.setAttribute('Id', numRId)
        numRelEl.setAttribute(
          'Type',
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering',
        )
        numRelEl.setAttribute('Target', 'numbering.xml')
        baseRelsRoot.appendChild(numRelEl)

        if (ctDoc) {
          const hasNumOverride = Array.from(ctDoc.getElementsByTagName('*')).some(
            (ov) => ov.localName === 'Override' && ov.getAttribute('PartName') === '/word/numbering.xml',
          )
          if (!hasNumOverride) {
            const numOv = ctDoc.createElementNS(CT_NS, 'Override')
            numOv.setAttribute('PartName', '/word/numbering.xml')
            numOv.setAttribute(
              'ContentType',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml',
            )
            ctDoc.documentElement.appendChild(numOv)
          }
        }
      }

      const baseNumRoot = baseNumDoc.documentElement
      syncRootNamespaces(baseNumRoot, srcNumDoc.documentElement)

      const absIdMap = new Map<string, string>()
      const firstNumNode = Array.from(baseNumRoot.childNodes).find(
        (n) => n.nodeType === 1 && (n as Element).localName === 'num',
      ) ?? null

      const srcChildren = Array.from(srcNumDoc.documentElement.childNodes)
      for (const sNode of srcChildren) {
        if (sNode.nodeType !== 1) continue
        const sEl = sNode as Element
        if (sEl.localName === 'abstractNum') {
          const oldAbsId = sEl.getAttribute('w:abstractNumId') ?? sEl.getAttribute('abstractNumId')
          if (oldAbsId !== null) {
            const newAbsId = String(++maxAbstractNumId)
            absIdMap.set(oldAbsId, newAbsId)
            const importedAbs = baseNumDoc.importNode(sEl, true) as Element
            importedAbs.setAttribute('w:abstractNumId', newAbsId)
            for (const subEl of Array.from(importedAbs.getElementsByTagName('*'))) {
              if (
                subEl.localName === 'nsid' ||
                subEl.localName === 'tmpl' ||
                subEl.localName === 'lvlPicBulletId'
              ) {
                subEl.parentNode?.removeChild(subEl)
              }
            }
            if (firstNumNode) baseNumRoot.insertBefore(importedAbs, firstNumNode)
            else baseNumRoot.appendChild(importedAbs)
          }
        }
      }

      for (const sNode of srcChildren) {
        if (sNode.nodeType !== 1) continue
        const sEl = sNode as Element
        if (sEl.localName !== 'num') continue
        const oldNId = sEl.getAttribute('w:numId') ?? sEl.getAttribute('numId')
        if (oldNId !== null) {
          const newNId = String(++maxNumId)
          numIdMap.set(oldNId, newNId)
          const importedNum = baseNumDoc.importNode(sEl, true) as Element
          importedNum.setAttribute('w:numId', newNId)
          for (const ar of Array.from(importedNum.getElementsByTagName('*'))) {
            if (ar.localName === 'abstractNumId') {
              const oldRef = ar.getAttribute('w:val') ?? ar.getAttribute('val')
              if (oldRef && absIdMap.has(oldRef)) {
                ar.setAttribute('w:val', absIdMap.get(oldRef)!)
              }
            }
          }
          baseNumRoot.appendChild(importedNum)
        }
      }
    }

    // 3. Import missing styles from secondary document
    const srcStylesStr = srcZip.getText('word/styles.xml')
    if (srcStylesStr && baseStylesDoc) {
      const srcStylesDoc = parseXml(srcStylesStr)
      const baseStylesRoot = baseStylesDoc.documentElement
      syncRootNamespaces(baseStylesRoot, srcStylesDoc.documentElement)

      for (const stNode of Array.from(srcStylesDoc.documentElement.childNodes)) {
        if (stNode.nodeType !== 1) continue
        const stEl = stNode as Element
        if (stEl.localName !== 'style') continue
        const stId = stEl.getAttribute('w:styleId') ?? stEl.getAttribute('styleId')
        if (stId && !existingStyleIds.has(stId)) {
          existingStyleIds.add(stId)
          const importedStyle = baseStylesDoc.importNode(stEl, true) as Element
          for (const sn of Array.from(importedStyle.getElementsByTagName('*'))) {
            if (sn.localName === 'numId') {
              const snVal = sn.getAttribute('w:val') ?? sn.getAttribute('val')
              if (snVal && numIdMap.has(snVal)) {
                sn.setAttribute('w:val', numIdMap.get(snVal)!)
              } else if (sn.parentNode?.parentNode) {
                sn.parentNode.parentNode.removeChild(sn.parentNode)
              }
            }
          }
          baseStylesRoot.appendChild(importedStyle)
        }
      }
    }

    // 4. Append separator + sanitized body elements
    const srcDocStr = srcZip.getText('word/document.xml')
    if (!srcDocStr) continue
    const srcDoc = parseXml(srcDocStr)
    syncRootNamespaces(baseRoot, srcDoc.documentElement)
    stripProblematicAttributes(srcDoc.documentElement)

    const srcBody =
      srcDoc.getElementsByTagNameNS(W_NS, 'body')[0] ?? srcDoc.getElementsByTagName('w:body')[0]
    if (srcBody) {
      const insertNode = (node: Node) => {
        if (baseSectPr) baseBody.insertBefore(node, baseSectPr)
        else baseBody.appendChild(node)
      }

      if (options.separator === 'page-break') {
        const pbP = baseDoc.createElementNS(W_NS, 'w:p')
        const pbR = baseDoc.createElementNS(W_NS, 'w:r')
        const pbBr = baseDoc.createElementNS(W_NS, 'w:br')
        pbBr.setAttribute('w:type', 'page')
        pbR.appendChild(pbBr)
        pbP.appendChild(pbR)
        insertNode(pbP)
      } else if (options.separator === 'blank-line') {
        insertNode(baseDoc.createElementNS(W_NS, 'w:p'))
      }

      for (const bNode of Array.from(srcBody.childNodes)) {
        if (bNode.nodeType !== 1) continue
        const bEl = bNode as Element
        if (SKIP_TOP_BODY_NAMES.has(bEl.localName)) continue
        sanitizeAndRemapElement(bEl, rIdMap, numIdMap)
        insertNode(baseDoc.importNode(bEl, true))
      }
    }

    options.onProgress?.(15 + Math.round((docIdx / docs.length) * 65))
  }

  // 5. Re-index all drawing IDs uniquely across the merged document
  let nextDrawingId = 1
  for (const el of Array.from(baseDoc.getElementsByTagName('*'))) {
    if ((el.localName === 'docPr' || el.localName === 'cNvPr') && el.hasAttribute('id')) {
      el.setAttribute('id', String(nextDrawingId++))
    }
  }

  mergedZip.setText('word/document.xml', serializeXml(baseDoc))
  mergedZip.setText('word/_rels/document.xml.rels', serializeXml(baseRelsDoc))
  if (baseStylesDoc) mergedZip.setText('word/styles.xml', serializeXml(baseStylesDoc))
  if (baseNumDoc) mergedZip.setText('word/numbering.xml', serializeXml(baseNumDoc))

  if (ctDoc) {
    const existingDefaults = new Set<string>()
    for (const def of Array.from(ctDoc.getElementsByTagName('*')).filter(
      (el) => el.localName === 'Default',
    )) {
      const extVal = (def.getAttribute('Extension') ?? '').toLowerCase()
      if (extVal) existingDefaults.add(extVal)
    }
    const mediaDefaults: ReadonlyArray<[string, string]> = [
      ['png', 'image/png'],
      ['jpeg', 'image/jpeg'],
      ['jpg', 'image/jpeg'],
      ['gif', 'image/gif'],
      ['svg', 'image/svg+xml'],
      ['webp', 'image/webp'],
      ['bmp', 'image/bmp'],
      ['emf', 'image/x-emf'],
      ['wmf', 'image/x-wmf'],
      ['tif', 'image/tiff'],
      ['tiff', 'image/tiff'],
    ]
    for (const [ext, ct] of mediaDefaults) {
      if (!existingDefaults.has(ext)) {
        const newDef = ctDoc.createElementNS(CT_NS, 'Default')
        newDef.setAttribute('Extension', ext)
        newDef.setAttribute('ContentType', ct)
        ctDoc.documentElement.appendChild(newDef)
      }
    }
    mergedZip.setText('[Content_Types].xml', serializeXml(ctDoc))
  }

  if (options.title) updateCoreTitleXml(mergedZip, options.title)

  options.onProgress?.(92)
  const blob = await mergedZip.toBlob(DOCX_MIME)
  options.onProgress?.(100)
  return blob
}

/** Generate a minimal, valid .docx document in memory for sample decks & tests. */
async function buildMinimalDocx(
  title: string,
  sections: ReadonlyArray<{ heading: string; paragraphs: readonly string[] }>,
): Promise<ArrayBuffer> {
  const zip = new ZipArchive()

  zip.setText(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${CT_NS}">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`,
  )

  zip.setText(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${REL_NS}">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`,
  )

  zip.setText(
    'docProps/core.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>${escapeXml(title)}</dc:title>
  <dc:creator>PaneTool</dc:creator>
</cp:coreProperties>`,
  )

  zip.setText(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${REL_NS}">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
  )

  zip.setText(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W_NS}">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="1E293B"/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr>
  </w:style>
</w:styles>`,
  )

  const bodyParts: string[] = []
  for (const sec of sections) {
    bodyParts.push(
      `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${escapeXml(sec.heading)}</w:t></w:r></w:p>`,
    )
    for (const para of sec.paragraphs) {
      bodyParts.push(
        `<w:p><w:r><w:t xml:space="preserve">${escapeXml(para)}</w:t></w:r></w:p>`,
      )
    }
  }

  zip.setText(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W_NS}" xmlns:r="${R_NS}">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`,
  )

  return zip.toArrayBuffer()
}

export async function buildSampleDocxFiles(): Promise<Array<{ name: string; buffer: ArrayBuffer }>> {
  const [docA, docB] = await Promise.all([
    buildMinimalDocx('Executive Summary', [
      {
        heading: '1. Executive Summary',
        paragraphs: [
          'This sample document demonstrates merging multiple Word (.docx) files while preserving headings, paragraph spacing, lists, and embedded images.',
          'You can drag files to reorder them, exclude individual documents, or switch between page-break and continuous joining.',
        ],
      },
    ]),
    buildMinimalDocx('Implementation Schedule', [
      {
        heading: '2. Implementation Schedule & Sign-Off',
        paragraphs: [
          'Phase 1 covers specification review, stakeholder alignment, and data validation across departments.',
          'Phase 2 finalizes deliverables, QA verification, and archival distribution of the unified report.',
        ],
      },
    ]),
  ])
  return [
    { name: '01-executive-summary.docx', buffer: docA },
    { name: '02-implementation-schedule.docx', buffer: docB },
  ]
}
