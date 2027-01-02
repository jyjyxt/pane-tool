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

const WAVE_BARS: readonly number[] = Array.from({ length: 56 }, (_, i) =>
  Math.round(
    Math.max(
      14,
      Math.min(
        96,
        (68 * Math.max(0.15, Math.sin(0.32 * i + 0.55) * 0.5 + 0.5) + 12) *
          (0.62 + 0.38 * Math.abs((43.7 * Math.sin(12.9898 * i)) % 1)),
      ),
    ),
  ),
)

const TOTAL_SEC = 96

function fmtClock(sec: number): string {
  const safe = Math.max(0, Math.round(sec))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function WaveBarsLayer({ color }: { color: string }) {
  return (
    <div className="absolute inset-0 flex items-center gap-[2px]">
      {WAVE_BARS.map((pct, i) => (
        <span
          key={i}
          className="flex-1 rounded-full"
          style={{ height: `${pct}%`, background: color }}
        />
      ))}
    </div>
  )
}

export function AudioWaveformTrimmerPreview({
  invertKeep,
  fadeInSec,
  fadeOutSec,
  gainDb,
  normalize,
  dropHint,
}: {
  invertKeep: boolean
  fadeInSec: number
  fadeOutSec: number
  gainDb: number
  normalize: boolean
  dropHint: string
}) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const leftHandleRef = useRef<HTMLDivElement | null>(null)
  const rightHandleRef = useRef<HTMLDivElement | null>(null)
  const playBtnRef = useRef<HTMLSpanElement | null>(null)

  const [cursor, ctrl] = useCursorState()
  const [startFrac, setStartFrac] = useState(0)
  const [endFrac, setEndFrac] = useState(1)
  const [durationSec, setDurationSec] = useState(TOTAL_SEC)
  const [activeHandle, setActiveHandle] = useState<'a' | 'b' | null>(null)
  const [playProgress, setPlayProgress] = useState<number | null>(null)
  const [playPressed, setPlayPressed] = useState(false)

  useShowcaseScene(
    stageRef,
    async (scene) => {
      const { width, height } = scene.size()
      const trackEl = trackRef.current
      if (!trackEl) return

      const handleY = scene.point(trackEl, 0, 0.56).y
      const trackX = (frac: number) => scene.point(trackEl, frac, 0).x

      ctrl.move({ x: -56, y: height * 0.85 }, 0)
      await scene.wait(460)

      const dragHandle = async (
        handleEl: HTMLDivElement | null,
        side: 'a' | 'b',
        fromFrac: number,
        toFrac: number,
        fromSec: number,
        toSec: number,
      ) => {
        if (!handleEl) return
        const startHandleX = scene.point(handleEl, 0.5, 0).x
        ctrl.move({ x: startHandleX, y: handleY }, 820)
        await scene.wait(840)
        ctrl.set({ kind: 'grab' })
        setActiveHandle(side)
        await scene.wait(220)
        ctrl.set({ kind: 'grabbing', pressed: true })
        await scene.wait(140)

        if (side === 'a') {
          setStartFrac(toFrac)
        } else {
          setEndFrac(toFrac)
        }
        ctrl.move(
          { x: trackX(toFrac) + (startHandleX - trackX(fromFrac)), y: handleY },
          920,
          { straight: true },
        )
        await tween(scene, 920, (t) => setDurationSec(lerp(fromSec, toSec, t)))

        ctrl.set({ kind: 'grab', pressed: false })
        setActiveHandle(null)
        await scene.wait(240)
      }

      // 1. Trim left & right ends inward
      await dragHandle(leftHandleRef.current, 'a', 0, 0.2, TOTAL_SEC, TOTAL_SEC * 0.8)
      await dragHandle(
        rightHandleRef.current,
        'b',
        1,
        0.76,
        TOTAL_SEC * 0.8,
        TOTAL_SEC * 0.56,
      )

      // 2. Click Play button and exit stage while playhead sweeps linearly
      ctrl.set({ kind: 'arrow' })
      ctrl.move(scene.point(playBtnRef.current, 0.5, 0.5), 760)
      await scene.wait(720)
      ctrl.set({ kind: 'pointer' })
      await scene.wait(200)
      setPlayPressed(true)
      await ctrl.click(scene.wait)
      setPlayPressed(false)
      setPlayProgress(0)
      await scene.wait(220)

      ctrl.set({ kind: 'arrow' })
      ctrl.move({ x: width * 0.78, y: height + 64 }, 980)
      await tween(scene, 2800, (t) => setPlayProgress(t), (t) => t)
      await scene.wait(850)

      // 3. Soft reset to full waveform
      setPlayProgress(null)
      setStartFrac(0)
      setEndFrac(1)
      await tween(scene, 920, (t) =>
        setDurationSec(lerp(TOTAL_SEC * 0.56, TOTAL_SEC, t)),
      )
      await scene.wait(640)
    },
    () => {
      setStartFrac(0)
      setEndFrac(1)
      setDurationSec(TOTAL_SEC)
      setActiveHandle(null)
      setPlayProgress(null)
      setPlayPressed(false)
      ctrl.reset()
    },
    {
      finalState: () => {
        setStartFrac(0.2)
        setEndFrac(0.76)
        setDurationSec(TOTAL_SEC * 0.56)
      },
    },
  )

  const playing = playProgress !== null
  const playheadFrac = lerp(startFrac, endFrac, playProgress ?? 0)
  const accentColor = invertKeep ? '#ef4444' : 'var(--pt-accent)'

  const renderHandle = (
    side: 'a' | 'b',
    ref: React.RefObject<HTMLDivElement | null>,
  ) => {
    const frac = side === 'a' ? startFrac : endFrac
    return (
      <div
        ref={ref}
        className="absolute inset-y-0 flex w-2.5 items-center justify-center rounded-[4px]"
        style={{
          left: `calc(${frac * 100}% - ${side === 'a' ? 10 : 0}px)`,
          background: accentColor,
          transition: `left 920ms ${SHOWCASE_EASE}`,
        }}
      >
        <span
          className="w-[2px] rounded-full bg-white transition-[height] duration-200"
          style={{ height: activeHandle === side ? 28 : 16 }}
        />
      </div>
    )
  }

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#12151e] p-3.5 select-none"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {/* Top telemetry + live clip duration */}
      <div className="flex items-center justify-between gap-2 pt-mono text-[0.75rem] text-white/60">
        <span className="truncate">
          FADE {fadeInSec.toFixed(1)}s / {fadeOutSec.toFixed(1)}s ·{' '}
          {gainDb > 0 ? `+${gainDb}` : gainDb}dB{normalize ? ' · NORM' : ''}
        </span>
        <span className="shrink-0 text-sm font-bold text-white tabular-nums">
          {fmtClock(durationSec)}
        </span>
      </div>

      {/* 3-layer clip-path waveform stage */}
      <div className="my-2 flex min-h-0 flex-1 flex-col justify-center rounded-lg border border-white/8 bg-black/25 px-4 py-3">
        <div ref={trackRef} className="relative h-full min-h-[68px] w-full">
          {/* Layer 1: muted full waveform */}
          <WaveBarsLayer color="rgba(255,255,255,0.22)" />

          {/* Layer 2: trimmed selection clip-path */}
          <div
            className="absolute inset-0"
            style={{
              clipPath: `inset(0 ${(1 - endFrac) * 100}% 0 ${startFrac * 100}%)`,
              transition: `clip-path 920ms ${SHOWCASE_EASE}`,
            }}
          >
            <WaveBarsLayer
              color={invertKeep ? 'rgba(239,68,68,0.82)' : 'rgba(255,255,255,0.88)'}
            />
          </div>

          {/* Layer 3: live accent playback progress clip-path */}
          {playing && (
            <div
              className="absolute inset-0"
              style={{
                clipPath: `inset(0 ${(1 - playheadFrac) * 100}% 0 ${startFrac * 100}%)`,
              }}
            >
              <WaveBarsLayer color={accentColor} />
            </div>
          )}

          {/* Top & bottom selection rails */}
          <div
            className="absolute top-0 h-[2px] rounded-full"
            style={{
              left: `${startFrac * 100}%`,
              right: `${(1 - endFrac) * 100}%`,
              background: accentColor,
              transition: `left 920ms ${SHOWCASE_EASE}, right 920ms ${SHOWCASE_EASE}`,
            }}
          />
          <div
            className="absolute bottom-0 h-[2px] rounded-full"
            style={{
              left: `${startFrac * 100}%`,
              right: `${(1 - endFrac) * 100}%`,
              background: accentColor,
              transition: `left 920ms ${SHOWCASE_EASE}, right 920ms ${SHOWCASE_EASE}`,
            }}
          />

          {renderHandle('a', leftHandleRef)}
          {renderHandle('b', rightHandleRef)}

          {/* Vertical playhead needle */}
          <span
            className="pointer-events-none absolute -inset-y-1 w-[2px] rounded-full bg-white shadow-xs transition-opacity duration-150"
            style={{
              left: `${playheadFrac * 100}%`,
              opacity: playing ? 1 : 0,
            }}
          />
        </div>
      </div>

      {/* Bottom play control + drop hint */}
      <div className="flex items-center justify-between gap-2.5">
        <span
          ref={playBtnRef}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform duration-150"
          style={{
            background: accentColor,
            color: invertKeep ? '#ffffff' : 'var(--pt-accent-ink)',
            transform: playPressed ? 'scale(0.88)' : undefined,
          }}
        >
          {playing ? (
            <Pause className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
          )}
        </span>
        <span className="truncate pt-mono text-[0.75rem] text-white/60">
          {dropHint}
        </span>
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
