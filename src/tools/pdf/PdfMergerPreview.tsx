import { Check, Layers } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  AnimatedCount,
  SHOWCASE_EASE,
  ShowcaseCursor,
  tween,
  useCursorState,
  useShowcaseScene,
} from '#/components/ui/CursorShowcase'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type MergeDocId = 'd1' | 'd2' | 'd3'

interface MergeDocSpec {
  id: MergeDocId
  name: string
  range: string
  pages: number
  accentTint: boolean
}

interface DragGhost {
  x: number
  y: number
  width: number
  height: number
  ms: number
}

const DOCS: Record<MergeDocId, MergeDocSpec> = {
  d1: { id: 'd1', name: 'proposal.pdf', range: '1–4', pages: 4, accentTint: false },
  d2: { id: 'd2', name: 'budget.pdf', range: '1–5', pages: 5, accentTint: true },
  d3: { id: 'd3', name: 'appendix.pdf', range: 'all', pages: 3, accentTint: false },
}

const INITIAL_ORDER: readonly MergeDocId[] = ['d1', 'd2', 'd3']
const REORDERED: readonly MergeDocId[] = ['d2', 'd1', 'd3']

const PREVIEW_COPY: Record<
  LocaleId,
  {
    filesLabel: string
    mergedLabel: string
    mergeBtn: string
    mergedBtn: string
  }
> = {
  en: {
    filesLabel: '3 PDFs',
    mergedLabel: '1 PDF',
    mergeBtn: 'Merge',
    mergedBtn: 'Merged',
  },
  'zh-CN': {
    filesLabel: '3 份 PDF',
    mergedLabel: '1 份 PDF',
    mergeBtn: '合并',
    mergedBtn: '已合并',
  },
  ja: {
    filesLabel: '3 PDF',
    mergedLabel: '1 PDF',
    mergeBtn: '結合',
    mergedBtn: '結合済',
  },
}

export function PdfMergerPreview({
  dropTitle,
  pickFiles,
}: {
  dropTitle: string
  pickFiles: string
}) {
  const { locale } = useI18n()
  const copy = PREVIEW_COPY[locale]

  const stageRef = useRef<HTMLDivElement | null>(null)
  const slotRefs = useRef<Record<number, HTMLDivElement | null>>({})
  const mergeBtnRef = useRef<HTMLSpanElement | null>(null)

  const [cursor, ctrl] = useCursorState()
  const [order, setOrder] = useState<readonly MergeDocId[]>(INITIAL_ORDER)
  const [dragGhost, setDragGhost] = useState<DragGhost | null>(null)
  const [shiftingFirst, setShiftingFirst] = useState(false)
  const [btnHovered, setBtnHovered] = useState(false)
  const [btnPressed, setBtnPressed] = useState(false)
  const [progress, setProgress] = useState(0)
  const [merged, setMerged] = useState(false)

  useShowcaseScene(
    stageRef,
    async (scene) => {
      const { width, height } = scene.size()
      ctrl.move({ x: width + 48, y: height * 0.74 }, 0)
      await scene.wait(440)

      // 1. Drag budget.pdf (slot 1) into slot 0
      const slot0 = slotRefs.current[0]
      const slot1 = slotRefs.current[1]
      if (!slot0 || !slot1) return

      await ctrl.hover(scene, slot1, {
        ax: 0.52,
        ay: 0.52,
        kind: 'grab',
        ms: 820,
        dwell: 220,
      })

      const fromCenter = scene.point(slot1, 0.5, 0.5)
      const grabPt = scene.point(slot1, 0.52, 0.52)
      const toCenter = scene.point(slot0, 0.5, 0.5)
      const rect = slot1.getBoundingClientRect()

      ctrl.set({ kind: 'grabbing', pressed: true })
      setDragGhost({
        x: fromCenter.x,
        y: fromCenter.y,
        width: rect.width,
        height: rect.height,
        ms: 0,
      })
      await scene.wait(180)

      setDragGhost({
        x: toCenter.x,
        y: toCenter.y,
        width: rect.width,
        height: rect.height,
        ms: 840,
      })
      ctrl.move(
        {
          x: toCenter.x + (grabPt.x - fromCenter.x),
          y: toCenter.y + (grabPt.y - fromCenter.y),
        },
        840,
        { straight: true },
      )

      await scene.wait(380)
      setShiftingFirst(true)
      await scene.wait(500)

      setDragGhost(null)
      setShiftingFirst(false)
      setOrder(REORDERED)
      ctrl.set({ kind: 'grab', pressed: false })
      await scene.wait(380)

      // 2. Click Merge button
      ctrl.set({ kind: 'arrow' })
      ctrl.move(scene.point(mergeBtnRef.current, 0.5, 0.55), 760)
      await scene.wait(710)
      ctrl.set({ kind: 'pointer' })
      setBtnHovered(true)
      await scene.wait(260)
      setBtnPressed(true)
      await ctrl.click(scene.wait)
      setBtnPressed(false)

      // Sweep merge progress bar and glide cursor away
      ctrl.set({ kind: 'arrow' })
      ctrl.move({ x: width + 56, y: height * 0.66 }, 940)
      await tween(scene, 720, (t) => setProgress(t))
      setMerged(true)
      setBtnHovered(false)

      await scene.wait(2400)

      // Soft reset
      setMerged(false)
      setProgress(0)
      setOrder(INITIAL_ORDER)
      await scene.wait(820)
    },
    () => {
      setOrder(INITIAL_ORDER)
      setDragGhost(null)
      setShiftingFirst(false)
      setBtnHovered(false)
      setBtnPressed(false)
      setProgress(0)
      setMerged(false)
      ctrl.reset()
    },
    {
      finalState: () => {
        setOrder(REORDERED)
        setProgress(1)
        setMerged(true)
      },
    },
  )

  const carryingD2 = dragGhost !== null

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5 select-none"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {/* Top queue readout & merge button */}
      <div className="flex items-center justify-between gap-2 pt-mono text-[0.75rem]">
        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-0.5 font-semibold whitespace-nowrap text-[var(--pt-ink)]">
          <span style={{ color: merged ? 'var(--pt-accent)' : undefined }}>
            {merged ? copy.mergedLabel : copy.filesLabel}
          </span>
          <span className="text-[var(--pt-ink-muted)]">·</span>
          <span className="text-[var(--pt-accent)] tabular-nums">
            <AnimatedCount value={12} />P
          </span>
        </div>

        <span
          ref={mergeBtnRef}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold whitespace-nowrap transition-all duration-200"
          style={{
            borderColor:
              merged || btnHovered ? 'var(--pt-accent)' : 'var(--pt-border)',
            background:
              merged || btnHovered
                ? 'var(--pt-accent)'
                : 'var(--pt-surface)',
            color:
              merged || btnHovered
                ? 'var(--pt-accent-ink)'
                : 'var(--pt-ink-soft)',
            transform: btnPressed ? 'scale(0.93)' : undefined,
          }}
        >
          {merged ? (
            <>
              <Check className="h-3 w-3 stroke-[2.5]" />
              <span>{copy.mergedBtn}</span>
            </>
          ) : (
            <>
              <Layers className="h-3 w-3" />
              <span>{copy.mergeBtn}</span>
            </>
          )}
        </span>
      </div>

      {/* 3-document merge queue */}
      <div className="relative my-2.5 grid flex-1 grid-cols-3 items-center gap-2.5">
        {order.map((id, idx) => {
          const doc = DOCS[id]
          const isD2 = id === 'd2'
          const isDimmed = carryingD2 && isD2
          const shiftRight = shiftingFirst && idx === 0

          return (
            <div
              key={id}
              ref={(el) => {
                slotRefs.current[idx] = el
              }}
              className="flex h-full max-h-[120px] flex-col justify-between rounded-lg border p-2.5 shadow-xs"
              style={{
                borderStyle: isDimmed ? 'dashed' : 'solid',
                borderColor:
                  merged || (isD2 && !isDimmed)
                    ? 'var(--pt-accent)'
                    : 'var(--pt-border)',
                background:
                  merged || (isD2 && !isDimmed)
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-surface)',
                opacity: isDimmed ? 0.28 : shiftRight ? 0.72 : 1,
                transform: shiftRight ? 'translateX(10px)' : undefined,
                transition: isDimmed
                  ? 'opacity 180ms ease-out, border-color 180ms ease-out'
                  : `transform 360ms ${SHOWCASE_EASE}, border-color 220ms ease-out, background-color 220ms ease-out`,
              }}
            >
              <div className="flex items-center justify-between pt-mono text-[0.75rem] font-bold">
                <span className="text-[var(--pt-accent)]">#{idx + 1}</span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-1.5 text-[var(--pt-ink-muted)]">
                  {doc.range}
                </span>
              </div>

              <div className="space-y-1.5">
                <div
                  className="h-1.5 w-full rounded"
                  style={{
                    background: doc.accentTint
                      ? 'var(--pt-accent)'
                      : 'var(--pt-border-strong)',
                  }}
                />
                <div className="h-1.5 w-3/4 rounded bg-[var(--pt-border)]" />
              </div>

              <div className="flex items-center justify-between gap-1 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                <span className="truncate">{doc.name}</span>
                {merged && (
                  <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.5] text-[var(--pt-accent)]" />
                )}
              </div>
            </div>
          )
        })}

        {/* Slim merge sweep bar along bottom edge of queue */}
        <div className="pointer-events-none absolute right-0 -bottom-1.5 left-0 h-[3px] overflow-hidden rounded-full bg-[var(--pt-border)]/60">
          <div
            className="h-full rounded-full bg-[var(--pt-accent)]"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>

      {/* Bottom drop prompt */}
      <div className="flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
        <span className="truncate">{dropTitle}</span>
        <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
          {pickFiles} →
        </span>
      </div>

      {/* Lifted drag ghost */}
      {dragGhost && (
        <div
          className="pointer-events-none absolute top-0 left-0 z-15 flex flex-col justify-between rounded-lg border-2 border-[var(--pt-accent)] bg-[var(--pt-surface)] p-2.5 shadow-lg"
          style={{
            width: dragGhost.width,
            height: dragGhost.height,
            transform: `translate(${dragGhost.x - dragGhost.width / 2}px, ${dragGhost.y - dragGhost.height / 2}px) scale(1.02) rotate(-1deg)`,
            transition:
              dragGhost.ms > 0
                ? `transform ${dragGhost.ms}ms ${SHOWCASE_EASE}`
                : 'none',
          }}
        >
          <div className="flex items-center justify-between pt-mono text-[0.75rem] font-bold">
            <span className="text-[var(--pt-accent)]">#2</span>
            <span className="rounded bg-[var(--pt-surface-alt)] px-1.5 text-[var(--pt-ink-muted)]">
              {DOCS.d2.range}
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="h-1.5 w-full rounded bg-[var(--pt-accent)]" />
            <div className="h-1.5 w-3/4 rounded bg-[var(--pt-border)]" />
          </div>
          <span className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
            {DOCS.d2.name}
          </span>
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
