import {
  Bookmark,
  Download,
  Mic,
  Pause,
  Play,
  Radio,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface MarkerItem {
  timeSec: number
  label: string
}

interface RecordedTake {
  id: string
  name: string
  createdAt: string
  durationSec: number
  sampleRate: number
  peakDb: number
  wavBlob: Blob
  wavUrl: string
  markers: MarkerItem[]
}

type VizMode = 'spectrum' | 'waveform'

function formatClock(sec: number): string {
  const safe = Number.isFinite(sec) ? Math.max(0, sec) : 0
  const totalTenths = Math.round(safe * 10)
  const m = Math.floor(totalTenths / 600)
  const s = ((totalTenths % 600) / 10).toFixed(1)
  return `${String(m).padStart(2, '0')}:${s.padStart(4, '0')}`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function encodeMonoWav16(samples: Float32Array, sampleRate: number): Blob {
  const dataBytes = samples.length * 2
  const buf = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(buf)
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataBytes, true)

  let offset = 44
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true)
    offset += 2
  }
  return new Blob([buf], { type: 'audio/wav' })
}

function concatFloat32(chunks: Float32Array[]): Float32Array {
  const total = chunks.reduce((acc, c) => acc + c.length, 0)
  const out = new Float32Array(total)
  let off = 0
  for (const c of chunks) {
    out.set(c, off)
    off += c.length
  }
  return out
}

interface CopyBundle {
  studioTitle: string
  studioEyebrow: string
  startBtn: string
  pauseBtn: string
  resumeBtn: string
  stopBtn: string
  markerBtn: string
  demoBtn: string
  deviceLabel: string
  defaultDevice: string
  vizLabel: string
  vizSpectrum: string
  vizWaveform: string
  noiseLabel: string
  echoLabel: string
  agcLabel: string
  statState: string
  stateIdle: string
  stateRec: string
  statePaused: string
  statDuration: string
  statLevel: string
  statTakes: string
  clippingWarn: string
  takesTitle: string
  takesEyebrow: string
  takesEmpty: string
  downloadWav: string
  copyMarkers: string
  markerPrefix: string
  permissionErr: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    studioTitle: 'Local Microphone Recorder & Live Visualizer',
    studioEyebrow: 'ZERO-UPLOAD PCM WAV CAPTURE · LIVE SPECTRUM & VU METER',
    startBtn: 'Start Recording',
    pauseBtn: 'Pause',
    resumeBtn: 'Resume',
    stopBtn: 'Stop & Save WAV',
    markerBtn: 'Drop Marker',
    demoBtn: 'Create Synth Demo Take',
    deviceLabel: 'Microphone Input',
    defaultDevice: 'System Default Microphone',
    vizLabel: 'Visualizer Mode',
    vizSpectrum: 'FFT Frequency Spectrum',
    vizWaveform: 'Live Oscilloscope Waveform',
    noiseLabel: 'Noise Suppression',
    echoLabel: 'Echo Cancellation',
    agcLabel: 'Auto Gain Control',
    statState: 'Status',
    stateIdle: 'Standby',
    stateRec: 'Recording ●',
    statePaused: 'Paused',
    statDuration: 'Elapsed',
    statLevel: 'Input Level',
    statTakes: 'Saved Takes',
    clippingWarn: 'CLIPPING (> -1 dBFS)',
    takesTitle: 'Session Takes Library',
    takesEyebrow: 'REPLAY, RENAME, COPY MARKERS & DOWNLOAD LOSSLESS 16-BIT WAV',
    takesEmpty: 'Click "Start Recording" to capture voice locally, or "Create Synth Demo Take" to preview the take library.',
    downloadWav: 'Download WAV',
    copyMarkers: 'Copy Markers',
    markerPrefix: 'Highlight',
    permissionErr: 'Microphone access was denied or unavailable in this browser context.',
  },
  'zh-CN': {
    studioTitle: '浏览器本地麦克风录音棚与实时频谱仪',
    studioEyebrow: '零上传纯本地 PCM 无损 WAV 录制 · 实时频谱 / 示波器 / 电平表',
    startBtn: '开始录音',
    pauseBtn: '暂停',
    resumeBtn: '继续录音',
    stopBtn: '停止并保存 WAV',
    markerBtn: '打时间标记',
    demoBtn: '生成示例试听片段',
    deviceLabel: '麦克风输入设备',
    defaultDevice: '系统默认麦克风',
    vizLabel: '实时可视化模式',
    vizSpectrum: 'FFT 实时频谱柱状图',
    vizWaveform: '实时示波器波形',
    noiseLabel: '浏览器降噪',
    echoLabel: '回声消除',
    agcLabel: '自动增益 (AGC)',
    statState: '当前状态',
    stateIdle: '待机中',
    stateRec: '录音中 ●',
    statePaused: '已暂停',
    statDuration: '当前时长',
    statLevel: '实时输入电平',
    statTakes: '本场录音数',
    clippingWarn: '电平过载削波 (> -1 dBFS)',
    takesTitle: '本场录音片段库',
    takesEyebrow: '即时回放、重命名、复制重点时间标记并下载 16-bit 无损 WAV',
    takesEmpty: '点击「开始录音」直接录制人声，或点击「生成示例试听片段」立即体验片段管理与 WAV 导出。',
    downloadWav: '下载 WAV',
    copyMarkers: '复制标记',
    markerPrefix: '重点标记',
    permissionErr: '未能获取麦克风权限或当前设备无可用音频输入。',
  },
  ja: {
    studioTitle: 'ブラウザローカル音声レコーダー＆ライブスペクトラム',
    studioEyebrow: 'アップロード不要の無劣化 PCM WAV 録音 · リアルタイム VU メーター',
    startBtn: '録音開始',
    pauseBtn: '一時停止',
    resumeBtn: '録音再開',
    stopBtn: '停止して WAV 保存',
    markerBtn: 'マーカー追加',
    demoBtn: 'デモ録音を生成',
    deviceLabel: 'マイク入力デバイス',
    defaultDevice: 'システム既定のマイク',
    vizLabel: 'ビジュアライザー',
    vizSpectrum: 'FFT 周波数スペクトラム',
    vizWaveform: 'リアルタイム波形オシロスコープ',
    noiseLabel: 'ノイズ抑制',
    echoLabel: 'エコーキャンセル',
    agcLabel: '自動ゲイン制御',
    statState: 'ステータス',
    stateIdle: '待機中',
    stateRec: '録音中 ●',
    statePaused: '一時停止中',
    statDuration: '録音時間',
    statLevel: '入力レベル',
    statTakes: '保存済みテイク',
    clippingWarn: 'クリッピング警告 (> -1 dBFS)',
    takesTitle: 'セッション録音ライブラリ',
    takesEyebrow: '再生・リネーム・マーカーコピー・16-bit 無劣化 WAV ダウンロード',
    takesEmpty: '「録音開始」でローカル録音するか、「デモ録音を生成」でライブラリ機能を試せます。',
    downloadWav: 'WAV 保存',
    copyMarkers: 'マーカーコピー',
    markerPrefix: 'ポイント',
    permissionErr: 'マイクへのアクセスが拒否されたか、入力デバイスが見つかりません。',
  },
}

export function VoiceRecorderStudioTool() {
  const copy = useLocalizedCopy(COPY)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState('')
  const [vizMode, setVizMode] = useState<VizMode>('spectrum')
  const [noiseSuppression, setNoiseSuppression] = useState(true)
  const [echoCancellation, setEchoCancellation] = useState(true)
  const [autoGainControl, setAutoGainControl] = useState(true)

  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused'>('idle')
  const [elapsedSec, setElapsedSec] = useState(0)
  const [levelDb, setLevelDb] = useState(-96)
  const [clipping, setClipping] = useState(false)
  const [liveMarkers, setLiveMarkers] = useState<MarkerItem[]>([])
  const [takes, setTakes] = useState<RecordedTake[]>([])
  const [errorMsg, setErrorMsg] = useState('')

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const chunksRef = useRef<Float32Array[]>([])
  const pausedRef = useRef(false)
  const sampleRateRef = useRef(48000)
  const samplesCapturedRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const vizModeRef = useRef<VizMode>(vizMode)
  vizModeRef.current = vizMode

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return
    try {
      const list = await navigator.mediaDevices.enumerateDevices()
      setDevices(list.filter((d) => d.kind === 'audioinput'))
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    void refreshDevices()
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      streamRef.current?.getTracks().forEach((t) => t.stop())
      if (audioCtxRef.current) void audioCtxRef.current.close()
    }
  }, [refreshDevices])

  // Revoke object URLs on unmount
  const takesRef = useRef(takes)
  takesRef.current = takes
  useEffect(() => {
    return () => {
      for (const t of takesRef.current) URL.revokeObjectURL(t.wavUrl)
    }
  }, [])

  const drawVisualizer = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const w = canvas.clientWidth || 720
    const h = canvas.clientHeight || 170
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const style = getComputedStyle(canvas)
    const accent = style.getPropertyValue('--pt-accent').trim() || '#e11d48'
    const border = style.getPropertyValue('--pt-border').trim() || '#d4d4d8'
    const inkMuted = style.getPropertyValue('--pt-ink-muted').trim() || '#71717a'

    ctx.clearRect(0, 0, w, h)
    ctx.strokeStyle = border
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, h / 2)
    ctx.lineTo(w, h / 2)
    ctx.stroke()

    const analyser = analyserRef.current
    if (!analyser) return

    const timeData = new Float32Array(analyser.fftSize)
    analyser.getFloatTimeDomainData(timeData)

    let peak = 0
    for (let i = 0; i < timeData.length; i++) {
      const a = Math.abs(timeData[i])
      if (a > peak) peak = a
    }
    const db = peak > 1e-6 ? 20 * Math.log10(peak) : -96
    setLevelDb(db)
    setClipping(db > -1.0)

    if (vizModeRef.current === 'waveform') {
      ctx.strokeStyle = accent
      ctx.lineWidth = 2
      ctx.beginPath()
      const step = w / timeData.length
      for (let i = 0; i < timeData.length; i++) {
        const y = h / 2 - timeData[i] * (h * 0.44)
        if (i === 0) ctx.moveTo(0, y)
        else ctx.lineTo(i * step, y)
      }
      ctx.stroke()
    } else {
      const freqData = new Uint8Array(analyser.frequencyBinCount)
      analyser.getByteFrequencyData(freqData)
      const bars = 64
      const binStep = Math.max(1, Math.floor((freqData.length * 0.65) / bars))
      const barW = w / bars
      for (let i = 0; i < bars; i++) {
        let sum = 0
        for (let j = 0; j < binStep; j++) sum += freqData[i * binStep + j] ?? 0
        const avg = sum / binStep / 255
        const barH = Math.max(3, avg * (h - 20))
        ctx.fillStyle = avg > 0.85 ? '#ef4444' : accent
        ctx.globalAlpha = 0.88
        ctx.fillRect(i * barW + 1.5, h - barH - 8, Math.max(2, barW - 3), barH)
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = inkMuted
      ctx.font = '600 10px ui-monospace, monospace'
      ctx.fillText('20 Hz', 8, 14)
      ctx.fillText('16 kHz', w - 44, 14)
    }

    rafRef.current = requestAnimationFrame(drawVisualizer)
  }, [])

  const cleanupCapture = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (analyserRef.current) {
      analyserRef.current.disconnect()
      analyserRef.current = null
    }
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (audioCtxRef.current) {
      void audioCtxRef.current.close()
      audioCtxRef.current = null
    }
    setLevelDb(-96)
    setClipping(false)
  }

  const startRecording = async () => {
    setErrorMsg('')
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(copy.permissionErr)
      return
    }
    let ctx: AudioContext | null = null
    let stream: MediaStream | null = null
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) {
        setErrorMsg(copy.permissionErr)
        return
      }
      // Create and initiate resume synchronously in the user gesture turn (required on Safari/iOS)
      ctx = new AudioCtx()
      const initialResume =
        ctx.state === 'suspended' ? ctx.resume().catch(() => undefined) : Promise.resolve()

      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: selectedDeviceId ? { exact: selectedDeviceId } : undefined,
          noiseSuppression,
          echoCancellation,
          autoGainControl,
        },
      })
      await refreshDevices()
      await initialResume
      if (ctx.state === 'suspended') {
        await ctx.resume()
      }

      sampleRateRef.current = ctx.sampleRate
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 2048
      analyser.smoothingTimeConstant = 0.78

      // ScriptProcessor provides universal synchronous PCM capture across browsers
      const processor = ctx.createScriptProcessor(4096, 1, 1)
      chunksRef.current = []
      samplesCapturedRef.current = 0
      pausedRef.current = false

      processor.onaudioprocess = (ev) => {
        if (pausedRef.current) return
        const inputData = ev.inputBuffer.getChannelData(0)
        chunksRef.current.push(new Float32Array(inputData))
        samplesCapturedRef.current += inputData.length
        setElapsedSec(samplesCapturedRef.current / sampleRateRef.current)
      }

      // Connect processor through silent gain to keep callbacks active without feedback
      const silentGain = ctx.createGain()
      silentGain.gain.value = 0

      source.connect(analyser)
      analyser.connect(processor)
      processor.connect(silentGain)
      silentGain.connect(ctx.destination)

      audioCtxRef.current = ctx
      streamRef.current = stream
      analyserRef.current = analyser
      processorRef.current = processor

      setLiveMarkers([])
      setElapsedSec(0)
      setRecState('recording')
      rafRef.current = requestAnimationFrame(drawVisualizer)
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      if (ctx && ctx.state !== 'closed') {
        void ctx.close()
      }
      setErrorMsg(copy.permissionErr)
    }
  }

  const togglePause = () => {
    if (recState === 'recording') {
      pausedRef.current = true
      setRecState('paused')
    } else if (recState === 'paused') {
      pausedRef.current = false
      setRecState('recording')
    }
  }

  const stopAndSave = () => {
    const pcm = concatFloat32(chunksRef.current)
    const sr = sampleRateRef.current
    const markers = [...liveMarkers]
    cleanupCapture()
    setRecState('idle')
    setElapsedSec(0)
    setLiveMarkers([])

    if (pcm.length === 0) return
    let peak = 0
    for (let i = 0; i < pcm.length; i++) {
      const a = Math.abs(pcm[i])
      if (a > peak) peak = a
    }
    const peakDb = peak > 1e-6 ? 20 * Math.log10(peak) : -96
    const wavBlob = encodeMonoWav16(pcm, sr)
    const wavUrl = URL.createObjectURL(wavBlob)
    const nowStr = new Date().toLocaleTimeString()

    setTakes((prev) => [
      {
        id: `take-${Date.now()}`,
        name: `Voice_Take_${String(prev.length + 1).padStart(2, '0')}`,
        createdAt: nowStr,
        durationSec: pcm.length / sr,
        sampleRate: sr,
        peakDb,
        wavBlob,
        wavUrl,
        markers,
      },
      ...prev,
    ])
  }

  const addLiveMarker = () => {
    if (recState === 'idle') return
    setLiveMarkers((prev) => [
      ...prev,
      { timeSec: elapsedSec, label: `${copy.markerPrefix} #${prev.length + 1}` },
    ])
  }

  const createSynthDemoTake = () => {
    const sr = 44100
    const dur = 3.2
    const len = Math.floor(sr * dur)
    const pcm = new Float32Array(len)
    const notes = [261.63, 329.63, 392.0, 523.25]
    for (let i = 0; i < len; i++) {
      const t = i / sr
      const noteIdx = Math.min(notes.length - 1, Math.floor(t / 0.8))
      const localT = t - noteIdx * 0.8
      const env = Math.min(1, localT / 0.04) * Math.exp(-localT * 2.2)
      pcm[i] =
        0.55 *
        env *
        (0.7 * Math.sin(2 * Math.PI * notes[noteIdx] * t) +
          0.3 * Math.sin(2 * Math.PI * notes[noteIdx] * 2 * t))
    }
    const wavBlob = encodeMonoWav16(pcm, sr)
    const wavUrl = URL.createObjectURL(wavBlob)
    setTakes((prev) => [
      {
        id: `demo-${Date.now()}`,
        name: `Demo_Chime_Take_${String(prev.length + 1).padStart(2, '0')}`,
        createdAt: new Date().toLocaleTimeString(),
        durationSec: dur,
        sampleRate: sr,
        peakDb: -5.2,
        wavBlob,
        wavUrl,
        markers: [
          { timeSec: 0.8, label: `${copy.markerPrefix} #1` },
          { timeSec: 1.6, label: `${copy.markerPrefix} #2` },
        ],
      },
      ...prev,
    ])
  }

  const downloadTake = (take: RecordedTake) => {
    const a = document.createElement('a')
    a.href = take.wavUrl
    a.download = `${take.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.wav`
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const levelPercent = Math.max(0, Math.min(100, ((levelDb + 60) / 60) * 100))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statState}
          value={
            recState === 'recording'
              ? copy.stateRec
              : recState === 'paused'
                ? copy.statePaused
                : copy.stateIdle
          }
        />
        <StatTile label={copy.statDuration} value={formatClock(elapsedSec)} />
        <StatTile
          label={copy.statLevel}
          value={levelDb <= -90 ? '— dBFS' : `${levelDb.toFixed(1)} dBFS`}
          sub={clipping ? copy.clippingWarn : undefined}
        />
        <StatTile label={copy.statTakes} value={takes.length} />
      </div>

      <ToolPanel
        title={copy.studioTitle}
        eyebrow={copy.studioEyebrow}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {recState === 'idle' ? (
              <>
                <ToolButton variant="primary" size="sm" onClick={() => void startRecording()}>
                  <Mic className="h-3.5 w-3.5" />
                  <span>{copy.startBtn}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={createSynthDemoTake}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.demoBtn}</span>
                </ToolButton>
              </>
            ) : (
              <>
                <ToolButton variant="secondary" size="sm" onClick={togglePause}>
                  {recState === 'recording' ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  <span>{recState === 'recording' ? copy.pauseBtn : copy.resumeBtn}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={addLiveMarker}>
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>{copy.markerBtn}</span>
                </ToolButton>
                <ToolButton variant="primary" size="sm" onClick={stopAndSave}>
                  <Square className="h-3.5 w-3.5" />
                  <span>{copy.stopBtn}</span>
                </ToolButton>
              </>
            )}
          </div>
        }
      >
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <ToolField label={copy.deviceLabel}>
            <ToolSelect
              value={selectedDeviceId}
              disabled={recState !== 'idle'}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
            >
              <option value="">{copy.defaultDevice}</option>
              {devices.map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  {d.label || `Microphone #${idx + 1}`}
                </option>
              ))}
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.vizLabel}>
            <ToolSelect
              value={vizMode}
              onChange={(e) => setVizMode(e.target.value as VizMode)}
            >
              <option value="spectrum">{copy.vizSpectrum}</option>
              <option value="waveform">{copy.vizWaveform}</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-4">
          <ToolToggle
            checked={noiseSuppression}
            onChange={setNoiseSuppression}
            label={copy.noiseLabel}
          />
          <ToolToggle
            checked={echoCancellation}
            onChange={setEchoCancellation}
            label={copy.echoLabel}
          />
          <ToolToggle
            checked={autoGainControl}
            onChange={setAutoGainControl}
            label={copy.agcLabel}
          />
        </div>

        {errorMsg && (
          <div className="mb-3 rounded border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
            {errorMsg}
          </div>
        )}

        {/* VU Level Meter */}
        <div className="mb-3">
          <div className="h-2.5 w-full overflow-hidden rounded bg-[var(--pt-surface-alt)] ring-1 ring-[var(--pt-border)]">
            <div
              className={`h-full transition-all duration-75 ${
                clipping ? 'bg-red-500' : 'bg-[var(--pt-accent)]'
              }`}
              style={{ width: `${levelPercent}%` }}
            />
          </div>
        </div>

        <canvas
          ref={canvasRef}
          className="h-[170px] w-full rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
        />

        {liveMarkers.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {liveMarkers.map((m, i) => (
              <ToolBadge key={i} tone="accent2">
                <Radio className="h-3 w-3" />
                {formatClock(m.timeSec)} · {m.label}
              </ToolBadge>
            ))}
          </div>
        )}
      </ToolPanel>

      <ToolPanel title={copy.takesTitle} eyebrow={copy.takesEyebrow}>
        {takes.length === 0 ? (
          <p className="py-8 text-center text-xs text-[var(--pt-ink-muted)]">{copy.takesEmpty}</p>
        ) : (
          <div className="space-y-3">
            {takes.map((take) => {
              const markerText = take.markers
                .map((m) => `[${formatClock(m.timeSec)}] ${m.label}`)
                .join('\n')
              return (
                <div
                  key={take.id}
                  className="rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ToolInput
                        value={take.name}
                        onChange={(e) => {
                          const v = e.target.value
                          setTakes((prev) =>
                            prev.map((item) => (item.id === take.id ? { ...item, name: v } : item)),
                          )
                        }}
                        className="w-48 py-1 text-xs font-bold"
                      />
                      <ToolBadge tone="neutral">{formatClock(take.durationSec)}</ToolBadge>
                      <ToolBadge tone="neutral">{formatBytes(take.wavBlob.size)}</ToolBadge>
                      <ToolBadge tone="neutral">
                        Peak {take.peakDb.toFixed(1)} dBFS · {take.sampleRate} Hz
                      </ToolBadge>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {take.markers.length > 0 && (
                        <CopyButton value={markerText} label={copy.copyMarkers} />
                      )}
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={() => downloadTake(take)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadWav}</span>
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          URL.revokeObjectURL(take.wavUrl)
                          setTakes((prev) => prev.filter((item) => item.id !== take.id))
                        }}
                        aria-label="Delete take"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>

                  <audio controls src={take.wavUrl} className="mt-1 h-9 w-full" />

                  {take.markers.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {take.markers.map((m, idx) => (
                        <ToolBadge key={idx} tone="neutral">
                          {formatClock(m.timeSec)} · {m.label}
                        </ToolBadge>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
