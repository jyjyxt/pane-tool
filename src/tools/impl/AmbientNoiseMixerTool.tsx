import { Pause, Play, RotateCcw, Sparkles, Timer, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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

const COPY: Record<
  LocaleId,
  {
    transportTitle: string
    transportEyebrow: string
    playBtn: string
    pauseBtn: string
    resetBtn: string
    masterLabel: string
    sleepTimerLabel: string
    timerOff: string
    binauralLabel: string
    presetsLabel: string
    mixerTitle: string
    mixerEyebrow: string
    statStatus: string
    statActiveChannels: string
    statMaster: string
    statTimer: string
    statusPlaying: string
    statusPaused: string
    presets: Record<string, string>
    channels: Record<ChannelId, { name: string; desc: string }>
    binauralModes: Array<{ hz: number; label: string }>
  }
> = {
  en: {
    transportTitle: 'Master Console & Spectrum Visualizer',
    transportEyebrow: '100% WEB AUDIO SYNTHESIS · ZERO AUDIO DOWNLOADS',
    playBtn: 'Start Soundscape',
    pauseBtn: 'Pause',
    resetBtn: 'Zero All',
    masterLabel: 'Master Volume',
    sleepTimerLabel: 'Auto Fade-Out Timer',
    timerOff: 'Continuous (No Timer)',
    binauralLabel: 'Binaural Beat Freq (Headphones)',
    presetsLabel: 'Curated Mix Presets',
    mixerTitle: '8-Channel Ambient Noise Mixer',
    mixerEyebrow: 'BLEND NOISE COLORS, NATURE & FOCUS TONES',
    statStatus: 'Audio Engine',
    statActiveChannels: 'Active Channels',
    statMaster: 'Master Gain',
    statTimer: 'Sleep Countdown',
    statusPlaying: 'Playing',
    statusPaused: 'Paused',
    presets: {
      deepWork: 'Deep Work',
      rainyCafe: 'Rainy Study',
      oceanSleep: 'Ocean Sleep',
      libraryPink: 'Library Pink',
      alphaFlow: 'Alpha Flow',
    },
    channels: {
      white: { name: 'White Noise', desc: 'Crisp flat-spectrum acoustic masking' },
      pink: { name: 'Pink Noise', desc: 'Balanced -3dB/oct warm focus hiss' },
      brown: { name: 'Brown Noise', desc: 'Deep cabin rumble & low-end blanket' },
      rain: { name: 'Steady Rain', desc: 'Soft filtered rainfall ambience' },
      wind: { name: 'Gentle Wind', desc: 'Slow-sweeping alpine breeze' },
      ocean: { name: 'Ocean Surf', desc: 'Rhythmic 9-second rolling waves' },
      drone: { name: 'Warm Drone', desc: 'Soft harmonic fifth focus pad' },
      binaural: { name: 'Binaural Beat', desc: 'Stereo L/R beat for headphones' },
    },
    binauralModes: [
      { hz: 4, label: '4 Hz Delta (Deep Sleep)' },
      { hz: 6, label: '6 Hz Theta (Meditation)' },
      { hz: 10, label: '10 Hz Alpha (Calm Focus)' },
      { hz: 14, label: '14 Hz Beta (Alert Work)' },
    ],
  },
  'zh-CN': {
    transportTitle: '主控台与实时音频频谱',
    transportEyebrow: '100% Web Audio 实时合成 · 零音频文件加载 · 离线可用',
    playBtn: '开始播放环境音',
    pauseBtn: '暂停',
    resetBtn: '全部归零',
    masterLabel: '主音量',
    sleepTimerLabel: '定时渐弱关闭',
    timerOff: '持续播放（不定时）',
    binauralLabel: '双耳节拍频率（建议佩戴耳机）',
    presetsLabel: '精选专注场景预设',
    mixerTitle: '8 通道白噪音与专注环境音混音台',
    mixerEyebrow: '自由调节白/粉/棕噪音、雨声、海浪与双耳节拍比例',
    statStatus: '音频引擎状态',
    statActiveChannels: '启用通道数',
    statMaster: '主音量',
    statTimer: '定时倒计时',
    statusPlaying: '播放中',
    statusPaused: '已暂停',
    presets: {
      deepWork: '深度编码',
      rainyCafe: '雨夜书房',
      oceanSleep: '海浪助眠',
      libraryPink: '图书馆粉噪',
      alphaFlow: 'Alpha 心流',
    },
    channels: {
      white: { name: '白噪音 White', desc: '均匀全频谱，强力遮蔽环境杂音' },
      pink: { name: '粉红噪音 Pink', desc: '每倍频程衰减 3dB，更柔和耐听' },
      brown: { name: '布朗噪音 Brown', desc: '低沉温厚，类似机舱与瀑布低鸣' },
      rain: { name: '细雨沙沙 Rain', desc: '滤波合成绵密柔和的雨幕声' },
      wind: { name: '微风拂过 Wind', desc: '低频 LFO 缓慢摆动的山风呼吸感' },
      ocean: { name: '潮汐海浪 Ocean', desc: '约 9 秒周期的舒缓拍岸浪涌' },
      drone: { name: '温暖音垫 Drone', desc: '柔和五度和声低频氛围铺底' },
      binaural: { name: '双耳节拍 Binaural', desc: '左右耳微小频差辅助进入专注态' },
    },
    binauralModes: [
      { hz: 4, label: '4 Hz Delta（深度助眠）' },
      { hz: 6, label: '6 Hz Theta（冥想放松）' },
      { hz: 10, label: '10 Hz Alpha（平静专注）' },
      { hz: 14, label: '14 Hz Beta（高效清醒）' },
    ],
  },
  ja: {
    transportTitle: 'マスターコンソール＆スペクトラム表示',
    transportEyebrow: '100% Web Audio リアルタイム合成・音源ダウンロード不要',
    playBtn: 'サウンド再生',
    pauseBtn: '一時停止',
    resetBtn: 'すべて 0 に戻す',
    masterLabel: 'マスター音量',
    sleepTimerLabel: '自動フェードアウトタイマー',
    timerOff: '連続再生（タイマーなし）',
    binauralLabel: 'バイノーラルビート周波数（ヘッドホン推奨）',
    presetsLabel: 'おすすめプリセット',
    mixerTitle: '8チャンネル環境音・ノイズミキサー',
    mixerEyebrow: 'ホワイト/ピンク/ブラウンノイズ・雨・波音を自由にブレンド',
    statStatus: 'エンジン状態',
    statActiveChannels: '稼働チャンネル',
    statMaster: 'マスター音量',
    statTimer: 'スリープ残時間',
    statusPlaying: '再生中',
    statusPaused: '停止中',
    presets: {
      deepWork: 'ディープワーク',
      rainyCafe: '雨の書斎',
      oceanSleep: '波音スリープ',
      libraryPink: '図書館ピンク',
      alphaFlow: 'アルファ集中',
    },
    channels: {
      white: { name: 'ホワイトノイズ', desc: '均一な帯域で周囲の雑音をマスク' },
      pink: { name: 'ピンクノイズ', desc: '自然で耳に優しい -3dB/oct 特性' },
      brown: { name: 'ブラウンノイズ', desc: '深く落ち着いた低音域の包み込み' },
      rain: { name: '穏やかな雨音', desc: 'フィルター合成による心地よい雨' },
      wind: { name: 'そよ風', desc: 'LFO で緩やかに揺らぐ風の音' },
      ocean: { name: '寄せる波音', desc: '約9秒周期のゆったりとした波' },
      drone: { name: 'ウォームドローン', desc: '柔らかな五度ハーモニーパッド' },
      binaural: { name: 'バイノーラルビート', desc: '左右の微小周波数差で集中支援' },
    },
    binauralModes: [
      { hz: 4, label: '4 Hz デルタ（深い睡眠）' },
      { hz: 6, label: '6 Hz シータ（瞑想）' },
      { hz: 10, label: '10 Hz アルファ（穏やかな集中）' },
      { hz: 14, label: '14 Hz ベータ（作業・覚醒）' },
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

  // Real-time spectrum visualizer
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx2d = canvas.getContext('2d')
    if (!ctx2d) return

    let raf = 0
    const draw = () => {
      const w = canvas.width
      const h = canvas.height
      ctx2d.clearRect(0, 0, w, h)
      ctx2d.fillStyle = '#0f1014'
      ctx2d.fillRect(0, 0, w, h)

      const eng = engineRef.current
      if (isPlaying && eng) {
        const bins = new Uint8Array(eng.analyser.frequencyBinCount)
        eng.analyser.getByteFrequencyData(bins)
        const barCount = 48
        const gap = 3
        const barW = (w - gap * (barCount + 1)) / barCount
        for (let i = 0; i < barCount; i++) {
          const val = bins[i] / 255
          const barH = Math.max(4, val * (h - 18))
          const x = gap + i * (barW + gap)
          const y = h - barH - 6
          const grad = ctx2d.createLinearGradient(0, y, 0, h)
          grad.addColorStop(0, '#F5326F')
          grad.addColorStop(1, '#8457EA')
          ctx2d.fillStyle = grad
          ctx2d.fillRect(x, y, barW, barH)
        }
        raf = requestAnimationFrame(draw)
      } else {
        // Idle hairline bars
        const barCount = 48
        const gap = 3
        const barW = (w - gap * (barCount + 1)) / barCount
        ctx2d.fillStyle = 'rgba(255,255,255,0.14)'
        for (let i = 0; i < barCount; i++) {
          const x = gap + i * (barW + gap)
          ctx2d.fillRect(x, h - 10, barW, 4)
        }
      }
    }
    draw()
    return () => cancelAnimationFrame(raf)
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
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statStatus}
          value={isPlaying ? copy.statusPlaying : copy.statusPaused}
        />
        <StatTile label={copy.statActiveChannels} value={`${activeCount} / ${CHANNELS.length}`} />
        <StatTile label={copy.statMaster} value={muted ? 'MUTED' : `${masterVol}%`} />
        <StatTile
          label={copy.statTimer}
          value={remainingSec > 0 ? formatTimer(remainingSec) : '∞'}
        />
      </div>

      {/* Master Console */}
      <ToolPanel
        eyebrow={copy.transportEyebrow}
        title={copy.transportTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton variant="primary" onClick={() => void handleTogglePlay()}>
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isPlaying ? copy.pauseBtn : copy.playBtn}
            </ToolButton>
            <ToolButton variant="ghost" onClick={() => setMuted((m) => !m)}>
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </ToolButton>
            <ToolButton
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
              {copy.resetBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <canvas
            ref={canvasRef}
            width={720}
            height={92}
            className="h-24 w-full rounded-[var(--pt-radius-input)] border border-[var(--pt-border)]"
          />

          <div className="grid gap-3 md:grid-cols-3">
            <ToolField label={copy.masterLabel} hint={`${masterVol}%`}>
              <input
                type="range"
                min={0}
                max={100}
                value={masterVol}
                onChange={(e) => {
                  setMasterVol(Number(e.target.value))
                  if (muted) setMuted(false)
                }}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <ToolField label={copy.sleepTimerLabel}>
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 shrink-0 text-[var(--pt-ink-muted)]" />
                <ToolSelect
                  value={timerMinutes}
                  onChange={(e) => {
                    const mins = Number(e.target.value)
                    setTimerMinutes(mins)
                    setRemainingSec(mins > 0 ? mins * 60 : 0)
                  }}
                  className="flex-1"
                >
                  <option value={0}>{copy.timerOff}</option>
                  <option value={15}>15 min</option>
                  <option value={25}>25 min (Pomodoro)</option>
                  <option value={45}>45 min</option>
                  <option value={60}>60 min</option>
                </ToolSelect>
              </div>
            </ToolField>

            <ToolField label={copy.binauralLabel}>
              <ToolSelect
                value={binauralHz}
                onChange={(e) => setBinauralHz(Number(e.target.value))}
              >
                {copy.binauralModes.map((m) => (
                  <option key={m.hz} value={m.hz}>
                    {m.label}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>
          </div>

          <div className="space-y-1.5 border-t border-[var(--pt-border-subtle)] pt-3">
            <span className="pt-label">{copy.presetsLabel}</span>
            <div className="flex flex-wrap gap-1.5">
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
          </div>
        </div>
      </ToolPanel>

      {/* 8-Channel Faders */}
      <ToolPanel eyebrow={copy.mixerEyebrow} title={copy.mixerTitle}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CHANNELS.map((ch) => {
            const val = levels[ch.id]
            const meta = copy.channels[ch.id]
            const active = val > 0
            return (
              <div
                key={ch.id}
                className={`rounded-[var(--pt-radius-input)] border p-3.5 transition-colors ${
                  active
                    ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface)] opacity-80'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: ch.color, opacity: active ? 1 : 0.35 }}
                    />
                    <span className="text-xs font-bold text-[var(--pt-ink)]">{meta.name}</span>
                  </div>
                  <ToolBadge tone={active ? 'accent' : 'neutral'}>{val}%</ToolBadge>
                </div>
                <p className="mb-3 min-h-[28px] text-xs leading-snug text-[var(--pt-ink-muted)]">
                  {meta.desc}
                </p>
                <input
                  type="range"
                  min={0}
                  max={100}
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
      </ToolPanel>
    </div>
  )
}
