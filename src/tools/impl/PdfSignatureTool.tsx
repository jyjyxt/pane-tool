import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eraser,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Layers,
  PenTool,
  Plus,
  Printer,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stamp,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { stageFileRelay, useRelayedFiles } from '#/tools/omni/payloadRelay'
import {
  SCANNER_PRESETS,
  buildScannedPdf,
  flattenPdfToStaticPages,
  getDefaultScanOptions,
} from '#/tools/pdf/pdfScannerEngine'

type StudioTab = 'draw' | 'type' | 'upload'
type TypeStampStyle = 'script' | 'serif' | 'mono' | 'circle-seal' | 'rect-seal'

interface InkPreset {
  id: 'black' | 'navy' | 'red' | 'emerald'
  hex: string
}

interface DrawPoint {
  x: number
  y: number
  t: number
  width: number
}

interface DrawStroke {
  color: string
  points: DrawPoint[]
}

interface StampAsset {
  id: string
  label: string
  kind: 'draw' | 'type' | 'upload' | 'date'
  pngDataUrl: string
  width: number
  height: number
  aspectRatio: number
}

interface PagePlacement {
  id: string
  assetId: string
  label: string
  pngDataUrl: string
  aspectRatio: number
  pageIndex: number
  /** Normalized center X (0..1 from left) */
  cx: number
  /** Normalized center Y (0..1 from top) */
  cy: number
  /** Normalized width relative to page width */
  w: number
  /** Clockwise rotation in degrees (-180..180) */
  rotation: number
  /** Opacity (0.15..1) */
  opacity: number
}

interface RenderedPage {
  dataUrl: string
  widthPt: number
  heightPt: number
}

const INK_PRESETS: readonly InkPreset[] = [
  { id: 'black', hex: '#111827' },
  { id: 'navy', hex: '#1D4ED8' },
  { id: 'red', hex: '#DC2626' },
  { id: 'emerald', hex: '#047857' },
]

const CHECKER_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.14) 75%)',
  backgroundSize: '14px 14px',
  backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0px',
} as const

const DRAW_CANVAS_W = 880
const DRAW_CANVAS_H = 340

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function getTodayIsoDate(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1800)
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',')
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl
  const binary = atob(base64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

function downloadPngDataUrl(dataUrl: string, filename: string) {
  const bytes = dataUrlToUint8Array(dataUrl)
  const copyBuf = new Uint8Array(bytes.byteLength)
  copyBuf.set(bytes)
  downloadBlob(new Blob([copyBuf], { type: 'image/png' }), filename)
}

function trimCanvasToPng(
  source: HTMLCanvasElement,
  padding = 12,
): { dataUrl: string; width: number; height: number } | null {
  const ctx = source.getContext('2d')
  if (!ctx) return null
  const { width, height } = source
  if (width === 0 || height === 0) return null
  const imgData = ctx.getImageData(0, 0, width, height)
  const data = imgData.data

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3]
      if (alpha > 4) {
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX < minX || maxY < minY) return null

  const sx = Math.max(0, minX - padding)
  const sy = Math.max(0, minY - padding)
  const ex = Math.min(width - 1, maxX + padding)
  const ey = Math.min(height - 1, maxY + padding)
  const cw = Math.max(1, ex - sx + 1)
  const ch = Math.max(1, ey - sy + 1)

  const trimmed = document.createElement('canvas')
  trimmed.width = cw
  trimmed.height = ch
  const tctx = trimmed.getContext('2d')
  if (!tctx) return null
  tctx.drawImage(source, sx, sy, cw, ch, 0, 0, cw, ch)
  return {
    dataUrl: trimmed.toDataURL('image/png'),
    width: cw,
    height: ch,
  }
}

function renderStrokesToCanvas(ctx: CanvasRenderingContext2D, strokes: DrawStroke[]) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (const stroke of strokes) {
    const pts = stroke.points
    if (pts.length === 0) continue
    ctx.fillStyle = stroke.color
    ctx.strokeStyle = stroke.color

    if (pts.length === 1) {
      ctx.beginPath()
      ctx.arc(pts[0].x, pts[0].y, pts[0].width / 2, 0, Math.PI * 2)
      ctx.fill()
      continue
    }

    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1]
      const curr = pts[i]
      const prevMidX = i === 1 ? prev.x : (pts[i - 2].x + prev.x) / 2
      const prevMidY = i === 1 ? prev.y : (pts[i - 2].y + prev.y) / 2
      const currMidX = i === pts.length - 1 ? curr.x : (prev.x + curr.x) / 2
      const currMidY = i === pts.length - 1 ? curr.y : (prev.y + curr.y) / 2

      ctx.beginPath()
      ctx.lineWidth = (prev.width + curr.width) / 2
      ctx.moveTo(prevMidX, prevMidY)
      ctx.quadraticCurveTo(prev.x, prev.y, currMidX, currMidY)
      ctx.stroke()
    }
  }
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const x = cx + Math.cos(angle) * r
    const y = cy + Math.sin(angle) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
}

function renderTypedStampCanvas(opts: {
  style: TypeStampStyle
  text: string
  subText: string
  color: string
  borderWidth: number
}): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  const label = opts.text.trim() || 'Alex Morgan'
  const sub = opts.subText.trim()

  if (opts.style === 'circle-seal') {
    const size = 520
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    const cx = size / 2
    const cy = size / 2
    const outerR = 230
    const bw = clamp(opts.borderWidth, 4, 18)

    ctx.strokeStyle = opts.color
    ctx.fillStyle = opts.color

    // Outer thick ring
    ctx.lineWidth = bw
    ctx.beginPath()
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2)
    ctx.stroke()

    // Inner accent ring
    ctx.lineWidth = Math.max(2, Math.round(bw * 0.25))
    ctx.beginPath()
    ctx.arc(cx, cy, outerR - bw - 6, 0, Math.PI * 2)
    ctx.stroke()

    // Center five-pointed star
    drawFivePointStar(ctx, cx, cy - 4, 46, 19)

    // Arched top text around upper perimeter
    const chars = Array.from(label)
    const arcRadius = outerR - bw - 42
    const charFontSize = chars.length > 16 ? 26 : chars.length > 10 ? 32 : 38
    ctx.font = `700 ${charFontSize}px "Songti SC", "STSong", "Hiragino Mincho ProN", Georgia, serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const spanDeg = Math.min(240, Math.max(70, chars.length * 16))
    const spanRad = (spanDeg * Math.PI) / 180
    const startAngle = -spanRad / 2
    const step = chars.length > 1 ? spanRad / (chars.length - 1) : 0

    for (let i = 0; i < chars.length; i++) {
      const a = chars.length === 1 ? 0 : startAngle + i * step
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(a)
      ctx.fillText(chars[i], 0, -arcRadius)
      ctx.restore()
    }

    // Bottom horizontal label
    if (sub) {
      let subSize = 32
      const maxSubW = 240
      ctx.font = `700 ${subSize}px "PingFang SC", "Hiragino Sans", "Inter", sans-serif`
      while (subSize > 16 && ctx.measureText(sub).width > maxSubW) {
        subSize -= 2
        ctx.font = `700 ${subSize}px "PingFang SC", "Hiragino Sans", "Inter", sans-serif`
      }
      ctx.fillText(sub, cx, cy + 114)
    }

    return canvas
  }

  if (opts.style === 'rect-seal') {
    const w = 680
    const h = sub ? 270 : 210
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    const bw = clamp(opts.borderWidth, 4, 16)
    const pad = 18

    ctx.strokeStyle = opts.color
    ctx.fillStyle = opts.color

    // Outer frame
    ctx.lineWidth = bw
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2)

    // Inner frame
    const inset = pad + bw + 5
    ctx.lineWidth = Math.max(2, Math.round(bw * 0.28))
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2)

    // Main title
    let mainSize = 68
    const maxMainW = w - inset * 2 - 44
    ctx.font = `800 ${mainSize}px "PingFang SC", "Hiragino Sans", "Microsoft YaHei", ui-sans-serif, sans-serif`
    while (mainSize > 24 && ctx.measureText(label).width > maxMainW) {
      mainSize -= 3
      ctx.font = `800 ${mainSize}px "PingFang SC", "Hiragino Sans", "Microsoft YaHei", ui-sans-serif, sans-serif`
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    if (sub) {
      ctx.fillText(label, w / 2, h * 0.41)
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(inset + 26, h * 0.62)
      ctx.lineTo(w - inset - 26, h * 0.62)
      ctx.stroke()

      let subSize = 30
      ctx.font = `700 ${subSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
      while (subSize > 16 && ctx.measureText(sub).width > maxMainW) {
        subSize -= 2
        ctx.font = `700 ${subSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
      }
      ctx.fillText(sub, w / 2, h * 0.77)
    } else {
      ctx.fillText(label, w / 2, h / 2)
    }

    return canvas
  }

  // Signature text styles: script, serif, mono
  const w = 860
  const h = 240
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = opts.color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const fontSpec = (size: number): string => {
    if (opts.style === 'script') {
      return `italic 500 ${size}px "Snell Roundhand", "Brush Script MT", "Segoe Script", "Apple Chancery", "Kaiti SC", "STKaiti", cursive`
    }
    if (opts.style === 'serif') {
      return `600 ${size}px Georgia, "Times New Roman", "Songti SC", "Hiragino Mincho ProN", serif`
    }
    return `700 ${size}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
  }

  let fontSize = opts.style === 'script' ? 114 : 84
  ctx.font = fontSpec(fontSize)
  const maxTextW = w - 80
  while (fontSize > 28 && ctx.measureText(label).width > maxTextW) {
    fontSize -= 4
    ctx.font = fontSpec(fontSize)
  }

  const textY = sub ? h * 0.44 : h * 0.52
  ctx.fillText(label, w / 2, textY)

  if (sub) {
    let subSize = 26
    ctx.font = `600 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
    while (subSize > 14 && ctx.measureText(sub).width > maxTextW) {
      subSize -= 2
      ctx.font = `600 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
    }
    ctx.globalAlpha = 0.82
    ctx.fillText(sub, w / 2, h * 0.78)
  }

  return canvas
}

function renderDateStampAsset(dateStr: string, color: string): StampAsset | null {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 130
  const ctx = canvas.getContext('2d')!
  ctx.strokeStyle = color
  ctx.fillStyle = color

  ctx.lineWidth = 4
  ctx.strokeRect(10, 10, 460, 110)

  ctx.font = '700 44px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(dateStr, 240, 68)

  const trimmed = trimCanvasToPng(canvas, 8)
  if (!trimmed) return null
  return {
    id: makeId('date'),
    label: dateStr,
    kind: 'date',
    pngDataUrl: trimmed.dataUrl,
    width: trimmed.width,
    height: trimmed.height,
    aspectRatio: trimmed.width / Math.max(1, trimmed.height),
  }
}

function processUploadedImageToPng(
  img: HTMLImageElement,
  knockoutWhite: boolean,
  threshold: number,
): { dataUrl: string; width: number; height: number } | null {
  const maxDim = 1200
  const scale = Math.min(1, maxDim / Math.max(1, img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(img, 0, 0, w, h)

  if (knockoutWhite) {
    const imgData = ctx.getImageData(0, 0, w, h)
    const d = imgData.data
    const feather = 28
    const softLow = Math.max(0, threshold - feather)

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3]
      if (a === 0) continue
      const r = d[i]
      const g = d[i + 1]
      const b = d[i + 2]
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      const spread = Math.max(r, g, b) - Math.min(r, g, b)

      if (lum >= threshold && spread < 46) {
        d[i + 3] = 0
      } else if (lum >= softLow && spread < 58) {
        const keep = (threshold - lum) / feather
        d[i + 3] = Math.round(a * clamp(keep, 0, 1))
      }
    }
    ctx.putImageData(imgData, 0, 0)
  }

  return trimCanvasToPng(canvas, 10)
}

async function createSampleAgreementPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const reg = await doc.embedFont(StandardFonts.Helvetica)
  const italic = await doc.embedFont(StandardFonts.HelveticaOblique)

  const pageW = 595.28
  const pageH = 841.89
  const margin = 52
  const contentW = pageW - margin * 2
  const slateDark = rgb(0.1, 0.14, 0.22)
  const slateText = rgb(0.24, 0.29, 0.36)
  const slateMuted = rgb(0.47, 0.52, 0.6)
  const accentLine = rgb(0.18, 0.28, 0.45)

  // Page 1
  const p1 = doc.addPage([pageW, pageH])
  p1.drawRectangle({ x: margin, y: pageH - 64, width: contentW, height: 3, color: accentLine })
  p1.drawText('MUTUAL SERVICE & ELECTRONIC EXECUTION AGREEMENT', {
    x: margin,
    y: pageH - 96,
    size: 16,
    font: bold,
    color: slateDark,
  })
  p1.drawText('Agreement Ref: PT-2026-SIG-048   |   Jurisdiction: Mutual Standard Terms', {
    x: margin,
    y: pageH - 116,
    size: 9.5,
    font: italic,
    color: slateMuted,
  })

  p1.drawRectangle({
    x: margin,
    y: pageH - 188,
    width: contentW,
    height: 54,
    color: rgb(0.96, 0.97, 0.99),
    borderColor: rgb(0.84, 0.87, 0.92),
    borderWidth: 1,
  })
  p1.drawText('Party A (Client):  Northstar Studio Holdings Ltd.', {
    x: margin + 14,
    y: pageH - 154,
    size: 10.5,
    font: bold,
    color: slateDark,
  })
  p1.drawText('Party B (Provider):  Authorized Signatory / Counterparty', {
    x: margin + 14,
    y: pageH - 174,
    size: 10.5,
    font: bold,
    color: slateDark,
  })

  const clausesP1 = [
    {
      head: '1. Scope of Engagement',
      body: 'Party B agrees to deliver the consulting, design, and software implementation deliverables specified in the attached statement of work in accordance with commercially reasonable professional standards.',
    },
    {
      head: '2. Confidentiality & Zero-Upload Handling',
      body: 'Both parties shall protect all proprietary specifications, financial records, and executed PDF documents with strict confidentiality. All signature previews and document signing steps may be performed entirely offline on local hardware.',
    },
    {
      head: '3. Intellectual Property Rights',
      body: 'Upon full settlement of applicable invoices, all bespoke deliverables created exclusively under this Agreement shall vest in Party A, while each party retains ownership of its pre-existing background tools and libraries.',
    },
    {
      head: '4. Payment Terms & Schedule',
      body: 'Invoices issued under this Agreement are due within thirty (30) calendar days of receipt. Any disputed line items must be communicated in writing within ten (10) business days.',
    },
    {
      head: '5. Term & Renewal',
      body: 'This Agreement commences on the execution date recorded on Page 2 and remains active for twelve (12) months unless terminated earlier by thirty (30) days prior written notice.',
    },
  ]

  let cursorY = pageH - 224
  for (const c of clausesP1) {
    p1.drawText(c.head, { x: margin, y: cursorY, size: 11.5, font: bold, color: slateDark })
    cursorY -= 18
    p1.drawText(c.body, {
      x: margin,
      y: cursorY,
      size: 10,
      font: reg,
      color: slateText,
      maxWidth: contentW,
      lineHeight: 15,
    })
    cursorY -= 78
  }

  p1.drawRectangle({ x: margin, y: 54, width: contentW, height: 0.75, color: rgb(0.84, 0.87, 0.92) })
  p1.drawText('Page 1 of 2 — Signature & Official Seal Block located on Page 2', {
    x: margin,
    y: 36,
    size: 9,
    font: italic,
    color: slateMuted,
  })

  // Page 2 with Signature Block
  const p2 = doc.addPage([pageW, pageH])
  p2.drawRectangle({ x: margin, y: pageH - 64, width: contentW, height: 3, color: accentLine })
  p2.drawText('MUTUAL SERVICE AGREEMENT — EXECUTION PAGE', {
    x: margin,
    y: pageH - 96,
    size: 15,
    font: bold,
    color: slateDark,
  })

  const clausesP2 = [
    {
      head: '6. Electronic Signatures & Official Stamps',
      body: 'The parties expressly agree that handwritten electronic signatures, typed signatory marks, date stamps, and official corporate seals affixed below carry the same force and effect as original ink signatures.',
    },
    {
      head: '7. Entire Agreement & Counterparts',
      body: 'This document constitutes the entire agreement between the parties with respect to its subject matter and may be executed in one or more counterparts, each of which shall be deemed an original.',
    },
  ]

  let y2 = pageH - 144
  for (const c of clausesP2) {
    p2.drawText(c.head, { x: margin, y: y2, size: 11.5, font: bold, color: slateDark })
    y2 -= 18
    p2.drawText(c.body, {
      x: margin,
      y: y2,
      size: 10,
      font: reg,
      color: slateText,
      maxWidth: contentW,
      lineHeight: 15,
    })
    y2 -= 82
  }

  p2.drawText('IN WITNESS WHEREOF, the parties have executed this Agreement as of the dates indicated below:', {
    x: margin,
    y: y2 - 6,
    size: 10.5,
    font: italic,
    color: slateDark,
    maxWidth: contentW,
  })

  // Signature Boxes
  const boxTopY = y2 - 36
  const boxH = 260
  const boxGap = 20
  const boxW = (contentW - boxGap) / 2

  const drawSignBox = (x: number, title: string, org: string, sealHint: string) => {
    p2.drawRectangle({
      x,
      y: boxTopY - boxH,
      width: boxW,
      height: boxH,
      color: rgb(0.985, 0.99, 1),
      borderColor: rgb(0.76, 0.8, 0.87),
      borderWidth: 1,
    })
    p2.drawText(title, {
      x: x + 16,
      y: boxTopY - 26,
      size: 10,
      font: bold,
      color: accentLine,
    })
    p2.drawText(org, {
      x: x + 16,
      y: boxTopY - 43,
      size: 9.5,
      font: reg,
      color: slateMuted,
    })

    // Signature line
    p2.drawText('Signature:', {
      x: x + 16,
      y: boxTopY - 128,
      size: 8.5,
      font: bold,
      color: slateMuted,
    })
    p2.drawRectangle({
      x: x + 16,
      y: boxTopY - 138,
      width: boxW - 32,
      height: 0.9,
      color: rgb(0.65, 0.7, 0.78),
    })

    // Date line
    p2.drawText('Date:', {
      x: x + 16,
      y: boxTopY - 186,
      size: 8.5,
      font: bold,
      color: slateMuted,
    })
    p2.drawRectangle({
      x: x + 52,
      y: boxTopY - 189,
      width: boxW - 68,
      height: 0.9,
      color: rgb(0.65, 0.7, 0.78),
    })

    // Official seal target note
    p2.drawText(sealHint, {
      x: x + 16,
      y: boxTopY - 236,
      size: 8,
      font: italic,
      color: rgb(0.55, 0.6, 0.68),
    })
  }

  drawSignBox(
    margin,
    'PARTY A — AUTHORIZED SIGNATORY',
    'Northstar Studio Holdings Ltd.',
    'Place handwritten or typed signature above',
  )
  drawSignBox(
    margin + boxW + boxGap,
    'PARTY B — SIGNATORY & SEAL',
    'Counterparty Representative',
    'Affix signature, date stamp, or official seal',
  )

  p2.drawRectangle({ x: margin, y: 54, width: contentW, height: 0.75, color: rgb(0.84, 0.87, 0.92) })
  p2.drawText('Page 2 of 2 — Execution & Official Stamp Page', {
    x: margin,
    y: 36,
    size: 9,
    font: italic,
    color: slateMuted,
  })

  return doc.save()
}

interface CopyShape {
  dropTitle: string
  dropSub: string
  pickPdf: string
  genSample: string
  statPages: string
  statAssets: string
  statPlacements: string
  statPlacementsSub: (onPage: number) => string
  statSize: string
  studioEyebrow: string
  studioTitle: string
  tabDraw: string
  tabType: string
  tabUpload: string
  inkColorLabel: string
  inkBlack: string
  inkNavy: string
  inkRed: string
  inkEmerald: string
  penSizeLabel: string
  drawHint: string
  undoBtn: string
  clearBtn: string
  saveToTrayBtn: string
  addToTrayBtn: string
  downloadPngBtn: string
  styleLabel: string
  styleScript: string
  styleSerif: string
  styleMono: string
  styleCircleSeal: string
  styleRectSeal: string
  mainTextLabel: string
  mainTextPlaceholder: string
  subTextLabel: string
  subTextPlaceholder: string
  borderWidthLabel: string
  uploadPickBtn: string
  uploadHint: string
  knockoutToggle: string
  knockoutThreshold: string
  trayEyebrow: string
  trayTitle: string
  insertDateBtn: string
  trayEmpty: string
  trayPlaceHint: string
  placeAction: string
  canvasEyebrow: string
  canvasTitle: string
  prevPage: string
  nextPage: string
  pageCounter: (cur: number, total: number) => string
  exportBtn: string
  exportingBtn: string
  emptyCanvasTitle: string
  emptyCanvasHint: string
  inspectorTitle: string
  inspectorNone: string
  sizeLabel: string
  opacityLabel: string
  rotationLabel: string
  resetRotBtn: string
  duplicateBtn: string
  dupAllPagesBtn: string
  deleteBtn: string
  msgSampleLoaded: string
  msgPdfLoaded: (name: string, pages: number) => string
  msgAssetSaved: (label: string) => string
  msgPlaced: (label: string, page: number) => string
  msgDateInserted: (dateStr: string, page: number) => string
  msgDupAll: (added: number) => string
  msgExportDone: (placements: number, pages: number, size: string) => string
  msgFlattenDone: (pages: number, size: string) => string
  msgScanDone: (pages: number, size: string) => string
  workflowEyebrow: string
  workflowTitle: string
  workflowDesc: string
  workflowSteps: readonly string[]
  workflowFlattenBtn: string
  workflowFlattenDesc: string
  workflowScanColorBtn: string
  workflowScanBwBtn: string
  workflowScanDesc: string
  workflowRelayScanBtn: string
  workflowRelayMetaBtn: string
  workflowProgressFlatten: (cur: number, total: number) => string
  workflowProgressScan: (cur: number, total: number) => string
  errEmptyDraw: string
  errLoadPdfFirst: string
  errNoPlacements: string
  errPdfParse: string
  errImageLoad: string
  defaultTypeText: string
  defaultSealSub: string
  drawAssetLabel: (n: number) => string
  uploadFallbackLabel: string
}

const COPY: Record<LocaleId, CopyShape> = {
  en: {
    dropTitle: 'Drop any PDF here to sign & stamp',
    dropSub:
      'Draw pressure-sensitive signatures, craft official red seals, clean scanned stamps with white-background knockout, and export signed PDFs.',
    pickPdf: 'Choose PDF',
    genSample: 'Generate 2-Page Sample Agreement PDF',
    statPages: 'PDF Pages',
    statAssets: 'Saved Stamps',
    statPlacements: 'Placed Marks',
    statPlacementsSub: (n) => `${n} on current page`,
    statSize: 'Source Size',
    studioEyebrow: 'SIGNATURE & STAMP STUDIO',
    studioTitle: 'Create Signature or Electronic Seal',
    tabDraw: 'Draw',
    tabType: 'Type & Seal',
    tabUpload: 'Upload',
    inkColorLabel: 'Ink Color',
    inkBlack: 'Ink Black',
    inkNavy: 'Navy Blue',
    inkRed: 'Vermilion Red',
    inkEmerald: 'Emerald',
    penSizeLabel: 'Pen Thickness',
    drawHint: 'Sign smoothly with mouse, trackpad, or touch',
    undoBtn: 'Undo',
    clearBtn: 'Clear',
    saveToTrayBtn: 'Save to Tray',
    addToTrayBtn: 'Add to Tray',
    downloadPngBtn: 'Download PNG',
    styleLabel: 'Typography / Seal Style',
    styleScript: 'Handwritten Script',
    styleSerif: 'Classic Serif',
    styleMono: 'Bold Mono',
    styleCircleSeal: 'Official Circular Red Seal',
    styleRectSeal: 'Official Rectangular Stamp',
    mainTextLabel: 'Name / Seal Text',
    mainTextPlaceholder: 'e.g. Alex Morgan or PANETOOL OFFICIAL SEAL',
    subTextLabel: 'Bottom / Subtitle Text (Optional)',
    subTextPlaceholder: 'e.g. APPROVED · 2026',
    borderWidthLabel: 'Seal Border Thickness',
    uploadPickBtn: 'Upload PNG / JPG / WebP',
    uploadHint: 'Upload a scanned ink signature or transparent company stamp',
    knockoutToggle: 'Auto White-Background Knockout',
    knockoutThreshold: 'White Knockout Threshold',
    trayEyebrow: 'SAVED ASSETS',
    trayTitle: 'Signature & Stamp Tray',
    insertDateBtn: 'Insert Date Stamp',
    trayEmpty: 'No saved signatures yet. Create one above or click "Insert Date Stamp".',
    trayPlaceHint: 'Click any item to place it on the active PDF page',
    placeAction: 'Place',
    canvasEyebrow: 'INTERACTIVE PLACEMENT CANVAS',
    canvasTitle: 'Page Preview & Drag-to-Sign',
    prevPage: 'Prev',
    nextPage: 'Next',
    pageCounter: (c, t) => `Page ${c} / ${t}`,
    exportBtn: 'Export Signed PDF',
    exportingBtn: 'Embedding Signatures…',
    emptyCanvasTitle: 'No PDF loaded yet',
    emptyCanvasHint:
      'Select a PDF above or click "Generate 2-Page Sample Agreement PDF" to test signing right away.',
    inspectorTitle: 'Selected Mark Controls',
    inspectorNone: 'Click a signature on the page to drag, resize from the corner handle, rotate, or adjust opacity.',
    sizeLabel: 'Width',
    opacityLabel: 'Opacity',
    rotationLabel: 'Rotation',
    resetRotBtn: '0°',
    duplicateBtn: 'Duplicate',
    dupAllPagesBtn: 'Duplicate to All Pages',
    deleteBtn: 'Delete',
    msgSampleLoaded: 'Generated 2-page sample agreement — jumped to Page 2 signature block.',
    msgPdfLoaded: (name, p) => `Loaded "${name}" (${p} ${p === 1 ? 'page' : 'pages'}).`,
    msgAssetSaved: (label) => `Saved "${label}" to your signature tray.`,
    msgPlaced: (label, page) => `Placed "${label}" on Page ${page}. Drag to reposition or resize.`,
    msgDateInserted: (d, p) => `Inserted date stamp "${d}" on Page ${p}.`,
    msgDupAll: (added) =>
      added > 0
        ? `Duplicated selected mark to ${added} other page(s).`
        : 'Only 1 page in this PDF.',
    msgExportDone: (pl, pg, sz) =>
      `Exported signed PDF with ${pl} mark(s) across ${pg} page(s) (${sz}). Download started.`,
    msgFlattenDone: (pg, sz) =>
      `Exported portal-ready flattened PDF (${pg} read-only page(s), ${sz}). Signatures are permanently burned in.`,
    msgScanDone: (pg, sz) =>
      `Exported printerless signed & scanned PDF (${pg} page(s), ${sz}). Ready to email back!`,
    workflowEyebrow: 'PRINTERLESS CONTRACT WORKFLOW',
    workflowTitle: 'Sign Without a Printer — Flatten or Make Look Scanned',
    workflowDesc:
      'Asked by a bank, landlord, or government portal to "flatten" or "print, sign, and scan back"? Finish the entire workflow in 1 click.',
    workflowSteps: ['1. Sign & Stamp', '2. Burn-In / Flatten', '3. Look Scanned'],
    workflowFlattenBtn: 'Export Portal-Ready Flattened PDF',
    workflowFlattenDesc: 'Burns signatures & form layers into static read-only pages (200 DPI)',
    workflowScanColorBtn: '1-Click Sign & Color Scan',
    workflowScanBwBtn: '1-Click Sign & B&W Scan',
    workflowScanDesc: 'Adds realistic tilt, paper grain & flatbed shadow — zero printer needed',
    workflowRelayScanBtn: 'Fine-tune in PDF Look Scanned',
    workflowRelayMetaBtn: 'Strip PDF Metadata',
    workflowProgressFlatten: (c, t) => `Flattening page ${c}/${t}…`,
    workflowProgressScan: (c, t) => `Scanning page ${c}/${t}…`,
    errEmptyDraw: 'Draw a signature on the pad before saving or downloading.',
    errLoadPdfFirst: 'Load a PDF or generate the 2-page sample agreement before placing stamps.',
    errNoPlacements: 'Place at least one signature or stamp onto a page before exporting.',
    errPdfParse: 'Could not read this PDF. Please make sure it is a valid, unencrypted PDF file.',
    errImageLoad: 'Could not decode that image. Please try a PNG, JPG, or WebP file.',
    defaultTypeText: 'Alex Morgan',
    defaultSealSub: 'APPROVED',
    drawAssetLabel: (n) => `Signature #${n}`,
    uploadFallbackLabel: 'Uploaded Stamp',
  },
  'zh-CN': {
    dropTitle: '拖入任意 PDF，进行手写签名与盖电子公章',
    dropSub:
      '支持压感手写签字板、圆形/方形红章生成、扫描件白底一键抠透明与多页拖拽缩放定位。',
    pickPdf: '选择 PDF 文件',
    genSample: '生成 2 页示例合同 PDF',
    statPages: 'PDF 总页数',
    statAssets: '印章库素材',
    statPlacements: '已盖章数',
    statPlacementsSub: (n) => `当前页 ${n} 处`,
    statSize: '源文件体积',
    studioEyebrow: '签名与电子印章工坊',
    studioTitle: '制作手写签名或电子公章',
    tabDraw: '手写签字',
    tabType: '打字 / 制章',
    tabUpload: '上传图片',
    inkColorLabel: '墨水 / 印泥颜色',
    inkBlack: '墨黑',
    inkNavy: '藏蓝',
    inkRed: '朱砂红',
    inkEmerald: '松绿',
    penSizeLabel: '笔触粗细',
    drawHint: '支持鼠标、触控板或触屏流畅书写，随速度自动模拟笔锋',
    undoBtn: '撤销一笔',
    clearBtn: '清空',
    saveToTrayBtn: '存入印章托盘',
    addToTrayBtn: '加入印章托盘',
    downloadPngBtn: '导出透明 PNG',
    styleLabel: '字体 / 印章样式',
    styleScript: '手写连笔体',
    styleSerif: '经典衬线体',
    styleMono: '粗体等宽体',
    styleCircleSeal: '圆形红章（带五角星）',
    styleRectSeal: '方形 / 条形业务章',
    mainTextLabel: '姓名 / 印章主文字',
    mainTextPlaceholder: '例如：张三 或 星辰科技有限公司',
    subTextLabel: '底部副文字 / 印章用途（可选）',
    subTextPlaceholder: '例如：合同专用章 / 已审核',
    borderWidthLabel: '印章边框粗细',
    uploadPickBtn: '上传 PNG / JPG / WebP',
    uploadHint: '上传纸质签名拍照图或透明公章素材',
    knockoutToggle: '自动抠除白色纸底（转透明 PNG）',
    knockoutThreshold: '白底抠除阈值',
    trayEyebrow: '已保存素材',
    trayTitle: '签名与印章托盘',
    insertDateBtn: '一键插入日期章',
    trayEmpty: '托盘暂无签名，请在上方绘制、制作印章，或点击「一键插入日期章」。',
    trayPlaceHint: '点击下方任意印章即可盖到当前 PDF 页面',
    placeAction: '盖章',
    canvasEyebrow: '多页交互定位画布',
    canvasTitle: '页面实时预览与拖拽盖章',
    prevPage: '上一页',
    nextPage: '下一页',
    pageCounter: (c, t) => `第 ${c} / ${t} 页`,
    exportBtn: '导出已签名 PDF',
    exportingBtn: '正在合成 PDF…',
    emptyCanvasTitle: '尚未加载 PDF 文件',
    emptyCanvasHint: '选择 PDF 文件，或点击上方「生成 2 页示例合同 PDF」立即体验多页盖章。',
    inspectorTitle: '当前选中印章参数',
    inspectorNone: '点击页面上的签名或印章，可直接拖拽定位、拖拉右下角手柄缩放，或微调旋转与透明度。',
    sizeLabel: '宽度比例',
    opacityLabel: '不透明度',
    rotationLabel: '旋转角度',
    resetRotBtn: '归零',
    duplicateBtn: '复制一份',
    dupAllPagesBtn: '复制到全部页面',
    deleteBtn: '删除',
    msgSampleLoaded: '已生成 2 页示例合同，并自动跳转至第 2 页签字盖章区。',
    msgPdfLoaded: (name, p) => `已加载「${name}」（共 ${p} 页）。`,
    msgAssetSaved: (label) => `已将「${label}」保存至印章托盘。`,
    msgPlaced: (label, page) => `已将「${label}」放置到第 ${page} 页，可拖拽移动或缩放。`,
    msgDateInserted: (d, p) => `已将日期章「${d}」插入到第 ${p} 页。`,
    msgDupAll: (added) => (added > 0 ? `已将该印章复制到其余 ${added} 个页面。` : '当前 PDF 仅有 1 页。'),
    msgExportDone: (pl, pg, sz) => `已导出签名版 PDF：共 ${pg} 页 ${pl} 处印记（${sz}），开始下载。`,
    msgFlattenDone: (pg, sz) =>
      `已导出防拒收扁平化 PDF（${pg} 页静态只读，${sz}）：签名与表单已彻底合并固化。`,
    msgScanDone: (pg, sz) =>
      `已一键导出「免打印机签字扫描版 PDF」（${pg} 页，${sz}），可直接回传！`,
    workflowEyebrow: '免打印机签合同 WORKFLOW',
    workflowTitle: '一键扁平化防拒收 / 仿真打印扫描回传',
    workflowDesc:
      '银行、房东、税务或政务门户要求「扁平化防篡改」或「打印签字后再扫描回传」？无需打印机，一键串联交付。',
    workflowSteps: ['1. 电子签字盖章', '2. 扁平化固化防拒收', '3. 仿真打印扫描'],
    workflowFlattenBtn: '导出扁平化只读 PDF（防门户拒收）',
    workflowFlattenDesc: '200 DPI 彻底烧录签名、公章与表单层，杜绝网站不显示签名或报错',
    workflowScanColorBtn: '一键签字 + 彩色扫描版',
    workflowScanBwBtn: '一键签字 + 黑白复印版',
    workflowScanDesc: '自动加入轻微纸张倾角、扫描噪点与边缘阴影，保留蓝墨/红章真实感',
    workflowRelayScanBtn: '送入「PDF 扫描做旧」精调参数',
    workflowRelayMetaBtn: '送入「清除 PDF 元数据」',
    workflowProgressFlatten: (c, t) => `正在扁平化第 ${c}/${t} 页…`,
    workflowProgressScan: (c, t) => `正在仿真扫描第 ${c}/${t} 页…`,
    errEmptyDraw: '请先在画板上书写签名，再保存或导出。',
    errLoadPdfFirst: '请先加载 PDF 文件或点击生成示例合同，再进行盖章。',
    errNoPlacements: '请至少在页面上放置 1 个签名或印章后再导出。',
    errPdfParse: '无法解析该 PDF，请确认文件完整且未加密。',
    errImageLoad: '无法读取该图片，请尝试 PNG、JPG 或 WebP 格式。',
    defaultTypeText: '林知夏',
    defaultSealSub: '合同专用章',
    drawAssetLabel: (n) => `手写签名 #${n}`,
    uploadFallbackLabel: '上传印章',
  },
  ja: {
    dropTitle: 'PDF をドロップして手書き署名＆電子印鑑を押印',
    dropSub:
      '速度感応の手書き署名、丸印・角印スタンプ生成、スキャン画像の白背景透過、複数ページへのドラッグ配置に対応します。',
    pickPdf: 'PDF を選択',
    genSample: '2頁サンプル契約書 PDF を生成',
    statPages: '総ページ数',
    statAssets: '保存スタンプ',
    statPlacements: '配置済み印影',
    statPlacementsSub: (n) => `現在ページ ${n} 件`,
    statSize: '元ファイル',
    studioEyebrow: '署名＆電子印鑑スタジオ',
    studioTitle: '署名・電子スタンプを作成',
    tabDraw: '手書き',
    tabType: '文字・印鑑',
    tabUpload: '画像読込',
    inkColorLabel: 'インク / 朱肉カラー',
    inkBlack: '墨黒',
    inkNavy: '濃紺',
    inkRed: '朱色',
    inkEmerald: '深緑',
    penSizeLabel: 'ペンの太さ',
    drawHint: 'マウス・トラックパッド・タッチ操作で滑らかに署名できます',
    undoBtn: '1画戻す',
    clearBtn: '消去',
    saveToTrayBtn: 'トレイへ保存',
    addToTrayBtn: 'トレイへ追加',
    downloadPngBtn: '透過 PNG 保存',
    styleLabel: '書体 / 印鑑スタイル',
    styleScript: '筆記体サイン',
    styleSerif: 'クラシック明朝 / セリフ',
    styleMono: '太字等幅',
    styleCircleSeal: '丸型朱肉スタンプ（社印風）',
    styleRectSeal: '角型・承認スタンプ',
    mainTextLabel: '氏名 / 印影メイン文字',
    mainTextPlaceholder: '例: 山田 太郎 / PANETOOL 承認印',
    subTextLabel: '下部テキスト / 用途（任意）',
    subTextPlaceholder: '例: 承認済 / 契約書用',
    borderWidthLabel: '枠線の太さ',
    uploadPickBtn: 'PNG / JPG / WebP を選択',
    uploadHint: '紙に書いた署名の写真や透過スタンプ画像を読み込みます',
    knockoutToggle: '白背景を自動透過（スキャン署名向け）',
    knockoutThreshold: '白背景除去しきい値',
    trayEyebrow: '保存済みアセット',
    trayTitle: '署名・スタンプトレイ',
    insertDateBtn: '日付印を挿入',
    trayEmpty: '保存済みの署名がありません。上で作成するか「日付印を挿入」を押してください。',
    trayPlaceHint: 'クリックすると現在表示中の PDF ページに配置されます',
    placeAction: '配置',
    canvasEyebrow: 'インタラクティブ配置キャンバス',
    canvasTitle: 'ページプレビュー＆ドラッグ押印',
    prevPage: '前へ',
    nextPage: '次へ',
    pageCounter: (c, t) => `${c} / ${t} ページ`,
    exportBtn: '署名済み PDF を書き出し',
    exportingBtn: 'PDF に押印中…',
    emptyCanvasTitle: 'PDF が読み込まれていません',
    emptyCanvasHint:
      'PDF を読み込むか「2頁サンプル契約書 PDF を生成」ですぐに署名をお試しください。',
    inspectorTitle: '選択中の印影コントロール',
    inspectorNone: 'ページ上の署名をクリックして、ドラッグ移動・右下ハンドル拡大縮小・回転・不透明度を調整できます。',
    sizeLabel: '幅サイズ',
    opacityLabel: '不透明度',
    rotationLabel: '回転角度',
    resetRotBtn: '0°',
    duplicateBtn: '複製',
    dupAllPagesBtn: '全ページへ複製',
    deleteBtn: '削除',
    msgSampleLoaded: '2頁のサンプル契約書を生成し、2ページ目の署名欄を表示しました。',
    msgPdfLoaded: (name, p) => `「${name}」（全 ${p} ページ）を読み込みました。`,
    msgAssetSaved: (label) => `「${label}」をトレイに保存しました。`,
    msgPlaced: (label, page) => `「${label}」を ${page} ページ目に配置しました。ドラッグで調整できます。`,
    msgDateInserted: (d, p) => `日付印「${d}」を ${p} ページ目に挿入しました。`,
    msgDupAll: (added) => (added > 0 ? `他の ${added} ページにも複製しました。` : '1ページのみの PDF です。'),
    msgExportDone: (pl, pg, sz) => `${pg} ページに計 ${pl} 個の印影を埋め込みました（${sz}）。`,
    msgFlattenDone: (pg, sz) =>
      `提出用フラット化 PDF を書き出しました（全 ${pg} ページ読み取り専用・${sz}）。`,
    msgScanDone: (pg, sz) =>
      `プリンタ不要の署名＋スキャン風 PDF を書き出しました（全 ${pg} ページ・${sz}）。`,
    workflowEyebrow: 'プリンタ不要の契約署名ワークフロー',
    workflowTitle: 'フラット化（提出用固定）・スキャン風変換をワンクリック連携',
    workflowDesc:
      '役所・銀行・取引先から「印刷して押印しスキャン返送」や「フォームのフラット化」を求められても、ワンクリックで仕上げられます。',
    workflowSteps: ['1. 署名・押印', '2. フラット化固定', '3. スキャン風仕上げ'],
    workflowFlattenBtn: '提出用フラット化 PDF を書き出し',
    workflowFlattenDesc: '署名・印影・フォームを 200 DPI の静的ページへ焼き付け固定',
    workflowScanColorBtn: 'ワンクリック署名＋カラースキャン',
    workflowScanBwBtn: 'ワンクリック署名＋モノクロコピー風',
    workflowScanDesc: '紙の傾き・ノイズ・影を加えて印刷スキャン済みの見た目に変換',
    workflowRelayScanBtn: 'PDF スキャン風加工ツールで微調整',
    workflowRelayMetaBtn: 'PDF メタデータを削除',
    workflowProgressFlatten: (c, t) => `ページ ${c}/${t} をフラット化中…`,
    workflowProgressScan: (c, t) => `ページ ${c}/${t} をスキャン処理中…`,
    errEmptyDraw: '先に署名パッドに手書きしてから保存・書き出ししてください。',
    errLoadPdfFirst: '先に PDF を読み込むかサンプル契約書を生成してください。',
    errNoPlacements: '書き出す前に少なくとも1つの署名またはスタンプをページへ配置してください。',
    errPdfParse: 'PDF を読み込めませんでした。暗号化されていない有効な PDF かご確認ください。',
    errImageLoad: '画像を読み込めませんでした。PNG / JPG / WebP をお試しください。',
    defaultTypeText: '山田 太郎',
    defaultSealSub: '承認済',
    drawAssetLabel: (n) => `手書き署名 #${n}`,
    uploadFallbackLabel: '読込スタンプ',
  },
}

export function PdfSignatureTool() {
  const copy = useLocalizedCopy(COPY)
  const navigate = useNavigate()
  const [workflowBusyLabel, setWorkflowBusyLabel] = useState<string | null>(null)

  // File & PDF state
  const pdfInputRef = useRef<HTMLInputElement | null>(null)
  const uploadImgInputRef = useRef<HTMLInputElement | null>(null)
  const [fileName, setFileName] = useState('')
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [activePage, setActivePage] = useState(0)
  const [renderedPage, setRenderedPage] = useState<RenderedPage | null>(null)
  const [pageRendering, setPageRendering] = useState(false)
  const pageCacheRef = useRef<Map<number, RenderedPage>>(new Map())
  const renderTokenRef = useRef(0)

  // Studio tabs & Drawing state
  const [studioTab, setStudioTab] = useState<StudioTab>('draw')
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const [drawColor, setDrawColor] = useState('#111827')
  const [penSize, setPenSize] = useState(4)
  const [strokes, setStrokes] = useState<DrawStroke[]>([])
  const activeStrokeRef = useRef<DrawStroke | null>(null)
  const isDrawingRef = useRef(false)

  // Type & Official Seal state
  const [typeStyle, setTypeStyle] = useState<TypeStampStyle>('script')
  const [typeText, setTypeText] = useState('')
  const [typeSubText, setTypeSubText] = useState('')
  const [typeColor, setTypeColor] = useState('#111827')
  const [sealBorderWidth, setSealBorderWidth] = useState(10)
  const [typePreviewUrl, setTypePreviewUrl] = useState<string | null>(null)

  // Upload Stamp state
  const [uploadedImg, setUploadedImg] = useState<HTMLImageElement | null>(null)
  const [uploadedName, setUploadedName] = useState('')
  const [knockoutWhite, setKnockoutWhite] = useState(true)
  const [knockoutThreshold, setKnockoutThreshold] = useState(225)
  const [uploadProcessed, setUploadProcessed] = useState<{
    dataUrl: string
    width: number
    height: number
  } | null>(null)

  // Tray & Placements
  const [assets, setAssets] = useState<StampAsset[]>([])
  const [placements, setPlacements] = useState<PagePlacement[]>([])
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | null>(null)

  // Page stage interactive drag/resize
  const pageStageRef = useRef<HTMLDivElement | null>(null)
  const didDragRef = useRef(false)
  const dragInteractionRef = useRef<
    | {
        mode: 'move'
        placementId: string
        startClientX: number
        startClientY: number
        startCx: number
        startCy: number
        stageW: number
        stageH: number
      }
    | {
        mode: 'resize'
        placementId: string
        centerPxX: number
        centerPxY: number
        startDist: number
        startW: number
      }
    | null
  >(null)

  // UI feedback state
  const [draggingFile, setDraggingFile] = useState(false)
  const dragDepthRef = useRef(0)
  const [standaloneStudio, setStandaloneStudio] = useState(false)
  const [busy, setBusy] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const resolvedTypeText = typeText || copy.defaultTypeText
  const resolvedSealSub =
    typeSubText ||
    (typeStyle === 'circle-seal' || typeStyle === 'rect-seal' ? copy.defaultSealSub : '')

  const inkLabelMap: Record<InkPreset['id'], string> = {
    black: copy.inkBlack,
    navy: copy.inkNavy,
    red: copy.inkRed,
    emerald: copy.inkEmerald,
  }

  // Render active page via pdfjs-dist (SSR-safe dynamic import + cloned Uint8Array)
  const renderPdfPage = useCallback(async (bytes: Uint8Array, pageIdx: number) => {
    const cached = pageCacheRef.current.get(pageIdx)
    if (cached) {
      setRenderedPage(cached)
      return
    }
    const token = ++renderTokenRef.current
    setPageRendering(true)
    try {
      const pdfjsLib = await import('pdfjs-dist')
      const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default

      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) })
      try {
        const pdf = await loadingTask.promise
        const page = await pdf.getPage(pageIdx + 1)
        const vp0 = page.getViewport({ scale: 1 })
        const scale = Math.min(2, 920 / Math.max(1, vp0.width))
        const vp = page.getViewport({ scale })

        const off = document.createElement('canvas')
        off.width = Math.round(vp.width)
        off.height = Math.round(vp.height)
        const ctx = off.getContext('2d')!
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, off.width, off.height)
        await page.render({ canvas: off, canvasContext: ctx, viewport: vp }).promise

        const entry: RenderedPage = {
          dataUrl: off.toDataURL('image/png'),
          widthPt: vp0.width,
          heightPt: vp0.height,
        }
        pageCacheRef.current.set(pageIdx, entry)
        if (renderTokenRef.current === token) {
          setRenderedPage(entry)
        }
      } finally {
        await loadingTask.destroy()
      }
    } catch {
      if (renderTokenRef.current === token) {
        const fallback = document.createElement('canvas')
        fallback.width = 595
        fallback.height = 842
        const ctx = fallback.getContext('2d')!
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, 595, 842)
        const entry: RenderedPage = {
          dataUrl: fallback.toDataURL('image/png'),
          widthPt: 595.28,
          heightPt: 841.89,
        }
        setRenderedPage(entry)
      }
    } finally {
      if (renderTokenRef.current === token) {
        setPageRendering(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!pdfBytes || pageCount <= 0) return
    void renderPdfPage(pdfBytes, activePage)
  }, [pdfBytes, pageCount, activePage, renderPdfPage])

  const loadPdf = async (name: string, bytes: Uint8Array, initialPage = 0, customNotice?: string) => {
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)
    try {
      const { PDFDocument } = await import('pdf-lib')
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
      const count = doc.getPageCount()
      if (count <= 0) {
        setErrorMsg(copy.errPdfParse)
        return
      }
      pageCacheRef.current.clear()
      const safePage = clamp(initialPage, 0, count - 1)
      setFileName(name)
      setPdfBytes(bytes)
      setPageCount(count)
      setActivePage(safePage)
      setPlacements([])
      setSelectedPlacementId(null)
      setRenderedPage(null)
      setStatusMsg(customNotice ?? copy.msgPdfLoaded(name, count))
    } catch {
      setErrorMsg(copy.errPdfParse)
    } finally {
      setBusy(false)
    }
  }

  // Redraw signature pad whenever strokes change
  useEffect(() => {
    const canvas = drawCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    renderStrokesToCanvas(ctx, strokes)
  }, [strokes, studioTab])

  // Update Type & Seal live preview
  useEffect(() => {
    if (studioTab !== 'type') return
    const c = renderTypedStampCanvas({
      style: typeStyle,
      text: resolvedTypeText,
      subText: resolvedSealSub,
      color: typeColor,
      borderWidth: sealBorderWidth,
    })
    const trimmed = trimCanvasToPng(c, 10)
    setTypePreviewUrl(trimmed ? trimmed.dataUrl : null)
  }, [studioTab, typeStyle, resolvedTypeText, resolvedSealSub, typeColor, sealBorderWidth])

  // Update Upload Knockout preview
  useEffect(() => {
    if (!uploadedImg) {
      setUploadProcessed(null)
      return
    }
    setUploadProcessed(processUploadedImageToPng(uploadedImg, knockoutWhite, knockoutThreshold))
  }, [uploadedImg, knockoutWhite, knockoutThreshold])

  // Pointer drawing handlers (velocity-sensitive stroke width)
  const getDrawCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = drawCanvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    }
  }

  const handleDrawPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const canvas = drawCanvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(e.pointerId)
    isDrawingRef.current = true
    const { x, y } = getDrawCanvasPoint(e)
    const baseW = penSize * 2.2
    const pressureFactor = e.pressure > 0 && e.pressure !== 0.5 ? clamp(e.pressure * 1.4, 0.55, 1.45) : 1
    const newStroke: DrawStroke = {
      color: drawColor,
      points: [{ x, y, t: e.timeStamp, width: baseW * pressureFactor }],
    }
    activeStrokeRef.current = newStroke
    const ctx = canvas.getContext('2d')
    if (ctx) {
      renderStrokesToCanvas(ctx, [...strokes, newStroke])
    }
  }

  const handleDrawPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return
    const canvas = drawCanvasRef.current
    if (!canvas) return
    const { x, y } = getDrawCanvasPoint(e)
    const pts = activeStrokeRef.current.points
    const prev = pts[pts.length - 1]
    const dist = Math.hypot(x - prev.x, y - prev.y)
    if (dist < 1.6) return

    const dt = Math.max(1, e.timeStamp - prev.t)
    const velocity = dist / dt // px per ms
    const baseW = penSize * 2.2
    const targetW = clamp(baseW * (1.28 - velocity * 0.28), baseW * 0.42, baseW * 1.3)
    const smoothW = prev.width * 0.65 + targetW * 0.35

    pts.push({ x, y, t: e.timeStamp, width: smoothW })
    const ctx = canvas.getContext('2d')
    if (ctx) {
      renderStrokesToCanvas(ctx, [...strokes, activeStrokeRef.current])
    }
  }

  const finishDrawStroke = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return
    isDrawingRef.current = false
    const finished = activeStrokeRef.current
    activeStrokeRef.current = null
    setStrokes((prev) => [...prev, finished])
  }

  const exportDrawnPng = (): { dataUrl: string; width: number; height: number } | null => {
    if (strokes.length === 0) {
      setErrorMsg(copy.errEmptyDraw)
      return null
    }
    const off = document.createElement('canvas')
    off.width = DRAW_CANVAS_W
    off.height = DRAW_CANVAS_H
    const ctx = off.getContext('2d')!
    renderStrokesToCanvas(ctx, strokes)
    const trimmed = trimCanvasToPng(off, 14)
    if (!trimmed) {
      setErrorMsg(copy.errEmptyDraw)
      return null
    }
    return trimmed
  }

  const handleSaveDrawnToTray = () => {
    setErrorMsg(null)
    const res = exportDrawnPng()
    if (!res) return
    const label = copy.drawAssetLabel(assets.filter((a) => a.kind === 'draw').length + 1)
    const asset: StampAsset = {
      id: makeId('sig'),
      label,
      kind: 'draw',
      pngDataUrl: res.dataUrl,
      width: res.width,
      height: res.height,
      aspectRatio: res.width / Math.max(1, res.height),
    }
    setAssets((prev) => [asset, ...prev])
    setStatusMsg(copy.msgAssetSaved(label))
  }

  const handleDownloadDrawnPng = () => {
    setErrorMsg(null)
    const res = exportDrawnPng()
    if (!res) return
    downloadPngDataUrl(res.dataUrl, 'signature.png')
  }

  const handleSaveTypedToTray = () => {
    setErrorMsg(null)
    const canvas = renderTypedStampCanvas({
      style: typeStyle,
      text: resolvedTypeText,
      subText: resolvedSealSub,
      color: typeColor,
      borderWidth: sealBorderWidth,
    })
    const trimmed = trimCanvasToPng(canvas, 10)
    if (!trimmed) return
    const label = resolvedTypeText.slice(0, 22)
    const asset: StampAsset = {
      id: makeId('stamp'),
      label,
      kind: 'type',
      pngDataUrl: trimmed.dataUrl,
      width: trimmed.width,
      height: trimmed.height,
      aspectRatio: trimmed.width / Math.max(1, trimmed.height),
    }
    setAssets((prev) => [asset, ...prev])
    setStatusMsg(copy.msgAssetSaved(label))
  }

  const handleDownloadTypedPng = () => {
    setErrorMsg(null)
    const canvas = renderTypedStampCanvas({
      style: typeStyle,
      text: resolvedTypeText,
      subText: resolvedSealSub,
      color: typeColor,
      borderWidth: sealBorderWidth,
    })
    const trimmed = trimCanvasToPng(canvas, 10)
    if (!trimmed) return
    const safeName = resolvedTypeText.replace(/[^a-zA-Z0-9\u4e00-\u9fff\u3040-\u30ff-]+/g, '-').slice(0, 24) || 'stamp'
    downloadPngDataUrl(trimmed.dataUrl, `${safeName}.png`)
  }

  const handleUploadImageFile = (file: File) => {
    setErrorMsg(null)
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        setUploadedImg(img)
        setUploadedName(file.name)
      }
      img.onerror = () => {
        setErrorMsg(copy.errImageLoad)
      }
      img.src = String(reader.result)
    }
    reader.onerror = () => setErrorMsg(copy.errImageLoad)
    reader.readAsDataURL(file)
  }

  const handleSaveUploadedToTray = () => {
    if (!uploadProcessed) return
    setErrorMsg(null)
    const label = uploadedName.replace(/\.[^.]+$/, '').slice(0, 22) || copy.uploadFallbackLabel
    const asset: StampAsset = {
      id: makeId('img'),
      label,
      kind: 'upload',
      pngDataUrl: uploadProcessed.dataUrl,
      width: uploadProcessed.width,
      height: uploadProcessed.height,
      aspectRatio: uploadProcessed.width / Math.max(1, uploadProcessed.height),
    }
    setAssets((prev) => [asset, ...prev])
    setStatusMsg(copy.msgAssetSaved(label))
  }

  const placeAssetOnActivePage = (asset: StampAsset, customStatus?: string) => {
    setErrorMsg(null)
    if (!pdfBytes || pageCount <= 0) {
      setErrorMsg(copy.errLoadPdfFirst)
      return
    }
    const existingOnPage = placements.filter((p) => p.pageIndex === activePage).length
    const stagger = (existingOnPage % 5) * 0.035
    const defaultW = asset.aspectRatio <= 1.25 ? 0.2 : asset.kind === 'date' ? 0.19 : 0.28
    const placement: PagePlacement = {
      id: makeId('pl'),
      assetId: asset.id,
      label: asset.label,
      pngDataUrl: asset.pngDataUrl,
      aspectRatio: asset.aspectRatio,
      pageIndex: activePage,
      cx: clamp(0.5 + stagger - 0.04, 0.14, 0.86),
      cy: clamp(0.64 + stagger - 0.04, 0.14, 0.86),
      w: defaultW,
      rotation: 0,
      opacity: 0.96,
    }
    setPlacements((prev) => [...prev, placement])
    setSelectedPlacementId(placement.id)
    setStatusMsg(customStatus ?? copy.msgPlaced(asset.label, activePage + 1))
  }

  const handleInsertDateStamp = () => {
    setErrorMsg(null)
    if (!pdfBytes || pageCount <= 0) {
      setErrorMsg(copy.errLoadPdfFirst)
      return
    }
    const today = getTodayIsoDate()
    const dateAsset = renderDateStampAsset(today, '#1D4ED8')
    if (!dateAsset) return
    setAssets((prev) => {
      const exists = prev.some((a) => a.kind === 'date' && a.label === today)
      return exists ? prev : [dateAsset, ...prev]
    })
    placeAssetOnActivePage(dateAsset, copy.msgDateInserted(today, activePage + 1))
  }

  // Interactive page placement pointer drag / resize
  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragInteractionRef.current
    if (!drag) return
    e.preventDefault()

    if (drag.mode === 'move') {
      if (Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY) > 2) {
        didDragRef.current = true
      }
      const dx = (e.clientX - drag.startClientX) / Math.max(1, drag.stageW)
      const dy = (e.clientY - drag.startClientY) / Math.max(1, drag.stageH)
      const nextCx = clamp(drag.startCx + dx, 0.03, 0.97)
      const nextCy = clamp(drag.startCy + dy, 0.03, 0.97)
      setPlacements((prev) =>
        prev.map((p) => (p.id === drag.placementId ? { ...p, cx: nextCx, cy: nextCy } : p)),
      )
    } else {
      didDragRef.current = true
      const curDist = Math.hypot(e.clientX - drag.centerPxX, e.clientY - drag.centerPxY)
      const ratio = curDist / Math.max(8, drag.startDist)
      const nextW = clamp(drag.startW * ratio, 0.06, 0.88)
      setPlacements((prev) =>
        prev.map((p) => (p.id === drag.placementId ? { ...p, w: nextW } : p)),
      )
    }
  }

  const handleStagePointerUp = () => {
    dragInteractionRef.current = null
  }

  const startMovePlacement = (e: React.PointerEvent<HTMLDivElement>, p: PagePlacement) => {
    e.stopPropagation()
    const stage = pageStageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    stage.setPointerCapture(e.pointerId)
    didDragRef.current = false
    setSelectedPlacementId(p.id)
    dragInteractionRef.current = {
      mode: 'move',
      placementId: p.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCx: p.cx,
      startCy: p.cy,
      stageW: rect.width,
      stageH: rect.height,
    }
  }

  const startResizePlacement = (e: React.PointerEvent<HTMLButtonElement>, p: PagePlacement) => {
    e.stopPropagation()
    const stage = pageStageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    stage.setPointerCapture(e.pointerId)
    didDragRef.current = false
    setSelectedPlacementId(p.id)
    const centerPxX = rect.left + p.cx * rect.width
    const centerPxY = rect.top + p.cy * rect.height
    const startDist = Math.hypot(e.clientX - centerPxX, e.clientY - centerPxY)
    dragInteractionRef.current = {
      mode: 'resize',
      placementId: p.id,
      centerPxX,
      centerPxY,
      startDist,
      startW: p.w,
    }
  }

  const activePagePlacements = useMemo(
    () => placements.filter((p) => p.pageIndex === activePage),
    [placements, activePage],
  )

  const selectedPlacement = useMemo(
    () => placements.find((p) => p.id === selectedPlacementId && p.pageIndex === activePage) ?? null,
    [placements, selectedPlacementId, activePage],
  )

  const placementCountByPage = useMemo(() => {
    const map = new Map<number, number>()
    for (const p of placements) {
      map.set(p.pageIndex, (map.get(p.pageIndex) ?? 0) + 1)
    }
    return map
  }, [placements])

  const updateSelected = (patch: Partial<Pick<PagePlacement, 'w' | 'opacity' | 'rotation'>>) => {
    if (!selectedPlacement) return
    setPlacements((prev) =>
      prev.map((p) => (p.id === selectedPlacement.id ? { ...p, ...patch } : p)),
    )
  }

  const handleDuplicateSelected = () => {
    if (!selectedPlacement) return
    const copyItem: PagePlacement = {
      ...selectedPlacement,
      id: makeId('pl'),
      cx: clamp(selectedPlacement.cx + 0.04, 0.08, 0.92),
      cy: clamp(selectedPlacement.cy + 0.04, 0.08, 0.92),
    }
    setPlacements((prev) => [...prev, copyItem])
    setSelectedPlacementId(copyItem.id)
  }

  const handleDuplicateToAllPages = () => {
    if (!selectedPlacement || pageCount <= 1) {
      setStatusMsg(copy.msgDupAll(0))
      return
    }
    const added: PagePlacement[] = []
    for (let idx = 0; idx < pageCount; idx++) {
      if (idx === selectedPlacement.pageIndex) continue
      added.push({
        ...selectedPlacement,
        id: makeId('pl'),
        pageIndex: idx,
      })
    }
    setPlacements((prev) => [...prev, ...added])
    setStatusMsg(copy.msgDupAll(added.length))
  }

  const handleDeletePlacement = (id: string) => {
    setPlacements((prev) => prev.filter((p) => p.id !== id))
    if (selectedPlacementId === id) {
      setSelectedPlacementId(null)
    }
  }

  // Shared helper: build signed PDF bytes via pdf-lib with accurate Y-flip + rotation math
  const buildSignedPdfBytes = async (): Promise<{
    bytes: Uint8Array
    touchedPages: number
  }> => {
    if (!pdfBytes) {
      throw new Error(copy.errLoadPdfFirst)
    }
    if (placements.length === 0) {
      throw new Error(copy.errNoPlacements)
    }
    const { PDFDocument, degrees } = await import('pdf-lib')
    const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
    const pages = doc.getPages()
    const embeddedCache = new Map<string, Awaited<ReturnType<typeof doc.embedPng>>>()
    const touchedPages = new Set<number>()

    for (const pl of placements) {
      const page = pages[pl.pageIndex]
      if (!page) continue
      let embedded = embeddedCache.get(pl.pngDataUrl)
      if (!embedded) {
        embedded = await doc.embedPng(dataUrlToUint8Array(pl.pngDataUrl))
        embeddedCache.set(pl.pngDataUrl, embedded)
      }

      const box = page.getCropBox()
      const pageRot = ((page.getRotation().angle % 360) + 360) % 360
      const isSwapped = pageRot === 90 || pageRot === 270
      const visW = isSwapped ? box.height : box.width

      let relX: number
      let relY: number
      if (pageRot === 90) {
        relX = pl.cy * box.width
        relY = pl.cx * box.height
      } else if (pageRot === 180) {
        relX = (1 - pl.cx) * box.width
        relY = pl.cy * box.height
      } else if (pageRot === 270) {
        relX = (1 - pl.cy) * box.width
        relY = (1 - pl.cx) * box.height
      } else {
        relX = pl.cx * box.width
        relY = (1 - pl.cy) * box.height
      }

      const centerX = box.x + relX
      const centerY = box.y + relY

      const drawW = pl.w * visW
      const drawH = drawW / Math.max(0.05, pl.aspectRatio)
      const thetaDeg = (((-pl.rotation + pageRot) % 360) + 360) % 360
      const theta = (thetaDeg * Math.PI) / 180

      const dx = (drawW / 2) * Math.cos(theta) - (drawH / 2) * Math.sin(theta)
      const dy = (drawW / 2) * Math.sin(theta) + (drawH / 2) * Math.cos(theta)

      page.drawImage(embedded, {
        x: centerX - dx,
        y: centerY - dy,
        width: drawW,
        height: drawH,
        rotate: degrees(thetaDeg),
        opacity: pl.opacity,
      })
      touchedPages.add(pl.pageIndex)
    }

    const outBytes = await doc.save()
    return { bytes: new Uint8Array(outBytes), touchedPages: touchedPages.size }
  }

  // Export Signed PDF locally via pdf-lib
  const handleExportSignedPdf = async () => {
    setErrorMsg(null)
    setStatusMsg(null)
    if (!pdfBytes) {
      setErrorMsg(copy.errLoadPdfFirst)
      return
    }
    if (placements.length === 0) {
      setErrorMsg(copy.errNoPlacements)
      return
    }
    setBusy(true)
    try {
      const { bytes, touchedPages } = await buildSignedPdfBytes()
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
      const base = fileName.replace(/\.pdf$/i, '') || 'document'
      downloadBlob(blob, `${base}-signed.pdf`)
      setStatusMsg(copy.msgExportDone(placements.length, touchedPages, formatBytes(blob.size)))
    } catch {
      setErrorMsg(copy.errPdfParse)
    } finally {
      setBusy(false)
    }
  }

  // Export Portal-Ready Flattened Signed PDF (burns signatures & form layers into static pages)
  const handleExportFlattenedPdf = async () => {
    setErrorMsg(null)
    setStatusMsg(null)
    if (!pdfBytes) {
      setErrorMsg(copy.errLoadPdfFirst)
      return
    }
    if (placements.length === 0) {
      setErrorMsg(copy.errNoPlacements)
      return
    }
    setBusy(true)
    setWorkflowBusyLabel(copy.workflowProgressFlatten(1, Math.max(1, pageCount)))
    try {
      const { bytes: signedBytes } = await buildSignedPdfBytes()
      const { bytes: flatBytes, pageCount: totalPages } = await flattenPdfToStaticPages(
        signedBytes,
        { dpi: 200, jpegQuality: 0.92 },
        (cur, tot) => setWorkflowBusyLabel(copy.workflowProgressFlatten(cur, tot)),
      )
      const blob = new Blob([new Uint8Array(flatBytes)], { type: 'application/pdf' })
      const base = fileName.replace(/\.pdf$/i, '') || 'document'
      downloadBlob(blob, `${base}-signed-flattened.pdf`)
      setStatusMsg(copy.msgFlattenDone(totalPages, formatBytes(blob.size)))
    } catch {
      setErrorMsg(copy.errPdfParse)
    } finally {
      setBusy(false)
      setWorkflowBusyLabel(null)
    }
  }

  // 1-Click Printerless Sign & Look Scanned PDF
  const handleExportScannedPdf = async (style: 'color-flatbed' | 'office-bw') => {
    setErrorMsg(null)
    setStatusMsg(null)
    if (!pdfBytes) {
      setErrorMsg(copy.errLoadPdfFirst)
      return
    }
    if (placements.length === 0) {
      setErrorMsg(copy.errNoPlacements)
      return
    }
    setBusy(true)
    setWorkflowBusyLabel(copy.workflowProgressScan(1, Math.max(1, pageCount)))
    try {
      const { bytes: signedBytes } = await buildSignedPdfBytes()
      const scanOpts = {
        ...getDefaultScanOptions(),
        preset: style,
        ...SCANNER_PRESETS[style],
        seed: Math.floor(Math.random() * 1e9),
      }
      const { bytes: scannedBytes, pageCount: totalPages } = await buildScannedPdf(
        signedBytes,
        scanOpts,
        (cur, tot) => setWorkflowBusyLabel(copy.workflowProgressScan(cur, tot)),
      )
      const blob = new Blob([new Uint8Array(scannedBytes)], { type: 'application/pdf' })
      const base = fileName.replace(/\.pdf$/i, '') || 'document'
      downloadBlob(blob, `${base}-signed-scanned.pdf`)
      setStatusMsg(copy.msgScanDone(totalPages, formatBytes(blob.size)))
    } catch {
      setErrorMsg(copy.errPdfParse)
    } finally {
      setBusy(false)
      setWorkflowBusyLabel(null)
    }
  }

  // Relay signed (or loaded) PDF directly to PDF Look Scanned or PDF Metadata Cleaner
  const handleRelaySignedPdf = async (targetToolId: 'pdf-look-scanned' | 'pdf-metadata-cleaner') => {
    setErrorMsg(null)
    if (!pdfBytes) {
      void navigate({ to: '/tools/$toolId', params: { toolId: targetToolId } })
      return
    }
    setBusy(true)
    try {
      const bytesToRelay =
        placements.length > 0 ? (await buildSignedPdfBytes()).bytes : pdfBytes
      const copyBuf = new Uint8Array(bytesToRelay.byteLength)
      copyBuf.set(bytesToRelay)
      const base = fileName.replace(/\.pdf$/i, '') || 'document'
      const outName = placements.length > 0 ? `${base}-signed.pdf` : fileName || 'document.pdf'
      const file = new File([copyBuf.buffer], outName, { type: 'application/pdf' })
      stageFileRelay({
        files: [file],
        targetToolId,
        fromToolId: 'pdf-signature',
      })
      void navigate({ to: '/tools/$toolId', params: { toolId: targetToolId } })
    } catch {
      setErrorMsg(copy.errPdfParse)
    } finally {
      setBusy(false)
    }
  }

  const pageAspectRatio = renderedPage
    ? renderedPage.widthPt / Math.max(1, renderedPage.heightPt)
    : 595.28 / 841.89

  useRelayedFiles('pdf-signature', (files) => {
    const f = files.find(
      (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
    )
    if (f) {
      void f.arrayBuffer().then((buf) => loadPdf(f.name, new Uint8Array(buf)))
    }
  })

  const showActiveWorkspace = Boolean(pdfBytes) || standaloneStudio

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="pdf"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDraggingFile(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDraggingFile(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFile(false)
        const f = e.dataTransfer.files[0]
        if (f && (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))) {
          void f.arrayBuffer().then((buf) => loadPdf(f.name, new Uint8Array(buf)))
        }
      }}
    >
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void f.arrayBuffer().then((buf) => loadPdf(f.name, new Uint8Array(buf)))
          e.target.value = ''
        }}
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Stamp className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropTitle}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — PDF Sign & Seal Deck */}
      {!showActiveWorkspace && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Contract Execution Page Preview */}
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Stamp className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  EXECUTION STAGE
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)]">
                  SIGN · FLATTEN · SCAN
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[#23262d] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex h-full w-[78%] flex-col justify-between rounded-[2px] bg-white p-3.5 shadow-lg">
                  <div className="space-y-1.5">
                    <div className="h-2 w-2/3 rounded-sm bg-slate-800" />
                    <div className="h-1.5 w-full rounded-sm bg-slate-300" />
                    <div className="h-1.5 w-5/6 rounded-sm bg-slate-300" />
                  </div>

                  {/* Signature & Official Seal Box */}
                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <div className="flex flex-col justify-end rounded border border-slate-200 bg-slate-50 p-2">
                      <span
                        className="font-serif text-base italic leading-none"
                        style={{ color: drawColor }}
                      >
                        Alex Morgan
                      </span>
                      <div className="mt-1 h-px w-full bg-slate-400" />
                      <span className="mt-0.5 pt-mono text-[8px] text-slate-400">SIGNATURE</span>
                    </div>
                    <div className="flex items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50 p-2">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-full border-2 pt-mono text-[8px] font-extrabold"
                        style={{
                          borderColor: typeColor === '#111827' ? '#DC2626' : typeColor,
                          color: typeColor === '#111827' ? '#DC2626' : typeColor,
                        }}
                      >
                        SEAL
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span className="truncate">{copy.dropTitle}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {copy.pickPdf} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Stamp className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                PDF + SEAL
              </span>
            </div>

            {/* RIGHT CARD — Signature Mode & Ink Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1.5">
                <span className="pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.studioTitle}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'draw', label: copy.tabDraw, Icon: PenTool },
                      { id: 'type', label: copy.tabType, Icon: Type },
                      { id: 'upload', label: copy.tabUpload, Icon: ImageIcon },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setStudioTab(id)}
                      className={`flex cursor-pointer flex-col items-center justify-center gap-1 border px-2 py-2.5 text-center text-xs font-semibold transition-all ${
                        studioTab === id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <ToolField label={copy.inkColorLabel}>
                <div className="flex flex-wrap items-center gap-2">
                  {INK_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      title={inkLabelMap[preset.id]}
                      onClick={() => {
                        setDrawColor(preset.hex)
                        setTypeColor(preset.hex)
                      }}
                      className={`h-7 w-7 cursor-pointer rounded-full border-2 transition-transform ${
                        drawColor.toLowerCase() === preset.hex.toLowerCase()
                          ? 'scale-110 border-[var(--pt-ink)]'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    />
                  ))}
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    className="ml-auto"
                    onClick={() => setStandaloneStudio(true)}
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    <span>PNG Studio →</span>
                  </ToolButton>
                </div>
              </ToolField>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span>{copy.workflowSteps.join(' → ')}</span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Stamp className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              disabled={busy}
              onClick={() => pdfInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.pickPdf}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={busy}
              onClick={() =>
                void createSampleAgreementPdf().then((b) =>
                  loadPdf('sample-agreement.pdf', b, 1, copy.msgSampleLoaded),
                )
              }
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.genSample}</span>
            </ToolButton>
          </div>

          {errorMsg && (
            <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {errorMsg}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Signature Studio & Multi-Page PDF Placement */}
      {showActiveWorkspace && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <Stamp className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[var(--pt-ink)]">
                  {fileName || copy.studioTitle}
                </div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {pdfBytes
                    ? `${formatBytes(pdfBytes.byteLength)} · ${pageCount}p`
                    : copy.emptyCanvasTitle}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => pdfInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.pickPdf}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() =>
                  void createSampleAgreementPdf().then((b) =>
                    loadPdf('sample-agreement.pdf', b, 1, copy.msgSampleLoaded),
                  )
                }
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.genSample}</span>
              </ToolButton>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statPages} value={pageCount} />
            <StatTile label={copy.statAssets} value={assets.length} />
            <StatTile
              label={copy.statPlacements}
              value={placements.length}
              sub={pageCount > 0 ? copy.statPlacementsSub(activePagePlacements.length) : undefined}
            />
            <StatTile
              label={copy.statSize}
              value={pdfBytes ? formatBytes(pdfBytes.byteLength) : '—'}
            />
          </div>

          {/* Main Split Workspace */}
          <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Column: Studio + Saved Tray */}
        <div className="space-y-4 lg:col-span-5">
          <ToolPanel eyebrow={copy.studioEyebrow} title={copy.studioTitle}>
            <div className="space-y-3.5">
              {/* Mode Tabs */}
              <div className="grid grid-cols-3 gap-1.5 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-1">
                {(
                  [
                    { id: 'draw', label: copy.tabDraw, Icon: PenTool },
                    { id: 'type', label: copy.tabType, Icon: Type },
                    { id: 'upload', label: copy.tabUpload, Icon: ImageIcon },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStudioTab(id)}
                    className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-[var(--pt-radius-input)] px-2 py-1.5 text-xs font-semibold transition-colors ${
                      studioTab === id
                        ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* MODE 1: DRAW SIGNATURE */}
              {studioTab === 'draw' && (
                <div className="space-y-3">
                  <div className="relative overflow-hidden rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-white">
                    {/* Subtle visual guide beneath transparent canvas */}
                    <div className="pointer-events-none absolute inset-x-5 bottom-8 border-b border-dashed border-slate-300" />
                    <span className="pointer-events-none absolute bottom-9 left-5 select-none font-serif text-base text-slate-300">
                      ×
                    </span>
                    <canvas
                      ref={drawCanvasRef}
                      width={DRAW_CANVAS_W}
                      height={DRAW_CANVAS_H}
                      onPointerDown={handleDrawPointerDown}
                      onPointerMove={handleDrawPointerMove}
                      onPointerUp={finishDrawStroke}
                      onPointerCancel={finishDrawStroke}
                      className="relative z-10 block h-40 w-full cursor-crosshair touch-none"
                    />
                  </div>
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.drawHint}</p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <ToolField label={copy.inkColorLabel}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {INK_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            title={inkLabelMap[preset.id]}
                            onClick={() => setDrawColor(preset.hex)}
                            className={`h-6 w-6 cursor-pointer rounded-full border-2 transition-transform ${
                              drawColor.toLowerCase() === preset.hex.toLowerCase()
                                ? 'scale-110 border-[var(--pt-ink)]'
                                : 'border-transparent'
                            }`}
                            style={{ backgroundColor: preset.hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={drawColor}
                          onChange={(e) => setDrawColor(e.target.value)}
                          className="h-6 w-7 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                        />
                      </div>
                    </ToolField>

                    <ToolField label={copy.penSizeLabel} hint={`${penSize.toFixed(1)}px`}>
                      <input
                        type="range"
                        min={1.5}
                        max={8}
                        step={0.5}
                        value={penSize}
                        onChange={(e) => setPenSize(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      disabled={strokes.length === 0}
                      onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      {copy.undoBtn}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      disabled={strokes.length === 0}
                      onClick={() => setStrokes([])}
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      {copy.clearBtn}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      disabled={strokes.length === 0}
                      onClick={handleDownloadDrawnPng}
                    >
                      <Download className="h-3.5 w-3.5" />
                      {copy.downloadPngBtn}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="primary"
                      className="ml-auto"
                      disabled={strokes.length === 0}
                      onClick={handleSaveDrawnToTray}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {copy.saveToTrayBtn}
                    </ToolButton>
                  </div>
                </div>
              )}

              {/* MODE 2: TYPE SIGNATURE / OFFICIAL SEAL */}
              {studioTab === 'type' && (
                <div className="space-y-3">
                  <ToolField label={copy.styleLabel}>
                    <ToolSelect
                      value={typeStyle}
                      onChange={(e) => {
                        const next = e.target.value as TypeStampStyle
                        setTypeStyle(next)
                        if ((next === 'circle-seal' || next === 'rect-seal') && typeColor === '#111827') {
                          setTypeColor('#DC2626')
                        }
                      }}
                    >
                      <option value="script">{copy.styleScript}</option>
                      <option value="serif">{copy.styleSerif}</option>
                      <option value="mono">{copy.styleMono}</option>
                      <option value="circle-seal">{copy.styleCircleSeal}</option>
                      <option value="rect-seal">{copy.styleRectSeal}</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.mainTextLabel}>
                    <ToolInput
                      value={typeText}
                      onChange={(e) => setTypeText(e.target.value)}
                      placeholder={copy.mainTextPlaceholder}
                      className="w-full text-xs"
                    />
                  </ToolField>

                  <ToolField label={copy.subTextLabel}>
                    <ToolInput
                      value={typeSubText}
                      onChange={(e) => setTypeSubText(e.target.value)}
                      placeholder={copy.subTextPlaceholder}
                      className="w-full text-xs"
                    />
                  </ToolField>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <ToolField label={copy.inkColorLabel}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {INK_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            title={inkLabelMap[preset.id]}
                            onClick={() => setTypeColor(preset.hex)}
                            className={`h-6 w-6 cursor-pointer rounded-full border-2 transition-transform ${
                              typeColor.toLowerCase() === preset.hex.toLowerCase()
                                ? 'scale-110 border-[var(--pt-ink)]'
                                : 'border-transparent'
                            }`}
                            style={{ backgroundColor: preset.hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={typeColor}
                          onChange={(e) => setTypeColor(e.target.value)}
                          className="h-6 w-7 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                        />
                      </div>
                    </ToolField>

                    {(typeStyle === 'circle-seal' || typeStyle === 'rect-seal') && (
                      <ToolField label={copy.borderWidthLabel} hint={`${sealBorderWidth}px`}>
                        <input
                          type="range"
                          min={4}
                          max={16}
                          step={1}
                          value={sealBorderWidth}
                          onChange={(e) => setSealBorderWidth(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    )}
                  </div>

                  {/* Live Transparent Preview */}
                  <div
                    style={CHECKER_STYLE}
                    className="flex min-h-[124px] items-center justify-center rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] p-3"
                  >
                    {typePreviewUrl && (
                      <img
                        src={typePreviewUrl}
                        alt={resolvedTypeText}
                        className="max-h-28 max-w-full object-contain"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <ToolButton size="sm" variant="secondary" onClick={handleDownloadTypedPng}>
                      <Download className="h-3.5 w-3.5" />
                      {copy.downloadPngBtn}
                    </ToolButton>
                    <ToolButton size="sm" variant="primary" onClick={handleSaveTypedToTray}>
                      <Plus className="h-3.5 w-3.5" />
                      {copy.addToTrayBtn}
                    </ToolButton>
                  </div>
                </div>
              )}

              {/* MODE 3: UPLOAD STAMP / SIGNATURE IMAGE */}
              {studioTab === 'upload' && (
                <div className="space-y-3">
                  <input
                    ref={uploadImgInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handleUploadImageFile(f)
                      e.target.value = ''
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      onClick={() => uploadImgInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {copy.uploadPickBtn}
                    </ToolButton>
                    {uploadedName && <ToolBadge tone="neutral">{uploadedName}</ToolBadge>}
                  </div>
                  <p className="text-xs text-[var(--pt-ink-muted)]">{copy.uploadHint}</p>

                  <ToolToggle
                    checked={knockoutWhite}
                    onChange={setKnockoutWhite}
                    label={copy.knockoutToggle}
                  />

                  {knockoutWhite && (
                    <ToolField label={copy.knockoutThreshold} hint={`${knockoutThreshold}`}>
                      <input
                        type="range"
                        min={150}
                        max={250}
                        step={1}
                        value={knockoutThreshold}
                        onChange={(e) => setKnockoutThreshold(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  )}

                  {uploadProcessed && (
                    <>
                      <div
                        style={CHECKER_STYLE}
                        className="flex min-h-[120px] items-center justify-center rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] p-3"
                      >
                        <img
                          src={uploadProcessed.dataUrl}
                          alt={uploadedName}
                          className="max-h-28 max-w-full object-contain"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <ToolButton
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            downloadPngDataUrl(
                              uploadProcessed.dataUrl,
                              `${uploadedName.replace(/\.[^.]+$/, '') || 'stamp'}-transparent.png`,
                            )
                          }
                        >
                          <Download className="h-3.5 w-3.5" />
                          {copy.downloadPngBtn}
                        </ToolButton>
                        <ToolButton size="sm" variant="primary" onClick={handleSaveUploadedToTray}>
                          <Plus className="h-3.5 w-3.5" />
                          {copy.addToTrayBtn}
                        </ToolButton>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </ToolPanel>

          {/* Saved Signature & Stamp Tray */}
          <ToolPanel
            eyebrow={copy.trayEyebrow}
            title={copy.trayTitle}
            actions={
              <ToolButton size="sm" variant="secondary" onClick={handleInsertDateStamp}>
                <Calendar className="h-3.5 w-3.5" />
                {copy.insertDateBtn}
              </ToolButton>
            }
          >
            {assets.length === 0 ? (
              <div className="rounded-[var(--pt-radius-input)] border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-5 text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.trayEmpty}
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.trayPlaceHint}</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {assets.map((asset) => (
                    <div
                      key={asset.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface)] transition-colors hover:border-[var(--pt-accent)]"
                    >
                      <button
                        type="button"
                        onClick={() => placeAssetOnActivePage(asset)}
                        style={CHECKER_STYLE}
                        className="flex h-20 w-full cursor-pointer items-center justify-center p-2"
                        title={copy.placeAction}
                      >
                        <img
                          src={asset.pngDataUrl}
                          alt={asset.label}
                          className="max-h-full max-w-full object-contain"
                        />
                      </button>
                      <div className="flex items-center justify-between gap-1 border-t border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2 py-1.5">
                        <span className="truncate text-xs font-medium text-[var(--pt-ink)]">
                          {asset.label}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => placeAssetOnActivePage(asset)}
                            title={copy.placeAction}
                            className="cursor-pointer rounded px-1.5 py-0.5 text-[0.75rem] font-semibold text-[var(--pt-accent)] hover:bg-[var(--pt-accent-soft)]"
                          >
                            +{copy.placeAction}
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadPngDataUrl(asset.pngDataUrl, `${asset.label}.png`)}
                            title={copy.downloadPngBtn}
                            className="cursor-pointer rounded p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                          >
                            <Download className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setAssets((prev) => prev.filter((a) => a.id !== asset.id))}
                            title={copy.deleteBtn}
                            className="cursor-pointer rounded p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ToolPanel>
        </div>

        {/* Right Column: Interactive Multi-Page PDF Placement Canvas */}
        <ToolPanel
          className="lg:col-span-7"
          eyebrow={copy.canvasEyebrow}
          title={fileName ? `${copy.canvasTitle} — ${fileName}` : copy.canvasTitle}
          actions={
            <ToolButton
              size="sm"
              variant="primary"
              disabled={busy || !pdfBytes || placements.length === 0}
              onClick={() => void handleExportSignedPdf()}
            >
              <Download className="h-3.5 w-3.5" />
              {busy ? copy.exportingBtn : copy.exportBtn}
            </ToolButton>
          }
        >
          <div className="space-y-3.5">
            {/* Multi-page pagination bar */}
            {pageCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    disabled={activePage <= 0 || pageRendering}
                    onClick={() => {
                      setActivePage((p) => Math.max(0, p - 1))
                      setSelectedPlacementId(null)
                    }}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    {copy.prevPage}
                  </ToolButton>
                  <span className="pt-mono px-2 text-xs font-semibold text-[var(--pt-ink)]">
                    {copy.pageCounter(activePage + 1, pageCount)}
                  </span>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    disabled={activePage >= pageCount - 1 || pageRendering}
                    onClick={() => {
                      setActivePage((p) => Math.min(pageCount - 1, p + 1))
                      setSelectedPlacementId(null)
                    }}
                  >
                    {copy.nextPage}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </ToolButton>
                </div>

                {pageCount <= 12 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {Array.from({ length: pageCount }, (_, i) => {
                      const cnt = placementCountByPage.get(i) ?? 0
                      const isCurrent = i === activePage
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setActivePage(i)
                            setSelectedPlacementId(null)
                          }}
                          className={`pt-mono cursor-pointer rounded border px-2 py-0.5 text-xs font-semibold transition-colors ${
                            isCurrent
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]'
                          }`}
                        >
                          P{i + 1}
                          {cnt > 0 ? ` (${cnt})` : ''}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Interactive PDF Page Stage */}
            {!pdfBytes || !renderedPage ? (
              <div className="flex flex-col items-center justify-center gap-2.5 rounded-[var(--pt-radius-input)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-4 py-20 text-center">
                <FileText className="h-8 w-8 text-[var(--pt-ink-muted)] opacity-60" />
                <div className="text-sm font-semibold text-[var(--pt-ink)]">
                  {copy.emptyCanvasTitle}
                </div>
                <p className="max-w-md text-xs text-[var(--pt-ink-muted)]">
                  {copy.emptyCanvasHint}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-center overflow-hidden rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 sm:p-4">
                <div
                  ref={pageStageRef}
                  onClick={() => {
                    if (didDragRef.current) {
                      didDragRef.current = false
                      return
                    }
                    setSelectedPlacementId(null)
                  }}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  className="relative inline-block max-w-full select-none touch-none rounded bg-white shadow-lg ring-1 ring-black/10"
                >
                  <img
                    src={renderedPage.dataUrl}
                    alt={copy.pageCounter(activePage + 1, pageCount)}
                    draggable={false}
                    className="block max-h-[600px] w-auto max-w-full select-none rounded"
                  />

                  {/* Placed Signatures & Stamps Overlay */}
                  {activePagePlacements.map((pl) => {
                    const isSelected = pl.id === selectedPlacementId
                    const heightPct = (pl.w * pageAspectRatio) / Math.max(0.05, pl.aspectRatio)
                    return (
                      <div
                        key={pl.id}
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedPlacementId(pl.id)
                        }}
                        onPointerDown={(e) => startMovePlacement(e, pl)}
                        style={{
                          left: `${pl.cx * 100}%`,
                          top: `${pl.cy * 100}%`,
                          width: `${pl.w * 100}%`,
                          height: `${heightPct * 100}%`,
                          transform: `translate(-50%, -50%) rotate(${pl.rotation}deg)`,
                          opacity: pl.opacity,
                        }}
                        className={`absolute cursor-move transition-shadow ${
                          isSelected
                            ? 'z-20 ring-2 ring-[var(--pt-accent)] ring-offset-1'
                            : 'z-10 hover:ring-1 hover:ring-dashed hover:ring-[var(--pt-accent)]'
                        }`}
                      >
                        <img
                          src={pl.pngDataUrl}
                          alt={pl.label}
                          draggable={false}
                          className="pointer-events-none h-full w-full select-none object-contain"
                        />

                        {isSelected && (
                          <>
                            {/* Delete quick handle */}
                            <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeletePlacement(pl.id)
                              }}
                              title={copy.deleteBtn}
                              className="absolute -top-3 -right-3 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-[var(--pt-danger)] text-[0.75rem] font-bold text-white shadow"
                            >
                              ×
                            </button>

                            {/* Corner resize handle */}
                            <button
                              type="button"
                              onPointerDown={(e) => startResizePlacement(e, pl)}
                              title={copy.sizeLabel}
                              className="absolute -right-2.5 -bottom-2.5 h-4 w-4 cursor-nwse-resize rounded-sm border-2 border-white bg-[var(--pt-accent)] shadow"
                            />
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Selected Placement Controls */}
            <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
              {!selectedPlacement ? (
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.inspectorNone}</p>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="pt-label">{copy.inspectorTitle}</span>
                      <ToolBadge tone="accent">{selectedPlacement.label}</ToolBadge>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ToolButton size="sm" variant="ghost" onClick={handleDuplicateSelected}>
                        <Copy className="h-3.5 w-3.5" />
                        {copy.duplicateBtn}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="secondary"
                        disabled={pageCount <= 1}
                        onClick={handleDuplicateToAllPages}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        {copy.dupAllPagesBtn}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeletePlacement(selectedPlacement.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                        {copy.deleteBtn}
                      </ToolButton>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <ToolField
                      label={copy.sizeLabel}
                      hint={`${Math.round(selectedPlacement.w * 100)}%`}
                    >
                      <input
                        type="range"
                        min={6}
                        max={85}
                        step={1}
                        value={Math.round(selectedPlacement.w * 100)}
                        onChange={(e) => updateSelected({ w: Number(e.target.value) / 100 })}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField
                      label={copy.opacityLabel}
                      hint={`${Math.round(selectedPlacement.opacity * 100)}%`}
                    >
                      <input
                        type="range"
                        min={15}
                        max={100}
                        step={1}
                        value={Math.round(selectedPlacement.opacity * 100)}
                        onChange={(e) => updateSelected({ opacity: Number(e.target.value) / 100 })}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField
                      label={copy.rotationLabel}
                      hint={`${selectedPlacement.rotation}°`}
                      actions={
                        selectedPlacement.rotation !== 0 ? (
                          <button
                            type="button"
                            onClick={() => updateSelected({ rotation: 0 })}
                            className="inline-flex cursor-pointer items-center gap-0.5 text-xs font-medium text-[var(--pt-accent)] hover:underline"
                          >
                            <RotateCcw className="h-3 w-3" />
                            {copy.resetRotBtn}
                          </button>
                        ) : undefined
                      }
                    >
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={1}
                        value={selectedPlacement.rotation}
                        onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  </div>
                </div>
              )}
            </div>

            {/* Printerless Contract Workflow: Flatten & Make Look Scanned */}
            <div className="space-y-3 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Printer className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span className="pt-label">{copy.workflowEyebrow}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {copy.workflowSteps.map((step, idx) => (
                    <span
                      key={step}
                      className="inline-flex items-center gap-1 pt-mono text-[11px] font-semibold text-[var(--pt-ink-muted)]"
                    >
                      <span className="rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-1.5 py-0.5 text-[var(--pt-ink)]">
                        {step}
                      </span>
                      {idx < copy.workflowSteps.length - 1 && (
                        <ArrowRight className="h-3 w-3 opacity-60" />
                      )}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[var(--pt-ink)]">
                  {copy.workflowTitle}
                </div>
                <p className="mt-0.5 text-xs text-[var(--pt-ink-muted)]">
                  {copy.workflowDesc}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="flex flex-col justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2.5">
                  <p className="text-[11px] leading-relaxed text-[var(--pt-ink-muted)]">
                    {copy.workflowFlattenDesc}
                  </p>
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    disabled={busy || !pdfBytes || placements.length === 0}
                    onClick={() => void handleExportFlattenedPdf()}
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    <span>{workflowBusyLabel ?? copy.workflowFlattenBtn}</span>
                  </ToolButton>
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2.5">
                  <p className="text-[11px] leading-relaxed text-[var(--pt-ink-muted)]">
                    {copy.workflowScanDesc}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <ToolButton
                      size="sm"
                      variant="primary"
                      disabled={busy || !pdfBytes || placements.length === 0}
                      onClick={() => void handleExportScannedPdf('color-flatbed')}
                    >
                      <ScanLine className="h-3.5 w-3.5" />
                      <span className="truncate">{copy.workflowScanColorBtn}</span>
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant="secondary"
                      disabled={busy || !pdfBytes || placements.length === 0}
                      onClick={() => void handleExportScannedPdf('office-bw')}
                    >
                      <ScanLine className="h-3.5 w-3.5" />
                      <span className="truncate">{copy.workflowScanBwBtn}</span>
                    </ToolButton>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--pt-border-subtle)] pt-2.5">
                <ToolButton
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void handleRelaySignedPdf('pdf-look-scanned')}
                >
                  <ScanLine className="h-3.5 w-3.5" />
                  <span>{copy.workflowRelayScanBtn}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void handleRelaySignedPdf('pdf-metadata-cleaner')}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{copy.workflowRelayMetaBtn}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </ToolButton>
              </div>
            </div>

            {statusMsg && (
              <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 px-3 py-2 text-xs text-[var(--pt-ink)]">
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
                {errorMsg}
              </div>
            )}
          </div>
        </ToolPanel>
      </div>
        </>
      )}
    </div>
  )
}
