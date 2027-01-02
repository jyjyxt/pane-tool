import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Heart, Moon, Shuffle, Sun } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useTheme } from '#/themes/ThemeProvider'
import type { ResolvedColorMode, ThemeId } from '#/themes/types'
import { TOOL_OUTPUT_DOM_EVENT } from '#/components/shells/topbarCatPrefs'
import './topbarCat.css'

type CatMood = 'sit' | 'walk' | 'nap' | 'happy'
type CatFacing = 'right' | 'left'
type CatSpark = 'heart' | 'check' | null

interface CatPalette {
  body: string
  belly: string
  ear: string
  eye: string
  spark: string
}

const CURATED_GEM_TOOL_IDS = [
  'cursed-qr-code',
  'fullscreen-clock',
  'color-wheel',
  'image-palette',
  'qr-code',
  'spin-wheel',
  'handwriting-simulator',
  'audio-tone-generator',
  'image-bg-remover',
  'market-hours-clock',
  'alarm-clock',
  'image-meme',
  'ascii-text-art',
  'maze-puzzle-generator',
  'ambient-noise-mixer',
  'css-glassmorphism',
  'sun-moon-golden-hour',
  'keyboard-nkro-tester',
  'gacha-simulator',
  'photo-exif-frame',
] as const

const CAT_COPY: Record<
  LocaleId,
  {
    ariaLabel: string
    name: string
    moodIdle: Record<CatMood, string>
    purrLines: readonly string[]
    celebrateLine: string
    surpriseBtn: string
    petBtn: string
    napBtn: string
    wakeBtn: string
    settingsHint: string
  }
> = {
  en: {
    ariaLabel: 'PaneTool pixel cat companion',
    name: 'PaneCat',
    moodIdle: {
      sit: 'Guarding the workbench',
      walk: 'Patrolling the top rail',
      nap: 'Curled up for a quiet nap…',
      happy: 'Purr! Nice output!',
    },
    purrLines: [
      'Purr~ Ready for another tool?',
      'Soft paws, sharp pixels.',
      'Stretched! Want a surprise tool?',
    ],
    celebrateLine: 'Nice! Saved & ready.',
    surpriseBtn: 'Surprise me',
    petBtn: 'Pet',
    napBtn: 'Nap',
    wakeBtn: 'Wake up',
    settingsHint: 'Can be hidden anytime in Settings',
  },
  'zh-CN': {
    ariaLabel: 'PaneTool 像素小猫陪伴',
    name: '板板猫',
    moodIdle: {
      sit: '蹲在顶栏帮你看摊',
      walk: '沿着顶栏溜达两步',
      nap: '蜷成一团安静打盹中…',
      happy: '呼噜~ 干得漂亮！',
    },
    purrLines: [
      '呼噜呼噜~ 要逛个工具吗？',
      '软乎乎的像素小猫守候中',
      '伸了个懒腰，手气不错走一个？',
    ],
    celebrateLine: '漂亮！结果已到手~',
    surpriseBtn: '随机逛个工具',
    petBtn: '摸一下',
    napBtn: '打个盹',
    wakeBtn: '叫醒它',
    settingsHint: '如需隐藏，可在「设置」里关闭',
  },
  ja: {
    ariaLabel: 'PaneTool ピクセルねこ',
    name: 'パネねこ',
    moodIdle: {
      sit: 'トップバーでお留守番中',
      walk: 'ちょっとお散歩中…',
      nap: '丸くなって静かにお昼寝中…',
      happy: 'ゴロゴロ〜 出力完了！',
    },
    purrLines: [
      'ゴロゴロ〜 気になるツール探す？',
      'ドット絵の相棒が見守り中',
      'のび〜！ランダムで開いてみる？',
    ],
    celebrateLine: 'ナイス！出力バッチリ',
    surpriseBtn: 'ランダムで探す',
    petBtn: 'なでる',
    napBtn: 'お昼寝',
    wakeBtn: '起こす',
    settingsHint: '非表示にする場合は設定画面から変更できます',
  },
}

function resolveCatPalette(
  themeId: ThemeId,
  colorMode: ResolvedColorMode,
): CatPalette {
  const isDark = colorMode === 'dark'
  switch (themeId) {
    case 'eink':
      return isDark
        ? {
            body: '#E8E6DF',
            belly: '#262624',
            ear: '#9A988E',
            eye: '#161614',
            spark: '#E8E6DF',
          }
        : {
            body: '#181817',
            belly: '#F4F2EC',
            ear: '#7D7B73',
            eye: '#F4F2EC',
            spark: '#181817',
          }
    case 'ukiyoe':
      return isDark
        ? {
            body: '#E07A54',
            belly: '#F6EEDF',
            ear: '#F2B89B',
            eye: '#1A2430',
            spark: '#F2C94C',
          }
        : {
            body: '#C84B31',
            belly: '#F7F1E5',
            ear: '#F0B69C',
            eye: '#1D2B3A',
            spark: '#C84B31',
          }
    case 'doujin':
      return isDark
        ? {
            body: '#F5F2EA',
            belly: '#2A2A34',
            ear: '#FF5C8A',
            eye: '#181820',
            spark: '#FFE047',
          }
        : {
            body: '#1A1A22',
            belly: '#FFFFFF',
            ear: '#FF4F79',
            eye: '#FFE047',
            spark: '#FF4F79',
          }
    case 'ansi-bbs':
      return {
        body: 'var(--pt-accent)',
        belly: 'var(--pt-surface)',
        ear: 'var(--pt-ink)',
        eye: 'var(--pt-surface)',
        spark: 'var(--pt-ink)',
      }
    case 'nudge':
    default:
      return isDark
        ? {
            body: '#F2F0E8',
            belly: '#2A2A30',
            ear: '#FF6B9D',
            eye: '#141418',
            spark: '#F5E648',
          }
        : {
            body: '#1D1D24',
            belly: '#FBFAF7',
            ear: '#FF6B9D',
            eye: '#F5E648',
            spark: '#D81B60',
          }
  }
}

function DesktopPixelCatSvg({
  mood,
  facing,
  blink,
  tailFlick,
  palette,
}: {
  mood: CatMood
  facing: CatFacing
  blink: boolean
  tailFlick: boolean
  palette: CatPalette
}) {
  const flipStyle = facing === 'left' ? { transform: 'scaleX(-1)' } : undefined

  return (
    <span className="block" style={flipStyle}>
      <svg
        width={32}
        height={24}
        viewBox="0 0 16 12"
        fill="none"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className="pt-cat-sprite"
        data-mood={mood}
        data-tail={tailFlick ? 'flick' : 'rest'}
      >
      {mood === 'nap' ? (
        <>
          {/* Curled napping cat (16x12) */}
          {/* Pointy ears on tucked head */}
          <rect x="9" y="5" width="1" height="1" fill={palette.body} />
          <rect x="13" y="5" width="1" height="1" fill={palette.body} />
          <rect x="9" y="6" width="1" height="1" fill={palette.body} />
          <rect x="10" y="6" width="1" height="1" fill={palette.ear} />
          <rect x="12" y="6" width="1" height="1" fill={palette.ear} />
          <rect x="13" y="6" width="1" height="1" fill={palette.body} />
          {/* Curled torso + tucked head */}
          <rect x="4" y="7" width="10" height="1" fill={palette.body} />
          <rect x="3" y="8" width="11" height="1" fill={palette.body} />
          <rect x="2" y="9" width="12" height="2" fill={palette.body} />
          {/* Closed sleepy eyes + tiny nose */}
          <rect x="9" y="9" width="1" height="1" fill={palette.belly} opacity="0.42" />
          <rect x="12" y="9" width="1" height="1" fill={palette.belly} opacity="0.42" />
          <rect x="11" y="10" width="1" height="1" fill={palette.ear} />
          {/* Curled tail tucked on left + resting base */}
          <rect x="1" y="9" width="1" height="2" fill={palette.body} />
          <rect x="2" y="11" width="12" height="1" fill={palette.body} />
        </>
      ) : mood === 'walk' ? (
        <>
          {/* Walking pixel cat (2-frame legs via CSS) */}
          {/* Ears */}
          <rect x="9" y="0" width="1" height="1" fill={palette.body} />
          <rect x="14" y="0" width="1" height="1" fill={palette.body} />
          <rect x="9" y="1" width="1" height="1" fill={palette.body} />
          <rect x="10" y="1" width="1" height="1" fill={palette.ear} />
          <rect x="13" y="1" width="1" height="1" fill={palette.ear} />
          <rect x="14" y="1" width="1" height="1" fill={palette.body} />
          {/* Head */}
          <rect x="9" y="2" width="6" height="1" fill={palette.body} />
          <rect x="8" y="3" width="7" height="3" fill={palette.body} />
          {/* Eyes & nose */}
          {!blink && (
            <>
              <rect x="10" y="4" width="1" height="1" fill={palette.eye} />
              <rect x="13" y="4" width="1" height="1" fill={palette.eye} />
            </>
          )}
          <rect x="12" y="5" width="1" height="1" fill={palette.ear} />
          {/* High curved tail */}
          <rect x="1" y="4" width="1" height="1" fill={palette.body} />
          <rect x="2" y="5" width="1" height="2" fill={palette.body} />
          <rect x="3" y="7" width="1" height="1" fill={palette.body} />
          {/* Torso */}
          <rect x="4" y="6" width="10" height="1" fill={palette.body} />
          <rect x="4" y="7" width="9" height="3" fill={palette.body} />
          <rect x="10" y="8" width="2" height="1" fill={palette.belly} />
          {/* Stride Frame A (open stride) */}
          <g className="pt-cat-legs-a">
            <rect x="4" y="10" width="1" height="1" fill={palette.body} />
            <rect x="3" y="11" width="1" height="1" fill={palette.body} />
            <rect x="6" y="10" width="1" height="2" fill={palette.body} />
            <rect x="10" y="10" width="1" height="2" fill={palette.body} />
            <rect x="12" y="10" width="1" height="1" fill={palette.body} />
            <rect x="13" y="11" width="1" height="1" fill={palette.body} />
          </g>
          {/* Stride Frame B (passing stride) */}
          <g className="pt-cat-legs-b">
            <rect x="5" y="10" width="1" height="2" fill={palette.body} />
            <rect x="7" y="10" width="1" height="1" fill={palette.body} />
            <rect x="8" y="11" width="1" height="1" fill={palette.body} />
            <rect x="9" y="10" width="1" height="1" fill={palette.body} />
            <rect x="11" y="10" width="1" height="2" fill={palette.body} />
          </g>
        </>
      ) : (
        <>
          {/* Sitting / Happy pixel cat (16x12) */}
          {/* Ears */}
          <rect x="8" y="0" width="1" height="1" fill={palette.body} />
          <rect x="14" y="0" width="1" height="1" fill={palette.body} />
          <rect x="8" y="1" width="1" height="1" fill={palette.body} />
          <rect x="9" y="1" width="1" height="1" fill={palette.ear} />
          <rect x="13" y="1" width="1" height="1" fill={palette.ear} />
          <rect x="14" y="1" width="1" height="1" fill={palette.body} />
          {/* Head */}
          <rect x="8" y="2" width="7" height="1" fill={palette.body} />
          <rect x="7" y="3" width="8" height="3" fill={palette.body} />
          {/* Eyes */}
          {mood === 'happy' ? (
            <>
              <rect x="9" y="3" width="1" height="1" fill={palette.eye} />
              <rect x="13" y="3" width="1" height="1" fill={palette.eye} />
            </>
          ) : !blink ? (
            <>
              <rect x="9" y="4" width="1" height="1" fill={palette.eye} />
              <rect x="13" y="4" width="1" height="1" fill={palette.eye} />
            </>
          ) : null}
          {/* Tiny nose */}
          <rect x="11" y="5" width="1" height="1" fill={palette.ear} />
          {/* Body */}
          <rect x="5" y="6" width="9" height="1" fill={palette.body} />
          <rect x="4" y="7" width="9" height="1" fill={palette.body} />
          <rect x="3" y="8" width="10" height="3" fill={palette.body} />
          {/* Chest patch */}
          <rect x="10" y="8" width="2" height="2" fill={palette.belly} />
          {/* Paws flush on bottom line */}
          <rect x="4" y="11" width="2" height="1" fill={palette.body} />
          <rect x="8" y="11" width="2" height="1" fill={palette.body} />
          <rect x="11" y="11" width="2" height="1" fill={palette.body} />
          {/* Tail rest */}
          <g className="pt-cat-tail-a">
            <rect x="1" y="7" width="1" height="1" fill={palette.body} />
            <rect x="2" y="8" width="1" height="2" fill={palette.body} />
          </g>
          {/* Tail flick */}
          <g className="pt-cat-tail-b">
            <rect x="2" y="6" width="1" height="3" fill={palette.body} />
          </g>
        </>
      )}
      </svg>
    </span>
  )
}

function MobilePixelCatHeadSvg({
  mood,
  blink,
  palette,
}: {
  mood: CatMood
  blink: boolean
  palette: CatPalette
}) {
  return (
    <svg
      width={22}
      height={18}
      viewBox="0 0 12 10"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="pt-cat-sprite"
      data-mood={mood}
    >
      {/* Minimal 12x10 pixel cat head */}
      <rect x="1" y="0" width="1" height="1" fill={palette.body} />
      <rect x="10" y="0" width="1" height="1" fill={palette.body} />
      <rect x="1" y="1" width="1" height="1" fill={palette.body} />
      <rect x="2" y="1" width="1" height="1" fill={palette.ear} />
      <rect x="9" y="1" width="1" height="1" fill={palette.ear} />
      <rect x="10" y="1" width="1" height="1" fill={palette.body} />
      <rect x="1" y="2" width="3" height="1" fill={palette.body} />
      <rect x="8" y="2" width="3" height="1" fill={palette.body} />
      <rect x="1" y="3" width="10" height="1" fill={palette.body} />
      <rect x="0" y="4" width="12" height="3" fill={palette.body} />
      <rect x="1" y="7" width="10" height="1" fill={palette.body} />
      <rect x="2" y="8" width="8" height="1" fill={palette.body} />
      <rect x="3" y="9" width="6" height="1" fill={palette.body} />
      {/* Eyes */}
      {mood === 'happy' ? (
        <>
          <rect x="2" y="4" width="2" height="1" fill={palette.eye} />
          <rect x="8" y="4" width="2" height="1" fill={palette.eye} />
        </>
      ) : mood === 'nap' ? (
        <>
          <rect x="2" y="5" width="2" height="1" fill={palette.belly} opacity="0.45" />
          <rect x="8" y="5" width="2" height="1" fill={palette.belly} opacity="0.45" />
        </>
      ) : !blink ? (
        <>
          <rect x="2" y="5" width="1" height="1" fill={palette.eye} />
          <rect x="9" y="5" width="1" height="1" fill={palette.eye} />
        </>
      ) : null}
      {/* Tiny nose */}
      <rect x="5" y="6" width="2" height="1" fill={palette.ear} />
    </svg>
  )
}

function PixelSparkSvg({
  kind,
  color,
}: {
  kind: Exclude<CatSpark, null>
  color: string
}) {
  return (
    <svg
      width={12}
      height={10}
      viewBox="0 0 6 5"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="pt-cat-spark"
    >
      {kind === 'heart' ? (
        <>
          <rect x="1" y="0" width="1" height="1" fill={color} />
          <rect x="4" y="0" width="1" height="1" fill={color} />
          <rect x="0" y="1" width="6" height="1" fill={color} />
          <rect x="1" y="2" width="4" height="1" fill={color} />
          <rect x="2" y="3" width="2" height="1" fill={color} />
        </>
      ) : (
        <>
          <rect x="5" y="0" width="1" height="1" fill={color} />
          <rect x="4" y="1" width="1" height="1" fill={color} />
          <rect x="0" y="2" width="1" height="1" fill={color} />
          <rect x="3" y="2" width="1" height="1" fill={color} />
          <rect x="1" y="3" width="2" height="1" fill={color} />
        </>
      )}
    </svg>
  )
}

export default function TopbarPixelCat({
  variant,
}: {
  variant: 'desktop' | 'mobile'
}) {
  const { themeId, resolvedColorMode } = useTheme()
  const copy = useLocalizedCopy(CAT_COPY)
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  const [mood, setMood] = useState<CatMood>('sit')
  const [sleeping, setSleeping] = useState(false)
  const [facing, setFacing] = useState<CatFacing>('right')
  const [posX, setPosX] = useState(8)
  const [blink, setBlink] = useState(false)
  const [tailFlick, setTailFlick] = useState(false)
  const [spark, setSpark] = useState<CatSpark>(null)
  const [sparkSeq, setSparkSeq] = useState(0)
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [statusLine, setStatusLine] = useState<string | null>(null)

  const rootRef = useRef<HTMLDivElement | null>(null)
  const popoverOpenRef = useRef(false)
  const sleepingRef = useRef(false)
  const posXRef = useRef(posX)
  const purrIndexRef = useRef(0)
  const happyTimerRef = useRef<number | null>(null)
  const sparkTimerRef = useRef<number | null>(null)
  const hoverTailTimerRef = useRef<number | null>(null)

  popoverOpenRef.current = popoverOpen
  sleepingRef.current = sleeping
  posXRef.current = posX

  const palette = useMemo(
    () => resolveCatPalette(themeId, resolvedColorMode),
    [themeId, resolvedColorMode],
  )

  const triggerCelebrate = useCallback(
    (kind: Exclude<CatSpark, null>, customLine?: string) => {
      setMood('happy')
      setSpark(kind)
      setSparkSeq((n) => n + 1)
      if (customLine) {
        setStatusLine(customLine)
      }
      if (happyTimerRef.current !== null) {
        window.clearTimeout(happyTimerRef.current)
      }
      if (sparkTimerRef.current !== null) {
        window.clearTimeout(sparkTimerRef.current)
      }
      happyTimerRef.current = window.setTimeout(() => {
        setMood('sit')
      }, 950)
      sparkTimerRef.current = window.setTimeout(() => {
        setSpark(null)
      }, 900)
    },
    [],
  )

  useEffect(() => {
    return () => {
      if (happyTimerRef.current !== null) window.clearTimeout(happyTimerRef.current)
      if (sparkTimerRef.current !== null) window.clearTimeout(sparkTimerRef.current)
      if (hoverTailTimerRef.current !== null) window.clearTimeout(hoverTailTimerRef.current)
    }
  }, [])

  // React cheerfully whenever a tool finishes a copy / download / relay output
  useEffect(() => {
    const onToolOutput = () => {
      if (document.hidden || sleepingRef.current) return
      triggerCelebrate('check', copy.celebrateLine)
    }
    window.addEventListener(TOOL_OUTPUT_DOM_EVENT, onToolOutput)
    return () => window.removeEventListener(TOOL_OUTPUT_DOM_EVENT, onToolOutput)
  }, [copy.celebrateLine, triggerCelebrate])

  // Close popover on outside click / Escape / navigation
  useEffect(() => {
    if (!popoverOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPopoverOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [popoverOpen])

  useEffect(() => {
    setPopoverOpen(false)
  }, [pathname])

  // Occasional blink (both desktop & minimal mobile cat head) — pauses when tab hidden
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let blinkWaitId: number | null = null
    let blinkCloseId: number | null = null

    const scheduleBlink = () => {
      const delay = 5200 + Math.floor(Math.random() * 4800)
      blinkWaitId = window.setTimeout(() => {
        if (!document.hidden) {
          setBlink(true)
          blinkCloseId = window.setTimeout(() => {
            setBlink(false)
            scheduleBlink()
          }, 150)
        } else {
          scheduleBlink()
        }
      }, delay)
    }

    scheduleBlink()
    return () => {
      if (blinkWaitId !== null) window.clearTimeout(blinkWaitId)
      if (blinkCloseId !== null) window.clearTimeout(blinkCloseId)
    }
  }, [])

  // Desktop-only calm life cycle: occasional tail flick, gentle 3-5 step stroll on the rail, or short nap
  useEffect(() => {
    if (variant !== 'desktop' || typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let mainTimer: number | null = null
    let subTimer: number | null = null
    let disposed = false

    const scheduleNextAction = () => {
      if (disposed) return
      const delay = 14000 + Math.floor(Math.random() * 14000)
      mainTimer = window.setTimeout(() => {
        if (disposed) return
        if (document.hidden || popoverOpenRef.current || sleepingRef.current) {
          scheduleNextAction()
          return
        }

        const roll = Math.random()
        if (roll < 0.45) {
          // Gentle short stroll along bounded 72px top-bar ledge (32px cat -> 0..40px)
          const current = posXRef.current
          const target =
            current < 20
              ? 24 + Math.floor(Math.random() * 16)
              : 2 + Math.floor(Math.random() * 12)
          setFacing(target >= current ? 'right' : 'left')
          setMood('walk')
          setPosX(target)
          subTimer = window.setTimeout(() => {
            if (disposed) return
            setMood('sit')
            scheduleNextAction()
          }, 1450)
        } else if (roll < 0.8) {
          // Subtle tail flick while seated
          setMood('sit')
          setTailFlick(true)
          subTimer = window.setTimeout(() => {
            if (disposed) return
            setTailFlick(false)
            scheduleNextAction()
          }, 420)
        } else {
          // Calm short catnap
          setMood('nap')
          subTimer = window.setTimeout(() => {
            if (disposed) return
            setMood('sit')
            scheduleNextAction()
          }, 7500)
        }
      }, delay)
    }

    scheduleNextAction()
    return () => {
      disposed = true
      if (mainTimer !== null) window.clearTimeout(mainTimer)
      if (subTimer !== null) window.clearTimeout(subTimer)
    }
  }, [variant])

  const handlePet = () => {
    if (sleeping) setSleeping(false)
    const line = copy.purrLines[purrIndexRef.current % copy.purrLines.length]
    purrIndexRef.current += 1
    triggerCelebrate('heart', line)
  }

  const handleCatClick = () => {
    if (!popoverOpen) {
      if (!sleeping) {
        handlePet()
      }
      setPopoverOpen(true)
    } else {
      setPopoverOpen(false)
    }
  }

  const handleSurpriseTool = () => {
    const currentId = pathname.startsWith('/tools/')
      ? pathname.slice('/tools/'.length).split('/')[0]
      : ''
    const pool = CURATED_GEM_TOOL_IDS.filter((id) => id !== currentId)
    const nextId = pool[Math.floor(Math.random() * pool.length)] ?? 'qr-code'
    setPopoverOpen(false)
    void navigate({ to: '/tools/$toolId', params: { toolId: nextId } })
  }

  const handleToggleNap = () => {
    if (sleeping) {
      setSleeping(false)
      setStatusLine(null)
      triggerCelebrate('heart', copy.purrLines[0])
    } else {
      if (happyTimerRef.current !== null) {
        window.clearTimeout(happyTimerRef.current)
      }
      setSleeping(true)
      setMood('nap')
      setStatusLine(null)
      setPopoverOpen(false)
    }
  }

  const activeMood: CatMood = sleeping ? 'nap' : mood
  const displayedStatus = sleeping
    ? copy.moodIdle.nap
    : (statusLine ?? copy.moodIdle[mood])

  return (
    <div
      ref={rootRef}
      className={
        variant === 'desktop'
          ? 'pt-cat-stage w-[72px] shrink-0'
          : 'pt-cat-stage items-center justify-center'
      }
    >
      <button
        type="button"
        onClick={handleCatClick}
        onMouseEnter={
          variant === 'desktop'
            ? () => {
                if (sleeping) return
                if (mood === 'nap') setMood('sit')
                setTailFlick(true)
                if (hoverTailTimerRef.current !== null) {
                  window.clearTimeout(hoverTailTimerRef.current)
                }
                hoverTailTimerRef.current = window.setTimeout(
                  () => setTailFlick(false),
                  320,
                )
              }
            : undefined
        }
        aria-label={copy.ariaLabel}
        aria-expanded={popoverOpen}
        aria-haspopup="dialog"
        title={copy.name}
        className={
          variant === 'desktop'
            ? 'pt-cat-trigger pb-0'
            : 'pt-cat-trigger h-8 w-8 items-center'
        }
        style={
          variant === 'desktop'
            ? {
                transform: `translate3d(${posX}px, 1px, 0)`,
              }
            : undefined
        }
      >
        {spark && (
          <PixelSparkSvg key={sparkSeq} kind={spark} color={palette.spark} />
        )}
        {activeMood === 'nap' && (
          <span className="pt-cat-zzz" aria-hidden="true">
            z
          </span>
        )}
        {variant === 'desktop' ? (
          <DesktopPixelCatSvg
            mood={activeMood}
            facing={facing}
            blink={blink}
            tailFlick={tailFlick}
            palette={palette}
          />
        ) : (
          <MobilePixelCatHeadSvg
            mood={activeMood}
            blink={blink}
            palette={palette}
          />
        )}
      </button>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label={copy.name}
          className={
            variant === 'desktop'
              ? 'pt-topbar-popover absolute top-[calc(100%+8px)] left-1/2 z-50 w-56 -translate-x-1/2 p-2.5'
              : 'pt-topbar-popover absolute top-[calc(100%+8px)] left-1/2 z-50 w-56 -translate-x-1/2 p-2.5'
          }
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2">
            <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
              {copy.name}
            </span>
            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
              {themeId}
            </span>
          </div>

          <p className="mt-2 text-xs leading-snug text-[var(--pt-ink-soft)]">
            {displayedStatus}
          </p>

          <div className="mt-2.5 space-y-1.5">
            <button
              type="button"
              onClick={handleSurpriseTool}
              className="pt-btn-primary flex w-full cursor-pointer items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold"
            >
              <Shuffle className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.surpriseBtn}</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handlePet}
                className="pt-btn-secondary flex cursor-pointer items-center justify-center gap-1 px-2 py-1 text-xs font-semibold"
              >
                <Heart className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                <span>{copy.petBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleNap}
                className="pt-btn-secondary flex cursor-pointer items-center justify-center gap-1 px-2 py-1 text-xs font-semibold text-[var(--pt-ink-muted)]"
              >
                {sleeping ? (
                  <Sun className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
                ) : (
                  <Moon className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{sleeping ? copy.wakeBtn : copy.napBtn}</span>
              </button>
            </div>
          </div>

          <p className="mt-2 text-[0.75rem] text-[var(--pt-ink-muted)]">
            {copy.settingsHint}
          </p>
        </div>
      )}
    </div>
  )
}
