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
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { createStoreZip } from '#/tools/image/zipUtils'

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
    selectFiles: string
    loadSamples: string
    clearAll: string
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
    emptyQueue: string
    exportZip: string
    exporting: string
    downloadOne: string
    statSvgs: string
    statTargets: string
    statTotalFiles: string
    invalidSvg: string
    exportedMsg: string
  }
> = {
  en: {
    uploadTitle: 'Import SVG Icons & Vectors',
    dropHint: 'Drop multiple .svg files here, or click to select from disk',
    selectFiles: 'Select SVG Files',
    loadSamples: 'Load 3 Sample Icons',
    clearAll: 'Clear Queue',
    pasteTitle: 'Or Paste Raw SVG Markup',
    pasteName: 'Filename',
    pastePlaceholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">...</svg>',
    addPasted: 'Add SVG to Queue',
    configTitle: 'Multi-Scale Export Settings',
    modeLabel: 'Sizing Mode',
    modeMultipliers: 'Scale Multipliers (@1x / @2x / @3x / @4x)',
    modeFixed: 'Fixed Pixel Widths (Square / Aspect-Preserved)',
    scalesLabel: 'Select Scale Multipliers',
    sizesLabel: 'Select Target Pixel Widths',
    customSizeLabel: 'Extra Custom Width (px, optional)',
    formatLabel: 'Output Format',
    qualityLabel: 'WebP Quality',
    paddingLabel: 'Inner Padding (px)',
    transparentBg: 'Transparent Background',
    bgColorLabel: 'Background Color',
    queueTitle: 'SVG Queue & Live Preview',
    emptyQueue: 'No SVGs loaded yet. Upload .svg files, paste markup, or load the sample icons above.',
    exportZip: 'Export All as ZIP',
    exporting: 'Rendering...',
    downloadOne: 'Download',
    statSvgs: 'Loaded SVGs',
    statTargets: 'Export Scales',
    statTotalFiles: 'Output Files',
    invalidSvg: 'Valid <svg> markup not found.',
    exportedMsg: 'Exported successfully!',
  },
  'zh-CN': {
    uploadTitle: '导入 SVG 图标与矢量文件',
    dropHint: '拖拽多个 .svg 文件到此处，或点击从本地选择',
    selectFiles: '选择 SVG 文件',
    loadSamples: '加载 3 个示例图标',
    clearAll: '清空队列',
    pasteTitle: '或直接粘贴 SVG 源码',
    pasteName: '文件名',
    pastePlaceholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">...</svg>',
    addPasted: '添加到导出队列',
    configTitle: '多倍率导出参数设置',
    modeLabel: '尺寸模式',
    modeMultipliers: '按倍率导出 (@1x / @2x / @3x / @4x)',
    modeFixed: '按固定像素宽度导出 (自动保持原比例)',
    scalesLabel: '勾选导出倍率',
    sizesLabel: '勾选目标像素宽度 (px)',
    customSizeLabel: '附加自定义宽度 (px，可选)',
    formatLabel: '输出格式',
    qualityLabel: 'WebP 质量',
    paddingLabel: '内边距留白 (px)',
    transparentBg: '透明背景',
    bgColorLabel: '填充背景色',
    queueTitle: 'SVG 队列与实时预览',
    emptyQueue: '尚未添加 SVG。请拖入 .svg 文件、粘贴代码，或点击上方「加载 3 个示例图标」。',
    exportZip: '一键打包下载 ZIP',
    exporting: '正在渲染导出...',
    downloadOne: '下载',
    statSvgs: '已载入 SVG',
    statTargets: '导出规格数',
    statTotalFiles: '预计生成文件',
    invalidSvg: '未检测到有效的 <svg> 标签内容。',
    exportedMsg: '导出完成！',
  },
  ja: {
    uploadTitle: 'SVG アイコン・ベクターの読み込み',
    dropHint: '複数の .svg ファイルをここにドロップ、またはクリックして選択',
    selectFiles: 'SVG ファイルを選択',
    loadSamples: 'サンプル3種を読み込む',
    clearAll: 'クリア',
    pasteTitle: 'または SVG コードを直接貼り付け',
    pasteName: 'ファイル名',
    pastePlaceholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">...</svg>',
    addPasted: 'キューに追加',
    configTitle: 'マルチ倍率書き出し設定',
    modeLabel: 'サイズ指定モード',
    modeMultipliers: '倍率プリセット (@1x / @2x / @3x / @4x)',
    modeFixed: '固定ピクセル幅 (比率維持)',
    scalesLabel: '出力倍率を選択',
    sizesLabel: '出力幅 (px) を選択',
    customSizeLabel: '追加カスタム幅 (px・任意)',
    formatLabel: '出力形式',
    qualityLabel: 'WebP 品質',
    paddingLabel: '内側余白 (px)',
    transparentBg: '透過背景',
    bgColorLabel: '背景色',
    queueTitle: 'SVG キュー＆プレビュー',
    emptyQueue: 'SVG がまだありません。ファイルをドロップするかサンプルを読み込んでください。',
    exportZip: '一括 ZIP ダウンロード',
    exporting: 'レンダリング中...',
    downloadOne: '保存',
    statSvgs: '読込 SVG',
    statTargets: '出力サイズ数',
    statTotalFiles: '生成ファイル数',
    invalidSvg: '有効な <svg> 要素が見つかりませんでした。',
    exportedMsg: '書き出しが完了しました！',
  },
}

export function SvgToPngBatchTool() {
  const copy = useLocalizedCopy(COPY)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [items, setItems] = useState<SvgItem[]>(() =>
    SAMPLE_SVGS.map((s, idx) => {
      const dims = parseSvgDimensions(s.svg)
      return {
        id: `sample-${idx}`,
        name: s.name,
        svgText: s.svg,
        width: dims.width,
        height: dims.height,
        previewUrl: makeSvgPreviewUrl(s.svg),
      }
    }),
  )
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
  const [dragging, setDragging] = useState(false)

  const addFiles = useCallback(async (fileList: FileList | File[]) => {
    setError(null)
    setStatus(null)
    const files = Array.from(fileList).filter(
      (f) => f.type === 'image/svg+xml' || f.name.toLowerCase().endsWith('.svg'),
    )
    if (files.length === 0) return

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
  }, [])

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

  return (
    <div className="space-y-4">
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
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() =>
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
              >
                <Layers className="h-3.5 w-3.5" />
                {copy.loadSamples}
              </ToolButton>
              {items.length > 0 && (
                <ToolButton variant="ghost" size="sm" onClick={() => setItems([])}>
                  <Trash2 className="h-3.5 w-3.5" />
                  {copy.clearAll}
                </ToolButton>
              )}
            </div>
          }
        >
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              if (e.dataTransfer.files.length > 0) void addFiles(e.dataTransfer.files)
            }}
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--pt-radius-input)] border border-dashed p-6 text-center transition-colors"
            style={{
              borderColor: dragging ? 'var(--pt-accent)' : 'var(--pt-border-strong)',
              background: dragging ? 'var(--pt-accent-soft)' : 'var(--pt-surface-alt)',
            }}
          >
            <Upload className="h-6 w-6 text-[var(--pt-accent)]" />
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
            <input
              ref={fileInputRef}
              type="file"
              accept=".svg,image/svg+xml"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void addFiles(e.target.files)
                e.target.value = ''
              }}
            />
          </div>

          <div className="mt-4 space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pt-ink)]">
              <FileCode2 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              {copy.pasteTitle}
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <ToolInput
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
              <ToolSelect value={mode} onChange={(e) => setMode(e.target.value as ScaleMode)}>
                <option value="multipliers">{copy.modeMultipliers}</option>
                <option value="fixed">{copy.modeFixed}</option>
              </ToolSelect>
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
                  type="number"
                  min={8}
                  max={8192}
                  value={customWidth}
                  onChange={(e) => setCustomWidth(e.target.value)}
                  placeholder="e.g. 1024"
                />
              </ToolField>
              <ToolField label={copy.formatLabel}>
                <ToolSelect
                  value={format}
                  onChange={(e) => setFormat(e.target.value as OutputFormat)}
                >
                  <option value="image/png">PNG (Lossless)</option>
                  <option value="image/webp">WebP (Compact)</option>
                </ToolSelect>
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
                disabled={items.length === 0 || busy}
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
        {items.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--pt-ink-muted)]">{copy.emptyQueue}</div>
        ) : (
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
        )}
      </ToolPanel>
    </div>
  )
}
