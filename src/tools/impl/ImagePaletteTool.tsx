import {
  Check,
  Download,
  Eye,
  Lock,
  MapPin,
  Pipette,
  RotateCcw,
  Shuffle,
  Sparkles,
  Unlock,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolRange,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { CheckerboardStage, ImageDropzone } from '#/tools/image/ImageDropzone'
import {
  type ImageAnalysisSample,
  type PaletteMoodId,
  type PaletteSwatch,
  applyPaletteMood,
  applyPaletteTransformToImageData,
  buildAnalysisSample,
  deriveCompanionHex,
  extractImagePalette,
  hasAnyColorShift,
  hexToRgb,
  isLightRgb,
  recomputeSwatchShares,
  renderFullResRecoloredCanvas,
  rgbToHex,
  rgbToHslStr,
  rotateRgbHueOklab,
  sampleNormalizedRgb,
} from '#/tools/image/imagePaletteEngine'
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
  replaceExtension,
  revokeLoadedImage,
} from '#/tools/image/imageUtils'
import type { LoadedImage } from '#/tools/image/imageUtils'
import { useImageStageInput } from '#/tools/image/useImageStageInput'

interface ImagePaletteCopy {
  eyedropperEyebrow: string
  eyedropperTitle: string
  canvasAria: string
  stageHint: string
  pinsToggle: string
  compareHold: string
  originalBadge: string
  inspectBadge: (index: number, hex: string, pct: string) => string
  downloadRecolored: string
  exporting: string
  resetAll: string
  resetSwatch: string
  paletteEyebrow: string
  paletteTitle: string
  swatchCountTitle: (count: number) => string
  shiftLabel: string
  lockedCount: (count: number) => string
  hueShiftLabel: string
  hueShiftResetTitle: string
  moodWarm: string
  moodCool: string
  moodVivid: string
  moodPastel: string
  moodInvert: string
  moodShuffle: string
  pickSwatchColor: (index: number) => string
  inspectSwatchTitle: string
  lockSwatchTitle: string
  unlockSwatchTitle: string
  copySwatchTitle: string
  copiedSwatchTitle: string
  pinAria: (index: number, hex: string) => string
  exportEyebrow: string
  exportTitle: string
  snippetFormatLabel: string
  formatCss: string
  formatTailwind: string
  formatJson: string
  landingTagline: string
}

const IMAGE_PALETTE_COPY: Record<LocaleId, ImagePaletteCopy> = {
  en: {
    eyedropperEyebrow: 'Color Map & Recolor',
    eyedropperTitle: 'Inspect & Shift Image Palette',
    canvasAria: 'Interactive image canvas for color inspection and sampling',
    stageHint:
      'Click image to sample a pixel · Hover a swatch to locate it · Drag numbered pins to re-sample.',
    pinsToggle: 'Pins',
    compareHold: 'Compare',
    originalBadge: 'Original',
    inspectBadge: (index, hex, pct) => `#${index} · ${hex} · ${pct}%`,
    downloadRecolored: 'Download PNG',
    exporting: 'Exporting…',
    resetAll: 'Reset',
    resetSwatch: 'Reset swatch color',
    paletteEyebrow: 'Live Palette',
    paletteTitle: 'Extracted Swatches',
    swatchCountTitle: (count) => `Extract ${count} colors`,
    shiftLabel: 'Shift Unlocked',
    lockedCount: (count) => `${count} locked`,
    hueShiftLabel: 'Hue Shift',
    hueShiftResetTitle: 'Reset hue shift to 0°',
    moodWarm: 'Warm',
    moodCool: 'Cool',
    moodVivid: 'Vivid',
    moodPastel: 'Pastel',
    moodInvert: 'Invert',
    moodShuffle: 'Shuffle',
    pickSwatchColor: (index) => `Shift color #${index}`,
    inspectSwatchTitle: 'Locate this color on image',
    lockSwatchTitle: 'Lock color against batch shifts',
    unlockSwatchTitle: 'Unlock color',
    copySwatchTitle: 'Copy HEX color',
    copiedSwatchTitle: 'Copied',
    pinAria: (index, hex) => `Color anchor ${index} (${hex}), drag to re-sample`,
    exportEyebrow: 'Export',
    exportTitle: 'Code Tokens',
    snippetFormatLabel: 'Snippet Format',
    formatCss: 'CSS Vars',
    formatTailwind: 'Tailwind',
    formatJson: 'JSON',
    landingTagline: 'OKLAB PINS · LIVE RECOLOR · LOCK SWATCHES',
  },
  'zh-CN': {
    eyedropperEyebrow: '色彩定位与实时换色',
    eyedropperTitle: '定位主色并预览调色板偏移',
    canvasAria: '用于主色定位、实时换色与像素取色的交互画布',
    stageHint:
      '点击图片任意处吸取像素 · 悬停色块高亮该色分布区域 · 拖动编号锚点可重新取样。',
    pinsToggle: '锚点',
    compareHold: '按住对比',
    originalBadge: '原图对比',
    inspectBadge: (index, hex, pct) => `#${index} · ${hex} · ${pct}%`,
    downloadRecolored: '下载换色 PNG',
    exporting: '导出中…',
    resetAll: '重置',
    resetSwatch: '恢复原色',
    paletteEyebrow: '实时色板',
    paletteTitle: '提取的主色调',
    swatchCountTitle: (count) => `提取 ${count} 种颜色`,
    shiftLabel: '批量偏移未锁定色',
    lockedCount: (count) => `已锁 ${count} 色`,
    hueShiftLabel: '色相偏移',
    hueShiftResetTitle: '点击归零（0°）',
    moodWarm: '暖调',
    moodCool: '冷调',
    moodVivid: '鲜艳',
    moodPastel: '柔粉',
    moodInvert: '互补',
    moodShuffle: '随机换色',
    pickSwatchColor: (index) => `调整第 ${index} 个颜色`,
    inspectSwatchTitle: '在图中高亮定位该颜色',
    lockSwatchTitle: '锁定此色（批量调色时保持不变）',
    unlockSwatchTitle: '解除锁定',
    copySwatchTitle: '复制 HEX 色值',
    copiedSwatchTitle: '已复制',
    pinAria: (index, hex) => `色点锚标 ${index}（${hex}），可拖动重新取色`,
    exportEyebrow: '导出',
    exportTitle: '配色代码片段',
    snippetFormatLabel: '导出格式',
    formatCss: 'CSS 变量',
    formatTailwind: 'Tailwind',
    formatJson: 'JSON',
    landingTagline: 'OKLAB 色点定位 · 实时换色 · 锁色偏移',
  },
  ja: {
    eyedropperEyebrow: 'カラー配置・リアルタイム配色変更',
    eyedropperTitle: '主要色の位置確認とパレットシフト',
    canvasAria: '色分布の確認・配色プレビュー・スポイト用キャンバス',
    stageHint:
      '画像クリックでスポイト取得 · スウォッチにカーソルで分布強調 · ピンをドラッグで再サンプリング。',
    pinsToggle: 'ピン',
    compareHold: '比較',
    originalBadge: '元画像',
    inspectBadge: (index, hex, pct) => `#${index} · ${hex} · ${pct}%`,
    downloadRecolored: '変換 PNG 保存',
    exporting: '書き出し中…',
    resetAll: 'リセット',
    resetSwatch: '元の色に戻す',
    paletteEyebrow: 'ライブパレット',
    paletteTitle: '抽出スウォッチ',
    swatchCountTitle: (count) => `${count} 色を抽出`,
    shiftLabel: '未ロック色を一括シフト',
    lockedCount: (count) => `${count} 色ロック中`,
    hueShiftLabel: '色相シフト',
    hueShiftResetTitle: 'クリックで 0° にリセット',
    moodWarm: '暖色',
    moodCool: '寒色',
    moodVivid: '鮮やか',
    moodPastel: 'パステル',
    moodInvert: '補色',
    moodShuffle: 'シャッフル',
    pickSwatchColor: (index) => `カラー #${index} を変更`,
    inspectSwatchTitle: '画像上の色分布をハイライト',
    lockSwatchTitle: '一括変更からこの色を保護',
    unlockSwatchTitle: 'ロック解除',
    copySwatchTitle: 'HEX カラーをコピー',
    copiedSwatchTitle: 'コピー完了',
    pinAria: (index, hex) => `カラーピン ${index} (${hex}) ドラッグで再取得`,
    exportEyebrow: 'エクスポート',
    exportTitle: 'コードトークン',
    snippetFormatLabel: '出力形式',
    formatCss: 'CSS 変数',
    formatTailwind: 'Tailwind',
    formatJson: 'JSON',
    landingTagline: 'OKLAB ピン配置 · リアルタイム再配色 · スウォッチ固定',
  },
}

const MAX_PREVIEW_DIM = 960
const DEMO_PALETTE_IMAGE_URL = '/demo/tools/palette-sneaker.webp'

interface DemoLandingPin {
  hex: string
  x: number
  y: number
  pct: number
  light?: boolean
}

const DEMO_LANDING_PINS: Record<number, readonly DemoLandingPin[]> = {
  5: [
    { hex: '#E7E4D9', x: 0.754, y: 0.15, pct: 56.2, light: true },
    { hex: '#1E5651', x: 0.34, y: 0.78, pct: 24.7 },
    { hex: '#24344E', x: 0.44, y: 0.44, pct: 8.3 },
    { hex: '#A9A58E', x: 0.796, y: 0.62, pct: 7.6, light: true },
    { hex: '#A13D2D', x: 0.25, y: 0.49, pct: 3.1 },
  ],
  6: [
    { hex: '#E7E4D9', x: 0.754, y: 0.15, pct: 56.3, light: true },
    { hex: '#1C554F', x: 0.67, y: 0.78, pct: 24.0 },
    { hex: '#24344E', x: 0.44, y: 0.44, pct: 8.4 },
    { hex: '#8FA296', x: 0.19, y: 0.65, pct: 6.2 },
    { hex: '#A03C2D', x: 0.25, y: 0.49, pct: 3.0 },
    { hex: '#D4A064', x: 0.55, y: 0.41, pct: 2.0, light: true },
  ],
  8: [
    { hex: '#E7E4D9', x: 0.754, y: 0.15, pct: 56.2, light: true },
    { hex: '#19514C', x: 0.76, y: 0.78, pct: 21.9 },
    { hex: '#263B63', x: 0.51, y: 0.53, pct: 5.6 },
    { hex: '#9CA89C', x: 0.16, y: 0.67, pct: 5.3, light: true },
    { hex: '#457C77', x: 0.86, y: 0.71, pct: 3.2 },
    { hex: '#A13C2D', x: 0.25, y: 0.49, pct: 3.0 },
    { hex: '#222629', x: 0.61, y: 0.63, pct: 2.8 },
    { hex: '#D4A063', x: 0.55, y: 0.4, pct: 2.0, light: true },
  ],
  10: [
    { hex: '#E7E4D9', x: 0.754, y: 0.15, pct: 56.2, light: true },
    { hex: '#19514C', x: 0.76, y: 0.78, pct: 21.9 },
    { hex: '#263B63', x: 0.51, y: 0.53, pct: 5.6 },
    { hex: '#9CA99D', x: 0.16, y: 0.67, pct: 5.2, light: true },
    { hex: '#427C77', x: 0.86, y: 0.71, pct: 3.1 },
    { hex: '#202528', x: 0.41, y: 0.61, pct: 2.7 },
    { hex: '#B23C2D', x: 0.25, y: 0.46, pct: 1.8 },
    { hex: '#D9A568', x: 0.56, y: 0.41, pct: 1.8, light: true },
    { hex: '#823029', x: 0.34, y: 0.55, pct: 1.0 },
    { hex: '#9B7551', x: 0.46, y: 0.33, pct: 0.7 },
  ],
}

export function ImagePaletteTool() {
  const copy = useLocalizedCopy(IMAGE_PALETTE_COPY)

  const [source, setSource] = useState<LoadedImage | null>(null)
  const [swatchCount, setSwatchCount] = useState(6)
  const [palette, setPalette] = useState<PaletteSwatch[]>([])
  const [exportFormat, setExportFormat] = useState<'css' | 'tailwind' | 'json'>('css')

  const [showPins, setShowPins] = useState(true)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [pinnedInspectIdx, setPinnedInspectIdx] = useState<number | null>(null)
  const [draggingPinIdx, setDraggingPinIdx] = useState<number | null>(null)
  const [comparingOriginal, setComparingOriginal] = useState(false)
  const [hueShift, setHueShift] = useState(0)
  const [shuffleNonce, setShuffleNonce] = useState(1)
  const [exportingPng, setExportingPng] = useState(false)
  const [copiedSwatchId, setCopiedSwatchId] = useState<string | null>(null)
  const copyTimerRef = useRef<number | null>(null)

  const [picked, setPicked] = useState<{
    hex: string
    rgb: string
    hsl: string
    x: number
    y: number
  } | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sourceRef = useRef<LoadedImage | null>(null)
  const loadRunIdRef = useRef(0)
  const analysisRef = useRef<ImageAnalysisSample | null>(null)
  const previewSourceDataRef = useRef<ImageData | null>(null)
  const previewWorkDataRef = useRef<ImageData | null>(null)
  const pinDragMovedRef = useRef(false)
  const pinDragOriginRef = useRef<{ x: number; y: number } | null>(null)
  const paletteRef = useRef<PaletteSwatch[]>(palette)
  paletteRef.current = palette

  const clearSource = useCallback(() => {
    loadRunIdRef.current += 1
    if (sourceRef.current) {
      revokeLoadedImage(sourceRef.current)
      sourceRef.current = null
    }
    analysisRef.current = null
    previewSourceDataRef.current = null
    previewWorkDataRef.current = null
    setSource(null)
    setPalette([])
    setPicked(null)
    setHoveredIdx(null)
    setPinnedInspectIdx(null)
    setDraggingPinIdx(null)
    setComparingOriginal(false)
    setHueShift(0)
  }, [])

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const runId = ++loadRunIdRef.current
    try {
      const loaded = await loadImageFromFile(file)
      if (runId !== loadRunIdRef.current) {
        revokeLoadedImage(loaded)
        return
      }
      if (sourceRef.current) {
        revokeLoadedImage(sourceRef.current)
      }
      sourceRef.current = loaded
      setSource(loaded)
      setPicked(null)
      setHoveredIdx(null)
      setPinnedInspectIdx(null)
      setDraggingPinIdx(null)
      setComparingOriginal(false)
      setHueShift(0)
    } catch {
      // ignore unreadable image file
    }
  }, [])

  useEffect(() => {
    return () => {
      loadRunIdRef.current += 1
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      if (sourceRef.current) {
        revokeLoadedImage(sourceRef.current)
        sourceRef.current = null
      }
    }
  }, [])

  // Build preview buffer + analysis sample whenever `source` changes
  useEffect(() => {
    if (!source) {
      analysisRef.current = null
      previewSourceDataRef.current = null
      previewWorkDataRef.current = null
      setPalette([])
      return
    }

    const scale = Math.min(
      1,
      MAX_PREVIEW_DIM / Math.max(source.width, source.height, 1),
    )
    const pw = Math.max(1, Math.round(source.width * scale))
    const ph = Math.max(1, Math.round(source.height * scale))

    const offscreen = document.createElement('canvas')
    offscreen.width = pw
    offscreen.height = ph
    const octx = offscreen.getContext('2d')
    if (octx) {
      octx.drawImage(source.element, 0, 0, pw, ph)
      previewSourceDataRef.current = octx.getImageData(0, 0, pw, ph)
      previewWorkDataRef.current = octx.createImageData(pw, ph)
    } else {
      previewSourceDataRef.current = null
      previewWorkDataRef.current = null
    }

    const sample = buildAnalysisSample(source.element)
    analysisRef.current = sample
    setPalette(extractImagePalette(sample, swatchCount))
    setHoveredIdx(null)
    setPinnedInspectIdx(null)
    setHueShift(0)
  }, [source, swatchCount])

  const activeInspectIdx =
    draggingPinIdx !== null || comparingOriginal
      ? null
      : (hoveredIdx ?? pinnedInspectIdx)

  const shifted = useMemo(() => hasAnyColorShift(palette), [palette])
  const lockedCount = useMemo(
    () => palette.filter((s) => s.locked).length,
    [palette],
  )
  const allLocked = palette.length > 0 && lockedCount === palette.length

  // Render preview canvas whenever palette, inspect target, or compare state changes
  useEffect(() => {
    const canvas = canvasRef.current
    const srcData = previewSourceDataRef.current
    const workData = previewWorkDataRef.current
    if (!canvas || !srcData || !workData) return

    if (canvas.width !== srcData.width || canvas.height !== srcData.height) {
      canvas.width = srcData.width
      canvas.height = srcData.height
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    applyPaletteTransformToImageData(srcData, workData, palette, {
      inspectIndex: activeInspectIdx,
      showOriginal: comparingOriginal,
    })
    ctx.putImageData(workData, 0, 0)
  }, [source, palette, activeInspectIdx, comparingOriginal])

  const handleCanvasClick = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    const px = Math.max(0, Math.min(canvas.width - 1, Math.floor(nx * canvas.width)))
    const py = Math.max(0, Math.min(canvas.height - 1, Math.floor(ny * canvas.height)))
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const [r, g, b] = ctx.getImageData(px, py, 1, 1).data
    const origX = source
      ? Math.max(0, Math.min(source.width - 1, Math.floor(nx * source.width)))
      : px
    const origY = source
      ? Math.max(0, Math.min(source.height - 1, Math.floor(ny * source.height)))
      : py
    setPicked({
      hex: rgbToHex(r, g, b),
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: rgbToHslStr(r, g, b),
      x: origX,
      y: origY,
    })
  }

  const updateSwatchColor = (index: number, hex: string) => {
    const rgb = hexToRgb(hex)
    if (!rgb) return
    const normalizedHex = rgbToHex(rgb[0], rgb[1], rgb[2])
    setPinnedInspectIdx(null)
    setPalette((prev) =>
      prev.map((s, idx) =>
        idx === index ? { ...s, targetRgb: rgb, targetHex: normalizedHex } : s,
      ),
    )
  }

  const resetSingleSwatch = (index: number) => {
    setPalette((prev) =>
      prev.map((s, idx) =>
        idx === index
          ? { ...s, targetRgb: [...s.sourceRgb], targetHex: s.sourceHex }
          : s,
      ),
    )
  }

  const toggleLockSwatch = (index: number) => {
    setPalette((prev) =>
      prev.map((s, idx) =>
        idx === index ? { ...s, locked: !s.locked } : s,
      ),
    )
  }

  const handleMoodShift = (mood: PaletteMoodId) => {
    const nextSeed = mood === 'shuffle' ? shuffleNonce + 1 : shuffleNonce
    if (mood === 'shuffle') setShuffleNonce(nextSeed)
    setHueShift(0)
    setPinnedInspectIdx(null)
    setPalette((prev) => applyPaletteMood(prev, mood, nextSeed))
  }

  const handleHueShiftChange = (deg: number) => {
    setHueShift(deg)
    setPinnedInspectIdx(null)
    setPalette((prev) =>
      prev.map((s) => {
        if (s.locked) return s
        const nextRgb = rotateRgbHueOklab(s.sourceRgb, deg)
        return {
          ...s,
          targetRgb: nextRgb,
          targetHex: rgbToHex(nextRgb[0], nextRgb[1], nextRgb[2]),
        }
      }),
    )
  }

  const handleCopySwatch = async (swatch: PaletteSwatch) => {
    try {
      await navigator.clipboard.writeText(swatch.targetHex)
      trackToolOutput('copy')
      setCopiedSwatchId(swatch.id)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedSwatchId(null)
      }, 1400)
    } catch {
      // ignore clipboard restrictions
    }
  }

  const handleResetAll = () => {
    setHueShift(0)
    setComparingOriginal(false)
    setPalette((prev) =>
      prev.map((s) => ({
        ...s,
        targetRgb: [...s.sourceRgb],
        targetHex: s.sourceHex,
      })),
    )
  }

  const handleDownloadRecolored = async () => {
    if (!source || exportingPng) return
    setExportingPng(true)
    try {
      const fullCanvas = renderFullResRecoloredCanvas(
        source.element,
        paletteRef.current,
      )
      const blob = await canvasToBlob(fullCanvas, 'image/png', 1)
      const base = replaceExtension(source.name, 'png').replace(/\.png$/i, '')
      downloadBlob(blob, `${base}-recolored.png`)
    } finally {
      setExportingPng(false)
    }
  }

  // ---- Interactive Anchor Pin Dragging ----
  const handlePinPointerDown = (
    idx: number,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    pinDragMovedRef.current = false
    pinDragOriginRef.current = { x: e.clientX, y: e.clientY }
    setDraggingPinIdx(idx)
    setHoveredIdx(null)
  }

  const handlePinPointerMove = (
    idx: number,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (draggingPinIdx !== idx) return
    const origin = pinDragOriginRef.current
    if (
      origin &&
      !pinDragMovedRef.current &&
      Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 3
    ) {
      pinDragMovedRef.current = true
    }
    if (!pinDragMovedRef.current) return

    const canvas = canvasRef.current
    const srcData = previewSourceDataRef.current
    if (!canvas || !srcData) return
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const nx = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width))
    const ny = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height))
    const rgb = sampleNormalizedRgb(srcData, nx, ny)
    const hex = rgbToHex(rgb[0], rgb[1], rgb[2])

    setPalette((prev) =>
      prev.map((s, i) =>
        i === idx
          ? {
              ...s,
              x: nx,
              y: ny,
              sourceRgb: rgb,
              sourceHex: hex,
              targetRgb: [...rgb],
              targetHex: hex,
            }
          : s,
      ),
    )
  }

  const handlePinPointerUp = (
    idx: number,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (draggingPinIdx !== idx) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    const moved = pinDragMovedRef.current
    setDraggingPinIdx(null)
    pinDragOriginRef.current = null

    if (moved) {
      const sample = analysisRef.current
      if (sample) {
        setPalette((prev) => recomputeSwatchShares(sample, prev))
      }
    } else {
      setPinnedInspectIdx((cur) => (cur === idx ? null : idx))
    }
  }

  const exportedCode = useMemo(() => {
    if (palette.length === 0) return ''
    if (exportFormat === 'css') {
      return `:root {\n${palette
        .map((s, i) => {
          const note =
            s.targetHex !== s.sourceHex
              ? `${s.pct.toFixed(1)}%, from ${s.sourceHex}`
              : `${s.pct.toFixed(1)}%`
          return `  --palette-${i + 1}: ${s.targetHex}; /* ${note} */`
        })
        .join('\n')}\n}`
    }
    if (exportFormat === 'tailwind') {
      return `colors: {\n  extracted: {\n${palette
        .map((s, i) => `    ${(i + 1) * 100}: '${s.targetHex}',`)
        .join('\n')}\n  }\n}`
    }
    return JSON.stringify(
      palette.map((s) => ({
        hex: s.targetHex,
        ...(s.targetHex !== s.sourceHex ? { originalHex: s.sourceHex } : {}),
        rgb: `rgb(${s.targetRgb[0]}, ${s.targetRgb[1]}, ${s.targetRgb[2]})`,
        hsl: rgbToHslStr(s.targetRgb[0], s.targetRgb[1], s.targetRgb[2]),
        share: `${s.pct.toFixed(1)}%`,
        ...(s.locked ? { locked: true } : {}),
      })),
      null,
      2,
    )
  }, [palette, exportFormat])

  const stage = useImageStageInput({
    onFiles: handleFiles,
    hasImage: Boolean(source),
    sampleUrl: DEMO_PALETTE_IMAGE_URL,
  })

  const demoPins = DEMO_LANDING_PINS[swatchCount] ?? DEMO_LANDING_PINS[6]
  const demoTiles = useMemo(
    () =>
      demoPins.map((pin) => {
        const rgb = hexToRgb(pin.hex) ?? [128, 128, 128]
        return {
          ...pin,
          companionHex: deriveCompanionHex(rgb),
          shortHex: pin.hex.replace(/^#/, ''),
        }
      }),
    [demoPins],
  )

  const moodButtons: ReadonlyArray<{ id: PaletteMoodId; label: string }> = [
    { id: 'warm', label: copy.moodWarm },
    { id: 'cool', label: copy.moodCool },
    { id: 'vivid', label: copy.moodVivid },
    { id: 'pastel', label: copy.moodPastel },
    { id: 'invert', label: copy.moodInvert },
    { id: 'shuffle', label: copy.moodShuffle },
  ]

  const inspectedSwatch =
    activeInspectIdx !== null ? palette[activeInspectIdx] ?? null : null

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
            <Pipette className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Color Palette Extractor Deck */}
      {!source && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Spectrum & Anchor Pin Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Pipette className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.eyedropperEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {swatchCount} SWATCHES
                </span>
              </div>

              <div
                className="relative aspect-[16/10] w-full overflow-hidden border border-[var(--pt-border)] bg-[#e7e4d9]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <img
                  src={DEMO_PALETTE_IMAGE_URL}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
                />

                {/* Real extracted numbered color pins mapped onto the product photo */}
                <div className="pointer-events-none absolute inset-0">
                  {demoPins.map((pin, i) => (
                    <span
                      key={`${swatchCount}-${i}`}
                      style={{
                        left: `${pin.x * 100}%`,
                        top: `${pin.y * 100}%`,
                        backgroundColor: pin.hex,
                        color: pin.light ? '#111114' : '#FFFFFF',
                      }}
                      className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white pt-mono text-[0.75rem] font-extrabold shadow-[0_2px_8px_rgba(0,0,0,0.4)] ring-1 ring-black/25"
                    >
                      {i + 1}
                    </span>
                  ))}
                </div>

                {/* Subtle drop/paste prompt docked at bottom-right */}
                <div className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-full border border-white/25 bg-black/55 px-3 py-1 pt-mono text-[0.75rem] font-semibold text-white/95 backdrop-blur-sm">
                  {stage.stageCopy.dropOrPasteHint}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{copy.landingTagline}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadImage} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Pipette className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {swatchCount} → {exportFormat}
              </span>
            </div>

            {/* RIGHT CARD — Proportional Palette Bar, Dual-Tone Swatches & Format */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.paletteTitle}
                </span>
                <div className="flex items-center gap-1">
                  {[5, 6, 8, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSwatchCount(n)}
                      className={cn(
                        'cursor-pointer border px-2.5 py-1 pt-mono text-xs font-bold transition-all',
                        swatchCount === n
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Proportional rounded color distribution bar */}
              <div className="flex h-6 w-full overflow-hidden rounded-lg border border-black/10 dark:border-white/10">
                {demoTiles.map((tile, i) => (
                  <span
                    key={`${swatchCount}-prop-${i}`}
                    style={{
                      backgroundColor: tile.hex,
                      width: `${Math.max(4, tile.pct)}%`,
                    }}
                  />
                ))}
              </div>

              {/* Dual-tone rounded swatch tile grid */}
              <div
                className={cn(
                  'grid gap-2.5',
                  swatchCount <= 6 ? 'grid-cols-3' : 'grid-cols-4',
                )}
              >
                {demoTiles.map((tile, i) => (
                  <div key={`${swatchCount}-tile-${i}`} className="min-w-0">
                    <div
                      className={cn(
                        'flex w-full overflow-hidden rounded-lg border border-black/10 dark:border-white/10',
                        swatchCount <= 6 ? 'h-10' : 'h-8',
                      )}
                    >
                      <span
                        className="h-full w-[66%]"
                        style={{ backgroundColor: tile.hex }}
                      />
                      <span
                        className="h-full w-[34%]"
                        style={{ backgroundColor: tile.companionHex }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-1 pt-mono text-[0.75rem] tabular-nums">
                      <span className="text-[var(--pt-ink-muted)]">
                        {Math.round(tile.pct)}%
                      </span>
                      <span className="truncate font-semibold text-[var(--pt-ink)]">
                        {tile.shortHex}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <ToolField label={copy.snippetFormatLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['css', copy.formatCss],
                      ['tailwind', copy.formatTailwind],
                      ['json', copy.formatJson],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setExportFormat(id)}
                      className={cn(
                        'cursor-pointer border px-2 py-1.5 text-center text-xs font-semibold transition-all',
                        exportFormat === id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {label}
                    </button>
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
              <Pipette className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropOrPasteHint}
              </div>
            </button>
            <div className="grid grid-cols-4 gap-1.5">
              {[5, 6, 8, 10].map((n) => (
                <ToolButton
                  key={n}
                  size="sm"
                  variant={swatchCount === n ? 'primary' : 'secondary'}
                  onClick={() => setSwatchCount(n)}
                >
                  {n}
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
        </div>
      )}

      {/* STATE 2: ACTIVE — Interactive Palette Map, Lock & Live Recolor Workspace */}
      {source && (
        <>
          <ImageDropzone
            onFiles={handleFiles}
            compact
            sampleUrl={DEMO_PALETTE_IMAGE_URL}
            currentImage={source}
            onClear={clearSource}
          />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_416px]">
            {/* LEFT: Interactive Color Map & Live Recolor Stage */}
            <ToolPanel
              eyebrow={copy.eyedropperEyebrow}
              title={copy.eyedropperTitle}
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    variant={showPins ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setShowPins((v) => !v)}
                    aria-pressed={showPins}
                  >
                    <MapPin className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                    <span>{copy.pinsToggle}</span>
                  </ToolButton>

                  {shifted && (
                    <>
                      <ToolButton
                        variant={comparingOriginal ? 'primary' : 'secondary'}
                        size="sm"
                        onPointerDown={() => setComparingOriginal(true)}
                        onPointerUp={() => setComparingOriginal(false)}
                        onPointerLeave={() => setComparingOriginal(false)}
                        onPointerCancel={() => setComparingOriginal(false)}
                        onBlur={() => setComparingOriginal(false)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{copy.compareHold}</span>
                      </ToolButton>

                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={handleResetAll}
                        title={copy.resetAll}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{copy.resetAll}</span>
                      </ToolButton>

                      <ToolButton
                        variant="primary"
                        size="sm"
                        disabled={exportingPng}
                        onClick={() => void handleDownloadRecolored()}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>
                          {exportingPng ? copy.exporting : copy.downloadRecolored}
                        </span>
                      </ToolButton>
                    </>
                  )}
                </div>
              }
            >
              <CheckerboardStage className="relative min-h-[340px]">
                {/* Floating status indicator for Original Compare or Region Inspect */}
                {(comparingOriginal || inspectedSwatch) && (
                  <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex items-center gap-2 rounded-full border border-white/20 bg-black/75 px-3 py-1 pt-mono text-[0.75rem] font-semibold text-white backdrop-blur-sm">
                    {comparingOriginal ? (
                      <span>{copy.originalBadge}</span>
                    ) : (
                      inspectedSwatch &&
                      activeInspectIdx !== null && (
                        <>
                          <span
                            className="h-3 w-3 rounded-full border border-white/75"
                            style={{ backgroundColor: inspectedSwatch.targetHex }}
                          />
                          <span>
                            {copy.inspectBadge(
                              activeInspectIdx + 1,
                              inspectedSwatch.targetHex,
                              inspectedSwatch.pct.toFixed(1),
                            )}
                          </span>
                        </>
                      )
                    )}
                  </div>
                )}

                {/* Exact aspect-matched canvas + pin overlay wrapper */}
                <div className="relative inline-block max-w-full leading-none select-none">
                  <canvas
                    ref={canvasRef}
                    onClick={handleCanvasClick}
                    aria-label={copy.canvasAria}
                    className="block h-auto w-auto max-h-[56svh] max-w-full cursor-crosshair"
                  />

                  {showPins && !comparingOriginal && palette.length > 0 && (
                    <div className="pointer-events-none absolute inset-0">
                      {palette.map((swatch, idx) => {
                        const isActive =
                          activeInspectIdx === idx || draggingPinIdx === idx
                        const isDimmed =
                          activeInspectIdx !== null && activeInspectIdx !== idx
                        const lightBg = isLightRgb(swatch.targetRgb)
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            aria-label={copy.pinAria(idx + 1, swatch.targetHex)}
                            onPointerDown={(e) => handlePinPointerDown(idx, e)}
                            onPointerMove={(e) => handlePinPointerMove(idx, e)}
                            onPointerUp={(e) => handlePinPointerUp(idx, e)}
                            onPointerCancel={(e) => handlePinPointerUp(idx, e)}
                            onMouseEnter={() => {
                              if (draggingPinIdx === null) setHoveredIdx(idx)
                            }}
                            onMouseLeave={() => {
                              if (draggingPinIdx === null) setHoveredIdx(null)
                            }}
                            style={{
                              left: `${swatch.x * 100}%`,
                              top: `${swatch.y * 100}%`,
                              backgroundColor: swatch.targetHex,
                              color: lightBg ? '#111114' : '#FFFFFF',
                            }}
                            className={cn(
                              'pointer-events-auto absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 border-white pt-mono text-[0.75rem] font-extrabold shadow-[0_2px_10px_rgba(0,0,0,0.45)] ring-1 ring-black/35 transition-transform duration-150 touch-none active:cursor-grabbing',
                              isActive && 'z-20 scale-125 ring-2 ring-[var(--pt-accent)]',
                              isDimmed && 'opacity-35',
                            )}
                          >
                            {swatch.locked ? (
                              <Lock className="h-3 w-3" />
                            ) : (
                              <span>{idx + 1}</span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </CheckerboardStage>

              {picked ? (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    ['HEX', picked.hex],
                    ['RGB', picked.rgb],
                    ['HSL', picked.hsl],
                  ].map(([label, val]) => (
                    <div
                      key={label}
                      className="pt-row-card flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {label === 'HEX' && (
                          <span
                            className="h-5 w-5 shrink-0 border border-[var(--pt-border)]"
                            style={{ backgroundColor: picked.hex }}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="pt-label">
                            {label} ({picked.x}, {picked.y})
                          </div>
                          <div className="truncate pt-mono text-xs font-bold">
                            {val}
                          </div>
                        </div>
                      </div>
                      <CopyButton value={val} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                  <Pipette className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.stageHint}</span>
                </div>
              )}
            </ToolPanel>

            {/* RIGHT: Swatch Controls, Lock & Shift Deck + Code Export */}
            <div className="space-y-4">
              <ToolPanel
                eyebrow={copy.paletteEyebrow}
                title={copy.paletteTitle}
                actions={
                  <div className="flex items-center gap-1.5">
                    {[5, 6, 8, 10].map((n) => (
                      <button
                        key={n}
                        type="button"
                        data-active={swatchCount === n}
                        onClick={() => setSwatchCount(n)}
                        title={copy.swatchCountTitle(n)}
                        aria-label={copy.swatchCountTitle(n)}
                        className="pt-tab cursor-pointer px-2 py-0.5 text-xs"
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                }
              >
                {/* Interactive Proportional Color Strip (rounded pill bar, with before hairline when shifted) */}
                <div className="mb-3 overflow-hidden rounded-lg border border-black/10 dark:border-white/10">
                  <div className="flex h-7 w-full">
                    {palette.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        title={`#${idx + 1} ${s.targetHex} (${s.pct.toFixed(1)}%)`}
                        aria-label={`#${idx + 1} ${s.targetHex}`}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={() =>
                          setPinnedInspectIdx((cur) => (cur === idx ? null : idx))
                        }
                        className={cn(
                          'h-full cursor-pointer transition-opacity',
                          activeInspectIdx !== null &&
                            activeInspectIdx !== idx &&
                            'opacity-40',
                        )}
                        style={{
                          backgroundColor: s.targetHex,
                          width: `${Math.max(3, s.pct)}%`,
                        }}
                      />
                    ))}
                  </div>
                  {shifted && (
                    <div className="flex h-1.5 w-full border-t border-black/15">
                      {palette.map((s) => (
                        <div
                          key={s.id}
                          style={{
                            backgroundColor: s.sourceHex,
                            width: `${Math.max(3, s.pct)}%`,
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Dual-Tone Swatch Tile Grid (click chip to shift, lock, or copy HEX) */}
                <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {palette.map((s, idx) => {
                    const isModified = s.targetHex !== s.sourceHex
                    const isInspected = activeInspectIdx === idx
                    const isPinned = pinnedInspectIdx === idx
                    const secondaryHex = isModified
                      ? s.sourceHex
                      : deriveCompanionHex(s.sourceRgb)
                    const shortHex = s.targetHex.replace(/^#/, '')
                    const lightTarget = isLightRgb(s.targetRgb)
                    return (
                      <div
                        key={s.id}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="min-w-0"
                      >
                        <div
                          className={cn(
                            'relative h-12 w-full overflow-hidden rounded-lg border transition-all',
                            isInspected
                              ? 'border-[var(--pt-accent)] ring-2 ring-[var(--pt-accent)]/35'
                              : 'border-black/12 dark:border-white/12',
                          )}
                        >
                          {/* Clickable dual-tone swatch picker */}
                          <label
                            title={copy.pickSwatchColor(idx + 1)}
                            className="flex h-full w-full cursor-pointer"
                          >
                            <input
                              type="color"
                              aria-label={copy.pickSwatchColor(idx + 1)}
                              value={s.targetHex}
                              onChange={(e) => updateSwatchColor(idx, e.target.value)}
                              className="sr-only"
                            />
                            <span
                              className="h-full w-[66%]"
                              style={{ backgroundColor: s.targetHex }}
                            />
                            <span
                              className="h-full w-[34%]"
                              style={{ backgroundColor: secondaryHex }}
                            />
                          </label>

                          {/* Top-left index pill: click to pin/unpin color spotlight */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setPinnedInspectIdx((cur) => (cur === idx ? null : idx))
                            }}
                            title={copy.inspectSwatchTitle}
                            aria-label={copy.inspectSwatchTitle}
                            aria-pressed={isPinned}
                            className={cn(
                              'absolute top-1 left-1 flex h-5 min-w-5 cursor-pointer items-center justify-center rounded px-1 pt-mono text-[0.75rem] font-bold transition-colors',
                              isPinned
                                ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                : lightTarget
                                  ? 'bg-black/15 text-[#111114] hover:bg-black/25'
                                  : 'bg-black/35 text-white hover:bg-black/55',
                            )}
                          >
                            {idx + 1}
                          </button>

                          {/* Top-right Lock + single-swatch Reset controls */}
                          <div className="absolute top-1 right-1 flex items-center gap-0.5">
                            {isModified && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  resetSingleSwatch(idx)
                                }}
                                title={copy.resetSwatch}
                                aria-label={copy.resetSwatch}
                                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded bg-black/45 text-white transition-colors hover:bg-black/70"
                              >
                                <RotateCcw className="h-3 w-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                toggleLockSwatch(idx)
                              }}
                              title={
                                s.locked
                                  ? copy.unlockSwatchTitle
                                  : copy.lockSwatchTitle
                              }
                              aria-label={
                                s.locked
                                  ? copy.unlockSwatchTitle
                                  : copy.lockSwatchTitle
                              }
                              aria-pressed={s.locked}
                              className={cn(
                                'flex h-5 w-5 cursor-pointer items-center justify-center rounded transition-colors',
                                s.locked
                                  ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                  : 'bg-black/35 text-white/90 hover:bg-black/60',
                              )}
                            >
                              {s.locked ? (
                                <Lock className="h-3 w-3" />
                              ) : (
                                <Unlock className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Bottom pct% + clickable HEX copy bar */}
                        <div className="mt-1 flex items-center justify-between gap-1 pt-mono text-[0.75rem] tabular-nums">
                          <span className="text-[var(--pt-ink-muted)]">
                            {Math.round(s.pct)}%
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopySwatch(s)}
                            title={
                              copiedSwatchId === s.id
                                ? copy.copiedSwatchTitle
                                : copy.copySwatchTitle
                            }
                            aria-label={
                              copiedSwatchId === s.id
                                ? copy.copiedSwatchTitle
                                : copy.copySwatchTitle
                            }
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-0.5 truncate font-semibold transition-colors',
                              copiedSwatchId === s.id
                                ? 'text-[var(--pt-success)]'
                                : 'text-[var(--pt-ink)] hover:text-[var(--pt-accent)]',
                            )}
                          >
                            {copiedSwatchId === s.id ? (
                              <>
                                <Check className="h-3 w-3 shrink-0" />
                                <span>{shortHex}</span>
                              </>
                            ) : (
                              <span>{shortHex}</span>
                            )}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Batch Mood & Hue Shift Controls (respects Locked Swatches) */}
                <div
                  className="space-y-2.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-2.5"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-muted)] uppercase">
                      {copy.shiftLabel}
                    </span>
                    {lockedCount > 0 && (
                      <ToolBadge tone="accent">
                        <Lock className="mr-1 inline h-3 w-3" />
                        {copy.lockedCount(lockedCount)}
                      </ToolBadge>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {moodButtons.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={allLocked || palette.length === 0}
                        onClick={() => handleMoodShift(m.id)}
                        className="inline-flex cursor-pointer items-center justify-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2 py-1.5 text-xs font-semibold text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)] disabled:cursor-not-allowed disabled:opacity-45"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {m.id === 'shuffle' && (
                          <Shuffle className="h-3 w-3 text-[var(--pt-accent)]" />
                        )}
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1 pt-0.5 [--pt-range-thumb-bg:var(--pt-surface-alt)]">
                    <div className="flex items-center justify-between pt-mono text-[0.75rem]">
                      <span className="font-semibold text-[var(--pt-ink-muted)]">
                        {copy.hueShiftLabel}
                      </span>
                      {hueShift !== 0 && !allLocked && palette.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => handleHueShiftChange(0)}
                          title={copy.hueShiftResetTitle}
                          aria-label={copy.hueShiftResetTitle}
                          className="cursor-pointer font-bold tabular-nums text-[var(--pt-accent)] transition-opacity hover:opacity-80"
                        >
                          {hueShift > 0 ? `+${hueShift}°` : `${hueShift}°`}
                        </button>
                      ) : (
                        <span className="font-bold tabular-nums text-[var(--pt-ink)]">
                          {hueShift > 0 ? `+${hueShift}°` : `${hueShift}°`}
                        </span>
                      )}
                    </div>
                    <ToolRange
                      aria-label={copy.hueShiftLabel}
                      min={-180}
                      max={180}
                      step={1}
                      origin={0}
                      disabled={allLocked || palette.length === 0}
                      value={hueShift}
                      onValueChange={handleHueShiftChange}
                      onReset={() => handleHueShiftChange(0)}
                    />
                  </div>
                </div>
              </ToolPanel>

              <ToolPanel eyebrow={copy.exportEyebrow} title={copy.exportTitle}>
                <div className="space-y-3">
                  <ToolField label={copy.snippetFormatLabel}>
                    <div className="flex gap-1.5">
                      {(
                        [
                          ['css', copy.formatCss],
                          ['tailwind', copy.formatTailwind],
                          ['json', copy.formatJson],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          data-active={exportFormat === id}
                          onClick={() => setExportFormat(id)}
                          className="pt-tab flex-1 cursor-pointer px-2.5 py-1 text-xs"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </ToolField>
                  <CodeOutput value={exportedCode} className="max-h-52 overflow-y-auto" />
                </div>
              </ToolPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
