import { Download, FileDown, ImagePlus, Printer, RotateCw, Trash2, Upload } from 'lucide-react'
import { PDFDocument } from '@cantoo/pdf-lib'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, Dispatch, SetStateAction } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/tools/image/imageUtils'
import { useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'

type CardFormat = 'id-card' | 'passport' | 'driver-license'
type LayoutMode = 'vertical' | 'horizontal'
type ColorFilter = 'original' | 'grayscale' | 'bw-scan'

interface UploadedImage {
  url: string
  img: HTMLImageElement
  name: string
  rotation: number
}

// A4 dimensions in mm & 300 DPI pixels (exact standard)
const A4_MM_W = 210
const A4_MM_H = 297
const DPI_PREVIEW = 100
const DPI_EXPORT = 300

const CARD_SPECS: Record<
  CardFormat,
  { mmW: number; mmH: number; radiusMm: number; label: Record<LocaleId, string> }
> = {
  'id-card': {
    mmW: 85.6,
    mmH: 54.0,
    radiusMm: 3.18,
    label: {
      en: 'ID / Bank Card (ISO ID-1 · 85.6 × 54 mm)',
      'zh-CN': '二代身份证 / 银行卡 (85.6 × 54 mm)',
      ja: 'マイナンバー・免許証 (85.6 × 54 mm)',
    },
  },
  passport: {
    mmW: 125.0,
    mmH: 88.0,
    radiusMm: 2.0,
    label: {
      en: 'Passport Bio Page (125 × 88 mm)',
      'zh-CN': '护照信息页 (125 × 88 mm)',
      ja: 'パスポート見開き (125 × 88 mm)',
    },
  },
  'driver-license': {
    mmW: 88.0,
    mmH: 60.0,
    radiusMm: 2.0,
    label: {
      en: 'Driver License / Permit (88 × 60 mm)',
      'zh-CN': '驾照 / 社保卡标准页 (88 × 60 mm)',
      ja: '大型カード・許可証 (88 × 60 mm)',
    },
  },
}

const WATERMARK_PRESETS: Record<LocaleId, string[]> = {
  en: [
    'FOR IDENTITY VERIFICATION ONLY — INVALID FOR OTHER USES',
    'FOR BANK ACCOUNT OPENING ONLY',
    'FOR APARTMENT RENTAL APPLICATION ONLY',
    'COPY FOR HR ONBOARDING ONLY',
  ],
  'zh-CN': [
    '仅供办理 XX 业务使用，他用无效',
    '仅供房屋租赁备案使用，再次复印无效',
    '仅供入职核验使用，他用无效',
    '仅供银行开户核验使用，复印无效',
  ],
  ja: [
    '本人確認専用・他用途への転用禁止',
    '賃貸契約手続き専用・コピー無効',
    '口座開設審査専用・他用途使用不可',
    '入社手続き専用・二次利用禁止',
  ],
}

const COPY: Record<
  LocaleId,
  {
    uploadsTitle: string
    frontLabel: string
    backLabel: string
    pickFront: string
    pickBack: string
    rotate: string
    clear: string
    layoutTitle: string
    cardFormat: string
    layoutMode: string
    layoutVertical: string
    layoutHorizontal: string
    colorFilter: string
    filterOriginal: string
    filterGray: string
    filterScan: string
    showCutGuides: string
    watermarkTitle: string
    enableWatermark: string
    watermarkText: string
    watermarkPresets: string
    wmColor: string
    wmOpacity: string
    wmSize: string
    wmAngle: string
    wmSpacing: string
    wmScope: string
    scopeFullPage: string
    scopeCardsOnly: string
    previewTitle: string
    exportPng: string
    exportPdf: string
    printA4: string
    emptyFrontHint: string
    emptyBackHint: string
    realScaleBadge: string
    uploadError: string
  }
> = {
  en: {
    uploadsTitle: '1. Upload Front & Back Photos',
    frontLabel: 'Front Side',
    backLabel: 'Back Side (Optional)',
    pickFront: 'Select Front Image',
    pickBack: 'Select Back Image',
    rotate: 'Rotate 90°',
    clear: 'Remove',
    layoutTitle: '2. A4 Print Scale & Scan Style',
    cardFormat: 'Physical Document Size (1:1)',
    layoutMode: 'A4 Placement',
    layoutVertical: 'Stacked Vertically (Top / Bottom)',
    layoutHorizontal: 'Side by Side',
    colorFilter: 'Photocopy Tone',
    filterOriginal: 'Original Color',
    filterGray: 'Grayscale Photocopy',
    filterScan: 'High-Contrast B&W Scan',
    showCutGuides: 'Show Subtle Card Border',
    watermarkTitle: '3. Anti-Theft Safety Watermark',
    enableWatermark: 'Enable Safety Watermark',
    watermarkText: 'Watermark Text',
    watermarkPresets: 'Quick Templates',
    wmColor: 'Color',
    wmOpacity: 'Opacity',
    wmSize: 'Font Size',
    wmAngle: 'Angle',
    wmSpacing: 'Tile Density',
    wmScope: 'Coverage',
    scopeFullPage: 'Entire A4 Sheet',
    scopeCardsOnly: 'Over Cards Only',
    previewTitle: 'A4 Sheet Preview (210 × 297 mm)',
    exportPng: 'Download 300 DPI PNG',
    exportPdf: 'Download A4 PDF',
    printA4: 'Print A4',
    emptyFrontHint: 'Front side (85.6 × 54 mm)',
    emptyBackHint: 'Back side (optional)',
    realScaleBadge: '1:1 A4 @ 300 DPI',
    uploadError: 'Failed to decode image file. Please select a valid PNG, JPEG, or WebP photo.',
  },
  'zh-CN': {
    uploadsTitle: '1. 导入证件正反面照片',
    frontLabel: '正面 / 人像面',
    backLabel: '反面 / 国徽面（可选）',
    pickFront: '选择正面照片',
    pickBack: '选择反面照片',
    rotate: '旋转 90°',
    clear: '移除',
    layoutTitle: '2. A4 真实物理尺寸与复印色调',
    cardFormat: '物理尺寸规格（1:1 打印比例）',
    layoutMode: 'A4 排布方式',
    layoutVertical: '上下居中排版（推荐）',
    layoutHorizontal: '左右并排排版',
    colorFilter: '复印件色调',
    filterOriginal: '保留原彩',
    filterGray: '黑白灰阶复印件',
    filterScan: '高对比度扫描增强',
    showCutGuides: '显示细边框线',
    watermarkTitle: '3. 防盗专用安全水印',
    enableWatermark: '开启防盗斜向水印',
    watermarkText: '水印文字内容',
    watermarkPresets: '常用场景模板',
    wmColor: '水印颜色',
    wmOpacity: '不透明度',
    wmSize: '字号大小',
    wmAngle: '倾斜角度',
    wmSpacing: '平铺间距',
    wmScope: '覆盖范围',
    scopeFullPage: '平铺整张 A4 纸',
    scopeCardsOnly: '仅覆盖证件区域',
    previewTitle: 'A4 纸张实时预览（210 × 297 mm）',
    exportPng: '下载 300 DPI 高清 PNG',
    exportPdf: '导出标准 A4 PDF',
    printA4: '直接打印 A4',
    emptyFrontHint: '正面区域（点击左侧导入）',
    emptyBackHint: '反面区域（可选导入）',
    realScaleBadge: 'A4 1:1 · 300 DPI',
    uploadError: '无法解析所选图片文件，请选择有效的 PNG、JPEG 或 WebP 证件照片。',
  },
  ja: {
    uploadsTitle: '1. 表面・裏面の画像を選択',
    frontLabel: '表面',
    backLabel: '裏面（任意）',
    pickFront: '表面を選択',
    pickBack: '裏面を選択',
    rotate: '90°回転',
    clear: '削除',
    layoutTitle: '2. A4 実寸レイアウト＆色調',
    cardFormat: '実寸サイズ（1:1 印刷比率）',
    layoutMode: 'A4 配置',
    layoutVertical: '上下中央配置（推奨）',
    layoutHorizontal: '左右並列配置',
    colorFilter: 'コピー色調',
    filterOriginal: 'カラーそのまま',
    filterGray: 'グレースケール',
    filterScan: '高コントラストスキャン風',
    showCutGuides: '枠線を表示',
    watermarkTitle: '3. 悪用防止透かし（ウォーターマーク）',
    enableWatermark: '透かしを有効にする',
    watermarkText: '透かしテキスト',
    watermarkPresets: '定型テンプレート',
    wmColor: '文字色',
    wmOpacity: '不透明度',
    wmSize: '文字サイズ',
    wmAngle: '角度',
    wmSpacing: '間隔',
    wmScope: '適用範囲',
    scopeFullPage: 'A4 全面',
    scopeCardsOnly: 'カード領域のみ',
    previewTitle: 'A4 用紙プレビュー（210 × 297 mm）',
    exportPng: '300 DPI PNG 保存',
    exportPdf: 'A4 PDF 保存',
    printA4: 'A4 印刷',
    emptyFrontHint: '表面プレースホルダー',
    emptyBackHint: '裏面プレースホルダー（任意）',
    realScaleBadge: 'A4 実寸 · 300 DPI',
    uploadError: '画像を読み込めませんでした。有効な PNG / JPEG / WebP ファイルを選択してください。',
  },
}

function mmToPx(mm: number, dpi: number): number {
  return (mm / 25.4) * dpi
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  entry: UploadedImage,
  x: number,
  y: number,
  w: number,
  h: number,
  filter: ColorFilter,
) {
  const { img, rotation } = entry
  const rotRad = (rotation * Math.PI) / 180
  const swapped = rotation % 180 !== 0
  const natW = img.naturalWidth || img.width
  const natH = img.naturalHeight || img.height
  if (natW <= 0 || natH <= 0 || w <= 0 || h <= 0) return

  const srcW = swapped ? natH : natW
  const srcH = swapped ? natW : natH

  if (filter === 'original') {
    const scale = Math.max(w / srcW, h / srcH)
    const drawW = natW * scale
    const drawH = natH * scale
    ctx.save()
    ctx.translate(x + w / 2, y + h / 2)
    ctx.rotate(rotRad)
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)
    ctx.restore()
    return
  }

  const offW = Math.max(1, Math.round(w))
  const offH = Math.max(1, Math.round(h))
  const off = document.createElement('canvas')
  off.width = offW
  off.height = offH
  const offCtx = off.getContext('2d', { willReadFrequently: true })
  if (!offCtx) return

  const scale = Math.max(offW / srcW, offH / srcH)
  const drawW = natW * scale
  const drawH = natH * scale
  offCtx.translate(offW / 2, offH / 2)
  offCtx.rotate(rotRad)
  offCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)

  const imgData = offCtx.getImageData(0, 0, offW, offH)
  const data = imgData.data
  const contrast = filter === 'bw-scan' ? 1.38 : 1.06
  const brightness = filter === 'bw-scan' ? 1.08 : 1.0

  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
    let val = (gray - 128) * contrast + 128
    val = Math.min(255, Math.max(0, val)) * brightness
    const clamped = Math.min(255, Math.max(0, Math.round(val)))
    data[i] = clamped
    data[i + 1] = clamped
    data[i + 2] = clamped
  }

  offCtx.putImageData(imgData, 0, 0)
  ctx.drawImage(off, x, y, w, h)
}

function drawTiledWatermark(
  ctx: CanvasRenderingContext2D,
  bounds: { x: number; y: number; w: number; h: number },
  text: string,
  color: string,
  opacity: number,
  fontSizePx: number,
  angleDeg: number,
  spacingPx: number,
) {
  if (!text.trim()) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(bounds.x, bounds.y, bounds.w, bounds.h)
  ctx.clip()

  ctx.fillStyle = color
  ctx.globalAlpha = opacity
  ctx.font = `600 ${fontSizePx}px system-ui, -apple-system, "PingFang SC", "Hiragino Sans", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const cx = bounds.x + bounds.w / 2
  const cy = bounds.y + bounds.h / 2
  const diag = Math.hypot(bounds.w, bounds.h)
  const textWidth = Math.max(ctx.measureText(text).width, fontSizePx * 4)
  const stepX = textWidth + spacingPx * 1.15
  const stepY = fontSizePx + spacingPx

  ctx.translate(cx, cy)
  ctx.rotate((angleDeg * Math.PI) / 180)

  let rowIdx = 0
  for (let y = -diag / 2 - stepY; y <= diag / 2 + stepY; y += stepY) {
    const offset = rowIdx % 2 === 0 ? 0 : stepX / 2
    for (let x = -diag / 2 - stepX; x <= diag / 2 + stepX; x += stepX) {
      ctx.fillText(text, x + offset, y)
    }
    rowIdx++
  }

  ctx.restore()
}

export function IdCardA4WatermarkTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const frontInputRef = useRef<HTMLInputElement | null>(null)
  const backInputRef = useRef<HTMLInputElement | null>(null)

  const [front, setFront] = useState<UploadedImage | null>(null)
  const [back, setBack] = useState<UploadedImage | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [cardFormat, setCardFormat] = useState<CardFormat>('id-card')
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('vertical')
  const [colorFilter, setColorFilter] = useState<ColorFilter>('original')
  const [showBorder, setShowBorder] = useState(true)

  const [enableWatermark, setEnableWatermark] = useState(true)
  const [watermarkText, setWatermarkText] = useState<string>(WATERMARK_PRESETS[locale][0])
  const [wmColor, setWmColor] = useState('#1d4ed8')
  const [wmOpacity, setWmOpacity] = useState(0.26)
  const [wmSizePt, setWmSizePt] = useState(14)
  const [wmAngle, setWmAngle] = useState(-30)
  const [wmSpacingMm, setWmSpacingMm] = useState(18)
  const [wmScope, setWmScope] = useState<'cards' | 'page'>('cards')
  const [exportingPdf, setExportingPdf] = useState(false)
  const [dragging, setDragging] = useState(false)
  const dragDepthRef = useRef(0)

  const frontRef = useRef<UploadedImage | null>(null)
  const backRef = useRef<UploadedImage | null>(null)
  const mountedRef = useRef(true)
  frontRef.current = front
  backRef.current = back

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (frontRef.current) URL.revokeObjectURL(frontRef.current.url)
      if (backRef.current) URL.revokeObjectURL(backRef.current.url)
    }
  }, [])

  const loadFileIntoSlot = useCallback(
    (file: File, setter: Dispatch<SetStateAction<UploadedImage | null>>) => {
      setUploadError(null)
      const url = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        if (!mountedRef.current) {
          URL.revokeObjectURL(url)
          return
        }
        setter((current) => {
          if (current) URL.revokeObjectURL(current.url)
          return { url, img, name: file.name, rotation: 0 }
        })
      }
      img.onerror = () => {
        URL.revokeObjectURL(url)
        if (mountedRef.current) {
          setUploadError(copy.uploadError)
        }
      }
      img.src = url
    },
    [copy.uploadError],
  )

  const handleDroppedImages = useCallback(
    (files: File[]) => {
      const imgs = files.filter(
        (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|bmp|gif)$/i.test(f.name),
      )
      if (imgs.length === 0) return
      if (imgs.length >= 2) {
        loadFileIntoSlot(imgs[0], setFront)
        loadFileIntoSlot(imgs[1], setBack)
      } else if (!frontRef.current) {
        loadFileIntoSlot(imgs[0], setFront)
      } else {
        loadFileIntoSlot(imgs[0], setBack)
      }
    },
    [loadFileIntoSlot],
  )

  const loadUpload = (
    e: ChangeEvent<HTMLInputElement>,
    setter: Dispatch<SetStateAction<UploadedImage | null>>,
  ) => {
    const file = e.target.files?.[0]
    if (file) loadFileIntoSlot(file, setter)
    e.target.value = ''
  }

  const clearUpload = (setter: Dispatch<SetStateAction<UploadedImage | null>>) => {
    setUploadError(null)
    setter((current) => {
      if (current) URL.revokeObjectURL(current.url)
      return null
    })
  }

  const hasAnyUpload = Boolean(front || back)
  const relayScope = useToolRelayScope()
  const relayTargetId = relayScope ? relayScope.toolId : 'id-card-a4-watermark'
  const relayEnabled = !hasAnyUpload && (relayScope ? relayScope.isPrimaryStage : true)

  useRelayedFiles(
    relayTargetId,
    (files) => {
      handleDroppedImages(files)
    },
    { disabled: !relayEnabled },
  )

  const renderToCanvas = (canvas: HTMLCanvasElement, dpi: number, isExport = false) => {
    const W = Math.round(mmToPx(A4_MM_W, dpi))
    const H = Math.round(mmToPx(A4_MM_H, dpi))
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // White A4 background
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, W, H)

    const spec = CARD_SPECS[cardFormat]
    let cardW = mmToPx(spec.mmW, dpi)
    let cardH = mmToPx(spec.mmH, dpi)
    const radius = mmToPx(spec.radiusMm, dpi)

    // Ensure side-by-side fits comfortably within A4 width with 12mm margin
    const marginX = mmToPx(12, dpi)
    const gap = mmToPx(14, dpi)
    if (layoutMode === 'horizontal' && cardW * 2 + gap + marginX * 2 > W) {
      const shrink = (W - marginX * 2 - gap) / (cardW * 2)
      cardW *= shrink
      cardH *= shrink
    }

    const slots: Array<{ x: number; y: number; w: number; h: number; entry: UploadedImage | null; hint: string }> =
      layoutMode === 'vertical'
        ? [
            {
              x: (W - cardW) / 2,
              y: mmToPx(42, dpi),
              w: cardW,
              h: cardH,
              entry: front,
              hint: copy.emptyFrontHint,
            },
            {
              x: (W - cardW) / 2,
              y: mmToPx(42, dpi) + cardH + mmToPx(24, dpi),
              w: cardW,
              h: cardH,
              entry: back,
              hint: copy.emptyBackHint,
            },
          ]
        : [
            {
              x: (W - (cardW * 2 + gap)) / 2,
              y: mmToPx(52, dpi),
              w: cardW,
              h: cardH,
              entry: front,
              hint: copy.emptyFrontHint,
            },
            {
              x: (W - (cardW * 2 + gap)) / 2 + cardW + gap,
              y: mmToPx(52, dpi),
              w: cardW,
              h: cardH,
              entry: back,
              hint: copy.emptyBackHint,
            },
          ]

    const fontSizePx = (wmSizePt / 72) * dpi
    const spacingPx = mmToPx(wmSpacingMm, dpi)

    for (const slot of slots) {
      if (slot.entry) {
        ctx.save()
        drawRoundedRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius)
        ctx.clip()
        drawCoverImage(ctx, slot.entry, slot.x, slot.y, slot.w, slot.h, colorFilter)
        if (enableWatermark && wmScope === 'cards') {
          drawTiledWatermark(
            ctx,
            { x: slot.x, y: slot.y, w: slot.w, h: slot.h },
            watermarkText,
            wmColor,
            wmOpacity,
            fontSizePx,
            wmAngle,
            spacingPx,
          )
        }
        ctx.restore()
      } else if (!isExport) {
        // Placeholder card box (preview only)
        ctx.save()
        drawRoundedRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius)
        ctx.fillStyle = '#f8fafc'
        ctx.fill()
        ctx.setLineDash([mmToPx(2, dpi), mmToPx(1.5, dpi)])
        ctx.strokeStyle = '#cbd5e1'
        ctx.lineWidth = Math.max(1, dpi / 100)
        ctx.stroke()
        ctx.fillStyle = '#94a3b8'
        ctx.font = `500 ${Math.round(mmToPx(3.6, dpi))}px system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(slot.hint, slot.x + slot.w / 2, slot.y + slot.h / 2)
        ctx.restore()
      }

      if (showBorder && slot.entry) {
        ctx.save()
        drawRoundedRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius)
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)'
        ctx.lineWidth = Math.max(1, dpi / 140)
        ctx.stroke()
        ctx.restore()
      }
    }

    if (enableWatermark && wmScope === 'page') {
      drawTiledWatermark(
        ctx,
        { x: 0, y: 0, w: W, h: H },
        watermarkText,
        wmColor,
        wmOpacity,
        fontSizePx,
        wmAngle,
        spacingPx,
      )
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    renderToCanvas(canvas, DPI_PREVIEW)
  })

  const buildHighResCanvas = (): HTMLCanvasElement => {
    const offscreen = document.createElement('canvas')
    renderToCanvas(offscreen, DPI_EXPORT, true)
    return offscreen
  }

  const handleDownloadPng = () => {
    if (!hasAnyUpload) return
    const canvas = buildHighResCanvas()
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'panetool-id-a4-300dpi.png')
    }, 'image/png')
  }

  const handleDownloadPdf = async () => {
    if (!hasAnyUpload) return
    setExportingPdf(true)
    try {
      const canvas = buildHighResCanvas()
      const pngBytes = await new Promise<Uint8Array>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (!blob) return reject(new Error('Canvas export failed'))
          blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject)
        }, 'image/png')
      })

      const pdfDoc = await PDFDocument.create()
      // Standard A4 size in PDF points: 595.28 x 841.89 pt
      const page = pdfDoc.addPage([595.28, 841.89])
      const pngImage = await pdfDoc.embedPng(pngBytes)
      page.drawImage(pngImage, { x: 0, y: 0, width: 595.28, height: 841.89 })
      const pdfBytes = await pdfDoc.save()
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' })
      downloadBlob(blob, 'panetool-id-a4.pdf')
    } finally {
      setExportingPdf(false)
    }
  }

  const handlePrint = () => {
    if (!hasAnyUpload) return
    const canvas = buildHighResCanvas()
    const dataUrl = canvas.toDataURL('image/png')
    const win = window.open('', '_blank')
    if (!win) return
    win.document.write(
      `<!doctype html><html><head><title>A4 Print</title><style>@page{size:A4 portrait;margin:0}body{margin:0;display:flex;justify-content:center}img{width:210mm;height:297mm;display:block}</style></head><body><img src="${dataUrl}" onload="window.print();"/></body></html>`,
    )
    win.document.close()
  }

  const filterOptions: Array<{ id: ColorFilter; label: string }> = [
    { id: 'original', label: copy.filterOriginal },
    { id: 'grayscale', label: copy.filterGray },
    { id: 'bw-scan', label: copy.filterScan },
  ]
  const layoutOptions: Array<{ id: LayoutMode; label: string }> = [
    { id: 'vertical', label: copy.layoutVertical },
    { id: 'horizontal', label: copy.layoutHorizontal },
  ]
  const scopeOptions: Array<{ id: 'cards' | 'page'; label: string }> = [
    { id: 'cards', label: copy.scopeCardsOnly },
    { id: 'page', label: copy.scopeFullPage },
  ]
  const activeCardSpec = CARD_SPECS[cardFormat]

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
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
        if (e.dataTransfer.files?.length) {
          handleDroppedImages(Array.from(e.dataTransfer.files))
        }
      }}
    >
      <input
        ref={frontInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => loadUpload(e, setFront)}
      />
      <input
        ref={backInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => loadUpload(e, setBack)}
      />

      {dragging && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <ImagePlus className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.uploadsTitle}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 1: EMPTY — A4 1:1 ID Print & Watermark Landing Deck
         ═══════════════════════════════════════════════════════════════ */}
      {!hasAnyUpload && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live 1:1 A4 Sheet Schematic */}
            <button
              type="button"
              onClick={() => frontInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Printer className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  A4 1:1 PRINT SHEET
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {activeCardSpec.mmW} × {activeCardSpec.mmH} mm
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {/* A4 Sheet Silhouette */}
                <div
                  className="relative flex h-full w-[56%] flex-col items-center justify-center gap-2 overflow-hidden rounded-[2px] border border-[var(--pt-border-strong)] bg-white p-3 shadow-md"
                  style={{
                    filter:
                      colorFilter === 'bw-scan'
                        ? 'grayscale(1) contrast(1.3)'
                        : colorFilter === 'grayscale'
                          ? 'grayscale(1)'
                          : undefined,
                  }}
                >
                  <div
                    className={`flex w-full items-center justify-center gap-2 ${
                      layoutMode === 'vertical' ? 'flex-col' : 'flex-row'
                    }`}
                  >
                    {[copy.frontLabel, copy.backLabel].map((label, idx) => (
                      <div
                        key={label}
                        className={`relative flex flex-col justify-between overflow-hidden rounded border border-dashed border-slate-400 bg-slate-50 p-1.5 ${
                          layoutMode === 'vertical'
                            ? cardFormat === 'passport'
                              ? 'h-14 w-24'
                              : 'h-12 w-20'
                            : 'h-11 w-16'
                        }`}
                      >
                        <span className="pt-mono text-[0.75rem] font-bold text-slate-500">
                          {idx === 0 ? 'FRONT' : 'BACK'}
                        </span>
                        <div className="space-y-0.5 opacity-60">
                          <div className="h-1 w-3/4 rounded-sm bg-slate-400" />
                          <div className="h-1 w-1/2 rounded-sm bg-slate-300" />
                        </div>
                        {enableWatermark && wmScope === 'cards' && watermarkText.trim() && (
                          <div
                            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
                            style={{ opacity: Math.max(0.22, wmOpacity) }}
                          >
                            <span
                              className="max-w-[92%] truncate text-[0.75rem] font-bold"
                              style={{ color: wmColor, transform: `rotate(${wmAngle}deg)` }}
                            >
                              {watermarkText}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {enableWatermark && wmScope === 'page' && watermarkText.trim() && (
                    <div
                      className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-3 place-items-center overflow-hidden"
                      style={{ opacity: Math.max(0.2, wmOpacity) }}
                    >
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <span
                          key={i}
                          className="max-w-[90%] truncate text-[0.75rem] font-bold"
                          style={{ color: wmColor, transform: `rotate(${wmAngle}deg)` }}
                        >
                          {watermarkText}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{copy.uploadsTitle}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {copy.pickFront} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Printer className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {copy.realScaleBadge}
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load Scale & Watermark Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2.5">
                <div className="space-y-1.5">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.cardFormat}
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {(Object.keys(CARD_SPECS) as CardFormat[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCardFormat(key)}
                        className={`cursor-pointer border px-2.5 py-1.5 text-left text-xs font-semibold transition-all ${
                          cardFormat === key
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {CARD_SPECS[key].label[locale]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {layoutOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLayoutMode(opt.id)}
                      className={`cursor-pointer border px-2 py-1.5 text-xs font-semibold transition-colors ${
                        layoutMode === opt.id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {filterOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setColorFilter(opt.id)}
                      className={`cursor-pointer border px-2 py-1.5 text-xs font-semibold transition-colors ${
                        colorFilter === opt.id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5 pt-0.5">
                  <ToolToggle
                    checked={enableWatermark}
                    onChange={setEnableWatermark}
                    label={copy.enableWatermark}
                  />
                  {enableWatermark && (
                    <ToolInput
                      size="sm"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      className="w-full text-xs"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>panetool-id-a4.pdf</span>
                <span>210 × 297 MM</span>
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
              onClick={() => frontInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.uploadsTitle}</div>
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.realScaleBadge}</p>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              {layoutOptions.map((opt) => (
                <ToolButton
                  key={opt.id}
                  size="sm"
                  variant={layoutMode === opt.id ? 'primary' : 'secondary'}
                  onClick={() => setLayoutMode(opt.id)}
                >
                  {opt.label}
                </ToolButton>
              ))}
            </div>
          </div>

          {/* Primary CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => frontInputRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
              <span>{copy.pickFront}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={() => backInputRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
              <span>{copy.pickBack}</span>
            </ToolButton>
          </div>

          {uploadError && (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
              {uploadError}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 2: ACTIVE — A4 ID Card Watermark Studio
         ═══════════════════════════════════════════════════════════════ */}
      {hasAnyUpload && (
        <div className="grid gap-5 lg:grid-cols-[minmax(330px,0.9fr)_minmax(0,1.1fr)]">
          {/* Left: Controls */}
          <div className="flex flex-col gap-5">
            <ToolPanel title={copy.uploadsTitle}>
              {uploadError && (
                <div className="mb-3 border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                  {uploadError}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {/* Front */}
                <div className="space-y-2 border border-[var(--pt-border)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pt-label">{copy.frontLabel}</span>
                    {front && (
                      <div className="flex items-center gap-1">
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setFront((p) => (p ? { ...p, rotation: (p.rotation + 90) % 360 } : null))
                          }
                          title={copy.rotate}
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => clearUpload(setFront)}
                          title={copy.clear}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </ToolButton>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => frontInputRef.current?.click()}
                    className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-4 text-center text-xs hover:border-[var(--pt-accent)]"
                  >
                    <ImagePlus className="h-5 w-5 text-[var(--pt-accent)]" />
                    <span className="max-w-full truncate font-medium text-[var(--pt-ink)]">
                      {front ? front.name : copy.pickFront}
                    </span>
                  </button>
                </div>

                {/* Back */}
                <div className="space-y-2 border border-[var(--pt-border)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pt-label">{copy.backLabel}</span>
                    {back && (
                      <div className="flex items-center gap-1">
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setBack((p) => (p ? { ...p, rotation: (p.rotation + 90) % 360 } : null))
                          }
                          title={copy.rotate}
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => clearUpload(setBack)}
                          title={copy.clear}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </ToolButton>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => backInputRef.current?.click()}
                    className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-4 text-center text-xs hover:border-[var(--pt-accent)]"
                  >
                    <ImagePlus className="h-5 w-5 text-[var(--pt-accent)]" />
                    <span className="max-w-full truncate font-medium text-[var(--pt-ink)]">
                      {back ? back.name : copy.pickBack}
                    </span>
                  </button>
                </div>
              </div>
            </ToolPanel>

            <ToolPanel title={copy.layoutTitle}>
              <div className="space-y-3.5">
                <ToolField label={copy.cardFormat}>
                  <div className="flex flex-col gap-1.5">
                    {(Object.keys(CARD_SPECS) as CardFormat[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCardFormat(key)}
                        className={`cursor-pointer border px-2.5 py-1.5 text-left text-xs font-semibold transition-all ${
                          cardFormat === key
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {CARD_SPECS[key].label[locale]}
                      </button>
                    ))}
                  </div>
                </ToolField>

                <ToolField label={copy.layoutMode}>
                  <div className="grid grid-cols-2 gap-1.5">
                    {layoutOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLayoutMode(opt.id)}
                        className={`cursor-pointer border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          layoutMode === opt.id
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

                <ToolField label={copy.colorFilter}>
                  <div className="grid grid-cols-3 gap-1.5">
                    {filterOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setColorFilter(opt.id)}
                        className={`cursor-pointer border px-2 py-1.5 text-xs font-semibold transition-colors ${
                          colorFilter === opt.id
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

                <ToolToggle
                  checked={showBorder}
                  onChange={setShowBorder}
                  label={copy.showCutGuides}
                />
              </div>
            </ToolPanel>

            <ToolPanel title={copy.watermarkTitle}>
              <div className="space-y-3.5">
                <ToolToggle
                  checked={enableWatermark}
                  onChange={setEnableWatermark}
                  label={copy.enableWatermark}
                />

                {enableWatermark && (
                  <>
                    <ToolField label={copy.watermarkText}>
                      <ToolInput
                        value={watermarkText}
                        onChange={(e) => setWatermarkText(e.target.value)}
                      />
                    </ToolField>

                    <ToolField label={copy.watermarkPresets}>
                      <div className="flex flex-wrap gap-1.5">
                        {WATERMARK_PRESETS[locale].map((preset) => (
                          <ToolButton
                            key={preset}
                            variant="ghost"
                            size="sm"
                            onClick={() => setWatermarkText(preset)}
                          >
                            {preset.slice(0, 18)}
                            {preset.length > 18 ? '…' : ''}
                          </ToolButton>
                        ))}
                      </div>
                    </ToolField>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <ToolField label={copy.wmScope}>
                        <div className="grid grid-cols-2 gap-1.5">
                          {scopeOptions.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setWmScope(opt.id)}
                              className={`cursor-pointer border px-2 py-1.5 text-xs font-semibold transition-colors ${
                                wmScope === opt.id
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

                      <ToolField label={copy.wmColor}>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={wmColor}
                            onChange={(e) => setWmColor(e.target.value)}
                            className="h-9 w-12 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                          />
                          <ToolInput
                            value={wmColor}
                            onChange={(e) => setWmColor(e.target.value)}
                            className="pt-mono flex-1"
                          />
                        </div>
                      </ToolField>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <ToolField label={`${copy.wmOpacity}: ${Math.round(wmOpacity * 100)}%`}>
                        <input
                          type="range"
                          min={8}
                          max={75}
                          value={Math.round(wmOpacity * 100)}
                          onChange={(e) => setWmOpacity(Number(e.target.value) / 100)}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                      <ToolField label={`${copy.wmSize}: ${wmSizePt} pt`}>
                        <input
                          type="range"
                          min={8}
                          max={28}
                          value={wmSizePt}
                          onChange={(e) => setWmSizePt(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                      <ToolField label={`${copy.wmAngle}: ${wmAngle}°`}>
                        <input
                          type="range"
                          min={-60}
                          max={60}
                          value={wmAngle}
                          onChange={(e) => setWmAngle(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                      <ToolField label={`${copy.wmSpacing}: ${wmSpacingMm} mm`}>
                        <input
                          type="range"
                          min={8}
                          max={40}
                          value={wmSpacingMm}
                          onChange={(e) => setWmSpacingMm(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>
                    </div>
                  </>
                )}
              </div>
            </ToolPanel>
          </div>

          {/* Right: Live A4 Preview */}
          <ToolPanel
            title={copy.previewTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="accent">{copy.realScaleBadge}</ToolBadge>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={handlePrint}
                  disabled={!hasAnyUpload}
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{copy.printA4}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={handleDownloadPng}
                  disabled={!hasAnyUpload}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportPng}</span>
                </ToolButton>
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleDownloadPdf}
                  disabled={exportingPdf || !hasAnyUpload}
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>{copy.exportPdf}</span>
                </ToolButton>
              </div>
            }
          >
            <div className="flex justify-center bg-[var(--pt-surface-alt)] p-4">
              <canvas
                ref={canvasRef}
                className="h-auto w-full max-w-[460px] border border-[var(--pt-border)] bg-white shadow-md"
              />
            </div>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
