/**
 * Pure-browser PowerPoint (.pptx) OOXML parser, slide-level merger, and sample deck builder.
 */

import {
  OFFICE_ACCENT_COLORS,
  escapeXml,
  isOle2Magic,
  isZipMagic,
  makeUid,
  parseXml,
  resolveOoxmlTarget,
  serializeXml,
  updateCoreTitleXml,
} from './officeShared'
import { ZipArchive } from './zipCodec'

const PPTX_MIME =
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'

const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const P_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main'
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const CT_NS = 'http://schemas.openxmlformats.org/package/2006/content-types'

type PptxErrorCode = 'LEGACY_PPT' | 'INVALID_PPTX' | 'EMPTY_DECK'

export class PptxEngineError extends Error {
  readonly code: PptxErrorCode
  constructor(code: PptxErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export interface ParsedPptxSlide {
  id: string
  fileId: string
  sourceName: string
  color: string
  slidePath: string
  slideNumber: number
  title: string
  snippet: string
  selected: boolean
}

export interface ParsedPptxFile {
  id: string
  name: string
  size: number
  color: string
  archive: ZipArchive
  slideCount: number
  mediaCount: number
  aspectLabel: string
  slides: ParsedPptxSlide[]
}

function getLocalAttr(el: Element, localName: string): string | null {
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i]
    if (attr.localName === localName || attr.name === localName || attr.name.endsWith(`:${localName}`)) {
      return attr.value
    }
  }
  return null
}

function extractSlideText(xmlStr: string, fallbackTitle: string): { title: string; snippet: string } {
  try {
    const doc = parseXml(xmlStr)
    let title = ''
    const shapes = Array.from(doc.getElementsByTagName('*')).filter((el) => el.localName === 'sp')
    for (const sp of shapes) {
      const ph = Array.from(sp.getElementsByTagName('*')).find((el) => el.localName === 'ph')
      const phType = ph ? getLocalAttr(ph, 'type') : null
      if (phType === 'title' || phType === 'ctrTitle') {
        const texts = Array.from(sp.getElementsByTagName('*'))
          .filter((el) => el.localName === 't')
          .map((el) => el.textContent ?? '')
        const joined = texts.join('').replace(/\s+/g, ' ').trim()
        if (joined) {
          title = joined
          break
        }
      }
    }

    const allTexts = Array.from(doc.getElementsByTagName('*'))
      .filter((el) => el.localName === 't')
      .map((el) => (el.textContent ?? '').trim())
      .filter(Boolean)

    if (!title && allTexts.length > 0) {
      title = allTexts[0]
    }
    const bodyPieces = allTexts.filter((t) => t !== title)
    const snippetRaw = bodyPieces.join(' · ').replace(/\s+/g, ' ').trim()
    const cleanTitle = (title || fallbackTitle).slice(0, 64)
    const snippet = snippetRaw.length > 80 ? `${snippetRaw.slice(0, 77)}…` : snippetRaw
    return { title: cleanTitle, snippet }
  } catch {
    return { title: fallbackTitle, snippet: '' }
  }
}

function detectAspectLabel(presDoc: Document): string {
  const sldSz = Array.from(presDoc.getElementsByTagName('*')).find((el) => el.localName === 'sldSz')
  if (!sldSz) return '16:9'
  const cx = Number(sldSz.getAttribute('cx') ?? 0)
  const cy = Number(sldSz.getAttribute('cy') ?? 0)
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || cx <= 0 || cy <= 0) return '16:9'
  const ratio = cx / cy
  if (Math.abs(ratio - 16 / 9) < 0.08) return '16:9'
  if (Math.abs(ratio - 4 / 3) < 0.08) return '4:3'
  if (Math.abs(ratio - 16 / 10) < 0.08) return '16:10'
  return `${ratio.toFixed(2)}:1`
}

export async function parsePptxFile(
  name: string,
  buffer: ArrayBuffer,
  colorIndex: number,
): Promise<ParsedPptxFile> {
  const head = new Uint8Array(buffer.slice(0, 8))
  if (isOle2Magic(head)) {
    throw new PptxEngineError(
      'LEGACY_PPT',
      `"${name}" is a legacy binary .ppt file. Save it as .pptx first.`,
    )
  }
  if (!isZipMagic(head)) {
    throw new PptxEngineError('INVALID_PPTX', `"${name}" is not a valid .pptx presentation.`)
  }

  let archive: ZipArchive
  try {
    archive = await ZipArchive.fromBuffer(buffer)
  } catch {
    throw new PptxEngineError('INVALID_PPTX', `"${name}" could not be unpacked as a .pptx archive.`)
  }

  const presXml = archive.getText('ppt/presentation.xml')
  const relsXml = archive.getText('ppt/_rels/presentation.xml.rels')
  if (!presXml || !relsXml) {
    throw new PptxEngineError('INVALID_PPTX', `"${name}" is missing PowerPoint presentation parts.`)
  }

  const presDoc = parseXml(presXml)
  const relsDoc = parseXml(relsXml)
  const aspectLabel = detectAspectLabel(presDoc)

  const slideRelMap = new Map<string, string>()
  const relEls = Array.from(relsDoc.getElementsByTagName('*')).filter(
    (el) => el.localName === 'Relationship',
  )
  for (const rel of relEls) {
    const id = rel.getAttribute('Id')
    const type = rel.getAttribute('Type') ?? ''
    const target = rel.getAttribute('Target')
    if (id && target && type.endsWith('/slide')) {
      slideRelMap.set(id, resolveOoxmlTarget('ppt', target))
    }
  }

  const slidePaths: string[] = []
  const sldIdEls = Array.from(presDoc.getElementsByTagName('*')).filter(
    (el) => el.localName === 'sldId',
  )
  for (const el of sldIdEls) {
    const rId = getLocalAttr(el, 'id')
    // Prefer r:id attribute specifically (sldId also has numeric `id`)
    let relId: string | null = null
    for (let i = 0; i < el.attributes.length; i++) {
      const a = el.attributes[i]
      if (a.name === 'r:id' || a.namespaceURI === R_NS) {
        relId = a.value
        break
      }
    }
    const target = (relId ? slideRelMap.get(relId) : null) ?? (rId ? slideRelMap.get(rId) : null)
    if (target && archive.has(target)) {
      slidePaths.push(target)
    }
  }

  if (slidePaths.length === 0) {
    const fallback = archive
      .listPaths()
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = Number(a.match(/(\d+)\.xml$/)?.[1] ?? 0)
        const nb = Number(b.match(/(\d+)\.xml$/)?.[1] ?? 0)
        return na - nb
      })
    slidePaths.push(...fallback)
  }

  if (slidePaths.length === 0) {
    throw new PptxEngineError('EMPTY_DECK', `"${name}" contains no slides.`)
  }

  const fileId = makeUid('ppt')
  const color = OFFICE_ACCENT_COLORS[colorIndex % OFFICE_ACCENT_COLORS.length]
  const slides: ParsedPptxSlide[] = slidePaths.map((slidePath, idx) => {
    const xmlStr = archive.getText(slidePath) ?? ''
    const { title, snippet } = extractSlideText(xmlStr, `Slide ${idx + 1}`)
    return {
      id: makeUid('sld'),
      fileId,
      sourceName: name,
      color,
      slidePath,
      slideNumber: idx + 1,
      title,
      snippet,
      selected: true,
    }
  })

  const mediaCount = archive.listPaths().filter((p) => p.startsWith('ppt/media/')).length

  return {
    id: fileId,
    name,
    size: buffer.byteLength,
    color,
    archive,
    slideCount: slides.length,
    mediaCount,
    aspectLabel,
    slides,
  }
}

interface PptxMergeSelectionItem {
  archive: ZipArchive
  slidePath: string
}

interface PptxMergeOptions {
  title?: string
  onProgress?: (pct: number) => void
}

function rewriteRelativeTarget(target: string, folder: string, prefix: string): string {
  const clean = target.replace(/\\/g, '/')
  const rx = new RegExp(`^(\\.\\.\\/|\\/ppt\\/|ppt\\/)?${folder}\\/(.+)$`, 'i')
  const m = clean.match(rx)
  if (!m) return target
  return `${m[1] ?? ''}${folder}/${prefix}${m[2]}`
}

function rewriteRelsXml(
  relsText: string,
  prefix: string,
  options: {
    stripNotes?: boolean
    folders: readonly string[]
  },
): string {
  const doc = parseXml(relsText)
  const rels = Array.from(doc.getElementsByTagName('*')).filter(
    (el) => el.localName === 'Relationship',
  )
  for (const rel of rels) {
    const type = rel.getAttribute('Type') ?? ''
    const targetMode = rel.getAttribute('TargetMode') ?? ''
    if (options.stripNotes && (type.endsWith('/notesSlide') || type.endsWith('/comments'))) {
      rel.parentNode?.removeChild(rel)
      continue
    }
    if (targetMode === 'External') continue
    let target = rel.getAttribute('Target') ?? ''
    if (!target) continue
    for (const folder of options.folders) {
      const next = rewriteRelativeTarget(target, folder, prefix)
      if (next !== target) {
        target = next
        break
      }
    }
    rel.setAttribute('Target', target)
  }
  return serializeXml(doc)
}

export async function mergePptxSlides(
  selection: readonly PptxMergeSelectionItem[],
  options: PptxMergeOptions = {},
): Promise<Blob> {
  if (selection.length === 0) {
    throw new PptxEngineError('EMPTY_DECK', 'No slides selected to merge.')
  }

  const baseArchive = selection[0].archive
  const merged = new ZipArchive()

  // 1. Copy base presentation excluding individual slides & notesSlides
  for (const path of baseArchive.listPaths()) {
    if (/^ppt\/slides\/(?:_rels\/)?slide\d+\.xml(?:\.rels)?$/i.test(path)) continue
    if (/^ppt\/notesSlides\/(?:_rels\/)?notesSlide\d+\.xml(?:\.rels)?$/i.test(path)) continue
    const bytes = baseArchive.getBytes(path)
    if (bytes) merged.setBytes(path, bytes)
  }

  // Assign stable source index per unique source ZipArchive
  const sourceIndexMap = new Map<ZipArchive, number>()
  let nextSrcIdx = 0
  for (const item of selection) {
    if (!sourceIndexMap.has(item.archive)) {
      sourceIndexMap.set(item.archive, nextSrcIdx++)
    }
  }

  const presRelsText =
    baseArchive.getText('ppt/_rels/presentation.xml.rels') ??
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}"/>`
  const presRelsDoc = parseXml(presRelsText)
  const presRelsRoot = presRelsDoc.documentElement

  // Remove old slide relationships from base presentation.xml.rels
  let maxRId = 0
  for (const rel of Array.from(presRelsRoot.childNodes)) {
    if (rel.nodeType !== 1) continue
    const el = rel as Element
    const idVal = el.getAttribute('Id') ?? ''
    const m = idVal.match(/^rId(\d+)$/)
    if (m) maxRId = Math.max(maxRId, Number.parseInt(m[1], 10))
    const type = el.getAttribute('Type') ?? ''
    if (type.endsWith('/slide')) {
      presRelsRoot.removeChild(el)
    }
  }
  const nextRId = () => `rId${++maxRId}`

  const presXmlText = baseArchive.getText('ppt/presentation.xml')
  if (!presXmlText) {
    throw new PptxEngineError('INVALID_PPTX', 'Base presentation is missing ppt/presentation.xml.')
  }
  const presDoc = parseXml(presXmlText)

  // Track globally unique slideMasterId and slideLayoutId (>= 2147483648)
  let maxMasterOrLayoutId = 2147483648
  for (const el of Array.from(presDoc.getElementsByTagName('*'))) {
    if (el.localName === 'sldMasterId') {
      const id = Number.parseInt(el.getAttribute('id') ?? '0', 10)
      if (Number.isFinite(id) && id >= maxMasterOrLayoutId) maxMasterOrLayoutId = id
    }
  }
  for (const p of baseArchive.listPaths()) {
    if (/^ppt\/slideMasters\/slideMaster\d+\.xml$/i.test(p)) {
      const mText = baseArchive.getText(p)
      if (!mText) continue
      for (const match of mText.matchAll(/<p:sldLayoutId\b[^>]*\bid="(\d+)"/g)) {
        const id = Number.parseInt(match[1], 10)
        if (Number.isFinite(id) && id >= maxMasterOrLayoutId) maxMasterOrLayoutId = id
      }
    }
  }

  const importedMasters: string[] = []
  const importedLayouts: string[] = []
  const importedThemes: string[] = []
  const importedCharts: string[] = []
  const newMasterRefs: Array<{ id: number; rId: string; target: string }> = []

  // 2. Import themes, masters, layouts, media, charts, fonts, embeddings from secondary decks
  for (const [srcArchive, srcIdx] of sourceIndexMap.entries()) {
    if (srcIdx === 0) continue
    const prefix = `p${srcIdx}_`

    for (const path of srcArchive.listPaths()) {
      const bytes = srcArchive.getBytes(path)
      if (!bytes) continue

      if (path.startsWith('ppt/media/')) {
        merged.setBytes(`ppt/media/${prefix}${path.slice('ppt/media/'.length)}`, bytes)
      } else if (path.startsWith('ppt/fonts/')) {
        merged.setBytes(`ppt/fonts/${prefix}${path.slice('ppt/fonts/'.length)}`, bytes)
      } else if (path.startsWith('ppt/embeddings/')) {
        merged.setBytes(`ppt/embeddings/${prefix}${path.slice('ppt/embeddings/'.length)}`, bytes)
      } else if (path.startsWith('ppt/diagrams/')) {
        merged.setBytes(`ppt/diagrams/${prefix}${path.slice('ppt/diagrams/'.length)}`, bytes)
      } else if (/^ppt\/charts\/[^/]+\.xml$/i.test(path)) {
        const fn = path.slice('ppt/charts/'.length)
        const newPath = `ppt/charts/${prefix}${fn}`
        merged.setBytes(newPath, bytes)
        importedCharts.push(newPath)
        const chartRels = srcArchive.getText(`ppt/charts/_rels/${fn}.rels`)
        if (chartRels) {
          merged.setText(
            `ppt/charts/_rels/${prefix}${fn}.rels`,
            rewriteRelsXml(chartRels, prefix, { folders: ['embeddings', 'media', 'charts'] }),
          )
        }
      } else if (/^ppt\/theme\/theme\d+\.xml$/i.test(path)) {
        const fn = path.slice('ppt/theme/'.length)
        const newPath = `ppt/theme/${prefix}${fn}`
        merged.setBytes(newPath, bytes)
        importedThemes.push(newPath)
        const themeRels = srcArchive.getText(`ppt/theme/_rels/${fn}.rels`)
        if (themeRels) {
          merged.setText(
            `ppt/theme/_rels/${prefix}${fn}.rels`,
            rewriteRelsXml(themeRels, prefix, { folders: ['media'] }),
          )
        }
      } else if (/^ppt\/slideMasters\/slideMaster\d+\.xml$/i.test(path)) {
        const fn = path.slice('ppt/slideMasters/'.length)
        const newPath = `ppt/slideMasters/${prefix}${fn}`
        const mText = srcArchive.getText(path)
        if (mText) {
          const mDoc = parseXml(mText)
          // Ensure every sldLayoutId is globally unique across all masters
          for (const el of Array.from(mDoc.getElementsByTagName('*'))) {
            if (el.localName === 'sldLayoutId' && el.hasAttribute('id')) {
              el.setAttribute('id', String(++maxMasterOrLayoutId))
            }
          }
          merged.setText(newPath, serializeXml(mDoc))
        } else {
          merged.setBytes(newPath, bytes)
        }
        importedMasters.push(newPath)

        const mRels = srcArchive.getText(`ppt/slideMasters/_rels/${fn}.rels`)
        if (mRels) {
          merged.setText(
            `ppt/slideMasters/_rels/${prefix}${fn}.rels`,
            rewriteRelsXml(mRels, prefix, { folders: ['theme', 'slideLayouts', 'media'] }),
          )
        }

        const masterRId = nextRId()
        newMasterRefs.push({
          id: ++maxMasterOrLayoutId,
          rId: masterRId,
          target: `slideMasters/${prefix}${fn}`,
        })
      } else if (/^ppt\/slideLayouts\/slideLayout\d+\.xml$/i.test(path)) {
        const fn = path.slice('ppt/slideLayouts/'.length)
        const newPath = `ppt/slideLayouts/${prefix}${fn}`
        merged.setBytes(newPath, bytes)
        importedLayouts.push(newPath)

        const lRels = srcArchive.getText(`ppt/slideLayouts/_rels/${fn}.rels`)
        if (lRels) {
          merged.setText(
            `ppt/slideLayouts/_rels/${prefix}${fn}.rels`,
            rewriteRelsXml(lRels, prefix, { folders: ['slideMasters', 'media'] }),
          )
        }
      }
    }
  }

  options.onProgress?.(25)

  // 3. Emit each selected slide in final order
  const slideEntries: Array<{ id: number; rId: string; partPath: string }> = []
  for (let i = 0; i < selection.length; i++) {
    const item = selection[i]
    const num = i + 1
    const newSlidePath = `ppt/slides/slide${num}.xml`
    const newRelsPath = `ppt/slides/_rels/slide${num}.xml.rels`
    const srcIdx = sourceIndexMap.get(item.archive) ?? 0
    const prefix = srcIdx > 0 ? `p${srcIdx}_` : ''

    const slideBytes = item.archive.getBytes(item.slidePath)
    if (!slideBytes) continue
    merged.setBytes(newSlidePath, slideBytes)

    const origFileName = item.slidePath.split('/').pop() ?? ''
    const origRelsPath = `ppt/slides/_rels/${origFileName}.rels`
    const origRelsText = item.archive.getText(origRelsPath)
    if (origRelsText) {
      const rewritten = rewriteRelsXml(origRelsText, prefix, {
        stripNotes: true,
        folders:
          srcIdx > 0
            ? ['slideLayouts', 'media', 'charts', 'fonts', 'embeddings', 'diagrams']
            : [],
      })
      merged.setText(newRelsPath, rewritten)
    }

    const rId = nextRId()
    slideEntries.push({
      id: 256 + i,
      rId,
      partPath: newSlidePath,
    })

    const relNode = presRelsDoc.createElementNS(REL_NS, 'Relationship')
    relNode.setAttribute('Id', rId)
    relNode.setAttribute(
      'Type',
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide',
    )
    relNode.setAttribute('Target', `slides/slide${num}.xml`)
    presRelsRoot.appendChild(relNode)

    options.onProgress?.(25 + Math.round(((i + 1) / selection.length) * 55))
  }

  // Register newly imported masters in presentation.xml.rels
  for (const m of newMasterRefs) {
    const relNode = presRelsDoc.createElementNS(REL_NS, 'Relationship')
    relNode.setAttribute('Id', m.rId)
    relNode.setAttribute(
      'Type',
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster',
    )
    relNode.setAttribute('Target', m.target)
    presRelsRoot.appendChild(relNode)
  }
  merged.setText('ppt/_rels/presentation.xml.rels', serializeXml(presRelsDoc))

  // 4. Rebuild <p:sldIdLst> & append <p:sldMasterId> in ppt/presentation.xml
  const presRoot = presDoc.documentElement
  if (!presRoot.hasAttribute('xmlns:r')) {
    presRoot.setAttribute('xmlns:r', R_NS)
  }

  let sldIdLst = Array.from(presDoc.getElementsByTagName('*')).find(
    (el) => el.localName === 'sldIdLst',
  )
  if (!sldIdLst) {
    sldIdLst = presDoc.createElementNS(P_NS, 'p:sldIdLst')
    presRoot.appendChild(sldIdLst)
  }
  while (sldIdLst.firstChild) sldIdLst.removeChild(sldIdLst.firstChild)
  for (const entry of slideEntries) {
    const node = presDoc.createElementNS(P_NS, 'p:sldId')
    node.setAttribute('id', String(entry.id))
    node.setAttributeNS(R_NS, 'r:id', entry.rId)
    sldIdLst.appendChild(node)
  }

  if (newMasterRefs.length > 0) {
    const masterLst = Array.from(presDoc.getElementsByTagName('*')).find(
      (el) => el.localName === 'sldMasterIdLst',
    )
    if (masterLst) {
      for (const m of newMasterRefs) {
        const mNode = presDoc.createElementNS(P_NS, 'p:sldMasterId')
        mNode.setAttribute('id', String(m.id))
        mNode.setAttributeNS(R_NS, 'r:id', m.rId)
        masterLst.appendChild(mNode)
      }
    }
  }

  // Remove stale custom shows / section lists referencing old slide IDs
  for (const stale of Array.from(presDoc.getElementsByTagName('*'))) {
    if (stale.localName === 'custShowLst' || stale.localName === 'sectionLst') {
      stale.parentNode?.removeChild(stale)
    }
  }
  merged.setText('ppt/presentation.xml', serializeXml(presDoc))

  // 5. Update [Content_Types].xml cleanly
  const ctText = baseArchive.getText('[Content_Types].xml')
  if (ctText) {
    const ctDoc = parseXml(ctText)
    const ctRoot = ctDoc.documentElement
    const allZipPaths = new Set(merged.listPaths())

    const existingOverrides = new Set<string>()
    for (const ov of Array.from(ctDoc.getElementsByTagName('*')).filter(
      (el) => el.localName === 'Override',
    )) {
      const partName = ov.getAttribute('PartName') ?? ''
      const cleanPart = partName.replace(/^\/+/, '')
      if (
        /^ppt\/slides\/slide\d+\.xml$/i.test(cleanPart) ||
        /^ppt\/notesSlides\/notesSlide\d+\.xml$/i.test(cleanPart) ||
        !allZipPaths.has(cleanPart)
      ) {
        ov.parentNode?.removeChild(ov)
      } else {
        existingOverrides.add(partName)
      }
    }

    const addOverride = (partPath: string, contentType: string) => {
      const partName = `/${partPath.replace(/^\/+/, '')}`
      if (existingOverrides.has(partName)) return
      existingOverrides.add(partName)
      const ov = ctDoc.createElementNS(CT_NS, 'Override')
      ov.setAttribute('PartName', partName)
      ov.setAttribute('ContentType', contentType)
      ctRoot.appendChild(ov)
    }

    for (const p of importedThemes) {
      addOverride(p, 'application/vnd.openxmlformats-officedocument.theme+xml')
    }
    for (const p of importedMasters) {
      addOverride(
        p,
        'application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml',
      )
    }
    for (const p of importedLayouts) {
      addOverride(
        p,
        'application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml',
      )
    }
    for (const p of importedCharts) {
      addOverride(p, 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml')
    }
    for (const s of slideEntries) {
      addOverride(s.partPath, 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml')
    }

    // Ensure common media extensions have Default mappings
    const existingDefaults = new Set<string>()
    for (const def of Array.from(ctDoc.getElementsByTagName('*')).filter(
      (el) => el.localName === 'Default',
    )) {
      const ext = (def.getAttribute('Extension') ?? '').toLowerCase()
      if (ext) existingDefaults.add(ext)
    }
    const mediaDefaults: ReadonlyArray<[string, string]> = [
      ['png', 'image/png'],
      ['jpeg', 'image/jpeg'],
      ['jpg', 'image/jpeg'],
      ['gif', 'image/gif'],
      ['svg', 'image/svg+xml'],
      ['webp', 'image/webp'],
      ['emf', 'image/x-emf'],
      ['wmf', 'image/x-wmf'],
      ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ]
    for (const [ext, ct] of mediaDefaults) {
      if (!existingDefaults.has(ext)) {
        const def = ctDoc.createElementNS(CT_NS, 'Default')
        def.setAttribute('Extension', ext)
        def.setAttribute('ContentType', ct)
        ctRoot.appendChild(def)
      }
    }

    merged.setText('[Content_Types].xml', serializeXml(ctDoc))
  }

  if (options.title) {
    updateCoreTitleXml(merged, options.title)
  }

  options.onProgress?.(92)
  const blob = await merged.toBlob(PPTX_MIME)
  options.onProgress?.(100)
  return blob
}

/** Generate a minimal, 100% standards-compliant .pptx archive in memory for demos & testing. */
async function buildMinimalPptx(
  deckTitle: string,
  slides: ReadonlyArray<{ title: string; body: string; accentHex: string }>,
): Promise<ArrayBuffer> {
  const zip = new ZipArchive()

  const slideOverrides = slides
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
    )
    .join('')

  zip.setText(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${CT_NS}">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  ${slideOverrides}
</Types>`,
  )

  zip.setText(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${REL_NS}">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`,
  )

  zip.setText(
    'docProps/core.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>${escapeXml(deckTitle)}</dc:title>
  <dc:creator>PaneTool</dc:creator>
</cp:coreProperties>`,
  )

  const sldIds = slides
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join('')
  zip.setText(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${R_NS}" xmlns:p="${P_NS}">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIds}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`,
  )

  const slideRels = slides
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
    )
    .join('')
  zip.setText(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${REL_NS}">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${slideRels}
</Relationships>`,
  )

  zip.setText(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="PaneTool">
  <a:themeElements>
    <a:clrScheme name="PaneTool">
      <a:dk1><a:srgbClr val="121214"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="334155"/></a:dk2>
      <a:lt2><a:srgbClr val="F4F4F1"/></a:lt2>
      <a:accent1><a:srgbClr val="F5326F"/></a:accent1>
      <a:accent2><a:srgbClr val="8457EA"/></a:accent2>
      <a:accent3><a:srgbClr val="10A8CB"/></a:accent3>
      <a:accent4><a:srgbClr val="059669"/></a:accent4>
      <a:accent5><a:srgbClr val="D97706"/></a:accent5>
      <a:accent6><a:srgbClr val="4F46E5"/></a:accent6>
      <a:hlink><a:srgbClr val="10A8CB"/></a:hlink>
      <a:folHlink><a:srgbClr val="8457EA"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="PaneTool">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="PaneTool">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`,
  )

  zip.setText(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${R_NS}" xmlns:p="${P_NS}">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`,
  )

  zip.setText(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${REL_NS}">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`,
  )

  zip.setText(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${R_NS}" xmlns:p="${P_NS}" type="blank">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`,
  )

  zip.setText(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${REL_NS}">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
  )

  slides.forEach((slide, idx) => {
    const num = idx + 1
    const hex = slide.accentHex.replace(/^#/, '')
    zip.setText(
      `ppt/slides/slide${num}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${R_NS}" xmlns:p="${P_NS}">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="F8F9FA"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="HeaderBar"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="1100000"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:solidFill><a:srgbClr val="${hex}"/></a:solidFill>
        </p:spPr>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Title"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="210000"/><a:ext cx="10820400" cy="700000"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:bodyPr/><a:lstStyle/>
          <a:p><a:r><a:rPr lang="en-US" sz="2800" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>${escapeXml(slide.title)}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Body"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="1600000"/><a:ext cx="10820400" cy="4200000"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square"/><a:lstStyle/>
          <a:p><a:r><a:rPr lang="en-US" sz="2000"><a:solidFill><a:srgbClr val="1E293B"/></a:solidFill></a:rPr><a:t>${escapeXml(slide.body)}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`,
    )
    zip.setText(
      `ppt/slides/_rels/slide${num}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${REL_NS}">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
    )
  })

  return zip.toArrayBuffer()
}

export async function buildSamplePptxDecks(): Promise<Array<{ name: string; buffer: ArrayBuffer }>> {
  const [deckA, deckB] = await Promise.all([
    buildMinimalPptx('Product Roadmap 2027', [
      {
        title: 'Product Roadmap Overview',
        body: 'Key milestones, launch schedule, and platform architecture priorities for the upcoming release cycle.',
        accentHex: 'F5326F',
      },
      {
        title: 'Core Feature Delivery',
        body: 'Streamlined document merging, multi-file queue reordering, and slide-level curation across teams.',
        accentHex: 'F5326F',
      },
      {
        title: 'Engineering & Quality Goals',
        body: 'Strict standards compliance, zero layout drift, and responsive editing across desktop and mobile.',
        accentHex: 'F5326F',
      },
    ]),
    buildMinimalPptx('Quarterly Metrics Appendix', [
      {
        title: 'Q4 Performance Highlights',
        body: 'Active workspace sessions grew 42% quarter-over-quarter with faster median export times.',
        accentHex: '8457EA',
      },
      {
        title: 'Next Quarter Priorities',
        body: 'Expand Office suite support, improve batch ergonomics, and ship automated verification suites.',
        accentHex: '8457EA',
      },
    ]),
  ])
  return [
    { name: '01-product-roadmap.pptx', buffer: deckA },
    { name: '02-quarterly-metrics.pptx', buffer: deckB },
  ]
}
