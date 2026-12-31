import { ArrowDown, ArrowUp, Download, Film, Package, Sparkles, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { decodeGifFrames, encodeAnimatedGif } from '#/tools/image/gifUtils'
import type { DecodedGifFrame } from '#/tools/image/gifUtils'
import {
  canvasToBlob,
  createSampleImageFile,
  downloadBlob,
  formatBytes,
  loadImageFromFile,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import { createStoreZip } from '#/tools/image/zipUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'

type StudioTab = 'make' | 'split'

interface GifFrameInput {
  id: string
  image: LoadedImage
}

interface GifCopy {
  tabMake: string
  tabSplit: string
  makeDropTitle: string
  makeDropSub: string
  splitDropTitle: string
  splitDropSub: string
  widthLabel: string
  heightLabel: string
  delayLabel: (ms: number) => string
  colorsLabel: (c: number) => string
  loopLabel: string
  loopForever: string
  loopOnce: string
  fitLabel: string
  fitContain: string
  fitCover: string
  buildGif: string
  building: (pct: number) => string
  downloadGif: string
  framesCount: (n: number) => string
  clearAll: string
  // Split & Optimize tab
  decodedFrames: string
  originalSize: string
  optimizedSize: string
  speedLabel: (v: number) => string
  maxWidthLabel: string
  dropEveryLabel: string
  dropNone: string
  dropEvery2: string
  dropEvery3: string
  optimizeGif: string
  downloadFramesZip: (n: number) => string
  decodeErr: string
}

const COPY: Record<LocaleId, GifCopy> = {
  en: {
    tabMake: 'Images → GIF Maker',
    tabSplit: 'GIF Splitter & Optimizer',
    makeDropTitle: 'Drop 2+ images to combine into an animated GIF',
    makeDropSub: 'Supports PNG, JPEG, WebP — reorder frames and tune speed locally',
    splitDropTitle: 'Drop an animated .gif file to split frames or compress',
    splitDropSub: 'Decode every frame to PNG/ZIP, change speed, drop frames, or shrink palette',
    widthLabel: 'Output Width (px)',
    heightLabel: 'Output Height (px)',
    delayLabel: (ms) => `Frame Delay (${ms} ms · ${(1000 / Math.max(20, ms)).toFixed(1)} FPS)`,
    colorsLabel: (c) => `Palette Colors (${c})`,
    loopLabel: 'Loop Mode',
    loopForever: 'Loop Forever',
    loopOnce: 'Play Once',
    fitLabel: 'Frame Fit',
    fitContain: 'Contain (Keep Whole)',
    fitCover: 'Cover (Fill & Crop)',
    buildGif: 'Generate Animated GIF',
    building: (p) => `Encoding ${p}%…`,
    downloadGif: 'Download GIF',
    framesCount: (n) => `${n} frame(s)`,
    clearAll: 'Clear',
    decodedFrames: 'Decoded Frames',
    originalSize: 'Original GIF',
    optimizedSize: 'Optimized GIF',
    speedLabel: (v) => `Speed Multiplier (${v.toFixed(2)}×)`,
    maxWidthLabel: 'Target Width (px)',
    dropEveryLabel: 'Frame Reduction',
    dropNone: 'Keep all frames',
    dropEvery2: 'Keep every 2nd frame (50% fewer)',
    dropEvery3: 'Keep every 3rd frame',
    optimizeGif: 'Re-Encode & Compress GIF',
    downloadFramesZip: (n) => `Download All ${n} PNGs (ZIP)`,
    decodeErr: 'Unable to decode this file as an animated GIF.',
  },
  'zh-CN': {
    tabMake: '多图合成 GIF',
    tabSplit: 'GIF 拆帧与压缩优化',
    makeDropTitle: '拖入多张图片，一键合成为循环 GIF 动图',
    makeDropSub: '支持 PNG / JPEG / WebP，自由排序、调帧率与色彩数',
    splitDropTitle: '拖入 GIF 动图，进行逐帧拆解、变速或体积压缩',
    splitDropSub: '纯前端无损解帧导出 PNG/ZIP，支持缩放尺寸、抽帧与降色压缩',
    widthLabel: '输出宽度（px）',
    heightLabel: '输出高度（px）',
    delayLabel: (ms) => `单帧停留（${ms} ms · ${(1000 / Math.max(20, ms)).toFixed(1)} FPS）`,
    colorsLabel: (c) => `调色板色数（${c} 色）`,
    loopLabel: '循环方式',
    loopForever: '无限循环',
    loopOnce: '仅播放一次',
    fitLabel: '画面适配',
    fitContain: '完整保留（Contain）',
    fitCover: '裁切填满（Cover）',
    buildGif: '生成 GIF 动图',
    building: (p) => `正在编码 ${p}%…`,
    downloadGif: '下载 GIF',
    framesCount: (n) => `共 ${n} 帧`,
    clearAll: '清空',
    decodedFrames: '解析帧数',
    originalSize: '原始体积',
    optimizedSize: '压缩后体积',
    speedLabel: (v) => `播放倍速（${v.toFixed(2)}×）`,
    maxWidthLabel: '输出宽度（px）',
    dropEveryLabel: '抽帧减重',
    dropNone: '保留全部帧',
    dropEvery2: '隔 1 帧保留（减半体积）',
    dropEvery3: '每 3 帧保留 1 帧',
    optimizeGif: '重新编码并压缩 GIF',
    downloadFramesZip: (n) => `打包下载全部 ${n} 帧 PNG (ZIP)`,
    decodeErr: '无法将该文件解析为 GIF 动图，请确认上传的是 .gif 文件。',
  },
  ja: {
    tabMake: '複数画像 → GIF作成',
    tabSplit: 'GIF分解・圧縮最適化',
    makeDropTitle: '複数画像をドロップしてアニメーションGIFを作成',
    makeDropSub: '順番変更・フレーム速度・色数を調整してローカルエンコード',
    splitDropTitle: 'GIFファイルをドロップして全フレーム分解または軽量化',
    splitDropSub: 'PNG/ZIP書き出し、速度変更、間引き、パレット削減による圧縮に対応',
    widthLabel: '出力幅 (px)',
    heightLabel: '出力高さ (px)',
    delayLabel: (ms) => `フレーム間隔（${ms} ms · ${(1000 / Math.max(20, ms)).toFixed(1)} FPS）`,
    colorsLabel: (c) => `パレット色数（${c} 色）`,
    loopLabel: 'ループ設定',
    loopForever: '無限ループ',
    loopOnce: '1回のみ再生',
    fitLabel: 'フィット方式',
    fitContain: '全体収容',
    fitCover: '全面トリミング',
    buildGif: 'GIFを生成',
    building: (p) => `エンコード中 ${p}%…`,
    downloadGif: 'GIFを保存',
    framesCount: (n) => `${n} フレーム`,
    clearAll: 'クリア',
    decodedFrames: '抽出フレーム数',
    originalSize: '元のサイズ',
    optimizedSize: '最適化後サイズ',
    speedLabel: (v) => `再生速度（${v.toFixed(2)}×）`,
    maxWidthLabel: 'リサイズ幅 (px)',
    dropEveryLabel: 'フレーム間引き',
    dropNone: '全フレーム保持',
    dropEvery2: '2フレームに1枚保持',
    dropEvery3: '3フレームに1枚保持',
    optimizeGif: 'GIFを再エンコード圧縮',
    downloadFramesZip: (n) => `全 ${n} 枚をZIPで保存`,
    decodeErr: 'GIFファイルとして解析できませんでした。',
  },
}

async function createSampleAnimatedGifFile(): Promise<File> {
  const w = 240
  const h = 180
  const frameCount = 6
  const frames: Array<{ source: HTMLCanvasElement; delayMs: number }> = []
  for (let f = 0; f < frameCount; f++) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    if (ctx) {
      const phase = (f / frameCount) * Math.PI * 2
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7)
      sky.addColorStop(0, '#1D354F')
      sky.addColorStop(1, '#E8D5B7')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, h)

      ctx.fillStyle = '#C4452D'
      ctx.beginPath()
      ctx.arc(w * 0.7, h * 0.34 + Math.sin(phase) * 8, 26, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#243C54'
      ctx.beginPath()
      ctx.moveTo(0, h * 0.72)
      ctx.lineTo(w * 0.48, h * 0.36)
      ctx.lineTo(w, h * 0.72)
      ctx.lineTo(w, h)
      ctx.lineTo(0, h)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#1E4663'
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w; x += 8) {
        const y = h * 0.76 + Math.sin(x * 0.06 + phase) * 7
        ctx.lineTo(x, y)
      }
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fill()
    }
    frames.push({ source: c, delayMs: 140 })
  }
  const blob = await encodeAnimatedGif({
    frames,
    width: w,
    height: h,
    maxColors: 64,
    repeat: 0,
    fit: 'contain',
  })
  return new File([blob], 'panetool-sample.gif', { type: 'image/gif' })
}

export function ImageGifStudioTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<StudioTab>('make')

  // Tab 1: Images -> GIF
  const [inputs, setInputs] = useState<GifFrameInput[]>([])
  const [outW, setOutW] = useState(480)
  const [outH, setOutH] = useState(480)
  const [delayMs, setDelayMs] = useState(350)
  const [maxColors, setMaxColors] = useState(128)
  const [repeat, setRepeat] = useState(0)
  const [fit, setFit] = useState<'contain' | 'cover'>('contain')
  const [madeBlob, setMadeBlob] = useState<Blob | null>(null)
  const [madeUrl, setMadeUrl] = useState<string | null>(null)
  const [encodingPct, setEncodingPct] = useState<number | null>(null)

  // Tab 2: GIF Split & Optimize
  const [gifFile, setGifFile] = useState<File | null>(null)
  const [decoded, setDecoded] = useState<{ width: number; height: number; frames: DecodedGifFrame[] } | null>(null)
  const [splitError, setSplitError] = useState<string | null>(null)
  const [speedMult, setSpeedMult] = useState(1)
  const [optWidth, setOptWidth] = useState(480)
  const [optColors, setOptColors] = useState(96)
  const [dropStep, setDropStep] = useState<1 | 2 | 3>(1)
  const [optBlob, setOptBlob] = useState<Blob | null>(null)
  const [optUrl, setOptUrl] = useState<string | null>(null)
  const [optPct, setOptPct] = useState<number | null>(null)
  const [draggingFile, setDraggingFile] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)
  const dragDepthRef = useRef(0)
  const landingInputRef = useRef<HTMLInputElement | null>(null)

  const inputsRef = useRef<GifFrameInput[]>([])
  const madeUrlRef = useRef<string | null>(null)
  const optUrlRef = useRef<string | null>(null)
  inputsRef.current = inputs
  madeUrlRef.current = madeUrl
  optUrlRef.current = optUrl

  const clearMadeGif = useCallback(() => {
    if (madeUrlRef.current) {
      URL.revokeObjectURL(madeUrlRef.current)
      madeUrlRef.current = null
    }
    setMadeUrl(null)
    setMadeBlob(null)
  }, [])

  useEffect(() => {
    return () => {
      inputsRef.current.forEach((i) => revokeLoadedImage(i.image))
      if (madeUrlRef.current) URL.revokeObjectURL(madeUrlRef.current)
      if (optUrlRef.current) URL.revokeObjectURL(optUrlRef.current)
    }
  }, [])

  const handleMakeFiles = useCallback(async (files: File[]) => {
    const added: GifFrameInput[] = []
    for (const f of files) {
      try {
        const img = await loadImageFromFile(f)
        added.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, image: img })
      } catch {
        // skip
      }
    }
    if (added.length > 0) {
      setInputs((prev) => {
        const next = [...prev, ...added]
        if (prev.length === 0) {
          const first = added[0].image
          const scale = Math.min(1, 640 / Math.max(first.width, first.height))
          setOutW(Math.max(64, Math.round(first.width * scale)))
          setOutH(Math.max(64, Math.round(first.height * scale)))
        }
        return next
      })
    }
  }, [])

  const handleBuildGif = async () => {
    if (inputs.length === 0) return
    setEncodingPct(1)
    try {
      const blob = await encodeAnimatedGif({
        frames: inputs.map((i) => ({ source: i.image.element, delayMs })),
        width: Math.max(32, Math.min(1280, outW)),
        height: Math.max(32, Math.min(1280, outH)),
        maxColors,
        repeat,
        fit,
        onProgress: (r) => setEncodingPct(Math.max(1, Math.round(r * 100))),
      })
      if (madeUrlRef.current) URL.revokeObjectURL(madeUrlRef.current)
      const nextUrl = URL.createObjectURL(blob)
      madeUrlRef.current = nextUrl
      setMadeBlob(blob)
      setMadeUrl(nextUrl)
    } finally {
      setEncodingPct(null)
    }
  }

  const handleGifUpload = useCallback(
    async (files: File[]) => {
      const file = files[0]
      if (!file) return
      setSplitError(null)
      setOptBlob(null)
      if (optUrlRef.current) {
        URL.revokeObjectURL(optUrlRef.current)
        optUrlRef.current = null
        setOptUrl(null)
      }
      try {
        const targetFile =
          file.name === 'panetool-ukiyoe-sample.png' && file.type === 'image/png'
            ? await createSampleAnimatedGifFile()
            : file
        const res = await decodeGifFrames(targetFile)
        setGifFile(targetFile)
        setDecoded(res)
        setOptWidth(Math.min(res.width, 640))
      } catch {
        setSplitError(copy.decodeErr)
        setGifFile(null)
        setDecoded(null)
      }
    },
    [copy.decodeErr],
  )

  const handleDownloadFramesZip = async () => {
    if (!decoded || !gifFile) return
    const base = gifFile.name.replace(/\.[^/.]+$/, '') || 'gif'
    const entries: Array<{ name: string; blob: Blob }> = []
    for (const f of decoded.frames) {
      const blob = await canvasToBlob(f.canvas, 'image/png', 1)
      entries.push({
        name: `${base}_frame_${String(f.index + 1).padStart(3, '0')}.png`,
        blob,
      })
    }
    const zip = await createStoreZip(entries)
    downloadBlob(zip, `${base}-frames-${decoded.frames.length}.zip`)
  }

  const handleOptimizeGif = async () => {
    if (!decoded) return
    setOptPct(1)
    try {
      const kept = decoded.frames.filter((_, i) => i % dropStep === 0)
      const targetW = Math.max(32, Math.min(1280, optWidth))
      const targetH = Math.max(
        32,
        Math.round((decoded.height * targetW) / Math.max(1, decoded.width)),
      )
      const blob = await encodeAnimatedGif({
        frames: kept.map((f) => ({
          source: f.canvas,
          delayMs: Math.max(20, Math.round((f.delayMs * dropStep) / Math.max(0.25, speedMult))),
        })),
        width: targetW,
        height: targetH,
        maxColors: optColors,
        repeat: 0,
        fit: 'contain',
        onProgress: (r) => setOptPct(Math.max(1, Math.round(r * 100))),
      })
      if (optUrlRef.current) URL.revokeObjectURL(optUrlRef.current)
      const nextOptUrl = URL.createObjectURL(blob)
      optUrlRef.current = nextOptUrl
      setOptBlob(blob)
      setOptUrl(nextOptUrl)
    } finally {
      setOptPct(null)
    }
  }

  const isLanding = (tab === 'make' && inputs.length === 0) || (tab === 'split' && !decoded)

  const handleLandingSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    try {
      if (tab === 'split') {
        const sampleGif = await createSampleAnimatedGifFile()
        await handleGifUpload([sampleGif])
      } else {
        const [f1, f2] = await Promise.all([
          createSampleImageFile('scene'),
          createSampleImageFile('emblem'),
        ])
        await handleMakeFiles([f1, f2])
      }
    } finally {
      setLoadingSample(false)
    }
  }

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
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
        if (dragDepthRef.current === 0) setDraggingFile(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFile(false)
        const files = Array.from(e.dataTransfer.files)
        if (files.length === 0) return
        if (tab === 'split') {
          void handleGifUpload(files)
        } else {
          void handleMakeFiles(files)
        }
      }}
    >
      <input
        ref={landingInputRef}
        type="file"
        accept={tab === 'split' ? 'image/gif,.gif' : 'image/*'}
        multiple={tab === 'make'}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length > 0) {
            if (tab === 'split') void handleGifUpload(files)
            else void handleMakeFiles(files)
          }
          e.target.value = ''
        }}
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Film className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {tab === 'split' ? copy.splitDropTitle : copy.makeDropTitle}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — GIF Studio Deck */}
      {isLanding && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="flex flex-wrap justify-center gap-2">
            <ToolButton
              variant={tab === 'make' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('make')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.tabMake}</span>
            </ToolButton>
            <ToolButton
              variant={tab === 'split' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('split')}
            >
              <Film className="h-3.5 w-3.5" />
              <span>{copy.tabSplit}</span>
            </ToolButton>
          </div>

          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Filmstrip Preview */}
            <button
              type="button"
              onClick={() => landingInputRef.current?.click()}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Film className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {tab === 'make' ? copy.tabMake : copy.tabSplit}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {tab === 'make'
                    ? `${(1000 / Math.max(20, delayMs)).toFixed(1)} FPS`
                    : `${speedMult.toFixed(2)}×`}
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-white/10 bg-[#141720] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="grid flex-1 grid-cols-4 items-center gap-2">
                  {[1, 2, 3, 4].map((f) => (
                    <div
                      key={f}
                      className="flex aspect-square flex-col justify-between rounded border border-white/15 bg-gradient-to-br from-white/12 to-white/4 p-2"
                    >
                      <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)]">
                        F{f}
                      </span>
                      <div className="mx-auto h-5 w-5 rounded-full bg-white/20" />
                      <span className="pt-mono text-[0.75rem] text-white/50">
                        {tab === 'make' ? `${delayMs}ms` : 'PNG'}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center justify-between pt-mono text-[0.75rem] text-white/60">
                  <span className="truncate">
                    {tab === 'make' ? copy.makeDropTitle : copy.splitDropTitle}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">
                  {tab === 'make' ? 'PNG · JPEG · WEBP → GIF' : 'GIF → PNG ZIP / COMPRESS'}
                </span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {tab === 'make' ? '+ FRAMES →' : 'LOAD GIF →'}
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Film className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {tab === 'make' ? 'IMG → GIF' : 'GIF → ZIP'}
              </span>
            </div>

            {/* RIGHT CARD — Pre-Load GIF Settings Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {tab === 'make' ? (
                <>
                  <ToolField label={copy.delayLabel(delayMs)}>
                    <input
                      type="range"
                      min={40}
                      max={2000}
                      step={10}
                      value={delayMs}
                      onChange={(e) => setDelayMs(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={copy.colorsLabel(maxColors)}>
                    <input
                      type="range"
                      min={16}
                      max={256}
                      step={8}
                      value={maxColors}
                      onChange={(e) => setMaxColors(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <div className="grid grid-cols-2 gap-2">
                    <ToolField label={copy.loopLabel}>
                      <ToolSelect
                        size="sm"
                        value={String(repeat)}
                        onChange={(e) => setRepeat(Number(e.target.value))}
                      >
                        <option value="0">{copy.loopForever}</option>
                        <option value="-1">{copy.loopOnce}</option>
                      </ToolSelect>
                    </ToolField>
                    <ToolField label={copy.fitLabel}>
                      <ToolSelect
                        size="sm"
                        value={fit}
                        onChange={(e) => setFit(e.target.value as 'contain' | 'cover')}
                      >
                        <option value="contain">{copy.fitContain}</option>
                        <option value="cover">{copy.fitCover}</option>
                      </ToolSelect>
                    </ToolField>
                  </div>
                </>
              ) : (
                <>
                  <ToolField label={copy.speedLabel(speedMult)}>
                    <input
                      type="range"
                      min={0.25}
                      max={4}
                      step={0.25}
                      value={speedMult}
                      onChange={(e) => setSpeedMult(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={copy.colorsLabel(optColors)}>
                    <input
                      type="range"
                      min={16}
                      max={256}
                      step={8}
                      value={optColors}
                      onChange={(e) => setOptColors(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                  <ToolField label={copy.dropEveryLabel}>
                    <ToolSelect
                      size="sm"
                      value={String(dropStep)}
                      onChange={(e) => setDropStep(Number(e.target.value) as 1 | 2 | 3)}
                    >
                      <option value="1">{copy.dropNone}</option>
                      <option value="2">{copy.dropEvery2}</option>
                      <option value="3">{copy.dropEvery3}</option>
                    </ToolSelect>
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
            <button
              type="button"
              onClick={() => landingInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Film className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {tab === 'make' ? copy.makeDropTitle : copy.splitDropTitle}
              </div>
              <p className="text-xs text-[var(--pt-ink-muted)]">
                {tab === 'make' ? copy.makeDropSub : copy.splitDropSub}
              </p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => landingInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{tab === 'make' ? copy.tabMake : copy.tabSplit}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={loadingSample}
              onClick={() => void handleLandingSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{loadingSample ? '…' : 'Sample'}</span>
            </ToolButton>
          </div>

          {splitError && tab === 'split' && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {splitError}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Active GIF Maker / Splitter Studio */}
      {!isLanding && (
        <>
          <div className="flex flex-wrap gap-2">
            <ToolButton
              variant={tab === 'make' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('make')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.tabMake}</span>
            </ToolButton>
            <ToolButton
              variant={tab === 'split' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('split')}
            >
              <Film className="h-3.5 w-3.5" />
              <span>{copy.tabSplit}</span>
            </ToolButton>
          </div>

          {tab === 'make' ? (
            <div className="space-y-4">
              <ImageDropzone
                multiple
                onFiles={handleMakeFiles}
                title={copy.makeDropTitle}
                subtitle={copy.makeDropSub}
              />

              {inputs.length > 0 && (
                <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
                  <ToolPanel title={copy.framesCount(inputs.length)}>
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-2 gap-2">
                        <ToolField label={copy.widthLabel}>
                          <ToolInput
                            size="sm"
                            type="number"
                            min={32}
                            max={1280}
                            value={outW}
                            onChange={(e) => setOutW(Number(e.target.value) || 480)}
                          />
                        </ToolField>
                        <ToolField label={copy.heightLabel}>
                          <ToolInput
                            size="sm"
                            type="number"
                            min={32}
                            max={1280}
                            value={outH}
                            onChange={(e) => setOutH(Number(e.target.value) || 480)}
                          />
                        </ToolField>
                      </div>

                  <ToolField label={copy.delayLabel(delayMs)}>
                    <input
                      type="range"
                      min={40}
                      max={2000}
                      step={10}
                      value={delayMs}
                      onChange={(e) => setDelayMs(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  <ToolField label={copy.colorsLabel(maxColors)}>
                    <input
                      type="range"
                      min={16}
                      max={256}
                      step={8}
                      value={maxColors}
                      onChange={(e) => setMaxColors(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>

                  <div className="grid grid-cols-2 gap-2">
                    <ToolField label={copy.loopLabel}>
                      <ToolSelect
                        value={String(repeat)}
                        onChange={(e) => setRepeat(Number(e.target.value))}
                      >
                        <option value="0">{copy.loopForever}</option>
                        <option value="-1">{copy.loopOnce}</option>
                      </ToolSelect>
                    </ToolField>
                    <ToolField label={copy.fitLabel}>
                      <ToolSelect
                        value={fit}
                        onChange={(e) => setFit(e.target.value as 'contain' | 'cover')}
                      >
                        <option value="contain">{copy.fitContain}</option>
                        <option value="cover">{copy.fitCover}</option>
                      </ToolSelect>
                    </ToolField>
                  </div>

                  <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                    {inputs.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-1.5"
                      >
                        <img
                          src={item.image.url}
                          alt={item.image.name}
                          className="h-8 w-8 shrink-0 object-cover"
                        />
                        <span className="min-w-0 flex-1 truncate pt-mono text-xs">
                          {idx + 1}. {item.image.name}
                        </span>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          className="px-1"
                          disabled={idx === 0}
                          onClick={() =>
                            setInputs((prev) => {
                              const arr = [...prev]
                              const [x] = arr.splice(idx, 1)
                              arr.splice(idx - 1, 0, x)
                              return arr
                            })
                          }
                        >
                          <ArrowUp className="h-3 w-3" />
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          className="px-1"
                          disabled={idx === inputs.length - 1}
                          onClick={() =>
                            setInputs((prev) => {
                              const arr = [...prev]
                              const [x] = arr.splice(idx, 1)
                              arr.splice(idx + 1, 0, x)
                              return arr
                            })
                          }
                        >
                          <ArrowDown className="h-3 w-3" />
                        </ToolButton>
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          className="px-1"
                          onClick={() => {
                            revokeLoadedImage(item.image)
                            const next = inputs.filter((i) => i.id !== item.id)
                            setInputs(next)
                            if (next.length === 0) {
                              clearMadeGif()
                            }
                          }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </ToolButton>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <ToolButton
                      variant="primary"
                      className="flex-1"
                      disabled={encodingPct !== null}
                      onClick={handleBuildGif}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {encodingPct !== null ? copy.building(encodingPct) : copy.buildGif}
                      </span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        inputs.forEach((i) => revokeLoadedImage(i.image))
                        setInputs([])
                        clearMadeGif()
                      }}
                    >
                      {copy.clearAll}
                    </ToolButton>
                  </div>
                </div>
              </ToolPanel>

              <ToolPanel
                title={madeBlob ? `${copy.downloadGif} (${formatBytes(madeBlob.size)})` : copy.tabMake}
                actions={
                  madeBlob && (
                    <ToolButton
                      variant="primary"
                      size="sm"
                      onClick={() => downloadBlob(madeBlob, 'panetool-animated.gif')}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadGif}</span>
                    </ToolButton>
                  )
                }
              >
                <CheckerboardStage className="min-h-[300px]">
                  {madeUrl ? (
                    <img src={madeUrl} alt="Animated GIF" className="max-h-[480px] max-w-full" />
                  ) : (
                    <div className="grid grid-cols-3 gap-2 p-2">
                      {inputs.slice(0, 9).map((it) => (
                        <img
                          key={it.id}
                          src={it.image.url}
                          alt={it.image.name}
                          className="h-24 w-24 border border-[var(--pt-border)] object-cover"
                        />
                      ))}
                    </div>
                  )}
                </CheckerboardStage>
              </ToolPanel>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <ImageDropzone
            accept="image/gif,.gif"
            onFiles={handleGifUpload}
            title={copy.splitDropTitle}
            subtitle={copy.splitDropSub}
          />

          {splitError && (
            <div className="border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {splitError}
            </div>
          )}

          {decoded && gifFile && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <StatTile label={copy.decodedFrames} value={String(decoded.frames.length)} />
                <StatTile
                  label={copy.originalSize}
                  value={`${formatBytes(gifFile.size)} (${decoded.width}×${decoded.height})`}
                />
                <StatTile
                  label={copy.optimizedSize}
                  value={optBlob ? formatBytes(optBlob.size) : '—'}
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
                <ToolPanel title={copy.tabSplit}>
                  <div className="space-y-3.5">
                    <ToolField label={copy.maxWidthLabel}>
                      <ToolInput
                        type="number"
                        min={32}
                        max={1280}
                        value={optWidth}
                        onChange={(e) => setOptWidth(Number(e.target.value) || decoded.width)}
                      />
                    </ToolField>

                    <ToolField label={copy.speedLabel(speedMult)}>
                      <input
                        type="range"
                        min={0.25}
                        max={4}
                        step={0.25}
                        value={speedMult}
                        onChange={(e) => setSpeedMult(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={copy.colorsLabel(optColors)}>
                      <input
                        type="range"
                        min={16}
                        max={256}
                        step={8}
                        value={optColors}
                        onChange={(e) => setOptColors(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={copy.dropEveryLabel}>
                      <ToolSelect
                        size="sm"
                        value={String(dropStep)}
                        onChange={(e) => setDropStep(Number(e.target.value) as 1 | 2 | 3)}
                      >
                        <option value="1">{copy.dropNone}</option>
                        <option value="2">{copy.dropEvery2}</option>
                        <option value="3">{copy.dropEvery3}</option>
                      </ToolSelect>
                    </ToolField>

                    <ToolButton
                      variant="primary"
                      className="w-full"
                      disabled={optPct !== null}
                      onClick={handleOptimizeGif}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>{optPct !== null ? copy.building(optPct) : copy.optimizeGif}</span>
                    </ToolButton>

                    {optBlob && (
                      <ToolButton
                        variant="secondary"
                        className="w-full"
                        onClick={() =>
                          downloadBlob(
                            optBlob,
                            `${gifFile.name.replace(/\.[^/.]+$/, '')}-optimized.gif`,
                          )
                        }
                      >
                        <Download className="h-4 w-4" />
                        <span>
                          {copy.downloadGif} ({formatBytes(optBlob.size)})
                        </span>
                      </ToolButton>
                    )}

                    <ToolButton
                      variant="secondary"
                      className="w-full"
                      onClick={handleDownloadFramesZip}
                    >
                      <Package className="h-4 w-4" />
                      <span>{copy.downloadFramesZip(decoded.frames.length)}</span>
                    </ToolButton>
                  </div>
                </ToolPanel>

                <ToolPanel title={copy.framesCount(decoded.frames.length)}>
                  {optUrl && (
                    <div className="mb-4">
                      <CheckerboardStage className="min-h-[180px]">
                        <img src={optUrl} alt="Optimized GIF" className="max-h-[300px] max-w-full" />
                      </CheckerboardStage>
                    </div>
                  )}
                  <div className="grid max-h-[520px] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
                    {decoded.frames.map((frame) => (
                      <div
                        key={frame.index}
                        className="flex flex-col gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-1.5"
                      >
                        <img
                          src={frame.previewUrl}
                          alt={`Frame ${frame.index + 1}`}
                          className="aspect-square w-full bg-[var(--pt-surface-alt)] object-contain"
                        />
                        <div className="flex items-center justify-between pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          <span>
                            #{frame.index + 1} · {frame.delayMs}ms
                          </span>
                          <button
                            type="button"
                            className="cursor-pointer hover:text-[var(--pt-accent)]"
                            onClick={async () => {
                              const blob = await canvasToBlob(frame.canvas, 'image/png', 1)
                              downloadBlob(blob, `frame_${String(frame.index + 1).padStart(3, '0')}.png`)
                            }}
                          >
                            <Download className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </ToolPanel>
              </div>
            </>
          )}
        </div>
      )}
        </>
      )}
    </div>
  )
}
