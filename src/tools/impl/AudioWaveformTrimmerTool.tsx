import {
  Download,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useAudioStageInput } from '#/tools/audio/useAudioStageInput'

function formatTime(sec: number): string {
  const safe = Math.max(0, sec)
  const mins = Math.floor(safe / 60)
  const rem = safe - mins * 60
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1800)
}

function encodeWav16(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number,
  opts: {
    fadeInSec: number
    fadeOutSec: number
    gainDb: number
    normalize: boolean
    invertKeep: boolean
  },
): Blob | null {
  const sr = buffer.sampleRate
  const chCount = buffer.numberOfChannels
  const totalFrames = buffer.length
  const sIdx = Math.max(0, Math.min(totalFrames, Math.floor(startSec * sr)))
  const eIdx = Math.max(sIdx, Math.min(totalFrames, Math.floor(endSec * sr)))

  // Build output frame list (either keep selection, or cut selection out)
  let outFrames: number
  const segments: Array<[number, number]> = []
  if (opts.invertKeep) {
    if (sIdx > 0) segments.push([0, sIdx])
    if (eIdx < totalFrames) segments.push([eIdx, totalFrames])
    outFrames = segments.reduce((acc, [a, b]) => acc + (b - a), 0)
  } else {
    segments.push([sIdx, eIdx])
    outFrames = eIdx - sIdx
  }

  if (outFrames <= 0) {
    return null
  }

  const channels: Float32Array[] = Array.from({ length: chCount }, () => new Float32Array(outFrames))
  for (let ch = 0; ch < chCount; ch++) {
    const src = buffer.getChannelData(ch)
    let cursor = 0
    for (const [a, b] of segments) {
      channels[ch].set(src.subarray(a, b), cursor)
      cursor += b - a
    }
  }

  // Apply gain / normalize & fade-in / fade-out
  let peak = 0
  if (opts.normalize) {
    for (let ch = 0; ch < chCount; ch++) {
      const data = channels[ch]
      for (let i = 0; i < outFrames; i++) {
        const a = Math.abs(data[i])
        if (a > peak) peak = a
      }
    }
  }
  const linearGain = Math.pow(10, opts.gainDb / 20) * (opts.normalize && peak > 0.0001 ? 0.98 / peak : 1)
  const fadeInFrames = Math.min(Math.floor(opts.fadeInSec * sr), Math.floor(outFrames / 2))
  const fadeOutFrames = Math.min(Math.floor(opts.fadeOutSec * sr), Math.floor(outFrames / 2))

  for (let ch = 0; ch < chCount; ch++) {
    const data = channels[ch]
    for (let i = 0; i < outFrames; i++) {
      let env = 1
      if (fadeInFrames > 0 && i < fadeInFrames) {
        env *= i / fadeInFrames
      }
      if (fadeOutFrames > 0 && i >= outFrames - fadeOutFrames) {
        env *= (outFrames - 1 - i) / fadeOutFrames
      }
      data[i] = Math.max(-1, Math.min(1, data[i] * linearGain * env))
    }
  }

  // Write PCM 16-bit little-endian WAV
  const bytesPerSample = 2
  const blockAlign = chCount * bytesPerSample
  const dataSize = outFrames * blockAlign
  const ab = new ArrayBuffer(44 + dataSize)
  const view = new DataView(ab)

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, chCount, true)
  view.setUint32(24, sr, true)
  view.setUint32(28, sr * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  let offset = 44
  for (let i = 0; i < outFrames; i++) {
    for (let ch = 0; ch < chCount; ch++) {
      const sample = channels[ch][i]
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }

  return new Blob([ab], { type: 'audio/wav' })
}

function createDemoAudioBuffer(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate || 44100
  const duration = 8
  const length = sr * duration
  const buf = ctx.createBuffer(2, length, sr)
  const left = buf.getChannelData(0)
  const right = buf.getChannelData(1)

  const notes = [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66]
  for (let i = 0; i < length; i++) {
    const t = i / sr
    const beatIdx = Math.floor(t) % notes.length
    const beatPos = t - Math.floor(t)
    const freq = notes[beatIdx]
    const env = Math.exp(-beatPos * 3.8) * Math.min(1, beatPos / 0.02)
    const pad = Math.sin(2 * Math.PI * (freq * 0.5) * t) * 0.14
    const leadL =
      (Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.sin(2 * Math.PI * freq * 2 * t)) * env * 0.42
    const leadR =
      (Math.sin(2 * Math.PI * freq * t + 0.4) + 0.35 * Math.sin(2 * Math.PI * freq * 2 * t)) *
      env *
      0.42
    const kick = beatPos < 0.14 ? Math.sin(2 * Math.PI * (120 * Math.exp(-beatPos * 18)) * beatPos) * Math.exp(-beatPos * 20) * 0.45 : 0
    left[i] = Math.max(-0.95, Math.min(0.95, leadL + pad + kick))
    right[i] = Math.max(-0.95, Math.min(0.95, leadR + pad + kick))
  }
  return buf
}

const COPY: Record<
  LocaleId,
  {
    deckEyebrow: string
    trimModeLabel: string
    changeAudio: string
    clearAudio: string
    loadDemo: string
    waveTitle: string
    waveEyebrow: string
    dragHint: string
    playSelection: string
    stopPlayback: string
    resetSelection: string
    controlsTitle: string
    controlsEyebrow: string
    startLabel: string
    endLabel: string
    fadeInLabel: string
    fadeOutLabel: string
    gainLabel: string
    normalizeLabel: string
    loopLabel: string
    invertCutLabel: string
    exportBtn: string
    statDuration: string
    statSelection: string
    statSampleRate: string
    statChannels: string
    modeKeep: string
    modeCut: string
    doneMsg: (dur: string, size: string) => string
    errDecode: string
    errEmptyOutput: string
  }
> = {
  en: {
    deckEyebrow: 'WAVEFORM TRIMMER',
    trimModeLabel: 'Trim Mode',
    changeAudio: 'Change Audio',
    clearAudio: 'Clear',
    loadDemo: 'Generate 8s Demo Synth',
    waveTitle: 'Interactive Waveform & Selection',
    waveEyebrow: 'DRAG START / END HANDLES · CLICK TO SEEK',
    dragHint: 'Drag the left/right handles or click anywhere on the waveform to adjust the trim window.',
    playSelection: 'Play Selection',
    stopPlayback: 'Stop',
    resetSelection: 'Full Range',
    controlsTitle: 'Trim, Fade & Loudness Controls',
    controlsEyebrow: 'WEB AUDIO API · LOSSLESS 16-BIT PCM WAV EXPORT',
    startLabel: 'Start (sec)',
    endLabel: 'End (sec)',
    fadeInLabel: 'Fade In (sec)',
    fadeOutLabel: 'Fade Out (sec)',
    gainLabel: 'Gain (dB)',
    normalizeLabel: 'Peak Normalize (-0.2 dBFS)',
    loopLabel: 'Loop Selection Preview',
    invertCutLabel: 'Cut Middle Out (Delete Selection)',
    exportBtn: 'Export Trimmed WAV',
    statDuration: 'Total Duration',
    statSelection: 'Output Length',
    statSampleRate: 'Sample Rate',
    statChannels: 'Channels',
    modeKeep: 'Keep Selected Clip',
    modeCut: 'Cut Middle Out',
    doneMsg: (dur, size) => `Exported ${dur} lossless WAV (${size}).`,
    errDecode: 'Could not decode audio track from this file. Try MP3, WAV, M4A, OGG, or MP4.',
    errEmptyOutput: 'Nothing left to export. Narrow the selection or disable "Cut Middle Out" so the output length is greater than 0.',
  },
  'zh-CN': {
    deckEyebrow: '波形剪辑台',
    trimModeLabel: '剪辑模式',
    changeAudio: '更换音频',
    clearAudio: '清空',
    loadDemo: '生成 8 秒演示音频',
    waveTitle: '交互式波形与截取选区',
    waveEyebrow: '拖动首尾手柄 · 精准定位毫秒剪辑点',
    dragHint: '拖动左右手柄即可调整截取区间，或在波形上直接框选/微调起止时间。',
    playSelection: '试听选区',
    stopPlayback: '停止播放',
    resetSelection: '重置全段',
    controlsTitle: '裁剪、淡入淡出与音量控制',
    controlsEyebrow: 'WEB AUDIO 引擎 · 无损 16-BIT WAV 导出',
    startLabel: '起点（秒）',
    endLabel: '终点（秒）',
    fadeInLabel: '淡入时长（秒）',
    fadeOutLabel: '淡出时长（秒）',
    gainLabel: '增益调节（dB）',
    normalizeLabel: '峰值音量归一化（-0.2 dBFS）',
    loopLabel: '循环试听选区',
    invertCutLabel: '反向剪除（删除选中中段，拼接前后）',
    exportBtn: '导出裁剪后的 WAV',
    statDuration: '音频总时长',
    statSelection: '导出时长',
    statSampleRate: '采样率',
    statChannels: '声道数',
    modeKeep: '保留选中片段',
    modeCut: '删去中间选区',
    doneMsg: (dur, size) => `已导出 ${dur} 无损 WAV（${size}），开始自动下载。`,
    errDecode: '无法解码该文件的音轨，请尝试 MP3、WAV、M4A、OGG 或带音轨的 MP4。',
    errEmptyOutput: '当前导出时长为 0，无法导出。请缩小选区范围或关闭「反向剪除」模式。',
  },
  ja: {
    deckEyebrow: '波形トリマー',
    trimModeLabel: 'トリムモード',
    changeAudio: '音声を変更',
    clearAudio: 'クリア',
    loadDemo: '8秒デモ音源を生成',
    waveTitle: 'インタラクティブ波形＆選択範囲',
    waveEyebrow: 'ハンドルをドラッグしてトリム区間を指定',
    dragHint: '左右のハンドルをドラッグして選択範囲を調整できます。',
    playSelection: '選択範囲を再生',
    stopPlayback: '停止',
    resetSelection: '全体を選択',
    controlsTitle: 'トリム・フェード・音量設定',
    controlsEyebrow: 'WEB AUDIO API · 16-BIT WAV 書き出し',
    startLabel: '開始（秒）',
    endLabel: '終了（秒）',
    fadeInLabel: 'フェードイン（秒）',
    fadeOutLabel: 'フェードアウト（秒）',
    gainLabel: 'ゲイン（dB）',
    normalizeLabel: 'ピークノーマライズ (-0.2 dBFS)',
    loopLabel: '選択範囲をループ再生',
    invertCutLabel: '中抜きモード（選択区間を削除して結合）',
    exportBtn: 'WAV を書き出す',
    statDuration: '元の長さ',
    statSelection: '出力長さ',
    statSampleRate: 'サンプルレート',
    statChannels: 'チャンネル',
    modeKeep: '選択範囲を抽出',
    modeCut: '選択範囲を削除',
    doneMsg: (dur, size) => `${dur} の WAV ファイル（${size}）を保存しました。`,
    errDecode: '音声トラックをデコードできませんでした。MP3 / WAV / M4A / OGG / MP4 をお試しください。',
    errEmptyOutput: '出力する音声が残っていません。選択範囲を狭めるか「中抜きモード」をオフにしてください。',
  },
}

const DECK_PREVIEW_BARS = [
  0.22, 0.36, 0.54, 0.42, 0.68, 0.82, 0.58, 0.74, 0.92, 0.64, 0.48, 0.86, 0.95, 0.72, 0.6, 0.88,
  0.76, 0.52, 0.66, 0.84, 0.7, 0.44, 0.58, 0.38, 0.28, 0.2,
]

export function AudioWaveformTrimmerTool() {
  const copy = useLocalizedCopy(COPY)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null)
  const playStartCtxTimeRef = useRef<number>(0)
  const playStartOffsetRef = useRef<number>(0)
  const rafRef = useRef<number>(0)
  const dragModeRef = useRef<'start' | 'end' | 'range' | null>(null)

  const [fileName, setFileName] = useState('')
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null)
  const [peaks, setPeaks] = useState<number[]>([])
  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(0)
  const [fadeInSec, setFadeInSec] = useState(0.25)
  const [fadeOutSec, setFadeOutSec] = useState(0.35)
  const [gainDb, setGainDb] = useState(0)
  const [normalize, setNormalize] = useState(false)
  const [loop, setLoop] = useState(true)
  const [invertKeep, setInvertKeep] = useState(false)

  const [isPlaying, setIsPlaying] = useState(false)
  const [playheadSec, setPlayheadSec] = useState(0)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const duration = audioBuffer?.duration ?? 0
  const outputDuration = useMemo(() => {
    if (!audioBuffer) return 0
    const sel = Math.max(0, endSec - startSec)
    return invertKeep ? Math.max(0, duration - sel) : sel
  }, [audioBuffer, duration, endSec, startSec, invertKeep])

  const hasEmptyOutput = useMemo(() => {
    if (!audioBuffer) return true
    const sr = audioBuffer.sampleRate
    const totalFrames = audioBuffer.length
    const sIdx = Math.max(0, Math.min(totalFrames, Math.floor(startSec * sr)))
    const eIdx = Math.max(sIdx, Math.min(totalFrames, Math.floor(endSec * sr)))
    if (invertKeep) {
      return sIdx <= 0 && eIdx >= totalFrames
    }
    return eIdx <= sIdx
  }, [audioBuffer, startSec, endSec, invertKeep])

  const getAudioCtx = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext()
    }
    return audioCtxRef.current
  }

  const stopPlayback = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop()
        sourceNodeRef.current.disconnect()
      } catch {
        // ignore already stopped
      }
      sourceNodeRef.current = null
    }
    setIsPlaying(false)
  }, [])

  useEffect(() => {
    return () => {
      stopPlayback()
      if (audioCtxRef.current) {
        void audioCtxRef.current.close()
      }
    }
  }, [stopPlayback])

  const computePeaks = (buf: AudioBuffer, bars = 260): number[] => {
    const data = buf.getChannelData(0)
    const step = Math.max(1, Math.floor(data.length / bars))
    const out: number[] = []
    for (let i = 0; i < bars; i++) {
      const start = i * step
      const end = Math.min(data.length, start + step)
      let max = 0
      for (let j = start; j < end; j++) {
        const v = Math.abs(data[j])
        if (v > max) max = v
      }
      out.push(max)
    }
    return out
  }

  const applyBuffer = (name: string, buf: AudioBuffer) => {
    stopPlayback()
    setFileName(name)
    setAudioBuffer(buf)
    setPeaks(computePeaks(buf))
    setStartSec(Number((buf.duration * 0.1).toFixed(2)))
    setEndSec(Number((buf.duration * 0.85).toFixed(2)))
    setPlayheadSec(Number((buf.duration * 0.1).toFixed(2)))
    setStatusMsg(null)
    setErrorMsg(null)
  }

  const handleFilePick = async (file: File) => {
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const ctx = getAudioCtx()
      const ab = await file.arrayBuffer()
      const decoded = await ctx.decodeAudioData(ab.slice(0))
      applyBuffer(file.name, decoded)
    } catch {
      setErrorMsg(copy.errDecode)
    }
  }

  const loadDemo = () => {
    const ctx = getAudioCtx()
    const demoBuf = createDemoAudioBuffer(ctx)
    applyBuffer('panetool-demo-synth.wav', demoBuf)
  }

  const startPlayback = () => {
    if (!audioBuffer) return
    stopPlayback()
    const ctx = getAudioCtx()
    if (ctx.state === 'suspended') void ctx.resume()

    const src = ctx.createBufferSource()
    src.buffer = audioBuffer

    const gainNode = ctx.createGain()
    const baseGain = Math.pow(10, gainDb / 20)
    const s = Math.max(0, Math.min(duration - 0.05, startSec))
    const e = Math.max(s + 0.05, Math.min(duration, endSec))
    const segDur = e - s

    const now = ctx.currentTime
    if (fadeInSec > 0 && !loop) {
      gainNode.gain.setValueAtTime(0.0001, now)
      gainNode.gain.linearRampToValueAtTime(baseGain, now + Math.min(fadeInSec, segDur / 2))
    } else {
      gainNode.gain.setValueAtTime(baseGain, now)
    }
    if (fadeOutSec > 0 && !loop) {
      const fo = Math.min(fadeOutSec, segDur / 2)
      gainNode.gain.setValueAtTime(baseGain, now + segDur - fo)
      gainNode.gain.linearRampToValueAtTime(0.0001, now + segDur)
    }

    src.connect(gainNode).connect(ctx.destination)
    if (loop) {
      src.loop = true
      src.loopStart = s
      src.loopEnd = e
      src.start(now, s)
    } else {
      src.start(now, s, segDur)
      src.onended = () => {
        if (sourceNodeRef.current === src) {
          stopPlayback()
        }
      }
    }

    sourceNodeRef.current = src
    playStartCtxTimeRef.current = now
    playStartOffsetRef.current = s
    setIsPlaying(true)

    const tick = () => {
      if (!sourceNodeRef.current) return
      const elapsed = ctx.currentTime - playStartCtxTimeRef.current
      const pos = loop ? s + (elapsed % segDur) : Math.min(e, s + elapsed)
      setPlayheadSec(pos)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  // Draw waveform canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !audioBuffer || peaks.length === 0) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    const w = Math.max(300, Math.round(rect.width))
    const h = 168
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr
      canvas.height = h * dpr
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const style = getComputedStyle(document.documentElement)
    const bg = style.getPropertyValue('--pt-surface').trim() || '#121214'
    const accent = style.getPropertyValue('--pt-accent').trim() || '#F5326F'
    const accent2 = style.getPropertyValue('--pt-accent-2').trim() || '#8457EA'
    const inkMuted = style.getPropertyValue('--pt-ink-muted').trim() || '#8F8F94'
    const danger = style.getPropertyValue('--pt-danger').trim() || '#FF473C'

    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    const xStart = (startSec / duration) * w
    const xEnd = (endSec / duration) * w

    // Highlight active or cut region
    ctx.fillStyle = invertKeep ? 'rgba(255, 71, 60, 0.16)' : 'rgba(245, 50, 111, 0.14)'
    ctx.fillRect(xStart, 0, Math.max(1, xEnd - xStart), h)

    // Center line
    ctx.strokeStyle = 'rgba(128,128,128,0.22)'
    ctx.beginPath()
    ctx.moveTo(0, h / 2)
    ctx.lineTo(w, h / 2)
    ctx.stroke()

    // Draw waveform bars
    const barW = w / peaks.length
    peaks.forEach((amp, idx) => {
      const bx = idx * barW
      const inSel = bx >= xStart && bx <= xEnd
      const active = invertKeep ? !inSel : inSel
      ctx.fillStyle = active ? accent : inkMuted
      ctx.globalAlpha = active ? 0.92 : 0.32
      const bh = Math.max(4, amp * (h - 28))
      ctx.fillRect(bx, (h - bh) / 2, Math.max(1.5, barW - 1), bh)
    })
    ctx.globalAlpha = 1

    // Fade-in / Fade-out envelope curves when keeping selection
    if (!invertKeep) {
      const fiW = Math.min(((fadeInSec / duration) * w), (xEnd - xStart) / 2)
      const foW = Math.min(((fadeOutSec / duration) * w), (xEnd - xStart) / 2)
      ctx.strokeStyle = accent2
      ctx.lineWidth = 2
      if (fiW > 2) {
        ctx.beginPath()
        ctx.moveTo(xStart, h - 10)
        ctx.lineTo(xStart + fiW, 12)
        ctx.stroke()
      }
      if (foW > 2) {
        ctx.beginPath()
        ctx.moveTo(xEnd - foW, 12)
        ctx.lineTo(xEnd, h - 10)
        ctx.stroke()
      }
    }

    // Start & End handles
    const drawHandle = (x: number, color: string) => {
      ctx.strokeStyle = color
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()

      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(x - 6, 4, 12, 20, 4)
      ctx.fill()
    }
    drawHandle(xStart, invertKeep ? danger : accent)
    drawHandle(xEnd, invertKeep ? danger : accent)

    // Playhead
    if (isPlaying || playheadSec > 0) {
      const px = (playheadSec / duration) * w
      ctx.strokeStyle = accent2
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(px, 0)
      ctx.lineTo(px, h)
      ctx.stroke()
    }
  }, [audioBuffer, peaks, startSec, endSec, duration, fadeInSec, fadeOutSec, invertKeep, isPlaying, playheadSec])

  const pointerToSec = (clientX: number): number => {
    const canvas = canvasRef.current
    if (!canvas || duration <= 0) return 0
    const rect = canvas.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)))
    return Number((ratio * duration).toFixed(2))
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!audioBuffer) return
    const sec = pointerToSec(e.clientX)
    const distStart = Math.abs(sec - startSec)
    const distEnd = Math.abs(sec - endSec)
    const threshold = duration * 0.04
    if (distStart <= threshold && distStart <= distEnd) {
      dragModeRef.current = 'start'
    } else if (distEnd <= threshold) {
      dragModeRef.current = 'end'
    } else {
      dragModeRef.current = 'range'
      setStartSec(sec)
      setEndSec(Math.min(duration, Number((sec + 0.1).toFixed(2))))
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragModeRef.current || !audioBuffer) return
    const sec = pointerToSec(e.clientX)
    if (dragModeRef.current === 'start') {
      setStartSec(Math.min(sec, Math.max(0, Number((endSec - 0.1).toFixed(2)))))
    } else if (dragModeRef.current === 'end' || dragModeRef.current === 'range') {
      if (sec < startSec && dragModeRef.current === 'range') {
        setEndSec(startSec)
        setStartSec(sec)
        dragModeRef.current = 'start'
      } else {
        setEndSec(Math.max(sec, Math.min(duration, Number((startSec + 0.1).toFixed(2)))))
      }
    }
  }

  const handlePointerUp = () => {
    dragModeRef.current = null
  }

  const handleExport = () => {
    if (!audioBuffer) return
    setErrorMsg(null)
    setStatusMsg(null)
    if (hasEmptyOutput || outputDuration <= 0) {
      setErrorMsg(copy.errEmptyOutput)
      return
    }
    const blob = encodeWav16(audioBuffer, startSec, endSec, {
      fadeInSec,
      fadeOutSec,
      gainDb,
      normalize,
      invertKeep,
    })
    if (!blob) {
      setErrorMsg(copy.errEmptyOutput)
      return
    }
    const base = fileName.replace(/\.[^.]+$/, '') || 'audio'
    downloadBlob(blob, `${base}-trimmed.wav`)
    setStatusMsg(copy.doneMsg(formatTime(outputDuration), formatBytes(blob.size)))
  }

  const stage = useAudioStageInput({
    onFiles: (files) => {
      if (files[0]) void handleFilePick(files[0])
    },
    hasAudio: Boolean(audioBuffer),
  })

  const clearAudio = () => {
    stopPlayback()
    setAudioBuffer(null)
    setPeaks([])
    setFileName('')
    setStartSec(0)
    setEndSec(0)
    setPlayheadSec(0)
    setStatusMsg(null)
    setErrorMsg(null)
  }

  const activeErrorMsg =
    errorMsg || stage.fileError || (audioBuffer && hasEmptyOutput ? copy.errEmptyOutput : null)

  return (
    <div className="relative flex flex-1 flex-col gap-4" {...stage.rootDragProps}>
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="audio/*,video/*"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Scissors className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — 3-Column Waveform Trimmer Deck */}
      {!audioBuffer && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Waveform Monitor */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Scissors className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.deckEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {invertKeep ? 'CUT MIDDLE' : 'KEEP CLIP'}
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex w-full items-center justify-between pt-mono text-[10px] text-white/55">
                  <span>
                    FADE {fadeInSec.toFixed(1)}s / {fadeOutSec.toFixed(1)}s
                  </span>
                  <span>
                    {gainDb > 0 ? `+${gainDb}` : gainDb} dB{normalize ? ' · NORM' : ''}
                  </span>
                </div>

                <div className="relative flex h-20 w-full items-center justify-between gap-1 px-2">
                  <div
                    className={`pointer-events-none absolute inset-y-0 left-[18%] right-[18%] border-x-2 ${
                      invertKeep
                        ? 'border-red-500 bg-red-500/15'
                        : 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/15'
                    }`}
                  />
                  {DECK_PREVIEW_BARS.map((amp, i) => {
                    const inSel = i >= 5 && i <= 20
                    const active = invertKeep ? !inSel : inSel
                    return (
                      <span
                        key={i}
                        className="w-1.5 rounded-full transition-colors"
                        style={{
                          height: `${Math.round(amp * 100)}%`,
                          backgroundColor: active ? 'var(--pt-accent)' : 'rgba(255,255,255,0.24)',
                        }}
                      />
                    )
                  })}
                </div>

                <div className="text-center pt-mono text-[10px] text-white/60">
                  {stage.stageCopy.dropHint}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span>16-BIT PCM WAV · FADE & GAIN</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadAudio} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Scissors className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {invertKeep ? 'CUT' : 'KEEP'} · {gainDb >= 0 ? `+${gainDb}` : gainDb}dB
              </span>
            </div>

            {/* RIGHT CARD — Trim & Loudness Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.trimModeLabel}>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToolButton
                    size="sm"
                    variant={!invertKeep ? 'primary' : 'secondary'}
                    onClick={() => setInvertKeep(false)}
                  >
                    {copy.modeKeep}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={invertKeep ? 'primary' : 'secondary'}
                    onClick={() => setInvertKeep(true)}
                  >
                    {copy.modeCut}
                  </ToolButton>
                </div>
              </ToolField>

              <div className="grid grid-cols-2 gap-2">
                <ToolField label={copy.fadeInLabel}>
                  <ToolInput
                    size="sm"
                    type="number"
                    step={0.1}
                    min={0}
                    max={10}
                    value={fadeInSec}
                    onChange={(e) => setFadeInSec(Math.max(0, Number(e.target.value) || 0))}
                  />
                </ToolField>
                <ToolField label={copy.fadeOutLabel}>
                  <ToolInput
                    size="sm"
                    type="number"
                    step={0.1}
                    min={0}
                    max={10}
                    value={fadeOutSec}
                    onChange={(e) => setFadeOutSec(Math.max(0, Number(e.target.value) || 0))}
                  />
                </ToolField>
              </div>

              <ToolField label={`${copy.gainLabel}: ${gainDb > 0 ? `+${gainDb}` : gainDb} dB`}>
                <input
                  type="range"
                  min={-18}
                  max={12}
                  step={0.5}
                  value={gainDb}
                  onChange={(e) => setGainDb(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <div className="flex flex-wrap items-center gap-3">
                <ToolToggle
                  checked={normalize}
                  onChange={setNormalize}
                  label={copy.normalizeLabel}
                />
                <ToolToggle checked={loop} onChange={setLoop} label={copy.loopLabel} />
              </div>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Scissors className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">
                {stage.stageCopy.dropHint}
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadAudio}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={loadDemo}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.loadDemo}</span>
            </ToolButton>
          </div>

          {activeErrorMsg && (
            <div className="text-center text-xs font-medium text-[var(--pt-danger)]">
              {activeErrorMsg}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded Waveform Trimmer */}
      {audioBuffer && (
        <>
          <ToolPanel>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="accent">{fileName}</ToolBadge>
                <ToolBadge tone={invertKeep ? 'danger' : 'success'}>
                  {invertKeep ? copy.modeCut : copy.modeKeep}
                </ToolBadge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="secondary" size="sm" onClick={stage.openFilePicker}>
                  <Upload className="h-3.5 w-3.5" />
                  <span>{copy.changeAudio}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={loadDemo}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.loadDemo}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={clearAudio}>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.clearAudio}</span>
                </ToolButton>
              </div>
            </div>
          </ToolPanel>

          {activeErrorMsg && (
            <div className="rounded-lg border border-[var(--pt-danger)] bg-[var(--pt-surface)] px-4 py-3 text-xs font-medium text-[var(--pt-danger)]">
              {activeErrorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="rounded-lg border border-[var(--pt-success)] bg-[var(--pt-surface)] px-4 py-3 text-xs font-medium text-[var(--pt-success)]">
              {statusMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.statDuration} value={formatTime(duration)} />
            <StatTile label={copy.statSelection} value={formatTime(outputDuration)} />
            <StatTile label={copy.statSampleRate} value={`${(audioBuffer.sampleRate / 1000).toFixed(1)} kHz`} />
            <StatTile label={copy.statChannels} value={audioBuffer.numberOfChannels === 1 ? 'Mono' : `${audioBuffer.numberOfChannels}ch Stereo`} />
          </div>

          <ToolPanel
            title={copy.waveTitle}
            eyebrow={copy.waveEyebrow}
            actions={
              <div className="flex flex-wrap gap-2">
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={isPlaying ? stopPlayback : startPlayback}
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? copy.stopPlayback : copy.playSelection}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStartSec(0)
                    setEndSec(Number(duration.toFixed(2)))
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetSelection}</span>
                </ToolButton>
              </div>
            }
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="h-[168px] w-full cursor-ew-resize touch-none rounded-lg border border-[var(--pt-border)]"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
              <span>{copy.dragHint}</span>
              <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                {formatTime(startSec)} → {formatTime(endSec)}
              </span>
            </div>
          </ToolPanel>

          <ToolPanel
            title={copy.controlsTitle}
            eyebrow={copy.controlsEyebrow}
            actions={
              <ToolButton variant="primary" disabled={hasEmptyOutput} onClick={handleExport}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.exportBtn}</span>
              </ToolButton>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <ToolField label={copy.startLabel}>
                <ToolInput
                  type="number"
                  step={0.05}
                  min={0}
                  max={Math.max(0, endSec - 0.05)}
                  value={startSec}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    if (Number.isFinite(v)) setStartSec(Math.max(0, Math.min(endSec - 0.05, v)))
                  }}
                />
              </ToolField>
              <ToolField label={copy.endLabel}>
                <ToolInput
                  type="number"
                  step={0.05}
                  min={startSec + 0.05}
                  max={Number(duration.toFixed(2))}
                  value={endSec}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    if (Number.isFinite(v)) setEndSec(Math.min(duration, Math.max(startSec + 0.05, v)))
                  }}
                />
              </ToolField>
              <ToolField label={copy.fadeInLabel}>
                <ToolInput
                  type="number"
                  step={0.1}
                  min={0}
                  max={10}
                  value={fadeInSec}
                  onChange={(e) => setFadeInSec(Math.max(0, Number(e.target.value) || 0))}
                />
              </ToolField>
              <ToolField label={copy.fadeOutLabel}>
                <ToolInput
                  type="number"
                  step={0.1}
                  min={0}
                  max={10}
                  value={fadeOutSec}
                  onChange={(e) => setFadeOutSec(Math.max(0, Number(e.target.value) || 0))}
                />
              </ToolField>
              <ToolField label={`${copy.gainLabel}: ${gainDb > 0 ? `+${gainDb}` : gainDb} dB`}>
                <input
                  type="range"
                  min={-18}
                  max={12}
                  step={0.5}
                  value={gainDb}
                  onChange={(e) => setGainDb(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="mt-4 flex flex-wrap gap-5 border-t border-[var(--pt-border-subtle)] pt-4">
              <ToolToggle checked={normalize} onChange={setNormalize} label={copy.normalizeLabel} />
              <ToolToggle checked={loop} onChange={setLoop} label={copy.loopLabel} />
              <ToolToggle checked={invertKeep} onChange={setInvertKeep} label={copy.invertCutLabel} />
            </div>

            <div className="mt-4 flex justify-end">
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={hasEmptyOutput}
                onClick={handleExport}
              >
                <Scissors className="h-3.5 w-3.5" />
                <span>{copy.exportBtn}</span>
              </ToolButton>
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
