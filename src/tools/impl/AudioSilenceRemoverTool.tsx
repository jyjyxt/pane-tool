import {
  Download,
  Play,
  Scissors,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useAudioStageInput } from '#/tools/audio/useAudioStageInput'

interface AudioSegment {
  startSec: number
  endSec: number
  kept: boolean
}

const SILENCE_PRESETS = [
  { id: 'gentle', thresholdDb: -42, minSilenceSec: 0.65, paddingSec: 0.12 },
  { id: 'balanced', thresholdDb: -34, minSilenceSec: 0.45, paddingSec: 0.08 },
  { id: 'tight', thresholdDb: -26, minSilenceSec: 0.25, paddingSec: 0.04 },
] as const

const DECK_SILENCE_BARS = [
  0.08, 0.06, 0.52, 0.84, 0.72, 0.64, 0.38, 0.07, 0.05, 0.06, 0.05, 0.68, 0.94, 0.78, 0.56, 0.06,
  0.05, 0.08, 0.05, 0.6, 0.88, 0.74, 0.42, 0.06,
]

const COPY: Record<
  LocaleId,
  {
    deckEyebrow: string
    presetLabel: string
    presetGentle: string
    presetBalanced: string
    presetTight: string
    changeFile: string
    clearFile: string
    eyebrowControls: string
    titleControls: string
    eyebrowSegments: string
    titleSegments: string
    loadDemo: string
    decodeErr: string
    thresholdLabel: string
    minSilenceLabel: string
    paddingLabel: string
    statOriginal: string
    statTrimmed: string
    statSaved: string
    statSegments: string
    playOriginal: string
    playTrimmed: string
    stopAudio: string
    exportWav: string
    copyAudacity: string
    legendSpeech: string
    legendSilence: string
    colIndex: string
    colStart: string
    colEnd: string
    colDuration: string
    colType: string
    typeSpeech: string
    typeSilence: string
  }
> = {
  en: {
    deckEyebrow: 'AUTO SILENCE REMOVER',
    presetLabel: 'Gate Sensitivity',
    presetGentle: 'Gentle (-42 dB)',
    presetBalanced: 'Balanced (-34 dB)',
    presetTight: 'Tight (-26 dB)',
    changeFile: 'Change Audio',
    clearFile: 'Clear',
    eyebrowControls: 'Silence Detection & Waveform',
    titleControls: 'Threshold, Padding & Auto-Cut Preview',
    eyebrowSegments: 'Detected Speech & Silence Regions',
    titleSegments: 'Segment Cue List & Audacity Labels',
    loadDemo: 'Generate Demo Audio',
    decodeErr: 'Unable to decode this audio file. Try WAV, MP3, OGG, or M4A.',
    thresholdLabel: 'Silence Threshold (dBFS)',
    minSilenceLabel: 'Min Silence Gap (sec)',
    paddingLabel: 'Keep Padding (sec)',
    statOriginal: 'Original Length',
    statTrimmed: 'Tightened Length',
    statSaved: 'Silence Removed',
    statSegments: 'Kept Clips',
    playOriginal: 'Play Original',
    playTrimmed: 'Play Trimmed',
    stopAudio: 'Stop',
    exportWav: 'Download Trimmed WAV',
    copyAudacity: 'Copy Audacity Labels',
    legendSpeech: 'Kept Audio',
    legendSilence: 'Removed Silence',
    colIndex: '#',
    colStart: 'Start',
    colEnd: 'End',
    colDuration: 'Duration',
    colType: 'Region',
    typeSpeech: 'Keep',
    typeSilence: 'Cut',
  },
  'zh-CN': {
    deckEyebrow: '自动去静音剪辑',
    presetLabel: '门限灵敏度',
    presetGentle: '轻柔 (-42 dB)',
    presetBalanced: '均衡 (-34 dB)',
    presetTight: '紧凑 (-26 dB)',
    changeFile: '更换音频',
    clearFile: '清空',
    eyebrowControls: '静音检测与波形预览',
    titleControls: '分贝阈值、留白缓冲与自动剪除',
    eyebrowSegments: '检测到的语音与静音片段',
    titleSegments: '分段时间戳与 Audacity 标签导出',
    loadDemo: '生成测试语音样本',
    decodeErr: '无法解码该音频文件，请尝试标准 WAV、MP3、OGG 或 M4A。',
    thresholdLabel: '静音阈值 (dBFS)',
    minSilenceLabel: '最短静音时长（秒）',
    paddingLabel: '片段前后缓冲（秒）',
    statOriginal: '原始总时长',
    statTrimmed: '剪除后时长',
    statSaved: '节省静音时长',
    statSegments: '保留语音段',
    playOriginal: '试听原声',
    playTrimmed: '试听去静音版',
    stopAudio: '停止播放',
    exportWav: '导出紧凑 16-bit WAV',
    copyAudacity: '复制 Audacity 标签',
    legendSpeech: '保留人声段',
    legendSilence: '剪除静音段',
    colIndex: '#',
    colStart: '起点',
    colEnd: '终点',
    colDuration: '时长',
    colType: '状态',
    typeSpeech: '保留',
    typeSilence: '剪除',
  },
  ja: {
    deckEyebrow: '自動無音カット',
    presetLabel: 'ゲート感度',
    presetGentle: 'ゆるめ (-42 dB)',
    presetBalanced: '標準 (-34 dB)',
    presetTight: 'タイト (-26 dB)',
    changeFile: '音声を変更',
    clearFile: 'クリア',
    eyebrowControls: '無音検出＆波形プレビュー',
    titleControls: 'しきい値・余白パディング・自動カット',
    eyebrowSegments: '検出された音声・無音区間',
    titleSegments: 'セグメント一覧＆Audacity ラベル出力',
    loadDemo: 'デモ音声を生成',
    decodeErr: '音声をデコードできませんでした。WAV / MP3 / OGG / M4A をお試しください。',
    thresholdLabel: '無音しきい値 (dBFS)',
    minSilenceLabel: '最小無音時間（秒）',
    paddingLabel: '前後パディング（秒）',
    statOriginal: '元の長さ',
    statTrimmed: 'カット後',
    statSaved: '削減した無音',
    statSegments: '保持クリップ',
    playOriginal: '元の音声を再生',
    playTrimmed: 'カット後を再生',
    stopAudio: '停止',
    exportWav: 'カット済み WAV 保存',
    copyAudacity: 'Audacity ラベルコピー',
    legendSpeech: '保持区間',
    legendSilence: '削除する無音',
    colIndex: '#',
    colStart: '開始',
    colEnd: '終了',
    colDuration: '長さ',
    colType: '判定',
    typeSpeech: '保持',
    typeSilence: '削除',
  },
}

function encodeWavFromSegments(buffer: AudioBuffer, keptSegments: AudioSegment[]): Blob {
  const numCh = buffer.numberOfChannels
  const sr = buffer.sampleRate
  const ranges = keptSegments.map((seg) => ({
    start: Math.max(0, Math.floor(seg.startSec * sr)),
    end: Math.min(buffer.length, Math.ceil(seg.endSec * sr)),
  }))
  const totalSamples = ranges.reduce((sum, r) => sum + Math.max(0, r.end - r.start), 0)
  const dataBytes = totalSamples * numCh * 2
  const wav = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(wav)

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numCh, true)
  view.setUint32(24, sr, true)
  view.setUint32(28, sr * numCh * 2, true)
  view.setUint16(32, numCh * 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataBytes, true)

  const channelData = Array.from({ length: numCh }, (_, ch) => buffer.getChannelData(ch))
  let offset = 44
  for (const r of ranges) {
    for (let i = r.start; i < r.end; i++) {
      for (let ch = 0; ch < numCh; ch++) {
        const s = Math.max(-1, Math.min(1, channelData[ch][i]))
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
        offset += 2
      }
    }
  }
  return new Blob([wav], { type: 'audio/wav' })
}

function buildDemoBuffer(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate
  const duration = 6.0
  const buf = ctx.createBuffer(1, Math.floor(sr * duration), sr)
  const ch = buf.getChannelData(0)
  // 3 spoken-like bursts separated by clean silences
  const bursts: Array<[number, number, number]> = [
    [0.4, 1.5, 220],
    [2.6, 3.8, 293.66],
    [4.8, 5.6, 329.63],
  ]
  for (let i = 0; i < ch.length; i++) {
    const t = i / sr
    let val = (Math.random() - 0.5) * 0.002 // -54 dB room floor
    for (const [s, e, baseFreq] of bursts) {
      if (t >= s && t <= e) {
        const env = Math.sin(((t - s) / (e - s)) * Math.PI)
        val +=
          env *
          0.32 *
          (0.6 * Math.sin(2 * Math.PI * baseFreq * t) +
            0.3 * Math.sin(2 * Math.PI * baseFreq * 2 * t))
      }
    }
    ch[i] = val
  }
  return buf
}

export function AudioSilenceRemoverTool() {
  const t = useLocalizedCopy(COPY)
  const [fileName, setFileName] = useState('')
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null)
  const [error, setError] = useState('')
  const [thresholdDb, setThresholdDb] = useState(-34)
  const [minSilenceSec, setMinSilenceSec] = useState(0.45)
  const [paddingSec, setPaddingSec] = useState(0.08)
  const [playingMode, setPlayingMode] = useState<'none' | 'orig' | 'trimmed'>('none')

  const playCtxRef = useRef<AudioContext | null>(null)
  const srcNodeRef = useRef<AudioBufferSourceNode | null>(null)

  const stopPlayback = useCallback(() => {
    const prev = srcNodeRef.current
    if (prev) {
      prev.onended = null
      try {
        prev.stop()
      } catch {
        // ignore
      }
      srcNodeRef.current = null
    }
    setPlayingMode('none')
  }, [])

  useEffect(() => stopPlayback, [stopPlayback])

  const loadDemo = useCallback(() => {
    stopPlayback()
    setError('')
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    setBuffer(buildDemoBuffer(ctx))
    setFileName('demo-voiceover-6s.wav')
    void ctx.close()
  }, [stopPlayback])

  const handleFile = useCallback(
    async (file: File) => {
      stopPlayback()
      setError('')
      try {
        const ab = await file.arrayBuffer()
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        const ctx = new AudioCtx()
        const decoded = await ctx.decodeAudioData(ab.slice(0))
        setBuffer(decoded)
        setFileName(file.name)
        await ctx.close()
      } catch {
        setError(t.decodeErr)
      }
    },
    [stopPlayback, t.decodeErr],
  )

  const analysis = useMemo(() => {
    if (!buffer) return null
    const sr = buffer.sampleRate
    const len = buffer.length
    const ch0 = buffer.getChannelData(0)
    const chCount = buffer.numberOfChannels

    // Waveform summary (180 bars)
    const bars = 180
    const block = Math.max(1, Math.floor(len / bars))
    const waveform: number[] = []
    for (let b = 0; b < bars; b++) {
      const start = b * block
      const end = Math.min(len, start + block)
      let peak = 0
      for (let i = start; i < end; i++) {
        const a = Math.abs(ch0[i])
        if (a > peak) peak = a
      }
      waveform.push(peak)
    }

    // ~20ms RMS windows
    const winSamples = Math.max(64, Math.floor(sr * 0.02))
    const winSec = winSamples / sr
    const winCount = Math.ceil(len / winSamples)
    const isSilentWin = new Uint8Array(winCount)
    const thresholdLin = Math.pow(10, thresholdDb / 20)

    for (let w = 0; w < winCount; w++) {
      const start = w * winSamples
      const end = Math.min(len, start + winSamples)
      let sumSq = 0
      for (let i = start; i < end; i++) {
        let s = ch0[i]
        if (chCount > 1) s = (s + buffer.getChannelData(1)[i]) * 0.5
        sumSq += s * s
      }
      const rms = Math.sqrt(sumSq / Math.max(1, end - start))
      isSilentWin[w] = rms < thresholdLin ? 1 : 0
    }

    // Extract silent runs longer than minSilenceSec
    const minSilentWins = Math.max(1, Math.round(minSilenceSec / winSec))
    const padWins = Math.max(0, Math.round(paddingSec / winSec))
    const keepMask = new Uint8Array(winCount)
    keepMask.fill(1)

    let runStart = -1
    for (let w = 0; w <= winCount; w++) {
      const silent = w < winCount && isSilentWin[w] === 1
      if (silent && runStart === -1) {
        runStart = w
      } else if (!silent && runStart !== -1) {
        const runLen = w - runStart
        if (runLen >= minSilentWins) {
          const cutFrom = runStart === 0 ? 0 : Math.min(w, runStart + padWins)
          const cutTo = w === winCount ? winCount : Math.max(cutFrom, w - padWins)
          for (let k = cutFrom; k < cutTo; k++) keepMask[k] = 0
        }
        runStart = -1
      }
    }

    // Build contiguous segments
    const segments: AudioSegment[] = []
    if (winCount > 0) {
      let segStart = 0
      let curKept = keepMask[0] === 1
      for (let w = 1; w <= winCount; w++) {
        const nextKept = w < winCount ? keepMask[w] === 1 : !curKept
        if (nextKept !== curKept) {
          const startSec = Math.min(buffer.duration, segStart * winSec)
          const endSec = Math.min(buffer.duration, w * winSec)
          if (endSec > startSec) {
            segments.push({
              startSec,
              endSec,
              kept: curKept,
            })
          }
          segStart = w
          curKept = nextKept
        }
      }
    }

    const keptSegments = segments.filter((s) => s.kept)
    const trimmedSec = keptSegments.reduce((s, seg) => s + (seg.endSec - seg.startSec), 0)
    const savedSec = Math.max(0, buffer.duration - trimmedSec)

    return {
      waveform,
      segments,
      keptSegments,
      originalSec: buffer.duration,
      trimmedSec,
      savedSec,
      savedPct: buffer.duration > 0 ? (savedSec / buffer.duration) * 100 : 0,
    }
  }, [buffer, thresholdDb, minSilenceSec, paddingSec])

  const playPreview = (mode: 'orig' | 'trimmed') => {
    if (!buffer || !analysis) return
    if (playingMode === mode) {
      stopPlayback()
      return
    }
    stopPlayback()
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!playCtxRef.current) playCtxRef.current = new AudioCtx()
    const ctx = playCtxRef.current
    if (ctx.state === 'suspended') void ctx.resume()

    let playBuf = buffer
    if (mode === 'trimmed') {
      const sr = buffer.sampleRate
      const ranges = analysis.keptSegments.map((s) => ({
        start: Math.max(0, Math.floor(s.startSec * sr)),
        end: Math.min(buffer.length, Math.ceil(s.endSec * sr)),
      }))
      const total = ranges.reduce((acc, r) => acc + Math.max(0, r.end - r.start), 0)
      if (total <= 0) return
      playBuf = ctx.createBuffer(buffer.numberOfChannels, total, sr)
      for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        const srcData = buffer.getChannelData(ch)
        const dstData = playBuf.getChannelData(ch)
        let writePos = 0
        for (const r of ranges) {
          const count = Math.max(0, r.end - r.start)
          if (count === 0) continue
          dstData.set(srcData.subarray(r.start, r.start + count), writePos)
          writePos += count
        }
      }
    }

    const node = ctx.createBufferSource()
    node.buffer = playBuf
    node.connect(ctx.destination)
    node.onended = () => {
      if (srcNodeRef.current === node) {
        srcNodeRef.current = null
        setPlayingMode('none')
      }
    }
    node.start()
    srcNodeRef.current = node
    setPlayingMode(mode)
  }

  const downloadTrimmedWav = () => {
    if (!buffer || !analysis || analysis.keptSegments.length === 0) return
    const blob = encodeWavFromSegments(buffer, analysis.keptSegments)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const base = fileName.replace(/\.[^.]+$/, '') || 'audio'
    a.href = url
    a.download = `${base}-trimmed.wav`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1800)
  }

  const audacityLabels = useMemo(() => {
    if (!analysis) return ''
    return analysis.segments
      .map(
        (s, i) =>
          `${s.startSec.toFixed(3)}\t${s.endSec.toFixed(3)}\t${s.kept ? `speech_${i + 1}` : `silence_${i + 1}`}`,
      )
      .join('\n')
  }, [analysis])

  const stage = useAudioStageInput({
    onFiles: (files) => {
      if (files[0]) void handleFile(files[0])
    },
    hasAudio: Boolean(buffer),
  })

  const clearAudio = () => {
    stopPlayback()
    setBuffer(null)
    setFileName('')
    setError('')
  }

  const thresholdRatio = Math.max(0.05, Math.min(0.95, (thresholdDb + 60) / 50))
  const activeError = error || stage.fileError

  return (
    <div className="relative flex flex-1 flex-col gap-4" {...stage.rootDragProps}>
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="audio/*,video/webm,video/mp4"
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

      {/* STATE 1: EMPTY — 3-Column Silence Gate Deck */}
      {!buffer && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Silence Gate Monitor */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Scissors className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {t.deckEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] uppercase tabular-nums">
                  {thresholdDb} dBFS
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex w-full items-center justify-between pt-mono text-[10px] text-white/55">
                  <span>GAP ≥ {minSilenceSec.toFixed(2)}s</span>
                  <span>PAD {paddingSec.toFixed(2)}s</span>
                </div>

                <div className="relative flex h-20 w-full items-center justify-between gap-1 px-1">
                  {/* Threshold gate line */}
                  <span
                    className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-400/75"
                    style={{ bottom: `${Math.round(thresholdRatio * 75 + 10)}%` }}
                  />
                  {DECK_SILENCE_BARS.map((amp, i) => {
                    const isKept = amp > thresholdRatio * 0.45
                    return (
                      <span
                        key={i}
                        className="w-1.5 rounded-full transition-colors"
                        style={{
                          height: `${Math.round(amp * 100)}%`,
                          backgroundColor: isKept ? '#22c55e' : 'rgba(239,68,68,0.55)',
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
                <span>RMS GATE · AUDACITY LABELS · WAV</span>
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
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase tabular-nums">
                {thresholdDb} dB
              </span>
            </div>

            {/* RIGHT CARD — Silence Gate Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={t.presetLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {SILENCE_PRESETS.map((p) => {
                    const active =
                      thresholdDb === p.thresholdDb &&
                      Math.abs(minSilenceSec - p.minSilenceSec) < 0.01
                    const label =
                      p.id === 'gentle'
                        ? t.presetGentle
                        : p.id === 'balanced'
                          ? t.presetBalanced
                          : t.presetTight
                    return (
                      <ToolButton
                        key={p.id}
                        size="sm"
                        variant={active ? 'primary' : 'secondary'}
                        onClick={() => {
                          setThresholdDb(p.thresholdDb)
                          setMinSilenceSec(p.minSilenceSec)
                          setPaddingSec(p.paddingSec)
                        }}
                      >
                        {label}
                      </ToolButton>
                    )
                  })}
                </div>
              </ToolField>

              <ToolField label={`${t.thresholdLabel}: ${thresholdDb} dB`}>
                <input
                  type="range"
                  min={-60}
                  max={-10}
                  step={1}
                  value={thresholdDb}
                  onChange={(e) => setThresholdDb(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <div className="grid grid-cols-2 gap-3">
                <ToolField label={`${t.minSilenceLabel}: ${minSilenceSec.toFixed(2)}s`}>
                  <input
                    type="range"
                    min={0.1}
                    max={2.5}
                    step={0.05}
                    value={minSilenceSec}
                    onChange={(e) => setMinSilenceSec(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <ToolField label={`${t.paddingLabel}: ${paddingSec.toFixed(2)}s`}>
                  <input
                    type="range"
                    min={0}
                    max={0.4}
                    step={0.02}
                    value={paddingSec}
                    onChange={(e) => setPaddingSec(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>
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
              <span>{t.loadDemo}</span>
            </ToolButton>
          </div>

          {activeError && (
            <div className="text-center text-xs font-medium text-[var(--pt-danger)]">
              {activeError}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded Silence Remover */}
      {analysis && (
        <>
          <ToolPanel>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="accent">{fileName}</ToolBadge>
                <ToolBadge tone="success">-{analysis.savedPct.toFixed(1)}%</ToolBadge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="secondary" size="sm" onClick={stage.openFilePicker}>
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t.changeFile}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={loadDemo}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t.loadDemo}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={clearAudio}>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.clearFile}</span>
                </ToolButton>
              </div>
            </div>
            {activeError && <p className="mt-2 text-xs text-[var(--pt-danger)]">{activeError}</p>}
          </ToolPanel>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label={t.statOriginal} value={`${analysis.originalSec.toFixed(2)}s`} sub={fileName} />
            <StatTile label={t.statTrimmed} value={`${analysis.trimmedSec.toFixed(2)}s`} />
            <StatTile
              label={t.statSaved}
              value={`${analysis.savedSec.toFixed(2)}s`}
              sub={`-${analysis.savedPct.toFixed(1)}%`}
            />
            <StatTile label={t.statSegments} value={analysis.keptSegments.length} />
          </div>

          <ToolPanel
            eyebrow={t.eyebrowControls}
            title={t.titleControls}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton
                  variant={playingMode === 'orig' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => playPreview('orig')}
                >
                  {playingMode === 'orig' ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{playingMode === 'orig' ? t.stopAudio : t.playOriginal}</span>
                </ToolButton>
                <ToolButton
                  variant={playingMode === 'trimmed' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => playPreview('trimmed')}
                >
                  {playingMode === 'trimmed' ? <Square className="h-3.5 w-3.5" /> : <Scissors className="h-3.5 w-3.5" />}
                  <span>{playingMode === 'trimmed' ? t.stopAudio : t.playTrimmed}</span>
                </ToolButton>
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={downloadTrimmedWav}
                  disabled={analysis.keptSegments.length === 0}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.exportWav}</span>
                </ToolButton>
              </div>
            }
          >
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <ToolField label={`${t.thresholdLabel}: ${thresholdDb} dB`}>
                  <ToolInput
                    type="range"
                    min={-60}
                    max={-10}
                    step={1}
                    value={thresholdDb}
                    onChange={(e) => setThresholdDb(Number(e.target.value))}
                  />
                </ToolField>

                <ToolField label={`${t.minSilenceLabel}: ${minSilenceSec.toFixed(2)}s`}>
                  <ToolInput
                    type="range"
                    min={0.1}
                    max={2.5}
                    step={0.05}
                    value={minSilenceSec}
                    onChange={(e) => setMinSilenceSec(Number(e.target.value))}
                  />
                </ToolField>

                <ToolField label={`${t.paddingLabel}: ${paddingSec.toFixed(2)}s`}>
                  <ToolInput
                    type="range"
                    min={0}
                    max={0.4}
                    step={0.02}
                    value={paddingSec}
                    onChange={(e) => setPaddingSec(Number(e.target.value))}
                  />
                </ToolField>
              </div>

              {/* Waveform with kept/cut highlight regions */}
              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="mb-2 flex items-center gap-4 text-xs text-[var(--pt-ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--pt-success)] opacity-60" />
                    {t.legendSpeech}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--pt-danger)] opacity-50" />
                    {t.legendSilence}
                  </span>
                </div>
                <svg viewBox="0 0 720 120" className="h-28 w-full">
                  {analysis.segments.map((seg, idx) => {
                    const x = (seg.startSec / Math.max(0.01, analysis.originalSec)) * 720
                    const w = ((seg.endSec - seg.startSec) / Math.max(0.01, analysis.originalSec)) * 720
                    return (
                      <rect
                        key={`seg-${idx}`}
                        x={x}
                        y={0}
                        width={Math.max(1, w)}
                        height={120}
                        fill={seg.kept ? 'var(--pt-success)' : 'var(--pt-danger)'}
                        fillOpacity={seg.kept ? 0.14 : 0.22}
                      />
                    )
                  })}
                  {analysis.waveform.map((amp, idx) => {
                    const h = Math.max(3, amp * 100)
                    const x = (idx / analysis.waveform.length) * 720
                    return (
                      <rect
                        key={`bar-${idx}`}
                        x={x}
                        y={60 - h / 2}
                        width={2.6}
                        height={h}
                        rx={1}
                        fill="var(--pt-ink)"
                        fillOpacity={0.82}
                      />
                    )
                  })}
                </svg>
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            eyebrow={t.eyebrowSegments}
            title={t.titleSegments}
            actions={<CopyButton value={audacityLabels} label={t.copyAudacity} />}
          >
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                    <th className="py-2 pr-3 font-semibold">{t.colIndex}</th>
                    <th className="py-2 pr-3 font-semibold">{t.colStart}</th>
                    <th className="py-2 pr-3 font-semibold">{t.colEnd}</th>
                    <th className="py-2 pr-3 font-semibold">{t.colDuration}</th>
                    <th className="py-2 font-semibold">{t.colType}</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.segments.map((seg, i) => (
                    <tr key={`${seg.startSec}-${i}`} className="border-b border-[var(--pt-border-subtle)] pt-mono">
                      <td className="py-1.5 pr-3 text-[var(--pt-ink-muted)]">{i + 1}</td>
                      <td className="py-1.5 pr-3 text-[var(--pt-ink)]">{seg.startSec.toFixed(2)}s</td>
                      <td className="py-1.5 pr-3 text-[var(--pt-ink)]">{seg.endSec.toFixed(2)}s</td>
                      <td className="py-1.5 pr-3 text-[var(--pt-ink-soft)]">
                        {(seg.endSec - seg.startSec).toFixed(2)}s
                      </td>
                      <td className="py-1.5">
                        <ToolBadge tone={seg.kept ? 'success' : 'danger'}>
                          {seg.kept ? t.typeSpeech : t.typeSilence}
                        </ToolBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
