import { Download, FileCode2, Printer } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type PaperTemplate =
  | 'dot-grid'
  | 'graph-grid'
  | 'lined'
  | 'cornell'
  | 'music-staff'
  | 'isometric'
  | 'mizige'

type PaperSizeId = 'a4' | 'a5' | 'letter' | 'b5'
type Orientation = 'portrait' | 'landscape'

const PAPER_SIZES: Record<PaperSizeId, { label: string; w: number; h: number }> = {
  a4: { label: 'A4 (210 × 297 mm)', w: 210, h: 297 },
  a5: { label: 'A5 (148 × 210 mm)', w: 148, h: 210 },
  letter: { label: 'US Letter (215.9 × 279.4 mm)', w: 215.9, h: 279.4 },
  b5: { label: 'B5 (176 × 250 mm)', w: 176, h: 250 },
}

const COLOR_PRESETS = [
  { name: 'Slate', hex: '#64748B' },
  { name: 'Graphite', hex: '#334155' },
  { name: 'Blueprint', hex: '#0284C7' },
  { name: 'Sepia', hex: '#8C6D53' },
  { name: 'Rose', hex: '#E11D48' },
]

const MM_TO_PT = 72 / 25.4

interface LineSeg {
  x1: number
  y1: number
  x2: number
  y2: number
  width: number
  opacity: number
  dashed?: boolean
}

interface DotPoint {
  cx: number
  cy: number
  r: number
  opacity: number
}

interface RectBox {
  x: number
  y: number
  w: number
  h: number
  width: number
  opacity: number
}

interface LabelMark {
  x: number
  y: number
  text: string
  sizeMm: number
  opacity: number
}

interface PageGeometry {
  widthMm: number
  heightMm: number
  lines: LineSeg[]
  dots: DotPoint[]
  rects: RectBox[]
  labels: LabelMark[]
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const n = Number.parseInt(full, 16)
  if (!Number.isFinite(n)) return [0.39, 0.45, 0.55]
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function generatePageGeometry(opts: {
  template: PaperTemplate
  widthMm: number
  heightMm: number
  marginMm: number
  spacingMm: number
  opacity: number
  majorEvery5: boolean
  showHeader: boolean
  headerText: string
  stavesPerPage: number
  mizigeDiagonals: boolean
}): PageGeometry {
  const {
    template,
    widthMm,
    heightMm,
    marginMm,
    spacingMm,
    opacity,
    majorEvery5,
    showHeader,
    headerText,
    stavesPerPage,
    mizigeDiagonals,
  } = opts

  const lines: LineSeg[] = []
  const dots: DotPoint[] = []
  const rects: RectBox[] = []
  const labels: LabelMark[] = []

  const headerH = showHeader ? 14 : 0
  const left = marginMm
  const right = widthMm - marginMm
  const top = marginMm + headerH
  const bottom = heightMm - marginMm
  const innerW = Math.max(10, right - left)
  const innerH = Math.max(10, bottom - top)

  if (showHeader) {
    const lineY = marginMm + 10
    lines.push({ x1: left, y1: lineY, x2: right, y2: lineY, width: 0.35, opacity: Math.min(1, opacity * 1.15) })
    labels.push({
      x: left,
      y: marginMm + 7.5,
      text: headerText.trim() || 'TITLE / TOPIC',
      sizeMm: 3.4,
      opacity: Math.min(1, opacity * 1.1),
    })
    labels.push({
      x: Math.max(left + 40, right - 38),
      y: marginMm + 7.5,
      text: 'DATE: ____ / __ / __',
      sizeMm: 2.9,
      opacity: Math.min(1, opacity * 0.95),
    })
  }

  if (template === 'dot-grid') {
    const step = Math.max(3, Math.min(20, spacingMm))
    const cols = Math.floor(innerW / step)
    const rows = Math.floor(innerH / step)
    const startX = left + (innerW - cols * step) / 2
    const startY = top + (innerH - rows * step) / 2
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        dots.push({
          cx: startX + c * step,
          cy: startY + r * step,
          r: 0.38,
          opacity,
        })
      }
    }
  } else if (template === 'graph-grid') {
    const step = Math.max(2, Math.min(20, spacingMm))
    const cols = Math.floor(innerW / step)
    const rows = Math.floor(innerH / step)
    const startX = left + (innerW - cols * step) / 2
    const startY = top + (innerH - rows * step) / 2
    const endX = startX + cols * step
    const endY = startY + rows * step

    for (let c = 0; c <= cols; c++) {
      const isMajor = majorEvery5 && c % 5 === 0
      lines.push({
        x1: startX + c * step,
        y1: startY,
        x2: startX + c * step,
        y2: endY,
        width: isMajor ? 0.34 : 0.16,
        opacity: isMajor ? Math.min(1, opacity * 1.25) : opacity * 0.8,
      })
    }
    for (let r = 0; r <= rows; r++) {
      const isMajor = majorEvery5 && r % 5 === 0
      lines.push({
        x1: startX,
        y1: startY + r * step,
        x2: endX,
        y2: startY + r * step,
        width: isMajor ? 0.34 : 0.16,
        opacity: isMajor ? Math.min(1, opacity * 1.25) : opacity * 0.8,
      })
    }
  } else if (template === 'lined') {
    const step = Math.max(5, Math.min(16, spacingMm))
    for (let y = top + step; y <= bottom + 0.01; y += step) {
      lines.push({ x1: left, y1: y, x2: right, y2: y, width: 0.22, opacity })
    }
    // Optional classic vertical margin line
    const marginRuleX = left + Math.min(22, innerW * 0.14)
    lines.push({
      x1: marginRuleX,
      y1: top,
      x2: marginRuleX,
      y2: bottom,
      width: 0.28,
      opacity: Math.min(1, opacity * 1.1),
    })
  } else if (template === 'cornell') {
    const cueW = innerW * 0.3
    const summaryH = Math.min(48, innerH * 0.2)
    const bodyBottom = bottom - summaryH
    const splitX = left + cueW
    const step = Math.max(5, Math.min(12, spacingMm))

    // Outer frame & section dividers
    rects.push({ x: left, y: top, w: innerW, h: innerH, width: 0.35, opacity: Math.min(1, opacity * 1.2) })
    lines.push({ x1: splitX, y1: top, x2: splitX, y2: bodyBottom, width: 0.35, opacity: Math.min(1, opacity * 1.2) })
    lines.push({ x1: left, y1: bodyBottom, x2: right, y2: bodyBottom, width: 0.35, opacity: Math.min(1, opacity * 1.2) })

    labels.push({ x: left + 2.5, y: top + 5, text: 'CUES / QUESTIONS', sizeMm: 2.4, opacity })
    labels.push({ x: splitX + 2.5, y: top + 5, text: 'NOTES', sizeMm: 2.4, opacity })
    labels.push({ x: left + 2.5, y: bodyBottom + 5, text: 'SUMMARY', sizeMm: 2.4, opacity })

    for (let y = top + 9; y < bodyBottom - 1; y += step) {
      lines.push({ x1: splitX + 2, y1: y, x2: right - 2, y2: y, width: 0.18, opacity: opacity * 0.78 })
    }
    for (let y = bodyBottom + 9; y < bottom - 1; y += step) {
      lines.push({ x1: left + 2, y1: y, x2: right - 2, y2: y, width: 0.18, opacity: opacity * 0.75 })
    }
  } else if (template === 'music-staff') {
    const count = Math.max(6, Math.min(14, stavesPerPage))
    const minLineGap = Math.min(0.6, innerH / (count * 6))
    const lineGap = Math.max(minLineGap, Math.min(2.6, innerH / (count * 9.5)))
    const staffH = lineGap * 4
    const totalGap = Math.max(0, innerH - count * staffH)
    const staffSpacing = count > 1 ? totalGap / (count - 1) : 0

    for (let s = 0; s < count; s++) {
      const sy = top + s * (staffH + staffSpacing)
      for (let l = 0; l < 5; l++) {
        const y = sy + l * lineGap
        lines.push({ x1: left, y1: y, x2: right, y2: y, width: 0.22, opacity })
      }
      // Barlines at left & right ends
      lines.push({ x1: left, y1: sy, x2: left, y2: sy + staffH, width: 0.3, opacity })
      lines.push({ x1: right, y1: sy, x2: right, y2: sy + staffH, width: 0.3, opacity })
    }
  } else if (template === 'isometric') {
    const step = Math.max(4, Math.min(20, spacingMm))
    const dx = step * Math.cos(Math.PI / 6) // sqrt(3)/2 * step
    // Vertical lines
    for (let x = left; x <= right + 0.01; x += dx) {
      lines.push({ x1: x, y1: top, x2: x, y2: bottom, width: 0.17, opacity: opacity * 0.85 })
    }
    // +30 deg & -30 deg clipped to [left, right] x [top, bottom]
    const tan30 = Math.tan(Math.PI / 6)
    const clipAndPush = (slope: number, interceptY: number) => {
      // y = top + slope*(x - left) + interceptY
      const pts: Array<[number, number]> = []
      const yAtLeft = top + interceptY
      if (yAtLeft >= top - 1e-6 && yAtLeft <= bottom + 1e-6) pts.push([left, yAtLeft])
      const yAtRight = top + slope * (right - left) + interceptY
      if (yAtRight >= top - 1e-6 && yAtRight <= bottom + 1e-6) pts.push([right, yAtRight])
      if (Math.abs(slope) > 1e-6) {
        const xAtTop = left + (0 - interceptY) / slope
        if (xAtTop > left && xAtTop < right) pts.push([xAtTop, top])
        const xAtBottom = left + (bottom - top - interceptY) / slope
        if (xAtBottom > left && xAtBottom < right) pts.push([xAtBottom, bottom])
      }
      if (pts.length >= 2) {
        lines.push({
          x1: pts[0][0],
          y1: pts[0][1],
          x2: pts[1][0],
          y2: pts[1][1],
          width: 0.17,
          opacity: opacity * 0.85,
        })
      }
    }

    const spanY = innerH + innerW * tan30
    for (let off = -innerW * tan30; off <= spanY; off += step) {
      clipAndPush(tan30, off)
      clipAndPush(-tan30, off)
    }
    rects.push({ x: left, y: top, w: innerW, h: innerH, width: 0.3, opacity })
  } else if (template === 'mizige') {
    const cell = Math.max(10, Math.min(28, spacingMm))
    const rowGap = 3.5
    const cols = Math.max(1, Math.floor(innerW / cell))
    const rows = Math.max(1, Math.floor((innerH + rowGap) / (cell + rowGap)))
    const gridW = cols * cell
    const startX = left + (innerW - gridW) / 2
    const totalH = rows * cell + (rows - 1) * rowGap
    const startY = top + (innerH - totalH) / 2

    for (let r = 0; r < rows; r++) {
      const y = startY + r * (cell + rowGap)
      for (let c = 0; c < cols; c++) {
        const x = startX + c * cell
        rects.push({ x, y, w: cell, h: cell, width: 0.32, opacity: Math.min(1, opacity * 1.15) })
        // Center crosshairs (dashed)
        lines.push({
          x1: x + cell / 2,
          y1: y,
          x2: x + cell / 2,
          y2: y + cell,
          width: 0.18,
          opacity: opacity * 0.72,
          dashed: true,
        })
        lines.push({
          x1: x,
          y1: y + cell / 2,
          x2: x + cell,
          y2: y + cell / 2,
          width: 0.18,
          opacity: opacity * 0.72,
          dashed: true,
        })
        if (mizigeDiagonals) {
          lines.push({
            x1: x,
            y1: y,
            x2: x + cell,
            y2: y + cell,
            width: 0.16,
            opacity: opacity * 0.58,
            dashed: true,
          })
          lines.push({
            x1: x + cell,
            y1: y,
            x2: x,
            y2: y + cell,
            width: 0.16,
            opacity: opacity * 0.58,
            dashed: true,
          })
        }
      }
    }
  }

  return { widthMm, heightMm, lines, dots, rects, labels }
}

function buildSvgMarkup(geom: PageGeometry, colorHex: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${geom.widthMm}mm" height="${geom.heightMm}mm" viewBox="0 0 ${geom.widthMm} ${geom.heightMm}">`,
    `<rect x="0" y="0" width="${geom.widthMm}" height="${geom.heightMm}" fill="#ffffff"/>`,
  ]
  for (const r of geom.rects) {
    parts.push(
      `<rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${r.w.toFixed(2)}" height="${r.h.toFixed(2)}" fill="none" stroke="${colorHex}" stroke-width="${r.width.toFixed(2)}" stroke-opacity="${r.opacity.toFixed(2)}"/>`,
    )
  }
  for (const l of geom.lines) {
    const dash = l.dashed ? ' stroke-dasharray="1.1 1.1"' : ''
    parts.push(
      `<line x1="${l.x1.toFixed(2)}" y1="${l.y1.toFixed(2)}" x2="${l.x2.toFixed(2)}" y2="${l.y2.toFixed(2)}" stroke="${colorHex}" stroke-width="${l.width.toFixed(2)}" stroke-opacity="${l.opacity.toFixed(2)}"${dash}/>`,
    )
  }
  for (const d of geom.dots) {
    parts.push(
      `<circle cx="${d.cx.toFixed(2)}" cy="${d.cy.toFixed(2)}" r="${d.r.toFixed(2)}" fill="${colorHex}" fill-opacity="${d.opacity.toFixed(2)}"/>`,
    )
  }
  for (const lb of geom.labels) {
    parts.push(
      `<text x="${lb.x.toFixed(2)}" y="${lb.y.toFixed(2)}" fill="${colorHex}" fill-opacity="${lb.opacity.toFixed(2)}" font-family="Helvetica, Arial, sans-serif" font-size="${lb.sizeMm.toFixed(2)}" font-weight="600">${esc(lb.text)}</text>`,
    )
  }
  parts.push('</svg>')
  return parts.join('\n')
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const COPY: Record<
  LocaleId,
  {
    controlsTitle: string
    controlsEyebrow: string
    previewTitle: string
    previewEyebrow: string
    templateLabel: string
    paperSizeLabel: string
    orientationLabel: string
    portrait: string
    landscape: string
    spacingLabel: string
    marginLabel: string
    stavesLabel: string
    colorLabel: string
    opacityLabel: string
    pagesLabel: string
    majorGridLabel: string
    headerToggleLabel: string
    headerTextLabel: string
    headerTextPlaceholder: string
    mizigeDiagLabel: string
    exportPdf: string
    exportingPdf: string
    exportSvg: string
    printBtn: string
    statDimensions: string
    statElements: string
    statSpacing: string
    statPages: string
    templates: Record<PaperTemplate, string>
  }
> = {
  en: {
    controlsTitle: 'Paper & Grid Settings',
    controlsEyebrow: 'VECTOR PRINT GENERATOR',
    previewTitle: 'Live Print Sheet Preview',
    previewEyebrow: 'EXACT MILLIMETER PROPORTION',
    templateLabel: 'Template Style',
    paperSizeLabel: 'Paper Size',
    orientationLabel: 'Orientation',
    portrait: 'Portrait',
    landscape: 'Landscape',
    spacingLabel: 'Grid / Row Spacing (mm)',
    marginLabel: 'Page Margin (mm)',
    stavesLabel: 'Staves per Page',
    colorLabel: 'Line / Dot Color',
    opacityLabel: 'Ink Opacity',
    pagesLabel: 'PDF Page Count',
    majorGridLabel: 'Bold every 5th grid line',
    headerToggleLabel: 'Include Title & Date Header',
    headerTextLabel: 'Header Label (ASCII for PDF)',
    headerTextPlaceholder: 'PROJECT NOTES',
    mizigeDiagLabel: 'Include diagonals (Mizige vs Tianzige)',
    exportPdf: 'Download Vector PDF',
    exportingPdf: 'Generating PDF…',
    exportSvg: 'Download SVG',
    printBtn: 'Print',
    statDimensions: 'Sheet Size',
    statElements: 'Vector Marks',
    statSpacing: 'Pitch / Size',
    statPages: 'PDF Pages',
    templates: {
      'dot-grid': 'Dot Grid (Bullet Journal)',
      'graph-grid': 'Square Graph Paper',
      lined: 'Ruled Lined Paper',
      cornell: 'Cornell Notes Sheet',
      'music-staff': 'Music Staff Paper (5-Line)',
      isometric: 'Isometric 30° Grid',
      mizige: 'Calligraphy Grid (Mizige / Tianzige)',
    },
  },
  'zh-CN': {
    controlsTitle: '纸张与网格参数',
    controlsEyebrow: '矢量打印纸生成器',
    previewTitle: '打印纸实时矢量预览',
    previewEyebrow: '严格按毫米尺寸比例渲染',
    templateLabel: '模板类型',
    paperSizeLabel: '纸张规格',
    orientationLabel: '纸张方向',
    portrait: '竖向（Portrait）',
    landscape: '横向（Landscape）',
    spacingLabel: '网格间距 / 格子尺寸 (mm)',
    marginLabel: '页边距 (mm)',
    stavesLabel: '每页五线谱行数',
    colorLabel: '线条与圆点颜色',
    opacityLabel: '墨水透明度',
    pagesLabel: 'PDF 生成页数',
    majorGridLabel: '每 5 格加粗主参考线',
    headerToggleLabel: '顶部添加标题与日期栏',
    headerTextLabel: '页眉英文标题（PDF 标准字体）',
    headerTextPlaceholder: 'STUDY NOTES',
    mizigeDiagLabel: '显示对角虚线（米字格 / 关闭为田字格）',
    exportPdf: '导出矢量 PDF',
    exportingPdf: '正在生成 PDF…',
    exportSvg: '下载 SVG',
    printBtn: '直接打印',
    statDimensions: '纸张尺寸',
    statElements: '矢量元素数',
    statSpacing: '网格间距',
    statPages: '导出页数',
    templates: {
      'dot-grid': '点阵纸（手账 / Bullet Journal）',
      'graph-grid': '方格纸（工程 / 数学草稿）',
      lined: '横线笔记本纸',
      cornell: '康奈尔笔记纸（Cornell）',
      'music-staff': '五线谱纸（音乐制谱）',
      isometric: '等轴测 30° 立体草图纸',
      mizige: '书法练字格（米字格 / 田字格）',
    },
  },
  ja: {
    controlsTitle: '用紙・グリッド設定',
    controlsEyebrow: 'ベクター印刷用紙生成',
    previewTitle: 'リアルタイム印刷プレビュー',
    previewEyebrow: '正確なミリメートル比率',
    templateLabel: 'テンプレート',
    paperSizeLabel: '用紙サイズ',
    orientationLabel: '向き',
    portrait: '縦向き',
    landscape: '横向き',
    spacingLabel: '間隔 / マスサイズ (mm)',
    marginLabel: '余白 (mm)',
    stavesLabel: '1ページあたりの五線段数',
    colorLabel: '線・ドットの色',
    opacityLabel: '濃度（不透明度）',
    pagesLabel: 'PDF ページ数',
    majorGridLabel: '5マスごとに太線を強調',
    headerToggleLabel: 'タイトル・日付ヘッダーを表示',
    headerTextLabel: 'ヘッダー文字（英数字）',
    headerTextPlaceholder: 'STUDY NOTES',
    mizigeDiagLabel: '対角ガイドを表示（米字格 / 田字格）',
    exportPdf: 'ベクター PDF を保存',
    exportingPdf: 'PDF を生成中…',
    exportSvg: 'SVG を保存',
    printBtn: '印刷',
    statDimensions: '用紙寸法',
    statElements: '描画要素数',
    statSpacing: '間隔',
    statPages: 'ページ数',
    templates: {
      'dot-grid': 'ドット方眼（バレットジャーナル）',
      'graph-grid': '方眼紙（グラフ用紙）',
      lined: '横罫ノート用紙',
      cornell: 'コーネル式ノート',
      'music-staff': '五線譜（楽譜用紙）',
      isometric: 'アイソメトリック 30° 方眼',
      mizige: '漢字・習字マス（米字格 / 田字格）',
    },
  },
}

const DEFAULT_SPACING: Record<PaperTemplate, number> = {
  'dot-grid': 5,
  'graph-grid': 5,
  lined: 8,
  cornell: 7,
  'music-staff': 8,
  isometric: 8,
  mizige: 16,
}

const SPACING_RANGE: Record<Exclude<PaperTemplate, 'music-staff'>, { min: number; max: number }> = {
  'dot-grid': { min: 3, max: 16 },
  'graph-grid': { min: 3, max: 16 },
  lined: { min: 5, max: 16 },
  cornell: { min: 5, max: 12 },
  isometric: { min: 4, max: 16 },
  mizige: { min: 10, max: 26 },
}

export function PrintableGridPaperPdfTool() {
  const copy = useLocalizedCopy(COPY)
  const [template, setTemplate] = useState<PaperTemplate>('dot-grid')
  const [paperSize, setPaperSize] = useState<PaperSizeId>('a4')
  const [orientation, setOrientation] = useState<Orientation>('portrait')
  const [spacingMm, setSpacingMm] = useState<number>(5)
  const [marginMm, setMarginMm] = useState<number>(12)
  const [stavesPerPage, setStavesPerPage] = useState<number>(10)
  const [colorHex, setColorHex] = useState<string>('#64748B')
  const [opacityPct, setOpacityPct] = useState<number>(55)
  const [pageCount, setPageCount] = useState<number>(1)
  const [majorEvery5, setMajorEvery5] = useState<boolean>(true)
  const [showHeader, setShowHeader] = useState<boolean>(true)
  const [headerText, setHeaderText] = useState<string>('NOTES')
  const [mizigeDiagonals, setMizigeDiagonals] = useState<boolean>(true)
  const [exporting, setExporting] = useState<boolean>(false)

  const dims = useMemo(() => {
    const base = PAPER_SIZES[paperSize]
    return orientation === 'portrait'
      ? { w: base.w, h: base.h }
      : { w: base.h, h: base.w }
  }, [paperSize, orientation])

  const geometry = useMemo(
    () =>
      generatePageGeometry({
        template,
        widthMm: dims.w,
        heightMm: dims.h,
        marginMm,
        spacingMm,
        opacity: opacityPct / 100,
        majorEvery5,
        showHeader,
        headerText,
        stavesPerPage,
        mizigeDiagonals,
      }),
    [
      template,
      dims.w,
      dims.h,
      marginMm,
      spacingMm,
      opacityPct,
      majorEvery5,
      showHeader,
      headerText,
      stavesPerPage,
      mizigeDiagonals,
    ],
  )

  const handleTemplateChange = (next: PaperTemplate) => {
    setTemplate(next)
    if (next === 'music-staff') {
      setSpacingMm(DEFAULT_SPACING[next])
    } else {
      const range = SPACING_RANGE[next]
      setSpacingMm(Math.max(range.min, Math.min(range.max, DEFAULT_SPACING[next])))
    }
  }

  const handleDownloadPdf = async () => {
    setExporting(true)
    try {
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
      const doc = await PDFDocument.create()
      doc.setTitle(`PaneTool Printable ${template} (${paperSize.toUpperCase()})`)
      doc.setCreator('PaneTool')
      const font = await doc.embedFont(StandardFonts.HelveticaBold)

      const [r, g, b] = hexToRgb01(colorHex)
      const strokeColor = rgb(r, g, b)
      const pageW = geometry.widthMm * MM_TO_PT
      const pageH = geometry.heightMm * MM_TO_PT
      const pages = Math.max(1, Math.min(20, pageCount))

      for (let p = 0; p < pages; p++) {
        const page = doc.addPage([pageW, pageH])

        for (const box of geometry.rects) {
          page.drawRectangle({
            x: box.x * MM_TO_PT,
            y: pageH - (box.y + box.h) * MM_TO_PT,
            width: box.w * MM_TO_PT,
            height: box.h * MM_TO_PT,
            borderColor: strokeColor,
            borderWidth: box.width * MM_TO_PT,
            borderOpacity: box.opacity,
          })
        }

        for (const seg of geometry.lines) {
          page.drawLine({
            start: { x: seg.x1 * MM_TO_PT, y: pageH - seg.y1 * MM_TO_PT },
            end: { x: seg.x2 * MM_TO_PT, y: pageH - seg.y2 * MM_TO_PT },
            thickness: seg.width * MM_TO_PT,
            color: strokeColor,
            opacity: seg.opacity,
            dashArray: seg.dashed ? [3, 3] : undefined,
          })
        }

        for (const dot of geometry.dots) {
          page.drawCircle({
            x: dot.cx * MM_TO_PT,
            y: pageH - dot.cy * MM_TO_PT,
            size: dot.r * MM_TO_PT,
            color: strokeColor,
            opacity: dot.opacity,
          })
        }

        for (const lb of geometry.labels) {
          // Strip non-WinAnsi chars safely for Helvetica
          const safeText = lb.text.replace(/[^\x20-\x7E]/g, '') || 'NOTES'
          page.drawText(safeText, {
            x: lb.x * MM_TO_PT,
            y: pageH - lb.y * MM_TO_PT,
            size: lb.sizeMm * MM_TO_PT,
            font,
            color: strokeColor,
            opacity: lb.opacity,
          })
        }
      }

      const bytes = await doc.save()
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
      downloadBlob(blob, `${template}-${paperSize}-${orientation}.pdf`)
    } finally {
      setExporting(false)
    }
  }

  const handleDownloadSvg = () => {
    const svg = buildSvgMarkup(geometry, colorHex)
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    downloadBlob(blob, `${template}-${paperSize}-${orientation}.svg`)
  }

  const handlePrint = () => {
    const svg = buildSvgMarkup(geometry, colorHex)
    const win = window.open('', '_blank', 'width=900,height=1100')
    if (!win) return
    win.document.write(`<!DOCTYPE html><html><head><title>Print ${template}</title><style>@page{size:${dims.w}mm ${dims.h}mm;margin:0}body{margin:0;display:flex;justify-content:center;align-items:center}svg{width:100vw;height:100vh;display:block}</style></head><body>${svg}<script>window.onload=function(){window.print();}</script></body></html>`)
    win.document.close()
  }

  const elementCount = geometry.lines.length + geometry.dots.length + geometry.rects.length

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statDimensions} value={`${dims.w} × ${dims.h} mm`} />
        <StatTile label={copy.statElements} value={elementCount.toLocaleString()} />
        <StatTile
          label={copy.statSpacing}
          value={template === 'music-staff' ? `${stavesPerPage} staves` : `${spacingMm} mm`}
        />
        <StatTile label={copy.statPages} value={pageCount} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Controls */}
        <ToolPanel
          className="lg:col-span-5"
          eyebrow={copy.controlsEyebrow}
          title={copy.controlsTitle}
        >
          <div className="space-y-4">
            <ToolField label={copy.templateLabel}>
              <ToolSelect
                value={template}
                onChange={(e) => handleTemplateChange(e.target.value as PaperTemplate)}
              >
                {(Object.keys(copy.templates) as PaperTemplate[]).map((t) => (
                  <option key={t} value={t}>
                    {copy.templates[t]}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.paperSizeLabel}>
                <ToolSelect
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as PaperSizeId)}
                >
                  {(Object.keys(PAPER_SIZES) as PaperSizeId[]).map((id) => (
                    <option key={id} value={id}>
                      {PAPER_SIZES[id].label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.orientationLabel}>
                <ToolSelect
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as Orientation)}
                >
                  <option value="portrait">{copy.portrait}</option>
                  <option value="landscape">{copy.landscape}</option>
                </ToolSelect>
              </ToolField>
            </div>

            {template === 'music-staff' ? (
              <ToolField label={copy.stavesLabel} hint={`${stavesPerPage}`}>
                <input
                  type="range"
                  min={6}
                  max={14}
                  step={1}
                  value={stavesPerPage}
                  onChange={(e) => setStavesPerPage(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            ) : (
              <ToolField label={copy.spacingLabel} hint={`${spacingMm} mm`}>
                <input
                  type="range"
                  min={SPACING_RANGE[template].min}
                  max={SPACING_RANGE[template].max}
                  step={0.5}
                  value={spacingMm}
                  onChange={(e) => setSpacingMm(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            )}

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.marginLabel} hint={`${marginMm} mm`}>
                <input
                  type="range"
                  min={5}
                  max={28}
                  step={1}
                  value={marginMm}
                  onChange={(e) => setMarginMm(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.opacityLabel} hint={`${opacityPct}%`}>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  value={opacityPct}
                  onChange={(e) => setOpacityPct(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.colorLabel}>
                <div className="flex flex-wrap items-center gap-1.5">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      onClick={() => setColorHex(c.hex)}
                      className={`h-6 w-6 cursor-pointer rounded-full border-2 transition-transform hover:scale-110 ${
                        colorHex.toLowerCase() === c.hex.toLowerCase()
                          ? 'border-[var(--pt-ink)] scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="h-6 w-7 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                  />
                </div>
              </ToolField>

              <ToolField label={copy.pagesLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={20}
                  value={pageCount}
                  onChange={(e) =>
                    setPageCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                  }
                  className="w-full pt-mono text-xs"
                />
              </ToolField>
            </div>

            <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
              {template === 'graph-grid' && (
                <ToolToggle
                  checked={majorEvery5}
                  onChange={setMajorEvery5}
                  label={copy.majorGridLabel}
                />
              )}
              {template === 'mizige' && (
                <ToolToggle
                  checked={mizigeDiagonals}
                  onChange={setMizigeDiagonals}
                  label={copy.mizigeDiagLabel}
                />
              )}
              <ToolToggle
                checked={showHeader}
                onChange={setShowHeader}
                label={copy.headerToggleLabel}
              />
              {showHeader && (
                <ToolField label={copy.headerTextLabel}>
                  <ToolInput
                    value={headerText}
                    onChange={(e) => setHeaderText(e.target.value)}
                    placeholder={copy.headerTextPlaceholder}
                    className="w-full text-xs"
                  />
                </ToolField>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <ToolButton
                variant="primary"
                className="flex-1"
                disabled={exporting}
                onClick={() => void handleDownloadPdf()}
              >
                <Download className="h-4 w-4" />
                {exporting ? copy.exportingPdf : copy.exportPdf}
              </ToolButton>
              <ToolButton variant="secondary" onClick={handleDownloadSvg}>
                <FileCode2 className="h-4 w-4" />
                {copy.exportSvg}
              </ToolButton>
              <ToolButton variant="ghost" onClick={handlePrint}>
                <Printer className="h-4 w-4" />
                {copy.printBtn}
              </ToolButton>
            </div>
          </div>
        </ToolPanel>

        {/* Live Vector Preview */}
        <ToolPanel
          className="lg:col-span-7"
          eyebrow={copy.previewEyebrow}
          title={copy.previewTitle}
        >
          <div className="flex items-center justify-center rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-4 sm:p-6">
            <div
              className="w-full overflow-hidden rounded bg-white shadow-lg ring-1 ring-black/10"
              style={{
                maxWidth: orientation === 'portrait' ? '440px' : '600px',
                aspectRatio: `${dims.w} / ${dims.h}`,
              }}
            >
              <svg
                viewBox={`0 0 ${geometry.widthMm} ${geometry.heightMm}`}
                className="block h-full w-full"
              >
                <rect x={0} y={0} width={geometry.widthMm} height={geometry.heightMm} fill="#ffffff" />
                {geometry.rects.map((r, i) => (
                  <rect
                    key={`r-${i}`}
                    x={r.x}
                    y={r.y}
                    width={r.w}
                    height={r.h}
                    fill="none"
                    stroke={colorHex}
                    strokeWidth={r.width}
                    strokeOpacity={r.opacity}
                  />
                ))}
                {geometry.lines.map((l, i) => (
                  <line
                    key={`l-${i}`}
                    x1={l.x1}
                    y1={l.y1}
                    x2={l.x2}
                    y2={l.y2}
                    stroke={colorHex}
                    strokeWidth={l.width}
                    strokeOpacity={l.opacity}
                    strokeDasharray={l.dashed ? '1.1 1.1' : undefined}
                  />
                ))}
                {geometry.dots.map((d, i) => (
                  <circle
                    key={`d-${i}`}
                    cx={d.cx}
                    cy={d.cy}
                    r={d.r}
                    fill={colorHex}
                    fillOpacity={d.opacity}
                  />
                ))}
                {geometry.labels.map((lb, i) => (
                  <text
                    key={`t-${i}`}
                    x={lb.x}
                    y={lb.y}
                    fill={colorHex}
                    fillOpacity={lb.opacity}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontSize={lb.sizeMm}
                    fontWeight={600}
                  >
                    {lb.text}
                  </text>
                ))}
              </svg>
            </div>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
