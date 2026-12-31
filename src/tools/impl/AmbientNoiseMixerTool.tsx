import {
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  observeDevicePixelRatio,
  observeElementVisibility,
} from '#/lib/canvasRuntime'

type ChannelId =
  | 'white'
  | 'pink'
  | 'brown'
  | 'rain'
  | 'wind'
  | 'ocean'
  | 'drone'
  | 'binaural'

interface ChannelDef {
  id: ChannelId
  color: string
}

const CHANNELS: ChannelDef[] = [
  { id: 'white', color: '#94A3B8' },
  { id: 'pink', color: '#F5326F' },
  { id: 'brown', color: '#D97706' },
  { id: 'rain', color: '#10A8CB' },
  { id: 'wind', color: '#38BDF8' },
  { id: 'ocean', color: '#2563EB' },
  { id: 'drone', color: '#8457EA' },
  { id: 'binaural', color: '#6B9B00' },
]

type MixLevels = Record<ChannelId, number>

const PRESETS: Record<string, { levels: MixLevels }> = {
  deepWork: {
    levels: { white: 0, pink: 28, brown: 45, rain: 20, wind: 0, ocean: 0, drone: 15, binaural: 0 },
  },
  rainyCafe: {
    levels: { white: 0, pink: 15, brown: 25, rain: 72, wind: 22, ocean: 0, drone: 0, binaural: 0 },
  },
  oceanSleep: {
    levels: { white: 0, pink: 12, brown: 35, rain: 0, wind: 18, ocean: 70, drone: 10, binaural: 0 },
  },
  libraryPink: {
    levels: { white: 14, pink: 60, brown: 20, rain: 0, wind: 0, ocean: 0, drone: 0, binaural: 0 },
  },
  alphaFlow: {
    levels: { white: 0, pink: 22, brown: 30, rain: 18, wind: 0, ocean: 0, drone: 24, binaural: 42 },
  },
}

function createNoiseBuffer(ctx: AudioContext, kind: 'white' | 'pink' | 'brown'): AudioBuffer {
  const sampleRate = ctx.sampleRate
  const length = sampleRate * 4 // 4-second seamless loop
  const buffer = ctx.createBuffer(2, length, sampleRate)

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch)
    if (kind === 'white') {
      for (let i = 0; i < length; i++) {
        out[i] = (Math.random() * 2 - 1) * 0.45
      }
    } else if (kind === 'pink') {
      let b0 = 0
      let b1 = 0
      let b2 = 0
      let b3 = 0
      let b4 = 0
      let b5 = 0
      let b6 = 0
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1
        b0 = 0.99886 * b0 + w * 0.0555179
        b1 = 0.99332 * b1 + w * 0.0750759
        b2 = 0.969 * b2 + w * 0.153852
        b3 = 0.8665 * b3 + w * 0.3104856
        b4 = 0.55 * b4 + w * 0.5329522
        b5 = -0.7616 * b5 - w * 0.016898
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.06
        b6 = w * 0.115926
      }
    } else {
      let lastOut = 0
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1
        out[i] = (lastOut + 0.02 * w) / 1.02
        lastOut = out[i]
        out[i] *= 2.4
      }
    }
  }
  return buffer
}

interface AudioEngineHandle {
  ctx: AudioContext
  masterGain: GainNode
  analyser: AnalyserNode
  channelGains: Record<ChannelId, GainNode>
  binauralRightOsc: OscillatorNode
  stop: () => void
}

function buildAudioEngine(
  initialLevels: MixLevels,
  masterVol: number,
  binauralHz: number,
): AudioEngineHandle {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new AudioCtx()
  const masterGain = ctx.createGain()
  masterGain.gain.value = masterVol / 100

  const analyser = ctx.createAnalyser()
  analyser.fftSize = 256
  analyser.smoothingTimeConstant = 0.82

  masterGain.connect(analyser)
  analyser.connect(ctx.destination)

  const whiteBuf = createNoiseBuffer(ctx, 'white')
  const pinkBuf = createNoiseBuffer(ctx, 'pink')
  const brownBuf = createNoiseBuffer(ctx, 'brown')

  const nodesToStop: Array<{ stop: () => void }> = []
  const channelGains = {} as Record<ChannelId, GainNode>

  const makeChannelGain = (id: ChannelId): GainNode => {
    const g = ctx.createGain()
    g.gain.value = (initialLevels[id] / 100) * 0.65
    g.connect(masterGain)
    channelGains[id] = g
    return g
  }

  // 1. White
  const whiteSrc = ctx.createBufferSource()
  whiteSrc.buffer = whiteBuf
  whiteSrc.loop = true
  const whiteFilter = ctx.createBiquadFilter()
  whiteFilter.type = 'lowpass'
  whiteFilter.frequency.value = 9000
  whiteSrc.connect(whiteFilter).connect(makeChannelGain('white'))
  whiteSrc.start()
  nodesToStop.push(whiteSrc)

  // 2. Pink
  const pinkSrc = ctx.createBufferSource()
  pinkSrc.buffer = pinkBuf
  pinkSrc.loop = true
  pinkSrc.connect(makeChannelGain('pink'))
  pinkSrc.start()
  nodesToStop.push(pinkSrc)

  // 3. Brown
  const brownSrc = ctx.createBufferSource()
  brownSrc.buffer = brownBuf
  brownSrc.loop = true
  const brownFilter = ctx.createBiquadFilter()
  brownFilter.type = 'lowpass'
  brownFilter.frequency.value = 420
  brownSrc.connect(brownFilter).connect(makeChannelGain('brown'))
  brownSrc.start()
  nodesToStop.push(brownSrc)

  // 4. Rain (bandpass + high shelf shimmer)
  const rainSrc = ctx.createBufferSource()
  rainSrc.buffer = whiteBuf
  rainSrc.loop = true
  const rainBp = ctx.createBiquadFilter()
  rainBp.type = 'bandpass'
  rainBp.frequency.value = 1800
  rainBp.Q.value = 0.55
  const rainLp = ctx.createBiquadFilter()
  rainLp.type = 'lowpass'
  rainLp.frequency.value = 5200
  rainSrc.connect(rainBp).connect(rainLp).connect(makeChannelGain('rain'))
  rainSrc.start()
  nodesToStop.push(rainSrc)

  // 5. Wind (LFO-modulated bandpass pink noise)
  const windSrc = ctx.createBufferSource()
  windSrc.buffer = pinkBuf
  windSrc.loop = true
  const windBp = ctx.createBiquadFilter()
  windBp.type = 'bandpass'
  windBp.frequency.value = 520
  windBp.Q.value = 2.4
  const windLfo = ctx.createOscillator()
  windLfo.frequency.value = 0.14
  const windLfoGain = ctx.createGain()
  windLfoGain.gain.value = 260
  windLfo.connect(windLfoGain).connect(windBp.frequency)
  windSrc.connect(windBp).connect(makeChannelGain('wind'))
  windSrc.start()
  windLfo.start()
  nodesToStop.push(windSrc, windLfo)

  // 6. Ocean Waves (slow amplitude-modulated brown/pink blend)
  const oceanSrc = ctx.createBufferSource()
  oceanSrc.buffer = brownBuf
  oceanSrc.loop = true
  const oceanLp = ctx.createBiquadFilter()
  oceanLp.type = 'lowpass'
  oceanLp.frequency.value = 650
  const oceanWaveGain = ctx.createGain()
  oceanWaveGain.gain.value = 0.55
  const oceanLfo = ctx.createOscillator()
  oceanLfo.frequency.value = 0.11 // ~9 second surf cycle
  const oceanLfoAmp = ctx.createGain()
  oceanLfoAmp.gain.value = 0.42
  oceanLfo.connect(oceanLfoAmp).connect(oceanWaveGain.gain)
  oceanSrc.connect(oceanLp).connect(oceanWaveGain).connect(makeChannelGain('ocean'))
  oceanSrc.start()
  oceanLfo.start()
  nodesToStop.push(oceanSrc, oceanLfo)

  // 7. Warm Focus Drone (detuned harmonic fifth)
  const droneGain = makeChannelGain('drone')
  const droneFilter = ctx.createBiquadFilter()
  droneFilter.type = 'lowpass'
  droneFilter.frequency.value = 340
  droneFilter.connect(droneGain)
  for (const freq of [110, 164.81, 220]) {
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = freq
    const sub = ctx.createGain()
    sub.gain.value = 0.12
    osc.connect(sub).connect(droneFilter)
    osc.start()
    nodesToStop.push(osc)
  }

  // 8. Binaural Focus Beats (Left 200Hz, Right 200Hz + beatHz)
  const binGain = makeChannelGain('binaural')
  const merger = ctx.createChannelMerger(2)
  const leftOsc = ctx.createOscillator()
  leftOsc.type = 'sine'
  leftOsc.frequency.value = 200
  const rightOsc = ctx.createOscillator()
  rightOsc.type = 'sine'
  rightOsc.frequency.value = 200 + binauralHz
  const lSub = ctx.createGain()
  lSub.gain.value = 0.22
  const rSub = ctx.createGain()
  rSub.gain.value = 0.22
  leftOsc.connect(lSub).connect(merger, 0, 0)
  rightOsc.connect(rSub).connect(merger, 0, 1)
  merger.connect(binGain)
  leftOsc.start()
  rightOsc.start()
  nodesToStop.push(leftOsc, rightOsc)

  return {
    ctx,
    masterGain,
    analyser,
    channelGains,
    binauralRightOsc: rightOsc,
    stop: () => {
      nodesToStop.forEach((n) => {
        try {
          n.stop()
        } catch {
          // already stopped
        }
      })
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {})
      }
    },
  }
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const SLEEP_TIMER_OPTIONS = [0, 15, 25, 45, 60] as const

const COPY: Record<
  LocaleId,
  {
    playBtn: string
    pauseBtn: string
    resetBtn: string
    settingsBtn: string
    settingsTitle: string
    masterLabel: string
    sleepTimerLabel: string
    timerOff: string
    binauralLabel: string
    presetsLabel: string
    statusPlaying: string
    statusPaused: string
    activeShort: string
    mutedShort: string
    footerHint: string
    presets: Record<string, string>
    channels: Record<ChannelId, { name: string; desc: string }>
    binauralModes: Array<{ hz: number; label: string }>
  }
> = {
  en: {
    playBtn: 'Play',
    pauseBtn: 'Pause',
    resetBtn: 'Zero All',
    settingsBtn: 'Timer & Binaural Settings',
    settingsTitle: 'Sleep Timer & Binaural Frequency',
    masterLabel: 'Master Volume',
    sleepTimerLabel: 'Auto Fade-Out Timer',
    timerOff: 'Off',
    binauralLabel: 'Binaural Beat Freq (Headphones)',
    presetsLabel: 'Presets',
    statusPlaying: 'LIVE',
    statusPaused: 'PAUSED',
    activeShort: 'CH',
    mutedShort: 'MUTED',
    footerHint: 'Use stereo headphones for Binaural Beat · Open settings to schedule an auto fade-out timer.',
    presets: {
      deepWork: 'Deep Work',
      rainyCafe: 'Rainy Study',
      oceanSleep: 'Ocean Sleep',
      libraryPink: 'Library Pink',
      alphaFlow: 'Alpha Flow',
    },
    channels: {
      white: { name: 'White Noise', desc: 'Crisp flat-spectrum masking' },
      pink: { name: 'Pink Noise', desc: 'Balanced -3dB/oct focus hiss' },
      brown: { name: 'Brown Noise', desc: 'Deep cabin rumble blanket' },
      rain: { name: 'Steady Rain', desc: 'Soft filtered rainfall' },
      wind: { name: 'Gentle Wind', desc: 'Slow-sweeping alpine breeze' },
      ocean: { name: 'Ocean Surf', desc: '9-second rolling waves' },
      drone: { name: 'Warm Drone', desc: 'Harmonic fifth focus pad' },
      binaural: { name: 'Binaural Beat', desc: 'Stereo L/R beat (headphones)' },
    },
    binauralModes: [
      { hz: 4, label: '4 Hz Delta · Sleep' },
      { hz: 6, label: '6 Hz Theta · Meditate' },
      { hz: 10, label: '10 Hz Alpha · Focus' },
      { hz: 14, label: '14 Hz Beta · Alert' },
    ],
  },
  'zh-CN': {
    playBtn: '播放',
    pauseBtn: '暂停',
    resetBtn: '归零',
    settingsBtn: '定时与双耳节拍设置',
    settingsTitle: '定时渐弱与双耳节拍频率',
    masterLabel: '主音量',
    sleepTimerLabel: '定时渐弱关闭',
    timerOff: '关闭',
    binauralLabel: '双耳节拍频率（建议佩戴耳机）',
    presetsLabel: '场景预设',
    statusPlaying: '播放中',
    statusPaused: '已暂停',
    activeShort: '通道',
    mutedShort: '静音',
    footerHint: '双耳节拍需佩戴立体声耳机生效 · 点击右上角设置可开启定时渐弱关闭。',
    presets: {
      deepWork: '深度编码',
      rainyCafe: '雨夜书房',
      oceanSleep: '海浪助眠',
      libraryPink: '图书馆粉噪',
      alphaFlow: 'Alpha 心流',
    },
    channels: {
      white: { name: '白噪音 White', desc: '均匀全频谱，遮蔽环境杂音' },
      pink: { name: '粉红噪音 Pink', desc: '每倍频程衰减 3dB，柔和耐听' },
      brown: { name: '布朗噪音 Brown', desc: '低沉温厚，机舱与瀑布低鸣' },
      rain: { name: '细雨沙沙 Rain', desc: '滤波合成绵密柔和的雨幕声' },
      wind: { name: '微风拂过 Wind', desc: '低频 LFO 缓慢摆动山风呼吸感' },
      ocean: { name: '潮汐海浪 Ocean', desc: '约 9 秒周期的舒缓拍岸浪涌' },
      drone: { name: '温暖音垫 Drone', desc: '柔和五度和声低频氛围铺底' },
      binaural: { name: '双耳节拍 Binaural', desc: '左右耳微小频差辅助专注' },
    },
    binauralModes: [
      { hz: 4, label: '4 Hz Delta · 助眠' },
      { hz: 6, label: '6 Hz Theta · 冥想' },
      { hz: 10, label: '10 Hz Alpha · 专注' },
      { hz: 14, label: '14 Hz Beta · 清醒' },
    ],
  },
  ja: {
    playBtn: '再生',
    pauseBtn: '停止',
    resetBtn: 'リセット',
    settingsBtn: 'タイマー＆バイノーラル設定',
    settingsTitle: 'スリープタイマー＆バイノーラル周波数',
    masterLabel: 'マスター音量',
    sleepTimerLabel: '自動フェードアウトタイマー',
    timerOff: 'オフ',
    binauralLabel: 'バイノーラルビート周波数（ヘッドホン推奨）',
    presetsLabel: 'プリセット',
    statusPlaying: '再生中',
    statusPaused: '停止中',
    activeShort: 'CH',
    mutedShort: 'ミュート',
    footerHint: 'バイノーラルビートはステレオヘッドホン推奨・設定から自動フェードアウトタイマーを設定できます。',
    presets: {
      deepWork: 'ディープワーク',
      rainyCafe: '雨の書斎',
      oceanSleep: '波音スリープ',
      libraryPink: '図書館ピンク',
      alphaFlow: 'アルファ集中',
    },
    channels: {
      white: { name: 'ホワイトノイズ', desc: '均一な帯域で雑音をマスク' },
      pink: { name: 'ピンクノイズ', desc: '自然で耳に優しい -3dB/oct' },
      brown: { name: 'ブラウンノイズ', desc: '深く落ち着いた低音域' },
      rain: { name: '穏やかな雨音', desc: 'フィルター合成の雨音' },
      wind: { name: 'そよ風', desc: 'LFO で揺らぐ風の音' },
      ocean: { name: '寄せる波音', desc: '約9秒周期のゆったり波' },
      drone: { name: 'ウォームドローン', desc: '五度ハーモニーパッド' },
      binaural: { name: 'バイノーラルビート', desc: '左右周波数差で集中支援' },
    },
    binauralModes: [
      { hz: 4, label: '4 Hz デルタ · 睡眠' },
      { hz: 6, label: '6 Hz シータ · 瞑想' },
      { hz: 10, label: '10 Hz アルファ · 集中' },
      { hz: 14, label: '14 Hz ベータ · 覚醒' },
    ],
  },
}

export function AmbientNoiseMixerTool() {
  const copy = useLocalizedCopy(COPY)
  const engineRef = useRef<AudioEngineHandle | null>(null)
  const fadingEngineRef = useRef<AudioEngineHandle | null>(null)
  const fadeTimeoutRef = useRef<number | null>(null)
  const mountedRef = useRef<boolean>(true)
  const startingRef = useRef<boolean>(false)
  const playSeqRef = useRef<number>(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [masterVol, setMasterVol] = useState<number>(75)
  const [muted, setMuted] = useState<boolean>(false)
  const [levels, setLevels] = useState<MixLevels>(PRESETS.deepWork.levels)
  const [activePreset, setActivePreset] = useState<string>('deepWork')
  const [binauralHz, setBinauralHz] = useState<number>(10)
  const [timerMinutes, setTimerMinutes] = useState<number>(0)
  const [remainingSec, setRemainingSec] = useState<number>(0)
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false)
  const remainingSecRef = useRef<number>(remainingSec)
  remainingSecRef.current = remainingSec

  const clearFadingEngine = () => {
    if (fadeTimeoutRef.current !== null) {
      window.clearTimeout(fadeTimeoutRef.current)
      fadeTimeoutRef.current = null
    }
    if (fadingEngineRef.current) {
      fadingEngineRef.current.stop()
      fadingEngineRef.current = null
    }
  }

  const fadeOutAndStopEngine = () => {
    clearFadingEngine()
    const eng = engineRef.current
    engineRef.current = null
    if (!eng) return
    fadingEngineRef.current = eng
    try {
      eng.masterGain.gain.setTargetAtTime(0, eng.ctx.currentTime, 0.35)
    } catch {
      // ignore scheduling errors
    }
    fadeTimeoutRef.current = window.setTimeout(() => {
      fadeTimeoutRef.current = null
      if (fadingEngineRef.current === eng) {
        fadingEngineRef.current = null
      }
      eng.stop()
    }, 1200)
  }

  // Clean up on unmount
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      playSeqRef.current += 1
      startingRef.current = false
      clearFadingEngine()
      engineRef.current?.stop()
      engineRef.current = null
    }
  }, [])

  // Sync master volume
  useEffect(() => {
    const eng = engineRef.current
    if (!eng) return
    const target = muted ? 0 : masterVol / 100
    eng.masterGain.gain.setTargetAtTime(target, eng.ctx.currentTime, 0.08)
  }, [masterVol, muted])

  // Sync per-channel gains
  useEffect(() => {
    const eng = engineRef.current
    if (!eng) return
    for (const ch of CHANNELS) {
      eng.channelGains[ch.id].gain.setTargetAtTime(
        (levels[ch.id] / 100) * 0.65,
        eng.ctx.currentTime,
        0.08,
      )
    }
  }, [levels])

  // Sync binaural beat frequency
  useEffect(() => {
    const eng = engineRef.current
    if (!eng) return
    eng.binauralRightOsc.frequency.setTargetAtTime(200 + binauralHz, eng.ctx.currentTime, 0.1)
  }, [binauralHz])

  // Sleep timer countdown
  const timerActive = isPlaying && remainingSec > 0
  useEffect(() => {
    if (!timerActive) return
    const id = window.setInterval(() => {
      const next = remainingSecRef.current - 1
      if (next <= 0) {
        window.clearInterval(id)
        remainingSecRef.current = 0
        setRemainingSec(0)
        playSeqRef.current += 1
        fadeOutAndStopEngine()
        setIsPlaying(false)
      } else {
        remainingSecRef.current = next
        setRemainingSec(next)
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [timerActive])

  // Real-time HiDPI spectrum visualizer (pauses automatically when offscreen/hidden)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx2d = canvas.getContext('2d')
    if (!ctx2d) return

    let raf = 0
    let disposed = false
    let isVisible = !document.hidden
    let cssW = Math.max(240, Math.round(canvas.clientWidth || 720))
    let cssH = Math.max(48, Math.round(canvas.clientHeight || 84))
    let dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    let bins: Uint8Array<ArrayBuffer> | null = null

    const paintOnce = () => {
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx2d.clearRect(0, 0, cssW, cssH)
      ctx2d.fillStyle = '#0f1014'
      ctx2d.fillRect(0, 0, cssW, cssH)

      const barCount = 48
      const gap = 3
      const barW = Math.max(1, (cssW - gap * (barCount + 1)) / barCount)
      const eng = engineRef.current
      if (isPlaying && eng) {
        const binCount = eng.analyser.frequencyBinCount
        if (!bins || bins.length !== binCount) {
          bins = new Uint8Array(binCount)
        }
        eng.analyser.getByteFrequencyData(bins)
        for (let i = 0; i < barCount; i++) {
          const val = bins[i] / 255
          const barH = Math.max(4, val * (cssH - 18))
          const x = gap + i * (barW + gap)
          const y = cssH - barH - 6
          const grad = ctx2d.createLinearGradient(0, y, 0, cssH)
          grad.addColorStop(0, '#F5326F')
          grad.addColorStop(1, '#8457EA')
          ctx2d.fillStyle = grad
          ctx2d.fillRect(x, y, barW, barH)
        }
      } else {
        // Idle hairline bars
        ctx2d.fillStyle = 'rgba(255,255,255,0.14)'
        for (let i = 0; i < barCount; i++) {
          const x = gap + i * (barW + gap)
          ctx2d.fillRect(x, cssH - 10, barW, 4)
        }
      }
    }

    const syncSize = () => {
      cssW = Math.max(240, Math.round(canvas.clientWidth || 720))
      cssH = Math.max(48, Math.round(canvas.clientHeight || 84))
      dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const targetW = Math.round(cssW * dpr)
      const targetH = Math.round(cssH * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }
      paintOnce()
    }

    const tick = () => {
      if (disposed || !isVisible) {
        raf = 0
        return
      }
      paintOnce()
      if (isPlaying && !disposed && isVisible) {
        raf = requestAnimationFrame(tick)
      } else {
        raf = 0
      }
    }

    syncSize()

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null
    ro?.observe(canvas)
    const stopDpr = observeDevicePixelRatio(syncSize)
    const stopVis = observeElementVisibility(canvas, (visible) => {
      isVisible = visible
      if (!visible) {
        if (raf !== 0) {
          cancelAnimationFrame(raf)
          raf = 0
        }
      } else if (isPlaying && !disposed && raf === 0) {
        raf = requestAnimationFrame(tick)
      }
    })

    if (isPlaying && isVisible) {
      raf = requestAnimationFrame(tick)
    }

    return () => {
      disposed = true
      if (raf !== 0) cancelAnimationFrame(raf)
      stopVis()
      stopDpr()
      ro?.disconnect()
    }
  }, [isPlaying])

  const handleTogglePlay = async () => {
    if (isPlaying) {
      playSeqRef.current += 1
      startingRef.current = false
      clearFadingEngine()
      engineRef.current?.stop()
      engineRef.current = null
      setIsPlaying(false)
      return
    }
    if (startingRef.current) return
    startingRef.current = true
    const seq = ++playSeqRef.current

    clearFadingEngine()
    if (engineRef.current) {
      engineRef.current.stop()
      engineRef.current = null
    }

    let eng: AudioEngineHandle | null = null
    try {
      eng = buildAudioEngine(levels, muted ? 0 : masterVol, binauralHz)
      engineRef.current = eng
      if (eng.ctx.state === 'suspended') {
        await eng.ctx.resume()
      }
      if (!mountedRef.current || playSeqRef.current !== seq) {
        if (engineRef.current === eng) {
          engineRef.current = null
        }
        eng.stop()
        return
      }
      if (timerMinutes > 0 && remainingSecRef.current === 0) {
        remainingSecRef.current = timerMinutes * 60
        setRemainingSec(timerMinutes * 60)
      }
      setIsPlaying(true)
    } catch {
      if (eng) {
        if (engineRef.current === eng) {
          engineRef.current = null
        }
        eng.stop()
      }
      if (mountedRef.current && playSeqRef.current === seq) {
        setIsPlaying(false)
      }
    } finally {
      if (playSeqRef.current === seq) {
        startingRef.current = false
      }
    }
  }

  const applyPreset = (id: string) => {
    const p = PRESETS[id]
    if (!p) return
    setActivePreset(id)
    setLevels({ ...p.levels })
  }

  const activeCount = CHANNELS.filter((c) => levels[c.id] > 0).length

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant="primary"
              onClick={() => void handleTogglePlay()}
              className="min-w-[92px]"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? copy.pauseBtn : copy.playBtn}</span>
            </ToolButton>

            <ToolBadge tone={isPlaying ? 'accent' : 'neutral'}>
              {isPlaying ? copy.statusPlaying : copy.statusPaused}
            </ToolBadge>

            <span className="pt-mono inline-flex items-center gap-2 text-xs tabular-nums text-[var(--pt-ink-muted)]">
              <span>
                {activeCount}/{CHANNELS.length} {copy.activeShort}
              </span>
              {remainingSec > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--pt-accent)]">
                  <Timer className="h-3 w-3" />
                  {formatTimer(remainingSec)}
                </span>
              )}
              {levels.binaural > 0 && <span>Δ{binauralHz}Hz</span>}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-1">
              <button
                type="button"
                aria-label={copy.masterLabel}
                onClick={() => setMuted((m) => !m)}
                className="cursor-pointer text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                aria-label={copy.masterLabel}
                value={muted ? 0 : masterVol}
                onChange={(e) => {
                  setMasterVol(Number(e.target.value))
                  if (muted) setMuted(false)
                }}
                className="w-20 accent-[var(--pt-accent)] sm:w-24"
              />
              <span className="pt-mono w-10 text-right text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
                {muted ? copy.mutedShort : `${masterVol}%`}
              </span>
            </div>

            <ToolButton
              size="sm"
              variant={settingsOpen || remainingSec > 0 ? 'secondary' : 'ghost'}
              aria-expanded={settingsOpen}
              aria-label={copy.settingsBtn}
              title={copy.settingsBtn}
              onClick={() => setSettingsOpen((o) => !o)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </ToolButton>

            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setActivePreset('custom')
                setLevels({
                  white: 0,
                  pink: 0,
                  brown: 0,
                  rain: 0,
                  wind: 0,
                  ocean: 0,
                  drone: 0,
                  binaural: 0,
                })
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetBtn}</span>
            </ToolButton>
          </div>
        </div>

        {/* Progressive Settings Drawer (Sleep Timer & Binaural Frequency) */}
        {settingsOpen && (
          <div className="mb-3 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.settingsTitle}</span>
              <button
                type="button"
                aria-label={copy.settingsBtn}
                onClick={() => setSettingsOpen(false)}
                className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <span className="pt-label flex items-center gap-1.5 text-[var(--pt-ink-muted)]">
                  <Timer className="h-3 w-3" />
                  {copy.sleepTimerLabel}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SLEEP_TIMER_OPTIONS.map((mins) => {
                    const active = timerMinutes === mins
                    return (
                      <button
                        key={mins}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setTimerMinutes(mins)
                          setRemainingSec(mins > 0 ? mins * 60 : 0)
                        }}
                        className={cn(
                          'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {mins === 0 ? copy.timerOff : `${mins}m`}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="pt-label text-[var(--pt-ink-muted)]">{copy.binauralLabel}</span>
                <div className="flex flex-wrap gap-1.5">
                  {copy.binauralModes.map((m) => {
                    const active = binauralHz === m.hz
                    return (
                      <button
                        key={m.hz}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setBinauralHz(m.hz)}
                        className={cn(
                          'cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {m.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Centerpiece: Live Spectrum + Mix Presets + 8-Channel Fader Console */}
        <div className="flex flex-col gap-3 lg:my-auto">
          <canvas
            ref={canvasRef}
            width={720}
            height={84}
            className="h-[clamp(56px,calc(100svh-35rem),88px)] w-full rounded-[var(--pt-radius-input)] border border-[var(--pt-border)]"
          />

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pt-label mr-1 text-[var(--pt-ink-muted)]">{copy.presetsLabel}</span>
            {Object.keys(PRESETS).map((pid) => (
              <ToolButton
                key={pid}
                size="sm"
                variant={activePreset === pid ? 'primary' : 'secondary'}
                onClick={() => applyPreset(pid)}
              >
                <Sparkles className="h-3 w-3" />
                {copy.presets[pid]}
              </ToolButton>
            ))}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {CHANNELS.map((ch) => {
              const val = levels[ch.id]
              const meta = copy.channels[ch.id]
              const active = val > 0
              return (
                <div
                  key={ch.id}
                  className={cn(
                    'rounded-[var(--pt-radius-input)] border p-3 transition-colors',
                    active
                      ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface)] opacity-80',
                  )}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: ch.color, opacity: active ? 1 : 0.35 }}
                      />
                      <span className="truncate text-xs font-bold text-[var(--pt-ink)]">
                        {meta.name}
                      </span>
                    </div>
                    <ToolBadge tone={active ? 'accent' : 'neutral'}>{val}%</ToolBadge>
                  </div>
                  <p className="mb-2.5 min-h-[28px] text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                    {meta.desc}
                  </p>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    aria-label={meta.name}
                    value={val}
                    onChange={(e) => {
                      const nextVal = Number(e.target.value)
                      setActivePreset('custom')
                      setLevels((prev) => ({ ...prev, [ch.id]: nextVal }))
                    }}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </div>
              )
            })}
          </div>
        </div>
      </ToolPanel>

      <p className="px-1 text-xs text-[var(--pt-ink-muted)]">{copy.footerHint}</p>
    </div>
  )
}
