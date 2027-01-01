import { Link } from '@tanstack/react-router'
import {
  ArrowLeftRight,
  ArrowUpDown,
  Brush,
  Check,
  Copy,
  Dices,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Grid2x2,
  HelpCircle,
  KeyRound,
  Layers,
  Move,
  Play,
  QrCode,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Shuffle,
  Skull,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  Type,
  Video,
  Wand2,
  X,
} from 'lucide-react'
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ToolButton, cn } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import {
  CursedQrTextColorBar,
  CursedQrTuneTray,
} from '#/tools/image/CursedQrControls'
import {
  CursedQrViewfinder,
  type HoveredCellInfo,
} from '#/tools/image/CursedQrViewfinder'
import {
  CURSED_COPY,
  type LabMode,
  type PaddingPaintMode,
  type XrayTool,
  parseLabStyleFromSearch,
  randomSeed,
  syncLabStyleToUrl,
} from '#/tools/image/cursedQrCopy'
import {
  type CursedEcLevel,
  type DualSplitAxis,
  buildDualQrPair,
  buildDualQrSvg,
  buildMatrixSvg,
  buildPaddingArtMatrix,
  buildPaddingStampOverrides,
  buildQrEccLayout,
  buildSafeSpreadOcclusion,
  buildSurgicalKillOcclusion,
  evaluateEccOcclusion,
  findSafestLogoPosition,
  renderDualQrToCanvas,
  renderEccXrayToCanvas,
  renderPaddingArtToCanvas,
  verifyCanvasWithJsQr,
  verifyDualQrWithJsQr,
} from '#/tools/image/cursedQrEngine'
import {
  type DoodleQrArt,
  buildDoodleQrSvg,
  renderDoodleQrArtToCanvas,
} from '#/tools/image/doodleQrRender'
import {
  exportDoodleDrawVideo,
  playDoodleDrawAnimation,
} from '#/tools/image/doodleQrFilm'
import type {
  DoodleWorkerRequest,
  DoodleWorkerResponse,
} from '#/tools/image/doodleQr.worker'
import { canvasToBlob, downloadBlob } from '#/tools/image/imageUtils'
import { ShareToXButton } from '#/tools/social/ShareToXButton'

export function CursedQrCodeTool() {
  const copy = useLocalizedCopy(CURSED_COPY)

  const [mode, setMode] = useState<LabMode>('doodle')
  const [filmMode, setFilmMode] = useState(false)
  const [tuneOpen, setTuneOpen] = useState(false)
  const [fgColor, setFgColor] = useState('#111114')
  const [bgColor, setBgColor] = useState('#FFFFFF')
  const [textColor, setTextColor] = useState<string | null>('#C81E1E')
  const [copied, setCopied] = useState(false)

  // ---- Mode 1: Dual-Scan Split ----
  const [leftPayload, setLeftPayload] = useState('')
  const [rightPayload, setRightPayload] = useState('')
  const [dualEc, setDualEc] = useState<CursedEcLevel>('M')
  const [splitAxis, setSplitAxis] = useState<DualSplitAxis>('vertical')
  const [splitRatio, setSplitRatio] = useState(50)
  // Interactive 3D tilt & bias (-100..100). Hover drives it smoothly unless locked!
  const [lockedBias, setLockedBias] = useState<number | null>(null)
  const [hoverTilt, setHoverTilt] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })
  const [dualVerify, setDualVerify] = useState<{
    checking: boolean
    left: string | null
    right: string | null
  }>({ checking: false, left: null, right: null })

  // ---- Mode 2 & 5: QArt GF(2) Monochrome Noto Emoji Doodles + Marker Handwriting / Riddle QR ----
  const [doodlePayload, setDoodlePayload] = useState('')
  const [doodleSeed, setDoodleSeed] = useState<number>(45300)
  const [doodleSeedDraft, setDoodleSeedDraft] = useState<string>('45300')
  const [overlayText, setOverlayText] = useState('')
  const [riddleQuestion, setRiddleQuestion] = useState('')
  const [riddleAnswer, setRiddleAnswer] = useState('')
  const [riddlePresetIdx, setRiddlePresetIdx] = useState(0)
  const [riddleSeed, setRiddleSeed] = useState<number>(52013)
  const [riddleSeedDraft, setRiddleSeedDraft] = useState<string>('52013')
  const [hideRiddleAnswer, setHideRiddleAnswer] = useState(false)
  const [peekRiddleAnswer, setPeekRiddleAnswer] = useState(false)
  const [riddleInstantNonce, setRiddleInstantNonce] = useState(0)
  const [doodleArtState, setDoodleArtState] = useState<{
    forMode: 'doodle' | 'riddle' | null
    art: DoodleQrArt | null
    error: 'too-long' | 'crowded' | null
    computing: boolean
  }>({ forMode: null, art: null, error: null, computing: false })
  const [doodleReplayNonce, setDoodleReplayNonce] = useState(0)
  const [videoExport, setVideoExport] = useState<{
    busy: boolean
    progress: number
    error: string | null
  }>({ busy: false, progress: 0, error: null })

  // ---- Mode 3: ECC Block X-Ray ----
  const [xrayPayload, setXrayPayload] = useState('')
  const [xrayEc, setXrayEc] = useState<CursedEcLevel>('H')
  const [showXray, setShowXray] = useState(true)
  const [exportWithXray, setExportWithXray] = useState(false)
  const [xrayTool, setXrayTool] = useState<XrayTool>('logo')
  const [highlightBlock, setHighlightBlock] = useState<number | null>(null)
  const [logoBox, setLogoBox] = useState<{ row: number; col: number; size: number } | null>({
    row: 12,
    col: 12,
    size: 9,
  })
  const [logoImgUrl, setLogoImgUrl] = useState<string | null>(null)
  const [logoImgEl, setLogoImgEl] = useState<HTMLImageElement | null>(null)
  const [manualOcclusion, setManualOcclusion] = useState<Set<number>>(() => new Set())
  const [hoveredCell, setHoveredCell] = useState<HoveredCellInfo | null>(null)

  // ---- Mode 4: Padding Pixel Art + Live RS Parity Ripple ----
  const [paddingPayload, setPaddingPayload] = useState('')
  const [paddingEc, setPaddingEc] = useState<CursedEcLevel>('M')
  const [paddingMinVersion, setPaddingMinVersion] = useState<number>(5)
  const [showPaddingHighlight, setShowPaddingHighlight] = useState(true)
  const [paddingPaintMode, setPaddingPaintMode] = useState<PaddingPaintMode>('dark')
  const [paddingOverrides, setPaddingOverrides] = useState<Map<number, 0 | 1>>(
    () => new Map(),
  )
  const [flashedEcCells, setFlashedEcCells] = useState<Set<number> | null>(null)
  const [lastRecalcCount, setLastRecalcCount] = useState(0)

  // ---- Shared Live Scan Verification ----
  const [singleVerify, setSingleVerify] = useState<{
    checking: boolean
    decoded: string | null
  }>({ checking: false, decoded: null })

  // ---- Refs ----
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const xrayBrushValueRef = useRef<boolean>(true)
  const verifyRunIdRef = useRef(0)
  const doodleWorkerRef = useRef<Worker | null>(null)
  const doodleWorkerFailedRef = useRef(false)
  const doodleRunIdRef = useRef(0)
  const videoRunIdRef = useRef(0)
  const lastAnimatedArtRef = useRef<{ art: DoodleQrArt | null; replay: number }>({
    art: null,
    replay: 0,
  })
  const isArtMode = mode === 'doodle' || mode === 'riddle'
  const activeArtSeed = mode === 'riddle' ? riddleSeed : doodleSeed
  const defaultRiddlePreset =
    copy.riddlePresets[riddlePresetIdx % copy.riddlePresets.length] ??
    copy.riddlePresets[0]
  const effectiveRiddleQuestion =
    riddleQuestion.trim() || defaultRiddlePreset.riddle
  const effectiveRiddleAnswer =
    riddleAnswer.trim() || defaultRiddlePreset.answer
  const activeArt =
    isArtMode && doodleArtState.forMode === mode ? doodleArtState.art : null
  const activeArtError =
    isArtMode && doodleArtState.forMode === mode ? doodleArtState.error : null
  const isArtComputing =
    isArtMode && (doodleArtState.computing || doodleArtState.forMode !== mode)

  const hasDoodleArtRef = useRef(false)
  hasDoodleArtRef.current = Boolean(activeArt)
  const prevDoodleKeyRef = useRef<{ mode: LabMode; seed: number; instant: number }>({
    mode: 'dual',
    seed: 45300,
    instant: 0,
  })
  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const logoUrlRef = useRef<string | null>(null)
  logoUrlRef.current = logoImgUrl
  const paddingSeededRef = useRef(false)
  const prevPaddingModulesRef = useRef<Uint8Array | null>(null)
  const flashTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const applyFromLocation = () => {
      const fromUrl = parseLabStyleFromSearch(window.location.search)
      if (fromUrl) setMode(fromUrl)
    }
    applyFromLocation()
    window.addEventListener('popstate', applyFromLocation)
    return () => {
      window.removeEventListener('popstate', applyFromLocation)
      videoRunIdRef.current++
      if (doodleWorkerRef.current) {
        doodleWorkerRef.current.terminate()
        doodleWorkerRef.current = null
      }
      if (logoUrlRef.current) URL.revokeObjectURL(logoUrlRef.current)
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
    }
  }, [])

  // ---- Derived Models ----
  const dualResult = useMemo(() => {
    if (mode !== 'dual') return { pair: null, error: null as string | null }
    try {
      return {
        pair: buildDualQrPair(
          leftPayload.trim() || copy.dualPlaceholderA,
          rightPayload.trim() || copy.dualPlaceholderB,
          dualEc,
        ),
        error: null as string | null,
      }
    } catch {
      return { pair: null, error: copy.encodingError }
    }
  }, [
    mode,
    leftPayload,
    rightPayload,
    dualEc,
    copy.dualPlaceholderA,
    copy.dualPlaceholderB,
    copy.encodingError,
  ])

  // Async QArt Doodle / Riddle QR generation in Web Worker (debounced on typing, instant on first load/shuffle/preset/mode switch)
  useEffect(() => {
    const prevKey = prevDoodleKeyRef.current
    const immediate =
      !hasDoodleArtRef.current ||
      prevKey.mode !== mode ||
      prevKey.seed !== activeArtSeed ||
      prevKey.instant !== riddleInstantNonce
    prevDoodleKeyRef.current = {
      mode,
      seed: activeArtSeed,
      instant: riddleInstantNonce,
    }
    if (mode !== 'doodle' && mode !== 'riddle') return

    const targetMode: 'doodle' | 'riddle' = mode
    const runId = ++doodleRunIdRef.current
    const payload =
      targetMode === 'riddle'
        ? effectiveRiddleAnswer
        : doodlePayload.trim() || 'https://panetool.com'
    const text = targetMode === 'riddle' ? effectiveRiddleQuestion : overlayText
    const req: DoodleWorkerRequest = {
      runId,
      payload,
      text,
      seed: activeArtSeed,
    }
    setDoodleArtState((prev) => ({
      forMode: targetMode,
      art: prev.forMode === targetMode ? prev.art : null,
      error: prev.forMode === targetMode ? prev.error : null,
      computing: true,
    }))

    const runMainThreadFallback = () => {
      void import('#/tools/image/doodleQrEngine')
        .then((mod) => {
          if (runId !== doodleRunIdRef.current) return
          const res = mod.generateDoodleQrArt(req)
          setDoodleArtState((prev) => ({
            forMode: targetMode,
            art:
              res.art ??
              (res.error === 'crowded' && prev.forMode === targetMode ? prev.art : null),
            error: res.error,
            computing: false,
          }))
        })
        .catch(() => {
          if (runId !== doodleRunIdRef.current) return
          setDoodleArtState((prev) => ({ ...prev, computing: false }))
        })
    }

    let cleanupWorker: (() => void) | null = null
    const dispatch = () => {
      if (runId !== doodleRunIdRef.current) return

      let worker = doodleWorkerRef.current
      if (!worker && !doodleWorkerFailedRef.current && typeof Worker !== 'undefined') {
        try {
          worker = new Worker(
            new URL('../image/doodleQr.worker.ts', import.meta.url),
            { type: 'module' },
          )
          doodleWorkerRef.current = worker
        } catch {
          doodleWorkerFailedRef.current = true
          worker = null
        }
      }

      if (worker) {
        const activeWorker = worker
        const onMessage = (ev: MessageEvent<DoodleWorkerResponse>) => {
          const res = ev.data
          if (res.runId !== doodleRunIdRef.current) return
          setDoodleArtState((prev) => ({
            forMode: targetMode,
            art:
              res.art ??
              (res.error === 'crowded' && prev.forMode === targetMode ? prev.art : null),
            error: res.error,
            computing: false,
          }))
        }
        const onError = () => {
          activeWorker.terminate()
          if (doodleWorkerRef.current === activeWorker) {
            doodleWorkerRef.current = null
          }
          doodleWorkerFailedRef.current = true
          if (runId === doodleRunIdRef.current) {
            runMainThreadFallback()
          }
        }
        activeWorker.addEventListener('message', onMessage)
        activeWorker.addEventListener('error', onError)
        cleanupWorker = () => {
          activeWorker.removeEventListener('message', onMessage)
          activeWorker.removeEventListener('error', onError)
        }
        activeWorker.postMessage(req)
        return
      }

      runMainThreadFallback()
    }

    if (immediate) {
      dispatch()
      return () => {
        cleanupWorker?.()
      }
    }

    const timer = window.setTimeout(dispatch, 140)
    return () => {
      window.clearTimeout(timer)
      cleanupWorker?.()
    }
  }, [
    mode,
    doodlePayload,
    overlayText,
    effectiveRiddleQuestion,
    effectiveRiddleAnswer,
    activeArtSeed,
    riddleInstantNonce,
  ])

  const doodleError =
    isArtMode && activeArtError
      ? activeArtError === 'crowded'
        ? mode === 'riddle'
          ? copy.riddleCrowdedError
          : copy.doodleCrowdedError
        : mode === 'riddle'
          ? copy.riddleTooLongError
          : copy.doodleTooLongError
      : null

  useEffect(() => {
    videoRunIdRef.current++
    setVideoExport({ busy: false, progress: 0, error: null })
  }, [mode, activeArt])

  const xrayLayoutResult = useMemo(() => {
    if (mode !== 'xray') return { layout: null, error: null as string | null }
    try {
      return {
        layout: buildQrEccLayout(xrayPayload.trim() || 'https://panetool.com', xrayEc, 4),
        error: null as string | null,
      }
    } catch {
      return { layout: null, error: copy.encodingError }
    }
  }, [mode, xrayPayload, xrayEc, copy.encodingError])

  const paddingLayoutResult = useMemo(() => {
    if (mode !== 'padding') return { layout: null, error: null as string | null }
    try {
      return {
        layout: buildQrEccLayout(paddingPayload, paddingEc, paddingMinVersion),
        error: null as string | null,
      }
    } catch {
      return { layout: null, error: copy.encodingError }
    }
  }, [mode, paddingPayload, paddingEc, paddingMinVersion, copy.encodingError])

  // Seed initial heart stamp on first visit to Padding mode
  useEffect(() => {
    const layout = paddingLayoutResult.layout
    if (
      mode === 'padding' &&
      layout &&
      !paddingSeededRef.current &&
      layout.paddingByteCount > 0
    ) {
      paddingSeededRef.current = true
      setPaddingOverrides(buildPaddingStampOverrides(layout, 'heart'))
    }
  }, [mode, paddingLayoutResult.layout])

  const clampedLogoBox = useMemo(() => {
    const layout = xrayLayoutResult.layout
    if (!layout || !logoBox) return null
    const maxS = Math.max(3, layout.size - 16)
    const size = Math.max(3, Math.min(maxS, logoBox.size))
    const row = Math.max(0, Math.min(layout.size - size, logoBox.row))
    const col = Math.max(0, Math.min(layout.size - size, logoBox.col))
    return { row, col, size }
  }, [xrayLayoutResult.layout, logoBox])

  const xrayOcclusion = useMemo(() => {
    const layout = xrayLayoutResult.layout
    if (!layout) return null
    const n = layout.size
    const grid = new Uint8Array(n * n)
    for (const idx of manualOcclusion) {
      if (idx >= 0 && idx < grid.length) grid[idx] = 1
    }
    if (clampedLogoBox) {
      for (let dr = 0; dr < clampedLogoBox.size; dr++) {
        for (let dc = 0; dc < clampedLogoBox.size; dc++) {
          const idx = (clampedLogoBox.row + dr) * n + (clampedLogoBox.col + dc)
          if (idx >= 0 && idx < grid.length) grid[idx] = 1
        }
      }
    }
    return { grid, report: evaluateEccOcclusion(layout, grid) }
  }, [xrayLayoutResult.layout, manualOcclusion, clampedLogoBox])

  const paddingArtModel = useMemo(() => {
    const layout = paddingLayoutResult.layout
    if (!layout) return null
    return buildPaddingArtMatrix(layout, paddingOverrides)
  }, [paddingLayoutResult.layout, paddingOverrides])

  // Trigger brief purple parity ripple whenever Padding Art flips ECC cells!
  useEffect(() => {
    const layout = paddingLayoutResult.layout
    if (mode !== 'padding' || !layout || !paddingArtModel) {
      prevPaddingModulesRef.current = null
      return
    }
    const prev = prevPaddingModulesRef.current
    const cur = paddingArtModel.modules
    if (prev && prev.length === cur.length) {
      const changed = new Set<number>()
      for (let i = 0; i < cur.length; i++) {
        if (prev[i] !== cur[i] && layout.cells[i]?.isEcCodeword) {
          changed.add(i)
        }
      }
      if (changed.size > 0) {
        setFlashedEcCells(changed)
        setLastRecalcCount(changed.size)
        if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
        flashTimerRef.current = window.setTimeout(() => {
          setFlashedEcCells(null)
        }, 320)
      }
    }
    prevPaddingModulesRef.current = new Uint8Array(cur)
  }, [mode, paddingLayoutResult.layout, paddingArtModel])

  // Compute effective dual preview bias (-100..100) from locked button OR live 3D hover tilt
  const activeDualBias = useMemo(() => {
    if (lockedBias !== null) return lockedBias
    if (!hoverTilt.active) return 0
    const axisVal = splitAxis === 'vertical' ? hoverTilt.x : hoverTilt.y
    // Deadzone in the center so hovering near middle stays True Dual
    if (Math.abs(axisVal) < 0.14) return 0
    const norm = (Math.abs(axisVal) - 0.14) / 0.72
    const clamped = Math.min(1, Math.max(0, norm))
    return Math.round(Math.sign(axisVal) * clamped * 100)
  }, [lockedBias, hoverTilt, splitAxis])

  const activeError =
    dualResult.error ??
    doodleError ??
    xrayLayoutResult.error ??
    paddingLayoutResult.error

  // ---- Render Stage Canvas + Debounced Live jsQR Verification ----
  useEffect(() => {
    const canvas = stageCanvasRef.current
    if (!canvas) return
    const px = 1200
    const myRunId = ++verifyRunIdRef.current

    if (mode === 'dual') {
      const pair = dualResult.pair
      if (!pair) return
      const renderOpts = {
        axis: splitAxis,
        splitRatio: splitRatio / 100,
        previewBias: activeDualBias / 100,
        fgColor,
        bgColor,
      }
      renderDualQrToCanvas(canvas, pair, px, renderOpts)

      const timer = window.setTimeout(async () => {
        if (myRunId !== verifyRunIdRef.current) return
        setDualVerify((prev) => ({ ...prev, checking: true }))
        try {
          const res = await verifyDualQrWithJsQr(pair, {
            ...renderOpts,
            previewBias: 0,
          })
          if (myRunId !== verifyRunIdRef.current) return
          setDualVerify({
            checking: false,
            left: res.leftDecoded,
            right: res.rightDecoded,
          })
        } catch {
          if (myRunId === verifyRunIdRef.current) {
            setDualVerify({ checking: false, left: null, right: null })
          }
        }
      }, 150)
      return () => window.clearTimeout(timer)
    }

    if (mode === 'doodle' || mode === 'riddle') {
      const art = activeArt
      if (!art) {
        // Clear any stale QR from a previously active mode while the worker computes
        canvas.width = px
        canvas.height = px
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = bgColor
          ctx.fillRect(0, 0, px, px)
        }
        return
      }

      const shouldAnimate =
        lastAnimatedArtRef.current.art !== art ||
        lastAnimatedArtRef.current.replay !== doodleReplayNonce
      lastAnimatedArtRef.current = { art, replay: doodleReplayNonce }

      let cancelAnim: (() => void) | null = null
      let verifyTarget: HTMLCanvasElement = canvas

      if (shouldAnimate) {
        const anim = playDoodleDrawAnimation(art, canvas, px, fgColor, bgColor, {
          introSeconds: 0,
          drawSeconds: 1.6,
          textColor,
        })
        cancelAnim = anim.cancel
        verifyTarget = anim.finishedCanvas
      } else {
        renderDoodleQrArtToCanvas(canvas, art, px, fgColor, bgColor, textColor)
      }

      const timer = window.setTimeout(async () => {
        if (myRunId !== verifyRunIdRef.current) return
        setSingleVerify((prev) => ({ ...prev, checking: true }))
        try {
          const decoded = await verifyCanvasWithJsQr(verifyTarget)
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded })
          }
        } catch {
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded: null })
          }
        }
      }, 90)
      return () => {
        cancelAnim?.()
        window.clearTimeout(timer)
      }
    }

    if (mode === 'xray') {
      const layout = xrayLayoutResult.layout
      if (!layout || !xrayOcclusion) return
      renderEccXrayToCanvas(canvas, layout, px, {
        showXray,
        highlightBlock,
        fgColor,
        bgColor,
        occludedGrid: xrayOcclusion.grid,
        report: xrayOcclusion.report,
        logoRect: clampedLogoBox,
        logoImage: logoImgEl,
      })

      const timer = window.setTimeout(async () => {
        if (myRunId !== verifyRunIdRef.current) return
        setSingleVerify((prev) => ({ ...prev, checking: true }))
        try {
          const verifyCanvas = document.createElement('canvas')
          renderEccXrayToCanvas(verifyCanvas, layout, 560, {
            showXray: false,
            highlightBlock: null,
            fgColor,
            bgColor,
            occludedGrid: xrayOcclusion.grid,
            report: xrayOcclusion.report,
            logoRect: clampedLogoBox,
            logoImage: logoImgEl,
          })
          const decoded = await verifyCanvasWithJsQr(verifyCanvas)
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded })
          }
        } catch {
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded: null })
          }
        }
      }, 140)
      return () => window.clearTimeout(timer)
    }

    if (mode === 'padding') {
      const layout = paddingLayoutResult.layout
      if (!layout || !paddingArtModel) return
      renderPaddingArtToCanvas(canvas, layout, paddingArtModel, px, {
        fgColor,
        bgColor,
        showPaddingHighlight,
        flashedCells: flashedEcCells,
      })

      const timer = window.setTimeout(async () => {
        if (myRunId !== verifyRunIdRef.current) return
        setSingleVerify((prev) => ({ ...prev, checking: true }))
        try {
          const verifyCanvas = document.createElement('canvas')
          renderPaddingArtToCanvas(verifyCanvas, layout, paddingArtModel, 560, {
            fgColor,
            bgColor,
            showPaddingHighlight: false,
          })
          const decoded = await verifyCanvasWithJsQr(verifyCanvas)
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded })
          }
        } catch {
          if (myRunId === verifyRunIdRef.current) {
            setSingleVerify({ checking: false, decoded: null })
          }
        }
      }, 130)
      return () => window.clearTimeout(timer)
    }
  }, [
    mode,
    fgColor,
    bgColor,
    textColor,
    dualResult.pair,
    splitAxis,
    splitRatio,
    activeDualBias,
    activeArt,
    doodleReplayNonce,
    xrayLayoutResult.layout,
    xrayOcclusion,
    showXray,
    highlightBlock,
    clampedLogoBox,
    logoImgEl,
    paddingLayoutResult.layout,
    paddingArtModel,
    showPaddingHighlight,
    flashedEcCells,
  ])

  // ---- Coordinate Mapping & Direct Stage Manipulation ----
  const getQrCellFromPointer = (
    e: ReactPointerEvent<HTMLCanvasElement>,
    matrixSize: number,
    quiet = 1.25,
  ): { row: number; col: number } | null => {
    const canvas = stageCanvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const total = matrixSize + quiet * 2
    const gx = ((e.clientX - rect.left) / rect.width) * total - quiet
    const gy = ((e.clientY - rect.top) / rect.height) * total - quiet
    const col = Math.floor(gx)
    const row = Math.floor(gy)
    if (row < 0 || row >= matrixSize || col < 0 || col >= matrixSize) return null
    return { row, col }
  }

  const updateDualTiltFromPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    setLockedBias(null)
    setHoverTilt({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
      active: true,
    })
  }

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (mode === 'dual') {
      e.currentTarget.setPointerCapture(e.pointerId)
      drawingRef.current = true
      updateDualTiltFromPointer(e)
      return
    }

    if (mode === 'xray' && xrayLayoutResult.layout) {
      const layout = xrayLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (!pos) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drawingRef.current = true

      if (xrayTool === 'logo') {
        const size = clampedLogoBox?.size ?? 9
        const nextRow = Math.max(
          0,
          Math.min(layout.size - size, pos.row - Math.floor(size / 2)),
        )
        const nextCol = Math.max(
          0,
          Math.min(layout.size - size, pos.col - Math.floor(size / 2)),
        )
        setLogoBox({ row: nextRow, col: nextCol, size })
      } else {
        const idx = pos.row * layout.size + pos.col
        const shouldAdd = !manualOcclusion.has(idx)
        xrayBrushValueRef.current = shouldAdd
        setManualOcclusion((prev) => {
          const next = new Set(prev)
          if (shouldAdd) next.add(idx)
          else next.delete(idx)
          return next
        })
      }
      return
    }

    if (mode === 'padding' && paddingLayoutResult.layout) {
      const layout = paddingLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (!pos) return
      const idx = pos.row * layout.size + pos.col
      e.currentTarget.setPointerCapture(e.pointerId)
      drawingRef.current = true
      if (layout.cells[idx]?.isEditablePadding) {
        const val: 0 | 1 = paddingPaintMode === 'dark' ? 1 : 0
        setPaddingOverrides((prev) => {
          const next = new Map(prev)
          next.set(idx, val)
          return next
        })
      }
    }
  }

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (mode === 'dual') {
      if (e.pointerType === 'mouse' || drawingRef.current) {
        updateDualTiltFromPointer(e)
      }
      return
    }

    if (mode === 'xray' && xrayLayoutResult.layout) {
      const layout = xrayLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (pos) {
        const cell = layout.cells[pos.row * layout.size + pos.col]
        if (cell) {
          setHoveredCell({
            row: cell.row,
            col: cell.col,
            reserved: cell.reserved,
            blockIndex: cell.blockIndex,
            codewordInBlock: cell.codewordInBlock,
            isEc: cell.isEcCodeword,
            isPadding: cell.isPadding,
          })
        }
      } else {
        setHoveredCell(null)
      }
    }

    if (!drawingRef.current) return

    if (mode === 'xray' && xrayLayoutResult.layout) {
      const layout = xrayLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (!pos) return
      if (xrayTool === 'logo') {
        const size = clampedLogoBox?.size ?? 9
        const nextRow = Math.max(
          0,
          Math.min(layout.size - size, pos.row - Math.floor(size / 2)),
        )
        const nextCol = Math.max(
          0,
          Math.min(layout.size - size, pos.col - Math.floor(size / 2)),
        )
        setLogoBox({ row: nextRow, col: nextCol, size })
      } else {
        const idx = pos.row * layout.size + pos.col
        const shouldAdd = xrayBrushValueRef.current
        setManualOcclusion((prev) => {
          if (shouldAdd && prev.has(idx)) return prev
          if (!shouldAdd && !prev.has(idx)) return prev
          const next = new Set(prev)
          if (shouldAdd) next.add(idx)
          else next.delete(idx)
          return next
        })
      }
      return
    }

    if (mode === 'padding' && paddingLayoutResult.layout) {
      const layout = paddingLayoutResult.layout
      const pos = getQrCellFromPointer(e, layout.size)
      if (!pos) return
      const idx = pos.row * layout.size + pos.col
      if (layout.cells[idx]?.isEditablePadding) {
        const val: 0 | 1 = paddingPaintMode === 'dark' ? 1 : 0
        setPaddingOverrides((prev) => {
          if (prev.get(idx) === val) return prev
          const next = new Map(prev)
          next.set(idx, val)
          return next
        })
      }
    }
  }

  const endStagePointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (mode === 'dual' && e.pointerType !== 'mouse') {
      setHoverTilt({ x: 0, y: 0, active: false })
    }
  }

  // ---- Export Helpers ----
  const buildExportCanvas = (): HTMLCanvasElement | null => {
    const out = document.createElement('canvas')
    const exportPx = 1600

    if (mode === 'dual' && dualResult.pair) {
      renderDualQrToCanvas(out, dualResult.pair, exportPx, {
        axis: splitAxis,
        splitRatio: splitRatio / 100,
        previewBias: 0,
        fgColor,
        bgColor,
      })
      return out
    }

    if (isArtMode && activeArt) {
      renderDoodleQrArtToCanvas(out, activeArt, exportPx, fgColor, bgColor, textColor)
      return out
    }

    if (mode === 'xray' && xrayLayoutResult.layout && xrayOcclusion) {
      renderEccXrayToCanvas(out, xrayLayoutResult.layout, exportPx, {
        showXray: exportWithXray,
        highlightBlock: null,
        fgColor,
        bgColor,
        occludedGrid: xrayOcclusion.grid,
        report: xrayOcclusion.report,
        logoRect: clampedLogoBox,
        logoImage: logoImgEl,
      })
      return out
    }

    if (mode === 'padding' && paddingLayoutResult.layout && paddingArtModel) {
      renderPaddingArtToCanvas(out, paddingLayoutResult.layout, paddingArtModel, exportPx, {
        fgColor,
        bgColor,
        showPaddingHighlight: false,
      })
      return out
    }

    return null
  }

  const buildExportFilename = (ext: string): string =>
    isArtMode ? `cursed-qr-${mode}-${activeArtSeed}.${ext}` : `cursed-qr-${mode}.${ext}`

  const handleDownloadPng = async () => {
    const out = buildExportCanvas()
    if (!out) return
    const blob = await canvasToBlob(out, 'image/png', 1)
    downloadBlob(blob, buildExportFilename('png'), { brand: true })
  }

  const handleCopyPng = async () => {
    const out = buildExportCanvas()
    if (!out) return
    try {
      const blobPromise = canvasToBlob(out, 'image/png', 1)
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blobPromise }),
        ])
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1600)
        return
      }
      const blob = await blobPromise
      downloadBlob(blob, buildExportFilename('png'), { brand: true })
    } catch {
      const blob = await canvasToBlob(out, 'image/png', 1)
      downloadBlob(blob, buildExportFilename('png'), { brand: true })
    }
  }

  const handleDownloadSvg = () => {
    if (mode === 'dual' && dualResult.pair) {
      const svg = buildDualQrSvg(dualResult.pair, {
        axis: splitAxis,
        splitRatio: splitRatio / 100,
        fgColor,
        bgColor,
      })
      downloadBlob(
        new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
        buildExportFilename('svg'),
        { brand: true },
      )
      return
    }
    if (isArtMode && activeArt) {
      const svg = buildDoodleQrSvg(activeArt, fgColor, bgColor, 1600, textColor)
      downloadBlob(
        new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
        buildExportFilename('svg'),
        { brand: true },
      )
      return
    }
    if (mode === 'padding' && paddingArtModel) {
      const svg = buildMatrixSvg(paddingArtModel, fgColor, bgColor)
      downloadBlob(
        new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
        buildExportFilename('svg'),
        { brand: true },
      )
    }
  }

  const handleDownloadVideo = async () => {
    const art = activeArt
    if (!isArtMode || !art || videoExport.busy) return
    const runId = ++videoRunIdRef.current
    setVideoExport({ busy: true, progress: 0, error: null })
    try {
      const res = await exportDoodleDrawVideo({
        art,
        fgColor,
        bgColor,
        textColor,
        side: 1080,
        fps: 30,
        introSeconds: 0.35,
        drawSeconds: 5.5,
        holdSeconds: 0,
        onProgress: (ratio) => {
          if (runId !== videoRunIdRef.current) return
          setVideoExport((prev) => ({
            ...prev,
            progress: Math.min(99, Math.round(ratio * 100)),
          }))
        },
        isActive: () => runId === videoRunIdRef.current,
      })
      if (runId !== videoRunIdRef.current) return
      if (!res) {
        setVideoExport({ busy: false, progress: 0, error: copy.videoUnsupported })
        return
      }
      downloadBlob(res.blob, buildExportFilename(res.ext), { brand: true })
      setVideoExport({ busy: false, progress: 100, error: null })
    } catch {
      if (runId === videoRunIdRef.current) {
        setVideoExport({ busy: false, progress: 0, error: copy.videoUnsupported })
      }
    }
  }

  const handleLogoUpload = (file: File) => {
    if (!file.type.startsWith('image/')) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      if (logoUrlRef.current) URL.revokeObjectURL(logoUrlRef.current)
      logoUrlRef.current = url
      setLogoImgUrl(url)
      setLogoImgEl(img)
      if (!logoBox && xrayLayoutResult.layout) {
        const s = 9
        const mid = Math.floor((xrayLayoutResult.layout.size - s) / 2)
        setLogoBox({ row: mid, col: mid, size: s })
      }
    }
    img.onerror = () => URL.revokeObjectURL(url)
    img.src = url
  }

  const surgicalKillCount = xrayLayoutResult.layout
    ? (xrayLayoutResult.layout.blocks[0]?.maxCorrectable ?? 8) + 1
    : 9

  const editablePaddingCells = useMemo(() => {
    const layout = paddingLayoutResult.layout
    if (!layout) return 0
    let count = 0
    for (let i = 0; i < layout.cells.length; i++) {
      if (layout.cells[i].isEditablePadding) count++
    }
    return count
  }, [paddingLayoutResult.layout])

  // Stage health state drives viewfinder corner bracket colors & ambient alarm aura!
  const isSingleBusy = singleVerify.checking || isArtComputing

  const isStageDanger =
    Boolean(activeError) ||
    (mode === 'xray' &&
      Boolean(xrayOcclusion && !xrayOcclusion.report.allBlocksSafe)) ||
    (mode !== 'dual' && !isSingleBusy && singleVerify.decoded === null)

  const isStageHealthy =
    !activeError &&
    ((mode === 'dual' && Boolean(dualVerify.left && dualVerify.right)) ||
      (mode !== 'dual' && !isSingleBusy && Boolean(singleVerify.decoded)))

  // 3D Tilt transform for Dual-Scan physical card illusion
  const tiltTransform = useMemo(() => {
    if (mode !== 'dual') return undefined
    const biasFrac = activeDualBias / 100
    if (biasFrac === 0 && !hoverTilt.active) {
      return 'perspective(1100px) rotateX(0deg) rotateY(0deg)'
    }
    if (splitAxis === 'vertical') {
      const rotY = biasFrac * 15
      const rotX = hoverTilt.active ? -hoverTilt.y * 4 : 0
      return `perspective(1100px) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg)`
    }
    const rotX = -biasFrac * 15
    const rotY = hoverTilt.active ? hoverTilt.x * 4 : 0
    return `perspective(1100px) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg)`
  }, [mode, activeDualBias, hoverTilt, splitAxis])

  const activePhoneToast = useMemo(() => {
    if (mode !== 'dual') return null
    if (activeDualBias <= -25) {
      return { side: 'A' as const, text: leftPayload.trim() || copy.dualPlaceholderA }
    }
    if (activeDualBias >= 25) {
      return { side: 'B' as const, text: rightPayload.trim() || copy.dualPlaceholderB }
    }
    return null
  }, [mode, activeDualBias, leftPayload, rightPayload, copy.dualPlaceholderA, copy.dualPlaceholderB])

  const exhibitStamp =
    mode === 'dual'
      ? copy.exhibitDual
      : mode === 'doodle'
        ? copy.exhibitDoodle(doodleSeed)
        : mode === 'riddle'
          ? copy.exhibitRiddle(riddleSeed)
          : mode === 'xray'
            ? copy.exhibitXray
            : copy.exhibitPadding

  const supportsSvgExport =
    mode === 'dual' || mode === 'doodle' || mode === 'riddle' || mode === 'padding'

  const modeTabs: Array<{
    id: LabMode
    label: string
    icon: typeof SplitSquareHorizontal
    wide?: boolean
  }> = [
    { id: 'doodle', label: copy.modeDoodle, icon: Dices },
    { id: 'dual', label: copy.modeDual, icon: SplitSquareHorizontal },
    { id: 'xray', label: copy.modeXray, icon: ScanLine },
    { id: 'padding', label: copy.modePadding, icon: Grid2x2 },
    { id: 'riddle', label: copy.modeRiddle, icon: HelpCircle, wide: true },
  ]

  const textColorSwatchBar = (
    <CursedQrTextColorBar
      copy={copy}
      fgColor={fgColor}
      textColor={textColor}
      onChangeTextColor={setTextColor}
    />
  )

  const consoleTop = (
    <div className="space-y-3">
      {/* 2x2 Tactile Exhibit Mode Switcher */}
      <div
        role="tablist"
        className="grid grid-cols-2 gap-1.5"
      >
        {modeTabs.map((tab) => {
          const Icon = tab.icon
          const active = mode === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setMode(tab.id)
                setLockedBias(null)
                setHoverTilt({ x: 0, y: 0, active: false })
                if (tab.id === 'riddle') setPeekRiddleAnswer(false)
                syncLabStyleToUrl(tab.id)
              }}
              className={cn(
                'flex cursor-pointer items-center gap-2 border px-2.5 py-2 text-left text-xs font-bold transition-all',
                tab.wide && 'col-span-2',
                active
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                  : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]',
              )}
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* MODE-SPECIFIC INPUTS & QUICK SHOWCASE PRESETS */}
      <div className="space-y-2.5">
        {/* MODE 1: Stacked Magnetic Dual-Link Inputs + Story Presets */}
        {mode === 'dual' && (
          <>
            <div
              className="space-y-1.5 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="flex items-center gap-2 rounded-lg bg-[var(--pt-surface)] px-2 py-0.5">
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center bg-[var(--pt-accent)] pt-mono text-[0.75rem] font-black text-[var(--pt-accent-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.sideALabel}
                </span>
                <input
                  type="text"
                  value={leftPayload}
                  onChange={(e) => setLeftPayload(e.target.value)}
                  placeholder={copy.dualPlaceholderA}
                  aria-label="Left payload"
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {leftPayload && (
                  <button
                    type="button"
                    onClick={() => setLeftPayload('')}
                    aria-label="Clear A"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-lg bg-[var(--pt-surface)] px-2 py-0.5">
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center bg-[var(--pt-accent-2)] pt-mono text-[0.75rem] font-black text-white"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {copy.sideBLabel}
                </span>
                <input
                  type="text"
                  value={rightPayload}
                  onChange={(e) => setRightPayload(e.target.value)}
                  placeholder={copy.dualPlaceholderB}
                  aria-label="Right payload"
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {rightPayload && (
                  <button
                    type="button"
                    onClick={() => setRightPayload('')}
                    aria-label="Clear B"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface-alt)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setLeftPayload(rightPayload)
                    setRightPayload(leftPayload)
                  }}
                  title={copy.swapPayloads}
                  className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {copy.dualPresets.map((preset) => {
                const active =
                  leftPayload === preset.left && rightPayload === preset.right
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setLeftPayload(preset.left)
                      setRightPayload(preset.right)
                      setLockedBias(null)
                    }}
                    className={cn(
                      'cursor-pointer truncate border px-2.5 py-1.5 pt-mono text-xs font-semibold transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </>
        )}

        {/* MODE 2: URL + Direct Text-As-QR Input + Random Seed + 4 True Ink-IS-QR Styles */}
        {mode === 'doodle' && (
          <div className="space-y-2.5">
            <div className="space-y-1.5">
              <div
                className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                <input
                  type="text"
                  value={doodlePayload}
                  onChange={(e) => setDoodlePayload(e.target.value)}
                  placeholder={copy.payloadPlaceholder}
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {doodlePayload && (
                  <button
                    type="button"
                    onClick={() => setDoodlePayload('')}
                    aria-label="Clear URL"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div
                className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <Type className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <input
                  type="text"
                  value={overlayText}
                  onChange={(e) => setOverlayText(e.target.value)}
                  placeholder={copy.overlayTextPlaceholder}
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {overlayText && (
                  <button
                    type="button"
                    onClick={() => setOverlayText('')}
                    aria-label="Clear text"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="primary"
                className="flex-1 py-2.5"
                onClick={() => {
                  const next = randomSeed()
                  setDoodleSeed(next)
                  setDoodleSeedDraft(String(next))
                }}
              >
                <Dices className="h-4 w-4" />
                <span className="pt-mono">{copy.randomizeDoodle(doodleSeed)}</span>
              </ToolButton>

              <ToolButton
                variant="secondary"
                className="shrink-0 px-2.5 py-2.5"
                disabled={!activeArt || isArtComputing}
                title={copy.replayDraw}
                aria-label={copy.replayDraw}
                onClick={() => setDoodleReplayNonce((n) => n + 1)}
              >
                <Play className="h-4 w-4" />
              </ToolButton>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setOverlayText('')}
                className={cn(
                  'cursor-pointer border px-2 py-1 pt-mono text-xs font-semibold transition-colors',
                  overlayText.trim() === ''
                    ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                    : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                )}
                style={{ borderRadius: 'var(--pt-radius-pill)' }}
              >
                {copy.doodlePureChip}
              </button>
              {copy.doodleSampleChips.map((sample) => {
                const active = overlayText.trim() === sample
                return (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setOverlayText(sample)}
                    className={cn(
                      'cursor-pointer border px-2 py-1 pt-mono text-xs font-semibold transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {sample}
                  </button>
                )
              })}
            </div>

            {overlayText.trim().length > 0 && textColorSwatchBar}
          </div>
        )}

        {/* MODE 3: URL + 40C3 3-Act Narrative Theater Buttons */}
        {mode === 'xray' && (
          <div className="space-y-2.5">
            <div
              className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
              <input
                type="text"
                value={xrayPayload}
                onChange={(e) => setXrayPayload(e.target.value)}
                placeholder={copy.payloadPlaceholder}
                className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
              />
              {xrayPayload && (
                <button
                  type="button"
                  onClick={() => setXrayPayload('')}
                  aria-label="Clear URL"
                  className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <ToolButton
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => {
                  if (!xrayLayoutResult.layout) return
                  setLogoBox(null)
                  setShowXray(true)
                  const grid = buildSurgicalKillOcclusion(xrayLayoutResult.layout)
                  const s = new Set<number>()
                  for (let i = 0; i < grid.length; i++) if (grid[i]) s.add(i)
                  setManualOcclusion(s)
                }}
              >
                <Skull className="h-3.5 w-3.5 shrink-0 text-[var(--pt-danger)]" />
                <span className="truncate">{copy.surgicalKillBtn(surgicalKillCount)}</span>
              </ToolButton>

              <ToolButton
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => {
                  if (!xrayLayoutResult.layout) return
                  setLogoBox(null)
                  setShowXray(true)
                  const grid = buildSafeSpreadOcclusion(xrayLayoutResult.layout)
                  const s = new Set<number>()
                  for (let i = 0; i < grid.length; i++) if (grid[i]) s.add(i)
                  setManualOcclusion(s)
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--pt-success)]" />
                <span className="truncate">{copy.safeSpreadBtn(surgicalKillCount)}</span>
              </ToolButton>

              <ToolButton
                variant="primary"
                size="sm"
                className="col-span-2 w-full justify-center"
                onClick={() => {
                  if (!xrayLayoutResult.layout) return
                  setManualOcclusion(new Set())
                  const s = clampedLogoBox?.size ?? 9
                  const best = findSafestLogoPosition(xrayLayoutResult.layout, s)
                  setLogoBox({ row: best.row, col: best.col, size: s })
                  setXrayTool('logo')
                }}
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{copy.autoSafeLogoBtn}</span>
              </ToolButton>
            </div>
          </div>
        )}

        {/* MODE 4: URL + 2x2 Instant Zero-ECC Pixel Stamps */}
        {mode === 'padding' && (
          <div className="space-y-2.5">
            <div
              className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
              <input
                type="text"
                value={paddingPayload}
                onChange={(e) => {
                  setPaddingPayload(e.target.value)
                  setPaddingOverrides(new Map())
                }}
                placeholder={copy.payloadPlaceholder}
                className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
              />
              {paddingPayload && (
                <button
                  type="button"
                  onClick={() => {
                    setPaddingPayload('')
                    setPaddingOverrides(new Map())
                  }}
                  aria-label="Clear URL"
                  className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'heart', label: copy.padPresetHeart },
                  { id: 'invader', label: copy.padPresetInvader },
                  { id: 'smile', label: copy.padPresetSmile },
                  { id: 'checker', label: copy.padPresetChecker },
                ] as const
              ).map((stamp) => (
                <button
                  key={stamp.id}
                  type="button"
                  disabled={editablePaddingCells === 0}
                  onClick={() => {
                    if (!paddingLayoutResult.layout) return
                    setPaddingOverrides(
                      buildPaddingStampOverrides(paddingLayoutResult.layout, stamp.id),
                    )
                  }}
                  className="cursor-pointer border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 pt-mono text-xs font-semibold text-[var(--pt-ink-soft)] transition-colors hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)] disabled:opacity-40"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <Sparkles className="mr-1 inline h-3 w-3 text-[var(--pt-accent)]" />
                  {stamp.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MODE 5: Riddle QR (Riddle handwritten in QR -> Answer revealed on scan) */}
        {mode === 'riddle' && (
          <div className="space-y-2.5">
            <div className="space-y-1.5">
              <div
                className="flex items-start gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <HelpCircle className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <textarea
                  rows={2}
                  value={riddleQuestion}
                  onChange={(e) => setRiddleQuestion(e.target.value)}
                  placeholder={defaultRiddlePreset.riddle}
                  aria-label={copy.riddleQuestionPlaceholder}
                  className="w-full min-w-0 resize-none bg-transparent pt-mono text-xs leading-relaxed text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                {riddleQuestion && (
                  <button
                    type="button"
                    onClick={() => setRiddleQuestion('')}
                    aria-label="Clear riddle"
                    className="mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div
                className="flex items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--pt-ink-muted)]" />
                <input
                  type={hideRiddleAnswer ? 'password' : 'text'}
                  value={riddleAnswer}
                  onChange={(e) => setRiddleAnswer(e.target.value)}
                  placeholder={
                    hideRiddleAnswer ? '••••••••' : defaultRiddlePreset.answer
                  }
                  aria-label={copy.riddleAnswerPlaceholder}
                  className="w-full min-w-0 bg-transparent py-1.5 pt-mono text-xs text-[var(--pt-ink)] outline-none placeholder:text-[var(--pt-ink-muted)]"
                />
                <button
                  type="button"
                  onClick={() => setHideRiddleAnswer((v) => !v)}
                  title={hideRiddleAnswer ? copy.riddleShowAnswer : copy.riddleHideAnswer}
                  aria-label={hideRiddleAnswer ? copy.riddleShowAnswer : copy.riddleHideAnswer}
                  className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                >
                  {hideRiddleAnswer ? (
                    <EyeOff className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
                {riddleAnswer && (
                  <button
                    type="button"
                    onClick={() => setRiddleAnswer('')}
                    aria-label="Clear answer"
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--pt-ink-muted)] transition-colors hover:bg-[var(--pt-surface)] hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {textColorSwatchBar}

            <div className="flex items-center gap-1.5">
              <ToolButton
                variant="primary"
                className="flex-1 py-2.5"
                onClick={() => {
                  const total = copy.riddlePresets.length
                  const curIdx = riddlePresetIdx % total
                  const nextIdx =
                    total > 1
                      ? (curIdx + 1 + Math.floor(Math.random() * (total - 1))) % total
                      : 0
                  const picked = copy.riddlePresets[nextIdx]
                  const nextSeed = randomSeed()
                  setRiddlePresetIdx(nextIdx)
                  setRiddleQuestion(picked.riddle)
                  setRiddleAnswer(picked.answer)
                  setRiddleSeed(nextSeed)
                  setRiddleSeedDraft(String(nextSeed))
                  setPeekRiddleAnswer(false)
                }}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="pt-mono">{copy.riddleNextBtn}</span>
              </ToolButton>

              <ToolButton
                variant="secondary"
                className="shrink-0 px-2.5 py-2.5"
                title={copy.riddleShuffleStyleBtn(riddleSeed)}
                aria-label={copy.riddleShuffleStyleBtn(riddleSeed)}
                onClick={() => {
                  const next = randomSeed()
                  setRiddleSeed(next)
                  setRiddleSeedDraft(String(next))
                }}
              >
                <Dices className="h-4 w-4" />
              </ToolButton>

              <ToolButton
                variant="secondary"
                className="shrink-0 px-2.5 py-2.5"
                disabled={!activeArt || isArtComputing}
                title={copy.replayDraw}
                aria-label={copy.replayDraw}
                onClick={() => setDoodleReplayNonce((n) => n + 1)}
              >
                <Play className="h-4 w-4" />
              </ToolButton>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {copy.riddlePresets.slice(0, 4).map((preset, idx) => {
                const active =
                  effectiveRiddleQuestion === preset.riddle &&
                  effectiveRiddleAnswer === preset.answer
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setRiddlePresetIdx(idx)
                      setRiddleQuestion(preset.riddle)
                      setRiddleAnswer(preset.answer)
                      setPeekRiddleAnswer(false)
                      setRiddleInstantNonce((n) => n + 1)
                    }}
                    className={cn(
                      'cursor-pointer truncate border px-2.5 py-1.5 pt-mono text-xs font-semibold transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="relative mx-auto max-w-[1100px] overflow-x-clip py-1">
      {/* Hidden Logo File Input */}
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleLogoUpload(f)
          e.target.value = ''
        }}
      />

      <div
        className={
          filmMode
            ? 'mx-auto max-w-[740px]'
            : 'grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_352px] 2xl:grid-cols-[minmax(0,1fr)_368px]'
        }
      >
        {/* ==================== LEFT: GIANT OPTICAL BENCH VIEWFINDER ==================== */}
        <CursedQrViewfinder
          mode={mode}
          isArtMode={isArtMode}
          filmMode={filmMode}
          onToggleFilmMode={() => setFilmMode((v) => !v)}
          copy={copy}
          exhibitStamp={exhibitStamp}
          isStageDanger={isStageDanger}
          isStageHealthy={isStageHealthy}
          isSingleBusy={isSingleBusy}
          activeDualBias={activeDualBias}
          dualVerify={dualVerify}
          dualMeta={
            dualResult.pair
              ? {
                  matchPercent: dualResult.pair.matchPercent,
                  maskPattern: dualResult.pair.maskPattern,
                }
              : null
          }
          singleVerifyDecoded={singleVerify.decoded}
          xraySummary={xrayOcclusion?.report ?? null}
          activePhoneToast={activePhoneToast}
          lastRecalcCount={lastRecalcCount}
          hasFlashedEcCells={Boolean(flashedEcCells)}
          editablePaddingCells={editablePaddingCells}
          activeError={activeError}
          tiltTransform={tiltTransform}
          stageCanvasRef={stageCanvasRef}
          xrayTool={xrayTool}
          hasActiveArt={Boolean(activeArt)}
          isArtComputing={isArtComputing}
          hoveredCell={hoveredCell}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={endStagePointer}
          onPointerLeave={() => {
            setHoveredCell(null)
            if (mode === 'dual') {
              setHoverTilt({ x: 0, y: 0, active: false })
            }
          }}
        />

        {/* ==================== RIGHT: TACTILE HARDWARE CONSOLE ==================== */}
        {!filmMode && (
          <aside className="mx-auto w-full max-w-[560px] min-w-0 xl:sticky xl:top-4 xl:mx-0 xl:max-w-none">
            <div
              className="space-y-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[0_14px_38px_rgba(0,0,0,0.08)] sm:p-4"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {consoleTop}

              {/* Mode-Specific Direct Control Deck */}
              {mode !== 'doodle' && (
              <div className="border-t border-[var(--pt-border-subtle)] pt-3">
                {/* MODE 1: Tilt Lock + Axis Toggle */}
                {mode === 'dual' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div
                        className="inline-flex items-center gap-0.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-0.5"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {[
                          { label: copy.tiltLeft, val: -100 },
                          { label: copy.tiltDual, val: 0 },
                          { label: copy.tiltRight, val: 100 },
                        ].map((btn) => {
                          const active =
                            (btn.val === 0 && activeDualBias === 0) ||
                            (btn.val < 0 && activeDualBias <= -50) ||
                            (btn.val > 0 && activeDualBias >= 50)
                          return (
                            <button
                              key={btn.val}
                              type="button"
                              onClick={() =>
                                setLockedBias(btn.val === 0 ? null : btn.val)
                              }
                              className={cn(
                                'cursor-pointer px-2.5 py-1 pt-mono text-xs font-bold transition-colors',
                                active
                                  ? btn.val > 0
                                    ? 'bg-[var(--pt-accent-2)] text-white'
                                    : 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                                  : 'text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                              )}
                              style={{ borderRadius: 'var(--pt-radius-pill)' }}
                            >
                              {btn.label}
                            </button>
                          )
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSplitAxis((a) =>
                            a === 'vertical' ? 'horizontal' : 'vertical',
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-ink)]"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {splitAxis === 'vertical' ? (
                          <ArrowLeftRight className="h-3 w-3 text-[var(--pt-accent)]" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-[var(--pt-accent)]" />
                        )}
                        <span>
                          {splitAxis === 'vertical'
                            ? copy.axisVertical
                            : copy.axisHorizontal}
                        </span>
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                      {copy.dualFilmTip}
                    </p>
                  </div>
                )}

                {/* MODE 3: 2-Column RS Block Battery Grid + Tools */}
                {mode === 'xray' && xrayOcclusion && (
                  <div className="space-y-2.5">
                    <div className="grid max-h-[168px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                      {xrayOcclusion.report.blocks.map((b) => {
                        const pct = Math.min(100, Math.round(b.ratio * 100))
                        return (
                          <button
                            key={b.blockIndex}
                            type="button"
                            onMouseEnter={() => setHighlightBlock(b.blockIndex)}
                            onMouseLeave={() => setHighlightBlock(null)}
                            onClick={() =>
                              setHighlightBlock((cur) =>
                                cur === b.blockIndex ? null : b.blockIndex,
                              )
                            }
                            className={cn(
                              'flex cursor-pointer flex-col gap-1 border px-2 py-1.5 text-left transition-all',
                              b.status === 'broken'
                                ? 'border-[var(--pt-danger)] bg-[var(--pt-danger)]/12'
                                : b.status === 'warning'
                                  ? 'border-amber-500/70 bg-amber-500/10'
                                  : highlightBlock === b.blockIndex
                                    ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
                                    : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]',
                            )}
                            style={{ borderRadius: 'var(--pt-radius-input)' }}
                          >
                            <div className="flex items-center justify-between gap-2 pt-mono text-[0.75rem] font-bold">
                              <span className="text-[var(--pt-ink)]">B{b.blockIndex}</span>
                              <span
                                className={cn(
                                  b.status === 'broken'
                                    ? 'text-[var(--pt-danger)]'
                                    : b.status === 'warning'
                                      ? 'text-amber-500'
                                      : 'text-[var(--pt-success)]',
                                )}
                              >
                                {b.damagedCodewords}/{b.maxCorrectable}
                              </span>
                            </div>
                            <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--pt-surface)]">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-[width] duration-150',
                                  b.status === 'broken'
                                    ? 'bg-[var(--pt-danger)]'
                                    : b.status === 'warning'
                                      ? 'bg-amber-500'
                                      : 'bg-[var(--pt-success)]',
                                )}
                                style={{ width: `${Math.max(4, pct)}%` }}
                              />
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        <ToolButton
                          variant={xrayTool === 'logo' ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => {
                            setXrayTool('logo')
                            if (!logoBox && xrayLayoutResult.layout) {
                              const s = 9
                              const mid = Math.floor((xrayLayoutResult.layout.size - s) / 2)
                              setLogoBox({ row: mid, col: mid, size: s })
                            }
                          }}
                        >
                          <Move className="h-3.5 w-3.5" />
                          <span>{copy.xrayToolLogo}</span>
                        </ToolButton>

                        <ToolButton
                          variant={xrayTool === 'brush' ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => setXrayTool('brush')}
                        >
                          <Brush className="h-3.5 w-3.5" />
                          <span>{copy.xrayToolBrush}</span>
                        </ToolButton>
                      </div>

                      <div className="flex items-center gap-1">
                        <ToolButton
                          variant={showXray ? 'secondary' : 'ghost'}
                          size="sm"
                          onClick={() => setShowXray((v) => !v)}
                        >
                          <Eye className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                          <span>{copy.xrayToggleShort}</span>
                        </ToolButton>

                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setManualOcclusion(new Set())
                            setLogoBox(null)
                          }}
                          aria-label={copy.xrayResetBtn}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </ToolButton>
                      </div>
                    </div>
                  </div>
                )}

                {/* MODE 4: Pixel Paint Controls + Live Stats */}
                {mode === 'padding' && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <ToolButton
                        variant={paddingPaintMode === 'dark' ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setPaddingPaintMode('dark')}
                      >
                        <Brush className="h-3.5 w-3.5" />
                        <span>{copy.padPaintDark}</span>
                      </ToolButton>

                      <ToolButton
                        variant={paddingPaintMode === 'light' ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => setPaddingPaintMode('light')}
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        <span>{copy.padPaintLight}</span>
                      </ToolButton>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowPaddingHighlight((v) => !v)}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 pt-mono text-xs font-bold',
                          showPaddingHighlight
                            ? 'text-[var(--pt-success)]'
                            : 'text-[var(--pt-ink-muted)]',
                        )}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>{copy.padStatsPill(editablePaddingCells)}</span>
                      </button>

                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setPaddingOverrides(new Map())}
                        aria-label={copy.padClear}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>
                )}

                {/* MODE 5: Spoiler-Shielded Scanned Answer Peek */}
                {mode === 'riddle' && (
                  <div
                    className="flex items-center justify-between gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="min-w-0 flex-1">
                      {peekRiddleAnswer ? (
                        <p className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
                          {singleVerify.decoded ?? effectiveRiddleAnswer}
                        </p>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 pt-mono text-xs font-semibold text-[var(--pt-ink-muted)]">
                          <ScanLine className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                          <span>{copy.riddleSpoilerTag}</span>
                        </span>
                      )}
                    </div>
                    <ToolButton
                      variant={peekRiddleAnswer ? 'ghost' : 'secondary'}
                      size="sm"
                      className="shrink-0"
                      onClick={() => setPeekRiddleAnswer((v) => !v)}
                    >
                      {peekRiddleAnswer ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>{copy.riddleHidePeekBtn}</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                          <span>{copy.riddlePeekBtn}</span>
                        </>
                      )}
                    </ToolButton>
                  </div>
                )}
              </div>
              )}

              {/* Export + Tune Action Bar */}
              <div className="space-y-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    variant="primary"
                    size="sm"
                    disabled={Boolean(activeError) || (isArtMode && !activeArt)}
                    onClick={() => void handleDownloadPng()}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.downloadPng}</span>
                  </ToolButton>

                  {supportsSvgExport && (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={Boolean(activeError) || (isArtMode && !activeArt)}
                      onClick={handleDownloadSvg}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{copy.downloadSvg}</span>
                    </ToolButton>
                  )}

                  {isArtMode && (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={
                        Boolean(activeError) || !activeArt || videoExport.busy
                      }
                      onClick={() => void handleDownloadVideo()}
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>
                        {videoExport.busy
                          ? `${videoExport.progress}%`
                          : copy.downloadVideo}
                      </span>
                    </ToolButton>
                  )}

                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={Boolean(activeError) || (isArtMode && !activeArt)}
                    onClick={() => void handleCopyPng()}
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copied ? copy.copied : copy.copyPng}</span>
                  </ToolButton>

                  <ShareToXButton
                    toolId="cursed-qr-code"
                    pathQuery={`?s=${mode}`}
                    disabled={Boolean(activeError) || (isArtMode && !activeArt)}
                    getImageBlob={() => {
                      const out = buildExportCanvas()
                      return out ? canvasToBlob(out, 'image/png', 1) : null
                    }}
                  />
                </div>

                <ToolButton
                  variant={tuneOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setTuneOpen((v) => !v)}
                  aria-expanded={tuneOpen}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{copy.tuneBtn}</span>
                </ToolButton>
              </div>
              {isArtMode && videoExport.error && (
                <p className="text-xs text-[var(--pt-danger)]">
                  {videoExport.error}
                </p>
              )}
              </div>

              {/* Collapsible Compact Tune Tray inside Console */}
              {tuneOpen && (
                <CursedQrTuneTray
                  mode={mode}
                  isArtMode={isArtMode}
                  copy={copy}
                  ecLevel={
                    mode === 'dual' ? dualEc : mode === 'xray' ? xrayEc : paddingEc
                  }
                  onChangeEcLevel={(v) => {
                    if (mode === 'dual') setDualEc(v)
                    else if (mode === 'xray') setXrayEc(v)
                    else {
                      setPaddingEc(v)
                      setPaddingOverrides(new Map())
                    }
                  }}
                  splitRatio={splitRatio}
                  onChangeSplitRatio={setSplitRatio}
                  seedDraft={mode === 'riddle' ? riddleSeedDraft : doodleSeedDraft}
                  onChangeSeedDraft={(raw) => {
                    const trimmed = raw.trim()
                    if (mode === 'riddle') {
                      setRiddleSeedDraft(raw)
                      if (trimmed !== '') {
                        const n = Number(trimmed)
                        if (Number.isFinite(n)) setRiddleSeed(Math.trunc(n))
                      }
                    } else {
                      setDoodleSeedDraft(raw)
                      if (trimmed !== '') {
                        const n = Number(trimmed)
                        if (Number.isFinite(n)) setDoodleSeed(Math.trunc(n))
                      }
                    }
                  }}
                  onBlurSeedDraft={() => {
                    if (mode === 'riddle') setRiddleSeedDraft(String(riddleSeed))
                    else setDoodleSeedDraft(String(doodleSeed))
                  }}
                  xrayLogoSize={clampedLogoBox?.size ?? 9}
                  xrayMaxLogoSize={Math.max(
                    5,
                    (xrayLayoutResult.layout?.size ?? 33) - 16,
                  )}
                  onChangeXrayLogoSize={(s) =>
                    setLogoBox((prev) =>
                      prev ? { ...prev, size: s } : { row: 10, col: 10, size: s },
                    )
                  }
                  hasLogoImage={Boolean(logoImgEl)}
                  onTriggerLogoUpload={() => logoInputRef.current?.click()}
                  onClearLogoImage={() => {
                    if (logoUrlRef.current) URL.revokeObjectURL(logoUrlRef.current)
                    logoUrlRef.current = null
                    setLogoImgUrl(null)
                    setLogoImgEl(null)
                  }}
                  exportWithXray={exportWithXray}
                  onChangeExportWithXray={setExportWithXray}
                  paddingMinVersion={paddingMinVersion}
                  onChangePaddingMinVersion={(ver) => {
                    setPaddingMinVersion(ver)
                    setPaddingOverrides(new Map())
                  }}
                  fgColor={fgColor}
                  bgColor={bgColor}
                  onChangeFgColor={setFgColor}
                  onChangeBgColor={setBgColor}
                />
              )}

              {/* Slim Console Footer: Regular QR Studio */}
              <div className="flex items-center justify-end border-t border-[var(--pt-border-subtle)] pt-2.5 text-xs text-[var(--pt-ink-muted)]">
                <Link
                  to="/tools/$toolId"
                  params={{ toolId: 'qr-code' }}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--pt-ink-soft)] transition-colors hover:text-[var(--pt-accent)]"
                >
                  <QrCode className="h-3 w-3" />
                  <span>{copy.regularQrLink}</span>
                </Link>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
