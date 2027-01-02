import {
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

type ShowcaseCursorKind = 'arrow' | 'pointer' | 'grab' | 'grabbing'

interface ShowcasePoint {
  x: number
  y: number
}

interface ShowcaseCursorState {
  at: ShowcasePoint
  kind: ShowcaseCursorKind
  pressed: boolean
  ms: number
  curve: boolean
}

interface ShowcaseScene {
  wait: (ms: number) => Promise<void>
  point: (el: Element | null, ax?: number, ay?: number) => ShowcasePoint
  size: () => { width: number; height: number }
}

interface ShowcaseCursorControls {
  move: (at: ShowcasePoint, ms?: number, opts?: { straight?: boolean }) => void
  set: (patch: Partial<ShowcaseCursorState>) => void
  click: (wait: ShowcaseScene['wait']) => Promise<void>
  hover: (
    scene: ShowcaseScene,
    el: Element | null,
    opts?: {
      ax?: number
      ay?: number
      ms?: number
      dwell?: number
      kind?: ShowcaseCursorKind
      straight?: boolean
    },
  ) => Promise<void>
  clickOn: (
    scene: ShowcaseScene,
    el: Element | null,
    opts?: {
      ax?: number
      ay?: number
      ms?: number
      dwell?: number
      kind?: ShowcaseCursorKind
    },
  ) => Promise<void>
  reset: () => void
}

export const SHOWCASE_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const CURVE_X_EASE = 'cubic-bezier(0.25, 0.9, 0.3, 1.03)'
const CURVE_Y_EASE = 'cubic-bezier(0.55, 0, 0.2, 1)'

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

export async function tween(
  scene: ShowcaseScene,
  durationMs: number,
  onUpdate: (progress: number) => void,
  easing: (t: number) => number = easeOutCubic,
): Promise<void> {
  if (durationMs <= 0) {
    onUpdate(easing(1))
    return
  }
  const start = performance.now()
  for (;;) {
    const raw = Math.min(1, (performance.now() - start) / durationMs)
    onUpdate(easing(raw))
    if (raw >= 1) return
    await new Promise<number>((resolve) => window.requestAnimationFrame(resolve))
    await scene.wait(0)
  }
}

const CURSOR_SCALE = 26 / 24
const HOTSPOTS: Record<ShowcaseCursorKind, ShowcasePoint> = {
  arrow: { x: 5, y: 3 },
  pointer: { x: 9.5, y: 2.5 },
  grab: { x: 13, y: 12 },
  grabbing: { x: 13, y: 13 },
}

const INITIAL_CURSOR: ShowcaseCursorState = {
  at: { x: -1000, y: -1000 },
  kind: 'arrow',
  pressed: false,
  ms: 0,
  curve: true,
}

function subscribeCoarsePointer(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const mq = window.matchMedia('(pointer: coarse)')
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

function getCoarsePointerSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(pointer: coarse)').matches
}

function renderCursorGlyph(kind: ShowcaseCursorKind) {
  switch (kind) {
    case 'pointer':
      return (
        <g
          fill="#ffffff"
          stroke="#111113"
          strokeWidth="1.35"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d="M8 3.5a1.5 1.5 0 0 1 3 0V10a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2c-1.8 0-3-.8-4-2l-3.6-4.6a1.5 1.5 0 0 1 2.3-1.9L8 15Z" />
          <path d="M11 10v2.5M14 11v2M17 11.5v1.5" fill="none" />
        </g>
      )
    case 'grab':
      return (
        <g
          fill="#ffffff"
          stroke="#111113"
          strokeWidth="1.35"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d="M7.5 12.5v-6a1.5 1.5 0 0 1 3 0V5a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7H12c-2 0-3.2-.8-4.3-2l-3.4-4.2a1.5 1.5 0 0 1 2.2-2L7.5 15Z" />
          <path d="M10.5 6.5V12M13.5 6v6M16.5 8v4" fill="none" />
        </g>
      )
    case 'grabbing':
      return (
        <g
          fill="#ffffff"
          stroke="#111113"
          strokeWidth="1.35"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d="M7.5 13v-2.5a1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7H12c-2 0-3.2-.8-4.3-2L5 16.5a1.5 1.5 0 0 1 2.2-2L7.5 15Z" />
          <path d="M10.5 10.5v2M13.5 10.5v2M16.5 10.5v2" fill="none" />
        </g>
      )
    case 'arrow':
    default:
      return (
        <path
          d="M5 3v16.5l4.2-3.9 2.8 5.9 2.6-1.2-2.7-5.8h5.6Z"
          fill="#111113"
          stroke="#ffffff"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
      )
  }
}

export function ShowcaseCursor({
  at,
  kind = 'arrow',
  pressed = false,
  duration = 750,
  curve = true,
}: {
  at: ShowcasePoint
  kind?: ShowcaseCursorKind
  pressed?: boolean
  duration?: number
  curve?: boolean
}) {
  const rippleRef = useRef<HTMLSpanElement | null>(null)
  const isTouch = useSyncExternalStore(
    subscribeCoarsePointer,
    getCoarsePointerSnapshot,
    () => false,
  )

  const showRipple = kind === 'arrow' || kind === 'pointer'

  useEffect(() => {
    if (!pressed || !showRipple) return
    const el = rippleRef.current
    if (!el || typeof el.animate !== 'function') return
    el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0)', opacity: 0.34 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
      ],
      { duration: 500, easing: 'ease-out' },
    )
  }, [pressed, showRipple])

  const hotspot = HOTSPOTS[kind]
  const easeX = curve ? CURVE_X_EASE : SHOWCASE_EASE
  const easeY = curve ? CURVE_Y_EASE : SHOWCASE_EASE

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 z-20"
      style={{
        transform: `translateX(${at.x}px)`,
        transition: duration > 0 ? `transform ${duration}ms ${easeX}` : 'none',
      }}
    >
      <div
        style={{
          transform: `translateY(${at.y}px)`,
          transition: duration > 0 ? `transform ${duration}ms ${easeY}` : 'none',
        }}
      >
        <span
          ref={rippleRef}
          className="absolute h-10 w-10 rounded-full"
          style={{
            background: 'color-mix(in srgb, var(--pt-accent) 36%, transparent)',
            opacity: 0,
            transform: 'translate(-50%, -50%)',
          }}
        />
        {isTouch ? (
          <span
            className="absolute h-7 w-7 rounded-full"
            style={{
              background: 'color-mix(in srgb, var(--pt-ink) 20%, transparent)',
              transform: `translate(-50%, -50%) scale(${pressed ? 0.82 : 1})`,
              transition: 'transform 120ms ease-out',
            }}
          />
        ) : (
          <svg
            width={26}
            height={26}
            viewBox="0 0 24 24"
            style={{
              position: 'absolute',
              left: -hotspot.x * CURSOR_SCALE,
              top: -hotspot.y * CURSOR_SCALE,
              overflow: 'visible',
              transformOrigin: `${(hotspot.x / 24) * 100}% ${(hotspot.y / 24) * 100}%`,
              transform: `scale(${pressed ? 0.86 : 1})`,
              transition: 'transform 120ms ease-out',
              filter: 'drop-shadow(0 1.5px 2px rgb(0 0 0 / 0.32))',
            }}
          >
            {renderCursorGlyph(kind)}
          </svg>
        )}
      </div>
    </div>
  )
}

export function useCursorState(): [ShowcaseCursorState, ShowcaseCursorControls] {
  const [state, setState] = useState<ShowcaseCursorState>(INITIAL_CURSOR)

  const controls = useMemo<ShowcaseCursorControls>(() => {
    const move: ShowcaseCursorControls['move'] = (at, ms = 750, opts) => {
      setState((prev) => ({ ...prev, at, ms, curve: !opts?.straight }))
    }

    const set: ShowcaseCursorControls['set'] = (patch) => {
      setState((prev) => ({ ...prev, ...patch }))
    }

    const click: ShowcaseCursorControls['click'] = async (wait) => {
      setState((prev) => ({ ...prev, pressed: true }))
      await wait(140)
      setState((prev) => ({ ...prev, pressed: false }))
    }

    const hover: ShowcaseCursorControls['hover'] = async (scene, el, opts) => {
      const ms = opts?.ms ?? 750
      move(scene.point(el, opts?.ax ?? 0.5, opts?.ay ?? 0.55), ms, {
        straight: opts?.straight,
      })
      await scene.wait(ms)
      if (opts?.kind) {
        set({ kind: opts.kind })
      }
      await scene.wait(opts?.dwell ?? 260)
    }

    const clickOn: ShowcaseCursorControls['clickOn'] = async (scene, el, opts) => {
      await hover(scene, el, { kind: 'pointer', ...opts })
      await click(scene.wait)
    }

    const reset = () => setState(INITIAL_CURSOR)

    return { move, set, click, hover, clickOn, reset }
  }, [])

  return [state, controls]
}

export function useShowcaseScene(
  stageRef: RefObject<HTMLElement | null>,
  run: (scene: ShowcaseScene) => Promise<void>,
  reset: () => void,
  options?: { finalState?: () => void },
): void {
  const runRef = useRef(run)
  const resetRef = useRef(reset)
  const finalStateRef = useRef(options?.finalState)

  useEffect(() => {
    runRef.current = run
    resetRef.current = reset
    finalStateRef.current = options?.finalState
  })

  useEffect(() => {
    const el = stageRef.current
    if (!el) return

    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      finalStateRef.current?.()
      return
    }

    let controller: AbortController | null = null
    let inView = false
    let lastWidth = el.offsetWidth

    const execute = async (signal: AbortSignal) => {
      const scene: ShowcaseScene = {
        wait: (ms) =>
          new Promise((resolve, reject) => {
            if (signal.aborted) {
              reject(signal.reason)
              return
            }
            const onAbort = () => {
              window.clearTimeout(timer)
              reject(signal.reason)
            }
            const timer = window.setTimeout(() => {
              signal.removeEventListener('abort', onAbort)
              resolve()
            }, ms)
            signal.addEventListener('abort', onAbort, { once: true })
          }),
        point: (target, ax = 0.5, ay = 0.5) => {
          if (!target) return { x: 0, y: 0 }
          const stageRect = el.getBoundingClientRect()
          const targetRect = target.getBoundingClientRect()
          return {
            x: targetRect.left - stageRect.left + targetRect.width * ax,
            y: targetRect.top - stageRect.top + targetRect.height * ay,
          }
        },
        size: () => ({ width: el.offsetWidth, height: el.offsetHeight }),
      }

      try {
        while (!signal.aborted) {
          await runRef.current(scene)
        }
      } catch {
        // Scene cancelled cleanly via AbortController.
      }
    }

    const start = () => {
      if (controller || !inView || document.hidden) return
      if (el.offsetWidth < 10 || el.offsetHeight < 10) return
      controller = new AbortController()
      void execute(controller.signal)
    }

    const stop = () => {
      if (!controller) return
      controller.abort()
      controller = null
      resetRef.current()
    }

    const intersection = new IntersectionObserver(
      ([entry]) => {
        inView = Boolean(entry?.isIntersecting)
        if (inView) {
          start()
        } else {
          stop()
        }
      },
      { threshold: 0.35 },
    )
    intersection.observe(el)

    const resize = new ResizeObserver(() => {
      const nextWidth = el.offsetWidth
      if (Math.abs(nextWidth - lastWidth) < 2) return
      lastWidth = nextWidth
      stop()
      start()
    })
    resize.observe(el)

    const onVisibilityChange = () => {
      if (document.hidden) {
        stop()
      } else {
        start()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      intersection.disconnect()
      resize.disconnect()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      controller?.abort()
    }
  }, [stageRef])
}

export function AnimatedCount({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const firstMount = useRef(true)

  useEffect(() => {
    if (firstMount.current) {
      firstMount.current = false
      return
    }
    const el = ref.current
    if (!el || typeof el.animate !== 'function') return
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }
    el.animate(
      [
        { transform: 'translateY(38%)', opacity: 0 },
        { transform: 'translateY(0)', opacity: 1 },
      ],
      { duration: 340, easing: SHOWCASE_EASE },
    )
  }, [value])

  return (
    <span ref={ref} className="inline-block tabular-nums">
      {value}
    </span>
  )
}
