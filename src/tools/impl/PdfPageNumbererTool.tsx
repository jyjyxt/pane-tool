import {
  Download,
  FileText,
  Sparkles,
  Stamp,
  Upload,
} from 'lucide-react'
import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib'
import type { PDFFont } from '@cantoo/pdf-lib'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/lib/download'
import { useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'
import { PdfRelayBar, createPdfFileFromBytes } from '#/tools/pdf/PdfRelayBar'

type StampPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

type FontChoice = 'Helvetica' | 'TimesRoman' | 'Courier'

const COPY: Record<
  LocaleId,
  {
    eyebrowConfig: string
    titleConfig: string
    eyebrowPreview: string
    titlePreview: string
    dropTitle: string
    dropSub: string
    choosePdf: string
    loadDemoPdf: string
    loadError: string
    stampError: string
    statFile: string
    statPages: string
    statStamped: string
    statSample: string
    templateLabel: string
    templateHint: string
    positionLabel: string
    fontLabel: string
    fontSizeLabel: string
    marginLabel: string
    startPageLabel: string
    startNumLabel: string
    colorLabel: string
    opacityLabel: string
    headerRuleLabel: string
    presetPageOf: string
    presetSlash: string
    presetBates: string
    presetRoman: string
    downloadBtn: string
    processing: string
    posTopLeft: string
    posTopCenter: string
    posTopRight: string
    posBottomLeft: string
    posBottomCenter: string
    posBottomRight: string
    previewNote: string
  }
> = {
  en: {
    eyebrowConfig: 'Numbering & Bates Configuration',
    titleConfig: 'Template, Placement, Typography & Range',
    eyebrowPreview: 'Visual Placement Preview',
    titlePreview: 'Live Page Sheet Preview',
    dropTitle: 'Drop any .pdf file here',
    dropSub: 'Supports custom templates, Bates numbering, margins, and typography via pdf-lib',
    choosePdf: 'Select PDF File',
    loadDemoPdf: 'Generate 4-Page Sample PDF',
    loadError: 'Could not read this PDF. Make sure it is a valid unencrypted PDF file.',
    stampError: 'Could not stamp this PDF. Check the template text and page settings and try again.',
    statFile: 'Loaded PDF',
    statPages: 'Total Pages',
    statStamped: 'Pages to Stamp',
    statSample: 'First Stamp',
    templateLabel: 'Stamp Template',
    templateHint: 'Tokens: {n} number, {n4} 4-digit Bates, {total} total pages, {roman} Roman numeral',
    positionLabel: 'Placement',
    fontLabel: 'Standard PDF Font',
    fontSizeLabel: 'Font Size (pt)',
    marginLabel: 'Edge Margin (pt)',
    startPageLabel: 'Begin on Page # (skip cover = 2)',
    startNumLabel: 'Starting Number',
    colorLabel: 'Ink Color',
    opacityLabel: 'Opacity',
    headerRuleLabel: 'Add thin horizontal rule beside stamp',
    presetPageOf: 'Page 1 of N',
    presetSlash: '1 / N',
    presetBates: 'Bates ID',
    presetRoman: 'Roman (i, ii)',
    downloadBtn: 'Stamp & Download PDF',
    processing: 'Stamping PDF…',
    posTopLeft: 'Top Left',
    posTopCenter: 'Top Center',
    posTopRight: 'Top Right',
    posBottomLeft: 'Bottom Left',
    posBottomCenter: 'Bottom Center',
    posBottomRight: 'Bottom Right',
    previewNote: 'Schematic preview of page placement; output preserves exact original page dimensions.',
  },
  'zh-CN': {
    eyebrowConfig: '编号与样式设置',
    titleConfig: '模板占位符、位置、字体与起始页',
    eyebrowPreview: '版面位置预览',
    titlePreview: '单页实时位置示意',
    dropTitle: '将任意 .pdf 文件拖放到此处',
    dropSub: '基于 pdf-lib 驱动，支持自定义模板、Bates 编号、页边距与字体样式',
    choosePdf: '选择 PDF 文件',
    loadDemoPdf: '生成 4 页测试 PDF',
    loadError: '无法解析该 PDF，请确认文件未损坏且未设置打开密码。',
    stampError: '写入页码失败，请检查模板内容或页面参数后重试。',
    statFile: '当前文档',
    statPages: '总页数',
    statStamped: '加印页数',
    statSample: '首印样例',
    templateLabel: '页码 / Bates 模板',
    templateHint: '支持占位符：{n} 页码、{n4} 四位补零 Bates 编号、{total} 总页数、{roman} 罗马数字',
    positionLabel: '放置位置',
    fontLabel: '标准 PDF 字体',
    fontSizeLabel: '字号 (pt)',
    marginLabel: '页边距 (pt)',
    startPageLabel: '起始加印页（跳过封面填 2）',
    startNumLabel: '起始编号数值',
    colorLabel: '文字颜色',
    opacityLabel: '不透明度',
    headerRuleLabel: '在页码旁绘制细分隔横线',
    presetPageOf: 'Page 1 of N',
    presetSlash: '1 / N',
    presetBates: '法律 Bates 码',
    presetRoman: '罗马数字 (i, ii)',
    downloadBtn: '生成并下载带页码 PDF',
    processing: '正在写入页码…',
    posTopLeft: '页眉左侧',
    posTopCenter: '页眉居中',
    posTopRight: '页眉右侧',
    posBottomLeft: '页脚左侧',
    posBottomCenter: '页脚居中',
    posBottomRight: '页脚右侧',
    previewNote: '此为版面位置示意图；导出时自动适配每一页的真实 PDF 尺寸与方向。',
  },
  ja: {
    eyebrowConfig: '番号・レイアウト設定',
    titleConfig: 'テンプレート・配置・フォント・開始ページ',
    eyebrowPreview: '配置プレビュー',
    titlePreview: 'ページ位置シミュレーション',
    dropTitle: '.pdf ファイルをここにドロップ',
    dropSub: 'pdf-lib によりカスタム書式・Bates 番号・配置・フォントを一括印字',
    choosePdf: 'PDF ファイルを選択',
    loadDemoPdf: '4ページデモ PDF を作成',
    loadError: 'PDF を読み込めませんでした。暗号化されていない有効な PDF かご確認ください。',
    stampError: 'PDF への印字処理に失敗しました。テンプレート文字や設定をご確認のうえ再試行してください。',
    statFile: '読込ファイル',
    statPages: '総ページ数',
    statStamped: '印字対象ページ',
    statSample: '最初の印字例',
    templateLabel: 'スタンプ書式テンプレート',
    templateHint: '変数: {n} 連番, {n4} 4桁Bates番号, {total} 総数, {roman} ローマ数字',
    positionLabel: '配置位置',
    fontLabel: '標準 PDF フォント',
    fontSizeLabel: '文字サイズ (pt)',
    marginLabel: '余白 (pt)',
    startPageLabel: '印字開始ページ（表紙除外=2）',
    startNumLabel: '開始番号',
    colorLabel: '文字色',
    opacityLabel: '不透明度',
    headerRuleLabel: 'スタンプ近くに細い罫線を引く',
    presetPageOf: 'Page 1 of N',
    presetSlash: '1 / N',
    presetBates: 'Bates 番号',
    presetRoman: 'ローマ数字',
    downloadBtn: '番号入り PDF を保存',
    processing: '印字処理中…',
    posTopLeft: '左上',
    posTopCenter: '上中央',
    posTopRight: '右上',
    posBottomLeft: '左下',
    posBottomCenter: '下中央',
    posBottomRight: '右下',
    previewNote: '配置の視覚プレビューです。書き出し時は各ページの実際の寸法に自動対応します。',
  },
}

function toRoman(num: number): string {
  if (num <= 0 || num > 3999) return String(num)
  const pairs: Array<[number, string]> = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ]
  let n = num
  let out = ''
  for (const [val, sym] of pairs) {
    while (n >= val) {
      out += sym
      n -= val
    }
  }
  return out
}

function formatStampText(template: string, n: number, total: number): string {
  return template
    .replaceAll('{n4}', String(n).padStart(4, '0'))
    .replaceAll('{n6}', String(n).padStart(6, '0'))
    .replaceAll('{roman}', toRoman(n))
    .replaceAll('{ROMAN}', toRoman(n).toUpperCase())
    .replaceAll('{n}', String(n))
    .replaceAll('{total}', String(total))
}

function normalizeHexColor(hex: string, fallback = '#334155'): string {
  let clean = hex.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    clean = clean.replace(/(.)/g, '$1$1')
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return fallback
  }
  return `#${clean}`
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = normalizeHexColor(hex).slice(1)
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return [r / 255, g / 255, b / 255]
}

function canEncodeWithPdfFont(font: PDFFont, text: string, size: number): boolean {
  try {
    font.widthOfTextAtSize(text, size)
    return true
  } catch {
    return false
  }
}

async function renderUnicodeStampToPng(
  text: string,
  fontSizePt: number,
  fontChoice: FontChoice,
  colorHex: string,
): Promise<{ pngBytes: Uint8Array; widthPt: number; heightPt: number }> {
  const scale = 4
  const fontPx = fontSizePt * scale
  const fontFamily =
    fontChoice === 'Courier'
      ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
      : fontChoice === 'TimesRoman'
        ? 'Georgia, "Times New Roman", "Songti SC", "Yu Mincho", serif'
        : 'system-ui, -apple-system, "PingFang SC", "Hiragino Sans", "Microsoft YaHei", sans-serif'
  const fontSpec = `500 ${fontPx}px ${fontFamily}`

  const measureCanvas = document.createElement('canvas')
  const mCtx = measureCanvas.getContext('2d')
  if (!mCtx) throw new Error('Canvas 2D context unavailable')
  mCtx.font = fontSpec
  const metrics = mCtx.measureText(text)

  const ascent =
    Number.isFinite(metrics.actualBoundingBoxAscent) && metrics.actualBoundingBoxAscent > 0
      ? metrics.actualBoundingBoxAscent
      : fontPx * 0.85
  const descent =
    Number.isFinite(metrics.actualBoundingBoxDescent) && metrics.actualBoundingBoxDescent > 0
      ? metrics.actualBoundingBoxDescent
      : fontPx * 0.25
  const padX = Math.ceil(scale * 2)
  const padY = Math.ceil(scale * 2)
  const canvasW = Math.max(1, Math.ceil(metrics.width) + padX * 2)
  const canvasH = Math.max(1, Math.ceil(Math.max(ascent + descent, fontPx * 1.15)) + padY * 2)

  const canvas = document.createElement('canvas')
  canvas.width = canvasW
  canvas.height = canvasH
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  ctx.font = fontSpec
  ctx.fillStyle = normalizeHexColor(colorHex)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  const baselineY = padY + Math.max(ascent, (canvasH - padY * 2) * 0.78)
  ctx.fillText(text, padX, baselineY)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Failed to encode Unicode stamp image')
  const ab = await blob.arrayBuffer()
  return {
    pngBytes: new Uint8Array(ab),
    widthPt: canvasW / scale,
    heightPt: canvasH / scale,
  }
}

export function PdfPageNumbererTool() {
  const t = useLocalizedCopy(COPY)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [fileName, setFileName] = useState('')
  const lastOutputRef = useRef<{ bytes: Uint8Array; name: string } | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [template, setTemplate] = useState('Page {n} of {total}')
  const [position, setPosition] = useState<StampPosition>('bottom-right')
  const [fontChoice, setFontChoice] = useState<FontChoice>('Helvetica')
  const [fontSize, setFontSize] = useState(10)
  const [margin, setMargin] = useState(28)
  const [startPage, setStartPage] = useState(1)
  const [startNum, setStartNum] = useState(1)
  const [colorHex, setColorHex] = useState('#334155')
  const [opacity, setOpacity] = useState(0.85)
  const [drawRule, setDrawRule] = useState(false)
  const [dragging, setDragging] = useState(false)
  const dragDepthRef = useRef(0)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const relayScope = useToolRelayScope()
  const relayTargetId = relayScope ? relayScope.toolId : 'pdf-page-numberer'
  const relayEnabled = !pdfBytes && (relayScope ? relayScope.isPrimaryStage : true)

  const loadBytes = useCallback(
    async (bytes: Uint8Array, name: string) => {
      setError('')
      try {
        const doc = await PDFDocument.load(bytes)
        setPdfBytes(bytes)
        setFileName(name)
        setPageCount(doc.getPageCount())
      } catch {
        setError(t.loadError)
      }
    },
    [t.loadError],
  )

  const generateSamplePdf = useCallback(async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    for (let i = 1; i <= 4; i++) {
      const page = doc.addPage([595.28, 841.89]) // A4
      page.drawText(`Sample Document — Section ${i}`, {
        x: 64,
        y: 740,
        size: 18,
        font,
        color: rgb(0.12, 0.14, 0.18),
      })
      page.drawText('Generated locally in PaneTool to preview page numbers and Bates stamps.', {
        x: 64,
        y: 710,
        size: 11,
        font,
        color: rgb(0.42, 0.45, 0.5),
      })
    }
    const bytes = await doc.save()
    await loadBytes(bytes, 'sample-4-pages.pdf')
  }, [loadBytes])

  const stampedPagesCount = useMemo(
    () => Math.max(0, pageCount - Math.max(1, Math.floor(startPage)) + 1),
    [pageCount, startPage],
  )

  const previewSample = useMemo(
    () =>
      formatStampText(
        template,
        Math.max(0, Math.floor(startNum)),
        Math.max(1, stampedPagesCount || 4),
      ),
    [template, startNum, stampedPagesCount],
  )

  const stampAndDownload = async () => {
    if (!pdfBytes) return
    setBusy(true)
    setError('')
    try {
      let doc: PDFDocument
      try {
        doc = await PDFDocument.load(pdfBytes)
      } catch {
        setError(t.loadError)
        return
      }

      const stdFont =
        fontChoice === 'TimesRoman'
          ? StandardFonts.TimesRoman
          : fontChoice === 'Courier'
            ? StandardFonts.Courier
            : StandardFonts.Helvetica
      const font = await doc.embedFont(stdFont)
      const normalizedHex = normalizeHexColor(colorHex)
      const [r, g, b] = hexToRgbTuple(normalizedHex)
      const safeFontSize = Number.isFinite(fontSize) ? Math.min(72, Math.max(6, fontSize)) : 10
      const safeMargin = Number.isFinite(margin) ? Math.min(200, Math.max(0, margin)) : 28
      const safeStartPage = Number.isFinite(startPage) ? Math.max(1, Math.floor(startPage)) : 1
      const safeStartNum = Number.isFinite(startNum) ? Math.max(0, Math.floor(startNum)) : 1
      const safeOpacity = Number.isFinite(opacity) ? Math.min(1, Math.max(0.05, opacity)) : 0.85

      const pages = doc.getPages()
      const firstIdx = Math.max(0, safeStartPage - 1)
      const totalNumbered = Math.max(1, pages.length - firstIdx)

      for (let i = firstIdx; i < pages.length; i++) {
        const page = pages[i]
        const { width, height } = page.getSize()
        const rawAngle = ((Math.round(page.getRotation().angle) % 360) + 360) % 360
        const rot = rawAngle === 90 || rawAngle === 180 || rawAngle === 270 ? rawAngle : 0
        const visW = rot === 90 || rot === 270 ? height : width
        const visH = rot === 90 || rot === 270 ? width : height
        const toPagePoint = (vx: number, vy: number) => {
          if (rot === 90) return { x: width - vy, y: vx }
          if (rot === 180) return { x: width - vx, y: height - vy }
          if (rot === 270) return { x: vy, y: height - vx }
          return { x: vx, y: vy }
        }

        const num = safeStartNum + (i - firstIdx)
        const text = formatStampText(template, num, totalNumbered)
        const isTop = position.startsWith('top')
        let stampHeight = safeFontSize
        let vy = isTop ? visH - safeMargin - safeFontSize : safeMargin

        if (text.length > 0) {
          if (canEncodeWithPdfFont(font, text, safeFontSize)) {
            const textWidth = font.widthOfTextAtSize(text, safeFontSize)
            let vx = safeMargin
            if (position.endsWith('center')) vx = (visW - textWidth) / 2
            else if (position.endsWith('right')) vx = visW - safeMargin - textWidth
            const pt = toPagePoint(vx, vy)
            page.drawText(text, {
              x: pt.x,
              y: pt.y,
              size: safeFontSize,
              font,
              color: rgb(r, g, b),
              opacity: safeOpacity,
              rotate: degrees(rot),
            })
          } else {
            const rendered = await renderUnicodeStampToPng(
              text,
              safeFontSize,
              fontChoice,
              normalizedHex,
            )
            const pngImg = await doc.embedPng(rendered.pngBytes)
            stampHeight = rendered.heightPt
            vy = isTop ? visH - safeMargin - rendered.heightPt : safeMargin
            let vx = safeMargin
            if (position.endsWith('center')) vx = (visW - rendered.widthPt) / 2
            else if (position.endsWith('right')) vx = visW - safeMargin - rendered.widthPt
            const pt = toPagePoint(vx, vy)
            page.drawImage(pngImg, {
              x: pt.x,
              y: pt.y,
              width: rendered.widthPt,
              height: rendered.heightPt,
              opacity: safeOpacity,
              rotate: degrees(rot),
            })
          }
        }

        if (drawRule) {
          const ruleY = isTop ? vy - 6 : vy + stampHeight + 5
          page.drawLine({
            start: toPagePoint(safeMargin, ruleY),
            end: toPagePoint(visW - safeMargin, ruleY),
            thickness: 0.6,
            color: rgb(r, g, b),
            opacity: safeOpacity * 0.45,
          })
        }
      }

      const outBytes = await doc.save()
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      const base = fileName.replace(/\.pdf$/i, '') || 'document'
      const outName = `${base}-numbered.pdf`
      lastOutputRef.current = { bytes: outBytes, name: outName }
      downloadBlob(blob, outName)
    } catch {
      setError(t.stampError)
    } finally {
      setBusy(false)
    }
  }

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const f = files.find(
        (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
      )
      if (f) void f.arrayBuffer().then((ab) => loadBytes(new Uint8Array(ab), f.name))
    },
    { disabled: !relayEnabled },
  )

  const alignPosClass: Record<StampPosition, string> = {
    'top-left': 'top-4 left-4 text-left',
    'top-center': 'top-4 left-1/2 -translate-x-1/2 text-center',
    'top-right': 'top-4 right-4 text-right',
    'bottom-left': 'bottom-4 left-4 text-left',
    'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2 text-center',
    'bottom-right': 'bottom-4 right-4 text-right',
  }

  const miniAlignPosClass: Record<StampPosition, string> = {
    'top-left': 'top-2 left-2.5 text-left',
    'top-center': 'top-2 left-1/2 -translate-x-1/2 text-center',
    'top-right': 'top-2 right-2.5 text-right',
    'bottom-left': 'bottom-2 left-2.5 text-left',
    'bottom-center': 'bottom-2 left-1/2 -translate-x-1/2 text-center',
    'bottom-right': 'bottom-2 right-2.5 text-right',
  }

  const positionOptions: Array<{ id: StampPosition; label: string }> = [
    { id: 'top-left', label: t.posTopLeft },
    { id: 'top-center', label: t.posTopCenter },
    { id: 'top-right', label: t.posTopRight },
    { id: 'bottom-left', label: t.posBottomLeft },
    { id: 'bottom-center', label: t.posBottomCenter },
    { id: 'bottom-right', label: t.posBottomRight },
  ]

  const fontOptions: Array<{ id: FontChoice; label: string }> = [
    { id: 'Helvetica', label: 'Helvetica' },
    { id: 'TimesRoman', label: 'Times' },
    { id: 'Courier', label: 'Courier' },
  ]

  const templatePresets = [
    { tpl: 'Page {n} of {total}', label: t.presetPageOf },
    { tpl: '{n} / {total}', label: t.presetSlash },
    { tpl: 'CONFIDENTIAL-{n4}', label: t.presetBates },
    { tpl: '- {roman} -', label: t.presetRoman },
  ]

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="pdf"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDragging(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDragging(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDragging(false)
        const f = e.dataTransfer.files[0]
        if (f && (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))) {
          void f.arrayBuffer().then((ab) => loadBytes(new Uint8Array(ab), f.name))
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void f.arrayBuffer().then((ab) => loadBytes(new Uint8Array(ab), f.name))
          e.target.value = ''
        }}
      />

      {dragging && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Stamp className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {t.dropTitle}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 1: EMPTY — Page Number & Bates Landing Deck
         ═══════════════════════════════════════════════════════════════ */}
      {!pdfBytes && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Page Sheet Schematic */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileText className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  PAGE NUMBERING PREVIEW
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {position}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="relative h-full w-[58%] overflow-hidden rounded-[2px] border border-[var(--pt-border-strong)] bg-white p-4 shadow-md">
                  <div className="mt-3 space-y-1.5 opacity-25">
                    <div className="h-2 w-3/4 rounded bg-slate-800" />
                    <div className="h-1.5 w-full rounded bg-slate-500" />
                    <div className="h-1.5 w-11/12 rounded bg-slate-500" />
                    <div className="h-1.5 w-5/6 rounded bg-slate-500" />
                    <div className="mt-2 h-1.5 w-2/3 rounded bg-slate-500" />
                    <div className="h-1.5 w-full rounded bg-slate-500" />
                    <div className="h-1.5 w-4/5 rounded bg-slate-500" />
                  </div>

                  {drawRule && (
                    <div
                      className={`absolute right-2.5 left-2.5 h-px ${
                        position.startsWith('top') ? 'top-6' : 'bottom-6'
                      }`}
                      style={{ backgroundColor: colorHex, opacity: opacity * 0.5 }}
                    />
                  )}

                  <div
                    className={`absolute max-w-[85%] truncate font-semibold ${miniAlignPosClass[position]}`}
                    style={{
                      color: colorHex,
                      opacity,
                      fontSize: '9px',
                      fontFamily:
                        fontChoice === 'Courier'
                          ? 'ui-monospace, monospace'
                          : fontChoice === 'TimesRoman'
                            ? 'Georgia, serif'
                            : 'sans-serif',
                    }}
                  >
                    {previewSample}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{t.dropTitle}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {t.choosePdf} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Stamp className="h-4 w-4" />
              </div>
              <span className="max-w-[132px] truncate rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)]">
                {previewSample}
              </span>
            </div>

            {/* RIGHT CARD — Numbering & Placement Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2.5">
                <div className="space-y-1.5">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {t.templateLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {templatePresets.map((p) => (
                      <button
                        key={p.tpl}
                        type="button"
                        onClick={() => setTemplate(p.tpl)}
                        className={`cursor-pointer border px-2 py-1.5 text-left text-xs font-semibold transition-all ${
                          template === p.tpl
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <ToolInput
                    size="sm"
                    value={template}
                    onChange={(e) => setTemplate(e.target.value)}
                    className="w-full pt-mono text-xs"
                  />
                </div>

                {/* 6-Position Placement Keycaps */}
                <div className="space-y-1.5">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {t.positionLabel}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {positionOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPosition(opt.id)}
                        className={`cursor-pointer border px-2 py-1 text-xs font-semibold transition-colors ${
                          position === opt.id
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Choice 3 Keycaps */}
                <div className="grid grid-cols-3 gap-1.5">
                  {fontOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFontChoice(opt.id)}
                      className={`cursor-pointer border px-2 py-1 pt-mono text-xs font-semibold transition-colors ${
                        fontChoice === opt.id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>document-numbered.pdf</span>
                <span>BATES · UNICODE</span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Card */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{t.dropTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{t.dropSub}</p>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              {templatePresets.map((p) => (
                <ToolButton
                  key={p.tpl}
                  size="sm"
                  variant={template === p.tpl ? 'primary' : 'secondary'}
                  onClick={() => setTemplate(p.tpl)}
                >
                  {p.label}
                </ToolButton>
              ))}
            </div>
          </div>

          {/* Primary CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{t.choosePdf}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() => void generateSamplePdf()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{t.loadDemoPdf}</span>
            </ToolButton>
          </div>

          {error && (
            <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 2: ACTIVE — PDF Loaded Numbering Workspace
         ═══════════════════════════════════════════════════════════════ */}
      {pdfBytes && (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[var(--pt-shadow-card)]"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[var(--pt-ink)]">{fileName}</div>
                <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {pageCount}p · {previewSample}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t.choosePdf}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => void generateSamplePdf()}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.loadDemoPdf}</span>
              </ToolButton>
            </div>
          </div>

          {error && (
            <div className="rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label={t.statFile} value={fileName || '—'} />
            <StatTile label={t.statPages} value={pageCount || '—'} />
            <StatTile label={t.statStamped} value={pageCount ? stampedPagesCount : '—'} />
            <StatTile label={t.statSample} value={previewSample} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <ToolPanel
              eyebrow={t.eyebrowConfig}
              title={t.titleConfig}
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={() => void stampAndDownload()}
                  disabled={!pdfBytes || busy}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{busy ? t.processing : t.downloadBtn}</span>
                </ToolButton>
              }
            >
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {templatePresets.map((p) => (
                    <ToolButton
                      key={p.tpl}
                      variant={template === p.tpl ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => setTemplate(p.tpl)}
                    >
                      {p.label}
                    </ToolButton>
                  ))}
                </div>

                <ToolField label={t.templateLabel} hint={t.templateHint}>
                  <ToolInput
                    value={template}
                    onChange={(e) => setTemplate(e.target.value)}
                    className="pt-mono text-xs"
                  />
                </ToolField>

                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={t.positionLabel}>
                    <div className="grid grid-cols-3 gap-1.5">
                      {positionOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPosition(opt.id)}
                          className={`cursor-pointer border px-2 py-1.5 text-xs font-semibold transition-colors ${
                            position === opt.id
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </ToolField>

                  <ToolField label={t.fontLabel}>
                    <div className="grid grid-cols-3 gap-1.5">
                      {fontOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFontChoice(opt.id)}
                          className={`cursor-pointer border px-2 py-1.5 pt-mono text-xs font-semibold transition-colors ${
                            fontChoice === opt.id
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                          }`}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </ToolField>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <ToolField label={t.fontSizeLabel}>
                    <ToolInput
                      type="number"
                      min={6}
                      max={72}
                      value={fontSize}
                      onChange={(e) => {
                        const raw = Number(e.target.value)
                        setFontSize(Number.isFinite(raw) ? Math.min(72, Math.max(6, raw)) : 10)
                      }}
                      className="pt-mono"
                    />
                  </ToolField>
                  <ToolField label={t.marginLabel}>
                    <ToolInput
                      type="number"
                      min={0}
                      max={200}
                      value={margin}
                      onChange={(e) => {
                        const raw = Number(e.target.value)
                        setMargin(
                          e.target.value !== '' && Number.isFinite(raw)
                            ? Math.min(200, Math.max(0, raw))
                            : 28,
                        )
                      }}
                      className="pt-mono"
                    />
                  </ToolField>
                  <ToolField label={t.startPageLabel}>
                    <ToolInput
                      type="number"
                      min={1}
                      max={Math.max(1, pageCount || 999)}
                      step={1}
                      value={startPage}
                      onChange={(e) => {
                        const raw = Number(e.target.value)
                        setStartPage(Number.isFinite(raw) ? Math.max(1, Math.floor(raw)) : 1)
                      }}
                      className="pt-mono"
                    />
                  </ToolField>
                  <ToolField label={t.startNumLabel}>
                    <ToolInput
                      type="number"
                      min={0}
                      step={1}
                      value={startNum}
                      onChange={(e) => {
                        const raw = Number(e.target.value)
                        setStartNum(Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0)
                      }}
                      className="pt-mono"
                    />
                  </ToolField>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={t.colorLabel}>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={normalizeHexColor(colorHex)}
                        onChange={(e) => setColorHex(e.target.value)}
                        className="h-9 w-12 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent"
                      />
                      <ToolInput
                        value={colorHex}
                        onChange={(e) => setColorHex(e.target.value)}
                        className="pt-mono flex-1 text-xs"
                      />
                    </div>
                  </ToolField>

                  <ToolField label={`${t.opacityLabel}: ${Math.round(opacity * 100)}%`}>
                    <ToolInput
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={opacity}
                      onChange={(e) => setOpacity(Number(e.target.value))}
                    />
                  </ToolField>
                </div>

                <ToolToggle checked={drawRule} onChange={setDrawRule} label={t.headerRuleLabel} />
              </div>
            </ToolPanel>

            <ToolPanel
              eyebrow={t.eyebrowPreview}
              title={t.titlePreview}
              actions={
                <ToolBadge tone="neutral">
                  <Stamp className="h-3 w-3" />
                  <span>{position}</span>
                </ToolBadge>
              }
            >
              <div className="flex flex-col items-center gap-3">
                <div className="relative aspect-[1/1.414] w-56 rounded-lg border border-[var(--pt-border-strong)] bg-white p-6 shadow-md">
                  {/* Mock page lines */}
                  <div className="mt-6 space-y-2.5 opacity-25">
                    <div className="h-2.5 w-3/4 rounded bg-slate-800" />
                    <div className="h-2 w-full rounded bg-slate-500" />
                    <div className="h-2 w-11/12 rounded bg-slate-500" />
                    <div className="h-2 w-5/6 rounded bg-slate-500" />
                    <div className="h-2 w-full rounded bg-slate-500" />
                    <div className="mt-4 h-2 w-2/3 rounded bg-slate-500" />
                    <div className="h-2 w-full rounded bg-slate-500" />
                    <div className="h-2 w-4/5 rounded bg-slate-500" />
                  </div>

                  {drawRule && (
                    <div
                      className={`absolute right-4 left-4 h-px ${
                        position.startsWith('top') ? 'top-9' : 'bottom-9'
                      }`}
                      style={{ backgroundColor: colorHex, opacity: opacity * 0.5 }}
                    />
                  )}

                  <div
                    className={`absolute whitespace-nowrap font-medium ${alignPosClass[position]}`}
                    style={{
                      color: colorHex,
                      opacity,
                      fontSize: `${Math.max(8, Math.min(14, fontSize))}px`,
                      fontFamily:
                        fontChoice === 'Courier'
                          ? 'ui-monospace, monospace'
                          : fontChoice === 'TimesRoman'
                            ? 'Georgia, serif'
                            : 'sans-serif',
                    }}
                  >
                    {previewSample}
                  </div>
                </div>
                <p className="flex items-center gap-1.5 text-center text-xs text-[var(--pt-ink-muted)]">
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.previewNote}</span>
                </p>
              </div>
            </ToolPanel>
          </div>

          <PdfRelayBar
            currentToolId="pdf-page-numberer"
            getPdfFile={() => {
              if (lastOutputRef.current) {
                return createPdfFileFromBytes(lastOutputRef.current.bytes, lastOutputRef.current.name)
              }
              return pdfBytes ? createPdfFileFromBytes(pdfBytes, fileName || 'document.pdf') : null
            }}
          />
        </>
      )}
    </div>
  )
}
