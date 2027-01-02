import { Pause, Play } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  SHOWCASE_EASE,
  ShowcaseCursor,
  lerp,
  tween,
  useCursorState,
  useShowcaseScene,
} from '#/components/ui/CursorShowcase'

const TOTAL_SEC = 20
const FILM_TONES = [
  '#223044',
  '#293b52',
  '#354b62',
  '#3f5970',
  '#4f6272',
  '#5e6472',
  '#4f596b',
  '#3c4a61',
  '#304057',
  '#273549',
] as const

function fmtTime(sec: number): string {
  const safe = Math.max(0, sec)
  const mins = Math.floor(safe / 60)
  const rem = safe - mins * 60
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`
}

export function VideoTrimmerPreview({
  dropHint,
}: {
  dropHint: string
}) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const railRef = useRef<HTMLDivElement | null>(null)
  const inHandleRef = useRef<HTMLDivElement | null>(null)
  const outHandleRef = useRef<HTMLDivElement | null>(null)
  const playBtnRef = useRef<HTMLSpanElement | null>(null)

  const [cursor, ctrl] = useCursorState()
  const [inFrac, setInFrac] = useState(0)
  const [outFrac, setOutFrac] = useState(1)
  const [clipSec, setClipSec] = useState(TOTAL_SEC)
  const [activeHandle, setActiveHandle] = useState<'in' | 'out' | null>(null)
  const [playProgress, setPlayProgress] = useState<number | null>(null)
  const [playPressed, setPlayPressed] = useState(false)

  useShowcaseScene(
    stageRef,
    async (scene) => {
      const { width, height } = scene.size()
      const railEl = railRef.current
      if (!railEl) return

      const railY = scene.point(railEl, 0, 0.55).y
      const railX = (frac: number) => scene.point(railEl, frac, 0).x

      ctrl.move({ x: -56, y: height * 0.84 }, 0)
      await scene.wait(460)

      const dragBracket = async (
        handleEl: HTMLDivElement | null,
        side: 'in' | 'out',
        fromFrac: number,
        toFrac: number,
        fromSec: number,
        toSec: number,
      ) => {
        if (!handleEl) return
        const startX = scene.point(handleEl, 0.5, 0).x
        ctrl.move({ x: startX, y: railY }, 800)
        await scene.wait(820)
        ctrl.set({ kind: 'grab' })
        setActiveHandle(side)
        await scene.wait(220)
        ctrl.set({ kind: 'grabbing', pressed: true })
        await scene.wait(140)

        if (side === 'in') {
          setInFrac(toFrac)
        } else {
          setOutFrac(toFrac)
        }
        ctrl.move(
          { x: railX(toFrac) + (startX - railX(fromFrac)), y: railY },
          900,
          { straight: true },
        )
        await tween(scene, 900, (t) => setClipSec(lerp(fromSec, toSec, t)))

        ctrl.set({ kind: 'grab', pressed: false })
        setActiveHandle(null)
        await scene.wait(220)
      }

      // 1. Drag IN & OUT handles inward
      await dragBracket(inHandleRef.current, 'in', 0, 0.18, TOTAL_SEC, TOTAL_SEC * 0.82)
      await dragBracket(
        outHandleRef.current,
        'out',
        1,
        0.78,
        TOTAL_SEC * 0.82,
        TOTAL_SEC * 0.6,
      )

      // 2. Click center Play button on cinema viewport
      ctrl.set({ kind: 'arrow' })
      ctrl.move(scene.point(playBtnRef.current, 0.5, 0.5), 760)
      await scene.wait(720)
      ctrl.set({ kind: 'pointer' })
      await scene.wait(200)
      setPlayPressed(true)
      await ctrl.click(scene.wait)
      setPlayPressed(false)
      setPlayProgress(0)
      await scene.wait(200)

      // Exit stage while playhead sweeps trimmed segment
      ctrl.set({ kind: 'arrow' })
      ctrl.move({ x: width + 56, y: height * 0.72 }, 940)
      await tween(scene, 2600, (t) => setPlayProgress(t), (t) => t)
      await scene.wait(850)

      // Soft reset
      setPlayProgress(null)
      setInFrac(0)
      setOutFrac(1)
      await tween(scene, 900, (t) => setClipSec(lerp(TOTAL_SEC * 0.6, TOTAL_SEC, t)))
      await scene.wait(640)
    },
    () => {
      setInFrac(0)
      setOutFrac(1)
      setClipSec(TOTAL_SEC)
      setActiveHandle(null)
      setPlayProgress(null)
      setPlayPressed(false)
      ctrl.reset()
    },
    {
      finalState: () => {
        setInFrac(0.18)
        setOutFrac(0.78)
        setClipSec(TOTAL_SEC * 0.6)
      },
    },
  )

  const playing = playProgress !== null
  const playheadFrac = lerp(inFrac, outFrac, playProgress ?? 0)
  const inSec = inFrac * TOTAL_SEC
  const outSec = outFrac * TOTAL_SEC

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#111318] p-3.5 select-none"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {/* Top monitor status */}
      <div className="flex items-center justify-between pt-mono text-[0.75rem] text-white/60">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-1.5 w-1.5 rounded-full transition-colors duration-200"
            style={{ background: playing ? '#22c55e' : 'var(--pt-accent)' }}
          />
          <span>CLIP PREVIEW</span>
        </span>
        <span className="font-bold text-white tabular-nums">
          {fmtTime(clipSec)}
        </span>
      </div>

      {/* Center stylized cinema viewport */}
      <div className="relative my-2 flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-gradient-to-br from-[#1d2536] via-[#171c28] to-[#11141c]">
        {/* Subtle parallax highlight moving during playback */}
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background: `radial-gradient(circle at ${Math.round(lerp(28, 72, playProgress ?? 0.5))}% 42%, var(--pt-accent), transparent 62%)`,
          }}
        />
        <span
          ref={playBtnRef}
          className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white transition-all duration-150"
          style={{
            borderColor: playing ? 'var(--pt-accent)' : 'rgba(255,255,255,0.25)',
            background: playing ? 'var(--pt-accent)' : 'rgba(0,0,0,0.45)',
            color: playing ? 'var(--pt-accent-ink)' : '#ffffff',
            transform: playPressed ? 'scale(0.88)' : undefined,
          }}
        >
          {playing ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="h-4 w-4 translate-x-[0.5px] fill-current" />
          )}
        </span>
        <span className="relative z-10 mt-1.5 truncate px-3 text-xs font-medium text-white/80">
          {dropHint}
        </span>
      </div>

      {/* Bottom IN / OUT filmstrip rail */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between pt-mono text-[0.75rem] text-white/60 tabular-nums">
          <span>IN {fmtTime(inSec)}</span>
          <span>OUT {fmtTime(outSec)}</span>
        </div>

        <div
          ref={railRef}
          className="relative h-7 w-full rounded bg-white/8"
        >
          {/* Filmstrip frame blocks */}
          <div className="absolute inset-0 flex gap-[1px] overflow-hidden rounded">
            {FILM_TONES.map((bg, i) => (
              <span key={i} className="flex-1" style={{ background: bg }} />
            ))}
          </div>

          {/* Dimmed trimmed-out left & right masks */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 rounded-l bg-black/68"
            style={{
              width: `${inFrac * 100}%`,
              transition: `width 900ms ${SHOWCASE_EASE}`,
            }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 rounded-r bg-black/68"
            style={{
              width: `${(1 - outFrac) * 100}%`,
              transition: `width 900ms ${SHOWCASE_EASE}`,
            }}
          />

          {/* Active selected bracket */}
          <div
            className="pointer-events-none absolute inset-y-0 border-y-2 border-[var(--pt-accent)] bg-[var(--pt-accent)]/18"
            style={{
              left: `${inFrac * 100}%`,
              right: `${(1 - outFrac) * 100}%`,
              transition: `left 900ms ${SHOWCASE_EASE}, right 900ms ${SHOWCASE_EASE}`,
            }}
          />

          {/* IN handle */}
          <div
            ref={inHandleRef}
            className="absolute inset-y-0 flex w-2.5 items-center justify-center rounded-l bg-[var(--pt-accent)]"
            style={{
              left: `${inFrac * 100}%`,
              transition: `left 900ms ${SHOWCASE_EASE}`,
            }}
          >
            <span
              className="w-[2px] rounded-full bg-white transition-[height] duration-150"
              style={{ height: activeHandle === 'in' ? 18 : 11 }}
            />
          </div>

          {/* OUT handle */}
          <div
            ref={outHandleRef}
            className="absolute inset-y-0 flex w-2.5 items-center justify-center rounded-r bg-[var(--pt-accent)]"
            style={{
              left: `calc(${outFrac * 100}% - 10px)`,
              transition: `left 900ms ${SHOWCASE_EASE}`,
            }}
          >
            <span
              className="w-[2px] rounded-full bg-white transition-[height] duration-150"
              style={{ height: activeHandle === 'out' ? 18 : 11 }}
            />
          </div>

          {/* Playhead needle */}
          <span
            className="pointer-events-none absolute -inset-y-0.5 w-[2px] rounded-full bg-white shadow-xs transition-opacity duration-150"
            style={{
              left: `${playheadFrac * 100}%`,
              opacity: playing ? 1 : 0,
            }}
          />
        </div>
      </div>

      <ShowcaseCursor
        at={cursor.at}
        kind={cursor.kind}
        pressed={cursor.pressed}
        duration={cursor.ms}
        curve={cursor.curve}
      />
    </div>
  )
}
