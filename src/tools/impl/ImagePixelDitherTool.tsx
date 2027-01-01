import {
  Check,
  Columns2,
  Copy,
  Download,
  Eye,
  FileCode2,
  Grid3x3,
  Monitor,
  Palette,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import { ImageRelayBar } from '#/tools/image/ImageRelayBar'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'
import { ShareToXButton } from '#/tools/social/ShareToXButton'
import {
  CURATED_PIXEL_PALETTES,
  DEFAULT_PIXEL_OPTIONS,
  PIXEL_STYLE_PRESETS,
  buildGplPaletteText,
  buildPixelArtSvg,
  renderPixelArt,
  renderScaledPixelCanvas,
} from '#/tools/image/pixelArtEngine'
import type {
  DownsampleMode,
  PixelArtOptions,
  PixelArtResult,
  PixelDitherAlgo,
} from '#/tools/image/pixelArtEngine'
import type { PointerEvent as ReactPointerEvent } from 'react'

type ExportScaleMode = '1' | '2' | '4' | '8' | 'match'

interface DitherCopy {
  loadError: string
  controlsEyebrow: string
  controlsTitle: string
  presetsTitle: string
  presetNames: Record<string, string>
  resLabel: (longEdge: number) => string
  downsampleLabel: string
  downsampleCrisp: string
  downsampleSmooth: string
  downsampleNearest: string
  sharpenLabel: (v: number) => string
  orphanLabel: string
  orphanOff: string
  orphanGentle: string
  orphanStrong: string
  paletteLabel: string
  paletteAdaptive: string
  adaptiveCountLabel: (n: number) => string
  paletteHint: string
  resetPalette: string
  copyPalette: string
  copiedPalette: string
  downloadGpl: string
  algoLabel: string
  algoNone: string
  algoBayer2: string
  algoBayer4: string
  algoBayer8: string
  algoFloyd: string
  algoAtkinson: string
  algoJjn: string
  strengthLabel: (v: number) => string
  toneSection: string
  hueShiftLabel: (v: number) => string
  hueShiftHint: string
  saturationLabel: (v: number) => string
  contrastLabel: (v: number) => string
  brightnessLabel: (v: number) => string
  outlineToggle: string
  outlineColor: string
  previewTitle: (w: number, h: number) => string
  compareSplit: string
  compareHold: string
  gridOverlay: string
  scanlinesOverlay: string
  originalLabel: string
  pixelArtLabel: string
  exportScaleLabel: string
  scaleNative: string
  scaleMatch: string
  downloadPng: string
  downloadSvg: string
  resetControls: string
  colorsStat: (n: number) => string
}

const COPY: Record<LocaleId, DitherCopy> = {
  en: {
    loadError: 'Unable to load image',
    controlsEyebrow: 'OKLab Perceptual Quantization',
    controlsTitle: 'Pixel Art & Dithering Lab',
    presetsTitle: 'Style Presets',
    presetNames: {
      'anime-16bit': '16-Bit Anime',
      'snes-clean': 'SNES Clean',
      'endesga-pro': 'ENDESGA 32',
      'pico8-retro': 'PICO-8 Retro',
      'gameboy-dmg': 'GameBoy DMG',
      'mac-1bit': 'Mac 1-Bit',
      'ukiyoe-print': 'Ukiyo-e Print',
      'tokyo-night': 'Tokyo Neon',
    },
    resLabel: (v) => `Pixel Canvas Resolution (${v} px long edge)`,
    downsampleLabel: 'Downsample Filter',
    downsampleCrisp: 'Crisp Detail (Recommended)',
    downsampleSmooth: 'Smooth Area',
    downsampleNearest: 'Hard Nearest (Sprites)',
    sharpenLabel: (v) => `Edge Sharpen (${v}%)`,
    orphanLabel: 'Orphan Pixel Cleanup',
    orphanOff: 'Off',
    orphanGentle: 'Gentle',
    orphanStrong: 'Strong',
    paletteLabel: 'Color Palette (OKLab)',
    paletteAdaptive: 'Adaptive from Photo (OKLab K-Means)',
    adaptiveCountLabel: (n) => `Adaptive Colors (${n})`,
    paletteHint: 'Click any swatch below to tweak that color live',
    resetPalette: 'Reset Swatches',
    copyPalette: 'Copy HEX',
    copiedPalette: 'Copied',
    downloadGpl: 'Aseprite .GPL',
    algoLabel: 'Dithering Algorithm',
    algoNone: 'Clean Flat (No Dither)',
    algoBayer2: 'Ordered Bayer 2×2 (Subtle)',
    algoBayer4: 'Ordered Bayer 4×4 (Classic)',
    algoBayer8: 'Ordered Bayer 8×8 (Fine)',
    algoFloyd: 'Serpentine Floyd-Steinberg',
    algoAtkinson: 'Serpentine Atkinson (Mac)',
    algoJjn: 'Serpentine Jarvis-Judice-Ninke',
    strengthLabel: (v) => `Dither Strength (${v}%)`,
    toneSection: 'Pixel Tone & Hue-Shift Shading',
    hueShiftLabel: (v) => `Hue-Shift Shading (${v}%)`,
    hueShiftHint: 'Cools shadows & warms highlights for luminous 16-bit depth',
    saturationLabel: (v) => `Saturation (${v}%)`,
    contrastLabel: (v) => `Contrast (${v}%)`,
    brightnessLabel: (v) => `Brightness (${v >= 0 ? '+' : ''}${v})`,
    outlineToggle: '1px Transparent Sprite Outline',
    outlineColor: 'Outline Color',
    previewTitle: (w, h) => `Pixel Canvas (${w} × ${h} px)`,
    compareSplit: 'Split Compare',
    compareHold: 'Hold Original',
    gridOverlay: 'Pixel Grid',
    scanlinesOverlay: 'CRT Scanlines',
    originalLabel: 'Original',
    pixelArtLabel: 'Pixel Art',
    exportScaleLabel: 'Export Scale',
    scaleNative: '1× Native Pixels',
    scaleMatch: 'Match Original Size',
    downloadPng: 'Download PNG',
    downloadSvg: 'Export Vector SVG',
    resetControls: 'Reset',
    colorsStat: (n) => `${n} colors`,
  },
  'zh-CN': {
    loadError: '无法读取图片',
    controlsEyebrow: 'OKLab 感知色彩量化引擎',
    controlsTitle: '像素画与抖动艺术实验室',
    presetsTitle: '一键像素风格预设',
    presetNames: {
      'anime-16bit': '16-Bit 日系动漫',
      'snes-clean': 'SNES 纯净像素',
      'endesga-pro': 'ENDESGA 32色',
      'pico8-retro': 'PICO-8 复古',
      'gameboy-dmg': 'GameBoy 掌机',
      'mac-1bit': '经典 Mac 版画',
      'ukiyoe-print': '浮世绘木刻',
      'tokyo-night': '东京霓虹夜',
    },
    resLabel: (v) => `像素画布分辨率（长边 ${v} px）`,
    downsampleLabel: '降采样方式',
    downsampleCrisp: '清晰保边（推荐）',
    downsampleSmooth: '平滑过渡',
    downsampleNearest: '硬像素最近邻（精灵图）',
    sharpenLabel: (v) => `边缘锐化（${v}%）`,
    orphanLabel: '孤立杂点清理（手绘质感）',
    orphanOff: '关闭',
    orphanGentle: '轻度去杂',
    orphanStrong: '强力净化',
    paletteLabel: '调色板（OKLab 精准匹配）',
    paletteAdaptive: '照片自适应提取（OKLab 聚类）',
    adaptiveCountLabel: (n) => `提取色数（${n} 色）`,
    paletteHint: '点击下方任意色块可实时微调该颜色',
    resetPalette: '还原色板',
    copyPalette: '复制色值',
    copiedPalette: '已复制',
    downloadGpl: '导出 .GPL 色板',
    algoLabel: '抖动算法',
    algoNone: '纯净色块（无抖动，现代像素画推荐）',
    algoBayer2: 'Bayer 2×2 细密有序抖动',
    algoBayer4: 'Bayer 4×4 经典像素网格',
    algoBayer8: 'Bayer 8×8 精细渐变网格',
    algoFloyd: '蛇形 Floyd-Steinberg 误差扩散',
    algoAtkinson: '蛇形 Atkinson 复古 Mac 版画',
    algoJjn: '蛇形 Jarvis-Judice-Ninke 细腻扩散',
    strengthLabel: (v) => `抖动强度（${v}%）`,
    toneSection: '像素光影与色相偏移（Hue-Shift）',
    hueShiftLabel: (v) => `暗部偏冷 / 亮部偏暖（${v}%）`,
    hueShiftHint: '模仿大师手绘像素的色温偏移，消除照片直转的灰暗感',
    saturationLabel: (v) => `色彩饱和度（${v}%）`,
    contrastLabel: (v) => `对比度（${v}%）`,
    brightnessLabel: (v) => `亮度（${v >= 0 ? '+' : ''}${v}）`,
    outlineToggle: '透明图 1px 像素描边',
    outlineColor: '描边颜色',
    previewTitle: (w, h) => `实时像素画布（${w} × ${h} px）`,
    compareSplit: '拉帘对比',
    compareHold: '按住看原图',
    gridOverlay: '像素网格',
    scanlinesOverlay: 'CRT 扫描线',
    originalLabel: '原图',
    pixelArtLabel: '像素画',
    exportScaleLabel: '导出放大倍数',
    scaleNative: '1× 原生像素尺寸',
    scaleMatch: '接近原图尺寸',
    downloadPng: '导出高清 PNG',
    downloadSvg: '导出矢量 SVG',
    resetControls: '重置',
    colorsStat: (n) => `${n} 色`,
  },
  ja: {
    loadError: '画像を読み込めませんでした',
    controlsEyebrow: 'OKLab 知覚減色エンジン',
    controlsTitle: 'ドット絵＆ディザリングラボ',
    presetsTitle: 'スタイルプリセット',
    presetNames: {
      'anime-16bit': '16-Bit アニメ調',
      'snes-clean': 'SFC クリーン',
      'endesga-pro': 'ENDESGA 32色',
      'pico8-retro': 'PICO-8 レトロ',
      'gameboy-dmg': 'GameBoy 4色',
      'mac-1bit': 'クラシック Mac',
      'ukiyoe-print': '浮世絵版画',
      'tokyo-night': '東京ネオン',
    },
    resLabel: (v) => `ドット解像度（長辺 ${v} px）`,
    downsampleLabel: '縮小サンプリング',
    downsampleCrisp: '輪郭くっきり（推奨）',
    downsampleSmooth: '滑らか',
    downsampleNearest: 'ニアレスト（スプライト向け）',
    sharpenLabel: (v) => `輪郭シャープ（${v}%）`,
    orphanLabel: '孤立ドット除去',
    orphanOff: 'オフ',
    orphanGentle: '弱',
    orphanStrong: '強',
    paletteLabel: 'カラーパレット（OKLab）',
    paletteAdaptive: '写真から自動抽出（OKLab 最適化）',
    adaptiveCountLabel: (n) => `抽出色数（${n} 色）`,
    paletteHint: '下の色チップをクリックすると個別に色を微調整できます',
    resetPalette: '色リセット',
    copyPalette: 'HEX コピー',
    copiedPalette: 'コピー済',
    downloadGpl: '.GPL 保存',
    algoLabel: 'ディザリング方式',
    algoNone: 'フラット減色（ディザなし）',
    algoBayer2: 'Bayer 2×2 組織的ディザ',
    algoBayer4: 'Bayer 4×4 クラシック格子',
    algoBayer8: 'Bayer 8×8 精細ディザ',
    algoFloyd: '蛇行 Floyd-Steinberg 誤差拡散',
    algoAtkinson: '蛇行 Atkinson（Mac風）',
    algoJjn: '蛇行 Jarvis-Judice-Ninke',
    strengthLabel: (v) => `ディザ強度（${v}%）`,
    toneSection: 'トーン＆ヒューシフト陰影',
    hueShiftLabel: (v) => `色相シフト（${v}%）`,
    hueShiftHint: '影を寒色・ハイライトを暖色に寄せてドット絵らしい立体感を出します',
    saturationLabel: (v) => `彩度（${v}%）`,
    contrastLabel: (v) => `コントラスト（${v}%）`,
    brightnessLabel: (v) => `明るさ（${v >= 0 ? '+' : ''}${v}）`,
    outlineToggle: '透過スプライト 1px 縁取り',
    outlineColor: '縁取り色',
    previewTitle: (w, h) => `ドットキャンバス（${w} × ${h} px）`,
    compareSplit: '分割比較',
    compareHold: '長押しで元画像',
    gridOverlay: 'ドット格子',
    scanlinesOverlay: 'CRT 走査線',
    originalLabel: '元画像',
    pixelArtLabel: 'ドット絵',
    exportScaleLabel: '書き出し倍率',
    scaleNative: '1× ネイティブ',
    scaleMatch: '元画像サイズに合わせる',
    downloadPng: 'PNG を保存',
    downloadSvg: 'ベクター SVG 保存',
    resetControls: 'リセット',
    colorsStat: (n) => `${n} 色`,
  },
}

const QUICK_RES_PRESETS = [64, 128, 192, 256, 320] as const

export function ImagePixelDitherTool() {
  const copy = useLocalizedCopy(COPY)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const imageRef = useRef<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [activePresetId, setActivePresetId] = useState<string>('anime-16bit')
  const [options, setOptions] = useState<PixelArtOptions>({ ...DEFAULT_PIXEL_OPTIONS })
  const [customPalette, setCustomPalette] = useState<string[] | null>(null)

  const [result, setResult] = useState<PixelArtResult | null>(null)
  const [splitCompare, setSplitCompare] = useState(false)
  const [splitPos, setSplitPos] = useState(50)
  const [holdOriginal, setHoldOriginal] = useState(false)
  const [showGrid, setShowGrid] = useState(false)
  const [showScanlines, setShowScanlines] = useState(false)
  const [exportScale, setExportScale] = useState<ExportScaleMode>('4')
  const [copiedHex, setCopiedHex] = useState(false)

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const draggingSplitRef = useRef(false)
  const rafRenderRef = useRef<number>(0)

  // Unmount-only Blob URL cleanup (Guardrail #3)
  useEffect(() => {
    return () => {
      window.cancelAnimationFrame(rafRenderRef.current)
      revokeLoadedImage(imageRef.current)
      imageRef.current = null
    }
  }, [])

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return
      try {
        setError(null)
        const loaded = await loadImageFromFile(files[0])
        revokeLoadedImage(imageRef.current)
        imageRef.current = loaded
        setImage(loaded)
        setCustomPalette(null)
      } catch {
        setError(copy.loadError)
      }
    },
    [copy.loadError],
  )

  const handleClear = useCallback(() => {
    revokeLoadedImage(imageRef.current)
    imageRef.current = null
    setImage(null)
    setResult(null)
    setCustomPalette(null)
  }, [])

  const effectiveOptions = useMemo<PixelArtOptions>(
    () => ({
      ...options,
      customPaletteHex: customPalette ?? undefined,
    }),
    [options, customPalette],
  )

  // Coalesce rapid slider updates to animation frames for ultra-smooth 60fps interaction
  useEffect(() => {
    if (!image) return
    window.cancelAnimationFrame(rafRenderRef.current)
    rafRenderRef.current = window.requestAnimationFrame(() => {
      try {
        const res = renderPixelArt(image.element, effectiveOptions)
        setResult(res)
      } catch {
        // Guard unexpected canvas decode edge cases
      }
    })
    return () => window.cancelAnimationFrame(rafRenderRef.current)
  }, [image, effectiveOptions])

  // Paint crisp upscaled preview canvas whenever result or overlay toggles change
  useEffect(() => {
    const canvas = previewCanvasRef.current
    if (!canvas || !result) return
    // Compute crisp integer preview scale so pixels stay sharp (~720-960px display buffer)
    const previewScale = Math.max(
      1,
      Math.min(10, Math.round(860 / Math.max(1, result.gridW, result.gridH))),
    )
    const scaled = renderScaledPixelCanvas(result, previewScale, {
      showGrid,
      scanlines: showScanlines,
    })
    canvas.width = scaled.width
    canvas.height = scaled.height
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(scaled, 0, 0)
    }
  }, [result, showGrid, showScanlines])

  const updateOption = <K extends keyof PixelArtOptions>(key: K, value: PixelArtOptions[K]) => {
    setActivePresetId('')
    if (key === 'paletteId' || key === 'adaptiveColors') {
      setCustomPalette(null)
    }
    setOptions((prev) => ({ ...prev, [key]: value }))
  }

  const applyPreset = (presetId: string) => {
    const preset = PIXEL_STYLE_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    setActivePresetId(presetId)
    setCustomPalette(null)
    setOptions((prev) => ({ ...prev, ...preset.patch }))
  }

  const computeActualExportScale = useCallback((): number => {
    if (!result) return 1
    if (exportScale === 'match' && image) {
      return Math.max(
        1,
        Math.min(
          16,
          Math.round(Math.max(image.width, image.height) / Math.max(1, result.gridW, result.gridH)),
        ),
      )
    }
    const parsed = Number.parseInt(exportScale, 10)
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 4
  }, [exportScale, image, result])

  const buildOutputPngBlob = useCallback(async (): Promise<Blob | null> => {
    if (!result) return null
    const scale = computeActualExportScale()
    const outCanvas = renderScaledPixelCanvas(result, scale, {
      showGrid,
      scanlines: showScanlines,
    })
    return canvasToBlob(outCanvas, 'image/png', 1)
  }, [result, computeActualExportScale, showGrid, showScanlines])

  const handleDownloadPng = async () => {
    if (!image || !result) return
    const blob = await buildOutputPngBlob()
    if (!blob) return
    const tag = options.paletteId === 'adaptive' ? `oklab${result.paletteHex.length}` : options.paletteId
    const filename = replaceExtension(image.name, 'png').replace(/\.png$/i, `-pixel-${tag}.png`)
    downloadBlob(blob, filename)
  }

  const handleDownloadSvg = () => {
    if (!image || !result) return
    const svg = buildPixelArtSvg(result, computeActualExportScale())
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const filename = replaceExtension(image.name, 'svg').replace(/\.svg$/i, '-pixel.svg')
    downloadBlob(blob, filename)
  }

  const handleDownloadGpl = () => {
    if (!result) return
    const gpl = buildGplPaletteText(
      options.paletteId === 'adaptive' ? 'PaneTool OKLab Palette' : options.paletteId,
      result.paletteHex,
    )
    const blob = new Blob([gpl], { type: 'text/plain;charset=utf-8' })
    downloadBlob(blob, `panetool-palette-${result.paletteHex.length}c.gpl`)
  }

  const handleCopyHexes = async () => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.paletteHex.join(', '))
      setCopiedHex(true)
      window.setTimeout(() => setCopiedHex(false), 1500)
    } catch {
      // Clipboard unavailable
    }
  }

  const handleEditSwatch = (index: number, nextHex: string) => {
    if (!result) return
    const base = customPalette ? [...customPalette] : [...result.paletteHex]
    if (index >= 0 && index < base.length) {
      base[index] = nextHex
      setCustomPalette(base)
    }
  }

  // Split curtain drag handlers
  const updateSplitFromEvent = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const pct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100
    setSplitPos(Math.max(2, Math.min(98, pct)))
  }

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(image),
    sampleUrl: '/qr-gallery/cyber-cat.jpg',
  })

  const activeSwatches = result?.paletteHex ??
    (options.paletteId === 'adaptive'
      ? []
      : [...(CURATED_PIXEL_PALETTES.find((p) => p.id === options.paletteId)?.colors ?? [])])

  const previewSwatches = useMemo(() => {
    const presetSwatch = PIXEL_STYLE_PRESETS.find((p) => p.id === activePresetId)?.swatch
    if (presetSwatch && presetSwatch.length > 0) return presetSwatch
    if (activeSwatches.length > 0) return activeSwatches.slice(0, 6)
    return ['#1e293b', '#38bdf8', '#f59e0b', '#f43f5e']
  }, [activePresetId, activeSwatches])

  const exportW = result ? result.gridW * computeActualExportScale() : 0
  const exportH = result ? result.gridH * computeActualExportScale() : 0

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      data-pt-dropzone="image"
      {...stage.rootDragProps}
    >
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Grid3x3 className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Pixel Art & Dithering Landing Deck */}
      {!image && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Pixel Mosaic Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Palette className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.controlsEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {activePresetId
                    ? (copy.presetNames[activePresetId] ?? activePresetId)
                    : `${options.targetGridLongEdge}PX`}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-[#0f131a]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="absolute inset-0 grid grid-cols-8 grid-rows-5">
                  {Array.from({ length: 40 }).map((_, idx) => {
                    const col = idx % 8
                    const row = Math.floor(idx / 8)
                    const colorIdx = (row * 2 + col + (col > 3 ? 1 : 0)) % previewSwatches.length
                    return (
                      <div
                        key={idx}
                        style={{ backgroundColor: previewSwatches[colorIdx] }}
                        className="border border-black/15 transition-colors duration-200"
                      />
                    )
                  })}
                </div>
                <span className="relative z-10 rounded-full bg-black/65 px-3 py-1 pt-mono text-[0.75rem] font-semibold text-white backdrop-blur-xs">
                  {stage.stageCopy.dropOrPasteHint}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>
                  {options.targetGridLongEdge}PX ·{' '}
                  {options.algorithm === 'none' ? 'FLAT' : options.algorithm.toUpperCase()}
                </span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Grid3x3 className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {options.targetGridLongEdge}PX · PNG/SVG
              </span>
            </div>

            {/* RIGHT CARD — Style Presets & Resolution Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.presetsTitle}>
                <div className="grid grid-cols-2 gap-1.5">
                  {PIXEL_STYLE_PRESETS.map((preset) => {
                    const isActive = activePresetId === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.id)}
                        className={cn(
                          'flex cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-input)] border px-2 py-1.5 text-left text-xs font-semibold transition',
                          isActive
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        <span className="flex shrink-0 -space-x-1">
                          {preset.swatch.slice(0, 3).map((c, idx) => (
                            <span
                              key={idx}
                              style={{ backgroundColor: c }}
                              className="h-2.5 w-2.5 rounded-full border border-black/25"
                            />
                          ))}
                        </span>
                        <span className="truncate">{copy.presetNames[preset.id] ?? preset.id}</span>
                      </button>
                    )
                  })}
                </div>
              </ToolField>

              <ToolField label={copy.resLabel(options.targetGridLongEdge)}>
                <div className="grid grid-cols-5 gap-1">
                  {QUICK_RES_PRESETS.map((r) => (
                    <ToolButton
                      key={r}
                      size="sm"
                      variant={options.targetGridLongEdge === r ? 'primary' : 'secondary'}
                      onClick={() => updateOption('targetGridLongEdge', r)}
                    >
                      {r}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Grid3x3 className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              {PIXEL_STYLE_PRESETS.slice(0, 4).map((preset) => (
                <ToolButton
                  key={preset.id}
                  size="sm"
                  variant={activePresetId === preset.id ? 'primary' : 'secondary'}
                  onClick={() => applyPreset(preset.id)}
                >
                  {copy.presetNames[preset.id] ?? preset.id}
                </ToolButton>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadImage}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={stage.loadingSample}
              onClick={() => void stage.loadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {stage.loadingSample
                  ? stage.stageCopy.generating
                  : stage.stageCopy.loadSample}
              </span>
            </ToolButton>
          </div>

          {error && (
            <div className="rounded-[var(--pt-radius-input)] border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Pixel Art & Dithering Lab */}
      {image && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            sampleUrl="/qr-gallery/cyber-cat.jpg"
            currentImage={image}
            onClear={handleClear}
          />

          {error && (
            <div className="rounded-[var(--pt-radius-input)] border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          {/* One-Click Style Presets Strip */}
          <ToolPanel
            title={copy.presetsTitle}
            headingLevel="h3"
            actions={
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setActivePresetId('anime-16bit')
                  setCustomPalette(null)
                  setOptions({ ...DEFAULT_PIXEL_OPTIONS })
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.resetControls}</span>
              </ToolButton>
            }
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
              {PIXEL_STYLE_PRESETS.map((preset) => {
                const isActive = activePresetId === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={cn(
                      'flex cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-input)] border px-2.5 py-2 text-left text-xs font-semibold transition',
                      isActive
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    <span className="flex shrink-0 -space-x-1">
                      {preset.swatch.map((c, idx) => (
                        <span
                          key={idx}
                          style={{ backgroundColor: c }}
                          className="h-3 w-3 rounded-full border border-black/25"
                        />
                      ))}
                    </span>
                    <span className="truncate">{copy.presetNames[preset.id] ?? preset.id}</span>
                  </button>
                )
              })}
            </div>
          </ToolPanel>

          <div className="grid gap-4 lg:grid-cols-[336px_minmax(0,1fr)]">
            {/* ================================================================
                LEFT COLUMN: PIXEL ART ENGINE CONTROLS
            ================================================================ */}
            <div className="min-w-0 space-y-4">
          <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
            <div className="space-y-4">
              {/* 1. Target Pixel Resolution */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--pt-ink)]">
                  <span>{copy.resLabel(options.targetGridLongEdge)}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {QUICK_RES_PRESETS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => updateOption('targetGridLongEdge', r)}
                      className={cn(
                        'cursor-pointer rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold transition',
                        options.targetGridLongEdge === r
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]',
                      )}
                    >
                      {r}px
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={32}
                  max={420}
                  step={4}
                  value={options.targetGridLongEdge}
                  onChange={(e) => updateOption('targetGridLongEdge', Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)] cursor-pointer"
                />
              </div>

              {/* 2. Downsample & Crispness */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <ToolField label={copy.downsampleLabel}>
                  <ToolSelect
                    size="sm"
                    className="w-full"
                    value={options.downsample}
                    onChange={(e) => updateOption('downsample', e.target.value as DownsampleMode)}
                  >
                    <option value="crisp">{copy.downsampleCrisp}</option>
                    <option value="smooth">{copy.downsampleSmooth}</option>
                    <option value="nearest">{copy.downsampleNearest}</option>
                  </ToolSelect>
                </ToolField>

                {options.downsample === 'crisp' && (
                  <ToolField label={copy.sharpenLabel(options.sharpen)}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={options.sharpen}
                      onChange={(e) => updateOption('sharpen', Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)] cursor-pointer"
                    />
                  </ToolField>
                )}

                <ToolField label={copy.orphanLabel}>
                  <div className="grid grid-cols-3 gap-1">
                    {([0, 1, 2] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => updateOption('cleanOrphans', lvl)}
                        className={cn(
                          'cursor-pointer rounded-full border py-1 text-xs font-semibold transition',
                          options.cleanOrphans === lvl
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)]',
                        )}
                      >
                        {lvl === 0
                          ? copy.orphanOff
                          : lvl === 1
                            ? copy.orphanGentle
                            : copy.orphanStrong}
                      </button>
                    ))}
                  </div>
                </ToolField>
              </div>

              {/* 3. OKLab Palette & Editable Swatches */}
              <div className="space-y-2.5 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <ToolField label={copy.paletteLabel}>
                  <ToolSelect
                    size="sm"
                    className="w-full"
                    value={options.paletteId}
                    onChange={(e) => updateOption('paletteId', e.target.value)}
                  >
                    <option value="adaptive">{copy.paletteAdaptive}</option>
                    {CURATED_PIXEL_PALETTES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} ({p.colors.length})
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                {options.paletteId === 'adaptive' && (
                  <ToolField label={copy.adaptiveCountLabel(options.adaptiveColors)}>
                    <input
                      type="range"
                      min={4}
                      max={64}
                      step={2}
                      value={options.adaptiveColors}
                      onChange={(e) => updateOption('adaptiveColors', Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)] cursor-pointer"
                    />
                  </ToolField>
                )}

                {activeSwatches.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {activeSwatches.map((hex, i) => (
                        <label
                          key={i}
                          title={`${hex.toUpperCase()} — ${copy.paletteHint}`}
                          className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-[4px] border border-black/25 transition hover:scale-110"
                          style={{ backgroundColor: hex }}
                        >
                          <input
                            type="color"
                            value={hex}
                            onChange={(e) => handleEditSwatch(i, e.target.value)}
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ToolButton variant="ghost" size="sm" onClick={() => void handleCopyHexes()} disabled={!result}>
                        {copiedHex ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedHex ? copy.copiedPalette : copy.copyPalette}</span>
                      </ToolButton>
                      <ToolButton variant="ghost" size="sm" onClick={handleDownloadGpl} disabled={!result}>
                        <Palette className="h-3 w-3" />
                        <span>{copy.downloadGpl}</span>
                      </ToolButton>
                      {customPalette && (
                        <ToolButton variant="ghost" size="sm" onClick={() => setCustomPalette(null)}>
                          <RotateCcw className="h-3 w-3" />
                          <span>{copy.resetPalette}</span>
                        </ToolButton>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Dithering Algorithm */}
              <div className="space-y-3">
                <ToolField label={copy.algoLabel}>
                  <ToolSelect
                    size="sm"
                    className="w-full"
                    value={options.algorithm}
                    onChange={(e) => updateOption('algorithm', e.target.value as PixelDitherAlgo)}
                  >
                    <option value="none">{copy.algoNone}</option>
                    <option value="bayer2">{copy.algoBayer2}</option>
                    <option value="bayer4">{copy.algoBayer4}</option>
                    <option value="bayer8">{copy.algoBayer8}</option>
                    <option value="floyd-steinberg">{copy.algoFloyd}</option>
                    <option value="atkinson">{copy.algoAtkinson}</option>
                    <option value="jjn">{copy.algoJjn}</option>
                  </ToolSelect>
                </ToolField>

                {options.algorithm !== 'none' && (
                  <ToolField label={copy.strengthLabel(options.strength)}>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={options.strength}
                      onChange={(e) => updateOption('strength', Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)] cursor-pointer"
                    />
                  </ToolField>
                )}
              </div>

              {/* 5. Pixelcore Hue-Shift & Tone Craft */}
              <div className="space-y-3 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--pt-ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{copy.toneSection}</span>
                </div>

                <ToolField label={copy.hueShiftLabel(options.hueShift)} hint={copy.hueShiftHint}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={options.hueShift}
                    onChange={(e) => updateOption('hueShift', Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)] cursor-pointer"
                  />
                </ToolField>

                <ToolField label={copy.saturationLabel(options.saturation)}>
                  <input
                    type="range"
                    min={0}
                    max={175}
                    value={options.saturation}
                    onChange={(e) => updateOption('saturation', Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)] cursor-pointer"
                  />
                </ToolField>

                <ToolField label={copy.contrastLabel(options.contrast)}>
                  <input
                    type="range"
                    min={65}
                    max={160}
                    value={options.contrast}
                    onChange={(e) => updateOption('contrast', Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)] cursor-pointer"
                  />
                </ToolField>

                <ToolField label={copy.brightnessLabel(options.brightness)}>
                  <input
                    type="range"
                    min={-35}
                    max={35}
                    value={options.brightness}
                    onChange={(e) => updateOption('brightness', Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)] cursor-pointer"
                  />
                </ToolField>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2.5">
                  <ToolToggle
                    checked={options.outlineEnabled}
                    onChange={(checked) => updateOption('outlineEnabled', checked)}
                    label={copy.outlineToggle}
                  />
                  {options.outlineEnabled && (
                    <input
                      type="color"
                      aria-label={copy.outlineColor}
                      value={options.outlineColor}
                      onChange={(e) => updateOption('outlineColor', e.target.value)}
                      className="h-6 w-7 cursor-pointer rounded border border-[var(--pt-border)] bg-transparent p-0"
                    />
                  )}
                </div>
              </div>
            </div>
          </ToolPanel>
        </div>

        {/* ================================================================
            RIGHT COLUMN: CRISP PIXEL STAGE, SPLIT COMPARE & PRO EXPORT
        ================================================================ */}
        <div className="min-w-0 space-y-4">
          <ToolPanel
            title={result ? copy.previewTitle(result.gridW, result.gridH) : copy.controlsTitle}
            actions={
              result && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolBadge tone="accent">{copy.colorsStat(result.paletteHex.length)}</ToolBadge>
                  <ToolBadge>{result.renderMs.toFixed(1)} ms</ToolBadge>
                </div>
              )
            }
          >
            <div className="space-y-3">
              {/* Preview View Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    variant={splitCompare ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setSplitCompare((v) => !v)}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    <span>{copy.compareSplit}</span>
                  </ToolButton>
                  <ToolButton
                    variant={holdOriginal ? 'primary' : 'ghost'}
                    size="sm"
                    onPointerDown={() => setHoldOriginal(true)}
                    onPointerUp={() => setHoldOriginal(false)}
                    onPointerLeave={() => setHoldOriginal(false)}
                    onPointerCancel={() => setHoldOriginal(false)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{copy.compareHold}</span>
                  </ToolButton>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    variant={showGrid ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setShowGrid((v) => !v)}
                  >
                    <Grid3x3 className="h-3.5 w-3.5" />
                    <span>{copy.gridOverlay}</span>
                  </ToolButton>
                  <ToolButton
                    variant={showScanlines ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setShowScanlines((v) => !v)}
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    <span>{copy.scanlinesOverlay}</span>
                  </ToolButton>
                </div>
              </div>

              {/* Stage with Interactive Split Curtain Compare */}
              <CheckerboardStage className="min-h-[360px] p-3">
                <div
                  onPointerDown={(e) => {
                    if (!splitCompare) return
                    draggingSplitRef.current = true
                    e.currentTarget.setPointerCapture(e.pointerId)
                    updateSplitFromEvent(e)
                  }}
                  onPointerMove={(e) => {
                    if (!splitCompare || !draggingSplitRef.current) return
                    updateSplitFromEvent(e)
                  }}
                  onPointerUp={(e) => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId)
                    }
                    draggingSplitRef.current = false
                  }}
                  onPointerCancel={() => {
                    draggingSplitRef.current = false
                  }}
                  className={cn(
                    'relative inline-block max-h-[64svh] max-w-full overflow-hidden rounded-[var(--pt-radius-input)] shadow-md select-none',
                    splitCompare && 'cursor-ew-resize touch-pan-y',
                  )}
                >
                  <canvas
                    ref={previewCanvasRef}
                    className="block max-h-[62svh] max-w-full"
                    style={{ imageRendering: 'pixelated' }}
                  />

                  {/* Hold-to-Compare or Split-Curtain Original Overlay */}
                  {(holdOriginal || splitCompare) && (
                    <img
                      src={image.url}
                      alt={copy.originalLabel}
                      draggable={false}
                      style={
                        holdOriginal
                          ? undefined
                          : { clipPath: `inset(0 ${100 - splitPos}% 0 0)` }
                      }
                      className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                    />
                  )}

                  {/* Draggable Split Handle Line */}
                  {splitCompare && !holdOriginal && (
                    <>
                      <div
                        style={{ left: `${splitPos}%` }}
                        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(0,0,0,0.8)]"
                      >
                        <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-black/75 text-white shadow">
                          <Columns2 className="h-3.5 w-3.5" />
                        </div>
                      </div>
                      <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[0.75rem] font-semibold text-white">
                        {copy.originalLabel}
                      </span>
                      <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[0.75rem] font-semibold text-white">
                        {copy.pixelArtLabel}
                      </span>
                    </>
                  )}
                </div>
              </CheckerboardStage>

              {/* Export Controls Bar */}
              <div className="flex flex-wrap items-end justify-between gap-3 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <ToolField label={copy.exportScaleLabel}>
                  <ToolSelect
                    size="sm"
                    className="w-auto max-w-full"
                    value={exportScale}
                    onChange={(e) => setExportScale(e.target.value as ExportScaleMode)}
                  >
                    <option value="1">{copy.scaleNative}</option>
                    <option value="2">2× Crisp PNG</option>
                    <option value="4">4× Crisp PNG</option>
                    <option value="8">8× Print PNG</option>
                    <option value="match">{copy.scaleMatch}</option>
                  </ToolSelect>
                </ToolField>

                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    variant="primary"
                    onClick={() => void handleDownloadPng()}
                    disabled={!result}
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {copy.downloadPng} ({exportW}×{exportH})
                    </span>
                  </ToolButton>
                  <ToolButton
                    variant="secondary"
                    onClick={handleDownloadSvg}
                    disabled={!result}
                  >
                    <FileCode2 className="h-4 w-4" />
                    <span>{copy.downloadSvg}</span>
                  </ToolButton>
                  <ShareToXButton
                    toolId="image-pixel-dither"
                    size="md"
                    disabled={!result}
                    getImageBlob={buildOutputPngBlob}
                  />
                </div>
              </div>

              <ImageRelayBar
                currentToolId="image-pixel-dither"
                disabled={!result}
                getOutputFiles={async () => {
                  if (!image || !result) return null
                  const blob = await buildOutputPngBlob()
                  if (!blob) return null
                  const filename = replaceExtension(image.name, 'png').replace(
                    /\.png$/i,
                    '-pixel.png',
                  )
                  return [new File([blob], filename, { type: 'image/png' })]
                }}
              />
            </div>
          </ToolPanel>
        </div>
      </div>
        </>
      )}
    </div>
  )
}
