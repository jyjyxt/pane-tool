import { Download, Grid3X3, Layers, Package, Play, Square, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type SpriteTab = 'pack' | 'slice'
type PackLayout = 'horizontal' | 'vertical' | 'grid'

interface SpriteFrame {
  id: string
  name: string
  image: LoadedImage
}

interface SpriteCopy {
  tabPack: string
  tabSlice: string
  packDropTitle: string
  packDropSub: string
  sliceDropTitle: string
  sliceDropSub: string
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
    tabPack: 'Pack Sprites → Sheet + CSS',
    tabSlice: 'Slice Sprite Sheet + Animate',
    packDropTitle: 'Drop multiple icons or animation frames to pack into a sprite sheet',
    packDropSub: 'Generates PNG sprite sheet plus ready-to-paste CSS background-position classes and JSON atlas',
    sliceDropTitle: 'Drop a sprite sheet image to slice into frames & preview animation',
    sliceDropSub: 'Define columns × rows, inspect playback at custom FPS, and download all frames as ZIP',
    layoutLabel: 'Packing Layout',
    layoutH: 'Horizontal Strip',
    layoutV: 'Vertical Strip',
    layoutGrid: 'Compact Grid',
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
    tabPack: '多图打包雪碧图 + CSS',
    tabSlice: '切分精灵图 + 动画预览',
    packDropTitle: '拖入多张小图标或序列帧，一键打包成 PNG 精灵图（Sprite Sheet）',
    packDropSub: '同步生成可直接使用的 CSS 雪碧图样式代码与 JSON 坐标表（Atlas）',
    sliceDropTitle: '拖入一张精灵图 / 雪碧图，按行列切分并实时播放帧动画',
    sliceDropSub: '自定义行列数与播放帧率，一键打包导出全部单帧 PNG（ZIP）',
    layoutLabel: '排列布局',
    layoutH: '横向单排（Horizontal）',
    layoutV: '纵向单列（Vertical）',
    layoutGrid: '紧凑网格（Grid）',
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
    tabPack: 'スプライト結合＋CSS生成',
    tabSlice: 'スプライト分割＋アニメ確認',
    packDropTitle: '複数のアイコンやコマ画像をドロップしてスプライトシートに結合',
    packDropSub: 'PNG書き出しと同時にCSSクラス・JSONアトラス座標を自動生成',
    sliceDropTitle: 'スプライトシート画像をドロップして分割・アニメーション確認',
    sliceDropSub: '列×行を指定してFPS再生を確認し、全フレームをZIP出力',
    layoutLabel: '配置レイアウト',
    layoutH: '横一列',
    layoutV: '縦一列',
    layoutGrid: 'グリッド配置',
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

  useEffect(() => {
    return () => {
      sprites.forEach((s) => revokeLoadedImage(s.image))
      revokeLoadedImage(sheetImg)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  return (
    <div className="space-y-4">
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

      {tab === 'pack' ? (
        <div className="space-y-4">
          <ImageDropzone
            multiple
            sampleVariant="emblem"
            onFiles={handlePackFiles}
            title={copy.packDropTitle}
            subtitle={copy.packDropSub}
          />

          {sprites.length > 0 && (
            <>
              <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
                <ToolPanel title={copy.tabPack}>
                  <div className="space-y-3.5">
                    <ToolField label={copy.layoutLabel}>
                      <ToolSelect
                        value={layout}
                        onChange={(e) => setLayout(e.target.value as PackLayout)}
                      >
                        <option value="grid">{copy.layoutGrid}</option>
                        <option value="horizontal">{copy.layoutH}</option>
                        <option value="vertical">{copy.layoutV}</option>
                      </ToolSelect>
                    </ToolField>

                    {layout === 'grid' && (
                      <ToolField label={copy.colsLabel}>
                        <ToolInput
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
                          downloadBlob(blob, 'sprite.png')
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
                      className="max-h-[420px] max-w-full shadow-sm"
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
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <ImageDropzone
            onFiles={async (files) => {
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
            }}
            compact={Boolean(sheetImg)}
            currentImage={sheetImg}
            title={copy.sliceDropTitle}
            subtitle={copy.sliceDropSub}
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
    </div>
  )
}
