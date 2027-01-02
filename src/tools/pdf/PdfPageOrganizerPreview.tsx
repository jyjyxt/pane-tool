import { RotateCw, Scissors } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  AnimatedCount,
  SHOWCASE_EASE,
  ShowcaseCursor,
  useCursorState,
  useShowcaseScene,
} from '#/components/ui/CursorShowcase'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type DemoPageId = 'a1' | 'b1' | 'a2'
type DemoStage = 'idle' | 'reorder' | 'rotate' | 'split'

interface DemoPageSpec {
  id: DemoPageId
  orig: string
  accentTint: boolean
  bars: readonly number[]
}

interface DragGhostState {
  x: number
  y: number
  width: number
  height: number
  ms: number
}

const DEMO_PAGES: Record<DemoPageId, DemoPageSpec> = {
  a1: { id: 'a1', orig: 'A·P1', accentTint: false, bars: [78, 56, 68] },
  b1: { id: 'b1', orig: 'B·P1', accentTint: true, bars: [64, 84, 48] },
  a2: { id: 'a2', orig: 'A·P2', accentTint: false, bars: [72, 46, 80] },
}

const INITIAL_ORDER: readonly DemoPageId[] = ['a1', 'b1', 'a2']
const REORDERED: readonly DemoPageId[] = ['b1', 'a1', 'a2']

const PREVIEW_COPY: Record<
  LocaleId,
  {
    pagesUnit: string
    pdfUnit: (n: number) => string
    stepReorder: string
    stepRotate: string
    stepSplit: string
    partLabel: string
  }
> = {
  en: {
    pagesUnit: '3 pages',
    pdfUnit: (n) => (n === 1 ? 'PDF' : 'PDFs'),
    stepReorder: 'Reorder',
    stepRotate: 'Rotate 90°',
    stepSplit: 'Split',
    partLabel: 'CUT',
  },
  'zh-CN': {
    pagesUnit: '3 页',
    pdfUnit: () => '份 PDF',
    stepReorder: '拖拽换序',
    stepRotate: '旋转 90°',
    stepSplit: '插入拆分',
    partLabel: '拆分',
  },
  ja: {
    pagesUnit: '3 ページ',
    pdfUnit: () => 'PDF',
    stepReorder: '並替え',
    stepRotate: '90°回転',
    stepSplit: '分割',
    partLabel: '分割',
  },
}

function MiniPageSheet({
  bars,
  accentTint,
  rotation,
}: {
  bars: readonly number[]
  accentTint: boolean
  rotation: number
}) {
  return (
    <div
      className="flex h-11 w-8 flex-col justify-between rounded-[3px] border border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] p-1.5 shadow-xs"
      style={{
        transform: `rotate(${rotation}deg)`,
        transition: `transform 460ms ${SHOWCASE_EASE}`,
      }}
    >
      <span
        className="block h-1.5 w-full rounded-[1px]"
        style={{
          background: accentTint
            ? 'var(--pt-accent)'
            : 'color-mix(in srgb, var(--pt-ink) 32%, transparent)',
        }}
      />
      <div className="space-y-1">
        {bars.map((pct, idx) => (
          <span
            key={idx}
            className="block h-[2px] rounded-full"
            style={{
              width: `${pct}%`,
              background: 'color-mix(in srgb, var(--pt-ink) 22%, transparent)',
            }}
          />
        ))}
      </div>
    </div>
  )
}

export function PdfPageOrganizerPreview({
  dropTitle,
  pickPdf,
}: {
  dropTitle: string
  pickPdf: string
}) {
  const { locale } = useI18n()
  const copy = PREVIEW_COPY[locale]

  const stageRef = useRef<HTMLDivElement | null>(null)
  const slotRefs = useRef<Record<number, HTMLDivElement | null>>({})
  const rotateBtnRef = useRef<HTMLSpanElement | null>(null)
  const splitBtnRef = useRef<HTMLSpanElement | null>(null)

  const [cursor, ctrl] = useCursorState()
  const [order, setOrder] = useState<readonly DemoPageId[]>(INITIAL_ORDER)
  const [rotated, setRotated] = useState(false)
  const [splitActive, setSplitActive] = useState(false)
  const [stage, setStage] = useState<DemoStage>('idle')
  const [dragGhost, setDragGhost] = useState<DragGhostState | null>(null)
  const [shiftingFirst, setShiftingFirst] = useState(false)
  const [hoveredBtn, setHoveredBtn] = useState<'rotate' | 'split' | null>(null)
  const [pressedBtn, setPressedBtn] = useState<'rotate' | 'split' | null>(null)

  useShowcaseScene(
    stageRef,
    async (scene) => {
      const { width, height } = scene.size()
      ctrl.move({ x: width + 48, y: height * 0.78 }, 0)
      await scene.wait(420)

      // 1. Grab B·P1 (slot 1) and drag it into slot 0
      const slot0 = slotRefs.current[0]
      const slot1 = slotRefs.current[1]
      if (!slot0 || !slot1) return

      setStage('reorder')
      await ctrl.hover(scene, slot1, {
        ax: 0.54,
        ay: 0.5,
        kind: 'grab',
        ms: 820,
        dwell: 220,
      })

      const fromCenter = scene.point(slot1, 0.5, 0.5)
      const grabPt = scene.point(slot1, 0.54, 0.5)
      const toCenter = scene.point(slot0, 0.5, 0.5)
      const cardRect = slot1.getBoundingClientRect()

      ctrl.set({ kind: 'grabbing', pressed: true })
      setDragGhost({
        x: fromCenter.x,
        y: fromCenter.y,
        width: cardRect.width,
        height: cardRect.height,
        ms: 0,
      })
      await scene.wait(180)

      setDragGhost({
        x: toCenter.x,
        y: toCenter.y,
        width: cardRect.width,
        height: cardRect.height,
        ms: 860,
      })
      ctrl.move(
        {
          x: toCenter.x + (grabPt.x - fromCenter.x),
          y: toCenter.y + (grabPt.y - fromCenter.y),
        },
        860,
        { straight: true },
      )

      await scene.wait(400)
      setShiftingFirst(true)
      await scene.wait(500)

      setDragGhost(null)
      setShiftingFirst(false)
      setOrder(REORDERED)
      ctrl.set({ kind: 'grab', pressed: false })
      await scene.wait(420)

      // 2. Click RotateCw on B·P1 (now at slot 0)
      setStage('rotate')
      ctrl.set({ kind: 'arrow' })
      ctrl.move(scene.point(rotateBtnRef.current, 0.5, 0.5), 680)
      await scene.wait(630)
      ctrl.set({ kind: 'pointer' })
      setHoveredBtn('rotate')
      await scene.wait(280)
      setPressedBtn('rotate')
      await ctrl.click(scene.wait)
      setPressedBtn(null)
      setRotated(true)
      await scene.wait(360)
      setHoveredBtn(null)
      await scene.wait(280)

      // 3. Click Scissors on #2 (A·P1, now at slot 1) to insert split cut
      setStage('split')
      ctrl.set({ kind: 'arrow' })
      ctrl.move(scene.point(splitBtnRef.current, 0.5, 0.5), 720)
      await scene.wait(670)
      ctrl.set({ kind: 'pointer' })
      setHoveredBtn('split')
      await scene.wait(280)
      setPressedBtn('split')
      await ctrl.click(scene.wait)
      setPressedBtn(null)
      setSplitActive(true)
      await scene.wait(360)
      setHoveredBtn(null)

      // 4. Glide cursor offstage and hold final storyboard
      ctrl.set({ kind: 'arrow' })
      ctrl.move({ x: width + 56, y: height * 0.72 }, 920)
      await scene.wait(2500)

      // 5. Softly reset for next loop
      setSplitActive(false)
      setRotated(false)
      setOrder(INITIAL_ORDER)
      setStage('idle')
      await scene.wait(850)
    },
    () => {
      setOrder(INITIAL_ORDER)
      setRotated(false)
      setSplitActive(false)
      setStage('idle')
      setDragGhost(null)
      setShiftingFirst(false)
      setHoveredBtn(null)
      setPressedBtn(null)
      ctrl.reset()
    },
    {
      finalState: () => {
        setOrder(REORDERED)
        setRotated(true)
        setSplitActive(true)
        setStage('split')
      },
    },
  )

  const outputFiles = splitActive ? 2 : 1
  const carryingB1 = dragGhost !== null

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5 select-none"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {/* Top status & active-step strip */}
      <div className="flex items-center justify-between gap-2 pt-mono text-[0.75rem]">
        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-0.5 font-semibold whitespace-nowrap text-[var(--pt-ink)]">
          <span>{copy.pagesUnit}</span>
          <span className="text-[var(--pt-ink-muted)]">·</span>
          <span className="text-[var(--pt-accent)]">
            <AnimatedCount value={outputFiles} /> {copy.pdfUnit(outputFiles)}
          </span>
        </div>

        <div className="inline-flex min-w-0 items-center gap-2 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-0.5 whitespace-nowrap">
          <span className="flex items-center gap-1">
            {(['reorder', 'rotate', 'split'] as const).map((step, i) => {
              const currentIdx =
                stage === 'reorder'
                  ? 0
                  : stage === 'rotate'
                    ? 1
                    : stage === 'split'
                      ? 2
                      : -1
              const active = i <= currentIdx
              return (
                <span
                  key={step}
                  className="h-1.5 w-1.5 rounded-full transition-colors duration-200"
                  style={{
                    background: active
                      ? 'var(--pt-accent)'
                      : 'var(--pt-border-strong)',
                  }}
                />
              )
            })}
          </span>
          <span className="truncate font-semibold text-[var(--pt-ink-soft)]">
            {stage === 'reorder'
              ? copy.stepReorder
              : stage === 'rotate'
                ? copy.stepRotate
                : stage === 'split'
                  ? copy.stepSplit
                  : copy.stepReorder}
          </span>
        </div>
      </div>

      {/* 3-card storyboard grid */}
      <div className="relative my-2.5 grid flex-1 grid-cols-3 gap-2.5">
        {order.map((pageId, idx) => {
          const page = DEMO_PAGES[pageId]
          const isB1 = pageId === 'b1'
          const isDimmedSlot = carryingB1 && isB1
          const cardRot = isB1 && rotated ? 90 : 0
          const isSplitOwner = idx === 1
          const shiftRight = shiftingFirst && idx === 0

          return (
            <div
              key={pageId}
              ref={(el) => {
                slotRefs.current[idx] = el
              }}
              className="relative flex flex-col justify-between rounded-lg border p-2"
              style={{
                borderStyle: isDimmedSlot ? 'dashed' : 'solid',
                borderColor:
                  isB1 && !isDimmedSlot
                    ? 'var(--pt-accent)'
                    : 'var(--pt-border)',
                background:
                  isB1 && !isDimmedSlot
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-surface)',
                opacity: isDimmedSlot ? 0.28 : shiftRight ? 0.72 : 1,
                transform: shiftRight ? 'translateX(10px)' : undefined,
                transition: isDimmedSlot
                  ? 'opacity 180ms ease-out, border-color 180ms ease-out'
                  : `transform 360ms ${SHOWCASE_EASE}, border-color 220ms ease-out, background-color 220ms ease-out`,
              }}
            >
              <div className="flex items-center justify-between pt-mono text-[0.75rem] font-bold">
                <span className="text-[var(--pt-accent)]">#{idx + 1}</span>
                <span className="text-[var(--pt-ink-muted)]">{page.orig}</span>
              </div>

              <div className="my-auto flex items-center justify-center py-1">
                <MiniPageSheet
                  bars={page.bars}
                  accentTint={page.accentTint}
                  rotation={cardRot}
                />
              </div>

              <div className="flex items-center justify-between gap-1 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                <span className="tabular-nums">{cardRot}°</span>
                <div className="flex items-center gap-1">
                  <span
                    ref={isB1 ? rotateBtnRef : undefined}
                    className="inline-flex h-5 w-5 items-center justify-center rounded border transition-all duration-150"
                    style={{
                      borderColor:
                        isB1 && (hoveredBtn === 'rotate' || rotated)
                          ? 'var(--pt-accent)'
                          : 'var(--pt-border)',
                      background:
                        isB1 && hoveredBtn === 'rotate'
                          ? 'var(--pt-accent)'
                          : isB1 && rotated
                            ? 'var(--pt-surface)'
                            : 'var(--pt-surface-alt)',
                      color:
                        isB1 && hoveredBtn === 'rotate'
                          ? 'var(--pt-accent-ink)'
                          : isB1 && rotated
                            ? 'var(--pt-accent)'
                            : 'var(--pt-ink-muted)',
                      transform:
                        isB1 && pressedBtn === 'rotate'
                          ? 'scale(0.88)'
                          : undefined,
                    }}
                  >
                    <RotateCw className="h-3 w-3" />
                  </span>

                  <span
                    ref={isSplitOwner ? splitBtnRef : undefined}
                    className="inline-flex h-5 w-5 items-center justify-center rounded border transition-all duration-150"
                    style={{
                      borderColor:
                        isSplitOwner && (hoveredBtn === 'split' || splitActive)
                          ? 'var(--pt-accent)'
                          : 'var(--pt-border)',
                      background:
                        isSplitOwner && (hoveredBtn === 'split' || splitActive)
                          ? 'var(--pt-accent)'
                          : 'var(--pt-surface-alt)',
                      color:
                        isSplitOwner && (hoveredBtn === 'split' || splitActive)
                          ? 'var(--pt-accent-ink)'
                          : 'var(--pt-ink-muted)',
                      transform:
                        isSplitOwner && pressedBtn === 'split'
                          ? 'scale(0.88)'
                          : undefined,
                    }}
                  >
                    <Scissors className="h-3 w-3" />
                  </span>
                </div>
              </div>
            </div>
          )
        })}

        {/* Vertical split cut line between slot #2 and slot #3 */}
        <div
          className="pointer-events-none absolute inset-y-1 left-[calc(66.667%+1.5px)] z-10 flex flex-col items-center justify-center transition-[opacity,transform] duration-300"
          style={{
            opacity: splitActive ? 1 : 0,
            transform: `translateX(-50%) scaleY(${splitActive ? 1 : 0.6})`,
            transitionTimingFunction: SHOWCASE_EASE,
          }}
        >
          <span className="h-full border-l-2 border-dashed border-[var(--pt-accent)]" />
          <span className="absolute rounded-full bg-[var(--pt-accent)] px-1.5 py-0.5 pt-mono text-[0.75rem] leading-none font-bold text-[var(--pt-accent-ink)] shadow-xs">
            {copy.partLabel}
          </span>
        </div>
      </div>

      {/* Bottom drop prompt */}
      <div className="flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
        <span className="truncate">{dropTitle}</span>
        <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
          {pickPdf} →
        </span>
      </div>

      {/* Elevated dragged card ghost */}
      {dragGhost && (
        <div
          className="pointer-events-none absolute top-0 left-0 z-15 flex flex-col justify-between rounded-lg border-2 border-[var(--pt-accent)] bg-[var(--pt-surface)] p-2 shadow-lg"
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
            <span className="text-[var(--pt-ink-muted)]">B·P1</span>
          </div>
          <div className="my-auto flex items-center justify-center py-1">
            <MiniPageSheet
              bars={DEMO_PAGES.b1.bars}
              accentTint={DEMO_PAGES.b1.accentTint}
              rotation={0}
            />
          </div>
          <div className="flex items-center justify-between gap-1 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
            <span className="tabular-nums">0°</span>
            <div className="flex items-center gap-1">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]">
                <RotateCw className="h-3 w-3" />
              </span>
              <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]">
                <Scissors className="h-3 w-3" />
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Animated showcase cursor */}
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
