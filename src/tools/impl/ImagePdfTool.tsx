import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Download,
  FileImage,
  FileText,
  ImagePlus,
  Package,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  FORMAT_META,
  canvasToBlob,
  createSampleImageFile,
  detectWebpSupport,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'
import {
  clearRecentFileRelayMeta,
  getRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'

type PdfTab = 'img2pdf' | 'pdf2img'
type PageSizeMode = 'a4' | 'letter' | 'fit'
type PageOrient = 'auto' | 'portrait' | 'landscape'
type ImgOutFmt = 'image/png' | 'image/jpeg' | 'image/webp'

const PAGE_SIZES: readonly PageSizeMode[] = ['a4', 'letter', 'fit']
const DPI_SCALES = [1, 1.5, 2, 3] as const
const IMG_FORMATS: readonly ImgOutFmt[] = ['image/png', 'image/jpeg', 'image/webp']
const MAX_CANVAS_EDGE = 8192
const MAX_CANVAS_PIXELS = 16_000_000 // Safari / iOS ~16.7 MP safe ceiling

const DEMO_PHOTO_1 = '/demo/tools/pdf-gallery.webp'
const DEMO_PHOTO_2 = '/demo/bg-remover/latte-orig.webp'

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

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i.test(file.name)
  )
}

function stripLastExt(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'document'
}

interface PdfCopy {
  tabImg2Pdf: string
  tabPdf2Img: string
  uploadCta: string
  dropWhisper: string
  dropOverlayTitle: string
  addImages: string
  choosePdf: string
  clearAll: string
  relayedBadge: string
  trySampleImages: string
  trySamplePdf: string
  loadingSample: string
  satPaperTitle: string
  satPaperHint: string
  satModeTitle: string
  satModeHint: string
  demoImagesBadge: string
  demoPdfBadge: string
  demoSwitchTooltip: string
  sizeA4Short: string
  sizeLetterShort: string
  sizeFitShort: string
  sizeA4: string
  sizeLetter: string
  sizeFit: string
  pageSizeLabel: string
  orientationLabel: string
  orientAuto: string
  orientPortrait: string
  orientLandscape: string
  marginLabel: (pt: number) => string
  marginNone: string
  marginCompact: string
  marginStandard: string
  optionsBtn: string
  exportPdf: (n: number) => string
  generating: string
  pagesQueued: (n: number) => string
  addMoreCard: string
  moveBackAria: string
  moveForwardAria: string
  removePageAria: string
  scaleLabel: string
  formatLabel: string
  unsupportedWebp: string
  renderingPdf: (cur: number, total: number) => string
  downloadZip: (n: number) => string
  downloadSinglePage: (fmt: string) => string
  pdfError: string
  loadImageError: string
  buildPdfError: string
  localPrivacyFooter: string
  switchToPdf2Img: string
  switchToImg2Pdf: string
  demoPhotoAlt: string
}

const COPY: Record<LocaleId, PdfCopy> = {
  en: {
    tabImg2Pdf: 'Images → PDF',
    tabPdf2Img: 'PDF → Images',
    uploadCta: 'Upload Images or PDF',
    dropWhisper: 'Drop JPG/PNG/WebP to build PDF · or drop PDF to extract pages · ⌘V paste',
    dropOverlayTitle: 'Release to convert images or PDF',
    addImages: 'Add Images',
    choosePdf: 'Choose PDF',
    clearAll: 'Clear',
    relayedBadge: 'Relayed',
    trySampleImages: 'Try with sample photos',
    trySamplePdf: 'Try with sample PDF',
    loadingSample: 'Loading…',
    satPaperTitle: 'PDF Page Setup',
    satPaperHint: 'Paper size & margins',
    satModeTitle: 'Direction & DPI',
    satModeHint: 'Auto-detected on drop',
    demoImagesBadge: '2 Photos · JPG / PNG',
    demoPdfBadge: 'PDF Document',
    demoSwitchTooltip: 'Switch conversion direction',
    sizeA4Short: 'A4',
    sizeLetterShort: 'Letter',
    sizeFitShort: 'Fit',
    sizeA4: 'A4 (210 × 297 mm)',
    sizeLetter: 'US Letter (8.5 × 11 in)',
    sizeFit: 'Fit to Each Image',
    pageSizeLabel: 'Page Size',
    orientationLabel: 'Page Orientation',
    orientAuto: 'Auto per Image',
    orientPortrait: 'Portrait',
    orientLandscape: 'Landscape',
    marginLabel: (pt) => `Page Margin (${pt} pt)`,
    marginNone: '0 pt',
    marginCompact: '24 pt',
    marginStandard: '48 pt',
    optionsBtn: 'Layout & Margin',
    exportPdf: (n) => `Download PDF (${n}p)`,
    generating: 'Building PDF…',
    pagesQueued: (n) => `${n} page${n === 1 ? '' : 's'}`,
    addMoreCard: 'Add more images',
    moveBackAria: 'Move page earlier',
    moveForwardAria: 'Move page later',
    removePageAria: 'Remove page',
    scaleLabel: 'DPI Scale',
    formatLabel: 'Format',
    unsupportedWebp: 'WebP encoding is unsupported in this browser',
    renderingPdf: (cur, tot) => `Rendering page ${cur} / ${tot}…`,
    downloadZip: (n) => `Download ${n} Pages (ZIP)`,
    downloadSinglePage: (fmt) => `Download ${fmt}`,
    pdfError: 'Unable to parse or render this PDF (ensure it is valid and not password-protected).',
    loadImageError: 'Some image files could not be decoded.',
    buildPdfError: 'Failed to generate PDF document.',
    localPrivacyFooter: '100% local in your browser — contracts, IDs, and photos never leave your device.',
    switchToPdf2Img: 'PDF → Images',
    switchToImg2Pdf: 'Images → PDF',
    demoPhotoAlt: 'Sample document page preview',
  },
  'zh-CN': {
    tabImg2Pdf: '多图转 PDF',
    tabPdf2Img: 'PDF 转图片',
    uploadCta: '选择图片或 PDF（自动识别）',
    dropWhisper: '拖入多张图片合并 PDF · 拖入 PDF 逐页导出高清图 · ⌘V 粘贴 · 免费无水印',
    dropOverlayTitle: '松手即可转换图片或 PDF',
    addImages: '添加图片',
    choosePdf: '换一份 PDF',
    clearAll: '清空',
    relayedBadge: '接力载入',
    trySampleImages: '用示例照片试一下',
    trySamplePdf: '用示例 PDF 试一下',
    loadingSample: '载入中…',
    satPaperTitle: 'PDF 纸张预设',
    satPaperHint: '尺寸与页边距实时生效',
    satModeTitle: '转换方向与清晰度',
    satModeHint: '拖入文件时也会自动切换',
    demoImagesBadge: '多张图片 · JPG / PNG',
    demoPdfBadge: '标准 PDF 文档',
    demoSwitchTooltip: '点击切换转换方向',
    sizeA4Short: 'A4',
    sizeLetterShort: 'Letter',
    sizeFitShort: '自适应',
    sizeA4: '标准 A4（210 × 297 mm）',
    sizeLetter: '美标 Letter（8.5 × 11 in）',
    sizeFit: '自适应每张图片尺寸',
    pageSizeLabel: '纸张尺寸',
    orientationLabel: '页面方向',
    orientAuto: '按图片横竖自动匹配',
    orientPortrait: '统一竖向（Portrait）',
    orientLandscape: '统一横向（Landscape）',
    marginLabel: (pt) => `页边距（${pt} pt）`,
    marginNone: '无边距',
    marginCompact: '24 pt',
    marginStandard: '48 pt',
    optionsBtn: '方向与边距',
    exportPdf: (n) => `合成下载 PDF（${n} 页）`,
    generating: '正在生成 PDF…',
    pagesQueued: (n) => `共 ${n} 页`,
    addMoreCard: '继续添加图片',
    moveBackAria: '前移一页',
    moveForwardAria: '后移一页',
    removePageAria: '移除此页',
    scaleLabel: '渲染清晰度',
    formatLabel: '导出格式',
    unsupportedWebp: '当前浏览器不支持 WebP 编码',
    renderingPdf: (cur, tot) => `正在渲染第 ${cur} / ${tot} 页…`,
    downloadZip: (n) => `打包下载 ${n} 页 (ZIP)`,
    downloadSinglePage: (fmt) => `下载 ${fmt}`,
    pdfError: '无法解析或渲染该 PDF 文件（请确认文件未加密且格式有效）。',
    loadImageError: '部分图片无法解码，已自动跳过。',
    buildPdfError: '生成 PDF 文档失败，请重试。',
    localPrivacyFooter: '全程纯本地渲染，发票、合同与证件照片绝不上传服务器。',
    switchToPdf2Img: '切到 PDF 转图',
    switchToImg2Pdf: '切到图片转 PDF',
    demoPhotoAlt: '示例文档页面预览',
  },
  ja: {
    tabImg2Pdf: '画像 → PDF',
    tabPdf2Img: 'PDF → 画像',
    uploadCta: '画像または PDF を選択',
    dropWhisper: '画像ドロップで PDF 結合 · PDF ドロップで全ページ画像化 · ⌘V 貼付対応',
    dropOverlayTitle: 'ドロップして変換を開始',
    addImages: '画像を追加',
    choosePdf: 'PDF を変更',
    clearAll: 'クリア',
    relayedBadge: 'リレー読込',
    trySampleImages: 'サンプル写真で試す',
    trySamplePdf: 'サンプル PDF で試す',
    loadingSample: '読込中…',
    satPaperTitle: 'PDF 用紙設定',
    satPaperHint: 'サイズと余白を指定',
    satModeTitle: '変換モード・解像度',
    satModeHint: 'ファイル種別を自動判定',
    demoImagesBadge: '複数画像 · JPG / PNG',
    demoPdfBadge: 'PDF ドキュメント',
    demoSwitchTooltip: '変換方向を切り替え',
    sizeA4Short: 'A4',
    sizeLetterShort: 'Letter',
    sizeFitShort: '原寸',
    sizeA4: 'A4 (210 × 297 mm)',
    sizeLetter: 'US Letter (8.5 × 11 in)',
    sizeFit: '各画像サイズに合わせる',
    pageSizeLabel: '用紙サイズ',
    orientationLabel: '用紙の向き',
    orientAuto: '画像に合わせて自動',
    orientPortrait: '縦向き',
    orientLandscape: '横向き',
    marginLabel: (pt) => `ページ余白（${pt} pt）`,
    marginNone: '余白なし',
    marginCompact: '24 pt',
    marginStandard: '48 pt',
    optionsBtn: '向き・余白',
    exportPdf: (n) => `PDF を保存（${n} 頁）`,
    generating: 'PDF 作成中…',
    pagesQueued: (n) => `${n} ページ`,
    addMoreCard: '画像を追加',
    moveBackAria: '前のページへ移動',
    moveForwardAria: '後のページへ移動',
    removePageAria: 'このページを削除',
    scaleLabel: '解像度倍率',
    formatLabel: '画像形式',
    unsupportedWebp: 'このブラウザでは WebP に非対応です',
    renderingPdf: (cur, tot) => `${cur} / ${tot} ページを描画中…`,
    downloadZip: (n) => `全 ${n} 頁を ZIP 保存`,
    downloadSinglePage: (fmt) => `${fmt} を保存`,
    pdfError: 'PDF を解析または描画できませんでした（暗号化されていない有効な PDF かご確認ください）。',
    loadImageError: '一部の画像を読み込めませんでした。',
    buildPdfError: 'PDF の生成に失敗しました。',
    localPrivacyFooter: 'すべてブラウザ内で完結 — 契約書や証明書が外部送信されることはありません。',
    switchToPdf2Img: 'PDF → 画像へ',
    switchToImg2Pdf: '画像 → PDF へ',
    demoPhotoAlt: 'サンプルページのプレビュー',
  },
}

export function ImagePdfTool() {
  const copy = useLocalizedCopy(COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  const [tab, setTab] = useState<PdfTab>('img2pdf')

  // Images -> PDF state
  const [queue, setQueue] = useState<QueuedImg[]>([])
  const [pageSize, setPageSize] = useState<PageSizeMode>('a4')
  const [orientation, setOrientation] = useState<PageOrient>('auto')
  const [margin, setMargin] = useState(24)
  const [buildingPdf, setBuildingPdf] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)

  // PDF -> Images state
  const [pdfScale, setPdfScale] = useState<number>(2)
  const [imgFormat, setImgFormat] = useState<ImgOutFmt>('image/png')
  const [webpSupported, setWebpSupported] = useState(true)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pages, setPages] = useState<RenderedPage[]>([])
  const [renderProgress, setRenderProgress] = useState<{ cur: number; total: number } | null>(null)

  const [loadingSample, setLoadingSample] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [relayedLoaded, setRelayedLoaded] = useState<boolean>(() => {
    if (!relayEnabled) return false
    return Boolean(getRecentFileRelayMeta(relayTargetId))
  })
  const [error, setError] = useState<string | null>(null)

  const unifiedInputRef = useRef<HTMLInputElement | null>(null)
  const pdfOnlyInputRef = useRef<HTMLInputElement | null>(null)
  const queueRef = useRef<QueuedImg[]>([])
  const pagesRef = useRef<RenderedPage[]>([])
  const loadRunIdRef = useRef(0)
  const renderRunIdRef = useRef(0)
  const dragDepthRef = useRef(0)

  queueRef.current = queue
  pagesRef.current = pages
  const pdfName = pdfFile?.name ?? ''

  useEffect(() => {
    let active = true
    void detectWebpSupport().then((supported) => {
      if (!active) return
      setWebpSupported(supported)
      if (!supported) {
        setImgFormat((prev) => (prev === 'image/webp' ? 'image/png' : prev))
      }
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    return () => {
      loadRunIdRef.current += 1
      renderRunIdRef.current += 1
      queueRef.current.forEach((q) => revokeLoadedImage(q.image))
      pagesRef.current.forEach((p) => URL.revokeObjectURL(p.url))
    }
  }, [])

  const revokeRenderedPages = useCallback(() => {
    pagesRef.current.forEach((p) => URL.revokeObjectURL(p.url))
    pagesRef.current = []
    setPages([])
  }, [])

  const handleClearImages = useCallback(() => {
    loadRunIdRef.current += 1
    queueRef.current.forEach((q) => revokeLoadedImage(q.image))
    queueRef.current = []
    setQueue([])
    setRelayedLoaded(false)
    setError(null)
    if (unifiedInputRef.current) unifiedInputRef.current.value = ''
  }, [])

  const handleClearPdf = useCallback(() => {
    renderRunIdRef.current += 1
    setPdfFile(null)
    setRenderProgress(null)
    revokeRenderedPages()
    setRelayedLoaded(false)
    setError(null)
    if (pdfOnlyInputRef.current) pdfOnlyInputRef.current.value = ''
    if (unifiedInputRef.current) unifiedInputRef.current.value = ''
  }, [revokeRenderedPages])

  const handleRemoveQueuedImg = useCallback((id: string) => {
    const target = queueRef.current.find((q) => q.id === id)
    if (target) {
      revokeLoadedImage(target.image)
    }
    setQueue((prev) => prev.filter((q) => q.id !== id))
  }, [])

  const handleMoveQueuedImg = useCallback((idx: number, delta: -1 | 1) => {
    setQueue((prev) => {
      const nextIdx = idx + delta
      if (nextIdx < 0 || nextIdx >= prev.length) return prev
      const arr = [...prev]
      const [moved] = arr.splice(idx, 1)
      arr.splice(nextIdx, 0, moved)
      return arr
    })
  }, [])

  const handleIncomingFiles = useCallback(
    async (files: File[], fromRelay = false) => {
      if (files.length === 0) return
      const pdfs = files.filter(isPdfFile)
      const images = files.filter(isImageFile)

      if (pdfs.length === 0 && images.length === 0) return

      if (!fromRelay) {
        clearRecentFileRelayMeta(relayTargetId)
        setRelayedLoaded(false)
      }
      setError(null)

      // Auto-route: if user drops a PDF (and no images), enter PDF -> Images mode
      if (pdfs.length > 0 && images.length === 0) {
        setTab('pdf2img')
        setPdfFile(pdfs[0])
        return
      }

      // Otherwise load images into Images -> PDF mode
      if (images.length > 0) {
        setTab('img2pdf')
        const runId = ++loadRunIdRef.current
        const added: QueuedImg[] = []
        let failed = 0

        for (const f of images) {
          try {
            const img = await loadImageFromFile(f)
            if (loadRunIdRef.current !== runId) {
              revokeLoadedImage(img)
              added.forEach((a) => revokeLoadedImage(a.image))
              return
            }
            added.push({
              id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
              image: img,
            })
          } catch {
            failed += 1
          }
        }

        if (loadRunIdRef.current !== runId) {
          added.forEach((a) => revokeLoadedImage(a.image))
          return
        }

        if (added.length > 0) {
          setQueue((prev) => [...prev, ...added])
        }
        if (failed > 0) {
          setError(copyRef.current.loadImageError)
        }
      }
    },
    [relayTargetId],
  )

  const handleIncomingFilesRef = useRef(handleIncomingFiles)
  handleIncomingFilesRef.current = handleIncomingFiles

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const valid = files.filter((f) => isImageFile(f) || isPdfFile(f))
      if (valid.length === 0) return
      setRelayedLoaded(true)
      void handleIncomingFilesRef.current(valid, true)
    },
    { disabled: !relayEnabled },
  )

  useEffect(() => {
    if (!relayEnabled) return
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const pasted: File[] = []
      for (const item of items) {
        if (item.type.startsWith('image/') || item.type === 'application/pdf') {
          const f = item.getAsFile()
          if (f) pasted.push(f)
        }
      }
      if (pasted.length > 0) {
        e.preventDefault()
        void handleIncomingFilesRef.current(pasted, false)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [relayEnabled])

  const loadSampleImageFiles = async (): Promise<File[]> => {
    const urls: Array<[string, string]> = [
      [DEMO_PHOTO_1, 'sample-gallery.webp'],
      [DEMO_PHOTO_2, 'sample-latte.webp'],
    ]
    const out: File[] = []
    for (const [url, name] of urls) {
      try {
        const res = await fetch(url)
        if (!res.ok) continue
        const blob = await res.blob()
        out.push(new File([blob], name, { type: blob.type || 'image/webp' }))
      } catch {
        // fallback below
      }
    }
    if (out.length === 0) {
      out.push(await createSampleImageFile('scene'))
    }
    return out
  }

  const handleLoadSample = async (mode: PdfTab) => {
    if (loadingSample) return
    setLoadingSample(true)
    setError(null)
    try {
      const sampleImages = await loadSampleImageFiles()
      if (mode === 'img2pdf') {
        await handleIncomingFiles(sampleImages, false)
        return
      }

      // Build a realistic 2-page A4 sample PDF in-browser using pdf-lib
      const { PDFDocument } = await import('pdf-lib')
      const pdfDoc = await PDFDocument.create()
      for (const f of sampleImages) {
        const loaded = await loadImageFromFile(f)
        try {
          const c = document.createElement('canvas')
          c.width = loaded.width
          c.height = loaded.height
          const ctx = c.getContext('2d')
          if (!ctx) continue
          ctx.drawImage(loaded.element, 0, 0)
          const jpgBlob = await canvasToBlob(c, 'image/jpeg', 0.9)
          const embedded = await pdfDoc.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()))
          const pw = 595.28
          const ph = 841.89
          const page = pdfDoc.addPage([pw, ph])
          const m = 36
          const scale = Math.min((pw - m * 2) / loaded.width, (ph - m * 2) / loaded.height)
          const dw = loaded.width * scale
          const dh = loaded.height * scale
          page.drawImage(embedded, {
            x: (pw - dw) / 2,
            y: (ph - dh) / 2,
            width: dw,
            height: dh,
          })
        } finally {
          revokeLoadedImage(loaded)
        }
      }
      const pdfBytes = await pdfDoc.save()
      const samplePdf = new File([new Uint8Array(pdfBytes)], 'panetool-sample-2p.pdf', {
        type: 'application/pdf',
      })
      await handleIncomingFiles([samplePdf], false)
    } catch {
      setError(mode === 'pdf2img' ? copyRef.current.pdfError : copyRef.current.loadImageError)
    } finally {
      setLoadingSample(false)
    }
  }

  const handleBuildPdf = async () => {
    if (queue.length === 0 || buildingPdf) return
    setBuildingPdf(true)
    setError(null)
    try {
      const { PDFDocument } = await import('pdf-lib')
      const pdfDoc = await PDFDocument.create()

      for (const item of queue) {
        const img = item.image
        const c = document.createElement('canvas')
        c.width = Math.max(1, img.width)
        c.height = Math.max(1, img.height)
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
    } catch {
      setError(copyRef.current.buildPdfError)
    } finally {
      setBuildingPdf(false)
    }
  }

  // Render PDF -> Images whenever pdfFile / pdfScale / imgFormat changes
  useEffect(() => {
    if (!pdfFile) return

    const runId = ++renderRunIdRef.current
    const activeFile = pdfFile
    const activeScale = pdfScale
    const activeFormat = imgFormat

    setError(null)
    revokeRenderedPages()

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
        const base = stripLastExt(activeFile.name)

        for (let p = 1; p <= total; p++) {
          if (cancelled || renderRunIdRef.current !== runId) break
          setRenderProgress({ cur: p, total })
          const page = await doc.getPage(p)
          if (cancelled || renderRunIdRef.current !== runId) break

          // Cap canvas dimensions safely for Safari / iOS ~16 MP limit
          const rawVp = page.getViewport({ scale: activeScale })
          let safeScale = activeScale
          const maxEdge = Math.max(rawVp.width, rawVp.height)
          if (maxEdge > MAX_CANVAS_EDGE) {
            safeScale *= MAX_CANVAS_EDGE / maxEdge
          }
          const scaledPixels = rawVp.width * rawVp.height * (safeScale / activeScale) ** 2
          if (scaledPixels > MAX_CANVAS_PIXELS) {
            safeScale *= Math.sqrt(MAX_CANVAS_PIXELS / scaledPixels)
          }
          const viewport = safeScale === activeScale ? rawVp : page.getViewport({ scale: safeScale })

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

        pagesRef.current.forEach((p) => URL.revokeObjectURL(p.url))
        pagesRef.current = rendered
        setPages(rendered)
      } catch {
        rendered.forEach((r) => URL.revokeObjectURL(r.url))
        if (!cancelled && renderRunIdRef.current === runId) {
          setError(copyRef.current.pdfError)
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
          setRenderProgress(null)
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
  }, [pdfFile, pdfScale, imgFormat, revokeRenderedPages])

  const handleDownloadPdfZip = async () => {
    if (pages.length === 0) return
    if (pages.length === 1) {
      downloadBlob(pages[0].blob, pages[0].filename)
      return
    }
    const zip = await createStoreZip(pages.map((p) => ({ name: p.filename, blob: p.blob })))
    const base = stripLastExt(pdfName)
    downloadBlob(zip, `${base}-pages-${pages.length}.zip`)
  }

  const hasActiveImg2Pdf = tab === 'img2pdf' && queue.length > 0
  const hasActivePdf2Img = tab === 'pdf2img' && pdfFile !== null
  const isWorkspaceActive = hasActiveImg2Pdf || hasActivePdf2Img

  const pageSizeShortLabel = (mode: PageSizeMode) =>
    mode === 'a4'
      ? copy.sizeA4Short
      : mode === 'letter'
        ? copy.sizeLetterShort
        : copy.sizeFitShort

  const showOptionsDrawer = optionsOpen && pageSize !== 'fit'

  return (
    <div
      className="relative space-y-4"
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
        if (dragDepthRef.current === 0) {
          setDraggingFile(false)
        }
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFile(false)
        if (e.dataTransfer.files.length > 0) {
          void handleIncomingFiles(Array.from(e.dataTransfer.files), false)
        }
      }}
    >
      {/* Hidden Unified Multi-File Input (Images + PDF, always reset after select) */}
      <input
        ref={unifiedInputRef}
        type="file"
        accept="image/*,application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          const list = e.target.files
          if (list && list.length > 0) {
            void handleIncomingFiles(Array.from(list), false)
          }
          e.target.value = ''
        }}
      />

      {/* Hidden PDF-only Input for quick PDF replacement */}
      <input
        ref={pdfOnlyInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) {
            void handleIncomingFiles([f], false)
          }
          e.target.value = ''
        }}
      />

      {/* Full-Stage Drag Overlay */}
      {draggingFile && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-bg)]/85 backdrop-blur-sm"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2.5 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Upload className="h-5 w-5" />
            </div>
            <p className="pt-display text-base font-bold text-[var(--pt-ink)]">
              {copy.dropOverlayTitle}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mx-auto flex max-w-2xl items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ==================== STATE 1: WIDE LAYERED STUDIO COLLAGE ==================== */}
      {!isWorkspaceActive ? (
        <div className="relative overflow-x-clip py-2 sm:py-4">
          {/* Soft Theme-Harmonized Ambient Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[380px] w-[560px] -translate-x-[58%] -translate-y-1/2 rounded-full blur-3xl"
            style={{ backgroundColor: 'var(--pt-accent-soft)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[320px] w-[440px] -translate-x-[28%] -translate-y-[42%] rounded-full opacity-12 blur-3xl"
            style={{ backgroundColor: 'var(--pt-accent-2)' }}
          />

          <div className="relative mx-auto flex max-w-[1160px] items-center justify-center px-0 sm:px-2">
            {/* LEFT SATELLITE CARD: PDF Page Presets + Sample Trigger */}
            <div className="relative z-10 -mr-4 hidden w-[196px] shrink-0 self-start pt-8 transition-all duration-200 hover:z-30 lg:block xl:-mr-3 xl:w-[216px]">
              <div
                className="-rotate-[3.2deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satPaperTitle}</span>
                </div>
                <p className="mb-2.5 text-[11px] text-[var(--pt-ink-muted)]">
                  {copy.satPaperHint}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {PAGE_SIZES.map((sz) => {
                    const active = pageSize === sz
                    return (
                      <button
                        key={sz}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setPageSize(sz)
                          setTab('img2pdf')
                        }}
                        className={cn(
                          'cursor-pointer border px-2.5 py-1 pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {pageSizeShortLabel(sz)}
                      </button>
                    )
                  })}
                </div>

                {pageSize !== 'fit' && (
                  <div className="mt-2 grid grid-cols-3 gap-1">
                    {[
                      { label: copy.marginNone, pt: 0 },
                      { label: copy.marginCompact, pt: 24 },
                      { label: copy.marginStandard, pt: 48 },
                    ].map((m) => {
                      const active = margin === m.pt
                      return (
                        <button
                          key={m.pt}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setMargin(m.pt)}
                          className={cn(
                            'cursor-pointer border px-1.5 py-1 pt-mono text-[10.5px] font-semibold transition-colors',
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                          )}
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          {m.label}
                        </button>
                      )
                    })}
                  </div>
                )}

                <button
                  type="button"
                  disabled={loadingSample}
                  onClick={() => void handleLoadSample(tab)}
                  className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:opacity-50"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <span>
                    {loadingSample
                      ? copy.loadingSample
                      : tab === 'img2pdf'
                        ? copy.trySampleImages
                        : copy.trySamplePdf}
                  </span>
                </button>
              </div>
            </div>

            {/* CENTER HERO STAGE: Wide 4:3 Interactive Images <-> PDF Visual Showcase */}
            <div
              className="relative z-20 mx-auto shrink-0"
              style={{ width: 'min(100%, 680px, calc(56vh * 4 / 3))' }}
            >
              <div
                className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-1.5 shadow-[0_26px_64px_rgba(0,0,0,0.13)] sm:p-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div
                  className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-4 py-8 sm:px-8"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.72)' }}
                >
                  {/* Subtle Desk Dot Pattern */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-35"
                    style={{
                      backgroundImage:
                        'radial-gradient(var(--pt-border-strong) 1px, transparent 1px)',
                      backgroundSize: '18px 18px',
                    }}
                  />

                  {/* Top Status Pills */}
                  <span
                    className="pointer-events-none absolute top-3 left-3 bg-black/65 px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-white backdrop-blur-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {tab === 'img2pdf'
                      ? `${copy.tabImg2Pdf} · ${pageSizeShortLabel(pageSize)}`
                      : `${copy.tabPdf2Img} · ${pdfScale}× ${FORMAT_META[imgFormat].label}`}
                  </span>
                  <span
                    className="pointer-events-none absolute top-3 right-3 bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-[11px] font-semibold text-[var(--pt-accent-ink)] shadow-sm"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {tab === 'img2pdf'
                      ? pageSize === 'fit'
                        ? copy.sizeFitShort
                        : `${pageSizeShortLabel(pageSize)} · ${margin}pt`
                      : `${FORMAT_META[imgFormat].label} · ZIP`}
                  </span>

                  {/* Center Visual Pair: Fanned Photo Prints <-> Clean A4 PDF Sheet */}
                  <div className="relative z-10 flex w-full max-w-[520px] items-center justify-between gap-3 sm:gap-6">
                    {/* Left: Stacked Real Photos */}
                    <div
                      className={cn(
                        'relative flex flex-1 items-center justify-center transition-transform duration-300',
                        tab === 'img2pdf' ? 'scale-100' : 'scale-95 opacity-90',
                      )}
                    >
                      <div className="relative h-[132px] w-[112px] sm:h-[188px] sm:w-[156px]">
                        <div className="absolute inset-0 -rotate-[7deg] overflow-hidden rounded-lg border-2 border-white bg-white shadow-lg">
                          <img
                            src={DEMO_PHOTO_2}
                            alt={copy.demoPhotoAlt}
                            draggable={false}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="absolute inset-0 translate-x-3 translate-y-1.5 rotate-[4deg] overflow-hidden rounded-lg border-2 border-white bg-white shadow-xl">
                          <img
                            src={DEMO_PHOTO_1}
                            alt={copy.demoPhotoAlt}
                            draggable={false}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute right-1.5 bottom-1.5 rounded-full bg-black/65 px-1.5 py-0.5 pt-mono text-[9px] font-bold text-white">
                            JPG / PNG
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Center: Interactive Bidirectional Toggle Knob */}
                    <button
                      type="button"
                      title={copy.demoSwitchTooltip}
                      onClick={() => setTab((t) => (t === 'img2pdf' ? 'pdf2img' : 'img2pdf'))}
                      className="group flex h-12 w-12 shrink-0 cursor-pointer flex-col items-center justify-center rounded-full border-2 border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-lg transition-all hover:scale-105 hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] sm:h-14 sm:w-14"
                    >
                      {tab === 'img2pdf' ? (
                        <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
                      ) : (
                        <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-0.5" />
                      )}
                    </button>

                    {/* Right: Crisp Simulated White PDF Sheet Stack */}
                    <div
                      className={cn(
                        'relative flex flex-1 items-center justify-center transition-transform duration-300',
                        tab === 'pdf2img' ? 'scale-100' : 'scale-100',
                      )}
                    >
                      <div className="relative h-[148px] w-[112px] sm:h-[208px] sm:w-[154px]">
                        {/* Back sheet */}
                        <div className="absolute inset-0 translate-x-2 translate-y-2 rotate-[3deg] rounded-md border border-black/10 bg-white/90 shadow-md" />
                        {/* Front A4 Sheet with live margin preview */}
                        <div
                          className="relative flex h-full w-full flex-col overflow-hidden rounded-md border border-black/15 bg-white shadow-xl transition-all duration-200"
                          style={{
                            padding:
                              pageSize === 'fit'
                                ? '0px'
                                : `${Math.round(4 + (margin / 72) * 14)}px`,
                          }}
                        >
                          <div className="relative flex-1 overflow-hidden bg-neutral-100">
                            <img
                              src={DEMO_PHOTO_1}
                              alt={copy.demoPhotoAlt}
                              draggable={false}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="mt-1 flex items-center justify-between px-0.5 pt-mono text-[8.5px] font-bold text-neutral-500">
                            <span>PDF · P1</span>
                            <span>{pageSizeShortLabel(pageSize)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Overlapping Floating Primary Upload Pill */}
              <div className="relative z-30 -mt-6 flex flex-col items-center">
                <ToolButton
                  variant="primary"
                  className="px-8 py-3.5 text-sm shadow-[0_16px_36px_rgba(0,0,0,0.18)]"
                  onClick={() => unifiedInputRef.current?.click()}
                >
                  <FileImage className="h-4 w-4" />
                  <span>{copy.uploadCta}</span>
                </ToolButton>
                <p className="mt-2.5 text-center text-xs text-[var(--pt-ink-muted)]">
                  {copy.dropWhisper}
                </p>
              </div>
            </div>

            {/* RIGHT SATELLITE CARD: Interactive Mode & PDF Extract Settings */}
            <div className="relative z-10 -ml-4 hidden w-[200px] shrink-0 self-end pb-14 transition-all duration-200 hover:z-30 lg:block xl:-ml-3 xl:w-[218px]">
              <div
                className="rotate-[2.8deg] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]/95 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.10)] backdrop-blur-sm transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.satModeTitle}</span>
                </div>
                <p className="mb-2.5 text-[11px] text-[var(--pt-ink-muted)]">
                  {copy.satModeHint}
                </p>

                {/* Direction Pills */}
                <div className="flex flex-col gap-1.5">
                  {(
                    [
                      ['img2pdf', copy.tabImg2Pdf],
                      ['pdf2img', copy.tabPdf2Img],
                    ] as const
                  ).map(([id, label]) => {
                    const active = tab === id
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTab(id)}
                        className={cn(
                          'cursor-pointer border px-2.5 py-1.5 text-left pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-bg)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>

                {/* PDF -> Image quick DPI & format pills */}
                <div className="mt-2.5 grid grid-cols-3 gap-1">
                  {IMG_FORMATS.map((fmt) => {
                    const unavailable = fmt === 'image/webp' && !webpSupported
                    const active = imgFormat === fmt
                    return (
                      <button
                        key={fmt}
                        type="button"
                        disabled={unavailable}
                        aria-pressed={active}
                        onClick={() => {
                          setImgFormat(fmt)
                          setTab('pdf2img')
                        }}
                        className={cn(
                          'cursor-pointer border px-1.5 py-1 pt-mono text-[10.5px] font-semibold transition-colors disabled:opacity-40',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {FORMAT_META[fmt].label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Quick Mode & Sample Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:hidden">
            {(
              [
                ['img2pdf', copy.tabImg2Pdf],
                ['pdf2img', copy.tabPdf2Img],
              ] as const
            ).map(([id, label]) => {
              const active = tab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={cn(
                    'cursor-pointer border px-3 py-1 pt-mono text-xs font-semibold',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {label}
                </button>
              )
            })}
            <button
              type="button"
              disabled={loadingSample}
              onClick={() => void handleLoadSample(tab)}
              className="cursor-pointer border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-1 text-xs font-semibold text-[var(--pt-ink-soft)]"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {loadingSample
                ? copy.loadingSample
                : tab === 'img2pdf'
                  ? copy.trySampleImages
                  : copy.trySamplePdf}
            </button>
          </div>
        </div>
      ) : hasActiveImg2Pdf ? (
        /* ==================== STATE 2A: IMAGES -> PDF PAPER SHEET STAGE ==================== */
        <div className="mx-auto max-w-6xl space-y-3.5">
          {/* Compact Single-Row Top Strip */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                className="shrink-0"
                onClick={() => unifiedInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{copy.addImages}</span>
              </ToolButton>

              <ToolButton
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={handleClearImages}
                aria-label={copy.clearAll}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.clearAll}</span>
              </ToolButton>

              <span className="shrink-0 pt-mono text-[11px] font-semibold text-[var(--pt-ink-soft)]">
                {copy.pagesQueued(queue.length)}
              </span>

              <span
                className="hidden shrink-0 bg-[var(--pt-accent-soft)] px-2 py-0.5 pt-mono text-[11px] font-bold text-[var(--pt-accent)] sm:inline-block"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {pageSize === 'fit'
                  ? copy.sizeFitShort
                  : `${pageSizeShortLabel(pageSize)} · ${margin}pt`}
              </span>

              {relayedLoaded && (
                <span
                  className="hidden shrink-0 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-accent)] lg:inline-block"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.relayedBadge}
                </span>
              )}
            </div>

            <ToolButton
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={() => setTab('pdf2img')}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.switchToPdf2Img}</span>
            </ToolButton>
          </div>

          {/* Centerpiece Simulated Paper Sheet Gallery */}
          <div className="relative">
            <div
              className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2.5 pb-6 shadow-[0_22px_54px_rgba(0,0,0,0.09)] sm:p-5 sm:pb-10"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div
                className="grid grid-cols-2 gap-3 bg-[var(--pt-surface-alt)]/75 p-3 sm:grid-cols-3 sm:gap-4 sm:p-4 lg:grid-cols-4"
                style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.68)' }}
              >
                {queue.map((item, idx) => {
                  const isLandscape =
                    pageSize !== 'fit' &&
                    (orientation === 'landscape' ||
                      (orientation === 'auto' && item.image.width > item.image.height))
                  const sheetAspect =
                    pageSize === 'fit'
                      ? undefined
                      : pageSize === 'a4'
                        ? isLandscape
                          ? '297 / 210'
                          : '210 / 297'
                        : isLandscape
                          ? '11 / 8.5'
                          : '8.5 / 11'
                  const padPx =
                    pageSize === 'fit' ? 0 : Math.round((margin / 72) * 18)

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-2 shadow-xs"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {/* Simulated White Paper Sheet */}
                      <div className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden bg-[var(--pt-surface-alt)] p-2">
                        <div
                          className="flex max-h-full max-w-full items-center justify-center overflow-hidden border border-black/10 bg-white shadow-md transition-all duration-150"
                          style={{
                            aspectRatio: sheetAspect,
                            width: sheetAspect && isLandscape ? '100%' : undefined,
                            height: sheetAspect && !isLandscape ? '100%' : undefined,
                            padding: `${padPx}px`,
                          }}
                        >
                          <img
                            src={item.image.url}
                            alt={item.image.name}
                            className="block max-h-full max-w-full object-contain"
                          />
                        </div>

                        <span
                          className="pointer-events-none absolute top-1.5 left-1.5 bg-black/65 px-2 py-0.5 pt-mono text-[10px] font-bold text-white backdrop-blur-sm"
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          P{idx + 1}
                        </span>
                      </div>

                      {/* Sheet Footer: Filename + Reorder/Delete */}
                      <div className="flex items-center justify-between gap-1">
                        <div className="min-w-0 flex-1">
                          <div
                            title={item.image.name}
                            className="truncate pt-mono text-[11px] font-semibold text-[var(--pt-ink)]"
                          >
                            {item.image.name}
                          </div>
                          <div className="pt-mono text-[10px] text-[var(--pt-ink-muted)]">
                            {item.image.width}×{item.image.height} · {formatBytes(item.image.size)}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={copy.moveBackAria}
                            onClick={() => handleMoveQueuedImg(idx, -1)}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-soft)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)] disabled:opacity-30"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === queue.length - 1}
                            aria-label={copy.moveForwardAria}
                            onClick={() => handleMoveQueuedImg(idx, 1)}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-soft)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)] disabled:opacity-30"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={copy.removePageAria}
                            onClick={() => handleRemoveQueuedImg(item.id)}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-danger)]/10 hover:text-[var(--pt-danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}

                {/* Add More Pages Dashed Tile */}
                <button
                  type="button"
                  onClick={() => unifiedInputRef.current?.click()}
                  className="flex min-h-[180px] cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface)]/70 p-4 text-center text-xs font-semibold text-[var(--pt-ink-muted)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <ImagePlus className="h-5 w-5" />
                  <span>{copy.addMoreCard}</span>
                </button>
              </div>
            </div>

            {/* ==================== FLOATING HARDWARE PILL DOCK (IMG -> PDF) ==================== */}
            <div className="relative z-10 mt-3 flex justify-center px-0 sm:-mt-5 sm:px-2">
              <div
                className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.13)] sm:gap-2.5 sm:px-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Paper Size Segmented Pill */}
                <div
                  role="radiogroup"
                  aria-label={copy.pageSizeLabel}
                  className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {PAGE_SIZES.map((sz) => {
                    const active = pageSize === sz
                    return (
                      <button
                        key={sz}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setPageSize(sz)}
                        className={cn(
                          'cursor-pointer px-2.5 py-1 pt-mono text-[11px] font-semibold transition-colors',
                          active
                            ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                            : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {pageSizeShortLabel(sz)}
                      </button>
                    )
                  })}
                </div>

                {pageSize !== 'fit' && (
                  <>
                    <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />
                    <ToolButton
                      variant={showOptionsDrawer ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => setOptionsOpen((v) => !v)}
                      aria-expanded={showOptionsDrawer}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>{copy.optionsBtn}</span>
                      {(orientation !== 'auto' || margin !== 24) && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                      )}
                    </ToolButton>
                  </>
                )}

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                <ToolButton
                  variant="primary"
                  size="sm"
                  disabled={buildingPdf}
                  onClick={() => void handleBuildPdf()}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{buildingPdf ? copy.generating : copy.exportPdf(queue.length)}</span>
                </ToolButton>
              </div>
            </div>
          </div>

          {/* Expandable Layout & Margin Drawer */}
          {showOptionsDrawer && (
            <div
              className="mx-auto max-w-4xl border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 py-3.5 shadow-sm sm:p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <ToolField label={copy.orientationLabel}>
                  <ToolSelect
                    size="sm"
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value as PageOrient)}
                  >
                    <option value="auto">{copy.orientAuto}</option>
                    <option value="portrait">{copy.orientPortrait}</option>
                    <option value="landscape">{copy.orientLandscape}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.marginLabel(margin)}>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={72}
                      value={margin}
                      aria-label={copy.marginLabel(margin)}
                      onChange={(e) => setMargin(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                    <span className="shrink-0 pt-mono text-xs font-semibold text-[var(--pt-ink-soft)]">
                      {margin} pt
                    </span>
                  </div>
                </ToolField>
              </div>

              <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--pt-border-subtle)] pt-2.5 text-[11.5px] text-[var(--pt-ink-muted)]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <span>{copy.localPrivacyFooter}</span>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ==================== STATE 2B: PDF -> IMAGES RENDERED GALLERY STAGE ==================== */
        <div className="mx-auto max-w-6xl space-y-3.5">
          {/* Compact Single-Row Top Strip */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                className="shrink-0"
                onClick={() => pdfOnlyInputRef.current?.click()}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{copy.choosePdf}</span>
              </ToolButton>

              <ToolButton
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={handleClearPdf}
                aria-label={copy.clearAll}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.clearAll}</span>
              </ToolButton>

              <div className="flex min-w-0 items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span
                  title={pdfName}
                  className="hidden max-w-[160px] truncate md:inline lg:max-w-[260px]"
                >
                  {pdfName}
                </span>
                {pages.length > 0 && (
                  <span className="shrink-0 text-[var(--pt-ink-soft)]">
                    {copy.pagesQueued(pages.length)}
                  </span>
                )}
              </div>

              <span
                className="shrink-0 bg-[var(--pt-accent-soft)] px-2 py-0.5 pt-mono text-[11px] font-bold text-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {renderProgress
                  ? copy.renderingPdf(renderProgress.cur, renderProgress.total)
                  : `${pdfScale}× · ${FORMAT_META[imgFormat].label}`}
              </span>
            </div>

            <ToolButton
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={() => setTab('img2pdf')}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.switchToImg2Pdf}</span>
            </ToolButton>
          </div>

          {/* Centerpiece Rendered Page Gallery Stage */}
          <div className="relative">
            <div
              className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2.5 pb-6 shadow-[0_22px_54px_rgba(0,0,0,0.09)] sm:p-5 sm:pb-10"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {pages.length === 0 ? (
                <div
                  className="flex min-h-[280px] flex-col items-center justify-center gap-3 bg-[var(--pt-surface-alt)]/75 p-6 text-center"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.68)' }}
                >
                  <FileText className="h-8 w-8 text-[var(--pt-accent)]" />
                  <p className="pt-mono text-xs font-semibold text-[var(--pt-ink-soft)]">
                    {renderProgress
                      ? copy.renderingPdf(renderProgress.cur, renderProgress.total)
                      : pdfName}
                  </p>
                  {renderProgress && renderProgress.total > 0 && (
                    <div className="h-1.5 w-48 overflow-hidden rounded-full bg-[var(--pt-border-subtle)]">
                      <div
                        className="h-full bg-[var(--pt-accent)] transition-all duration-150"
                        style={{
                          width: `${Math.round((renderProgress.cur / renderProgress.total) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="grid grid-cols-2 gap-3 bg-[var(--pt-surface-alt)]/75 p-3 sm:grid-cols-3 sm:gap-4 sm:p-4 lg:grid-cols-4"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.68)' }}
                >
                  {pages.map((p) => (
                    <div
                      key={p.pageNumber}
                      className="flex flex-col gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-2 shadow-xs"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden border border-black/10 bg-white">
                        <img
                          src={p.url}
                          alt={p.filename}
                          className="h-full w-full object-contain"
                        />
                        <span
                          className="pointer-events-none absolute top-1.5 left-1.5 bg-black/65 px-2 py-0.5 pt-mono text-[10px] font-bold text-white backdrop-blur-sm"
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          P{p.pageNumber}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate pt-mono text-[10.5px] text-[var(--pt-ink-muted)]">
                          {p.width}×{p.height} · {formatBytes(p.blob.size)}
                        </span>
                        <button
                          type="button"
                          aria-label={copy.downloadSinglePage(FORMAT_META[imgFormat].label)}
                          onClick={() => downloadBlob(p.blob, p.filename)}
                          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ==================== FLOATING HARDWARE PILL DOCK (PDF -> IMG) ==================== */}
            <div className="relative z-10 mt-3 flex justify-center px-0 sm:-mt-5 sm:px-2">
              <div
                className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.13)] sm:gap-2.5 sm:px-3"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                {/* Render Scale Segmented Pill */}
                <div
                  role="radiogroup"
                  aria-label={copy.scaleLabel}
                  className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {DPI_SCALES.map((sc) => {
                    const active = pdfScale === sc
                    return (
                      <button
                        key={sc}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setPdfScale(sc)}
                        className={cn(
                          'cursor-pointer px-2 py-1 pt-mono text-[11px] font-semibold transition-colors sm:px-2.5',
                          active
                            ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                            : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {sc}×
                      </button>
                    )
                  })}
                </div>

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Output Image Format Segmented Pill */}
                <div
                  role="radiogroup"
                  aria-label={copy.formatLabel}
                  className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {IMG_FORMATS.map((fmt) => {
                    const unavailable = fmt === 'image/webp' && !webpSupported
                    const active = imgFormat === fmt
                    return (
                      <button
                        key={fmt}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={unavailable}
                        title={unavailable ? copy.unsupportedWebp : undefined}
                        onClick={() => setImgFormat(fmt)}
                        className={cn(
                          'cursor-pointer px-2 py-1 pt-mono text-[11px] font-semibold transition-colors disabled:opacity-40 sm:px-2.5',
                          active
                            ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                            : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {FORMAT_META[fmt].label}
                      </button>
                    )
                  })}
                </div>

                <div className="hidden h-5 w-px bg-[var(--pt-border-subtle)] sm:block" />

                {/* Primary Export CTA */}
                <ToolButton
                  variant="primary"
                  size="sm"
                  disabled={pages.length === 0 || Boolean(renderProgress)}
                  onClick={() => void handleDownloadPdfZip()}
                >
                  {pages.length === 1 ? (
                    <Download className="h-3.5 w-3.5" />
                  ) : (
                    <Package className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {pages.length === 1
                      ? copy.downloadSinglePage(FORMAT_META[imgFormat].label)
                      : copy.downloadZip(pages.length)}
                  </span>
                </ToolButton>
              </div>
            </div>
          </div>

          {/* Tool-to-Tool Relay Bar for extracted PDF pages */}
          {pages.length > 0 && (
            <ImageRelayBar
              currentToolId="image-pdf"
              disabled={Boolean(renderProgress)}
              getOutputFiles={() =>
                pages.map(
                  (p) =>
                    new File([p.blob], p.filename, {
                      type: p.blob.type || imgFormat,
                    }),
                )
              }
            />
          )}
        </div>
      )}
    </div>
  )
}
