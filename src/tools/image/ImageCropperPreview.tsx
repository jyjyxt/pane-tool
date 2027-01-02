import { useRef, useState } from 'react'
import {
  ShowcaseCursor,
  lerp,
  tween,
  useCursorState,
  useShowcaseScene,
} from '#/components/ui/CursorShowcase'

interface CropBox {
  x: number
  y: number
  w: number
  h: number
}

const INITIAL_BOX: CropBox = { x: 10, y: 10, w: 80, h: 78 }
const TIGHT_BOX: CropBox = { x: 10, y: 10, w: 54, h: 66 }
const CENTERED_BOX: CropBox = { x: 23, y: 17, w: 54, h: 66 }

export function ImageCropperPreview({
  aspect,
  circleMask,
  aspectFreeLabel,
}: {
  aspect: string
  circleMask: boolean
  aspectFreeLabel: string
}) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const handleRef = useRef<HTMLSpanElement | null>(null)

  const [cursor, ctrl] = useCursorState()
  const [box, setBox] = useState<CropBox>(INITIAL_BOX)
  const [activeHandle, setActiveHandle] = useState(false)

  useShowcaseScene(
    stageRef,
    async (scene) => {
      const { width, height } = scene.size()
      ctrl.move({ x: width + 48, y: height * 0.8 }, 0)
      await scene.wait(460)

      // 1. Grab bottom-right corner handle and tighten crop frame
      const handleEl = handleRef.current
      if (!handleEl) return

      ctrl.move(scene.point(handleEl, 0.5, 0.5), 860)
      await scene.wait(860)
      ctrl.set({ kind: 'grab' })
      setActiveHandle(true)
      await scene.wait(200)
      ctrl.set({ kind: 'grabbing', pressed: true })
      await scene.wait(140)

      await tween(scene, 1050, (t) => {
        const next: CropBox = {
          x: lerp(INITIAL_BOX.x, TIGHT_BOX.x, t),
          y: lerp(INITIAL_BOX.y, TIGHT_BOX.y, t),
          w: lerp(INITIAL_BOX.w, TIGHT_BOX.w, t),
          h: lerp(INITIAL_BOX.h, TIGHT_BOX.h, t),
        }
        setBox(next)
        ctrl.move(
          {
            x: ((next.x + next.w) / 100) * width,
            y: ((next.y + next.h) / 100) * height,
          },
          0,
          { straight: true },
        )
      })

      setActiveHandle(false)
      ctrl.set({ kind: 'grab', pressed: false })
      await scene.wait(320)

      // 2. Grab inside crop box and pan to center the subject
      const frameEl = frameRef.current
      if (!frameEl) return

      ctrl.set({ kind: 'arrow' })
      const startCenter = scene.point(frameEl, 0.5, 0.5)
      ctrl.move(startCenter, 540)
      await scene.wait(540)
      ctrl.set({ kind: 'grab' })
      await scene.wait(160)
      ctrl.set({ kind: 'grabbing', pressed: true })
      await scene.wait(120)

      await tween(scene, 780, (t) => {
        const next: CropBox = {
          x: lerp(TIGHT_BOX.x, CENTERED_BOX.x, t),
          y: lerp(TIGHT_BOX.y, CENTERED_BOX.y, t),
          w: CENTERED_BOX.w,
          h: CENTERED_BOX.h,
        }
        setBox(next)
        ctrl.move(
          {
            x: ((next.x + next.w / 2) / 100) * width,
            y: ((next.y + next.h / 2) / 100) * height,
          },
          0,
          { straight: true },
        )
      })

      ctrl.set({ kind: 'arrow', pressed: false })
      await scene.wait(240)

      // 3. Glide offstage and hold cropped composition
      ctrl.move({ x: width + 56, y: height * 0.72 }, 920)
      await scene.wait(2400)

      // Softly expand back to full frame
      await tween(scene, 820, (t) => {
        setBox({
          x: lerp(CENTERED_BOX.x, INITIAL_BOX.x, t),
          y: lerp(CENTERED_BOX.y, INITIAL_BOX.y, t),
          w: lerp(CENTERED_BOX.w, INITIAL_BOX.w, t),
          h: lerp(CENTERED_BOX.h, INITIAL_BOX.h, t),
        })
      })
      await scene.wait(640)
    },
    () => {
      setBox(INITIAL_BOX)
      setActiveHandle(false)
      ctrl.reset()
    },
    {
      finalState: () => {
        setBox(CENTERED_BOX)
      },
    },
  )

  const pxW = Math.round((box.w / 100) * 1920)
  const pxH = Math.round((box.h / 100) * 1200)
  const rightInset = Math.max(0, 100 - (box.x + box.w))
  const bottomInset = Math.max(0, 100 - (box.y + box.h))

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative aspect-[16/10] w-full overflow-hidden border border-white/10 bg-[#141720] select-none"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {/* Dimmed full-bleed background photo */}
      <img
        src="/demo/tools/resizer-studio.webp"
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-32"
      />

      {/* Bright photo revealed cleanly via clip-path */}
      <img
        src="/demo/tools/resizer-studio.webp"
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        style={{
          clipPath: circleMask
            ? `ellipse(${box.w / 2}% ${box.h / 2}% at ${box.x + box.w / 2}% ${box.y + box.h / 2}%)`
            : `inset(${box.y}% ${rightInset}% ${bottomInset}% ${box.x}%)`,
        }}
      />

      {/* Live crop rectangle + rule-of-thirds grid + corner brackets */}
      <div
        ref={frameRef}
        className="absolute border-2 border-[var(--pt-accent)]"
        style={{
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
          height: `${box.h}%`,
          borderRadius: circleMask ? '9999px' : '2px',
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-45"
          style={{
            borderRadius: circleMask ? '9999px' : undefined,
            overflow: 'hidden',
          }}
        >
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="border border-white/45" />
          ))}
        </div>

        {/* Corner ticks */}
        {!circleMask && (
          <>
            <span className="absolute -top-1 -left-1 h-2.5 w-2.5 rounded-[1px] bg-white shadow-xs" />
            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-[1px] bg-white shadow-xs" />
            <span className="absolute -bottom-1 -left-1 h-2.5 w-2.5 rounded-[1px] bg-white shadow-xs" />
          </>
        )}

        {/* Active bottom-right drag handle */}
        <span
          ref={handleRef}
          className="absolute -right-1.5 -bottom-1.5 h-3 w-3 rounded-[2px] border border-[var(--pt-accent)] bg-white shadow-sm transition-transform duration-150"
          style={{ transform: activeHandle ? 'scale(1.25)' : undefined }}
        />

        {/* Center badge */}
        <span className="absolute top-1.5 left-1.5 rounded bg-black/72 px-1.5 py-0.5 pt-mono text-[0.75rem] leading-none font-bold text-white tabular-nums">
          {pxW} × {pxH}
        </span>
        <span className="absolute right-1.5 bottom-1.5 rounded bg-black/72 px-1.5 py-0.5 pt-mono text-[0.75rem] leading-none font-semibold text-white/90">
          {circleMask ? '1:1 ●' : aspect === 'free' ? aspectFreeLabel : aspect}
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
