import { ArrowDown, ArrowUp, Download, FileText, Package, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageFormatPicker } from '#/tools/image/ImageFormatPicker'
import {
  FORMAT_META,
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type PdfTab = 'img2pdf' | 'pdf2img'
type PageSizeMode = 'fit' | 'a4' | 'letter'
type PageOrient = 'auto' | 'portrait' | 'landscape'
type ImgOutFmt = 'image/png' | 'image/jpeg' | 'image/webp'

interface QueuedImg {
  id: string
  image: LoadedImage
}

interface RenderedPage {
  pageNumber: number
  width: number
  height: number
  blob: Blob
  url: string
  filename: string
}

interface PdfCopy {
  tabImg2Pdf: string
  tabPdf2Img: string
  dropImagesTitle: string
  dropImagesSub: string
  pageSizeLabel: string
  sizeFit: string
  sizeA4: string
  sizeLetter: string
  orientationLabel: string
  orientAuto: string
  orientPortrait: string
  orientLandscape: string
  marginLabel: (pt: number) => string
  exportPdf: string
  generating: string
  clearAll: string
  queuedTitle: (n: number) => string
  // PDF to images
  dropPdfTitle: string
  dropPdfSub: string
  choosePdf: string
  scaleLabel: string
  formatLabel: string
  renderingPdf: (cur: number, total: number) => string
  downloadZip: (n: number) => string
  pdfError: string
}

const COPY: Record<LocaleId, PdfCopy> = {
  en: {
    tabImg2Pdf: 'Images → PDF',
    tabPdf2Img: 'PDF → Images',
    dropImagesTitle: 'Drop one or more images to merge into a single PDF document',
    dropImagesSub: 'Supports PNG, JPEG, WebP — reorder pages, set A4/Letter/Fit size locally',
    pageSizeLabel: 'Page Size',
    sizeFit: 'Fit to Each Image',
    sizeA4: 'A4 (210 × 297 mm)',
    sizeLetter: 'US Letter (8.5 × 11 in)',
    orientationLabel: 'Orientation',
    orientAuto: 'Auto per Image',
    orientPortrait: 'Portrait',
    orientLandscape: 'Landscape',
    marginLabel: (pt) => `Page Margin (${pt} pt)`,
    exportPdf: 'Build & Download PDF',
    generating: 'Generating PDF…',
    clearAll: 'Clear',
    queuedTitle: (n) => `${n} Page(s) Queued`,
    dropPdfTitle: 'Drop a PDF file here or click to convert every page into images',
    dropPdfSub: '100% local browser rendering via PDF.js — zero uploads',
    choosePdf: 'Choose PDF File',
    scaleLabel: 'Render Resolution (DPI Scale)',
    formatLabel: 'Image Format',
    renderingPdf: (cur, tot) => `Rendering page ${cur} / ${tot}…`,
    downloadZip: (n) => `Download All ${n} Pages (ZIP)`,
    pdfError: 'Unable to parse or render this PDF file.',
  },
  'zh-CN': {
    tabImg2Pdf: '多图合并转 PDF',
    tabPdf2Img: 'PDF 逐页转图片',
    dropImagesTitle: '拖入多张图片，合并生成单份高清 PDF 文档',
    dropImagesSub: '支持自由调整页序、A4/Letter/自适应原图尺寸与页边距，零上传',
    pageSizeLabel: '纸张尺寸',
    sizeFit: '自适应每张图片尺寸',
    sizeA4: '标准 A4（210 × 297 mm）',
    sizeLetter: '美标 Letter（8.5 × 11 in）',
    orientationLabel: '页面方向',
    orientAuto: '按图片横竖自动匹配',
    orientPortrait: '统一竖向（Portrait）',
    orientLandscape: '统一横向（Landscape）',
    marginLabel: (pt) => `页边距（${pt} pt）`,
    exportPdf: '合成并下载 PDF',
    generating: '正在生成 PDF…',
    clearAll: '清空',
    queuedTitle: (n) => `已添加 ${n} 页图片`,
    dropPdfTitle: '拖入或选择本地 PDF 文件，逐页渲染导出高清图片',
    dropPdfSub: '基于 PDF.js 纯浏览器本地渲染，适合合同、PPT、扫描件转图',
    choosePdf: '选择 PDF 文件',
    scaleLabel: '渲染清晰度（缩放倍率）',
    formatLabel: '导出图片格式',
    renderingPdf: (cur, tot) => `正在渲染第 ${cur} / ${tot} 页…`,
    downloadZip: (n) => `打包下载全部 ${n} 页 (ZIP)`,
    pdfError: '无法解析或渲染该 PDF 文件（请确认未加密且格式有效）。',
  },
  ja: {
    tabImg2Pdf: '画像 → PDF結合',
    tabPdf2Img: 'PDF → 画像書き出し',
    dropImagesTitle: '複数画像をドロップして1つのPDFに結合',
    dropImagesSub: '順番変更・A4/Letter/画像サイズ合わせ・余白設定に対応',
    pageSizeLabel: '用紙サイズ',
    sizeFit: '各画像サイズに合わせる',
    sizeA4: 'A4 (210 × 297 mm)',
    sizeLetter: 'Letter (8.5 × 11 in)',
    orientationLabel: '用紙の向き',
    orientAuto: '画像に合わせて自動',
    orientPortrait: '縦向き',
    orientLandscape: '横向き',
    marginLabel: (pt) => `余白（${pt} pt）`,
    exportPdf: 'PDFを作成して保存',
    generating: 'PDF作成中…',
    clearAll: 'クリア',
    queuedTitle: (n) => `${n} ページ待機中`,
    dropPdfTitle: 'PDFファイルをドロップまたは選択して全ページを画像化',
    dropPdfSub: 'PDF.js による100%ブラウザ内ローカル処理',
    choosePdf: 'PDFファイルを選択',
    scaleLabel: 'レンダリング倍率',
    formatLabel: '画像形式',
    renderingPdf: (cur, tot) => `${cur} / ${tot} ページを描画中…`,
    downloadZip: (n) => `全 ${n} ページをZIP保存`,
    pdfError: 'PDFの読み込みまたは変換に失敗しました。',
  },
}

export function ImagePdfTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<PdfTab>('img2pdf')

  // Images -> PDF state
  const [queue, setQueue] = useState<QueuedImg[]>([])
  const [pageSize, setPageSize] = useState<PageSizeMode>('a4')
  const [orientation, setOrientation] = useState<PageOrient>('auto')
  const [margin, setMargin] = useState(24)
  const [buildingPdf, setBuildingPdf] = useState(false)

  // PDF -> Images state
  const [pdfScale, setPdfScale] = useState(2)
  const [imgFormat, setImgFormat] = useState<ImgOutFmt>('image/png')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pages, setPages] = useState<RenderedPage[]>([])
  const [renderStatus, setRenderStatus] = useState<string | null>(null)
  const [pdfError, setPdfError] = useState<string | null>(null)
  const pdfInputRef = useRef<HTMLInputElement>(null)
  const queueRef = useRef<QueuedImg[]>([])
  const pagesRef = useRef<RenderedPage[]>([])
  const renderRunIdRef = useRef(0)
  const copyRef = useRef(copy)

  queueRef.current = queue
  pagesRef.current = pages
  copyRef.current = copy
  const pdfName = pdfFile?.name ?? ''

  useEffect(() => {
    return () => {
      renderRunIdRef.current += 1
      queueRef.current.forEach((q) => revokeLoadedImage(q.image))
      pagesRef.current.forEach((p) => URL.revokeObjectURL(p.url))
    }
  }, [])

  const handleImageFiles = useCallback(async (files: File[]) => {
    const added: QueuedImg[] = []
    for (const f of files) {
      try {
        const img = await loadImageFromFile(f)
        added.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, image: img })
      } catch {
        // skip
      }
    }
    if (added.length > 0) setQueue((prev) => [...prev, ...added])
  }, [])

  const handleBuildPdf = async () => {
    if (queue.length === 0) return
    setBuildingPdf(true)
    try {
      const { PDFDocument } = await import('pdf-lib')
      const pdfDoc = await PDFDocument.create()

      for (const item of queue) {
        const img = item.image
        // Normalize via canvas to JPEG or PNG so WebP/AVIF/SVG all embed seamlessly
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const ctx = c.getContext('2d')
        if (!ctx) continue
        ctx.drawImage(img.element, 0, 0)

        const isJpeg = img.type === 'image/jpeg'
        const blob = await canvasToBlob(c, isJpeg ? 'image/jpeg' : 'image/png', 0.92)
        const bytes = new Uint8Array(await blob.arrayBuffer())
        const embedded = isJpeg ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes)

        let pw = img.width
        let ph = img.height
        if (pageSize !== 'fit') {
          const baseW = pageSize === 'a4' ? 595.28 : 612
          const baseH = pageSize === 'a4' ? 841.89 : 792
          const isLandscape =
            orientation === 'landscape' ||
            (orientation === 'auto' && img.width > img.height)
          pw = isLandscape ? baseH : baseW
          ph = isLandscape ? baseW : baseH
        }

        const page = pdfDoc.addPage([pw, ph])
        const m = pageSize === 'fit' ? 0 : margin
        const availW = Math.max(10, pw - m * 2)
        const availH = Math.max(10, ph - m * 2)
        const scale = Math.min(availW / img.width, availH / img.height)
        const dw = img.width * scale
        const dh = img.height * scale
        page.drawImage(embedded, {
          x: (pw - dw) / 2,
          y: (ph - dh) / 2,
          width: dw,
          height: dh,
        })
      }

      const pdfBytes = await pdfDoc.save()
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' })
      downloadBlob(blob, `panetool-images-${queue.length}p.pdf`)
    } finally {
      setBuildingPdf(false)
    }
  }

  useEffect(() => {
    if (!pdfFile) return

    const runId = ++renderRunIdRef.current
    const activeFile = pdfFile
    const activeScale = pdfScale
    const activeFormat = imgFormat

    setPdfError(null)
    setPages((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.url))
      return []
    })

    let cancelled = false
    const renderPdf = async () => {
      const rendered: RenderedPage[] = []
      let loadingTask: { destroy?: () => Promise<void> } | null = null
      let pdf: { cleanup?: () => Promise<void>; destroy?: () => Promise<void> } | null = null

      try {
        const pdfjsLib = await import('pdfjs-dist')
        const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
        if (cancelled || renderRunIdRef.current !== runId) return
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default

        const data = new Uint8Array(await activeFile.arrayBuffer())
        if (cancelled || renderRunIdRef.current !== runId) return

        const task = pdfjsLib.getDocument({ data })
        loadingTask = task
        const doc = await task.promise
        pdf = doc

        if (cancelled || renderRunIdRef.current !== runId) return

        const total = doc.numPages
        const base = activeFile.name.replace(/\.pdf$/i, '') || 'document'

        for (let p = 1; p <= total; p++) {
          if (cancelled || renderRunIdRef.current !== runId) break
          setRenderStatus(copyRef.current.renderingPdf(p, total))
          const page = await doc.getPage(p)
          if (cancelled || renderRunIdRef.current !== runId) break
          const viewport = page.getViewport({ scale: activeScale })
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(viewport.width))
          canvas.height = Math.max(1, Math.round(viewport.height))
          const ctx = canvas.getContext('2d')
          if (!ctx) continue
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          await page.render({ canvas, canvasContext: ctx, viewport }).promise
          if (cancelled || renderRunIdRef.current !== runId) break
          const blob = await canvasToBlob(canvas, activeFormat, 0.92)
          if (cancelled || renderRunIdRef.current !== runId) break
          const actualFmt: ImgOutFmt =
            blob.type === 'image/png' || blob.type === 'image/jpeg' || blob.type === 'image/webp'
              ? blob.type
              : activeFormat
          const ext = FORMAT_META[actualFmt].ext
          rendered.push({
            pageNumber: p,
            width: canvas.width,
            height: canvas.height,
            blob,
            url: URL.createObjectURL(blob),
            filename: `${base}_page_${String(p).padStart(2, '0')}.${ext}`,
          })
        }

        if (cancelled || renderRunIdRef.current !== runId) {
          rendered.forEach((r) => URL.revokeObjectURL(r.url))
          return
        }

        setPages((prev) => {
          prev.forEach((p) => URL.revokeObjectURL(p.url))
          return rendered
        })
      } catch {
        rendered.forEach((r) => URL.revokeObjectURL(r.url))
        if (!cancelled && renderRunIdRef.current === runId) {
          setPdfError(copyRef.current.pdfError)
        }
      } finally {
        try {
          if (pdf?.destroy) {
            await pdf.destroy()
          } else {
            await pdf?.cleanup?.()
            await loadingTask?.destroy?.()
          }
        } catch {
          // ignore cleanup errors
        }
        if (!cancelled && renderRunIdRef.current === runId) {
          setRenderStatus(null)
        }
      }
    }

    void renderPdf()

    return () => {
      cancelled = true
      if (renderRunIdRef.current === runId) {
        renderRunIdRef.current += 1
      }
    }
  }, [pdfFile, pdfScale, imgFormat])

  const handleDownloadPdfZip = async () => {
    if (pages.length === 0) return
    const zip = await createStoreZip(pages.map((p) => ({ name: p.filename, blob: p.blob })))
    const base = pdfName.replace(/\.pdf$/i, '') || 'pdf-pages'
    downloadBlob(zip, `${base}-pages-${pages.length}.zip`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ToolButton
          variant={tab === 'img2pdf' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('img2pdf')}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>{copy.tabImg2Pdf}</span>
        </ToolButton>
        <ToolButton
          variant={tab === 'pdf2img' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('pdf2img')}
        >
          <Package className="h-3.5 w-3.5" />
          <span>{copy.tabPdf2Img}</span>
        </ToolButton>
      </div>

      {tab === 'img2pdf' ? (
        <div className="space-y-4">
          <ImageDropzone
            multiple
            onFiles={handleImageFiles}
            compact={queue.length > 0}
            currentImage={queue[0]?.image ?? null}
            onClear={() => {
              queue.forEach((q) => revokeLoadedImage(q.image))
              setQueue([])
            }}
            title={copy.dropImagesTitle}
            subtitle={copy.dropImagesSub}
          />

          {queue.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
              <ToolPanel title={copy.tabImg2Pdf}>
                <div className="space-y-3.5">
                  <ToolField label={copy.pageSizeLabel}>
                    <ToolSelect
                      value={pageSize}
                      onChange={(e) => setPageSize(e.target.value as PageSizeMode)}
                    >
                      <option value="a4">{copy.sizeA4}</option>
                      <option value="letter">{copy.sizeLetter}</option>
                      <option value="fit">{copy.sizeFit}</option>
                    </ToolSelect>
                  </ToolField>

                  {pageSize !== 'fit' && (
                    <>
                      <ToolField label={copy.orientationLabel}>
                        <ToolSelect
                          value={orientation}
                          onChange={(e) => setOrientation(e.target.value as PageOrient)}
                        >
                          <option value="auto">{copy.orientAuto}</option>
                          <option value="portrait">{copy.orientPortrait}</option>
                          <option value="landscape">{copy.orientLandscape}</option>
                        </ToolSelect>
                      </ToolField>

                      <ToolField label={copy.marginLabel(margin)}>
                        <input
                          type="range"
                          min={0}
                          max={72}
                          value={margin}
                          onChange={(e) => setMargin(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    </>
                  )}

                  <div className="flex gap-2">
                    <ToolButton
                      variant="primary"
                      className="flex-1"
                      disabled={buildingPdf}
                      onClick={handleBuildPdf}
                    >
                      <Download className="h-4 w-4" />
                      <span>{buildingPdf ? copy.generating : copy.exportPdf}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        queue.forEach((q) => revokeLoadedImage(q.image))
                        setQueue([])
                      }}
                    >
                      {copy.clearAll}
                    </ToolButton>
                  </div>
                </div>
              </ToolPanel>

              <ToolPanel title={copy.queuedTitle(queue.length)}>
                <div className="space-y-2">
                  {queue.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2"
                    >
                      <img
                        src={item.image.url}
                        alt={item.image.name}
                        className="h-12 w-12 shrink-0 border border-[var(--pt-border)] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate pt-mono text-xs font-bold">
                          Page {idx + 1} · {item.image.name}
                        </div>
                        <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {item.image.width} × {item.image.height} px · {formatBytes(item.image.size)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          disabled={idx === 0}
                          onClick={() =>
                            setQueue((prev) => {
                              const arr = [...prev]
                              const [x] = arr.splice(idx, 1)
                              arr.splice(idx - 1, 0, x)
                              return arr
                            })
                          }
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          disabled={idx === queue.length - 1}
                          onClick={() =>
                            setQueue((prev) => {
                              const arr = [...prev]
                              const [x] = arr.splice(idx, 1)
                              arr.splice(idx + 1, 0, x)
                              return arr
                            })
                          }
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setQueue((prev) => {
                              const f = prev.find((q) => q.id === item.id)
                              if (f) revokeLoadedImage(f.image)
                              return prev.filter((q) => q.id !== item.id)
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </ToolButton>
                      </div>
                    </div>
                  ))}
                </div>
              </ToolPanel>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <ToolPanel title={copy.tabPdf2Img}>
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.scaleLabel}>
                <ToolSelect
                  value={String(pdfScale)}
                  onChange={(e) => setPdfScale(Number(e.target.value))}
                >
                  <option value="1">1× (72 DPI — Fast)</option>
                  <option value="1.5">1.5× (108 DPI)</option>
                  <option value="2">2× (144 DPI — Recommended)</option>
                  <option value="3">3× (216 DPI — Print Sharp)</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.formatLabel}>
                <ImageFormatPicker
                  value={imgFormat}
                  onChange={setImgFormat}
                  ariaLabel={copy.formatLabel}
                />
              </ToolField>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const f = e.dataTransfer.files?.[0]
                if (f) setPdfFile(f)
              }}
              className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-6 py-10 text-center"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <FileText className="h-8 w-8 text-[var(--pt-accent)]" />
              <div className="pt-display text-base font-bold">{copy.dropPdfTitle}</div>
              <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">{copy.dropPdfSub}</div>
              <ToolButton
                variant="primary"
                size="sm"
                onClick={() => pdfInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.choosePdf}</span>
              </ToolButton>
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) setPdfFile(f)
                  e.target.value = ''
                }}
              />
            </div>

            {renderStatus && (
              <div className="mt-3 pt-mono text-xs text-[var(--pt-accent)]">{renderStatus}</div>
            )}
            {pdfError && (
              <div className="mt-3 border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600">
                {pdfError}
              </div>
            )}
          </ToolPanel>

          {pages.length > 0 && (
            <ToolPanel
              title={`${pdfName} (${pages.length} pages)`}
              actions={
                <ToolButton variant="primary" size="sm" onClick={handleDownloadPdfZip}>
                  <Package className="h-3.5 w-3.5" />
                  <span>{copy.downloadZip(pages.length)}</span>
                </ToolButton>
              }
            >
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {pages.map((p) => (
                  <div
                    key={p.pageNumber}
                    className="flex flex-col gap-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-2"
                  >
                    <img
                      src={p.url}
                      alt={p.filename}
                      className="aspect-[3/4] w-full border border-[var(--pt-border)] bg-white object-contain"
                    />
                    <div className="flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                      <span>
                        P{p.pageNumber} · {formatBytes(p.blob.size)}
                      </span>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        className="!px-1.5"
                        onClick={() => downloadBlob(p.blob, p.filename)}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>
                ))}
              </div>
            </ToolPanel>
          )}
        </div>
      )}
    </div>
  )
}
