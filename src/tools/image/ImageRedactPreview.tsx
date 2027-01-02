import { EyeOff } from 'lucide-react'
import { type CSSProperties, useRef, useState } from 'react'
import {
  AnimatedCount,
  ShowcaseCursor,
  tween,
  useCursorState,
  useShowcaseScene,
} from '#/components/ui/CursorShowcase'
import { useI18n } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type RedactEffect = 'mosaic' | 'blur' | 'solid'

const PREVIEW_COPY: Record<LocaleId, { masked: string }> = {
  en: { masked: 'Masked' },
  'zh-CN': { masked: '已遮罩' },
  ja: { masked: 'マスク済' },
}

function buildMaskStyle(
  effect: RedactEffect,
  intensity: number,
  solidColor: string,
): CSSProperties {
  if (effect === 'solid') {
    return { backgroundColor: solidColor }
  }
  if (effect === 'blur') {
    return {
      backdropFilter: `blur(${Math.max(4, Math.round(intensity / 2.6))}px)`,
      WebkitBackdropFilter: `blur(${Math.max(4, Math.round(intensity / 2.6))}px)`,
      backgroundColor: 'rgba(255,255,255,0.18)',
    }
  }
  const tile = Math.max(6, Math.round(intensity / 2.2))
  return {
    backgroundImage:
      'repeating-conic-gradient(rgba(226,232,240,0.72) 0% 25%, rgba(30,41,59,0.85) 0% 50%)',
    backgroundSize: `${tile}px ${tile}px`,
  }
}

export function ImageRedactPreview({
  effect,
  intensity,
  solidColor,
  dropHint,
}: {
  effect: RedactEffect
  intensity: number
  solidColor: string
  dropHint: string
}) {
  const { locale } = useI18n()
  const copy = PREVIEW_COPY[locale]

  const stageRef = useRef<HTMLDivElement | null>(null)
  const avatarRef = useRef<HTMLDivElement | null>(null)
  const phoneRef = useRef<HTMLDivElement | null>(null)

  const [cursor, ctrl] = useCursorState()
  const [avatarProgress, setAvatarProgress] = useState(0)
  const [phoneProgress, setPhoneProgress] = useState(0)
  const [activeTarget, setActiveTarget] = useState<'avatar' | 'phone' | null>(
    null,
  )
  const [maskCount, setMaskCount] = useState(0)

  useShowcaseScene(
    stageRef,
    async (scene) => {
      const { width, height } = scene.size()
      ctrl.move({ x: width + 48, y: height * 0.78 }, 0)
      await scene.wait(440)

      // 1. Drag redaction mask over avatar
      const avatarEl = avatarRef.current
      if (!avatarEl) return

      const aStart = scene.point(avatarEl, 0.08, 0.08)
      const aEnd = scene.point(avatarEl, 0.94, 0.94)

      ctrl.move(aStart, 820)
      await scene.wait(820)
      ctrl.set({ kind: 'grab' })
      await scene.wait(180)
      ctrl.set({ kind: 'grabbing', pressed: true })
      setActiveTarget('avatar')
      await scene.wait(120)

      ctrl.move(aEnd, 760, { straight: true })
      await tween(scene, 760, (t) => setAvatarProgress(t))
      ctrl.set({ kind: 'arrow', pressed: false })
      setActiveTarget(null)
      setMaskCount(1)
      await scene.wait(360)

      // 2. Drag redaction bar across phone number
      const phoneEl = phoneRef.current
      if (!phoneEl) return

      const pStart = scene.point(phoneEl, 0.03, 0.22)
      const pEnd = scene.point(phoneEl, 0.97, 0.82)

      ctrl.move(pStart, 680)
      await scene.wait(680)
      ctrl.set({ kind: 'grab' })
      await scene.wait(160)
      ctrl.set({ kind: 'grabbing', pressed: true })
      setActiveTarget('phone')
      await scene.wait(120)

      ctrl.move(pEnd, 820, { straight: true })
      await tween(scene, 820, (t) => setPhoneProgress(t))
      ctrl.set({ kind: 'arrow', pressed: false })
      setActiveTarget(null)
      setMaskCount(2)
      await scene.wait(320)

      // 3. Glide offstage and hold completed redaction
      ctrl.move({ x: width + 56, y: height * 0.72 }, 920)
      await scene.wait(2400)

      // Soft reset
      setAvatarProgress(0)
      setPhoneProgress(0)
      setMaskCount(0)
      await scene.wait(760)
    },
    () => {
      setAvatarProgress(0)
      setPhoneProgress(0)
      setActiveTarget(null)
      setMaskCount(0)
      ctrl.reset()
    },
    {
      finalState: () => {
        setAvatarProgress(1)
        setPhoneProgress(1)
        setMaskCount(2)
      },
    },
  )

  const maskStyle = buildMaskStyle(effect, intensity, solidColor)

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#151821] p-3.5 select-none"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      {/* Top counter strip */}
      <div className="flex items-center justify-between gap-2 pt-mono text-[0.75rem]">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/8 px-2.5 py-0.5 font-semibold text-white/85">
          <EyeOff className="h-3 w-3 text-[var(--pt-accent)]" />
          <span>{copy.masked}:</span>
          <span className="text-[var(--pt-accent)]">
            <AnimatedCount value={maskCount} />
          </span>
        </span>
        <span className="rounded-full bg-white/8 px-2.5 py-0.5 font-semibold text-white/60 uppercase">
          {effect}
        </span>
      </div>

      {/* Simulated sensitive profile card */}
      <div className="my-auto rounded-lg border border-white/10 bg-white/[0.04] p-3">
        <div className="flex items-center gap-3">
          {/* Avatar target */}
          <div
            ref={avatarRef}
            className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-sky-400/80 to-indigo-600/85"
          >
            {/* Simple head/shoulders silhouette */}
            <svg
              viewBox="0 0 48 48"
              className="h-full w-full text-white/85"
              fill="currentColor"
            >
              <circle cx="24" cy="18" r="7.5" />
              <path d="M11 42c1.5-7.5 6.8-12 13-12s11.5 4.5 13 12Z" />
            </svg>
            {avatarProgress > 0 && (
              <div
                className="absolute top-0 left-0"
                style={{
                  ...maskStyle,
                  width: `${Math.round(avatarProgress * 100)}%`,
                  height: `${Math.round(avatarProgress * 100)}%`,
                  outline:
                    activeTarget === 'avatar'
                      ? '1.5px dashed var(--pt-accent)'
                      : undefined,
                }}
              />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            {/* Phone target */}
            <div
              ref={phoneRef}
              className="relative inline-flex max-w-full items-center overflow-hidden rounded bg-white/12 px-2 py-0.5 pt-mono text-[0.75rem] font-medium whitespace-nowrap text-white/85"
            >
              <span>+1 (415) 890-4421</span>
              {phoneProgress > 0 && (
                <div
                  className="absolute inset-y-0 left-0"
                  style={{
                    ...maskStyle,
                    width: `${Math.round(phoneProgress * 100)}%`,
                    outline:
                      activeTarget === 'phone'
                        ? '1.5px dashed var(--pt-accent)'
                        : undefined,
                  }}
                />
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="h-2 w-24 rounded bg-white/15" />
              <div className="h-2 w-14 rounded bg-white/10" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom drop cue */}
      <div className="flex items-center justify-center rounded border border-dashed border-[var(--pt-accent)]/60 bg-white/[0.04] px-3 py-1.5">
        <span className="truncate pt-mono text-xs font-semibold text-white/80">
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
