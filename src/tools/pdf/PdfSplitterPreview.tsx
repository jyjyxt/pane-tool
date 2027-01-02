import { Check, Scissors } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  AnimatedCount,
  SHOWCASE_EASE,
  ShowcaseCursor,
  useCursorState,
  useShowcaseScene,
} from '#/components/ui/CursorShowcase'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SplitPreviewMode = 'extract' | 'burst' | 'every-n'

const TARGET_PICKS = [2, 3, 5] as const

const PREVIEW_COPY: Record<
  LocaleId,
  {
    selected: string
    extractBtn: string
    extractedBtn: string
    zipBtn: string
    readyZip: string
    rangeLabel: string
  }
> = {
  en: {
    selected: 'picked',
    extractBtn: 'Extract',
    extractedBtn: '1 PDF ready',
    zipBtn: 'Split ZIP',
    readyZip: 'ZIP ready',
    rangeLabel: 'Range',
  },
  'zh-CN': {
    selected: '已选',
    extractBtn: '提取',
    extractedBtn: '已生成 PDF',
    zipBtn: '拆分 ZIP',
    readyZip: '已打包 ZIP',
    rangeLabel: '页码',
  },
  ja: {
    selected: '選択',
    extractBtn: '抽出',
    extractedBtn: 'PDF 作成済',
    zipBtn: '分割 ZIP',
    readyZip: 'ZIP 作成済',
    rangeLabel: '範囲',
  },
}

function formatRange(picks: readonly number[]): string {
  if (picks.length === 0) return '—'
  const sorted = [...picks].sort((a, b) => a - b)
  const parts: string[] = []
  let start = sorted[0]
  let end = sorted[0]
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i]
    } else {
      parts.push(start === end ? `${start}` : `${start}-${end}`)
      start = sorted[i]
      end = sorted[i]
    }
  }
  parts.push(start === end ? `${start}` : `${start}-${end}`)
  return parts.join(', ')
}

export function PdfSplitterPreview({
  mode,
  everyN,
  dropTitle,
  pickPdf,
}: {
  mode: SplitPreviewMode
  everyN: number
  dropTitle: string
  pickPdf: string
}) {
  const { locale } = useI18n()
  const copy = PREVIEW_COPY[locale]

  const stageRef = useRef<HTMLDivElement | null>(null)
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({})
  const actionBtnRef = useRef<HTMLSpanElement | null>(null)
  const modeRef = useRef(mode)

  useEffect(() => {
    modeRef.current = mode
  }, [mode])

  const [cursor, ctrl] = useCursorState()
  const [picked, setPicked] = useState<number[]>([])
  const [hoveredPage, setHoveredPage] = useState<number | null>(null)
  const [actionHovered, setActionHovered] = useState(false)
  const [actionPressed, setActionPressed] = useState(false)
  const [done, setDone] = useState(false)

  useShowcaseScene(
    stageRef,
    async (scene) => {
      const { width, height } = scene.size()
      ctrl.move({ x: width + 48, y: height * 0.42 }, 0)
      await scene.wait(440)

      if (modeRef.current === 'extract') {
        // Cinema-seat rhythm: long glide to P2, fast hop to P3, medium hop to P5
        for (let i = 0; i < TARGET_PICKS.length; i++) {
          const p = TARGET_PICKS[i]
          const el = pageRefs.current[p]
          const moveMs = i === 0 ? 920 : i === 1 ? 380 : 520
          ctrl.move(scene.point(el, 0.52, 0.56), moveMs)
          await scene.wait(Math.max(0, moveMs - 50))
          ctrl.set({ kind: 'pointer' })
          setHoveredPage(p)
          await scene.wait(320)
          await ctrl.click(scene.wait)
          setPicked(TARGET_PICKS.slice(0, i + 1))
          await scene.wait(280)
          setHoveredPage(null)
        }
      } else {
        await scene.wait(500)
      }

      // Click Extract / Split action chip
      ctrl.set({ kind: 'arrow' })
      ctrl.move(scene.point(actionBtnRef.current, 0.5, 0.55), 760)
      await scene.wait(710)
      ctrl.set({ kind: 'pointer' })
      setActionHovered(true)
      await scene.wait(240)
      setActionPressed(true)
      await ctrl.click(scene.wait)
      setActionPressed(false)
      setDone(true)
      await scene.wait(300)
      setActionHovered(false)

      // Exit stage and hold finished result
      ctrl.set({ kind: 'arrow' })
      ctrl.move({ x: width + 56, y: height * 0.7 }, 920)
      await scene.wait(2400)

      // Soft reset
      setDone(false)
      await scene.wait(240)
      setPicked([])
      await scene.wait(760)
    },
    () => {
      setPicked([])
      setHoveredPage(null)
      setActionHovered(false)
      setActionPressed(false)
      setDone(false)
      ctrl.reset()
    },
    {
      finalState: () => {
        setPicked([...TARGET_PICKS])
        setDone(true)
      },
    },
  )

  const step = Math.max(1, everyN)
  const isExtract = mode === 'extract'
  const activeCount = isExtract ? picked.length : 6

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5 select-none"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {/* Top range & extract action strip */}
      <div className="flex items-center justify-between gap-2 pt-mono text-[0.75rem]">
        <div className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-0.5 font-semibold whitespace-nowrap text-[var(--pt-ink)]">
          <span className="text-[var(--pt-ink-muted)]">
            {isExtract ? copy.rangeLabel : copy.selected}:
          </span>
          <span className="text-[var(--pt-accent)] tabular-nums">
            {isExtract ? formatRange(picked) : <AnimatedCount value={activeCount} />}
          </span>
          {isExtract && (
            <>
              <span className="text-[var(--pt-ink-muted)]">·</span>
              <span className="text-[var(--pt-ink-soft)] tabular-nums">
                <AnimatedCount value={picked.length} />P
              </span>
            </>
          )}
        </div>

        <span
          ref={actionBtnRef}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold whitespace-nowrap transition-all duration-200"
          style={{
            borderColor:
              done || actionHovered || picked.length > 0 || !isExtract
                ? 'var(--pt-accent)'
                : 'var(--pt-border)',
            background:
              done || actionHovered || picked.length > 0 || !isExtract
                ? 'var(--pt-accent)'
                : 'var(--pt-surface)',
            color:
              done || actionHovered || picked.length > 0 || !isExtract
                ? 'var(--pt-accent-ink)'
                : 'var(--pt-ink-muted)',
            transform: actionPressed ? 'scale(0.93)' : undefined,
          }}
        >
          {done ? (
            <>
              <Check className="h-3 w-3 stroke-[2.5]" />
              <span>{isExtract ? copy.extractedBtn : copy.readyZip}</span>
            </>
          ) : (
            <>
              <Scissors className="h-3 w-3" />
              <span>{isExtract ? copy.extractBtn : copy.zipBtn}</span>
            </>
          )}
        </span>
      </div>

      {/* 6 miniature pages */}
      <div className="my-2 grid flex-1 grid-cols-6 items-center gap-2">
        {[1, 2, 3, 4, 5, 6].map((p) => {
          const isPicked = !isExtract || picked.includes(p)
          const isHovered = isExtract && hoveredPage === p
          const groupIdx =
            mode === 'every-n'
              ? Math.floor((p - 1) / step)
              : mode === 'burst'
                ? p - 1
                : 0
          const showCutBefore =
            p > 1 &&
            (mode === 'burst' || (mode === 'every-n' && (p - 1) % step === 0))

          return (
            <div key={p} className="relative flex flex-col items-center">
              {showCutBefore && (
                <span className="pointer-events-none absolute inset-y-0 -left-1.5 border-l-2 border-dashed border-[var(--pt-accent)]" />
              )}
              <div
                ref={(el) => {
                  pageRefs.current[p] = el
                }}
                className="relative flex aspect-[3/4] w-full flex-col justify-between rounded-md border p-1.5 transition-[transform,border-color,background-color,opacity] duration-200"
                style={{
                  borderColor: isPicked
                    ? 'var(--pt-accent)'
                    : isHovered
                      ? 'var(--pt-ink)'
                      : 'var(--pt-border)',
                  background: isPicked
                    ? 'var(--pt-accent-soft)'
                    : 'var(--pt-surface)',
                  opacity: isPicked || isHovered ? 1 : 0.52,
                  transform: isPicked
                    ? 'scale(1.05)'
                    : isHovered
                      ? 'translateY(-2px)'
                      : undefined,
                  transitionTimingFunction: SHOWCASE_EASE,
                }}
              >
                <div className="flex items-center justify-between pt-mono text-[0.75rem] leading-none font-bold">
                  <span
                    style={{
                      color: isPicked
                        ? 'var(--pt-accent)'
                        : 'var(--pt-ink-muted)',
                    }}
                  >
                    P{p}
                  </span>
                  {isExtract && isPicked && (
                    <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="h-1 w-full rounded-sm bg-[var(--pt-border-strong)]" />
                  <div className="h-1 w-3/4 rounded-sm bg-[var(--pt-border)]" />
                </div>

                {!isExtract && (
                  <span className="pt-mono text-[0.75rem] leading-none font-bold text-[var(--pt-accent)]">
                    #{groupIdx + 1}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Bottom drop prompt */}
      <div className="flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
        <span className="truncate">{dropTitle}</span>
        <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
          {pickPdf} →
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
