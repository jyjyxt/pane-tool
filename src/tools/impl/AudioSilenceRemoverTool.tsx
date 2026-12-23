import {
  Download,
  Play,
  Scissors,
  Sparkles,
  Square,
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

interface AudioSegment {
  startSec: number
  endSec: number
  kept: boolean
}

const COPY: Record<
  LocaleId,
  {
    eyebrowSource: string
    titleSource: string
    eyebrowControls: string
    titleControls: string
    eyebrowSegments: string
    titleSegments: string
    dropTitle: string
    dropSub: string
    chooseFile: string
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
    eyebrowSource: 'Local Audio Input',
    titleSource: 'Drop Podcast, Voiceover, or Recording',
    eyebrowControls: 'Silence Detection & Waveform',
    titleControls: 'Threshold, Padding & Auto-Cut Preview',
    eyebrowSegments: 'Detected Speech & Silence Regions',
    titleSegments: 'Segment Cue List & Audacity Labels',
    dropTitle: 'Drop MP3, WAV, OGG, M4A, or WebM here',
    dropSub: '100% browser-local Web Audio silence detection & WAV export — zero uploads',
    chooseFile: 'Select Audio File',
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
    eyebrowSource: '本地音频输入',
    titleSource: '拖入播客、口播或会议录音文件',
    eyebrowControls: '静音检测与波形预览',
    titleControls: '分贝阈值、留白缓冲与自动剪除',
    eyebrowSegments: '检测到的语音与静音片段',
    titleSegments: '分段时间戳与 Audacity 标签导出',
    dropTitle: '将 MP3 / WAV / OGG / M4A / WebM 拖放到此处',
    dropSub: '纯浏览器 Web Audio 本地能量分析与无损 WAV 拼接导出，文件绝不上传',
    chooseFile: '选择音频文件',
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
    eyebrowSource: 'ローカル音声入力',
    titleSource: 'ポッドキャスト・ナレーション・録音をドロップ',
    eyebrowControls: '無音検出＆波形プレビュー',
    titleControls: 'しきい値・余白パディング・自動カット',
    eyebrowSegments: '検出された音声・無音区間',
    titleSegments: 'セグメント一覧＆Audacity ラベル出力',
    dropTitle: 'MP3 / WAV / OGG / M4A / WebM をここにドロップ',
    dropSub: 'ブラウザ完結の無音検出＆16-bit WAV 書き出し — サーバー送信なし',
    chooseFile: '音声ファイルを選択',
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

  const fileInputRef = useRef<HTMLInputElement | null>(null)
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
    a.click()
    URL.revokeObjectURL(url)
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

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={t.eyebrowSource}
        title={t.titleSource}
        actions={
          <ToolButton variant="ghost" size="sm" onClick={loadDemo}>
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t.loadDemo}</span>
          </ToolButton>
        }
      >
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files[0]
            if (f) void handleFile(f)
          }}
          className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center"
        >
          <Upload className="h-6 w-6 text-[var(--pt-accent)]" />
          <div className="text-sm font-semibold text-[var(--pt-ink)]">{t.dropTitle}</div>
          <div className="text-xs text-[var(--pt-ink-muted)]">{t.dropSub}</div>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,video/webm,video/mp4"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void handleFile(f)
            }}
          />
          <ToolButton
            variant="primary"
            size="sm"
            className="mt-1"
            onClick={() => fileInputRef.current?.click()}
          >
            {t.chooseFile}
          </ToolButton>
          {error && <p className="mt-1 text-xs text-[var(--pt-danger)]">{error}</p>}
        </div>
      </ToolPanel>

      {analysis && (
        <>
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
