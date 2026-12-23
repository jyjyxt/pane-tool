import {
  FlipHorizontal,
  FlipVertical,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

const SAMPLE_SCRIPT = `大家好，欢迎来到今天的分享！

今天我们演示如何使用 PaneTool 的纯本地口播提词器。
无需安装任何客户端，打开浏览器就能直接进入专注录制状态。

[停顿 1 秒，保持微笑]

第一点：支持像素级平滑滚屏，你可以随时按空格键暂停或继续，
也可以用键盘上下方向键微调滚动速度。

第二点：如果你使用实体玻璃分光提词器，
只需开启「水平镜像」或「垂直翻转」，字幕就会自动适配反射镜面。

第三点：全程 100% 离线运行，你的演讲稿与商业脚本不会上传到任何服务器。

感谢收看，我们下期视频见！`

const COPY: Record<
  LocaleId,
  {
    scriptTitle: string
    stageTitle: string
    controlsTitle: string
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
    statWords: string
    statEstTime: string
    statProgress: string
    statState: string
    statePlaying: string
    statePaused: string
    stateCountdown: string
    shortcutsHint: string
    placeholder: string
  }
> = {
  en: {
    scriptTitle: 'Teleprompter Script',
    stageTitle: 'Live Prompter Stage',
    controlsTitle: 'Scroll, Typography & Mirror Controls',
    play: 'Start',
    pause: 'Pause',
    restart: 'Top',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    sampleBtn: 'Load Sample',
    speedLabel: 'Scroll Speed (px/s)',
    fontSizeLabel: 'Font Size (px)',
    lineHeightLabel: 'Line Height',
    marginLabel: 'Side Margin (%)',
    mirrorX: 'Horizontal Mirror (Beam Splitter)',
    mirrorY: 'Vertical Flip',
    showGuide: 'Reading Focus Line',
    countdownLabel: '3s Start Countdown',
    statWords: 'Chars / Words',
    statEstTime: 'Est. Reading Time',
    statProgress: 'Progress',
    statState: 'Status',
    statePlaying: 'Scrolling',
    statePaused: 'Paused',
    stateCountdown: 'Starting',
    shortcutsHint: 'Shortcuts: Space = Play/Pause · ↑/↓ = Speed · R = Top · M = Mirror · F = Fullscreen',
    placeholder: 'Paste your video script or keynote speech here...',
  },
  'zh-CN': {
    scriptTitle: '口播逐字稿',
    stageTitle: '提词器放映台',
    controlsTitle: '滚屏速度、字号与镜像控制',
    play: '开始滚屏',
    pause: '暂停',
    restart: '回到顶部',
    fullscreen: '全屏提词',
    exitFullscreen: '退出全屏',
    sampleBtn: '加载示例稿',
    speedLabel: '滚屏速度（px/秒）',
    fontSizeLabel: '字体大小（px）',
    lineHeightLabel: '行高倍数',
    marginLabel: '左右安全边距（%）',
    mirrorX: '水平镜像（适配分光提词玻璃）',
    mirrorY: '垂直翻转',
    showGuide: '显示视线聚焦参考线',
    countdownLabel: '起播 3 秒倒计时',
    statWords: '字数 / 词数',
    statEstTime: '预估口播时长',
    statProgress: '播放进度',
    statState: '运行状态',
    statePlaying: '滚动中',
    statePaused: '已暂停',
    stateCountdown: '准备起播',
    shortcutsHint: '快捷键：Space 播放/暂停 · ↑/↓ 调速 · R 回顶 · M 水平镜像 · F 全屏',
    placeholder: '在此粘贴你的短视频口播稿、直播提纲或演讲逐字稿...',
  },
  ja: {
    scriptTitle: '読み上げ原稿',
    stageTitle: 'テレプロンプター表示',
    controlsTitle: 'スクロール・文字・反転設定',
    play: '再生',
    pause: '一時停止',
    restart: '先頭へ',
    fullscreen: '全画面',
    exitFullscreen: '全画面終了',
    sampleBtn: 'サンプル読込',
    speedLabel: 'スクロール速度 (px/秒)',
    fontSizeLabel: '文字サイズ (px)',
    lineHeightLabel: '行間倍率',
    marginLabel: '左右余白 (%)',
    mirrorX: '左右反転（ハーフミラー対応）',
    mirrorY: '上下反転',
    showGuide: '視線ガイドラインを表示',
    countdownLabel: '3秒カウントダウン後に開始',
    statWords: '文字 / 単語数',
    statEstTime: '推定読み上げ時間',
    statProgress: '進行率',
    statState: '状態',
    statePlaying: 'スクロール中',
    statePaused: '一時停止',
    stateCountdown: '開始待機',
    shortcutsHint: 'ショートカット：Space 再生/停止 · ↑/↓ 速度 · R 先頭 · M 反転 · F 全画面',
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

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statWords} value={stats.units} />
        <StatTile label={copy.statEstTime} value={formatDuration(stats.seconds)} />
        <StatTile label={copy.statProgress} value={`${progress}%`} />
        <StatTile
          label={copy.statState}
          value={
            countdown > 0
              ? `${copy.stateCountdown} (${countdown})`
              : isPlaying
                ? copy.statePlaying
                : copy.statePaused
          }
        />
      </div>

      <div
        ref={stageContainerRef}
        className={`relative overflow-hidden rounded-[var(--pt-radius-card)] border-2 border-[var(--pt-border)] bg-[#0A0A0C] text-[#F5F5F7] ${
          isFullscreen ? 'flex h-screen flex-col' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-[#121216] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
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
            <ToolButton
              size="sm"
              variant={mirrorX ? 'primary' : 'ghost'}
              onClick={() => setMirrorX((v) => !v)}
              className="!text-white"
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
              X
            </ToolButton>
            <ToolButton
              size="sm"
              variant={mirrorY ? 'primary' : 'ghost'}
              onClick={() => setMirrorY((v) => !v)}
              className="!text-white"
            >
              <FlipVertical className="h-3.5 w-3.5" />
              Y
            </ToolButton>
            <ToolBadge tone="neutral">{speed} px/s</ToolBadge>
          </div>

          <ToolButton size="sm" variant="secondary" onClick={() => void toggleFullscreen()}>
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {isFullscreen ? copy.exitFullscreen : copy.fullscreen}
          </ToolButton>
        </div>

        <div className={`relative ${isFullscreen ? 'flex-1' : 'h-[360px]'}`}>
          {showGuide && (
            <div className="pointer-events-none absolute inset-x-0 top-[34%] z-10 flex items-center">
              <div className="h-0.5 w-full bg-[#F5326F]/55" />
              <div className="absolute left-3 h-3 w-3 -translate-y-0 rotate-45 bg-[#F5326F]" />
              <div className="absolute right-3 h-3 w-3 -translate-y-0 rotate-45 bg-[#F5326F]" />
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
            className="h-full cursor-pointer overflow-y-auto select-none"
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

      <ToolPanel title={copy.controlsTitle} eyebrow={copy.shortcutsHint}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

        <div className="mt-4 flex flex-wrap gap-4 border-t border-[var(--pt-border-subtle)] pt-3.5">
          <ToolToggle checked={mirrorX} onChange={setMirrorX} label={copy.mirrorX} />
          <ToolToggle checked={mirrorY} onChange={setMirrorY} label={copy.mirrorY} />
          <ToolToggle checked={showGuide} onChange={setShowGuide} label={copy.showGuide} />
          <ToolToggle checked={useCountdown} onChange={setUseCountdown} label={copy.countdownLabel} />
        </div>
      </ToolPanel>

      <ToolPanel
        title={copy.scriptTitle}
        actions={
          <ToolButton size="sm" variant="secondary" onClick={() => setScript(SAMPLE_SCRIPT)}>
            <Sparkles className="h-3.5 w-3.5" />
            {copy.sampleBtn}
          </ToolButton>
        }
      >
        <ToolTextarea
          rows={8}
          value={script}
          onChange={(e) => setScript(e.target.value)}
          placeholder={copy.placeholder}
          className="w-full text-sm leading-relaxed"
        />
      </ToolPanel>
    </div>
  )
}
