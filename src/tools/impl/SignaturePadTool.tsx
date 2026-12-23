import {
  Check,
  Copy,
  Download,
  PenTool,
  Redo2,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/tools/image/imageUtils'

interface StrokePoint {
  x: number
  y: number
  t: number
  pressure: number
}

interface Stroke {
  color: string
  baseWidth: number
  points: StrokePoint[]
}

type PadMode = 'draw' | 'type'
type BgPreset = 'transparent' | 'white' | 'cream'

interface TypedFontOption {
  id: string
  label: string
  family: string
  italic?: boolean
}

const TYPED_FONTS: TypedFontOption[] = [
  { id: 'snell', label: 'Calligraphy', family: '"Snell Roundhand", "Apple Chancery", "Brush Script MT", cursive' },
  { id: 'script', label: 'Brush Script', family: '"Brush Script MT", "Segoe Script", "Comic Sans MS", cursive' },
  { id: 'serif', label: 'Editorial Italic', family: '"Playfair Display", Georgia, "Times New Roman", serif', italic: true },
  { id: 'cjk-serif', label: 'Ink Serif / 楷宋', family: '"Kaiti SC", "STKaiti", "YuMincho", "Hiragino Mincho ProN", Georgia, serif' },
]

const INK_PRESETS = [
  { color: '#111827', name: 'Carbon' },
  { color: '#1D3557', name: 'Fountain Blue' },
  { color: '#1E40AF', name: 'Royal Blue' },
  { color: '#991B1B', name: 'Seal Red' },
  { color: '#065F46', name: 'Forest Ink' },
]

const CANVAS_W = 960
const CANVAS_H = 380

interface Copy {
  modeDraw: string
  modeType: string
  eyebrow: string
  title: string
  controlsTitle: string
  inkColor: string
  strokeWidth: string
  smoothing: string
  bgLabel: string
  bgTransparent: string
  bgWhite: string
  bgCream: string
  trimToggle: string
  showGuide: string
  undo: string
  redo: string
  clear: string
  exportPng: string
  exportSvg: string
  copyPng: string
  copied: string
  drawHint: string
  typedLabel: string
  typedPlaceholder: string
  fontStyle: string
  fontSize: string
  slant: string
  strokesStat: string
  pointsStat: string
  sizeStat: string
  emptyError: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    modeDraw: 'Freehand Draw',
    modeType: 'Typed Signature',
    eyebrow: 'A-34 · Vector & Raster Ink',
    title: 'Signature Canvas',
    controlsTitle: 'Pen & Export Controls',
    inkColor: 'Ink Color',
    strokeWidth: 'Nib Thickness',
    smoothing: 'Velocity Taper',
    bgLabel: 'Export Background',
    bgTransparent: 'Transparent',
    bgWhite: 'White',
    bgCream: 'Paper Cream',
    trimToggle: 'Auto-trim empty margins on export',
    showGuide: 'Show signature baseline',
    undo: 'Undo',
    redo: 'Redo',
    clear: 'Clear',
    exportPng: 'Download PNG',
    exportSvg: 'Download SVG',
    copyPng: 'Copy PNG',
    copied: 'Copied',
    drawHint: 'Sign here with mouse, trackpad, touch, or stylus',
    typedLabel: 'Signature Text',
    typedPlaceholder: 'Alex Rivera',
    fontStyle: 'Script Style',
    fontSize: 'Text Size',
    slant: 'Slant Angle',
    strokesStat: 'Strokes',
    pointsStat: 'Sample Points',
    sizeStat: 'Export Size',
    emptyError: 'Draw or enter a signature first.',
  },
  'zh-CN': {
    modeDraw: '手绘签名',
    modeType: '文字艺术签',
    eyebrow: 'A-34 · 矢量与透明图章',
    title: '电子手写签名板',
    controlsTitle: '笔锋与导出设置',
    inkColor: '墨水颜色',
    strokeWidth: '笔迹粗细',
    smoothing: '速度笔锋变化',
    bgLabel: '导出背景',
    bgTransparent: '透明底 (PNG)',
    bgWhite: '纯白底',
    bgCream: '信纸米白',
    trimToggle: '导出时自动裁切四周留白',
    showGuide: '显示签名基线参考',
    undo: '撤销',
    redo: '重做',
    clear: '清空',
    exportPng: '下载 PNG',
    exportSvg: '下载 SVG',
    copyPng: '复制 PNG',
    copied: '已复制',
    drawHint: '请在此处使用鼠标、触控板、手指或手写笔签字',
    typedLabel: '签名文字',
    typedPlaceholder: '林清远 / Alex Rivera',
    fontStyle: '手写体风格',
    fontSize: '字号大小',
    slant: '倾斜角度',
    strokesStat: '笔画数',
    pointsStat: '采样点数',
    sizeStat: '导出尺寸',
    emptyError: '请先手写或输入签名内容。',
  },
  ja: {
    modeDraw: '手書きサイン',
    modeType: 'テキスト署名',
    eyebrow: 'A-34 · 透過PNG＆SVG署名',
    title: '電子サインキャンバス',
    controlsTitle: 'ペン・書き出し設定',
    inkColor: 'インク色',
    strokeWidth: 'ペンの太さ',
    smoothing: '筆圧・速度強弱',
    bgLabel: '書き出し背景',
    bgTransparent: '透過 (PNG)',
    bgWhite: '白背景',
    bgCream: '紙クリーム',
    trimToggle: '書き出し時に余白を自動トリミング',
    showGuide: '署名ガイド線を表示',
    undo: '元に戻す',
    redo: 'やり直す',
    clear: 'クリア',
    exportPng: 'PNG 保存',
    exportSvg: 'SVG 保存',
    copyPng: 'PNG コピー',
    copied: 'コピー済み',
    drawHint: 'マウス・タッチ・スタイラスでここに署名してください',
    typedLabel: '署名テキスト',
    typedPlaceholder: '山田 太郎 / Taro Yamada',
    fontStyle: '書体スタイル',
    fontSize: '文字サイズ',
    slant: '傾き角度',
    strokesStat: '画数',
    pointsStat: 'ポイント数',
    sizeStat: '書き出しサイズ',
    emptyError: '先に署名を描くか入力してください。',
  },
}

function getBgFill(bg: BgPreset): string | null {
  if (bg === 'white') return '#FFFFFF'
  if (bg === 'cream') return '#FBF8F1'
  return null
}

function segmentWidth(
  prev: StrokePoint,
  curr: StrokePoint,
  baseWidth: number,
  taperStrength: number,
): number {
  const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y)
  const dt = Math.max(1, curr.t - prev.t)
  const velocity = dist / dt // px/ms
  const pressureFactor = curr.pressure > 0 && curr.pressure !== 0.5 ? 0.5 + curr.pressure : 1
  const velocityFactor = 1 - Math.min(0.62, velocity * 0.24 * taperStrength)
  return Math.max(1, baseWidth * pressureFactor * velocityFactor)
}

function renderStrokesToContext(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  taperStrength: number,
  offsetX = 0,
  offsetY = 0,
) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (const stroke of strokes) {
    const pts = stroke.points
    if (pts.length === 0) continue

    ctx.fillStyle = stroke.color
    ctx.strokeStyle = stroke.color

    if (pts.length === 1) {
      ctx.beginPath()
      ctx.arc(pts[0].x - offsetX, pts[0].y - offsetY, stroke.baseWidth / 2, 0, Math.PI * 2)
      ctx.fill()
      continue
    }

    let prevWidth = stroke.baseWidth
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1]
      const p1 = pts[i]
      const midX = (p0.x + p1.x) / 2 - offsetX
      const midY = (p0.y + p1.y) / 2 - offsetY
      const prevMidX = i === 1 ? p0.x - offsetX : (pts[i - 2].x + p0.x) / 2 - offsetX
      const prevMidY = i === 1 ? p0.y - offsetY : (pts[i - 2].y + p0.y) / 2 - offsetY

      const targetW = segmentWidth(p0, p1, stroke.baseWidth, taperStrength)
      const w = prevWidth * 0.65 + targetW * 0.35
      prevWidth = w

      ctx.beginPath()
      ctx.lineWidth = w
      ctx.moveTo(prevMidX, prevMidY)
      ctx.quadraticCurveTo(p0.x - offsetX, p0.y - offsetY, midX, midY)
      ctx.stroke()
    }

    const last = pts[pts.length - 1]
    const prev = pts[pts.length - 2]
    ctx.beginPath()
    ctx.lineWidth = prevWidth
    ctx.moveTo((prev.x + last.x) / 2 - offsetX, (prev.y + last.y) / 2 - offsetY)
    ctx.lineTo(last.x - offsetX, last.y - offsetY)
    ctx.stroke()
  }
}

function computeStrokesBounds(strokes: Stroke[], pad = 20) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const stroke of strokes) {
    const r = stroke.baseWidth + pad
    for (const p of stroke.points) {
      if (p.x - r < minX) minX = p.x - r
      if (p.y - r < minY) minY = p.y - r
      if (p.x + r > maxX) maxX = p.x + r
      if (p.y + r > maxY) maxY = p.y + r
    }
  }

  if (!Number.isFinite(minX)) {
    return { x: 0, y: 0, width: CANVAS_W, height: CANVAS_H }
  }

  const x = Math.max(0, Math.floor(minX))
  const y = Math.max(0, Math.floor(minY))
  const width = Math.max(40, Math.min(CANVAS_W - x, Math.ceil(maxX - x)))
  const height = Math.max(40, Math.min(CANVAS_H - y, Math.ceil(maxY - y)))
  return { x, y, width, height }
}

function buildDrawSvg(strokes: Stroke[], bg: BgPreset, trim: boolean): string {
  const box = trim ? computeStrokesBounds(strokes, 18) : { x: 0, y: 0, width: CANVAS_W, height: CANVAS_H }
  const bgFill = getBgFill(bg)
  const paths: string[] = []

  for (const stroke of strokes) {
    const pts = stroke.points
    if (pts.length === 0) continue
    if (pts.length === 1) {
      const cx = (pts[0].x - box.x).toFixed(1)
      const cy = (pts[0].y - box.y).toFixed(1)
      paths.push(`<circle cx="${cx}" cy="${cy}" r="${(stroke.baseWidth / 2).toFixed(1)}" fill="${stroke.color}"/>`)
      continue
    }
    let d = `M ${(pts[0].x - box.x).toFixed(1)} ${(pts[0].y - box.y).toFixed(1)}`
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1]
      const p1 = pts[i]
      const mx = ((p0.x + p1.x) / 2 - box.x).toFixed(1)
      const my = ((p0.y + p1.y) / 2 - box.y).toFixed(1)
      d += ` Q ${(p0.x - box.x).toFixed(1)} ${(p0.y - box.y).toFixed(1)} ${mx} ${my}`
    }
    const last = pts[pts.length - 1]
    d += ` L ${(last.x - box.x).toFixed(1)} ${(last.y - box.y).toFixed(1)}`
    paths.push(
      `<path d="${d}" fill="none" stroke="${stroke.color}" stroke-width="${stroke.baseWidth.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}" viewBox="0 0 ${box.width} ${box.height}">`,
    bgFill ? `  <rect width="100%" height="100%" fill="${bgFill}"/>` : '',
    ...paths.map((p) => `  ${p}`),
    '</svg>',
  ]
    .filter(Boolean)
    .join('\n')
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function scanAlphaBounds(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pad = 24,
) {
  const pixels = ctx.getImageData(0, 0, width, height).data
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX >= minX && maxY >= minY) {
    const x = Math.max(0, minX - pad)
    const y = Math.max(0, minY - pad)
    const boxW = Math.max(1, Math.min(width - x, maxX - minX + 1 + pad * 2))
    const boxH = Math.max(1, Math.min(height - y, maxY - minY + 1 + pad * 2))
    return { x, y, width: boxW, height: boxH }
  }
  return { x: 0, y: 0, width, height }
}

function computeTypedBounds(
  text: string,
  font: TypedFontOption,
  fontSize: number,
  slant: number,
  pad = 24,
) {
  const trimmed = text.trim()
  if (!trimmed || typeof document === 'undefined') {
    return { x: 0, y: 0, width: CANVAS_W, height: CANVAS_H }
  }
  const tmp = document.createElement('canvas')
  tmp.width = CANVAS_W
  tmp.height = CANVAS_H
  const tctx = tmp.getContext('2d')
  if (!tctx) {
    return { x: 0, y: 0, width: CANVAS_W, height: CANVAS_H }
  }
  tctx.fillStyle = '#000000'
  tctx.font = `${font.italic ? 'italic ' : ''}${fontSize}px ${font.family}`
  tctx.textAlign = 'center'
  tctx.textBaseline = 'middle'
  tctx.translate(CANVAS_W / 2, CANVAS_H / 2)
  tctx.transform(1, 0, -Math.tan((slant * Math.PI) / 180), 1, 0, 0)
  tctx.fillText(trimmed, 0, 0)
  return scanAlphaBounds(tctx, CANVAS_W, CANVAS_H, pad)
}

function buildTypedSvg(
  text: string,
  font: TypedFontOption,
  fontSize: number,
  slant: number,
  color: string,
  bg: BgPreset,
  trim: boolean,
): string {
  const bgFill = getBgFill(bg)
  const w = CANVAS_W
  const h = CANVAS_H
  const box = trim
    ? computeTypedBounds(text, font, fontSize, slant, 24)
    : { x: 0, y: 0, width: w, height: h }
  const fontStyle = font.italic ? 'italic' : 'normal'
  const tx = w / 2 - box.x
  const ty = h / 2 - box.y
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}" viewBox="0 0 ${box.width} ${box.height}">`,
    bgFill ? `  <rect width="100%" height="100%" fill="${bgFill}"/>` : '',
    `  <text x="${w / 2}" y="${h / 2 + fontSize * 0.28}" text-anchor="middle" fill="${color}" font-size="${fontSize}" font-style="${fontStyle}" font-family="${escapeXml(font.family)}" transform="translate(${tx} ${ty}) skewX(${-slant}) translate(${-w / 2} ${-h / 2})">${escapeXml(text)}</text>`,
    '</svg>',
  ]
    .filter(Boolean)
    .join('\n')
}

export function SignaturePadTool() {
  const copy = useLocalizedCopy(COPY)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const activeStrokeRef = useRef<Stroke | null>(null)

  const [mode, setMode] = useState<PadMode>('draw')
  const [history, setHistory] = useState<{ strokes: Stroke[]; redoStack: Stroke[] }>({
    strokes: [],
    redoStack: [],
  })
  const { strokes, redoStack } = history
  const [inkColor, setInkColor] = useState('#111827')
  const [strokeWidth, setStrokeWidth] = useState(4.5)
  const [taperStrength, setTaperStrength] = useState(0.85)
  const [bgPreset, setBgPreset] = useState<BgPreset>('transparent')
  const [trimExport, setTrimExport] = useState(true)
  const [showGuide, setShowGuide] = useState(true)

  const [typedText, setTypedText] = useState('')
  const [typedFontId, setTypedFontId] = useState(TYPED_FONTS[0].id)
  const [typedSize, setTypedSize] = useState(96)
  const [typedSlant, setTypedSlant] = useState(8)
  const [copied, setCopied] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const selectedFont = useMemo(
    () => TYPED_FONTS.find((f) => f.id === typedFontId) ?? TYPED_FONTS[0],
    [typedFontId],
  )

  const totalPoints = useMemo(
    () => strokes.reduce((sum, s) => sum + s.points.length, 0),
    [strokes],
  )

  const exportBox = useMemo(() => {
    if (!trimExport) {
      return { x: 0, y: 0, width: CANVAS_W, height: CANVAS_H }
    }
    if (mode === 'draw' && strokes.length > 0) {
      return computeStrokesBounds(strokes, 20)
    }
    if (mode === 'type' && typedText.trim().length > 0) {
      return computeTypedBounds(typedText, selectedFont, typedSize, typedSlant, 24)
    }
    return { x: 0, y: 0, width: CANVAS_W, height: CANVAS_H }
  }, [mode, trimExport, strokes, typedText, selectedFont, typedSize, typedSlant])

  const redrawCanvas = useCallback(
    (extraStroke?: Stroke | null) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)

      const bgFill = getBgFill(bgPreset)
      if (bgFill) {
        ctx.fillStyle = bgFill
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
      }

      if (showGuide) {
        ctx.save()
        ctx.strokeStyle = 'rgba(128, 128, 128, 0.28)'
        ctx.lineWidth = 1.5
        ctx.setLineDash([6, 6])
        ctx.beginPath()
        ctx.moveTo(48, CANVAS_H - 86)
        ctx.lineTo(CANVAS_W - 48, CANVAS_H - 86)
        ctx.stroke()
        ctx.restore()
      }

      if (mode === 'draw') {
        const list = extraStroke ? [...strokes, extraStroke] : strokes
        renderStrokesToContext(ctx, list, taperStrength)
      } else if (typedText.trim()) {
        ctx.save()
        ctx.fillStyle = inkColor
        ctx.font = `${selectedFont.italic ? 'italic ' : ''}${typedSize}px ${selectedFont.family}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.translate(CANVAS_W / 2, CANVAS_H / 2)
        ctx.transform(1, 0, -Math.tan((typedSlant * Math.PI) / 180), 1, 0, 0)
        ctx.fillText(typedText, 0, 0)
        ctx.restore()
      }
    },
    [bgPreset, showGuide, mode, strokes, taperStrength, typedText, inkColor, selectedFont, typedSize, typedSlant],
  )

  useEffect(() => {
    redrawCanvas(activeStrokeRef.current)
  }, [redrawCanvas])

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect()
    const scaleX = CANVAS_W / rect.width
    const scaleY = CANVAS_H / rect.height
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      t: performance.now(),
      pressure: e.pressure || 0.5,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'draw') return
    if (e.button !== 0 && e.pointerType === 'mouse') return
    e.currentTarget.setPointerCapture(e.pointerId)
    setNotice(null)
    const pt = toCanvasPoint(e)
    const nextStroke: Stroke = {
      color: inkColor,
      baseWidth: strokeWidth,
      points: [pt],
    }
    activeStrokeRef.current = nextStroke
    redrawCanvas(nextStroke)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'draw' || !activeStrokeRef.current) return
    const pt = toCanvasPoint(e)
    const pts = activeStrokeRef.current.points
    const last = pts[pts.length - 1]
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 1.5) return
    pts.push(pt)
    redrawCanvas(activeStrokeRef.current)
  }

  const finishStroke = () => {
    const finished = activeStrokeRef.current
    if (!finished) return
    activeStrokeRef.current = null
    setHistory((prev) => ({
      strokes: [...prev.strokes, finished],
      redoStack: [],
    }))
  }

  const handleUndo = () => {
    setHistory((prev) => {
      if (prev.strokes.length === 0) return prev
      const popped = prev.strokes[prev.strokes.length - 1]
      return {
        strokes: prev.strokes.slice(0, -1),
        redoStack: [popped, ...prev.redoStack],
      }
    })
  }

  const handleRedo = () => {
    setHistory((prev) => {
      if (prev.redoStack.length === 0) return prev
      const [restored, ...rest] = prev.redoStack
      return {
        strokes: [...prev.strokes, restored],
        redoStack: rest,
      }
    })
  }

  const handleClear = () => {
    setHistory({ strokes: [], redoStack: [] })
    setTypedText('')
    setNotice(null)
  }

  const hasContent = mode === 'draw' ? strokes.length > 0 : typedText.trim().length > 0

  const renderExportCanvas = (): HTMLCanvasElement => {
    const out = document.createElement('canvas')
    const bgFill = getBgFill(bgPreset)

    if (mode === 'draw') {
      const box = trimExport ? computeStrokesBounds(strokes, 20) : { x: 0, y: 0, width: CANVAS_W, height: CANVAS_H }
      out.width = box.width
      out.height = box.height
      const ctx = out.getContext('2d')!
      if (bgFill) {
        ctx.fillStyle = bgFill
        ctx.fillRect(0, 0, box.width, box.height)
      }
      renderStrokesToContext(ctx, strokes, taperStrength, box.x, box.y)
      return out
    }

    // Typed signature render + optional pixel-based auto-trim
    const tmp = document.createElement('canvas')
    tmp.width = CANVAS_W
    tmp.height = CANVAS_H
    const tctx = tmp.getContext('2d')!
    tctx.fillStyle = inkColor
    tctx.font = `${selectedFont.italic ? 'italic ' : ''}${typedSize}px ${selectedFont.family}`
    tctx.textAlign = 'center'
    tctx.textBaseline = 'middle'
    tctx.translate(CANVAS_W / 2, CANVAS_H / 2)
    tctx.transform(1, 0, -Math.tan((typedSlant * Math.PI) / 180), 1, 0, 0)
    tctx.fillText(typedText.trim(), 0, 0)

    const box = trimExport
      ? scanAlphaBounds(tctx, CANVAS_W, CANVAS_H, 24)
      : { x: 0, y: 0, width: CANVAS_W, height: CANVAS_H }

    out.width = box.width
    out.height = box.height
    const ctx = out.getContext('2d')!
    if (bgFill) {
      ctx.fillStyle = bgFill
      ctx.fillRect(0, 0, box.width, box.height)
    }
    ctx.drawImage(tmp, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height)
    return out
  }

  const handleExportPng = () => {
    if (!hasContent) {
      setNotice(copy.emptyError)
      return
    }
    const canvas = renderExportCanvas()
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'panetool-signature.png')
    }, 'image/png')
  }

  const handleCopyPng = async () => {
    if (!hasContent) {
      setNotice(copy.emptyError)
      return
    }
    const canvas = renderExportCanvas()
    const blobPromise = new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Failed to encode PNG'))
      }, 'image/png')
    })

    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.write &&
      typeof ClipboardItem !== 'undefined'
    ) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })])
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1800)
        return
      } catch {
        // Fall through to download fallback
      }
    }

    try {
      const blob = await blobPromise
      downloadBlob(blob, 'panetool-signature.png')
    } catch {
      // Ignore encoding failure
    }
  }

  const handleExportSvg = () => {
    if (!hasContent) {
      setNotice(copy.emptyError)
      return
    }
    const svg =
      mode === 'draw'
        ? buildDrawSvg(strokes, bgPreset, trimExport)
        : buildTypedSvg(typedText.trim(), selectedFont, typedSize, typedSlant, inkColor, bgPreset, trimExport)
    downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), 'panetool-signature.svg')
  }

  const checkerboardStyle =
    bgPreset === 'transparent'
      ? {
          backgroundImage:
            'linear-gradient(45deg, rgba(128,128,128,0.09) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.09) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.09) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.09) 75%)',
          backgroundSize: '18px 18px',
          backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
        }
      : undefined

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,1fr)]">
        {/* Interactive Canvas Stage */}
        <ToolPanel
          eyebrow={copy.eyebrow}
          title={copy.title}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                className="pt-tab inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs"
                data-active={mode === 'draw'}
                onClick={() => setMode('draw')}
              >
                <PenTool className="h-3.5 w-3.5" />
                <span>{copy.modeDraw}</span>
              </button>
              <button
                type="button"
                className="pt-tab inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs"
                data-active={mode === 'type'}
                onClick={() => setMode('type')}
              >
                <Type className="h-3.5 w-3.5" />
                <span>{copy.modeType}</span>
              </button>
            </div>
          }
        >
          <div className="space-y-4">
            <div
              className="relative overflow-hidden border border-[var(--pt-border)]"
              style={{ borderRadius: 'var(--pt-radius-input)', ...checkerboardStyle }}
            >
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                className={`block aspect-[960/380] w-full touch-none select-none ${
                  mode === 'draw' ? 'cursor-crosshair' : 'cursor-default'
                }`}
              />
              {!hasContent && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center">
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">{copy.drawHint}</span>
                </div>
              )}
            </div>

            {mode === 'type' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ToolField label={copy.typedLabel}>
                  <ToolInput
                    value={typedText}
                    onChange={(e) => {
                      setTypedText(e.target.value)
                      setNotice(null)
                    }}
                    placeholder={copy.typedPlaceholder}
                  />
                </ToolField>
                <ToolField label={copy.fontStyle}>
                  <div className="flex flex-wrap gap-1.5">
                    {TYPED_FONTS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className="pt-tab cursor-pointer px-2.5 py-1.5 text-xs"
                        data-active={typedFontId === f.id}
                        onClick={() => setTypedFontId(f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </ToolField>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {mode === 'draw' && (
                  <>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={handleUndo}
                      disabled={strokes.length === 0}
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      <span>{copy.undo}</span>
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={handleRedo}
                      disabled={redoStack.length === 0}
                    >
                      <Redo2 className="h-3.5 w-3.5" />
                      <span>{copy.redo}</span>
                    </ToolButton>
                  </>
                )}
                <ToolButton variant="ghost" size="sm" onClick={handleClear} disabled={!hasContent}>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.clear}</span>
                </ToolButton>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="primary" size="sm" onClick={handleExportPng}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportPng}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={handleExportSvg}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportSvg}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={() => void handleCopyPng()}>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? copy.copied : copy.copyPng}</span>
                </ToolButton>
              </div>
            </div>

            {notice && <ToolBadge tone="danger">{notice}</ToolBadge>}
          </div>
        </ToolPanel>

        {/* Controls & Stats */}
        <div className="space-y-4">
          <ToolPanel title={copy.controlsTitle}>
            <div className="space-y-4">
              <ToolField label={copy.inkColor}>
                <div className="flex flex-wrap items-center gap-2">
                  {INK_PRESETS.map((p) => (
                    <button
                      key={p.color}
                      type="button"
                      title={p.name}
                      onClick={() => setInkColor(p.color)}
                      className={`h-7 w-7 cursor-pointer rounded-full border-2 transition-transform ${
                        inkColor.toLowerCase() === p.color.toLowerCase()
                          ? 'scale-110 border-[var(--pt-accent)]'
                          : 'border-[var(--pt-border)]'
                      }`}
                      style={{ backgroundColor: p.color }}
                    />
                  ))}
                  <input
                    type="color"
                    value={inkColor}
                    onChange={(e) => setInkColor(e.target.value)}
                    aria-label={copy.inkColor}
                    className="h-7 w-9 cursor-pointer border border-[var(--pt-border)] bg-transparent p-0.5"
                  />
                </div>
              </ToolField>

              {mode === 'draw' ? (
                <>
                  <ToolField label={`${copy.strokeWidth}: ${strokeWidth.toFixed(1)} px`}>
                    <input
                      type="range"
                      min={1.5}
                      max={14}
                      step={0.5}
                      value={strokeWidth}
                      onChange={(e) => setStrokeWidth(Number(e.target.value))}
                      className="w-full"
                    />
                  </ToolField>
                  <ToolField label={`${copy.smoothing}: ${Math.round(taperStrength * 100)}%`}>
                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.05}
                      value={taperStrength}
                      onChange={(e) => setTaperStrength(Number(e.target.value))}
                      className="w-full"
                    />
                  </ToolField>
                </>
              ) : (
                <>
                  <ToolField label={`${copy.fontSize}: ${typedSize} px`}>
                    <input
                      type="range"
                      min={44}
                      max={150}
                      step={2}
                      value={typedSize}
                      onChange={(e) => setTypedSize(Number(e.target.value))}
                      className="w-full"
                    />
                  </ToolField>
                  <ToolField label={`${copy.slant}: ${typedSlant}°`}>
                    <input
                      type="range"
                      min={-16}
                      max={24}
                      step={1}
                      value={typedSlant}
                      onChange={(e) => setTypedSlant(Number(e.target.value))}
                      className="w-full"
                    />
                  </ToolField>
                </>
              )}

              <ToolField label={copy.bgLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['transparent', copy.bgTransparent],
                      ['white', copy.bgWhite],
                      ['cream', copy.bgCream],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className="pt-tab cursor-pointer px-2 py-1.5 text-center text-xs"
                      data-active={bgPreset === val}
                      onClick={() => setBgPreset(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </ToolField>

              <div className="space-y-2 pt-1 text-xs text-[var(--pt-ink-soft)]">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={trimExport}
                    onChange={(e) => setTrimExport(e.target.checked)}
                  />
                  <span>{copy.trimToggle}</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={showGuide}
                    onChange={(e) => setShowGuide(e.target.checked)}
                  />
                  <span>{copy.showGuide}</span>
                </label>
              </div>
            </div>
          </ToolPanel>

          <div className="grid grid-cols-3 gap-2.5">
            <StatTile label={copy.strokesStat} value={mode === 'draw' ? strokes.length : typedText.trim().length} />
            <StatTile label={copy.pointsStat} value={mode === 'draw' ? totalPoints : `${typedSize}px`} />
            <StatTile label={copy.sizeStat} value={`${exportBox.width}×${exportBox.height}`} />
          </div>
        </div>
      </div>
    </div>
  )
}
