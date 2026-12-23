import { Hand, Minus, Pause, Play, Plus, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type BeatLevel = 'accent' | 'normal' | 'mute'
type SoundTimbre = 'woodblock' | 'classic' | 'rimshot' | 'soft'
type Subdivision = 1 | 2 | 3 | 4

interface TimeSignature {
  label: string
  beats: number
  unit: number
  defaultPattern: BeatLevel[]
}

const TIME_SIGNATURES: readonly TimeSignature[] = [
  { label: '2/4', beats: 2, unit: 4, defaultPattern: ['accent', 'normal'] },
  { label: '3/4', beats: 3, unit: 4, defaultPattern: ['accent', 'normal', 'normal'] },
  { label: '4/4', beats: 4, unit: 4, defaultPattern: ['accent', 'normal', 'normal', 'normal'] },
  {
    label: '5/4',
    beats: 5,
    unit: 4,
    defaultPattern: ['accent', 'normal', 'normal', 'accent', 'normal'],
  },
  {
    label: '6/8',
    beats: 6,
    unit: 8,
    defaultPattern: ['accent', 'normal', 'normal', 'accent', 'normal', 'normal'],
  },
  {
    label: '7/8',
    beats: 7,
    unit: 8,
    defaultPattern: ['accent', 'normal', 'normal', 'accent', 'normal', 'accent', 'normal'],
  },
  {
    label: '9/8',
    beats: 9,
    unit: 8,
    defaultPattern: ['accent', 'normal', 'normal', 'accent', 'normal', 'normal', 'accent', 'normal', 'normal'],
  },
  {
    label: '12/8',
    beats: 12,
    unit: 8,
    defaultPattern: [
      'accent', 'normal', 'normal',
      'accent', 'normal', 'normal',
      'accent', 'normal', 'normal',
      'accent', 'normal', 'normal',
    ],
  },
]

const TEMPO_PRESETS = [60, 72, 84, 96, 108, 120, 132, 144, 160, 180]

function getTempoMarking(bpm: number): string {
  if (bpm < 40) return 'Grave'
  if (bpm < 60) return 'Largo'
  if (bpm < 66) return 'Larghetto'
  if (bpm < 76) return 'Adagio'
  if (bpm < 108) return 'Andante'
  if (bpm < 120) return 'Moderato'
  if (bpm < 156) return 'Allegro'
  if (bpm < 176) return 'Vivace'
  if (bpm < 200) return 'Presto'
  return 'Prestissimo'
}

function scheduleClick(
  ctx: AudioContext,
  time: number,
  level: BeatLevel | 'sub',
  timbre: SoundTimbre,
  volume: number,
) {
  if (level === 'mute' || volume <= 0) return

  const gain = ctx.createGain()
  const peak =
    volume * (level === 'accent' ? 1.0 : level === 'normal' ? 0.65 : 0.34)

  if (timbre === 'woodblock') {
    const osc = ctx.createOscillator()
    const baseFreq = level === 'accent' ? 1180 : level === 'normal' ? 840 : 620
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(baseFreq, time)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, time + 0.035)
    gain.gain.setValueAtTime(0.001, time)
    gain.gain.linearRampToValueAtTime(peak, time + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.055)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(time)
    osc.stop(time + 0.06)
    return
  }

  if (timbre === 'rimshot') {
    const osc = ctx.createOscillator()
    osc.type = 'square'
    const freq = level === 'accent' ? 1650 : level === 'normal' ? 1120 : 880
    osc.frequency.setValueAtTime(freq, time)
    osc.frequency.exponentialRampToValueAtTime(220, time + 0.025)
    gain.gain.setValueAtTime(0.001, time)
    gain.gain.linearRampToValueAtTime(peak * 0.75, time + 0.0015)
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.032)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(time)
    osc.stop(time + 0.035)
    return
  }

  if (timbre === 'soft') {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(
      level === 'accent' ? 880 : level === 'normal' ? 660 : 520,
      time,
    )
    gain.gain.setValueAtTime(0.001, time)
    gain.gain.linearRampToValueAtTime(peak * 0.8, time + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.08)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(time)
    osc.stop(time + 0.085)
    return
  }

  // Classic digital beep
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(
    level === 'accent' ? 1500 : level === 'normal' ? 1000 : 750,
    time,
  )
  gain.gain.setValueAtTime(0.001, time)
  gain.gain.linearRampToValueAtTime(peak, time + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.045)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(time)
  osc.stop(time + 0.05)
}

const COPY: Record<
  LocaleId,
  {
    stageTitle: string
    startBtn: string
    stopBtn: string
    tapBtn: string
    measureLabel: string
    beatMsLabel: string
    markingLabel: string
    controlsTitle: string
    timeSigLabel: string
    subdivLabel: string
    sub1: string
    sub2: string
    sub3: string
    sub4: string
    soundLabel: string
    soundWood: string
    soundClassic: string
    soundRim: string
    soundSoft: string
    volumeLabel: string
    patternTitle: string
    patternHint: string
    levelAccent: string
    levelNormal: string
    levelMute: string
    presetsLabel: string
    shortcutsHint: string
  }
> = {
  en: {
    stageTitle: 'Precision Web Audio Metronome',
    startBtn: 'Start',
    stopBtn: 'Stop',
    tapBtn: 'Tap Tempo (T)',
    measureLabel: 'Measure',
    beatMsLabel: 'Beat Interval',
    markingLabel: 'Tempo Marking',
    controlsTitle: 'Meter, Subdivision & Timbre',
    timeSigLabel: 'Time Signature',
    subdivLabel: 'Subdivision',
    sub1: '1× Quarter (♩)',
    sub2: '2× Eighth (♫)',
    sub3: '3× Triplet (3)',
    sub4: '4× Sixteenth (♬)',
    soundLabel: 'Click Sound',
    soundWood: 'Woodblock',
    soundClassic: 'Classic Digital',
    soundRim: 'Crisp Rimshot',
    soundSoft: 'Soft Sine Pulse',
    volumeLabel: 'Volume',
    patternTitle: 'Interactive Beat Accent Grid',
    patternHint: 'Click any beat pill to cycle: Accent → Normal → Mute.',
    levelAccent: 'Accent',
    levelNormal: 'Normal',
    levelMute: 'Mute',
    presetsLabel: 'Quick BPM Presets',
    shortcutsHint: 'Shortcuts: Space = Start/Stop · T = Tap Tempo · ↑/↓ = ±1 BPM',
  },
  'zh-CN': {
    stageTitle: '高精度 Web Audio 专业节拍器',
    startBtn: '开始打拍',
    stopBtn: '停止',
    tapBtn: '敲击测速 (T)',
    measureLabel: '当前小节',
    beatMsLabel: '每拍间隔',
    markingLabel: '速度术语',
    controlsTitle: '拍号、细分节奏与音色',
    timeSigLabel: '拍号 (Time Signature)',
    subdivLabel: '细分节奏 (Subdivision)',
    sub1: '1× 四分音符 (♩)',
    sub2: '2× 八分音符 (♫)',
    sub3: '3× 三连音 (Triplet)',
    sub4: '4× 十六分音符 (♬)',
    soundLabel: '节拍音色',
    soundWood: '木鱼 / Woodblock',
    soundClassic: '经典电子嘀答',
    soundRim: '清脆鼓边 (Rimshot)',
    soundSoft: '柔和正弦脉冲',
    volumeLabel: '音量',
    patternTitle: '自定义重拍 / 弱拍 / 休止网格',
    patternHint: '点击下方任意拍位，循环切换：重拍 (Accent) → 常规 (Normal) → 静音 (Mute)。',
    levelAccent: '重拍',
    levelNormal: '常规',
    levelMute: '静音',
    presetsLabel: '常用 BPM 速度预设',
    shortcutsHint: '快捷键：Space 启停 · T 敲击测速 · ↑/↓ 微调 ±1 BPM',
  },
  ja: {
    stageTitle: '高精度 Web Audio メトロノーム',
    startBtn: 'スタート',
    stopBtn: 'ストップ',
    tapBtn: 'タップテンポ (T)',
    measureLabel: '小節数',
    beatMsLabel: '1拍の間隔',
    markingLabel: '速度記号',
    controlsTitle: '拍子・分割リズム＆音色設定',
    timeSigLabel: '拍子 (Time Signature)',
    subdivLabel: '音符分割 (Subdivision)',
    sub1: '1× 四分音符 (♩)',
    sub2: '2× 八分音符 (♫)',
    sub3: '3× 三連符 (Triplet)',
    sub4: '4× 十六分音符 (♬)',
    soundLabel: 'クリック音色',
    soundWood: 'ウッドブロック',
    soundClassic: 'クラシック電子音',
    soundRim: 'リムショット',
    soundSoft: 'ソフトサイン波',
    volumeLabel: '音量',
    patternTitle: 'アクセント＆ミュート設定',
    patternHint: '各拍をクリックして 強拍 → 通常 → ミュート を切り替えられます。',
    levelAccent: '強拍',
    levelNormal: '通常',
    levelMute: '消音',
    presetsLabel: '定番 BPM プリセット',
    shortcutsHint: 'ショートカット: Space 再生/停止 · T タップテンポ · ↑/↓ ±1 BPM',
  },
}

export function MetronomeTool() {
  const copy = useLocalizedCopy(COPY)

  const [bpm, setBpm] = useState(120)
  const [sigIndex, setSigIndex] = useState(2) // 4/4
  const [pattern, setPattern] = useState<BeatLevel[]>(TIME_SIGNATURES[2].defaultPattern)
  const [subdivision, setSubdivision] = useState<Subdivision>(1)
  const [timbre, setTimbre] = useState<SoundTimbre>('woodblock')
  const [volume, setVolume] = useState(0.8)
  const [isPlaying, setIsPlaying] = useState(false)
  const [activeBeat, setActiveBeat] = useState(-1)
  const [activeSub, setActiveSub] = useState(0)
  const [measureCount, setMeasureCount] = useState(1)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const timerIdRef = useRef<number | null>(null)
  const visualTimeoutsRef = useRef<Set<number>>(new Set())
  const nextNoteTimeRef = useRef(0)
  const measureRef = useRef(1)
  const beatInMeasureRef = useRef(0)
  const subInBeatRef = useRef(0)
  const tapTimesRef = useRef<number[]>([])

  // Live refs so Web Audio lookahead scheduler picks up instant edits without restarting
  const liveRef = useRef({ bpm, pattern, subdivision, timbre, volume })
  liveRef.current = { bpm, pattern, subdivision, timbre, volume }

  const currentSig = TIME_SIGNATURES[sigIndex]

  const clampBpm = (val: number) => Math.max(20, Math.min(300, Math.round(val)))

  const clearVisualTimeouts = useCallback(() => {
    for (const tid of visualTimeoutsRef.current) {
      window.clearTimeout(tid)
    }
    visualTimeoutsRef.current.clear()
  }, [])

  const stop = useCallback(() => {
    if (timerIdRef.current !== null) {
      window.clearInterval(timerIdRef.current)
      timerIdRef.current = null
    }
    clearVisualTimeouts()
    setIsPlaying(false)
    setActiveBeat(-1)
    setActiveSub(0)
  }, [clearVisualTimeouts])

  const start = useCallback(() => {
    if (timerIdRef.current !== null) {
      window.clearInterval(timerIdRef.current)
      timerIdRef.current = null
    }
    clearVisualTimeouts()

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx()
      }
    } catch {
      return
    }
    const ctx = audioCtxRef.current
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }

    measureRef.current = 1
    beatInMeasureRef.current = 0
    subInBeatRef.current = 0
    setMeasureCount(1)
    nextNoteTimeRef.current = ctx.currentTime + 0.05
    setIsPlaying(true)

    const lookaheadMs = 25
    const scheduleAheadSec = 0.12

    const tick = () => {
      const c = audioCtxRef.current
      if (!c) return

      // Guard against browser background-tab timer throttling or device sleep causing catch-up bursts
      if (nextNoteTimeRef.current < c.currentTime - 0.15) {
        nextNoteTimeRef.current = c.currentTime + 0.05
      }

      let scheduledThisTick = 0
      while (nextNoteTimeRef.current < c.currentTime + scheduleAheadSec && scheduledThisTick < 32) {
        scheduledThisTick += 1
        const { bpm: curBpm, pattern: curPattern, subdivision: curSub, timbre: curTimbre, volume: curVol } =
          liveRef.current

        if (subInBeatRef.current >= curSub) {
          subInBeatRef.current = 0
          beatInMeasureRef.current += 1
        }
        if (beatInMeasureRef.current >= curPattern.length) {
          beatInMeasureRef.current = 0
          measureRef.current += 1
        }

        const beatIdx = beatInMeasureRef.current
        const subIdx = subInBeatRef.current
        const currentMeasure = measureRef.current
        const scheduledTime = nextNoteTimeRef.current

        const level = subIdx === 0 ? (curPattern[beatIdx] ?? 'normal') : 'sub'
        scheduleClick(c, scheduledTime, level, curTimbre, curVol)

        const delayMs = Math.max(0, (scheduledTime - c.currentTime) * 1000)
        const tid = window.setTimeout(() => {
          visualTimeoutsRef.current.delete(tid)
          setActiveBeat(beatIdx)
          setActiveSub(subIdx)
          setMeasureCount(currentMeasure)
        }, delayMs)
        visualTimeoutsRef.current.add(tid)

        const secPerBeat = 60 / curBpm
        nextNoteTimeRef.current += secPerBeat / curSub

        subInBeatRef.current += 1
        if (subInBeatRef.current >= curSub) {
          subInBeatRef.current = 0
          beatInMeasureRef.current += 1
          if (beatInMeasureRef.current >= curPattern.length) {
            beatInMeasureRef.current = 0
            measureRef.current += 1
          }
        }
      }
    }

    tick()
    timerIdRef.current = window.setInterval(tick, lookaheadMs)
  }, [clearVisualTimeouts])

  const togglePlay = useCallback(() => {
    if (isPlaying) stop()
    else start()
  }, [isPlaying, start, stop])

  const handleTapTempo = useCallback(() => {
    const now = performance.now()
    const recent = tapTimesRef.current.filter((t) => now - t < 2500)
    recent.push(now)
    if (recent.length > 8) recent.shift()
    tapTimesRef.current = recent

    if (recent.length >= 2) {
      let sum = 0
      for (let i = 1; i < recent.length; i++) {
        sum += recent[i] - recent[i - 1]
      }
      const avgMs = sum / (recent.length - 1)
      if (avgMs > 0) {
        setBpm(clampBpm(60000 / avgMs))
      }
    }
  }, [])

  useEffect(() => {
    return () => {
      if (timerIdRef.current !== null) window.clearInterval(timerIdRef.current)
      clearVisualTimeouts()
      if (audioCtxRef.current) {
        void audioCtxRef.current.close()
        audioCtxRef.current = null
      }
    }
  }, [clearVisualTimeouts])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault()
        handleTapTempo()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setBpm((b) => clampBpm(b + 1))
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setBpm((b) => clampBpm(b - 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [togglePlay, handleTapTempo])

  const handleChangeSignature = (idx: number) => {
    setSigIndex(idx)
    setPattern([...TIME_SIGNATURES[idx].defaultPattern])
    measureRef.current = 1
    beatInMeasureRef.current = 0
    subInBeatRef.current = 0
  }

  const cycleBeat = (idx: number) => {
    setPattern((prev) =>
      prev.map((lvl, i) =>
        i !== idx
          ? lvl
          : lvl === 'accent'
            ? 'normal'
            : lvl === 'normal'
              ? 'mute'
              : 'accent',
      ),
    )
  }

  const beatMs = useMemo(() => (60000 / bpm).toFixed(1), [bpm])
  const marking = useMemo(() => getTempoMarking(bpm), [bpm])

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={copy.markingLabel} value={marking} />
        <StatTile label={copy.beatMsLabel} value={`${beatMs} ms`} />
        <StatTile label={copy.measureLabel} value={`#${measureCount}`} />
      </div>

      <ToolPanel title={copy.stageTitle} dark>
        <div className="flex flex-col items-center gap-5 py-3">
          {/* Giant BPM Display */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-baseline gap-2">
              <span className="pt-mono text-6xl font-extrabold tracking-tight sm:text-7xl">
                {bpm}
              </span>
              <span className="text-sm font-semibold uppercase tracking-widest opacity-70">
                BPM
              </span>
            </div>
            <ToolBadge tone="accent">
              {currentSig.label} · {marking}
            </ToolBadge>
          </div>

          {/* Fine BPM controls + slider */}
          <div className="flex w-full max-w-lg flex-col gap-3">
            <input
              type="range"
              min={20}
              max={300}
              value={bpm}
              onChange={(e) => setBpm(clampBpm(Number(e.target.value)))}
              className="w-full accent-[var(--pt-accent)]"
            />
            <div className="flex flex-wrap items-center justify-center gap-2">
              <ToolButton variant="secondary" size="sm" onClick={() => setBpm((b) => clampBpm(b - 5))}>
                -5
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={() => setBpm((b) => clampBpm(b - 1))}>
                <Minus className="h-3.5 w-3.5" />1
              </ToolButton>
              <ToolButton variant="primary" onClick={togglePlay} className="min-w-[140px]">
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isPlaying ? copy.stopBtn : copy.startBtn}
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={() => setBpm((b) => clampBpm(b + 1))}>
                <Plus className="h-3.5 w-3.5" />1
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={() => setBpm((b) => clampBpm(b + 5))}>
                +5
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={handleTapTempo}>
                <Hand className="h-3.5 w-3.5" />
                {copy.tapBtn}
              </ToolButton>
            </div>
          </div>

          {/* Visual Beat Sequencer Bar */}
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            {pattern.map((lvl, idx) => {
              const isActive = isPlaying && activeBeat === idx
              const isDownbeatHit = isActive && activeSub === 0
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => cycleBeat(idx)}
                  className="flex h-14 w-12 cursor-pointer flex-col items-center justify-center rounded-xl border transition-transform duration-100"
                  style={{
                    transform: isDownbeatHit ? 'scale(1.12)' : isActive ? 'scale(1.04)' : 'scale(1)',
                    borderColor: isActive
                      ? 'var(--pt-accent)'
                      : lvl === 'accent'
                        ? 'rgba(255,255,255,0.45)'
                        : 'rgba(255,255,255,0.16)',
                    background: isActive
                      ? 'var(--pt-accent)'
                      : lvl === 'accent'
                        ? 'rgba(255,255,255,0.16)'
                        : lvl === 'mute'
                          ? 'rgba(255,255,255,0.03)'
                          : 'rgba(255,255,255,0.08)',
                    opacity: lvl === 'mute' && !isActive ? 0.45 : 1,
                  }}
                >
                  <span className="pt-mono text-sm font-bold">{idx + 1}</span>
                  <span className="text-[0.75rem] opacity-80">
                    {lvl === 'accent' ? '●' : lvl === 'normal' ? '○' : '×'}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="text-xs opacity-65">{copy.shortcutsHint}</div>
        </div>
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel title={copy.controlsTitle}>
          <div className="grid gap-3 sm:grid-cols-2">
            <ToolField label={copy.timeSigLabel}>
              <ToolSelect
                value={sigIndex}
                onChange={(e) => handleChangeSignature(Number(e.target.value))}
              >
                {TIME_SIGNATURES.map((s, idx) => (
                  <option key={s.label} value={idx}>
                    {s.label}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.subdivLabel}>
              <ToolSelect
                value={subdivision}
                onChange={(e) => setSubdivision(Number(e.target.value) as Subdivision)}
              >
                <option value={1}>{copy.sub1}</option>
                <option value={2}>{copy.sub2}</option>
                <option value={3}>{copy.sub3}</option>
                <option value={4}>{copy.sub4}</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={copy.soundLabel}>
              <ToolSelect
                value={timbre}
                onChange={(e) => setTimbre(e.target.value as SoundTimbre)}
              >
                <option value="woodblock">{copy.soundWood}</option>
                <option value="classic">{copy.soundClassic}</option>
                <option value="rimshot">{copy.soundRim}</option>
                <option value="soft">{copy.soundSoft}</option>
              </ToolSelect>
            </ToolField>

            <ToolField label={`${copy.volumeLabel}: ${Math.round(volume * 100)}%`}>
              <div className="flex items-center gap-2 pt-1.5">
                <Volume2 className="h-4 w-4 text-[var(--pt-ink-muted)]" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </div>
            </ToolField>
          </div>
        </ToolPanel>

        <ToolPanel title={copy.patternTitle}>
          <div className="space-y-3">
            <p className="text-xs text-[var(--pt-ink-soft)]">{copy.patternHint}</p>
            <div className="flex flex-wrap gap-2 text-xs text-[var(--pt-ink-muted)]">
              <span>● {copy.levelAccent}</span>
              <span>○ {copy.levelNormal}</span>
              <span>× {copy.levelMute}</span>
            </div>

            <div className="border-t border-[var(--pt-border-subtle)] pt-3">
              <div className="mb-2 text-xs font-medium text-[var(--pt-ink-muted)]">
                {copy.presetsLabel}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TEMPO_PRESETS.map((preset) => (
                  <ToolButton
                    key={preset}
                    variant={bpm === preset ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setBpm(preset)}
                  >
                    {preset}
                  </ToolButton>
                ))}
              </div>
            </div>
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
