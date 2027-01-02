import { Gauge } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  SHOWCASE_EASE,
  ShowcaseCursor,
  lerp,
  tween,
  useCursorState,
  useShowcaseScene,
} from '#/components/ui/CursorShowcase'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type DemoTier = 'light' | 'balanced' | 'strong'

const TIER_SIZE_MB: Record<DemoTier, number> = {
  light: 5.8,
  balanced: 3.1,
  strong: 1.6,
}

const INPUT_MB = 8.4

const PREVIEW_COPY: Record<
  LocaleId,
  {
    input: string
    output: string
    tiers: Record<DemoTier, string>
  }
> = {
  en: {
    input: 'INPUT',
    output: 'OUTPUT',
    tiers: { light: 'Light', balanced: 'Balanced', strong: 'Strong' },
  },
  'zh-CN': {
    input: '原始体积',
    output: '压缩后',
    tiers: { light: '轻度', balanced: '均衡', strong: '强力' },
  },
  ja: {
    input: '圧縮前',
    output: '圧縮後',
    tiers: { light: '軽め', balanced: '標準', strong: '強力' },
  },
}

export function PdfCompressPreview({
  dropTitle,
  pickPdf,
}: {
  dropTitle: string
  pickPdf: string
}) {
  const { locale } = useI18n()
  const copy = PREVIEW_COPY[locale]

  const stageRef = useRef<HTMLDivElement | null>(null)
  const tierRefs = useRef<Record<DemoTier, HTMLSpanElement | null>>({
    light: null,
    balanced: null,
    strong: null,
  })

  const [cursor, ctrl] = useCursorState()
  const [tier, setTier] = useState<DemoTier>('light')
  const [outputMb, setOutputMb] = useState(TIER_SIZE_MB.light)
  const [hoveredTier, setHoveredTier] = useState<DemoTier | null>(null)
  const [pressedTier, setPressedTier] = useState<DemoTier | null>(null)

  useShowcaseScene(
    stageRef,
    async (scene) => {
      const { width, height } = scene.size()
      ctrl.move({ x: width + 48, y: height * 0.28 }, 0)
      await scene.wait(480)

      // 1. Click Balanced
      ctrl.move(scene.point(tierRefs.current.balanced, 0.5, 0.55), 860)
      await scene.wait(810)
      ctrl.set({ kind: 'pointer' })
      setHoveredTier('balanced')
      await scene.wait(260)
      setPressedTier('balanced')
      await ctrl.click(scene.wait)
      setPressedTier(null)
      setTier('balanced')
      setHoveredTier(null)
      await tween(scene, 780, (t) =>
        setOutputMb(lerp(TIER_SIZE_MB.light, TIER_SIZE_MB.balanced, t)),
      )
      await scene.wait(480)

      // 2. Quick hop to Strong
      ctrl.move(scene.point(tierRefs.current.strong, 0.5, 0.55), 460)
      await scene.wait(410)
      setHoveredTier('strong')
      await scene.wait(260)
      setPressedTier('strong')
      await ctrl.click(scene.wait)
      setPressedTier(null)
      setTier('strong')
      setHoveredTier(null)

      // Exit stage while numbers settle to 1.6 MB
      ctrl.set({ kind: 'arrow' })
      ctrl.move({ x: width + 56, y: height * 0.68 }, 940)
      await tween(scene, 820, (t) =>
        setOutputMb(lerp(TIER_SIZE_MB.balanced, TIER_SIZE_MB.strong, t)),
      )

      await scene.wait(2400)

      // Soft reset
      setTier('light')
      await tween(scene, 700, (t) =>
        setOutputMb(lerp(TIER_SIZE_MB.strong, TIER_SIZE_MB.light, t)),
      )
      await scene.wait(650)
    },
    () => {
      setTier('light')
      setOutputMb(TIER_SIZE_MB.light)
      setHoveredTier(null)
      setPressedTier(null)
      ctrl.reset()
    },
    {
      finalState: () => {
        setTier('strong')
        setOutputMb(TIER_SIZE_MB.strong)
      },
    },
  )

  const savedPct = Math.max(0, Math.round(((INPUT_MB - outputMb) / INPUT_MB) * 100))
  const barRatio = Math.max(12, Math.round((outputMb / INPUT_MB) * 100))

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5 select-none"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {/* Top interactive preset strip */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5 pt-mono text-[0.75rem]">
          {(['light', 'balanced', 'strong'] as const).map((t) => {
            const active = tier === t
            const hovered = hoveredTier === t
            return (
              <span
                key={t}
                ref={(el) => {
                  tierRefs.current[t] = el
                }}
                className="rounded-full px-2.5 py-0.5 font-semibold whitespace-nowrap transition-all duration-200"
                style={{
                  background: active
                    ? 'var(--pt-accent)'
                    : hovered
                      ? 'var(--pt-accent-soft)'
                      : 'transparent',
                  color: active
                    ? 'var(--pt-accent-ink)'
                    : hovered
                      ? 'var(--pt-accent)'
                      : 'var(--pt-ink-muted)',
                  transform: pressedTier === t ? 'scale(0.93)' : undefined,
                }}
              >
                {copy.tiers[t]}
              </span>
            )
          })}
        </div>

        <span className="rounded-full bg-[var(--pt-accent-soft)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold whitespace-nowrap text-[var(--pt-accent)] tabular-nums">
          -{savedPct}%
        </span>
      </div>

      {/* Center INPUT -> OUTPUT cards + shrinking bar */}
      <div className="my-auto flex flex-col gap-3">
        <div className="flex items-center justify-center gap-4">
          <div className="min-w-[104px] rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3.5 py-2.5 text-center">
            <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
              {copy.input}
            </div>
            <div className="pt-mono text-lg font-extrabold text-[var(--pt-ink)] tabular-nums">
              {INPUT_MB.toFixed(1)} MB
            </div>
          </div>

          <Gauge className="h-5 w-5 shrink-0 text-[var(--pt-accent)]" />

          <div
            className="min-w-[104px] rounded-lg border px-3.5 py-2.5 text-center transition-colors duration-300"
            style={{
              borderColor: 'var(--pt-accent)',
              background: 'var(--pt-accent-soft)',
            }}
          >
            <div className="pt-mono text-[0.75rem] text-[var(--pt-accent)]">
              {copy.output}
            </div>
            <div className="pt-mono text-lg font-extrabold text-[var(--pt-accent)] tabular-nums">
              {outputMb.toFixed(1)} MB
            </div>
          </div>
        </div>

        {/* Visual file-size meter bar */}
        <div className="mx-auto w-full max-w-[260px] space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--pt-border)]">
            <div
              className="h-full rounded-full bg-[var(--pt-accent)]"
              style={{
                width: `${barRatio}%`,
                transition: `width 120ms ${SHOWCASE_EASE}`,
              }}
            />
          </div>
        </div>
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
