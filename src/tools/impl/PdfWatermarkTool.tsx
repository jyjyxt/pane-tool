import { Download, FileText, Image as ImageIcon, Sparkles, Stamp, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedFiles } from '#/tools/omni/payloadRelay'

type WatermarkKind = 'text' | 'image'
type WatermarkLayout = 'tile' | 'center' | 'corners'

const COLOR_PRESETS = ['#DC2626', '#475569', '#0284C7', '#7C3AED', '#0F172A']

function parsePageIndices(expr: string, total: number): number[] {
  const raw = expr.trim().toLowerCase()
  if (!raw || raw === 'all') return Array.from({ length: total }, (_, i) => i)
  if (raw === 'odd') return Array.from({ length: total }, (_, i) => i).filter((i) => i % 2 === 0)
  if (raw === 'even') return Array.from({ length: total }, (_, i) => i).filter((i) => i % 2 === 1)

  const normalized = raw.replace(/\s*-\s*/g, '-')
  const out = new Set<number>()
  for (const tok of normalized.split(/[,，\s]+/).filter(Boolean)) {
    if (tok.includes('-')) {
      const parts = tok.split('-')
      if (parts.length !== 2) continue
      const [aStr, bStr] = parts
      if (aStr === '' && bStr === '') continue
      const a = aStr === '' ? 1 : /^\d+$/.test(aStr) ? Number.parseInt(aStr, 10) : Number.NaN
      const b =
        bStr === '' || bStr === 'end'
          ? total
          : /^\d+$/.test(bStr)
            ? Number.parseInt(bStr, 10)
            : Number.NaN
      if (Number.isFinite(a) && Number.isFinite(b)) {
        const lo = Math.max(1, Math.min(a, b))
        const hi = Math.min(total, Math.max(a, b))
        for (let p = lo; p <= hi; p++) out.add(p - 1)
      }
    } else {
      const p = tok === 'end' ? total : /^\d+$/.test(tok) ? Number.parseInt(tok, 10) : Number.NaN
      if (Number.isFinite(p) && p >= 1 && p <= total) out.add(p - 1)
    }
  }
  return Array.from(out).sort((a, b) => a - b)
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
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

/**
 * Renders an entire watermark layer onto a transparent high-DPI canvas matching the PDF page aspect,
 * ensuring full Unicode / CJK / Emoji fidelity when embedded into PDF via pdf-lib embedPng.
 */
function drawWatermarkOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: {
    kind: WatermarkKind
    text: string
    layout: WatermarkLayout
    color: string
    opacity: number
    angleDeg: number
    fontSizePct: number // relative to page width
    tileGapPct: number
    logoImg: HTMLImageElement | null
  },
) {
  ctx.save()
  ctx.globalAlpha = Math.max(0.05, Math.min(1, opts.opacity))
  const rad = (opts.angleDeg * Math.PI) / 180

  const stampSize = Math.max(14, (opts.fontSizePct / 100) * width)

  const drawSingleStamp = (cx: number, cy: number) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rad)
    if (opts.kind === 'image' && opts.logoImg) {
      const ratio = opts.logoImg.naturalHeight / Math.max(1, opts.logoImg.naturalWidth)
      const drawW = stampSize * 3.2
      const drawH = drawW * ratio
      ctx.drawImage(opts.logoImg, -drawW / 2, -drawH / 2, drawW, drawH)
    } else {
      const label = opts.text.trim() || 'CONFIDENTIAL'
      ctx.font = `700 ${Math.round(stampSize)}px "PingFang SC", "Hiragino Sans", "Microsoft YaHei", "Inter", sans-serif`
      ctx.fillStyle = opts.color
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, 0, 0)
    }
    ctx.restore()
  }

  if (opts.layout === 'center') {
    drawSingleStamp(width / 2, height / 2)
  } else if (opts.layout === 'corners') {
    const padX = width * 0.22
    const padY = height * 0.14
    drawSingleStamp(padX, padY)
    drawSingleStamp(width - padX, padY)
    drawSingleStamp(padX, height - padY)
    drawSingleStamp(width - padX, height - padY)
  } else {
    // Tiled grid
    const stepX = Math.max(stampSize * 2.5, (opts.tileGapPct / 100) * width)
    const stepY = stepX * 0.72
    let row = 0
    for (let y = -stepY * 0.5; y < height + stepY; y += stepY) {
      const offsetX = row % 2 === 1 ? stepX * 0.5 : 0
      for (let x = -stepX * 0.5; x < width + stepX; x += stepX) {
        drawSingleStamp(x + offsetX, y)
      }
      row++
    }
  }

  ctx.restore()
}

async function createSamplePdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const reg = await doc.embedFont(StandardFonts.Helvetica)

  for (let p = 1; p <= 3; p++) {
    const page = doc.addPage([595.28, 841.89])
    const { width, height } = page.getSize()
    page.drawRectangle({ x: 48, y: height - 96, width: width - 96, height: 2, color: rgb(0.2, 0.25, 0.35) })
    page.drawText(`CONFIDENTIAL AGREEMENT — PAGE ${p}`, {
      x: 48,
      y: height - 76,
      size: 18,
      font: bold,
      color: rgb(0.1, 0.12, 0.18),
    })
    for (let line = 0; line < 14; line++) {
      page.drawText(
        `Clause ${p}.${line + 1} — Sample contract text for testing tiled diagonal text or logo watermarks locally in your browser.`,
        {
          x: 48,
          y: height - 135 - line * 42,
          size: 11,
          font: reg,
          color: rgb(0.28, 0.32, 0.38),
          maxWidth: width - 96,
        },
      )
    }
  }
  return doc.save()
}

const COPY: Record<
  LocaleId,
  {
    dropTitle: string
    dropSub: string
    pickPdf: string
    loadDemo: string
    controlsTitle: string
    controlsEyebrow: string
    previewTitle: string
    previewEyebrow: string
    kindLabel: string
    kindText: string
    kindImage: string
    textLabel: string
    logoUpload: string
    layoutLabel: string
    layoutTile: string
    layoutCenter: string
    layoutCorners: string
    colorLabel: string
    opacityLabel: string
    angleLabel: string
    sizeLabel: string
    gapLabel: string
    rangeLabel: string
    rangePlaceholder: string
    applyBtn: string
    applyingBtn: string
    statPages: string
    statTarget: string
    statSize: string
    statMode: string
    doneMsg: (count: number, size: string) => string
    emptyTitle: string
    emptyHint: string
    errPdf: string
  }
> = {
  en: {
    dropTitle: 'Drop a PDF here to add text or logo watermarks locally',
    dropSub: 'Supports full Unicode / CJK text stamps, tiled anti-leak patterns, custom logo PNGs, and zero server uploads',
    pickPdf: 'Choose PDF',
    loadDemo: 'Load 3-Page Sample PDF',
    controlsTitle: 'Watermark Design & Placement',
    controlsEyebrow: 'FULL UNICODE / CJK & PNG LOGO STAMPS',
    previewTitle: 'Live Page 1 Watermark Preview',
    previewEyebrow: 'WYSIWYG REAL-TIME OVERLAY',
    kindLabel: 'Watermark Type',
    kindText: 'Text Stamp (Supports CJK)',
    kindImage: 'Image / Logo Stamp',
    textLabel: 'Watermark Text',
    logoUpload: 'Upload PNG / WebP Logo',
    layoutLabel: 'Placement Layout',
    layoutTile: 'Tiled Grid (Anti-Leak)',
    layoutCenter: 'Single Center Stamp',
    layoutCorners: '4 Corners Stamp',
    colorLabel: 'Text Color',
    opacityLabel: 'Opacity',
    angleLabel: 'Rotation Angle',
    sizeLabel: 'Font / Stamp Scale',
    gapLabel: 'Tile Spacing',
    rangeLabel: 'Target Pages',
    rangePlaceholder: 'all (or 1-2, odd, even)',
    applyBtn: 'Apply Watermark & Download PDF',
    applyingBtn: 'Stamping PDF Pages…',
    statPages: 'Total Pages',
    statTarget: 'Pages to Stamp',
    statSize: 'Source Size',
    statMode: 'Layout',
    doneMsg: (c, s) => `Stamped ${c} page(s) successfully (${s}). Download started.`,
    emptyTitle: 'No PDF loaded yet',
    emptyHint: 'Upload any local PDF or click "Load 3-Page Sample PDF" to preview and stamp watermarks.',
    errPdf: 'Could not read PDF file. Please verify it is a valid, unencrypted PDF.',
  },
  'zh-CN': {
    dropTitle: '拖入 PDF 文件，纯本地添加中文/英文文字或 Logo 水印',
    dropSub: '支持防盗平铺、居中斜印与四角盖章，完美渲染中文与透明 PNG 印章，合同文档绝不上传服务器',
    pickPdf: '选择 PDF 文件',
    loadDemo: '加载 3 页示例合同',
    controlsTitle: '水印样式与排布参数',
    controlsEyebrow: '完美支持中文字体 · 透明 PNG 印章',
    previewTitle: '首页实时水印效果预览',
    previewEyebrow: '所见即所得实时叠加',
    kindLabel: '水印类型',
    kindText: '文字水印（支持中英文/符号）',
    kindImage: '图片 / Logo 印章',
    textLabel: '水印文字内容',
    logoUpload: '上传透明 PNG / WebP 印章',
    layoutLabel: '排布方式',
    layoutTile: '全页斜向平铺（防盗推荐）',
    layoutCenter: '页面正中单水印',
    layoutCorners: '四角分布印记',
    colorLabel: '文字颜色',
    opacityLabel: '透明度',
    angleLabel: '旋转角度',
    sizeLabel: '字号 / 印章缩放',
    gapLabel: '平铺间距密度',
    rangeLabel: '应用页码范围',
    rangePlaceholder: '留空全页，或填 1-2, odd, even',
    applyBtn: '批量添加水印并下载 PDF',
    applyingBtn: '正在本地合成水印…',
    statPages: 'PDF 总页数',
    statTarget: '盖章页数',
    statSize: '源文件体积',
    statMode: '当前排布',
    doneMsg: (c, s) => `已为 ${c} 页添加水印（${s}），开始自动下载。`,
    emptyTitle: '尚未加载 PDF 文件',
    emptyHint: '拖入本地 PDF 或点击「加载 3 页示例合同」即可实时预览并导出水印版 PDF。',
    errPdf: '无法解析 PDF，请确认文件完整且无密码保护。',
  },
  ja: {
    dropTitle: 'PDF をドロップしてローカルでテキスト／ロゴ透かしを追加',
    dropSub: '日本語・中国語テキストや透過 PNG スタンプに対応。タイリング防盗配置もサーバー送信ゼロで完了',
    pickPdf: 'PDF を選択',
    loadDemo: '3頁サンプル PDF を読込',
    controlsTitle: '透かしデザイン＆配置設定',
    controlsEyebrow: '日本語完全対応・PNG ロゴ透かし',
    previewTitle: '1ページ目リアルタイムプレビュー',
    previewEyebrow: 'WYSIWYG オーバーレイ確認',
    kindLabel: '透かし種別',
    kindText: 'テキスト透かし（日本語対応）',
    kindImage: '画像 / ロゴスタンプ',
    textLabel: '透かしテキスト',
    logoUpload: '透過 PNG / WebP ロゴを読込',
    layoutLabel: '配置レイアウト',
    layoutTile: '全面斜めタイリング',
    layoutCenter: '中央1点配置',
    layoutCorners: '四隅スタンプ',
    colorLabel: '文字色',
    opacityLabel: '不透明度',
    angleLabel: '回転角度',
    sizeLabel: 'サイズ倍率',
    gapLabel: 'タイル間隔',
    rangeLabel: '対象ページ範囲',
    rangePlaceholder: '空欄で全頁 (例: 1-2, odd, even)',
    applyBtn: '透かしを適用して PDF 保存',
    applyingBtn: 'PDF に透かしを適用中…',
    statPages: '総ページ数',
    statTarget: '適用ページ',
    statSize: '元サイズ',
    statMode: 'レイアウト',
    doneMsg: (c, s) => `${c} ページへの透かし適用が完了しました（${s}）。`,
    emptyTitle: 'PDF が読み込まれていません',
    emptyHint: 'ローカル PDF を選択するか、「3頁サンプル PDF を読込」でお試しください。',
    errPdf: 'PDF を読み込めませんでした。有効な PDF かご確認ください。',
  },
}

export function PdfWatermarkTool() {
  const copy = useLocalizedCopy(COPY)
  const pdfInputRef = useRef<HTMLInputElement | null>(null)
  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const [fileName, setFileName] = useState('')
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [pageBaseCanvas, setPageBaseCanvas] = useState<HTMLCanvasElement | null>(null)

  const [kind, setKind] = useState<WatermarkKind>('text')
  const [text, setText] = useState('')
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null)
  const [logoName, setLogoName] = useState('')
  const [layout, setLayout] = useState<WatermarkLayout>('tile')
  const [color, setColor] = useState('#DC2626')
  const [opacityPct, setOpacityPct] = useState(22)
  const [angleDeg, setAngleDeg] = useState(-32)
  const [fontSizePct, setFontSizePct] = useState(4.2)
  const [tileGapPct, setTileGapPct] = useState(34)
  const [rangeExpr, setRangeExpr] = useState('')

  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const targetIndices = useMemo(
    () => parsePageIndices(rangeExpr, pageCount),
    [rangeExpr, pageCount],
  )

  const loadPdf = async (name: string, bytes: Uint8Array) => {
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)
    try {
      const { PDFDocument } = await import('pdf-lib')
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
      const count = doc.getPageCount()
      if (count <= 0) {
        setErrorMsg(copy.errPdf)
        return
      }
      setFileName(name)
      setPdfBytes(bytes)
      setPageCount(count)

      // Render Page 1 base canvas via pdfjs-dist
      try {
        const pdfjsLib = await import('pdfjs-dist')
        const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default

        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) })
        const pdf = await loadingTask.promise
        const page = await pdf.getPage(1)
        const vp0 = page.getViewport({ scale: 1 })
        const scale = Math.min(1.5, 640 / Math.max(1, vp0.width))
        const vp = page.getViewport({ scale })
        const off = document.createElement('canvas')
        off.width = Math.round(vp.width)
        off.height = Math.round(vp.height)
        const ctx = off.getContext('2d')!
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, off.width, off.height)
        await page.render({ canvas: off, canvasContext: ctx, viewport: vp }).promise
        setPageBaseCanvas(off)
        await loadingTask.destroy()
      } catch {
        // Fallback blank A4 preview
        const fallback = document.createElement('canvas')
        fallback.width = 595
        fallback.height = 842
        const ctx = fallback.getContext('2d')!
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, 595, 842)
        setPageBaseCanvas(fallback)
      }
    } catch {
      setErrorMsg(copy.errPdf)
    } finally {
      setBusy(false)
    }
  }

  // Redraw live preview whenever watermark settings or base page change
  useEffect(() => {
    const canvas = previewCanvasRef.current
    if (!canvas || !pageBaseCanvas) return
    canvas.width = pageBaseCanvas.width
    canvas.height = pageBaseCanvas.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(pageBaseCanvas, 0, 0)
    drawWatermarkOverlay(ctx, canvas.width, canvas.height, {
      kind,
      text,
      layout,
      color,
      opacity: opacityPct / 100,
      angleDeg,
      fontSizePct,
      tileGapPct,
      logoImg,
    })
  }, [pageBaseCanvas, kind, text, layout, color, opacityPct, angleDeg, fontSizePct, tileGapPct, logoImg])

  const handleLoadLogo = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        setLogoImg(img)
        setLogoName(file.name)
        setKind('image')
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleApplyAndDownload = async () => {
    if (!pdfBytes || targetIndices.length === 0) return
    setBusy(true)
    setStatusMsg(null)
    setErrorMsg(null)
    try {
      const { PDFDocument, degrees } = await import('pdf-lib')
      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
      const pages = doc.getPages()
      const stampCache = new Map<string, Awaited<ReturnType<typeof doc.embedPng>>>()

      for (const idx of targetIndices) {
        const page = pages[idx]
        if (!page) continue
        const { width, height } = page.getSize()
        const rot = (((Math.round(page.getRotation().angle / 90) * 90) % 360) + 360) % 360
        const isSwapped = rot === 90 || rot === 270
        const dispW = isSwapped ? height : width
        const dispH = isSwapped ? width : height
        const key = `${Math.round(dispW)}x${Math.round(dispH)}`
        let embedded = stampCache.get(key)
        if (!embedded) {
          // Render crisp 2x DPI transparent PNG overlay matching the displayed orientation
          const scale = Math.min(2.2, 1400 / Math.max(1, dispW, dispH))
          const ov = document.createElement('canvas')
          ov.width = Math.max(1, Math.round(dispW * scale))
          ov.height = Math.max(1, Math.round(dispH * scale))
          const ctx = ov.getContext('2d')!
          drawWatermarkOverlay(ctx, ov.width, ov.height, {
            kind,
            text,
            layout,
            color,
            opacity: opacityPct / 100,
            angleDeg,
            fontSizePct,
            tileGapPct,
            logoImg,
          })
          const pngBlob = await new Promise<Blob>((resolve) =>
            ov.toBlob((b) => resolve(b!), 'image/png'),
          )
          embedded = await doc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()))
          stampCache.set(key, embedded)
        }
        if (rot === 90) {
          page.drawImage(embedded, {
            x: width,
            y: 0,
            width: dispW,
            height: dispH,
            rotate: degrees(90),
          })
        } else if (rot === 180) {
          page.drawImage(embedded, {
            x: width,
            y: height,
            width: dispW,
            height: dispH,
            rotate: degrees(180),
          })
        } else if (rot === 270) {
          page.drawImage(embedded, {
            x: 0,
            y: height,
            width: dispW,
            height: dispH,
            rotate: degrees(270),
          })
        } else {
          page.drawImage(embedded, { x: 0, y: 0, width: dispW, height: dispH })
        }
      }

      const outBytes = await doc.save()
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' })
      const base = fileName.replace(/\.pdf$/i, '') || 'document'
      downloadBlob(blob, `${base}-watermarked.pdf`)
      setStatusMsg(copy.doneMsg(targetIndices.length, formatBytes(blob.size)))
    } catch {
      setErrorMsg(copy.errPdf)
    } finally {
      setBusy(false)
    }
  }

  useRelayedFiles('pdf-watermark', (files) => {
    const f = files.find(
      (item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'),
    )
    if (f) {
      void f.arrayBuffer().then((buf) => loadPdf(f.name, new Uint8Array(buf)))
    }
  })

  return (
    <div className="space-y-4">
      <ToolPanel>
        <div
          data-pt-dropzone="pdf"
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const f = e.dataTransfer.files[0]
            if (f && (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))) {
              void f.arrayBuffer().then((buf) => loadPdf(f.name, new Uint8Array(buf)))
            }
          }}
          className={`flex flex-col items-center justify-center gap-3 rounded-[var(--pt-radius-card)] border-2 border-dashed px-4 py-6 text-center transition-colors ${
            dragging
              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
              : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
          }`}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)]">
            <Stamp className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[var(--pt-ink)]">{copy.dropTitle}</div>
            <p className="max-w-xl text-xs text-[var(--pt-ink-muted)]">{copy.dropSub}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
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
            <ToolButton variant="primary" disabled={busy} onClick={() => pdfInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {copy.pickPdf}
            </ToolButton>
            <ToolButton
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void createSamplePdf().then((b) => loadPdf('sample-contract.pdf', b))
              }
            >
              <Sparkles className="h-3.5 w-3.5" />
              {copy.loadDemo}
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statPages} value={pageCount} />
        <StatTile label={copy.statTarget} value={targetIndices.length} />
        <StatTile label={copy.statSize} value={pdfBytes ? formatBytes(pdfBytes.byteLength) : '—'} />
        <StatTile label={copy.statMode} value={layout.toUpperCase()} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          className="lg:col-span-5"
          eyebrow={copy.controlsEyebrow}
          title={copy.controlsTitle}
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.kindLabel}>
                <ToolSelect value={kind} onChange={(e) => setKind(e.target.value as WatermarkKind)}>
                  <option value="text">{copy.kindText}</option>
                  <option value="image">{copy.kindImage}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.layoutLabel}>
                <ToolSelect
                  value={layout}
                  onChange={(e) => setLayout(e.target.value as WatermarkLayout)}
                >
                  <option value="tile">{copy.layoutTile}</option>
                  <option value="center">{copy.layoutCenter}</option>
                  <option value="corners">{copy.layoutCorners}</option>
                </ToolSelect>
              </ToolField>
            </div>

            {kind === 'text' ? (
              <>
                <ToolField label={copy.textLabel}>
                  <ToolInput
                    value={text}
                    placeholder="CONFIDENTIAL"
                    onChange={(e) => setText(e.target.value)}
                    className="w-full text-xs"
                  />
                </ToolField>

                <ToolField label={copy.colorLabel}>
                  <div className="flex flex-wrap items-center gap-2">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`h-6 w-6 cursor-pointer rounded-full border-2 ${
                          color.toLowerCase() === c.toLowerCase()
                            ? 'border-[var(--pt-ink)] scale-110'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="h-6 w-7 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                    />
                  </div>
                </ToolField>
              </>
            ) : (
              <ToolField label={copy.logoUpload}>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/webp,image/svg+xml,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleLoadLogo(f)
                    e.target.value = ''
                  }}
                />
                <div className="flex items-center gap-2">
                  <ToolButton
                    size="sm"
                    variant="secondary"
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    {copy.logoUpload}
                  </ToolButton>
                  {logoName && <ToolBadge tone="neutral">{logoName}</ToolBadge>}
                </div>
              </ToolField>
            )}

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.opacityLabel} hint={`${opacityPct}%`}>
                <input
                  type="range"
                  min={5}
                  max={85}
                  value={opacityPct}
                  onChange={(e) => setOpacityPct(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.angleLabel} hint={`${angleDeg}°`}>
                <input
                  type="range"
                  min={-60}
                  max={60}
                  value={angleDeg}
                  onChange={(e) => setAngleDeg(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.sizeLabel} hint={`${fontSizePct.toFixed(1)}%`}>
                <input
                  type="range"
                  min={2}
                  max={10}
                  step={0.2}
                  value={fontSizePct}
                  onChange={(e) => setFontSizePct(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              {layout === 'tile' && (
                <ToolField label={copy.gapLabel} hint={`${tileGapPct}%`}>
                  <input
                    type="range"
                    min={18}
                    max={60}
                    step={2}
                    value={tileGapPct}
                    onChange={(e) => setTileGapPct(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
              )}
            </div>

            <ToolField label={copy.rangeLabel}>
              <ToolInput
                value={rangeExpr}
                onChange={(e) => setRangeExpr(e.target.value)}
                placeholder={copy.rangePlaceholder}
                className="w-full pt-mono text-xs"
              />
            </ToolField>

            <ToolButton
              variant="primary"
              className="w-full"
              disabled={busy || !pdfBytes || targetIndices.length === 0}
              onClick={() => void handleApplyAndDownload()}
            >
              <Download className="h-4 w-4" />
              {busy ? copy.applyingBtn : copy.applyBtn}
            </ToolButton>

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

        <ToolPanel
          className="lg:col-span-7"
          eyebrow={copy.previewEyebrow}
          title={fileName ? `${copy.previewTitle} — ${fileName}` : copy.previewTitle}
        >
          {!pageBaseCanvas ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-4 py-16 text-center">
              <FileText className="h-8 w-8 text-[var(--pt-ink-muted)] opacity-60" />
              <div className="text-sm font-semibold text-[var(--pt-ink)]">{copy.emptyTitle}</div>
              <p className="max-w-md text-xs text-[var(--pt-ink-muted)]">{copy.emptyHint}</p>
            </div>
          ) : (
            <div className="flex items-center justify-center rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4">
              <canvas
                ref={previewCanvasRef}
                className="max-h-[540px] w-auto max-w-full rounded bg-white shadow-lg ring-1 ring-black/10"
              />
            </div>
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
