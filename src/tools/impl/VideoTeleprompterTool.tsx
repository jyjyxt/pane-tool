import {
  FileText,
  FlipHorizontal,
  FlipVertical,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SAMPLE_SCRIPT = `大家好，欢迎来到今天的分享！

今天我们演示如何使用 PaneTool 口播提词器，
打开页面就能直接进入专注录制状态。

[停顿 1 秒，保持微笑]

第一点：支持像素级平滑滚屏，你可以随时按空格键暂停或继续，
也可以用键盘上下方向键微调滚动速度。

第二点：如果你使用实体玻璃分光提词器，
只需开启「水平镜像」或「垂直翻转」，字幕就会自动适配反射镜面。

第三点：调节字号、行高和安全边距，让视线自然落在镜头附近。

感谢收看，我们下期视频见！`

const COPY: Record<
  LocaleId,
  {
    scriptBtn: string
    settingsBtn: string
    play: string
    pause: string
    restart: string
    fullscreen: string
    exitFullscreen: string
    sampleBtn: string
    speedLabel: string
    fontSizeLabel: string
    lineHeightLabel: string
    marginLabel: string
    mirrorX: string
    mirrorY: string
    showGuide: string
    countdownLabel: string
    wordsUnit: string
    statePlaying: string
    statePaused: string
    stateCountdown: string
    shortcutsHint: string
    placeholder: string
  }
> = {
  en: {
    scriptBtn: 'Script',
    settingsBtn: 'Settings',
    play: 'Start',
    pause: 'Pause',
    restart: 'Top',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    sampleBtn: 'Load Sample',
    speedLabel: 'Scroll Speed (px/s)',
    fontSizeLabel: 'Font Size (px)',
    lineHeightLabel: 'Line Height',
    marginLabel: 'Side Margin (%)',
    mirrorX: 'Horizontal Mirror (Beam Splitter)',
    mirrorY: 'Vertical Flip',
    showGuide: 'Reading Focus Line',
    countdownLabel: '3s Start Countdown',
    wordsUnit: 'words',
    statePlaying: 'Scrolling',
    statePaused: 'Paused',
    stateCountdown: 'Starting',
    shortcutsHint: 'Space Play/Pause · ↑/↓ Speed · R Top · M Mirror · F Fullscreen',
    placeholder: 'Paste your video script or keynote speech here...',
  },
  'zh-CN': {
    scriptBtn: '编辑稿件',
    settingsBtn: '参数',
    play: '开始滚屏',
    pause: '暂停',
    restart: '回顶',
    fullscreen: '全屏',
    exitFullscreen: '退出',
    sampleBtn: '加载示例稿',
    speedLabel: '滚屏速度（px/秒）',
    fontSizeLabel: '字体大小（px）',
    lineHeightLabel: '行高倍数',
    marginLabel: '左右安全边距（%）',
    mirrorX: '水平镜像（分光玻璃）',
    mirrorY: '垂直翻转',
    showGuide: '视线聚焦参考线',
    countdownLabel: '起播 3 秒倒计时',
    wordsUnit: '字',
    statePlaying: '滚动中',
    statePaused: '已暂停',
    stateCountdown: '倒计时',
    shortcutsHint: 'Space 播放/暂停 · ↑/↓ 调速 · R 回顶 · M 水平镜像 · F 全屏',
    placeholder: '在此粘贴你的短视频口播稿、直播提纲或演讲逐字稿...',
  },
  ja: {
    scriptBtn: '原稿編集',
    settingsBtn: '設定',
    play: '再生',
    pause: '一時停止',
    restart: '先頭',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    sampleBtn: 'サンプル読込',
    speedLabel: 'スクロール速度 (px/秒)',
    fontSizeLabel: '文字サイズ (px)',
    lineHeightLabel: '行間倍率',
    marginLabel: '左右余白 (%)',
    mirrorX: '左右反転（ハーフミラー）',
    mirrorY: '上下反転',
    showGuide: '視線ガイドライン',
    countdownLabel: '3秒カウントダウン',
    wordsUnit: '語',
    statePlaying: 'スクロール中',
    statePaused: '一時停止',
    stateCountdown: '開始待機',
    shortcutsHint: 'Space 再生/停止 · ↑/↓ 速度 · R 先頭 · M 反転 · F 全画面',
    placeholder: '動画の台本やスピーチ原稿を貼り付けてください...',
  },
}

function estimateSpeakingStats(text: string): { units: number; seconds: number } {
  const cjk = (text.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) ?? []).length
  const latinWords = (text.replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ').match(/[A-Za-z0-9]+/g) ?? []).length
  // Typical video delivery: ~210 CJK chars/min (~3.5/s), ~145 English words/min (~2.4/s)
  const seconds = Math.round(cjk / 3.5 + latinWords / 2.4)
  return { units: cjk + latinWords, seconds }
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function VideoTeleprompterTool() {
  const copy = useLocalizedCopy(COPY)
  const stageContainerRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const scrollPosRef = useRef(0)

  const [script, setScript] = useState(SAMPLE_SCRIPT)
  const [speed, setSpeed] = useState(52)
  const [fontSize, setFontSize] = useState(38)
  const [lineHeight, setLineHeight] = useState(1.65)
  const [marginPct, setMarginPct] = useState(10)
  const [mirrorX, setMirrorX] = useState(false)
  const [mirrorY, setMirrorY] = useState(false)
  const [showGuide, setShowGuide] = useState(true)
  const [useCountdown, setUseCountdown] = useState(true)
  const [isPlaying, setIsPlaying] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [progress, setProgress] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [scriptOpen, setScriptOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const stats = useMemo(() => estimateSpeakingStats(script), [script])

  const syncProgress = useCallback(() => {
    const el = scrollerRef.current
    if (!el) return
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight)
    setProgress(Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)))
  }, [])

  const handleRestart = useCallback(() => {
    setIsPlaying(false)
    setCountdown(0)
    scrollPosRef.current = 0
    if (scrollerRef.current) {
      scrollerRef.current.scrollTop = 0
    }
    setProgress(0)
  }, [])

  const togglePlay = useCallback(() => {
    if (isPlaying || countdown > 0) {
      setIsPlaying(false)
      setCountdown(0)
      return
    }
    if (scrollerRef.current) {
      scrollPosRef.current = scrollerRef.current.scrollTop
    }
    if (useCountdown) {
      setCountdown(3)
    } else {
      setIsPlaying(true)
    }
  }, [isPlaying, countdown, useCountdown])

  const toggleFullscreen = useCallback(async () => {
    const el = stageContainerRef.current
    if (!el) return
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // ignore unsupported fullscreen errors
    }
  }, [])

  // Countdown tick
  useEffect(() => {
    if (countdown <= 0) return
    const id = window.setTimeout(() => {
      if (countdown <= 1) {
        setCountdown(0)
        setIsPlaying(true)
      } else {
        setCountdown((c) => c - 1)
      }
    }, 1000)
    return () => window.clearTimeout(id)
  }, [countdown])

  // Smooth RAF scrolling loop
  useEffect(() => {
    if (!isPlaying) return
    let rafId = 0
    let lastTs = performance.now()

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000)
      lastTs = now
      const el = scrollerRef.current
      if (el) {
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight)
        scrollPosRef.current = Math.min(maxScroll, scrollPosRef.current + speed * dt)
        el.scrollTop = scrollPosRef.current
        const pct = maxScroll > 0 ? Math.min(100, Math.round((scrollPosRef.current / maxScroll) * 100)) : 100
        setProgress(pct)
        if (scrollPosRef.current >= maxScroll) {
          setIsPlaying(false)
          return
        }
      }
      rafId = requestAnimationFrame(step)
    }
    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [isPlaying, speed])

  // Track fullscreen changes
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  // Keyboard shortcuts (ignored when typing inside textarea/input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || target?.isContentEditable) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) togglePlay()
      } else if (e.code === 'ArrowUp') {
        e.preventDefault()
        setSpeed((s) => Math.min(240, s + 8))
      } else if (e.code === 'ArrowDown') {
        e.preventDefault()
        setSpeed((s) => Math.max(10, s - 8))
      } else if (e.key === 'r' || e.key === 'R') {
        if (!e.repeat) handleRestart()
      } else if (e.key === 'm' || e.key === 'M') {
        if (!e.repeat) setMirrorX((v) => !v)
      } else if (e.key === 'f' || e.key === 'F') {
        if (!e.repeat) void toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [togglePlay, handleRestart, toggleFullscreen])

  const transformStyle = useMemo(() => {
    const sx = mirrorX ? -1 : 1
    const sy = mirrorY ? -1 : 1
    return sx === 1 && sy === 1 ? undefined : `scale(${sx}, ${sy})`
  }, [mirrorX, mirrorY])

  const statusLabel =
    countdown > 0
      ? `${copy.stateCountdown} ${countdown}s`
      : isPlaying
        ? copy.statePlaying
        : copy.statePaused

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div
        ref={stageContainerRef}
        className={cn(
          'relative flex flex-col overflow-hidden rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[#0A0A0C] text-[#F5F5F7]',
          isFullscreen
            ? 'h-screen'
            : 'min-h-[420px] lg:flex-1 lg:min-h-[calc(100svh-12.5rem)]',
        )}
      >
        {/* Single-row Studio Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-[#121216] px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="primary" onClick={togglePlay}>
              {isPlaying || countdown > 0 ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  {copy.pause}
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  {copy.play}
                </>
              )}
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={handleRestart}>
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.restart}
            </ToolButton>

            {/* Inline Speed Stepper */}
            <div className="inline-flex items-center rounded-[var(--pt-radius-input)] border border-white/15 bg-white/5">
              <button
                type="button"
                onClick={() => setSpeed((s) => Math.max(10, s - 8))}
                aria-label="-"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="px-1.5 pt-mono text-[11px] font-semibold text-white/90 tabular-nums">
                {speed} px/s
              </span>
              <button
                type="button"
                onClick={() => setSpeed((s) => Math.min(240, s + 8))}
                aria-label="+"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMirrorX((v) => !v)}
              aria-pressed={mirrorX}
              className={cn(
                'inline-flex h-7 cursor-pointer items-center gap-1 rounded-[var(--pt-radius-input)] border px-2 pt-mono text-xs font-semibold transition-colors',
                mirrorX
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                  : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white',
              )}
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
              <span>X</span>
            </button>
            <button
              type="button"
              onClick={() => setMirrorY((v) => !v)}
              aria-pressed={mirrorY}
              className={cn(
                'inline-flex h-7 cursor-pointer items-center gap-1 rounded-[var(--pt-radius-input)] border px-2 pt-mono text-xs font-semibold transition-colors',
                mirrorY
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                  : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white',
              )}
            >
              <FlipVertical className="h-3.5 w-3.5" />
              <span>Y</span>
            </button>

            <span className="hidden items-center gap-1.5 pl-1 pt-mono text-[11px] text-white/60 tabular-nums md:inline-flex">
              <span>{statusLabel}</span>
              <span>·</span>
              <span>{stats.units} {copy.wordsUnit}</span>
              <span>·</span>
              <span>{formatDuration(stats.seconds)}</span>
              <span>·</span>
              <span>{progress}%</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {!isFullscreen && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setScriptOpen((v) => !v)
                    setSettingsOpen(false)
                  }}
                  aria-pressed={scriptOpen}
                  className={cn(
                    'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-input)] border px-2.5 text-xs font-semibold transition-colors',
                    scriptOpen
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                      : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white',
                  )}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>{copy.scriptBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen((v) => !v)
                    setScriptOpen(false)
                  }}
                  aria-pressed={settingsOpen}
                  aria-label={copy.settingsBtn}
                  className={cn(
                    'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-input)] border px-2.5 text-xs font-semibold transition-colors',
                    settingsOpen
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-white'
                      : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white',
                  )}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{copy.settingsBtn}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[var(--pt-radius-input)] border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? copy.exitFullscreen : copy.fullscreen}
              </span>
            </button>
          </div>
        </div>

        {/* Collapsible Settings Drawer */}
        {settingsOpen && !isFullscreen && (
          <div className="border-b border-[var(--pt-border)] bg-[var(--pt-surface)] px-4 py-3 text-[var(--pt-ink)]">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <ToolField label={copy.speedLabel} hint={`${speed} px/s`}>
                <input
                  type="range"
                  min={10}
                  max={240}
                  step={2}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <ToolField label={copy.fontSizeLabel} hint={`${fontSize} px`}>
                <input
                  type="range"
                  min={20}
                  max={76}
                  step={2}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <ToolField label={copy.lineHeightLabel} hint={`${lineHeight.toFixed(2)}×`}>
                <input
                  type="range"
                  min={1.2}
                  max={2.4}
                  step={0.05}
                  value={lineHeight}
                  onChange={(e) => setLineHeight(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
              <ToolField label={copy.marginLabel} hint={`${marginPct}%`}>
                <input
                  type="range"
                  min={4}
                  max={30}
                  step={2}
                  value={marginPct}
                  onChange={(e) => setMarginPct(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>
            <div className="mt-3 flex flex-wrap gap-4 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle checked={mirrorX} onChange={setMirrorX} label={copy.mirrorX} />
              <ToolToggle checked={mirrorY} onChange={setMirrorY} label={copy.mirrorY} />
              <ToolToggle checked={showGuide} onChange={setShowGuide} label={copy.showGuide} />
              <ToolToggle checked={useCountdown} onChange={setUseCountdown} label={copy.countdownLabel} />
            </div>
          </div>
        )}

        {/* Collapsible Script Drawer */}
        {scriptOpen && !isFullscreen && (
          <div className="space-y-2 border-b border-[var(--pt-border)] bg-[var(--pt-surface)] px-4 py-3 text-[var(--pt-ink)]">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-mono text-xs text-[var(--pt-ink-muted)] tabular-nums">
                {stats.units} {copy.wordsUnit} · {formatDuration(stats.seconds)}
              </span>
              <ToolButton size="sm" variant="secondary" onClick={() => setScript(SAMPLE_SCRIPT)}>
                <Sparkles className="h-3.5 w-3.5" />
                {copy.sampleBtn}
              </ToolButton>
            </div>
            <ToolTextarea
              rows={6}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder={copy.placeholder}
              className="w-full text-sm leading-relaxed"
            />
          </div>
        )}

        {/* Full-Stage Prompter Scroller */}
        <div className="relative min-h-[340px] flex-1">
          {showGuide && (
            <div className="pointer-events-none absolute inset-x-0 top-[34%] z-10 flex items-center">
              <div className="h-0.5 w-full bg-[#F5326F]/55" />
              <div className="absolute left-3 h-3 w-3 rotate-45 bg-[#F5326F]" />
              <div className="absolute right-3 h-3 w-3 rotate-45 bg-[#F5326F]" />
            </div>
          )}

          {countdown > 0 && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/65">
              <div className="pt-mono text-7xl font-black text-[#F5326F]">{countdown}</div>
            </div>
          )}

          <div
            ref={scrollerRef}
            onScroll={() => {
              if (!isPlaying && scrollerRef.current) {
                scrollPosRef.current = scrollerRef.current.scrollTop
              }
              syncProgress()
            }}
            onClick={togglePlay}
            style={{ transform: transformStyle }}
            className="absolute inset-0 cursor-pointer overflow-y-auto select-none"
          >
            <div
              style={{
                paddingLeft: `${marginPct}%`,
                paddingRight: `${marginPct}%`,
                paddingTop: '140px',
                paddingBottom: '260px',
                fontSize: `${fontSize}px`,
                lineHeight,
              }}
              className="whitespace-pre-wrap font-semibold tracking-wide text-[#F7F7FA]"
            >
              {script || copy.placeholder}
            </div>
          </div>
        </div>
      </div>

      {/* Shortcuts Hint Below Primary Stage */}
      <p className="px-1 text-center pt-mono text-[11px] text-[var(--pt-ink-muted)]">
        {copy.shortcutsHint}
      </p>
    </div>
  )
}
