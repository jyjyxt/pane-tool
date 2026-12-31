import { Download, Grid3X3, Layers, Package, Play, Plus, Sparkles, Square, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { resolveCurrentRelayTargetId } from '#/tools/image/imageRelay'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import {
  clearRecentFileRelayMeta,
  useRelayedFiles,
  useToolRelayScope,
} from '#/tools/omni/payloadRelay'

type SpriteTab = 'pack' | 'slice'
type PackLayout = 'horizontal' | 'vertical' | 'grid'

interface SpriteFrame {
  id: string
  name: string
  image: LoadedImage
}

interface SpriteCopy {
  modeLabel: string
  tabPack: string
  tabSlice: string
  packDropHint: string
  sliceDropHint: string
  uploadSprites: string
  uploadSheet: string
  addSprites: string
  loadSample: string
  generating: string
  dropOverlayPack: string
  dropOverlaySlice: string
  loadedSpritesStat: (count: number, w: number, h: number) => string
  layoutLabel: string
  layoutH: string
  layoutV: string
  layoutGrid: string
  colsLabel: string
  paddingLabel: (p: number) => string
  prefixLabel: string
  downloadPng: string
  clearAll: string
  cssTitle: string
  jsonTitle: string
  previewTitle: (w: number, h: number) => string
  // Slice mode
  sliceCols: string
  sliceRows: string
  fpsLabel: (fps: number) => string
  playAnim: string
  stopAnim: string
  exportZip: (n: number) => string
  animPreviewTitle: string
  sliceLoadError: string
}

const COPY: Record<LocaleId, SpriteCopy> = {
  en: {
    modeLabel: 'Sprite Mode',
    tabPack: 'Pack Sprites',
    tabSlice: 'Slice & Animate',
    packDropHint: 'Drop multiple icons/frames or paste (⌘V / Ctrl+V)',
    sliceDropHint: 'Drop a sprite sheet image or paste (⌘V / Ctrl+V)',
    uploadSprites: 'Upload Sprites',
    uploadSheet: 'Upload Sprite Sheet',
    addSprites: 'Add Sprites',
    loadSample: 'Load Sample',
    generating: 'Generating…',
    dropOverlayPack: 'Drop sprite images to pack',
    dropOverlaySlice: 'Drop sprite sheet to slice',
    loadedSpritesStat: (count, w, h) => `${count} sprites · ${w} × ${h} px`,
    layoutLabel: 'Packing Layout',
    layoutH: 'Horizontal',
    layoutV: 'Vertical',
    layoutGrid: 'Grid',
    colsLabel: 'Grid Columns',
    paddingLabel: (p) => `Sprite Padding (${p} px)`,
    prefixLabel: 'CSS Class Prefix',
    downloadPng: 'Download sprite.png',
    clearAll: 'Clear',
    cssTitle: 'Generated CSS Classes',
    jsonTitle: 'JSON Atlas Coordinates',
    previewTitle: (w, h) => `Sprite Sheet Preview (${w} × ${h} px)`,
    sliceCols: 'Columns',
    sliceRows: 'Rows',
    fpsLabel: (fps) => `Preview Speed (${fps} FPS)`,
    playAnim: 'Play Animation',
    stopAnim: 'Pause',
    exportZip: (n) => `Export ${n} Frames (ZIP)`,
    animPreviewTitle: 'Live Sprite Animation Preview',
    sliceLoadError: 'Failed to decode image file. Please drop a valid image.',
  },
  'zh-CN': {
    modeLabel: '工作模式',
    tabPack: '多图打包雪碧图',
    tabSlice: '切分与帧动画',
    packDropHint: '拖入多张小图标/序列帧，点击选择或粘贴 (⌘V / Ctrl+V)',
    sliceDropHint: '拖入一张精灵图，点击选择或粘贴 (⌘V / Ctrl+V)',
    uploadSprites: '上传多张素材',
    uploadSheet: '上传精灵图',
    addSprites: '继续添加',
    loadSample: '加载示例',
    generating: '生成中…',
    dropOverlayPack: '松开即可载入多张精灵素材',
    dropOverlaySlice: '松开即可载入精灵图切分',
    loadedSpritesStat: (count, w, h) => `已载入 ${count} 张 · ${w} × ${h} px`,
    layoutLabel: '排列布局',
    layoutH: '横向单排',
    layoutV: '纵向单列',
    layoutGrid: '紧凑网格',
    colsLabel: '网格列数',
    paddingLabel: (p) => `图标间距（${p} px）`,
    prefixLabel: 'CSS 类名前缀',
    downloadPng: '下载 sprite.png',
    clearAll: '清空',
    cssTitle: '生成的 CSS 样式',
    jsonTitle: 'JSON 坐标图集（Atlas）',
    previewTitle: (w, h) => `雪碧图预览（${w} × ${h} px）`,
    sliceCols: '横向帧数（列）',
    sliceRows: '纵向帧数（行）',
    fpsLabel: (fps) => `动画预览帧率（${fps} FPS）`,
    playAnim: '播放动画',
    stopAnim: '暂停',
    exportZip: (n) => `打包导出 ${n} 帧 PNG (ZIP)`,
    animPreviewTitle: '序列帧动画实时预览',
    sliceLoadError: '无法解析该图片文件，请拖入有效的图片格式。',
  },
  ja: {
    modeLabel: 'スプライトモード',
    tabPack: 'スプライト結合',
    tabSlice: '分割・アニメ確認',
    packDropHint: '複数のアイコン・コマをドロップ、選択、または貼り付け (⌘V / Ctrl+V)',
    sliceDropHint: 'スプライトシートをドロップ、選択、または貼り付け (⌘V / Ctrl+V)',
    uploadSprites: '素材をアップロード',
    uploadSheet: 'シートをアップロード',
    addSprites: '素材を追加',
    loadSample: 'サンプル読込',
    generating: '生成中…',
    dropOverlayPack: 'ドロップしてスプライト素材を追加',
    dropOverlaySlice: 'ドロップしてスプライトシートを読込',
    loadedSpritesStat: (count, w, h) => `${count} 枚読込済 · ${w} × ${h} px`,
    layoutLabel: '配置レイアウト',
    layoutH: '横一列',
    layoutV: '縦一列',
    layoutGrid: 'グリッド',
    colsLabel: '列数',
    paddingLabel: (p) => `余白（${p} px）`,
    prefixLabel: 'CSS プレフィックス',
    downloadPng: 'sprite.png を保存',
    clearAll: 'クリア',
    cssTitle: '生成された CSS',
    jsonTitle: 'JSON アトラス座標',
    previewTitle: (w, h) => `スプライトプレビュー（${w} × ${h} px）`,
    sliceCols: '列数',
    sliceRows: '行数',
    fpsLabel: (fps) => `再生速度（${fps} FPS）`,
    playAnim: '再生',
    stopAnim: '停止',
    exportZip: (n) => `${n} コマをZIP保存`,
    animPreviewTitle: 'アニメーションプレビュー',
    sliceLoadError: '画像を読み込めませんでした。有効な画像ファイルをドロップしてください。',
  },
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico|heic|heif)$/i

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXT_RE.test(file.name)
}

async function createSampleSpritePack(): Promise<File[]> {
  const frames: Array<{ name: string; color: string; angle: number }> = [
    { name: 'gem-north.png', color: '#38bdf8', angle: 0 },
    { name: 'gem-east.png', color: '#818cf8', angle: Math.PI / 4 },
    { name: 'gem-south.png', color: '#f472b6', angle: Math.PI / 2 },
    { name: 'gem-west.png', color: '#34d399', angle: (3 * Math.PI) / 4 },
  ]
  const files: File[] = []
  for (const f of frames) {
    const c = document.createElement('canvas')
    c.width = 96
    c.height = 96
    const ctx = c.getContext('2d')!
    ctx.translate(48, 48)
    ctx.rotate(f.angle)
    ctx.fillStyle = f.color
    ctx.beginPath()
    ctx.roundRect(-26, -26, 52, 52, 10)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.beginPath()
    ctx.arc(-8, -8, 8, 0, Math.PI * 2)
    ctx.fill()
    const blob = await canvasToBlob(c, 'image/png', 1)
    files.push(new File([blob], f.name, { type: 'image/png' }))
  }
  return files
}

async function createSampleSpriteSheet(cols: number, rows: number): Promise<File> {
  const cell = 80
  const safeC = clampInt(cols, 1, 12, 4)
  const safeR = clampInt(rows, 1, 12, 2)
  const total = safeC * safeR
  const c = document.createElement('canvas')
  c.width = safeC * cell
  c.height = safeR * cell
  const ctx = c.getContext('2d')!
  const colors = ['#38bdf8', '#60a5fa', '#818cf8', '#a78bfa', '#f472b6', '#fb7185', '#fbbf24', '#34d399']
  for (let i = 0; i < total; i++) {
    const col = i % safeC
    const row = Math.floor(i / safeC)
    const cx = col * cell + cell / 2
    const cy = row * cell + cell / 2
    const t = total > 1 ? i / total : 0
    ctx.save()
    ctx.translate(cx, cy + Math.sin(t * Math.PI * 2) * 8)
    ctx.rotate(t * Math.PI * 2)
    ctx.fillStyle = colors[i % colors.length]
    ctx.beginPath()
    ctx.roundRect(-20, -20, 40, 40, 8)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(0, -10, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  const blob = await canvasToBlob(c, 'image/png', 1)
  return new File([blob], `sample-sheet-${safeC}x${safeR}.png`, { type: 'image/png' })
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

function sanitizeSlug(name: string): string {
  return (
    name
      .replace(/\.[^/.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'icon'
  )
}

export function ImageSpriteTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<SpriteTab>('pack')

  // Pack mode
  const [sprites, setSprites] = useState<SpriteFrame[]>([])
  const [layout, setLayout] = useState<PackLayout>('grid')
  const [gridCols, setGridCols] = useState(4)
  const [padding, setPadding] = useState(4)
  const [prefix, setPrefix] = useState('sprite')
  const packCanvasRef = useRef<HTMLCanvasElement>(null)

  // Slice mode
  const [sheetImg, setSheetImg] = useState<LoadedImage | null>(null)
  const [sliceError, setSliceError] = useState<string | null>(null)
  const [sliceCols, setSliceCols] = useState(4)
  const [sliceRows, setSliceRows] = useState(2)
  const [fps, setFps] = useState(8)
  const [playing, setPlaying] = useState(true)
  const [frameIdx, setFrameIdx] = useState(0)
  const animCanvasRef = useRef<HTMLCanvasElement>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)
  const mountedRef = useRef(true)
  const spritesRef = useRef(sprites)
  const sheetImgRef = useRef(sheetImg)
  spritesRef.current = sprites
  sheetImgRef.current = sheetImg

  const [draggingFile, setDraggingFile] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)

  const relayScope = useToolRelayScope()
  const [fallbackRouteId] = useState(() => resolveCurrentRelayTargetId())
  const relayTargetId = relayScope ? relayScope.toolId : fallbackRouteId
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      spritesRef.current.forEach((s) => revokeLoadedImage(s.image))
      revokeLoadedImage(sheetImgRef.current)
    }
  }, [])

  const handlePackFiles = useCallback(async (files: File[]) => {
    const added: SpriteFrame[] = []
    for (const f of files) {
      try {
        const img = await loadImageFromFile(f)
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          name: sanitizeSlug(f.name),
          image: img,
        })
      } catch {
        // skip
      }
    }
    if (added.length > 0) setSprites((prev) => [...prev, ...added])
  }, [])

  const handleSliceFiles = useCallback(
    async (files: File[]) => {
      if (!files[0]) return
      setSliceError(null)
      try {
        const loaded = await loadImageFromFile(files[0])
        setSheetImg((prev) => {
          revokeLoadedImage(prev)
          return loaded
        })
        setFrameIdx(0)
      } catch (err) {
        setSliceError(err instanceof Error ? err.message : copy.sliceLoadError)
      }
    },
    [copy.sliceLoadError],
  )

  const acceptIncomingFiles = useCallback(
    (raw: readonly File[]) => {
      const valid = raw.filter(isImageFile)
      if (valid.length === 0) return
      clearRecentFileRelayMeta(relayTargetId)
      if (tab === 'pack') {
        void handlePackFiles(valid)
      } else {
        void handleSliceFiles([valid[0]])
      }
    },
    [handlePackFiles, handleSliceFiles, relayTargetId, tab],
  )

  const acceptIncomingRef = useRef(acceptIncomingFiles)
  acceptIncomingRef.current = acceptIncomingFiles

  useRelayedFiles(
    relayTargetId,
    (files) => {
      const valid = files.filter(isImageFile)
      if (valid.length === 0) return
      if (tab === 'pack') {
        void handlePackFiles(valid)
      } else {
        void handleSliceFiles([valid[0]])
      }
    },
    { disabled: !relayEnabled },
  )

  const isEmpty = tab === 'pack' ? sprites.length === 0 : !sheetImg

  useEffect(() => {
    if (!isEmpty) return
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const pasted: File[] = []
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) pasted.push(file)
        }
      }
      if (pasted.length > 0) {
        e.preventDefault()
        acceptIncomingRef.current(pasted)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [isEmpty])

  const handleLoadSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    try {
      clearRecentFileRelayMeta(relayTargetId)
      if (tab === 'pack') {
        const files = await createSampleSpritePack()
        if (!mountedRef.current) return
        await handlePackFiles(files)
      } else {
        const file = await createSampleSpriteSheet(sliceCols, sliceRows)
        if (!mountedRef.current) return
        await handleSliceFiles([file])
      }
    } finally {
      if (mountedRef.current) setLoadingSample(false)
    }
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
        acceptIncomingFiles(Array.from(e.dataTransfer.files))
      }
    },
  }

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      acceptIncomingFiles(Array.from(e.target.files))
    }
    e.target.value = ''
  }

  const packLayoutResult = useMemo(() => {
    if (sprites.length === 0) {
      return { width: 0, height: 0, entries: [] as Array<{ name: string; x: number; y: number; w: number; h: number; img: LoadedImage }> }
    }
    const entries: Array<{ name: string; x: number; y: number; w: number; h: number; img: LoadedImage }> = []
    const usedNames = new Set<string>()
    const getUniqueName = (base: string): string => {
      if (!usedNames.has(base)) {
        usedNames.add(base)
        return base
      }
      let suffix = 2
      while (usedNames.has(`${base}-${suffix}`)) {
        suffix++
      }
      const unique = `${base}-${suffix}`
      usedNames.add(unique)
      return unique
    }
    let width = 0
    let height = 0

    if (layout === 'horizontal') {
      let x = padding
      const maxH = Math.max(...sprites.map((s) => s.image.height))
      for (const s of sprites) {
        entries.push({ name: getUniqueName(s.name), x, y: padding, w: s.image.width, h: s.image.height, img: s.image })
        x += s.image.width + padding
      }
      width = x
      height = maxH + padding * 2
    } else if (layout === 'vertical') {
      let y = padding
      const maxW = Math.max(...sprites.map((s) => s.image.width))
      for (const s of sprites) {
        entries.push({ name: getUniqueName(s.name), x: padding, y, w: s.image.width, h: s.image.height, img: s.image })
        y += s.image.height + padding
      }
      width = maxW + padding * 2
      height = y
    } else {
      const cols = clampInt(gridCols, 1, 16, 4)
      const cellW = Math.max(...sprites.map((s) => s.image.width))
      const cellH = Math.max(...sprites.map((s) => s.image.height))
      const rows = Math.ceil(sprites.length / cols)
      sprites.forEach((s, i) => {
        const c = i % cols
        const r = Math.floor(i / cols)
        entries.push({
          name: getUniqueName(s.name),
          x: padding + c * (cellW + padding),
          y: padding + r * (cellH + padding),
          w: s.image.width,
          h: s.image.height,
          img: s.image,
        })
      })
      width = padding + cols * (cellW + padding)
      height = padding + rows * (cellH + padding)
    }

    return { width, height, entries }
  }, [sprites, layout, gridCols, padding])

  useEffect(() => {
    if (tab !== 'pack') return
    const canvas = packCanvasRef.current
    if (!canvas || packLayoutResult.entries.length === 0) return
    canvas.width = packLayoutResult.width
    canvas.height = packLayoutResult.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (const e of packLayoutResult.entries) {
      ctx.drawImage(e.img.element, e.x, e.y, e.w, e.h)
    }
  }, [packLayoutResult, tab])

  const generatedCss = useMemo(() => {
    if (packLayoutResult.entries.length === 0) return ''
    const pfx = prefix.trim() || 'sprite'
    const lines = [
      `.${pfx} {`,
      `  display: inline-block;`,
      `  background-image: url('./sprite.png');`,
      `  background-repeat: no-repeat;`,
      `  background-size: ${packLayoutResult.width}px ${packLayoutResult.height}px;`,
      `}`,
      '',
    ]
    for (const e of packLayoutResult.entries) {
      lines.push(
        `.${pfx}-${e.name} { width: ${e.w}px; height: ${e.h}px; background-position: -${e.x}px -${e.y}px; }`,
      )
    }
    return lines.join('\n')
  }, [packLayoutResult, prefix])

  const generatedJson = useMemo(() => {
    if (packLayoutResult.entries.length === 0) return ''
    const frames: Record<string, { x: number; y: number; w: number; h: number }> = {}
    for (const e of packLayoutResult.entries) {
      frames[e.name] = { x: e.x, y: e.y, w: e.w, h: e.h }
    }
    return JSON.stringify(
      {
        meta: { image: 'sprite.png', width: packLayoutResult.width, height: packLayoutResult.height },
        frames,
      },
      null,
      2,
    )
  }, [packLayoutResult])

  // Slice animation loop
  const safeSliceCols = clampInt(sliceCols, 1, 24, 1)
  const safeSliceRows = clampInt(sliceRows, 1, 24, 1)
  const totalSliceFrames = safeSliceCols * safeSliceRows
  useEffect(() => {
    if (tab !== 'slice' || !sheetImg || !playing) return
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % totalSliceFrames)
    }, Math.max(30, Math.round(1000 / Math.max(1, fps))))
    return () => window.clearInterval(timer)
  }, [tab, sheetImg, playing, fps, totalSliceFrames])

  useEffect(() => {
    if (tab !== 'slice') return
    const canvas = animCanvasRef.current
    if (!canvas || !sheetImg) return
    const cols = safeSliceCols
    const rows = safeSliceRows
    const fw = Math.max(1, Math.floor(sheetImg.width / cols))
    const fh = Math.max(1, Math.floor(sheetImg.height / rows))
    const idx = frameIdx % (cols * rows)
    const col = idx % cols
    const row = Math.floor(idx / cols)
    canvas.width = fw
    canvas.height = fh
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, fw, fh)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(sheetImg.element, col * fw, row * fh, fw, fh, 0, 0, fw, fh)
  }, [sheetImg, safeSliceCols, safeSliceRows, frameIdx, tab])

  const handleExportSliceZip = async () => {
    if (!sheetImg) return
    const cols = safeSliceCols
    const rows = safeSliceRows
    const fw = Math.max(1, Math.floor(sheetImg.width / cols))
    const fh = Math.max(1, Math.floor(sheetImg.height / rows))
    const entries: Array<{ name: string; blob: Blob }> = []
    let num = 1
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tmp = document.createElement('canvas')
        tmp.width = fw
        tmp.height = fh
        tmp.getContext('2d')?.drawImage(sheetImg.element, c * fw, r * fh, fw, fh, 0, 0, fw, fh)
        const blob = await canvasToBlob(tmp, 'image/png', 1)
        entries.push({ name: `sprite_${String(num++).padStart(3, '0')}.png`, blob })
      }
    }
    const zip = await createStoreZip(entries)
    downloadBlob(zip, `${sanitizeSlug(sheetImg.name)}-sprites-${entries.length}.zip`)
  }

  const previewPackCols =
    layout === 'horizontal' ? 4 : layout === 'vertical' ? 1 : Math.min(4, clampInt(gridCols, 1, 16, 4))
  const previewSliceCols = Math.min(6, safeSliceCols)
  const previewSliceRows = Math.min(4, safeSliceRows)

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...rootDragProps}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple={tab === 'pack'}
        className="hidden"
        onChange={handleFileInputChange}
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            {tab === 'pack' ? <Layers className="h-8 w-8" /> : <Grid3X3 className="h-8 w-8" />}
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {tab === 'pack' ? copy.dropOverlayPack : copy.dropOverlaySlice}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Sprite Pack / Slice Landing Deck */}
      {isEmpty && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Sprite Layout / Sheet Preview */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {tab === 'pack' ? (
                    <Layers className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  ) : (
                    <Grid3X3 className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  )}
                  {tab === 'pack' ? copy.tabPack : copy.tabSlice}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {tab === 'pack'
                    ? `${layout} · ${padding}px`
                    : `${safeSliceCols}×${safeSliceRows} · ${fps} FPS`}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[#141720] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {tab === 'pack' ? (
                  <div
                    className="grid max-h-full max-w-full rounded border border-white/20 bg-white/5 p-2"
                    style={{
                      gridTemplateColumns: `repeat(${previewPackCols}, minmax(0, 1fr))`,
                      gap: `${Math.max(3, Math.min(10, Math.round(padding / 2) + 3))}px`,
                    }}
                  >
                    {['#38bdf8', '#818cf8', '#f472b6', '#34d399', '#fbbf24', '#fb7185']
                      .slice(0, layout === 'vertical' ? 3 : layout === 'horizontal' ? 4 : 6)
                      .map((color, idx) => (
                        <div
                          key={idx}
                          className="flex h-10 w-10 items-center justify-center rounded border border-white/25"
                          style={{ backgroundColor: `${color}33` }}
                        >
                          <div
                            className="h-5 w-5 rounded-sm"
                            style={{ backgroundColor: color }}
                          />
                        </div>
                      ))}
                  </div>
                ) : (
                  <div
                    className="grid h-full w-full max-w-[260px] overflow-hidden rounded border border-white/25 bg-gradient-to-br from-sky-500/25 via-indigo-500/25 to-emerald-400/25"
                    style={{
                      gridTemplateColumns: `repeat(${previewSliceCols}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${previewSliceRows}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: previewSliceCols * previewSliceRows }).map((_, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-center border border-dashed border-white/60"
                      >
                        <span className="rounded bg-black/55 px-1 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                          #{idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">
                  {tab === 'pack' ? copy.packDropHint : copy.sliceDropHint}
                </span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {tab === 'pack' ? copy.uploadSprites : copy.uploadSheet} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                {tab === 'pack' ? <Layers className="h-4 w-4" /> : <Grid3X3 className="h-4 w-4" />}
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {tab === 'pack' ? 'PNG + CSS + JSON' : `${totalSliceFrames} FRAMES · ZIP`}
              </span>
            </div>

            {/* RIGHT CARD — Mode & Pre-Load Parameters Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.modeLabel}>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToolButton
                    size="sm"
                    variant={tab === 'pack' ? 'primary' : 'secondary'}
                    onClick={() => setTab('pack')}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{copy.tabPack}</span>
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={tab === 'slice' ? 'primary' : 'secondary'}
                    onClick={() => setTab('slice')}
                  >
                    <Grid3X3 className="h-3.5 w-3.5" />
                    <span>{copy.tabSlice}</span>
                  </ToolButton>
                </div>
              </ToolField>

              {tab === 'pack' ? (
                <>
                  <ToolField label={copy.layoutLabel}>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['grid', copy.layoutGrid],
                          ['horizontal', copy.layoutH],
                          ['vertical', copy.layoutV],
                        ] as const
                      ).map(([id, label]) => (
                        <ToolButton
                          key={id}
                          size="sm"
                          variant={layout === id ? 'primary' : 'secondary'}
                          onClick={() => setLayout(id)}
                        >
                          {label}
                        </ToolButton>
                      ))}
                    </div>
                  </ToolField>

                  <div className="grid grid-cols-2 gap-2">
                    {layout === 'grid' && (
                      <ToolField label={copy.colsLabel}>
                        <ToolInput
                          size="sm"
                          type="number"
                          min={1}
                          max={16}
                          step={1}
                          value={gridCols}
                          onChange={(e) => setGridCols(clampInt(Number(e.target.value) || 4, 1, 16, 4))}
                        />
                      </ToolField>
                    )}
                    <ToolField label={copy.prefixLabel}>
                      <ToolInput
                        size="sm"
                        value={prefix}
                        onChange={(e) => setPrefix(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                      />
                    </ToolField>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <ToolField label={copy.sliceCols}>
                      <ToolInput
                        size="sm"
                        type="number"
                        min={1}
                        max={24}
                        step={1}
                        value={sliceCols}
                        onChange={(e) => setSliceCols(clampInt(Number(e.target.value) || 1, 1, 24, 1))}
                      />
                    </ToolField>
                    <ToolField label={copy.sliceRows}>
                      <ToolInput
                        size="sm"
                        type="number"
                        min={1}
                        max={24}
                        step={1}
                        value={sliceRows}
                        onChange={(e) => setSliceRows(clampInt(Number(e.target.value) || 1, 1, 24, 1))}
                      />
                    </ToolField>
                  </div>

                  <ToolField label={copy.fpsLabel(fps)}>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[4, 8, 12, 24].map((v) => (
                        <ToolButton
                          key={v}
                          size="sm"
                          variant={fps === v ? 'primary' : 'secondary'}
                          onClick={() => setFps(v)}
                        >
                          {v} FPS
                        </ToolButton>
                      ))}
                    </div>
                  </ToolField>
                </>
              )}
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
                variant={tab === 'pack' ? 'primary' : 'secondary'}
                onClick={() => setTab('pack')}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{copy.tabPack}</span>
              </ToolButton>
              <ToolButton
                size="sm"
                variant={tab === 'slice' ? 'primary' : 'secondary'}
                onClick={() => setTab('slice')}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                <span>{copy.tabSlice}</span>
              </ToolButton>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {tab === 'pack' ? (
                <Layers className="h-7 w-7 text-[var(--pt-accent)]" />
              ) : (
                <Grid3X3 className="h-7 w-7 text-[var(--pt-accent)]" />
              )}
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {tab === 'pack' ? copy.packDropHint : copy.sliceDropHint}
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{tab === 'pack' ? copy.uploadSprites : copy.uploadSheet}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={loadingSample}
              onClick={() => void handleLoadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{loadingSample ? copy.generating : copy.loadSample}</span>
            </ToolButton>
          </div>

          {sliceError && (
            <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
              {sliceError}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded Sprite Pack / Slice Workspace */}
      {!isEmpty && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <ToolButton
                variant={tab === 'pack' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTab('pack')}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{copy.tabPack}</span>
              </ToolButton>
              <ToolButton
                variant={tab === 'slice' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTab('slice')}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                <span>{copy.tabSlice}</span>
              </ToolButton>
            </div>
          </div>

          {tab === 'pack' ? (
            <div className="space-y-4">
              <div
                className="flex flex-wrap items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex items-center gap-2.5">
                  <Layers className="h-4 w-4 text-[var(--pt-accent)]" />
                  <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                    {copy.loadedSpritesStat(
                      sprites.length,
                      packLayoutResult.width,
                      packLayoutResult.height,
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{copy.addSprites}</span>
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      sprites.forEach((s) => revokeLoadedImage(s.image))
                      setSprites([])
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{copy.clearAll}</span>
                  </ToolButton>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
                <ToolPanel title={copy.tabPack}>
                  <div className="space-y-3.5">
                    <ToolField label={copy.layoutLabel}>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            ['grid', copy.layoutGrid],
                            ['horizontal', copy.layoutH],
                            ['vertical', copy.layoutV],
                          ] as const
                        ).map(([id, label]) => (
                          <ToolButton
                            key={id}
                            size="sm"
                            variant={layout === id ? 'primary' : 'secondary'}
                            onClick={() => setLayout(id)}
                          >
                            {label}
                          </ToolButton>
                        ))}
                      </div>
                    </ToolField>

                    {layout === 'grid' && (
                      <ToolField label={copy.colsLabel}>
                        <ToolInput
                          size="sm"
                          type="number"
                          min={1}
                          max={16}
                          step={1}
                          value={gridCols}
                          onChange={(e) => setGridCols(clampInt(Number(e.target.value) || 4, 1, 16, 4))}
                        />
                      </ToolField>
                    )}

                    <ToolField label={copy.paddingLabel(padding)}>
                      <input
                        type="range"
                        min={0}
                        max={32}
                        value={padding}
                        onChange={(e) => setPadding(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={copy.prefixLabel}>
                      <ToolInput
                        size="sm"
                        value={prefix}
                        onChange={(e) => setPrefix(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                      />
                    </ToolField>

                    <div className="flex gap-2">
                      <ToolButton
                        variant="primary"
                        className="flex-1"
                        onClick={async () => {
                          if (!packCanvasRef.current) return
                          const blob = await canvasToBlob(packCanvasRef.current, 'image/png', 1)
                          downloadBlob(blob, 'sprite.png', { brand: true })
                        }}
                      >
                        <Download className="h-4 w-4" />
                        <span>{copy.downloadPng}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          sprites.forEach((s) => revokeLoadedImage(s.image))
                          setSprites([])
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>
                </ToolPanel>

                <ToolPanel
                  title={copy.previewTitle(packLayoutResult.width, packLayoutResult.height)}
                >
                  <CheckerboardStage className="min-h-[260px]">
                    <canvas
                      ref={packCanvasRef}
                      className="max-h-[54svh] max-w-full shadow-sm"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  </CheckerboardStage>
                </ToolPanel>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <ToolPanel title={copy.cssTitle} actions={<CopyButton value={generatedCss} />}>
                  <ToolTextarea readOnly rows={8} value={generatedCss} className="pt-mono text-xs" />
                </ToolPanel>
                <ToolPanel title={copy.jsonTitle} actions={<CopyButton value={generatedJson} />}>
                  <ToolTextarea readOnly rows={8} value={generatedJson} className="pt-mono text-xs" />
                </ToolPanel>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <ImageDropzone
                consumeRelay={false}
                onFiles={handleSliceFiles}
                compact
                currentImage={sheetImg}
                onClear={() => {
                  setSliceError(null)
                  revokeLoadedImage(sheetImg)
                  setSheetImg(null)
                }}
              />

              {sliceError && (
                <div className="border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-danger)]">
                  {sliceError}
                </div>
              )}

              {sheetImg && (
                <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
                  <ToolPanel title={copy.tabSlice}>
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-2 gap-2">
                        <ToolField label={copy.sliceCols}>
                          <ToolInput
                            size="sm"
                            type="number"
                            min={1}
                            max={24}
                            step={1}
                            value={sliceCols}
                            onChange={(e) => setSliceCols(clampInt(Number(e.target.value) || 1, 1, 24, 1))}
                          />
                        </ToolField>
                        <ToolField label={copy.sliceRows}>
                          <ToolInput
                            size="sm"
                            type="number"
                            min={1}
                            max={24}
                            step={1}
                            value={sliceRows}
                            onChange={(e) => setSliceRows(clampInt(Number(e.target.value) || 1, 1, 24, 1))}
                          />
                        </ToolField>
                      </div>

                      <ToolField label={copy.fpsLabel(fps)}>
                        <input
                          type="range"
                          min={1}
                          max={30}
                          value={fps}
                          onChange={(e) => setFps(Number(e.target.value))}
                          className="w-full accent-[var(--pt-accent)]"
                        />
                      </ToolField>

                      <ToolButton
                        variant="secondary"
                        className="w-full"
                        onClick={() => setPlaying((p) => !p)}
                      >
                        {playing ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        <span>{playing ? copy.stopAnim : copy.playAnim}</span>
                      </ToolButton>

                      <ToolButton
                        variant="primary"
                        className="w-full"
                        onClick={handleExportSliceZip}
                      >
                        <Package className="h-4 w-4" />
                        <span>{copy.exportZip(totalSliceFrames)}</span>
                      </ToolButton>
                    </div>
                  </ToolPanel>

                  <ToolPanel
                    title={`${copy.animPreviewTitle} (#${(frameIdx % totalSliceFrames) + 1} / ${totalSliceFrames})`}
                  >
                    <CheckerboardStage className="min-h-[260px]">
                      <canvas
                        ref={animCanvasRef}
                        className="h-44 w-44 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    </CheckerboardStage>
                  </ToolPanel>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
