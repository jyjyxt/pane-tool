import { Loader2, Upload } from 'lucide-react'
import {
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
} from 'react'
import {
  CONVERTER_FORMAT_META,
  type ConverterOutputFormat,
} from './imageConverterEngine'
import {
  type RadiusFn,
  Spring,
  TAU,
  bell,
  blobPath,
  clamp,
  fisheyeAngle,
  mix,
  polarToXY,
  ringSectorPath,
  wrapAngle,
} from './volvelleDialGeometry'

// Geometry constants in centered SVG coordinate space [-REACH, REACH]
const REACH = 230
const HUB = 84
const GAP = 7
const RING = 74
const SWELL = 18
const CORNER = 14
const FISH = 0.62
const GRIP = 0.14 // ~8° angular hysteresis to prevent border jitter
const HUB_HIT_RADIUS = HUB * 0.95
const PROGRESS_RADIUS = 212
const PROGRESS_CIRCUMFERENCE = TAU * PROGRESS_RADIUS

const SVG_NS = 'http://www.w3.org/2000/svg'

function createSvgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  parent: Element,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v))
  }
  parent.append(node)
  return node
}

/**
 * Directional color wash across an angular sector:
 * enters from the side the pointer arrived from and drains out the exit side.
 */
class SectorWash {
  lo = new Spring(0.5)
  hi = new Spring(0.5)

  constructor(
    readonly base: SVGPathElement,
    readonly tint: SVGPathElement,
    readonly clip: SVGPathElement,
    private readonly clipRef: string,
  ) {}

  in(dir: number, instant = false): void {
    if (instant) {
      this.lo.set(0)
      this.hi.set(1)
      return
    }
    if (this.hi.x - this.lo.x < 0.02) {
      const from = dir > 0 ? 0 : dir < 0 ? 1 : 0.5
      this.lo.set(from)
      this.hi.set(from)
    }
    this.lo.to(0, 0.24, 0.96)
    this.hi.to(1, 0.24, 0.96)
  }

  out(dir: number, instant = false): void {
    const target = dir > 0 ? 1 : dir < 0 ? 0 : 0.5
    if (instant) {
      this.lo.set(target)
      this.hi.set(target)
      return
    }
    this.lo.to(target, 0.24, 0.96)
    this.hi.to(target, 0.24, 0.96)
  }

  coversCenter(): boolean {
    return this.hi.x - this.lo.x > 0.01 && this.lo.x <= 0.5 && this.hi.x >= 0.5
  }

  paint(
    a0: number,
    a1: number,
    inner: RadiusFn,
    outer: RadiusFn,
    isCommittedActive: boolean,
  ): void {
    const d = ringSectorPath(a0, a1, inner, outer, GAP, CORNER)
    const lo = clamp(this.lo.x)
    const hi = clamp(this.hi.x)
    const none = !d || hi - lo < 0.01
    const full = !none && lo < 0.004 && hi > 0.996

    this.base.setAttribute('d', full ? '' : d)
    if (isCommittedActive && !full) {
      this.base.setAttribute('data-committed', 'true')
    } else {
      this.base.removeAttribute('data-committed')
    }

    this.clip.setAttribute('d', none || full ? '' : d)
    this.tint.setAttribute(
      'd',
      none
        ? ''
        : full
          ? d
          : ringSectorPath(
              mix(a0, a1, lo) - 1e-3,
              mix(a0, a1, hi) + 1e-3,
              (a) => inner(a) - 2,
              (a) => outer(a) + 2,
              0,
              0,
            ),
    )

    if (full) {
      this.tint.removeAttribute('clip-path')
    } else {
      this.tint.setAttribute('clip-path', this.clipRef)
    }
  }
}

interface SectorNode {
  fmt: ConverterOutputFormat
  wash: SectorWash
  lit: Spring
  labelGroup: SVGGElement
  titleText: SVGTextElement
  tagText: SVGTextElement
  wasmDot: SVGCircleElement | null
}

export interface VolvelleFormatWheelProps {
  formats: readonly ConverterOutputFormat[]
  activeFormat: ConverterOutputFormat
  hoveredFormat: ConverterOutputFormat | null
  formatTags: Readonly<Record<ConverterOutputFormat, string>>
  needsWasmBadge: (fmt: ConverterOutputFormat) => boolean
  wasmReady: boolean
  isDragOverStage: boolean
  hoveringShowdown: boolean
  converting: boolean
  convertProgressPct: number
  centerPrompt: string
  focusedFormatLabel: string
  ariaLabel: string
  onSelectFormat: (fmt: ConverterOutputFormat) => void
  onHoverFormatChange: (fmt: ConverterOutputFormat | null) => void
  onClickCenter: () => void
  onWheelDragOver: (
    e: ReactDragEvent,
    targetFormat: ConverterOutputFormat | null,
  ) => void
  onWheelDragLeave: (e: ReactDragEvent) => void
  onWheelDrop: (
    e: ReactDragEvent,
    targetFormat: ConverterOutputFormat | null,
  ) => void
  onPlaySound?: (kind: 'tick' | 'lock') => void
}

export function VolvelleFormatWheel(props: VolvelleFormatWheelProps) {
  const {
    formats,
    activeFormat,
    hoveredFormat,
    formatTags,
    needsWasmBadge,
    wasmReady,
    isDragOverStage,
    hoveringShowdown,
    converting,
    convertProgressPct,
    centerPrompt,
    focusedFormatLabel,
    ariaLabel,
    onSelectFormat,
    onHoverFormatChange,
    onClickCenter,
    onWheelDragOver,
    onWheelDragLeave,
    onWheelDrop,
    onPlaySound,
  } = props

  const rawId = useId()
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '')
  const rootRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const defsRef = useRef<SVGDefsElement>(null)
  const ringGroupRef = useRef<SVGGElement>(null)
  const ticksMajorRef = useRef<SVGPathElement>(null)
  const ticksMinorRef = useRef<SVGPathElement>(null)
  const hubPathRef = useRef<SVGPathElement>(null)
  const hubPipRef = useRef<SVGCircleElement>(null)

  const reducedMotionRef = useRef(false)
  const rafRef = useRef(0)
  const lastTimeRef = useRef(0)
  const sectorsRef = useRef<SectorNode[]>([])
  const hoverIndexRef = useRef(-1)
  const pointerAngleRef = useRef<number | null>(null)
  const focusedIndexRef = useRef(-1)
  const activeIndexRef = useRef(-1)
  const pointerDownRef = useRef<{ sector: number; x: number; y: number } | null>(
    null,
  )

  const springsRef = useRef({
    focus: new Spring(0),
    power: new Spring(0),
    press: new Spring(0),
    drag: new Spring(0),
    pipAlpha: new Spring(0),
  })

  const latestRef = useRef({
    formats,
    activeFormat,
    hoveredFormat,
    formatTags,
    needsWasmBadge,
    wasmReady,
    isDragOverStage,
    hoveringShowdown,
    onSelectFormat,
    onHoverFormatChange,
    onPlaySound,
  })
  latestRef.current = {
    formats,
    activeFormat,
    hoveredFormat,
    formatTags,
    needsWasmBadge,
    wasmReady,
    isDragOverStage,
    hoveringShowdown,
    onSelectFormat,
    onHoverFormatChange,
    onPlaySound,
  }

  const sectorMid = useCallback((index: number, count: number): number => {
    if (count <= 0) return 0
    return (index / count) * TAU
  }, [])

  const drawFrame = useCallback(() => {
    const sectors = sectorsRef.current
    const n = sectors.length
    if (n === 0) return

    const s = springsRef.current
    const focus = s.focus.x
    const power = clamp(s.power.x, 0, 1.35)
    const press = clamp(s.press.x, -0.4, 1.2)
    const dragBoost = clamp(s.drag.x, 0, 1.2)
    const swell = power * (1 - 0.36 * Math.max(0, press))

    const hubRadius: RadiusFn = (a) =>
      HUB + 0.3 * SWELL * swell * bell(wrapAngle(a - focus), 0.65)
    const innerRadius: RadiusFn = (a) => hubRadius(a) + GAP
    const outerRadius: RadiusFn = (a) =>
      innerRadius(a) +
      RING +
      dragBoost * 4 +
      0.7 * SWELL * swell * bell(wrapAngle(a - focus), 0.85)

    const turn = (restAngle: number): number =>
      focus + fisheyeAngle(wrapAngle(restAngle - focus), FISH * power)

    const half = TAU / n / 2
    const span = (i: number): [number, number] => {
      const restMid = (i / n) * TAU
      const d = wrapAngle(restMid - focus)
      return [
        focus + fisheyeAngle(d - half, FISH * power),
        focus + fisheyeAngle(d + half, FISH * power),
      ]
    }

    const activeIdx = activeIndexRef.current
    const focusedIdx = focusedIndexRef.current
    const isWasmReady = latestRef.current.wasmReady

    for (let i = 0; i < n; i++) {
      const sector = sectors[i]
      const [a0, a1] = span(i)
      const mid = (a0 + a1) / 2
      const isCommittedActive = i === activeIdx && i !== focusedIdx

      sector.wash.paint(a0, a1, innerRadius, outerRadius, isCommittedActive)

      const rMid = (innerRadius(mid) + outerRadius(mid)) / 2
      const [lx, ly] = polarToXY(rMid, mid)
      const lit = clamp(sector.lit.x, 0, 1.2)
      const labelScale = mix(0.96, 1.09, lit)

      sector.labelGroup.setAttribute(
        'transform',
        `translate(${lx.toFixed(2)} ${ly.toFixed(2)}) scale(${labelScale.toFixed(3)})`,
      )

      const covered = sector.wash.coversCenter()
      sector.titleText.setAttribute(
        'fill',
        covered ? 'var(--pt-accent-ink, #ffffff)' : 'var(--pt-ink)',
      )
      sector.tagText.setAttribute(
        'fill',
        covered ? 'var(--pt-accent-ink, #ffffff)' : 'var(--pt-ink-muted)',
      )
      sector.tagText.setAttribute(
        'opacity',
        (covered ? 0.88 : mix(0.74, 0.96, lit)).toFixed(3),
      )

      if (sector.wasmDot) {
        sector.wasmDot.setAttribute(
          'fill',
          covered
            ? 'var(--pt-accent-ink, #ffffff)'
            : isWasmReady
              ? 'var(--pt-success, var(--pt-accent))'
              : 'var(--pt-accent)',
        )
      }
    }

    // Organic hub contour that leans gently toward the focused sector
    if (hubPathRef.current) {
      hubPathRef.current.setAttribute('d', blobPath(hubRadius, 96))
    }

    // Inner magnetic focus pip (shortest-arc spring angle — never spins backwards)
    if (hubPipRef.current) {
      const pipAlpha = clamp(s.pipAlpha.x)
      if (pipAlpha < 0.01) {
        hubPipRef.current.setAttribute('opacity', '0')
      } else {
        const pipR = hubRadius(focus) - 5.5
        const [px, py] = polarToXY(pipR, focus)
        hubPipRef.current.setAttribute('cx', px.toFixed(2))
        hubPipRef.current.setAttribute('cy', py.toFixed(2))
        hubPipRef.current.setAttribute('opacity', pipAlpha.toFixed(3))
      }
    }

    // Reactive outer optical tick marks bent by the same fisheye curve
    const marks = n * 9
    let majorD = ''
    let minorD = ''
    for (let k = 0; k < marks; k++) {
      const rest = (k / marks) * TAU
      const a = turn(rest)
      const near = bell(wrapAngle(a - focus), 0.5) * power
      const isMajor = k % 9 === 0
      const r0 = outerRadius(a) + 9
      const len = (isMajor ? 8 : 4) + 5.5 * near
      const [x0, y0] = polarToXY(r0, a)
      const [x1, y1] = polarToXY(r0 + len, a)
      const seg = `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`
      if (isMajor) majorD += seg
      else minorD += seg
    }
    if (ticksMajorRef.current) ticksMajorRef.current.setAttribute('d', majorD)
    if (ticksMinorRef.current) ticksMinorRef.current.setAttribute('d', minorD)
  }, [])

  const wake = useCallback(() => {
    if (rafRef.current) return
    lastTimeRef.current = performance.now()

    const tick = (now: number) => {
      const dt = clamp((now - lastTimeRef.current) / 1000, 0, 0.05)
      lastTimeRef.current = now
      const snap = reducedMotionRef.current
      const s = springsRef.current
      let busy = false

      if (s.focus.step(dt, snap)) busy = true
      if (s.power.step(dt, snap)) busy = true
      if (s.press.step(dt, snap)) busy = true
      if (s.drag.step(dt, snap)) busy = true
      if (s.pipAlpha.step(dt, snap)) busy = true

      const sectors = sectorsRef.current
      for (let i = 0; i < sectors.length; i++) {
        const sec = sectors[i]
        if (sec.lit.step(dt, snap)) busy = true
        if (sec.wash.lo.step(dt, snap)) busy = true
        if (sec.wash.hi.step(dt, snap)) busy = true
      }

      drawFrame()
      if (busy) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        rafRef.current = 0
      }
    }

    rafRef.current = requestAnimationFrame(tick)
  }, [drawFrame])

  const syncFocusTargets = useCallback(
    (instant = false) => {
      const sectors = sectorsRef.current
      const n = sectors.length
      if (n === 0) return

      const s = springsRef.current
      const hoverIdx = hoverIndexRef.current
      const activeIdx = activeIndexRef.current
      const nextIdx = hoverIdx >= 0 ? hoverIdx : activeIdx
      const prevIdx = focusedIndexRef.current

      if (nextIdx !== prevIdx) {
        const dir =
          prevIdx >= 0 && nextIdx >= 0
            ? Math.sign(
                wrapAngle(sectorMid(nextIdx, n) - sectorMid(prevIdx, n)),
              ) || 1
            : 0

        if (prevIdx >= 0 && sectors[prevIdx]) {
          sectors[prevIdx].lit.to(0, 0.22, 0.96)
          sectors[prevIdx].wash.out(dir, instant)
        }
        if (nextIdx >= 0 && sectors[nextIdx]) {
          if (instant) sectors[nextIdx].lit.set(1)
          else sectors[nextIdx].lit.to(1, 0.18, 0.9)
          sectors[nextIdx].wash.in(dir, instant)
        }
        focusedIndexRef.current = nextIdx
      }

      const targetPower =
        hoverIdx >= 0 ? 1 : activeIdx >= 0 ? 0.32 : 0

      if (instant) {
        s.power.set(targetPower)
        s.pipAlpha.set(nextIdx >= 0 ? 1 : 0)
      } else {
        s.power.to(targetPower, 0.34, 0.9)
        s.pipAlpha.to(nextIdx >= 0 ? 1 : 0, 0.2, 1)
      }

      if (nextIdx >= 0) {
        const mid = sectorMid(nextIdx, n)
        const ptrAngle = hoverIdx >= 0 ? pointerAngleRef.current : null
        const microLean =
          ptrAngle === null
            ? 0
            : clamp(wrapAngle(ptrAngle - mid), -0.6, 0.6) * 0.18
        const aim = mid + microLean

        if (instant || s.power.x < 0.02) {
          s.focus.set(aim)
        } else {
          // Always interpolate via shortest angular path (never spins backwards across 12 o'clock)
          s.focus.to(s.focus.x + wrapAngle(aim - s.focus.x), 0.3, 0.88)
        }
      }

      if (instant) {
        drawFrame()
      } else {
        wake()
      }
    },
    [drawFrame, sectorMid, wake],
  )

  // Observe prefers-reduced-motion reactively
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotionRef.current = mq.matches
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Build / rebuild SVG sector DOM whenever format list or localized tags change
  const formatKey = formats.join('|')
  const tagsKey = formats.map((f) => formatTags[f] ?? '').join('|')
  const wasmKey = formats.map((f) => (needsWasmBadge(f) ? '1' : '0')).join('')

  useEffect(() => {
    const defs = defsRef.current
    const ringGroup = ringGroupRef.current
    if (!defs || !ringGroup) return

    // Preserve spring state for formats that remain on the wheel
    const prevByFmt = new Map<ConverterOutputFormat, SectorNode>()
    for (const sec of sectorsRef.current) {
      prevByFmt.set(sec.fmt, sec)
    }

    defs.replaceChildren()
    ringGroup.replaceChildren()

    const nextSectors: SectorNode[] = formats.map((fmt, i) => {
      const old = prevByFmt.get(fmt)
      const clipId = `${safeId}-c${i}`
      const clipPath = createSvgEl('clipPath', defs, { id: clipId })
      const clipShape = createSvgEl('path', clipPath)

      const basePath = createSvgEl('path', ringGroup, {
        class: 'pt-volvelle-sector-base',
      })
      const tintPath = createSvgEl('path', ringGroup, {
        class: 'pt-volvelle-sector-tint',
      })

      const wash = new SectorWash(basePath, tintPath, clipShape, `url(#${clipId})`)
      if (old) {
        wash.lo = old.wash.lo
        wash.hi = old.wash.hi
      }

      const labelGroup = createSvgEl('g', ringGroup, {
        class: 'pt-volvelle-label',
      })
      const meta = CONVERTER_FORMAT_META[fmt]
      const titleText = createSvgEl('text', labelGroup, {
        class: 'pt-volvelle-title',
        x: 0,
        y: -2,
        'text-anchor': 'middle',
      })
      titleText.textContent = meta.label

      let wasmDot: SVGCircleElement | null = null
      if (needsWasmBadge(fmt)) {
        const approxHalfW = meta.label.length * 4.1 + 5.5
        wasmDot = createSvgEl('circle', labelGroup, {
          cx: approxHalfW.toFixed(1),
          cy: -6.5,
          r: 2.5,
        })
      }

      const tagText = createSvgEl('text', labelGroup, {
        class: 'pt-volvelle-tag',
        x: 0,
        y: 12.5,
        'text-anchor': 'middle',
      })
      tagText.textContent = formatTags[fmt] ?? ''

      return {
        fmt,
        wash,
        lit: old?.lit ?? new Spring(0),
        labelGroup,
        titleText,
        tagText,
        wasmDot,
      }
    })

    sectorsRef.current = nextSectors
    activeIndexRef.current = formats.indexOf(latestRef.current.activeFormat)
    const initial = prevByFmt.size === 0
    if (initial) {
      focusedIndexRef.current = -1
    } else if (focusedIndexRef.current >= nextSectors.length) {
      focusedIndexRef.current = -1
    }

    syncFocusTargets(initial)

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = 0
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formatKey, tagsKey, wasmKey, safeId, syncFocusTargets])

  // Sync external activeFormat / hoveredFormat / drag state changes
  useEffect(() => {
    const nextActiveIdx = formats.indexOf(activeFormat)
    activeIndexRef.current = nextActiveIdx

    // Reflect external hover (e.g., cleared globally on drop/dragend)
    if (hoveredFormat === null || hoveringShowdown) {
      if (hoverIndexRef.current !== -1) {
        hoverIndexRef.current = -1
        pointerAngleRef.current = null
      }
    } else {
      const extHoverIdx = formats.indexOf(hoveredFormat)
      if (extHoverIdx >= 0 && extHoverIdx !== hoverIndexRef.current) {
        hoverIndexRef.current = extHoverIdx
      } else if (extHoverIdx < 0 && hoverIndexRef.current !== -1) {
        hoverIndexRef.current = -1
        pointerAngleRef.current = null
      }
    }

    springsRef.current.drag.to(isDragOverStage ? 1 : 0, 0.24, 0.9)
    syncFocusTargets(false)
  }, [
    formats,
    activeFormat,
    hoveredFormat,
    hoveringShowdown,
    isDragOverStage,
    wasmReady,
    syncFocusTargets,
  ])

  // Convert viewport client coordinates into polar coordinates (r, a) in SVG space
  const locateClientPoint = useCallback(
    (clientX: number, clientY: number): { r: number; a: number } | null => {
      const svg = svgRef.current
      if (!svg) return null
      const rect = svg.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      const scale = (REACH * 2) / rect.width
      const x = (clientX - rect.left - rect.width / 2) * scale
      const y = (clientY - rect.top - rect.height / 2) * scale
      const r = Math.hypot(x, y)
      const a = (Math.atan2(x, -y) + TAU) % TAU
      return { r, a }
    },
    [],
  )

  const resolveSectorAtPoint = useCallback(
    (
      clientX: number,
      clientY: number,
      useGrip: boolean,
    ): { index: number; angle: number | null } => {
      const pos = locateClientPoint(clientX, clientY)
      const list = latestRef.current.formats
      const n = list.length
      if (!pos || n === 0) return { index: -1, angle: null }

      if (pos.r < HUB_HIT_RADIUS || pos.r > REACH * 1.06) {
        return { index: -1, angle: null }
      }

      const slice = TAU / n
      let idx = Math.floor((((pos.a + slice / 2) % TAU) / TAU) * n) % n
      const cur = hoverIndexRef.current
      if (
        useGrip &&
        cur >= 0 &&
        cur < n &&
        Math.abs(wrapAngle(pos.a - sectorMid(cur, n))) < slice / 2 + GRIP
      ) {
        idx = cur
      }
      return { index: idx, angle: pos.a }
    },
    [locateClientPoint, sectorMid],
  )

  const applyHoverAtPoint = useCallback(
    (
      clientX: number,
      clientY: number,
      playTickOnChange: boolean,
    ): ConverterOutputFormat | null => {
      const { index, angle } = resolveSectorAtPoint(clientX, clientY, true)
      const prev = hoverIndexRef.current
      hoverIndexRef.current = index
      pointerAngleRef.current = angle
      syncFocusTargets(false)

      const nextFmt = index >= 0 ? (latestRef.current.formats[index] ?? null) : null
      if (index !== prev) {
        latestRef.current.onHoverFormatChange(nextFmt)
        if (playTickOnChange && nextFmt) {
          latestRef.current.onPlaySound?.('tick')
        }
      }
      return nextFmt
    },
    [resolveSectorAtPoint, syncFocusTargets],
  )

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return
    applyHoverAtPoint(e.clientX, e.clientY, false)
  }

  const handlePointerLeave = () => {
    pointerDownRef.current = null
    if (hoverIndexRef.current !== -1 || pointerAngleRef.current !== null) {
      hoverIndexRef.current = -1
      pointerAngleRef.current = null
      latestRef.current.onHoverFormatChange(null)
      syncFocusTargets(false)
    }
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    const { index, angle } = resolveSectorAtPoint(e.clientX, e.clientY, false)
    pointerDownRef.current = { sector: index, x: e.clientX, y: e.clientY }
    if (index >= 0) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // ignore if pointer capture is unavailable
      }
      hoverIndexRef.current = index
      pointerAngleRef.current = angle
      springsRef.current.press.to(0.85, 0.1, 0.95)
      syncFocusTargets(false)
    }
  }

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary) return
    const down = pointerDownRef.current
    pointerDownRef.current = null
    springsRef.current.press.to(0, 0.24, 0.82)
    wake()

    if (!down || down.sector < 0) return
    if (
      e.pointerType === 'touch' &&
      Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12
    ) {
      hoverIndexRef.current = -1
      pointerAngleRef.current = null
      latestRef.current.onHoverFormatChange(null)
      syncFocusTargets(false)
      return
    }
    const { index } = resolveSectorAtPoint(e.clientX, e.clientY, true)
    const chosenIdx = index >= 0 ? index : down.sector
    const fmt = latestRef.current.formats[chosenIdx]
    if (fmt) {
      latestRef.current.onPlaySound?.('tick')
      latestRef.current.onSelectFormat(fmt)
      if (e.pointerType === 'touch') {
        hoverIndexRef.current = -1
        pointerAngleRef.current = null
        latestRef.current.onHoverFormatChange(null)
      }
    }
  }

  const handlePointerCancel = () => {
    pointerDownRef.current = null
    springsRef.current.press.to(0, 0.2, 0.9)
    wake()
  }

  const handleDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const targetFmt = applyHoverAtPoint(e.clientX, e.clientY, true)
    onWheelDragOver(e, targetFmt)
  }

  const handleDragLeave = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      hoverIndexRef.current = -1
      pointerAngleRef.current = null
      syncFocusTargets(false)
      onWheelDragLeave(e)
    }
  }

  const handleDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    const { index } = resolveSectorAtPoint(e.clientX, e.clientY, true)
    const fallbackIdx = hoverIndexRef.current
    const finalIdx = index >= 0 ? index : fallbackIdx
    const targetFmt =
      finalIdx >= 0 ? (latestRef.current.formats[finalIdx] ?? null) : null

    hoverIndexRef.current = -1
    pointerAngleRef.current = null
    springsRef.current.press.set(1)
    springsRef.current.press.to(0, 0.28, 0.8)
    syncFocusTargets(false)

    onWheelDrop(e, targetFmt)
  }

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const list = latestRef.current.formats
    const n = list.length
    if (n === 0) return
    const curIdx = Math.max(0, list.indexOf(latestRef.current.activeFormat))

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      const next = list[(curIdx + 1) % n]
      latestRef.current.onPlaySound?.('tick')
      latestRef.current.onSelectFormat(next)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      const prev = list[(curIdx - 1 + n) % n]
      latestRef.current.onPlaySound?.('tick')
      latestRef.current.onSelectFormat(prev)
    }
  }

  const progressDashOffset =
    PROGRESS_CIRCUMFERENCE *
    (1 - clamp(convertProgressPct, 0, 100) / 100)

  const isCenterHot = isDragOverStage || hoveringShowdown
  const hubSizePct = ((HUB * 2) / (REACH * 2)) * 100

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={ariaLabel}
      tabIndex={0}
      data-dragging={isDragOverStage}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onKeyDown={handleKeyDown}
      className="pt-volvelle-stage relative mx-auto aspect-square w-full max-w-[336px] cursor-pointer rounded-full select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pt-accent)] sm:max-w-[432px] @[780px]:max-w-[clamp(340px,calc(100svh-27rem),456px)] @[960px]:max-w-[clamp(360px,calc(100svh-26.5rem),484px)]"
    >
      <svg
        ref={svgRef}
        viewBox={`${-REACH} ${-REACH} ${REACH * 2} ${REACH * 2}`}
        className="pointer-events-none block h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <defs ref={defsRef} />

        {/* Reactive outer optical scale ticks */}
        <path ref={ticksMinorRef} className="pt-volvelle-ticks-minor" />
        <path ref={ticksMajorRef} className="pt-volvelle-ticks-major" />

        {/* Conversion progress arc around outer perimeter */}
        {converting && (
          <circle
            cx="0"
            cy="0"
            r={PROGRESS_RADIUS}
            fill="none"
            stroke="var(--pt-accent)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={PROGRESS_CIRCUMFERENCE}
            strokeDashoffset={progressDashOffset}
            transform="rotate(-90)"
            style={{ transition: 'stroke-dashoffset 160ms ease' }}
          />
        )}

        {/* Seamless circular fisheye format sectors + directional color washes */}
        <g ref={ringGroupRef} />

        {/* Organic reactive center aperture window */}
        <path
          ref={hubPathRef}
          data-hot={isCenterHot}
          className="pt-volvelle-hub"
        />

        {/* Magnetic focus indicator pip on inner rim */}
        <circle
          ref={hubPipRef}
          r="3.2"
          fill="var(--pt-accent)"
          opacity="0"
        />
      </svg>

      {/* Screen-reader & keyboard radio items */}
      <div className="sr-only">
        {formats.map((fmt) => (
          <button
            key={fmt}
            type="button"
            role="radio"
            aria-checked={activeFormat === fmt}
            tabIndex={-1}
            onClick={() => {
              onPlaySound?.('tick')
              onSelectFormat(fmt)
            }}
          >
            {CONVERTER_FORMAT_META[fmt].label}
          </button>
        ))}
      </div>

      {/* Center Aperture Drop & Pick Button */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          onClickCenter()
        }}
        style={{
          width: `${hubSizePct.toFixed(2)}%`,
          height: `${hubSizePct.toFixed(2)}%`,
        }}
        className="pt-volvelle-center-btn absolute top-1/2 left-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center rounded-full bg-transparent p-3 text-center transition-colors sm:p-4"
      >
        {converting ? (
          <Loader2 className="h-5 w-5 animate-spin text-[var(--pt-accent)] sm:h-6 sm:w-6" />
        ) : (
          <Upload className="h-5 w-5 text-[var(--pt-accent)] sm:h-5 sm:w-5" />
        )}

        <span className="mt-1.5 max-w-[92%] pt-mono text-[0.7rem] leading-snug font-bold text-[var(--pt-ink)] sm:text-xs">
          {centerPrompt}
        </span>

        <span
          className="mt-1.5 inline-flex items-center gap-1 bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.66rem] font-bold text-[var(--pt-accent)] sm:text-[0.72rem]"
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          → {focusedFormatLabel}
        </span>
      </button>
    </div>
  )
}
