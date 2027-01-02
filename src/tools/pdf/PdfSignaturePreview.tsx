import { Check } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  SHOWCASE_EASE,
  ShowcaseCursor,
  useCursorState,
  useShowcaseScene,
} from '#/components/ui/CursorShowcase'

interface FloatingStamp {
  kind: 'sig' | 'seal'
  x: number
  y: number
  ms: number
}

export function PdfSignaturePreview({
  drawColor,
  typeColor,
}: {
  drawColor: string
  typeColor: string
}) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const sigTrayRef = useRef<HTMLSpanElement | null>(null)
  const sealTrayRef = useRef<HTMLSpanElement | null>(null)
  const sigSlotRef = useRef<HTMLDivElement | null>(null)
  const sealSlotRef = useRef<HTMLDivElement | null>(null)

  const [cursor, ctrl] = useCursorState()
  const [sigPlaced, setSigPlaced] = useState(false)
  const [sealPlaced, setSealPlaced] = useState(false)
  const [sealPop, setSealPop] = useState(false)
  const [floating, setFloating] = useState<FloatingStamp | null>(null)

  const sealColor = typeColor === '#111827' ? '#DC2626' : typeColor

  useShowcaseScene(
    stageRef,
    async (scene) => {
      const { width, height } = scene.size()
      ctrl.move({ x: width + 48, y: height * 0.78 }, 0)
      await scene.wait(450)

      // 1. Grab handwritten signature from tray and place on contract line
      const sigTray = sigTrayRef.current
      const sigSlot = sigSlotRef.current
      if (!sigTray || !sigSlot) return

      await ctrl.hover(scene, sigTray, {
        ax: 0.5,
        ay: 0.5,
        kind: 'grab',
        ms: 800,
        dwell: 220,
      })

      const sigFrom = scene.point(sigTray, 0.5, 0.5)
      const sigTo = scene.point(sigSlot, 0.5, 0.42)
      ctrl.set({ kind: 'grabbing', pressed: true })
      setFloating({ kind: 'sig', x: sigFrom.x, y: sigFrom.y, ms: 0 })
      await scene.wait(160)

      setFloating({ kind: 'sig', x: sigTo.x, y: sigTo.y, ms: 820 })
      ctrl.move(sigTo, 820, { straight: true })
      await scene.wait(860)

      setFloating(null)
      setSigPlaced(true)
      ctrl.set({ kind: 'grab', pressed: false })
      await scene.wait(360)

      // 2. Grab circular SEAL from tray and stamp onto right box
      const sealTray = sealTrayRef.current
      const sealSlot = sealSlotRef.current
      if (!sealTray || !sealSlot) return

      ctrl.set({ kind: 'arrow' })
      await ctrl.hover(scene, sealTray, {
        ax: 0.5,
        ay: 0.5,
        kind: 'grab',
        ms: 680,
        dwell: 220,
      })

      const sealFrom = scene.point(sealTray, 0.5, 0.5)
      const sealTo = scene.point(sealSlot, 0.5, 0.5)
      ctrl.set({ kind: 'grabbing', pressed: true })
      setFloating({ kind: 'seal', x: sealFrom.x, y: sealFrom.y, ms: 0 })
      await scene.wait(160)

      setFloating({ kind: 'seal', x: sealTo.x, y: sealTo.y, ms: 820 })
      ctrl.move(sealTo, 820, { straight: true })
      await scene.wait(850)

      setFloating(null)
      setSealPlaced(true)
      setSealPop(true)
      await scene.wait(180)
      setSealPop(false)
      ctrl.set({ kind: 'arrow', pressed: false })

      // 3. Exit stage and hold signed contract
      ctrl.move({ x: width + 56, y: height * 0.72 }, 920)
      await scene.wait(2500)

      // Soft reset
      setSealPlaced(false)
      setSigPlaced(false)
      await scene.wait(800)
    },
    () => {
      setSigPlaced(false)
      setSealPlaced(false)
      setSealPop(false)
      setFloating(null)
      ctrl.reset()
    },
    {
      finalState: () => {
        setSigPlaced(true)
        setSealPlaced(true)
      },
    },
  )

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative flex aspect-[16/10] w-full flex-col items-center justify-between overflow-hidden border border-[var(--pt-border)] bg-[#23262d] p-3.5 select-none"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {/* Crisp white contract page */}
      <div className="flex w-[84%] flex-1 flex-col justify-between rounded-[3px] bg-white p-3 shadow-lg">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 space-y-1.5">
            <div className="h-2 w-2/3 rounded-sm bg-slate-800" />
            <div className="h-1.5 w-full rounded-sm bg-slate-300" />
            <div className="h-1.5 w-5/6 rounded-sm bg-slate-300" />
          </div>
          <span
            className="inline-flex h-5 items-center gap-1 rounded-full px-2 pt-mono text-[0.75rem] font-bold transition-all duration-300"
            style={{
              background:
                sigPlaced && sealPlaced ? 'rgba(16, 185, 129, 0.14)' : '#f1f5f9',
              color: sigPlaced && sealPlaced ? '#059669' : '#64748b',
            }}
          >
            {sigPlaced && sealPlaced && <Check className="h-3 w-3 stroke-[3]" />}
            <span>{sigPlaced && sealPlaced ? 'SIGNED' : 'DRAFT'}</span>
          </span>
        </div>

        {/* Signature & Seal target boxes */}
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <div
            ref={sigSlotRef}
            className="flex min-h-[58px] flex-col justify-end rounded border p-2 transition-colors duration-200"
            style={{
              borderColor: sigPlaced ? 'var(--pt-accent)' : '#cbd5e1',
              borderStyle: sigPlaced ? 'solid' : 'dashed',
              background: '#f8fafc',
            }}
          >
            <span
              className="font-serif text-base leading-none italic transition-opacity duration-200"
              style={{ color: drawColor, opacity: sigPlaced ? 1 : 0 }}
            >
              Alex Morgan
            </span>
            <div className="mt-1 h-px w-full bg-slate-400" />
            <span className="mt-0.5 pt-mono text-[0.75rem] text-slate-400">
              SIGNATURE
            </span>
          </div>

          <div
            ref={sealSlotRef}
            className="flex min-h-[58px] items-center justify-center rounded border p-1.5 transition-colors duration-200"
            style={{
              borderColor: sealPlaced ? sealColor : '#cbd5e1',
              borderStyle: sealPlaced ? 'solid' : 'dashed',
              background: '#f8fafc',
            }}
          >
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 pt-mono text-[0.75rem] font-extrabold transition-all duration-200"
              style={{
                borderColor: sealColor,
                color: sealColor,
                opacity: sealPlaced ? 1 : 0,
                transform: sealPop
                  ? 'scale(1.16) rotate(-8deg)'
                  : sealPlaced
                    ? 'scale(1) rotate(-6deg)'
                    : 'scale(0.8)',
                transitionTimingFunction: SHOWCASE_EASE,
              }}
            >
              SEAL
            </div>
          </div>
        </div>
      </div>

      {/* Bottom mini stamp tray */}
      <div className="mt-2.5 flex items-center gap-2 rounded-full border border-white/12 bg-black/35 px-2.5 py-1">
        <span
          ref={sigTrayRef}
          className="rounded-full bg-white px-2.5 py-0.5 font-serif text-xs italic shadow-xs transition-opacity duration-200"
          style={{
            color: drawColor,
            opacity: floating?.kind === 'sig' || sigPlaced ? 0.35 : 1,
          }}
        >
          Alex Morgan
        </span>
        <span
          ref={sealTrayRef}
          className="rounded-full border bg-white px-2.5 py-0.5 pt-mono text-[0.75rem] font-extrabold shadow-xs transition-opacity duration-200"
          style={{
            borderColor: sealColor,
            color: sealColor,
            opacity: floating?.kind === 'seal' || sealPlaced ? 0.35 : 1,
          }}
        >
          SEAL
        </span>
      </div>

      {/* Floating dragged signature / seal */}
      {floating && (
        <div
          className="pointer-events-none absolute top-0 left-0 z-15"
          style={{
            transform: `translate(${floating.x}px, ${floating.y}px) translate(-50%, -50%) scale(1.06)`,
            transition:
              floating.ms > 0
                ? `transform ${floating.ms}ms ${SHOWCASE_EASE}`
                : 'none',
          }}
        >
          {floating.kind === 'sig' ? (
            <span
              className="rounded bg-white/95 px-2 py-0.5 font-serif text-base whitespace-nowrap italic shadow-md"
              style={{ color: drawColor }}
            >
              Alex Morgan
            </span>
          ) : (
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 bg-white/90 pt-mono text-[0.75rem] font-extrabold shadow-md"
              style={{ borderColor: sealColor, color: sealColor }}
            >
              SEAL
            </div>
          )}
        </div>
      )}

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
