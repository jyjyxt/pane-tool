import {
  Download,
  FileCode2,
  ImageDown,
  Layers,
  Package,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import { createStoreZip } from '#/tools/image/zipUtils'
import {
  clearRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'

type OutputFormat = 'image/png' | 'image/webp'
type ScaleMode = 'multipliers' | 'fixed'

interface SvgItem {
  id: string
  name: string
  svgText: string
  width: number
  height: number
  previewUrl: string
}

interface ExportTarget {
  label: string
  width: number
  height: number
  suffix: string
}

const MULTIPLIER_OPTIONS = [1, 2, 3, 4] as const
const FIXED_SIZE_OPTIONS = [32, 64, 128, 256, 512, 1024] as const

const SAMPLE_SVGS: Array<{ name: string; svg: string }> = [
  {
    name: 'spark-badge.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f5326f"/>
      <stop offset="100%" stop-color="#8457ea"/>
    </linearGradient>
  </defs>
  <rect x="8" y="8" width="112" height="112" rx="28" fill="url(#g1)"/>
  <path d="M64 26 L74 54 L102 64 L74 74 L64 102 L54 74 L26 64 L54 54 Z" fill="#ffffff"/>
</svg>`,
  },
  {
    name: 'compass-icon.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <circle cx="64" cy="64" r="54" fill="#0ea5e9" fill-opacity="0.14" stroke="#0ea5e9" stroke-width="8"/>
  <polygon points="64,26 80,64 64,102 48,64" fill="#0ea5e9"/>
  <polygon points="64,26 80,64 64,64" fill="#0284c7"/>
  <circle cx="64" cy="64" r="8" fill="#ffffff"/>
</svg>`,
  },
  {
    name: 'terminal-mark.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <rect x="10" y="18" width="108" height="92" rx="18" fill="#18181b"/>
  <path d="M34 48 L56 64 L34 80" fill="none" stroke="#b8e62d" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="66" y1="80" x2="94" y2="80" stroke="#f5f5f7" stroke-width="10" stroke-linecap="round"/>
</svg>`,
  },
]

function parseSvgDimensions(svgText: string): { width: number; height: number } {
  const parsePxLength = (raw: string | null): number => {
    if (!raw) return NaN
    const match = raw.match(/^\s*((?:\d+(?:\.\d+)?|\.\d+))\s*(?:px)?\s*$/i)
    if (!match) return NaN
    const val = parseFloat(match[1])
    return Number.isFinite(val) && val > 0 ? val : NaN
  }

  const regexFallback = () => {
    const vbMatch = svgText.match(/viewBox\s*=\s*["']([^"']+)["']/i)
    if (vbMatch) {
      const parts = vbMatch[1]
        .trim()
        .split(/[\s,]+/)
        .map(Number)
      if (
        parts.length === 4 &&
        Number.isFinite(parts[2]) &&
        parts[2] > 0 &&
        Number.isFinite(parts[3]) &&
        parts[3] > 0
      ) {
        return {
          width: Math.max(1, Math.round(parts[2])),
          height: Math.max(1, Math.round(parts[3])),
        }
      }
    }
    const wMatch = svgText.match(/\bwidth\s*=\s*["']\s*((?:\d+(?:\.\d+)?|\.\d+))\s*(?:px)?\s*["']/i)
    const hMatch = svgText.match(/\bheight\s*=\s*["']\s*((?:\d+(?:\.\d+)?|\.\d+))\s*(?:px)?\s*["']/i)
    if (wMatch && hMatch) {
      const w = parseFloat(wMatch[1])
      const h = parseFloat(hMatch[1])
      if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) {
        return { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) }
      }
    }
    return { width: 128, height: 128 }
  }

  if (typeof DOMParser === 'undefined') {
    return regexFallback()
  }

  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(svgText, 'image/svg+xml')
    const svg = doc.querySelector('svg')
    if (!svg) return regexFallback()

    const numW = parsePxLength(svg.getAttribute('width'))
    const numH = parsePxLength(svg.getAttribute('height'))

    if (Number.isFinite(numW) && Number.isFinite(numH)) {
      return { width: Math.max(1, Math.round(numW)), height: Math.max(1, Math.round(numH)) }
    }

    const vb = svg.getAttribute('viewBox')
    if (vb) {
      const parts = vb
        .trim()
        .split(/[\s,]+/)
        .map(Number)
      if (
        parts.length === 4 &&
        Number.isFinite(parts[2]) &&
        parts[2] > 0 &&
        Number.isFinite(parts[3]) &&
        parts[3] > 0
      ) {
        return {
          width: Math.max(1, Math.round(parts[2])),
          height: Math.max(1, Math.round(parts[3])),
        }
      }
    }
  } catch {
    return regexFallback()
  }
  return regexFallback()
}

function normalizeSvgForRender(svgText: string, targetW: number, targetH: number): string {
  const parser = new DOMParser()
  const doc = parser.parseFromString(svgText, 'image/svg+xml')
  const svg = doc.querySelector('svg')
  if (!svg) return svgText
  if (!svg.getAttribute('xmlns')) {
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  }
  if (!svg.getAttribute('viewBox')) {
    const dims = parseSvgDimensions(svgText)
    svg.setAttribute('viewBox', `0 0 ${dims.width} ${dims.height}`)
  }
  svg.setAttribute('width', String(targetW))
  svg.setAttribute('height', String(targetH))
  return new XMLSerializer().serializeToString(svg)
}

function makeSvgPreviewUrl(svgText: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`
}

async function rasterizeSvgToBlob(
  svgText: string,
  width: number,
  height: number,
  format: OutputFormat,
  quality: number,
  transparentBg: boolean,
  bgColor: string,
  paddingPx: number,
): Promise<Blob> {
  const safeW = Math.max(1, Math.min(8192, Math.round(width)))
  const safeH = Math.max(1, Math.min(8192, Math.round(height)))
  const pad = Math.max(0, Math.min(Math.floor(Math.min(safeW, safeH) * 0.4), Math.round(paddingPx)))
  const innerW = Math.max(1, safeW - pad * 2)
  const innerH = Math.max(1, safeH - pad * 2)

  const normalized = normalizeSvgForRender(svgText, innerW, innerH)
  const svgBlob = new Blob([normalized], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('Failed to decode SVG'))
      image.src = url
    })

    const canvas = document.createElement('canvas')
    canvas.width = safeW
    canvas.height = safeH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D unavailable')

    if (!transparentBg) {
      ctx.fillStyle = bgColor
      ctx.fillRect(0, 0, safeW, safeH)
    }

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, pad, pad, innerW, innerH)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else reject(new Error('Canvas export failed'))
        },
        format,
        format === 'image/webp' ? quality : undefined,
      )
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function stripExt(name: string): string {
  return name.replace(/\.svg$/i, '').replace(/[^a-zA-Z0-9._\u4e00-\u9fff\u3040-\u30ff-]/g, '_') || 'icon'
}

const COPY: Record<
  LocaleId,
  {
    uploadTitle: string
    dropHint: string
    dropOverlay: string
    selectFiles: string
    loadSamples: string
    clearAll: string
    tabUpload: string
    tabPaste: string
    pasteTitle: string
    pasteName: string
    pastePlaceholder: string
    addPasted: string
    configTitle: string
    modeLabel: string
    modeMultipliers: string
    modeFixed: string
    scalesLabel: string
    sizesLabel: string
    customSizeLabel: string
    formatLabel: string
    qualityLabel: string
    paddingLabel: string
    transparentBg: string
    bgColorLabel: string
    queueTitle: string
    exportZip: string
    exporting: string
    statSvgs: string
    statTargets: string
    statTotalFiles: string
    invalidSvg: string
    exportedMsg: string
  }
> = {
  en: {
    uploadTitle: 'Import SVG Icons & Vectors',
    dropHint: 'Drop .svg files, click to browse, or paste <svg> markup',
    dropOverlay: 'Drop SVG files to add to batch',
    selectFiles: 'Select SVG Files',
    loadSamples: 'Load 3 Sample Icons',
    clearAll: 'Clear Queue',
    tabUpload: 'Upload .SVG',
    tabPaste: 'Paste <svg>',
    pasteTitle: 'Paste Raw SVG Markup',
    pasteName: 'Filename',
    pastePlaceholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">...</svg>',
    addPasted: 'Add SVG to Queue',
    configTitle: 'Multi-Scale Export Settings',
    modeLabel: 'Sizing Mode',
    modeMultipliers: 'Scale Multipliers',
    modeFixed: 'Fixed Pixel Widths',
    scalesLabel: 'Select Scale Multipliers',
    sizesLabel: 'Select Target Pixel Widths',
    customSizeLabel: 'Extra Custom Width (px, optional)',
    formatLabel: 'Output Format',
    qualityLabel: 'WebP Quality',
    paddingLabel: 'Inner Padding (px)',
    transparentBg: 'Transparent Background',
    bgColorLabel: 'Background Color',
    queueTitle: 'SVG Queue & Live Preview',
    exportZip: 'Export All as ZIP',
    exporting: 'Rendering...',
    statSvgs: 'Loaded SVGs',
    statTargets: 'Export Scales',
    statTotalFiles: 'Output Files',
    invalidSvg: 'Valid <svg> markup not found.',
    exportedMsg: 'Exported successfully!',
  },
  'zh-CN': {
    uploadTitle: '导入 SVG 图标与矢量文件',
    dropHint: '拖入多个 .svg 文件、点击选择，或直接粘贴 <svg> 源码',
    dropOverlay: '松开即可载入 SVG 文件',
    selectFiles: '选择 SVG 文件',
    loadSamples: '加载 3 个示例图标',
    clearAll: '清空队列',
    tabUpload: '上传 .SVG',
    tabPaste: '粘贴 <svg>',
    pasteTitle: '粘贴 SVG 源码',
    pasteName: '文件名',
    pastePlaceholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">...</svg>',
    addPasted: '添加到导出队列',
    configTitle: '多倍率导出参数设置',
    modeLabel: '尺寸模式',
    modeMultipliers: '按倍率 (@1x–@4x)',
    modeFixed: '固定像素宽度',
    scalesLabel: '勾选导出倍率',
    sizesLabel: '勾选目标像素宽度 (px)',
    customSizeLabel: '附加自定义宽度 (px，可选)',
    formatLabel: '输出格式',
    qualityLabel: 'WebP 质量',
    paddingLabel: '内边距留白 (px)',
    transparentBg: '透明背景',
    bgColorLabel: '填充背景色',
    queueTitle: 'SVG 队列与实时预览',
    exportZip: '一键打包下载 ZIP',
    exporting: '正在渲染导出...',
    statSvgs: '已载入 SVG',
    statTargets: '导出规格数',
    statTotalFiles: '预计生成文件',
    invalidSvg: '未检测到有效的 <svg> 标签内容。',
    exportedMsg: '导出完成！',
  },
  ja: {
    uploadTitle: 'SVG アイコン・ベクターの読み込み',
    dropHint: '複数の .svg ファイルをドロップ、選択、または <svg> コードを貼り付け',
    dropOverlay: 'ドロップして SVG を追加',
    selectFiles: 'SVG ファイルを選択',
    loadSamples: 'サンプル3種を読み込む',
    clearAll: 'クリア',
    tabUpload: '.SVG アップロード',
    tabPaste: '<svg> 貼り付け',
    pasteTitle: 'SVG コードを直接貼り付け',
    pasteName: 'ファイル名',
    pastePlaceholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">...</svg>',
    addPasted: 'キューに追加',
    configTitle: 'マルチ倍率書き出し設定',
    modeLabel: 'サイズ指定モード',
    modeMultipliers: '倍率 (@1x–@4x)',
    modeFixed: '固定ピクセル幅',
    scalesLabel: '出力倍率を選択',
    sizesLabel: '出力幅 (px) を選択',
    customSizeLabel: '追加カスタム幅 (px・任意)',
    formatLabel: '出力形式',
    qualityLabel: 'WebP 品質',
    paddingLabel: '内側余白 (px)',
    transparentBg: '透過背景',
    bgColorLabel: '背景色',
    queueTitle: 'SVG キュー＆プレビュー',
    exportZip: '一括 ZIP ダウンロード',
    exporting: 'レンダリング中...',
    statSvgs: '読込 SVG',
    statTargets: '出力サイズ数',
    statTotalFiles: '生成ファイル数',
    invalidSvg: '有効な <svg> 要素が見つかりませんでした。',
    exportedMsg: '書き出しが完了しました！',
  },
}

function isSvgFile(f: File): boolean {
  return f.type === 'image/svg+xml' || f.name.toLowerCase().endsWith('.svg')
}

export function SvgToPngBatchTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  const [items, setItems] = useState<SvgItem[]>([])
  const [landingInputMode, setLandingInputMode] = useState<'upload' | 'paste'>('upload')
  const [pasteName, setPasteName] = useState('custom-icon.svg')
  const [pasteCode, setPasteCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  const [mode, setMode] = useState<ScaleMode>('multipliers')
  const [selectedMultipliers, setSelectedMultipliers] = useState<number[]>([1, 2, 3])
  const [selectedSizes, setSelectedSizes] = useState<number[]>([64, 128, 256, 512])
  const [customWidth, setCustomWidth] = useState('')
  const [format, setFormat] = useState<OutputFormat>('image/png')
  const [quality, setQuality] = useState(0.92)
  const [paddingPx, setPaddingPx] = useState(0)
  const [transparentBg, setTransparentBg] = useState(true)
  const [bgColor, setBgColor] = useState('#ffffff')
  const [busy, setBusy] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)

  const addFiles = useCallback(
    async (fileList: FileList | File[], clearRelay = true) => {
      setError(null)
      setStatus(null)
      const files = Array.from(fileList).filter(isSvgFile)
      if (files.length === 0) return
      if (clearRelay) clearRecentFileRelayMeta(relayTargetId)

      const added: SvgItem[] = []
      for (const file of files) {
        const text = await file.text()
        if (!/<svg[\s>]/i.test(text)) continue
        const dims = parseSvgDimensions(text)
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          svgText: text,
          width: dims.width,
          height: dims.height,
          previewUrl: makeSvgPreviewUrl(text),
        })
      }
      if (added.length > 0) {
        setItems((prev) => [...prev, ...added])
      }
    },
    [relayTargetId],
  )

  const addFilesRef = useRef(addFiles)
  addFilesRef.current = addFiles

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const svgs = files.filter(isSvgFile)
      if (svgs.length > 0) void addFilesRef.current(svgs, false)
    },
    { disabled: !relayEnabled },
  )

  // Allow direct Ctrl/Cmd+V paste of .svg files or raw <svg> markup on empty stage
  useEffect(() => {
    if (items.length > 0) return
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      const files = Array.from(e.clipboardData?.files ?? []).filter(isSvgFile)
      if (files.length > 0) {
        e.preventDefault()
        void addFilesRef.current(files, true)
        return
      }
      const text = e.clipboardData?.getData('text/plain') ?? ''
      if (/<svg[\s>]/i.test(text)) {
        e.preventDefault()
        clearRecentFileRelayMeta(relayTargetId)
        const dims = parseSvgDimensions(text)
        setItems((prev) => [
          ...prev,
          {
            id: `paste-${Date.now()}`,
            name: 'pasted-icon.svg',
            svgText: text,
            width: dims.width,
            height: dims.height,
            previewUrl: makeSvgPreviewUrl(text),
          },
        ])
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [items.length, relayTargetId])

  const loadSampleSvgs = () => {
    clearRecentFileRelayMeta(relayTargetId)
    setError(null)
    setStatus(null)
    setItems(
      SAMPLE_SVGS.map((s, idx) => {
        const dims = parseSvgDimensions(s.svg)
        return {
          id: `sample-${Date.now()}-${idx}`,
          name: s.name,
          svgText: s.svg,
          width: dims.width,
          height: dims.height,
          previewUrl: makeSvgPreviewUrl(s.svg),
        }
      }),
    )
  }

  const rootDragProps = {
    onDragEnter: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current += 1
      setDraggingFile(true)
    },
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) setDraggingFile(false)
    },
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      dragDepthRef.current = 0
      setDraggingFile(false)
      if (e.dataTransfer.files.length > 0) {
        void addFiles(e.dataTransfer.files)
      }
    },
  }

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void addFiles(e.target.files)
    }
    e.target.value = ''
  }

  const handleAddPaste = () => {
    setError(null)
    setStatus(null)
    if (!/<svg[\s>]/i.test(pasteCode)) {
      setError(copy.invalidSvg)
      return
    }
    const dims = parseSvgDimensions(pasteCode)
    const cleanName = pasteName.trim() || 'pasted-icon.svg'
    setItems((prev) => [
      ...prev,
      {
        id: `paste-${Date.now()}`,
        name: cleanName.endsWith('.svg') ? cleanName : `${cleanName}.svg`,
        svgText: pasteCode,
        width: dims.width,
        height: dims.height,
        previewUrl: makeSvgPreviewUrl(pasteCode),
      },
    ])
    setPasteCode('')
  }

  const toggleMultiplier = (m: number) => {
    setSelectedMultipliers((prev) =>
      prev.includes(m)
        ? prev.length > 1
          ? prev.filter((x) => x !== m)
          : prev
        : [...prev, m].sort((a, b) => a - b),
    )
  }

  const toggleFixedSize = (sz: number) => {
    setSelectedSizes((prev) =>
      prev.includes(sz)
        ? prev.length > 1
          ? prev.filter((x) => x !== sz)
          : prev
        : [...prev, sz].sort((a, b) => a - b),
    )
  }

  const getTargetsForItem = useCallback(
    (item: SvgItem): ExportTarget[] => {
      const ratio = item.height / Math.max(1, item.width)
      const extraW = parseInt(customWidth, 10)
      const targets: ExportTarget[] = []

      if (mode === 'multipliers') {
        for (const m of selectedMultipliers) {
          targets.push({
            label: `@${m}x`,
            width: Math.round(item.width * m),
            height: Math.round(item.height * m),
            suffix: m === 1 ? '' : `@${m}x`,
          })
        }
      } else {
        for (const w of selectedSizes) {
          const h = Math.max(1, Math.round(w * ratio))
          targets.push({
            label: `${w}×${h}`,
            width: w,
            height: h,
            suffix: `-${w}w`,
          })
        }
      }

      if (Number.isFinite(extraW) && extraW >= 8 && extraW <= 8192) {
        const h = Math.max(1, Math.round(extraW * ratio))
        targets.push({
          label: `${extraW}×${h}`,
          width: extraW,
          height: h,
          suffix: `-${extraW}w`,
        })
      }
      return targets
    },
    [mode, selectedMultipliers, selectedSizes, customWidth],
  )

  const targetCount = useMemo(() => {
    const extraW = parseInt(customWidth, 10)
    const extraValid = Number.isFinite(extraW) && extraW >= 8 && extraW <= 8192
    const base = mode === 'multipliers' ? selectedMultipliers.length : selectedSizes.length
    return base + (extraValid ? 1 : 0)
  }, [mode, selectedMultipliers, selectedSizes, customWidth])

  const ext = format === 'image/png' ? 'png' : 'webp'

  const handleDownloadSingle = async (item: SvgItem, target: ExportTarget) => {
    setBusy(true)
    setError(null)
    try {
      const blob = await rasterizeSvgToBlob(
        item.svgText,
        target.width,
        target.height,
        format,
        quality,
        transparentBg,
        bgColor,
        paddingPx,
      )
      triggerDownload(blob, `${stripExt(item.name)}${target.suffix}.${ext}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const handleExportAllZip = async () => {
    if (items.length === 0) return
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const entries: Array<{ name: string; blob: Blob }> = []
      const usedNames = new Set<string>()
      for (const item of items) {
        const base = stripExt(item.name)
        const targets = getTargetsForItem(item)
        for (const t of targets) {
          const blob = await rasterizeSvgToBlob(
            item.svgText,
            t.width,
            t.height,
            format,
            quality,
            transparentBg,
            bgColor,
            paddingPx,
          )
          let filename = `${base}${t.suffix}.${ext}`
          let counter = 2
          while (usedNames.has(filename)) {
            filename = `${base}-${counter}${t.suffix}.${ext}`
            counter++
          }
          usedNames.add(filename)
          entries.push({ name: filename, blob })
        }
      }
      const zipBlob = await createStoreZip(entries)
      triggerDownload(zipBlob, `svg-batch-export-${entries.length}-files.zip`)
      setStatus(`${copy.exportedMsg} (${entries.length})`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const previewTargetBadges =
    mode === 'multipliers'
      ? selectedMultipliers.map((m) => `@${m}x`)
      : selectedSizes.slice(0, 4).map((sz) => `${sz}px`)

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...rootDragProps}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        multiple
        className="hidden"
        onChange={handleFileInputChange}
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <ImageDown className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Batch SVG Rasterizer Landing Deck (Upload + Paste-First) */}
      {items.length === 0 && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — SVG Drop Stage OR Direct Paste Markup */}
            <div
              className="flex flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <FileCode2 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.uploadTitle}
                </span>
                <div className="flex items-center gap-1">
                  <ToolButton
                    size="sm"
                    variant={landingInputMode === 'upload' ? 'primary' : 'secondary'}
                    onClick={() => setLandingInputMode('upload')}
                  >
                    {copy.tabUpload}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={landingInputMode === 'paste' ? 'primary' : 'secondary'}
                    onClick={() => setLandingInputMode('paste')}
                  >
                    {copy.tabPaste}
                  </ToolButton>
                </div>
              </div>

              {landingInputMode === 'upload' ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="group flex flex-1 cursor-pointer flex-col text-left"
                >
                  <div
                    className="relative flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 overflow-hidden border border-[var(--pt-border)] bg-[#141720] p-4 transition-colors group-hover:border-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="flex items-end gap-2.5">
                      {previewTargetBadges.map((badge, idx) => (
                        <div
                          key={badge}
                          className="flex flex-col items-center gap-1.5"
                        >
                          <div
                            className="flex items-center justify-center rounded-lg border border-white/25 bg-gradient-to-br from-pink-500/80 to-violet-500/80 shadow"
                            style={{
                              width: `${34 + idx * 10}px`,
                              height: `${34 + idx * 10}px`,
                            }}
                          >
                            <span className="pt-mono text-[10px] font-bold text-white">SVG</span>
                          </div>
                          <span className="rounded bg-white/10 px-1.5 py-0.5 pt-mono text-[9px] font-bold text-white">
                            {badge}
                          </span>
                        </div>
                      ))}
                    </div>
                    <span className="rounded-full bg-black/55 px-3 py-0.5 pt-mono text-[10px] font-semibold text-white">
                      {copy.dropHint}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                    <span>SVG → {ext.toUpperCase()} · ZIP</span>
                    <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                      {copy.selectFiles} →
                    </span>
                  </div>
                </button>
              ) : (
                <div className="flex flex-1 flex-col justify-between gap-2.5">
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <ToolInput
                      size="sm"
                      value={pasteName}
                      onChange={(e) => setPasteName(e.target.value)}
                      placeholder={copy.pasteName}
                    />
                    <ToolButton variant="primary" size="sm" onClick={handleAddPaste}>
                      <Plus className="h-3.5 w-3.5" />
                      {copy.addPasted}
                    </ToolButton>
                  </div>
                  <ToolTextarea
                    rows={5}
                    value={pasteCode}
                    onChange={(e) => setPasteCode(e.target.value)}
                    placeholder={copy.pastePlaceholder}
                    className="pt-mono text-xs"
                  />
                  {error && <span className="text-xs text-[var(--pt-danger)]">{error}</span>}
                </div>
              )}
            </div>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <ImageDown className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {targetCount}× · {ext.toUpperCase()}
              </span>
            </div>

            {/* RIGHT CARD — Scales, Sizing Mode & Format Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.modeLabel}>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToolButton
                    size="sm"
                    variant={mode === 'multipliers' ? 'primary' : 'secondary'}
                    onClick={() => setMode('multipliers')}
                  >
                    {copy.modeMultipliers}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={mode === 'fixed' ? 'primary' : 'secondary'}
                    onClick={() => setMode('fixed')}
                  >
                    {copy.modeFixed}
                  </ToolButton>
                </div>
              </ToolField>

              {mode === 'multipliers' ? (
                <ToolField label={copy.scalesLabel}>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MULTIPLIER_OPTIONS.map((m) => (
                      <ToolButton
                        key={m}
                        size="sm"
                        variant={selectedMultipliers.includes(m) ? 'primary' : 'secondary'}
                        onClick={() => toggleMultiplier(m)}
                      >
                        @{m}x
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>
              ) : (
                <ToolField label={copy.sizesLabel}>
                  <div className="grid grid-cols-3 gap-1.5">
                    {FIXED_SIZE_OPTIONS.map((sz) => (
                      <ToolButton
                        key={sz}
                        size="sm"
                        variant={selectedSizes.includes(sz) ? 'primary' : 'secondary'}
                        onClick={() => toggleFixedSize(sz)}
                      >
                        {sz}px
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant={format === 'image/png' ? 'primary' : 'secondary'}
                    onClick={() => setFormat('image/png')}
                  >
                    PNG
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={format === 'image/webp' ? 'primary' : 'secondary'}
                    onClick={() => setFormat('image/webp')}
                  >
                    WebP
                  </ToolButton>
                </div>
                <ToolToggle
                  checked={transparentBg}
                  onChange={setTransparentBg}
                  label={copy.transparentBg}
                />
              </div>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <div className="grid grid-cols-2 gap-1.5">
              <ToolButton
                size="sm"
                variant={landingInputMode === 'upload' ? 'primary' : 'secondary'}
                onClick={() => setLandingInputMode('upload')}
              >
                {copy.tabUpload}
              </ToolButton>
              <ToolButton
                size="sm"
                variant={landingInputMode === 'paste' ? 'primary' : 'secondary'}
                onClick={() => setLandingInputMode('paste')}
              >
                {copy.tabPaste}
              </ToolButton>
            </div>

            {landingInputMode === 'upload' ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <Upload className="h-7 w-7 text-[var(--pt-accent)]" />
                <div className="text-sm font-bold text-[var(--pt-ink)]">{copy.dropHint}</div>
              </button>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <ToolInput
                    size="sm"
                    value={pasteName}
                    onChange={(e) => setPasteName(e.target.value)}
                    placeholder={copy.pasteName}
                  />
                  <ToolButton variant="primary" size="sm" onClick={handleAddPaste}>
                    <Plus className="h-3.5 w-3.5" />
                    {copy.addPasted}
                  </ToolButton>
                </div>
                <ToolTextarea
                  rows={4}
                  value={pasteCode}
                  onChange={(e) => setPasteCode(e.target.value)}
                  placeholder={copy.pastePlaceholder}
                  className="pt-mono text-xs"
                />
              </div>
            )}

            <div className="grid grid-cols-4 gap-1.5">
              {MULTIPLIER_OPTIONS.map((m) => (
                <ToolButton
                  key={m}
                  size="sm"
                  variant={
                    mode === 'multipliers' && selectedMultipliers.includes(m)
                      ? 'primary'
                      : 'secondary'
                  }
                  onClick={() => {
                    setMode('multipliers')
                    toggleMultiplier(m)
                  }}
                >
                  @{m}x
                </ToolButton>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.selectFiles}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={loadSampleSvgs}
            >
              <Layers className="h-4 w-4" />
              <span>{copy.loadSamples}</span>
            </ToolButton>
            {landingInputMode === 'upload' && (
              <ToolButton
                variant="secondary"
                className="px-4 py-2.5 text-sm"
                onClick={() => setLandingInputMode('paste')}
              >
                <FileCode2 className="h-4 w-4" />
                <span>{copy.tabPaste}</span>
              </ToolButton>
            )}
          </div>

          {error && landingInputMode === 'upload' && (
            <div className="text-xs text-[var(--pt-danger)]">{error}</div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — SVG Batch Export Workspace */}
      {items.length > 0 && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile label={copy.statSvgs} value={items.length} />
            <StatTile label={copy.statTargets} value={targetCount} />
            <StatTile label={copy.statTotalFiles} value={items.length * targetCount} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolPanel
              title={copy.uploadTitle}
              actions={
                <div className="flex flex-wrap gap-2">
                  <ToolButton variant="secondary" size="sm" onClick={loadSampleSvgs}>
                    <Layers className="h-3.5 w-3.5" />
                    {copy.loadSamples}
                  </ToolButton>
                  <ToolButton variant="ghost" size="sm" onClick={() => setItems([])}>
                    <Trash2 className="h-3.5 w-3.5" />
                    {copy.clearAll}
                  </ToolButton>
                </div>
              }
            >
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--pt-radius-input)] border border-dashed border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)] p-5 text-center transition-colors hover:border-[var(--pt-accent)]"
              >
                <Upload className="h-5 w-5 text-[var(--pt-accent)]" />
                <div className="text-xs font-medium text-[var(--pt-ink)]">{copy.dropHint}</div>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation()
                    fileInputRef.current?.click()
                  }}
                >
                  {copy.selectFiles}
                </ToolButton>
              </div>

              <div className="mt-4 space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pt-ink)]">
                  <FileCode2 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.pasteTitle}
                </div>
                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <ToolInput
                    size="sm"
                    value={pasteName}
                    onChange={(e) => setPasteName(e.target.value)}
                    placeholder={copy.pasteName}
                  />
                  <ToolButton variant="secondary" size="sm" onClick={handleAddPaste}>
                    <Plus className="h-3.5 w-3.5" />
                    {copy.addPasted}
                  </ToolButton>
                </div>
                <ToolTextarea
                  rows={3}
                  value={pasteCode}
                  onChange={(e) => setPasteCode(e.target.value)}
                  placeholder={copy.pastePlaceholder}
                  className="pt-mono text-xs"
                />
              </div>
            </ToolPanel>

            <ToolPanel title={copy.configTitle}>
              <div className="space-y-3.5">
                <ToolField label={copy.modeLabel}>
                  <div className="grid grid-cols-2 gap-1.5">
                    <ToolButton
                      size="sm"
                      variant={mode === 'multipliers' ? 'primary' : 'secondary'}
                      onClick={() => setMode('multipliers')}
                    >
                      {copy.modeMultipliers}
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant={mode === 'fixed' ? 'primary' : 'secondary'}
                      onClick={() => setMode('fixed')}
                    >
                      {copy.modeFixed}
                    </ToolButton>
                  </div>
                </ToolField>

                {mode === 'multipliers' ? (
                  <ToolField label={copy.scalesLabel}>
                    <div className="flex flex-wrap gap-2">
                      {MULTIPLIER_OPTIONS.map((m) => {
                        const active = selectedMultipliers.includes(m)
                        return (
                          <ToolButton
                            key={m}
                            variant={active ? 'primary' : 'secondary'}
                            size="sm"
                            onClick={() => toggleMultiplier(m)}
                          >
                            @{m}x
                          </ToolButton>
                        )
                      })}
                    </div>
                  </ToolField>
                ) : (
                  <ToolField label={copy.sizesLabel}>
                    <div className="flex flex-wrap gap-2">
                      {FIXED_SIZE_OPTIONS.map((sz) => {
                        const active = selectedSizes.includes(sz)
                        return (
                          <ToolButton
                            key={sz}
                            variant={active ? 'primary' : 'secondary'}
                            size="sm"
                            onClick={() => toggleFixedSize(sz)}
                          >
                            {sz}px
                          </ToolButton>
                        )
                      })}
                    </div>
                  </ToolField>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.customSizeLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={8}
                      max={8192}
                      value={customWidth}
                      onChange={(e) => setCustomWidth(e.target.value)}
                      placeholder="e.g. 1024"
                    />
                  </ToolField>
                  <ToolField label={copy.formatLabel}>
                    <div className="grid grid-cols-2 gap-1.5">
                      <ToolButton
                        size="sm"
                        variant={format === 'image/png' ? 'primary' : 'secondary'}
                        onClick={() => setFormat('image/png')}
                      >
                        PNG
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant={format === 'image/webp' ? 'primary' : 'secondary'}
                        onClick={() => setFormat('image/webp')}
                      >
                        WebP
                      </ToolButton>
                    </div>
                  </ToolField>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={`${copy.paddingLabel}: ${paddingPx}px`}>
                    <input
                      type="range"
                      min={0}
                      max={64}
                      value={paddingPx}
                      onChange={(e) => setPaddingPx(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  {format === 'image/webp' ? (
                    <ToolField label={`${copy.qualityLabel}: ${Math.round(quality * 100)}%`}>
                      <input
                        type="range"
                        min={0.5}
                        max={1}
                        step={0.02}
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  ) : (
                    <div className="flex items-end pb-1">
                      <ToolToggle
                        checked={transparentBg}
                        onChange={setTransparentBg}
                        label={copy.transparentBg}
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  {format === 'image/webp' && (
                    <ToolToggle
                      checked={transparentBg}
                      onChange={setTransparentBg}
                      label={copy.transparentBg}
                    />
                  )}
                  {!transparentBg && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--pt-ink-muted)]">{copy.bgColorLabel}</span>
                      <input
                        type="color"
                        value={bgColor}
                        onChange={(e) => setBgColor(e.target.value)}
                        className="h-7 w-10 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent"
                      />
                      <span className="pt-mono text-xs text-[var(--pt-ink-soft)]">{bgColor}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <ToolButton
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handleExportAllZip()}
                  >
                    <Package className="h-4 w-4" />
                    {busy ? copy.exporting : `${copy.exportZip} (${items.length * targetCount})`}
                  </ToolButton>
                  {status && <ToolBadge tone="accent">{status}</ToolBadge>}
                  {error && <span className="text-xs text-[var(--pt-danger)]">{error}</span>}
                </div>
              </div>
            </ToolPanel>
          </div>

          <ToolPanel title={copy.queueTitle}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const targets = getTargetsForItem(item)
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--pt-ink)]">
                          {item.name}
                        </div>
                        <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {item.width} × {item.height} px
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                        className="rounded p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                        aria-label="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div
                      className="flex h-28 items-center justify-center rounded border border-[var(--pt-border-subtle)] p-3"
                      style={{
                        backgroundColor: transparentBg ? 'transparent' : bgColor,
                        backgroundImage: transparentBg
                          ? 'linear-gradient(45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.14) 75%)'
                          : undefined,
                        backgroundSize: '14px 14px',
                        backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0px',
                      }}
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {targets.map((t) => (
                        <ToolButton
                          key={`${item.id}-${t.label}`}
                          variant="secondary"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleDownloadSingle(item, t)}
                          title={`${t.width}×${t.height} ${ext.toUpperCase()}`}
                        >
                          {ext === 'png' ? (
                            <ImageDown className="h-3 w-3" />
                          ) : (
                            <Download className="h-3 w-3" />
                          )}
                          {t.label}
                        </ToolButton>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
