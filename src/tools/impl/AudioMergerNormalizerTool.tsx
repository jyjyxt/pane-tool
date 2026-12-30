import {
  ArrowDown,
  ArrowUp,
  Download,
  Music,
  Pause,
  Play,
  Plus,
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
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useAudioStageInput } from '#/tools/audio/useAudioStageInput'

interface AudioClip {
  id: string
  name: string
  buffer: AudioBuffer
  gainDb: number
  trimStart: number
  trimEnd: number
  peakDb: number
  lufs: number
}

type LoudnessTarget = 'none' | '-14' | '-16' | '-18' | '-23' | 'peak-1'
type OutputChannels = 'stereo' | 'mono'
type BitDepth = '16' | '24'

function formatDuration(sec: number): string {
  const safe = Math.max(0, sec)
  const m = Math.floor(safe / 60)
  const s = safe - m * 60
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function dbToLinear(db: number): number {
  return 10 ** (db / 20)
}

function linearToDb(lin: number): number {
  if (lin <= 1e-7) return -120
  return 20 * Math.log10(lin)
}

/**
 * Computes ITU-R BS.1770-4 integrated loudness (LUFS) via two-stage K-weighting
 * (Stage 1 high-shelf +4 dB at 1681.97 Hz + Stage 2 RLB high-pass at 38.14 Hz)
 * and absolute (-70 LUFS) + relative (-10 LU) gating.
 */
function measureBufferLoudness(buffer: AudioBuffer): { lufs: number; peakDb: number } {
  const chCount = buffer.numberOfChannels
  const sr = buffer.sampleRate
  const len = buffer.length
  if (len === 0 || sr <= 0) return { lufs: -70, peakDb: -120 }

  let peak = 0
  // Stage 1: ITU-R BS.1770-4 high-shelf pre-filter (bilinear transform for any sample rate)
  const f0Shelf = Math.min(sr * 0.49, 1681.974450955533)
  const gShelf = 3.999843853973347
  const qShelf = 0.7071752369554196
  const kShelf = Math.tan((Math.PI * f0Shelf) / sr)
  const vh = 10 ** (gShelf / 20)
  const vb = vh ** 0.4996667741545416
  const a0Shelf = 1 + kShelf / qShelf + kShelf * kShelf
  const s1b0 = (vh + (vb * kShelf) / qShelf + kShelf * kShelf) / a0Shelf
  const s1b1 = (2 * (kShelf * kShelf - vh)) / a0Shelf
  const s1b2 = (vh - (vb * kShelf) / qShelf + kShelf * kShelf) / a0Shelf
  const s1a1 = (2 * (kShelf * kShelf - 1)) / a0Shelf
  const s1a2 = (1 - kShelf / qShelf + kShelf * kShelf) / a0Shelf

  // Stage 2: ITU-R BS.1770-4 RLB high-pass filter
  const f0Hp = Math.min(sr * 0.49, 38.13547087602444)
  const qHp = 0.5003270373238773
  const kHp = Math.tan((Math.PI * f0Hp) / sr)
  const a0Hp = 1 + kHp / qHp + kHp * kHp
  const s2a1 = (2 * (kHp * kHp - 1)) / a0Hp
  const s2a2 = (1 - kHp / qHp + kHp * kHp) / a0Hp

  const blockSize = Math.max(1, Math.floor(sr * 0.4))
  const hopSize = Math.max(1, Math.floor(sr * 0.1))
  const blockCount = Math.max(1, Math.floor((len - blockSize) / hopSize) + 1)
  const blockPowers = new Float64Array(blockCount)

  for (let ch = 0; ch < chCount; ch++) {
    const src = buffer.getChannelData(ch)
    const filtered = new Float32Array(len)
    let s1x1 = 0
    let s1x2 = 0
    let s1y1 = 0
    let s1y2 = 0
    let s2x1 = 0
    let s2x2 = 0
    let s2y1 = 0
    let s2y2 = 0
    for (let i = 0; i < len; i++) {
      const raw = src[i]
      const x = Number.isFinite(raw) ? raw : 0
      const abs = Math.abs(x)
      if (abs > peak) peak = abs

      const y1 = s1b0 * x + s1b1 * s1x1 + s1b2 * s1x2 - s1a1 * s1y1 - s1a2 * s1y2
      s1x2 = s1x1
      s1x1 = x
      s1y2 = s1y1
      s1y1 = y1

      const y2 = y1 - 2 * s2x1 + s2x2 - s2a1 * s2y1 - s2a2 * s2y2
      s2x2 = s2x1
      s2x1 = y1
      s2y2 = s2y1
      s2y1 = y2

      filtered[i] = y2
    }

    const chWeight = ch < 3 ? 1 : 1.41
    for (let b = 0; b < blockCount; b++) {
      const start = b * hopSize
      const end = Math.min(len, start + blockSize)
      let sumSq = 0
      for (let i = start; i < end; i++) {
        const v = filtered[i]
        sumSq += v * v
      }
      blockPowers[b] += chWeight * (sumSq / Math.max(1, end - start))
    }
  }

  // Absolute gate at -70 LUFS
  const absThreshold = 10 ** ((-70 + 0.691) / 10)
  let sumAbs = 0
  let cntAbs = 0
  for (let b = 0; b < blockCount; b++) {
    if (blockPowers[b] > absThreshold) {
      sumAbs += blockPowers[b]
      cntAbs++
    }
  }
  if (cntAbs === 0) return { lufs: -70, peakDb: linearToDb(peak) }

  // Relative gate at -10 LU below ungated mean
  const relThreshold = (sumAbs / cntAbs) * 0.1
  let sumRel = 0
  let cntRel = 0
  for (let b = 0; b < blockCount; b++) {
    if (blockPowers[b] > absThreshold && blockPowers[b] > relThreshold) {
      sumRel += blockPowers[b]
      cntRel++
    }
  }
  const meanPower = cntRel > 0 ? sumRel / cntRel : sumAbs / cntAbs
  const lufs = -0.691 + 10 * Math.log10(Math.max(1e-12, meanPower))
  return {
    lufs: Math.max(-70, Math.min(0, lufs)),
    peakDb: linearToDb(peak),
  }
}

/** Resample an AudioBuffer slice to target sample rate using linear interpolation. */
function extractSliceResampled(
  buffer: AudioBuffer,
  trimStart: number,
  trimEnd: number,
  targetRate: number,
  targetChannels: number,
  gainLinear: number,
): Float32Array[] {
  const srcRate = buffer.sampleRate
  const sIdx = Math.max(0, Math.min(buffer.length, Math.floor(trimStart * srcRate)))
  const eIdx = Math.max(sIdx + 1, Math.min(buffer.length, Math.floor(trimEnd * srcRate)))
  const srcFrames = eIdx - sIdx
  const outFrames = Math.max(1, Math.round((srcFrames / srcRate) * targetRate))

  const out: Float32Array[] = Array.from({ length: targetChannels }, () => new Float32Array(outFrames))
  const ratio = srcFrames / outFrames

  for (let ch = 0; ch < targetChannels; ch++) {
    const dest = out[ch]
    if (targetChannels === 1 && buffer.numberOfChannels > 1) {
      const ch0 = buffer.getChannelData(0)
      const ch1 = buffer.getChannelData(1)
      for (let i = 0; i < outFrames; i++) {
        const pos = sIdx + i * ratio
        const idx = Math.floor(pos)
        const frac = pos - idx
        const nextIdx = Math.min(buffer.length - 1, idx + 1)
        const v0 = ch0[idx] + (ch0[nextIdx] - ch0[idx]) * frac
        const v1 = ch1[idx] + (ch1[nextIdx] - ch1[idx]) * frac
        dest[i] = 0.5 * (v0 + v1) * gainLinear
      }
    } else {
      const srcCh = buffer.getChannelData(Math.min(ch, buffer.numberOfChannels - 1))
      for (let i = 0; i < outFrames; i++) {
        const pos = sIdx + i * ratio
        const idx = Math.floor(pos)
        const frac = pos - idx
        const nextIdx = Math.min(buffer.length - 1, idx + 1)
        dest[i] = (srcCh[idx] + (srcCh[nextIdx] - srcCh[idx]) * frac) * gainLinear
      }
    }
  }
  return out
}

function renderMergedAudio(
  clips: readonly AudioClip[],
  opts: {
    sampleRate: number
    channels: number
    crossfadeSec: number
    gapSec: number
    fadeInSec: number
    fadeOutSec: number
    loudnessTarget: LoudnessTarget
    truePeakLimiter: boolean
  },
): {
  channelData: Float32Array[]
  sampleRate: number
  durationSec: number
  measuredBefore: { lufs: number; peakDb: number }
  measuredAfter: { lufs: number; peakDb: number }
  appliedGainDb: number
  clipBoundaries: number[]
} | null {
  if (clips.length === 0) return null
  const sr = opts.sampleRate
  const chCount = opts.channels

  const slices = clips.map((clip) =>
    extractSliceResampled(
      clip.buffer,
      clip.trimStart,
      clip.trimEnd,
      sr,
      chCount,
      dbToLinear(clip.gainDb),
    ),
  )

  const gapFrames = Math.max(0, Math.round(opts.gapSec * sr))
  const requestedXfade = gapFrames > 0 ? 0 : Math.max(0, Math.round(opts.crossfadeSec * sr))

  // Compute start offsets for each clip
  const starts: number[] = [0]
  let cursor = slices[0][0].length
  for (let i = 1; i < slices.length; i++) {
    const prevLen = slices[i - 1][0].length
    const curLen = slices[i][0].length
    const xfade = Math.min(requestedXfade, Math.floor(prevLen * 0.45), Math.floor(curLen * 0.45))
    const startPos = cursor + gapFrames - xfade
    starts.push(startPos)
    cursor = startPos + curLen
  }

  const totalFrames = Math.max(1, cursor)
  const outChannels: Float32Array[] = Array.from(
    { length: chCount },
    () => new Float32Array(totalFrames),
  )

  // Mix with equal-power crossfade curves (cos/sin) where clips overlap
  for (let idx = 0; idx < slices.length; idx++) {
    const slice = slices[idx]
    const len = slice[0].length
    const start = starts[idx]

    const prevOverlap =
      idx > 0 ? Math.max(0, starts[idx - 1] + slices[idx - 1][0].length - start) : 0
    const nextOverlap =
      idx < slices.length - 1 ? Math.max(0, start + len - starts[idx + 1]) : 0

    for (let ch = 0; ch < chCount; ch++) {
      const src = slice[ch]
      const dst = outChannels[ch]
      for (let i = 0; i < len; i++) {
        let env = 1
        if (prevOverlap > 0 && i < prevOverlap) {
          env *= Math.sin(((i + 0.5) / prevOverlap) * (Math.PI / 2))
        }
        if (nextOverlap > 0 && i >= len - nextOverlap) {
          const rem = len - 1 - i
          env *= Math.sin(((rem + 0.5) / nextOverlap) * (Math.PI / 2))
        }
        dst[start + i] += src[i] * env
      }
    }
  }

  // Global Fade In / Fade Out
  const fadeInFrames = Math.min(Math.floor(totalFrames / 2), Math.round(opts.fadeInSec * sr))
  const fadeOutFrames = Math.min(Math.floor(totalFrames / 2), Math.round(opts.fadeOutSec * sr))
  for (let ch = 0; ch < chCount; ch++) {
    const dst = outChannels[ch]
    for (let i = 0; i < fadeInFrames; i++) {
      dst[i] *= i / Math.max(1, fadeInFrames)
    }
    for (let i = 0; i < fadeOutFrames; i++) {
      dst[totalFrames - 1 - i] *= i / Math.max(1, fadeOutFrames)
    }
  }

  const fakeBufferLike = (channelsArr: Float32Array[]): AudioBuffer =>
    ({
      numberOfChannels: channelsArr.length,
      sampleRate: sr,
      length: totalFrames,
      duration: totalFrames / sr,
      getChannelData: (c: number) => channelsArr[c],
    }) as unknown as AudioBuffer

  const measuredBefore = measureBufferLoudness(fakeBufferLike(outChannels))

  // Calculate normalization gain
  let appliedGainDb = 0
  if (opts.loudnessTarget === 'peak-1') {
    if (measuredBefore.peakDb > -100) {
      appliedGainDb = -1 - measuredBefore.peakDb
    }
  } else if (opts.loudnessTarget !== 'none') {
    const targetLufs = Number(opts.loudnessTarget)
    if (measuredBefore.lufs > -69) {
      appliedGainDb = Math.max(-24, Math.min(24, targetLufs - measuredBefore.lufs))
    }
  }

  const gainLin = dbToLinear(appliedGainDb)
  const ceiling = dbToLinear(-1.0) // -1.0 dBTP limiter ceiling
  const kneeStart = dbToLinear(-2.0) // start soft knee 1 dB below ceiling
  const kneeHeadroom = ceiling - kneeStart

  for (let ch = 0; ch < chCount; ch++) {
    const dst = outChannels[ch]
    for (let i = 0; i < totalFrames; i++) {
      let s = dst[i] * gainLin
      if (!Number.isFinite(s)) s = 0
      if (opts.truePeakLimiter) {
        const absS = Math.abs(s)
        if (absS > kneeStart) {
          // Soft-knee tanh limiting starting at -2.0 dBFS and asymptoting strictly to -1.0 dBFS ceiling
          const sign = s < 0 ? -1 : 1
          const excess = (absS - kneeStart) / kneeHeadroom
          s = sign * (kneeStart + kneeHeadroom * Math.tanh(excess))
        }
        dst[i] = Math.max(-ceiling, Math.min(ceiling, s))
      } else {
        dst[i] = Math.max(-1, Math.min(1, s))
      }
    }
  }

  const measuredAfter = measureBufferLoudness(fakeBufferLike(outChannels))

  return {
    channelData: outChannels,
    sampleRate: sr,
    durationSec: totalFrames / sr,
    measuredBefore,
    measuredAfter,
    appliedGainDb,
    clipBoundaries: starts.map((s) => s / sr),
  }
}

function encodePcmWav(
  channels: Float32Array[],
  sampleRate: number,
  bitDepth: BitDepth,
): Blob {
  const numCh = channels.length
  const frames = channels[0].length
  const bytesPerSample = bitDepth === '24' ? 3 : 2
  const dataBytes = frames * numCh * bytesPerSample
  const buffer = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(buffer)

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i))
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, numCh, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * numCh * bytesPerSample, true)
  view.setUint16(32, numCh * bytesPerSample, true)
  view.setUint16(34, bytesPerSample * 8, true)
  writeStr(36, 'data')
  view.setUint32(40, dataBytes, true)

  let offset = 44
  if (bitDepth === '16') {
    for (let i = 0; i < frames; i++) {
      for (let ch = 0; ch < numCh; ch++) {
        const s = Math.max(-1, Math.min(1, channels[ch][i]))
        view.setInt16(offset, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true)
        offset += 2
      }
    }
  } else {
    for (let i = 0; i < frames; i++) {
      for (let ch = 0; ch < numCh; ch++) {
        const s = Math.max(-1, Math.min(1, channels[ch][i]))
        const val = s < 0 ? Math.round(s * 0x800000) : Math.round(s * 0x7fffff)
        view.setUint8(offset, val & 0xff)
        view.setUint8(offset + 1, (val >> 8) & 0xff)
        view.setUint8(offset + 2, (val >> 16) & 0xff)
        offset += 3
      }
    }
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

function synthesizeDemoClips(ctx: AudioContext): AudioClip[] {
  const sr = ctx.sampleRate
  const makeChordClip = (
    id: string,
    name: string,
    freqs: number[],
    durationSec: number,
    amp: number,
  ): AudioClip => {
    const len = Math.floor(sr * durationSec)
    const buf = ctx.createBuffer(2, len, sr)
    const l = buf.getChannelData(0)
    const r = buf.getChannelData(1)
    for (let i = 0; i < len; i++) {
      const t = i / sr
      const env =
        Math.min(1, t / 0.08) *
        Math.min(1, (durationSec - t) / 0.14) *
        (0.75 + 0.25 * Math.sin(2 * Math.PI * 2.2 * t))
      let sampleL = 0
      let sampleR = 0
      for (let fIdx = 0; fIdx < freqs.length; fIdx++) {
        const f = freqs[fIdx]
        sampleL += Math.sin(2 * Math.PI * f * t) / freqs.length
        sampleR += Math.sin(2 * Math.PI * (f * (1 + (fIdx % 2 === 0 ? 0.002 : -0.002))) * t) / freqs.length
      }
      l[i] = sampleL * amp * env
      r[i] = sampleR * amp * env
    }
    const { lufs, peakDb } = measureBufferLoudness(buf)
    return {
      id,
      name,
      buffer: buf,
      gainDb: 0,
      trimStart: 0,
      trimEnd: durationSec,
      peakDb,
      lufs,
    }
  }

  return [
    makeChordClip('demo-1', '01_Intro_Warm_Pad.wav', [261.63, 329.63, 392.0], 2.4, 0.28),
    makeChordClip('demo-2', '02_Voice_Segment_Bright.wav', [329.63, 440.0, 523.25], 2.6, 0.52),
    makeChordClip('demo-3', '03_Outro_Resolve_Chord.wav', [220.0, 261.63, 329.63, 440.0], 2.2, 0.22),
  ]
}

interface CopyBundle {
  deckEyebrow: string
  addFilesBtn: string
  demoBtn: string
  clearAllBtn: string
  clipsBadge: (n: number) => string
  queueTitle: string
  queueEyebrow: string
  gainLabel: string
  trimStartLabel: string
  trimEndLabel: string
  masterTitle: string
  masterEyebrow: string
  crossfadeLabel: string
  gapLabel: string
  fadeInLabel: string
  fadeOutLabel: string
  targetLabel: string
  targets: Record<LoudnessTarget, string>
  targetShort: Record<LoudnessTarget, string>
  limiterLabel: string
  channelsLabel: string
  stereoLabel: string
  monoLabel: string
  bitDepthLabel: string
  previewTitle: string
  previewEyebrow: string
  playBtn: string
  stopBtn: string
  exportBtn: string
  statTotalDur: string
  statBeforeLufs: string
  statAfterLufs: string
  statPeak: string
  gainApplied: string
  decodingMsg: string
  errorMsg: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    deckEyebrow: 'MERGER · LUFS NORMALIZER',
    addFilesBtn: 'Add Audio Files',
    demoBtn: 'Load 3 Demo Clips',
    clearAllBtn: 'Clear Queue',
    clipsBadge: (n) => `${n} clip${n === 1 ? '' : 's'}`,
    queueTitle: 'Clip Sequence & Per-Clip Trim / Gain',
    queueEyebrow: 'REORDER CLIPS · ADJUST GAIN & TRIM POINTS',
    gainLabel: 'Gain (dB)',
    trimStartLabel: 'In (s)',
    trimEndLabel: 'Out (s)',
    masterTitle: 'Crossfade, Loudness Target & WAV Export Settings',
    masterEyebrow: 'EQUAL-POWER CROSSFADE · ITU-R BS.1770 LUFS NORMALIZER',
    crossfadeLabel: 'Crossfade (s)',
    gapLabel: 'Silence Gap (s)',
    fadeInLabel: 'Master Fade In (s)',
    fadeOutLabel: 'Master Fade Out (s)',
    targetLabel: 'Loudness Target',
    targets: {
      none: 'Off (Preserve Original Level)',
      '-14': '-14 LUFS (YouTube / Spotify / Web)',
      '-16': '-16 LUFS (Apple Podcasts / Stereo)',
      '-18': '-18 LUFS (Spoken Word / Voice)',
      '-23': '-23 LUFS (EBU R128 Broadcast)',
      'peak-1': 'Peak Normalize (-1.0 dBFS)',
    },
    targetShort: {
      '-14': '-14 LUFS',
      '-16': '-16 LUFS',
      '-18': '-18 LUFS',
      '-23': '-23 LUFS',
      'peak-1': 'Peak -1 dB',
      none: 'Off (Raw)',
    },
    limiterLabel: 'Soft-Knee True-Peak Limiter (-1.0 dBTP)',
    channelsLabel: 'Channels',
    stereoLabel: 'Stereo (2ch)',
    monoLabel: 'Mono (1ch)',
    bitDepthLabel: 'WAV Bit Depth',
    previewTitle: 'Merged Waveform Preview & Meter',
    previewEyebrow: 'REAL-TIME MIXDOWN · CLICK WAVEFORM TO SEEK',
    playBtn: 'Play Mix',
    stopBtn: 'Stop',
    exportBtn: 'Export Lossless WAV',
    statTotalDur: 'Merged Duration',
    statBeforeLufs: 'Input Loudness',
    statAfterLufs: 'Output Loudness',
    statPeak: 'Output Peak',
    gainApplied: 'Norm Gain',
    decodingMsg: 'Decoding audio files…',
    errorMsg: 'Could not decode one or more files. Please ensure they are valid audio files.',
  },
  'zh-CN': {
    deckEyebrow: '音频合并 · LUFS 响度均衡',
    addFilesBtn: '添加音频文件',
    demoBtn: '加载 3 段示例音频',
    clearAllBtn: '清空列表',
    clipsBadge: (n) => `${n} 段音频`,
    queueTitle: '音频拼接顺序与单段增益 / 裁剪',
    queueEyebrow: '自由调整前后顺序 · 独立调节音量增益与入出点',
    gainLabel: '增益 (dB)',
    trimStartLabel: '起点 (秒)',
    trimEndLabel: '终点 (秒)',
    masterTitle: '交叉淡化、LUFS 响度目标与 WAV 导出参数',
    masterEyebrow: '等功率交叉淡化 · ITU-R BS.1770 响度标准',
    crossfadeLabel: '交叉淡化 (秒)',
    gapLabel: '段间静音间隔 (秒)',
    fadeInLabel: '整体淡入 (秒)',
    fadeOutLabel: '整体淡出 (秒)',
    targetLabel: '目标响度标准',
    targets: {
      none: '关闭（保持原始电平）',
      '-14': '-14 LUFS（B站 / YouTube / Spotify）',
      '-16': '-16 LUFS（苹果播客 / 立体声流媒体）',
      '-18': '-18 LUFS（口播 / 有声书 / 访谈）',
      '-23': '-23 LUFS（EBU R128 广电标准）',
      'peak-1': '峰值归一化（-1.0 dBFS）',
    },
    targetShort: {
      '-14': '-14 LUFS',
      '-16': '-16 LUFS',
      '-18': '-18 LUFS',
      '-23': '-23 LUFS',
      'peak-1': '峰值 -1 dB',
      none: '关闭',
    },
    limiterLabel: '防削波软限幅器 (-1.0 dBTP)',
    channelsLabel: '输出声道',
    stereoLabel: '立体声 (2ch)',
    monoLabel: '单声道 (1ch)',
    bitDepthLabel: 'WAV 位深',
    previewTitle: '合并后波形预览与响度表',
    previewEyebrow: '实时混缩 · 点击波形跳转试听',
    playBtn: '试听成品',
    stopBtn: '停止',
    exportBtn: '导出无损 WAV',
    statTotalDur: '合并总时长',
    statBeforeLufs: '原始响度',
    statAfterLufs: '输出响度',
    statPeak: '输出峰值',
    gainApplied: '增益补偿',
    decodingMsg: '正在解码音频…',
    errorMsg: '部分文件无法解码，请确认是有效的常见音频格式。',
  },
  ja: {
    deckEyebrow: '結合 · LUFS ラウドネス正規化',
    addFilesBtn: '音声を追加',
    demoBtn: 'デモ音源 3 本を読込',
    clearAllBtn: 'すべてクリア',
    clipsBadge: (n) => `${n} クリップ`,
    queueTitle: 'クリップ順序・個別ゲイン＆トリム',
    queueEyebrow: '並び替え・クリップ毎の音量調整と前後カット',
    gainLabel: 'ゲイン (dB)',
    trimStartLabel: '開始 (秒)',
    trimEndLabel: '終了 (秒)',
    masterTitle: 'クロスフェード・LUFS ターゲット＆WAV 出力設定',
    masterEyebrow: 'イコールパワークロスフェード · ITU-R BS.1770 準拠',
    crossfadeLabel: 'クロスフェード (秒)',
    gapLabel: '無音間隔 (秒)',
    fadeInLabel: 'フェードイン (秒)',
    fadeOutLabel: 'フェードアウト (秒)',
    targetLabel: 'ラウドネス目標',
    targets: {
      none: 'オフ（元の音量を維持）',
      '-14': '-14 LUFS（YouTube / Spotify）',
      '-16': '-16 LUFS（Apple Podcast / ステレオ）',
      '-18': '-18 LUFS（ナレーション / 音声配信）',
      '-23': '-23 LUFS（EBU R128 放送基準）',
      'peak-1': 'ピーク正規化 (-1.0 dBFS)',
    },
    targetShort: {
      '-14': '-14 LUFS',
      '-16': '-16 LUFS',
      '-18': '-18 LUFS',
      '-23': '-23 LUFS',
      'peak-1': 'ピーク -1 dB',
      none: 'オフ',
    },
    limiterLabel: 'トゥルーピーク保護リミッター (-1.0 dBTP)',
    channelsLabel: 'チャンネル',
    stereoLabel: 'ステレオ (2ch)',
    monoLabel: 'モノラル (1ch)',
    bitDepthLabel: 'WAV ビット深度',
    previewTitle: '結合後波形プレビュー＆ラウドネスメーター',
    previewEyebrow: 'リアルタイムミックスダウン · 波形クリックでシーク',
    playBtn: '再生',
    stopBtn: '停止',
    exportBtn: '無劣化 WAV を書き出し',
    statTotalDur: '合計時間',
    statBeforeLufs: '入力ラウドネス',
    statAfterLufs: '出力ラウドネス',
    statPeak: '出力ピーク',
    gainApplied: '補正ゲイン',
    decodingMsg: '音声ファイルをデコード中…',
    errorMsg: '一部ファイルのデコードに失敗しました。有効な音声ファイルかご確認ください。',
  },
}

const LOUDNESS_ORDER: LoudnessTarget[] = ['-14', '-16', '-18', '-23', 'peak-1', 'none']

export function AudioMergerNormalizerTool() {
  const copy = useLocalizedCopy(COPY)
  const [clips, setClips] = useState<AudioClip[]>([])
  const [crossfadeSec, setCrossfadeSec] = useState(0.5)
  const [gapSec, setGapSec] = useState(0)
  const [fadeInSec, setFadeInSec] = useState(0.05)
  const [fadeOutSec, setFadeOutSec] = useState(0.15)
  const [loudnessTarget, setLoudnessTarget] = useState<LoudnessTarget>('-14')
  const [truePeakLimiter, setTruePeakLimiter] = useState(true)
  const [outputChannels, setOutputChannels] = useState<OutputChannels>('stereo')
  const [bitDepth, setBitDepth] = useState<BitDepth>('16')

  const [isDecoding, setIsDecoding] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [playheadSec, setPlayheadSec] = useState(0)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null)
  const playStartCtxTimeRef = useRef(0)
  const playOffsetRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext()
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume()
    }
    return audioCtxRef.current
  }, [])

  const stopPlayback = useCallback(() => {
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop()
      } catch {
        // already stopped
      }
      activeSourceRef.current.disconnect()
      activeSourceRef.current = null
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setIsPlaying(false)
  }, [])

  useEffect(() => {
    return () => {
      stopPlayback()
      if (audioCtxRef.current) {
        void audioCtxRef.current.close()
        audioCtxRef.current = null
      }
    }
  }, [stopPlayback])

  const handleFiles = async (files: readonly File[]) => {
    if (files.length === 0) return
    setIsDecoding(true)
    setErrorMsg('')
    stopPlayback()
    const ctx = getAudioCtx()
    const decoded: AudioClip[] = []
    let hadError = false

    for (const file of files) {
      try {
        const arr = await file.arrayBuffer()
        const buf = await ctx.decodeAudioData(arr.slice(0))
        const { lufs, peakDb } = measureBufferLoudness(buf)
        decoded.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          buffer: buf,
          gainDb: 0,
          trimStart: 0,
          trimEnd: buf.duration,
          peakDb,
          lufs,
        })
      } catch {
        hadError = true
      }
    }

    if (decoded.length > 0) {
      setClips((prev) => [...prev, ...decoded])
    }
    if (hadError) setErrorMsg(copy.errorMsg)
    setIsDecoding(false)
  }

  const handleLoadDemo = () => {
    stopPlayback()
    setErrorMsg('')
    const ctx = getAudioCtx()
    setClips(synthesizeDemoClips(ctx))
    setPlayheadSec(0)
  }

  const merged = useMemo(() => {
    if (clips.length === 0) return null
    const targetRate = clips[0].buffer.sampleRate
    return renderMergedAudio(clips, {
      sampleRate: targetRate,
      channels: outputChannels === 'mono' ? 1 : 2,
      crossfadeSec,
      gapSec,
      fadeInSec,
      fadeOutSec,
      loudnessTarget,
      truePeakLimiter,
    })
  }, [
    clips,
    crossfadeSec,
    fadeInSec,
    fadeOutSec,
    gapSec,
    loudnessTarget,
    outputChannels,
    truePeakLimiter,
  ])

  // Draw merged waveform + clip boundaries + playhead
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const w = canvas.clientWidth || 720
    const h = canvas.clientHeight || 150
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const style = getComputedStyle(canvas)
    const accent = style.getPropertyValue('--pt-accent').trim() || '#e11d48'
    const inkMuted = style.getPropertyValue('--pt-ink-muted').trim() || '#71717a'
    const border = style.getPropertyValue('--pt-border').trim() || '#d4d4d8'

    ctx.clearRect(0, 0, w, h)
    // Center line
    ctx.strokeStyle = border
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, h / 2)
    ctx.lineTo(w, h / 2)
    ctx.stroke()

    if (!merged) return

    const data = merged.channelData[0]
    const total = data.length
    const bars = Math.max(60, Math.floor(w / 2))
    const step = Math.max(1, Math.floor(total / bars))
    const midY = h / 2

    ctx.fillStyle = accent
    for (let i = 0; i < bars; i++) {
      const start = i * step
      const end = Math.min(total, start + step)
      let maxVal = 0
      for (let j = start; j < end; j++) {
        const v = Math.abs(data[j])
        if (v > maxVal) maxVal = v
      }
      const barH = Math.max(2, maxVal * (h * 0.88))
      const x = (i / bars) * w
      ctx.globalAlpha = 0.85
      ctx.fillRect(x, midY - barH / 2, Math.max(1, w / bars - 0.6), barH)
    }
    ctx.globalAlpha = 1

    // Clip boundary lines
    ctx.strokeStyle = inkMuted
    ctx.setLineDash([4, 4])
    for (let i = 1; i < merged.clipBoundaries.length; i++) {
      const bx = (merged.clipBoundaries[i] / Math.max(0.01, merged.durationSec)) * w
      ctx.beginPath()
      ctx.moveTo(bx, 0)
      ctx.lineTo(bx, h)
      ctx.stroke()
    }
    ctx.setLineDash([])

    // Playhead
    if (merged.durationSec > 0) {
      const px = Math.max(0, Math.min(w, (playheadSec / merged.durationSec) * w))
      ctx.strokeStyle = '#ef4444'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(px, 0)
      ctx.lineTo(px, h)
      ctx.stroke()
    }
  }, [merged, playheadSec])

  const startPlayback = (offsetSec = playheadSec) => {
    if (!merged) return
    stopPlayback()
    const ctx = getAudioCtx()
    const numCh = merged.channelData.length
    const frames = merged.channelData[0].length
    const audioBuf = ctx.createBuffer(numCh, frames, merged.sampleRate)
    for (let ch = 0; ch < numCh; ch++) {
      audioBuf.copyToChannel(new Float32Array(merged.channelData[ch]), ch)
    }

    const src = ctx.createBufferSource()
    src.buffer = audioBuf
    src.connect(ctx.destination)

    const safeOffset = offsetSec >= merged.durationSec - 0.05 ? 0 : Math.max(0, offsetSec)
    playOffsetRef.current = safeOffset
    playStartCtxTimeRef.current = ctx.currentTime
    activeSourceRef.current = src
    setIsPlaying(true)

    src.onended = () => {
      if (activeSourceRef.current === src) {
        stopPlayback()
        setPlayheadSec(0)
      }
    }

    src.start(0, safeOffset)

    const tick = () => {
      if (!activeSourceRef.current) return
      const elapsed = ctx.currentTime - playStartCtxTimeRef.current
      const cur = Math.min(merged.durationSec, playOffsetRef.current + elapsed)
      setPlayheadSec(cur)
      if (cur < merged.durationSec) {
        rafRef.current = requestAnimationFrame(tick)
      }
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  const handleWaveformClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!merged || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const nextSec = ratio * merged.durationSec
    setPlayheadSec(nextSec)
    if (isPlaying) {
      startPlayback(nextSec)
    }
  }

  const handleExportWav = () => {
    if (!merged) return
    const blob = encodePcmWav(merged.channelData, merged.sampleRate, bitDepth)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `merged-${loudnessTarget === 'none' ? 'raw' : loudnessTarget + 'lufs'}-${bitDepth}bit.wav`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1800)
  }

  const moveClip = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir
    if (nextIdx < 0 || nextIdx >= clips.length) return
    stopPlayback()
    setClips((prev) => {
      const copyArr = [...prev]
      const tmp = copyArr[idx]
      copyArr[idx] = copyArr[nextIdx]
      copyArr[nextIdx] = tmp
      return copyArr
    })
  }

  const updateClip = (id: string, patch: Partial<AudioClip>) => {
    stopPlayback()
    setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }

  const stage = useAudioStageInput({
    onFiles: (files) => void handleFiles(files),
    hasAudio: clips.length > 0,
    multiple: true,
  })

  const estWavBytes = useMemo(() => {
    if (!merged) return 0
    const bps = bitDepth === '24' ? 3 : 2
    return 44 + merged.channelData[0].length * merged.channelData.length * bps
  }, [bitDepth, merged])

  const activeError = errorMsg || stage.fileError

  return (
    <div className="relative flex flex-1 flex-col gap-4" {...stage.rootDragProps}>
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="audio/*,video/*"
        multiple
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Music className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — 3-Column Merger & LUFS Normalizer Deck */}
      {clips.length === 0 && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3 lg:grid">
            {/* LEFT CARD — Multi-Clip Mix & LUFS Monitor */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[10px] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Music className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.deckEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {outputChannels === 'mono' ? '1CH' : '2CH'} · {bitDepth}-BIT WAV
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex w-full items-center justify-between pt-mono text-[10px] text-white/55">
                  <span>XFADE {crossfadeSec.toFixed(1)}s</span>
                  <span>{truePeakLimiter ? 'LIMITER -1 dBTP' : 'NO LIMITER'}</span>
                </div>

                {/* Stylized 3-clip sequence bars */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    <div className="flex h-9 flex-1 items-center justify-center rounded bg-[var(--pt-accent)]/25 border border-[var(--pt-accent)]/60 pt-mono text-[10px] font-bold text-white">
                      CLIP 01
                    </div>
                    <div className="flex h-9 flex-[1.2] items-center justify-center rounded bg-[var(--pt-accent-2)]/25 border border-[var(--pt-accent-2)]/60 pt-mono text-[10px] font-bold text-white">
                      CLIP 02
                    </div>
                    <div className="flex h-9 flex-1 items-center justify-center rounded bg-[var(--pt-accent)]/25 border border-[var(--pt-accent)]/60 pt-mono text-[10px] font-bold text-white">
                      CLIP 03
                    </div>
                  </div>
                  <div className="text-center pt-mono text-xs font-bold text-white tabular-nums">
                    {copy.targetShort[loudnessTarget]}
                  </div>
                </div>

                <div className="text-center pt-mono text-[10px] text-white/60">
                  {stage.stageCopy.dropHint}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span>MULTI-FILE MERGE · ITU-R BS.1770</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {copy.addFilesBtn} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Music className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {copy.targetShort[loudnessTarget]}
              </span>
            </div>

            {/* RIGHT CARD — Loudness & Format Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.targetLabel}>
                <div className="grid grid-cols-3 gap-1.5">
                  {LOUDNESS_ORDER.map((k) => (
                    <ToolButton
                      key={k}
                      size="sm"
                      variant={loudnessTarget === k ? 'primary' : 'secondary'}
                      onClick={() => setLoudnessTarget(k)}
                    >
                      {copy.targetShort[k]}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={`${copy.crossfadeLabel}: ${crossfadeSec.toFixed(2)}s`}>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.05}
                  value={crossfadeSec}
                  onChange={(e) => setCrossfadeSec(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <div className="grid grid-cols-2 gap-2">
                <ToolField label={copy.channelsLabel}>
                  <div className="grid grid-cols-2 gap-1">
                    <ToolButton
                      size="sm"
                      variant={outputChannels === 'stereo' ? 'primary' : 'secondary'}
                      onClick={() => setOutputChannels('stereo')}
                    >
                      2ch
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant={outputChannels === 'mono' ? 'primary' : 'secondary'}
                      onClick={() => setOutputChannels('mono')}
                    >
                      1ch
                    </ToolButton>
                  </div>
                </ToolField>

                <ToolField label={copy.bitDepthLabel}>
                  <div className="grid grid-cols-2 gap-1">
                    <ToolButton
                      size="sm"
                      variant={bitDepth === '16' ? 'primary' : 'secondary'}
                      onClick={() => setBitDepth('16')}
                    >
                      16-bit
                    </ToolButton>
                    <ToolButton
                      size="sm"
                      variant={bitDepth === '24' ? 'primary' : 'secondary'}
                      onClick={() => setBitDepth('24')}
                    >
                      24-bit
                    </ToolButton>
                  </div>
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
              <Music className="h-7 w-7 text-[var(--pt-accent)]" />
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
              disabled={isDecoding}
            >
              <Upload className="h-4 w-4" />
              <span>{isDecoding ? copy.decodingMsg : copy.addFilesBtn}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              onClick={handleLoadDemo}
              disabled={isDecoding}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.demoBtn}</span>
            </ToolButton>
          </div>

          {activeError && (
            <div className="text-center text-xs font-medium text-[var(--pt-danger)]">
              {activeError}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Loaded Multi-Clip Merger & LUFS Normalizer */}
      {clips.length > 0 && (
        <>
          <ToolPanel>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="accent">{copy.clipsBadge(clips.length)}</ToolBadge>
                <ToolBadge tone="neutral">{copy.targetShort[loudnessTarget]}</ToolBadge>
                {isDecoding && <ToolBadge tone="accent2">{copy.decodingMsg}</ToolBadge>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="primary" size="sm" onClick={stage.openFilePicker}>
                  <Upload className="h-3.5 w-3.5" />
                  <span>{copy.addFilesBtn}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={handleLoadDemo}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.demoBtn}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    stopPlayback()
                    setClips([])
                    setPlayheadSec(0)
                    setErrorMsg('')
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.clearAllBtn}</span>
                </ToolButton>
              </div>
            </div>
            {activeError && <p className="mt-2 text-xs text-[var(--pt-danger)]">{activeError}</p>}
          </ToolPanel>

          {merged && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile
                label={copy.statTotalDur}
                value={formatDuration(merged.durationSec)}
                sub={`${merged.sampleRate} Hz · ${formatBytes(estWavBytes)}`}
              />
              <StatTile
                label={copy.statBeforeLufs}
                value={`${merged.measuredBefore.lufs.toFixed(1)} LUFS`}
                sub={`Peak ${merged.measuredBefore.peakDb.toFixed(1)} dBFS`}
              />
              <StatTile
                label={copy.statAfterLufs}
                value={`${merged.measuredAfter.lufs.toFixed(1)} LUFS`}
                sub={`${copy.gainApplied}: ${merged.appliedGainDb >= 0 ? '+' : ''}${merged.appliedGainDb.toFixed(1)} dB`}
              />
              <StatTile
                label={copy.statPeak}
                value={`${merged.measuredAfter.peakDb.toFixed(1)} dBFS`}
                sub={truePeakLimiter ? 'Limiter ON (-1 dBTP)' : 'Limiter OFF'}
              />
            </div>
          )}

          {merged && (
            <ToolPanel
              title={copy.previewTitle}
              eyebrow={copy.previewEyebrow}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={() => (isPlaying ? stopPlayback() : startPlayback(playheadSec))}
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{isPlaying ? copy.stopBtn : copy.playBtn}</span>
                  </ToolButton>
                  <ToolButton variant="secondary" size="sm" onClick={handleExportWav}>
                    <Download className="h-3.5 w-3.5" />
                    <span>{copy.exportBtn}</span>
                  </ToolButton>
                </div>
              }
            >
              <div className="mb-2 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>{formatDuration(playheadSec)}</span>
                <span>{formatDuration(merged.durationSec)}</span>
              </div>
              <canvas
                ref={canvasRef}
                onClick={handleWaveformClick}
                className="h-[150px] w-full cursor-pointer rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
              />
            </ToolPanel>
          )}

          <ToolPanel title={copy.masterTitle} eyebrow={copy.masterEyebrow}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <ToolField label={copy.targetLabel} className="sm:col-span-2">
                <ToolSelect
                  value={loudnessTarget}
                  onChange={(e) => {
                    stopPlayback()
                    setLoudnessTarget(e.target.value as LoudnessTarget)
                  }}
                >
                  {(Object.keys(copy.targets) as LoudnessTarget[]).map((k) => (
                    <option key={k} value={k}>
                      {copy.targets[k]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.channelsLabel}>
                <ToolSelect
                  value={outputChannels}
                  onChange={(e) => {
                    stopPlayback()
                    setOutputChannels(e.target.value as OutputChannels)
                  }}
                >
                  <option value="stereo">{copy.stereoLabel}</option>
                  <option value="mono">{copy.monoLabel}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.bitDepthLabel}>
                <ToolSelect value={bitDepth} onChange={(e) => setBitDepth(e.target.value as BitDepth)}>
                  <option value="16">16-bit PCM (CD Quality)</option>
                  <option value="24">24-bit PCM (Studio Master)</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={`${copy.crossfadeLabel}: ${crossfadeSec.toFixed(2)}s`}>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.05}
                  value={crossfadeSec}
                  disabled={gapSec > 0}
                  onChange={(e) => {
                    stopPlayback()
                    setCrossfadeSec(Number(e.target.value))
                  }}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={`${copy.gapLabel}: ${gapSec.toFixed(2)}s`}>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.1}
                  value={gapSec}
                  onChange={(e) => {
                    stopPlayback()
                    setGapSec(Number(e.target.value))
                  }}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={`${copy.fadeInLabel}: ${fadeInSec.toFixed(2)}s`}>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.05}
                  value={fadeInSec}
                  onChange={(e) => {
                    stopPlayback()
                    setFadeInSec(Number(e.target.value))
                  }}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={`${copy.fadeOutLabel}: ${fadeOutSec.toFixed(2)}s`}>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.05}
                  value={fadeOutSec}
                  onChange={(e) => {
                    stopPlayback()
                    setFadeOutSec(Number(e.target.value))
                  }}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="mt-4 border-t border-[var(--pt-border)] pt-3">
              <ToolToggle
                checked={truePeakLimiter}
                onChange={(v) => {
                  stopPlayback()
                  setTruePeakLimiter(v)
                }}
                label={copy.limiterLabel}
              />
            </div>
          </ToolPanel>

          <ToolPanel
            title={copy.queueTitle}
            eyebrow={copy.queueEyebrow}
            actions={
              <ToolButton variant="ghost" size="sm" onClick={stage.openFilePicker}>
                <Plus className="h-3.5 w-3.5" />
                <span>{copy.addFilesBtn}</span>
              </ToolButton>
            }
          >
            <div className="space-y-3">
              {clips.map((clip, idx) => (
                <div
                  key={clip.id}
                  className="rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ToolBadge tone="accent">#{idx + 1}</ToolBadge>
                      <span className="max-w-[260px] truncate text-xs font-bold text-[var(--pt-ink)]">
                        {clip.name}
                      </span>
                      <ToolBadge tone="neutral">
                        {formatDuration(clip.trimEnd - clip.trimStart)}
                      </ToolBadge>
                      <ToolBadge tone="neutral">{clip.lufs.toFixed(1)} LUFS</ToolBadge>
                    </div>
                    <div className="flex items-center gap-1">
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={idx === 0}
                        onClick={() => moveClip(idx, -1)}
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={idx === clips.length - 1}
                        onClick={() => moveClip(idx, 1)}
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          stopPlayback()
                          setClips((prev) => prev.filter((c) => c.id !== clip.id))
                        }}
                        aria-label="Remove clip"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <ToolField
                      label={`${copy.gainLabel}: ${clip.gainDb >= 0 ? '+' : ''}${clip.gainDb.toFixed(1)} dB`}
                    >
                      <input
                        type="range"
                        min={-18}
                        max={18}
                        step={0.5}
                        value={clip.gainDb}
                        onChange={(e) => updateClip(clip.id, { gainDb: Number(e.target.value) })}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={copy.trimStartLabel}>
                      <ToolInput
                        type="number"
                        min={0}
                        max={Math.max(0, clip.trimEnd - 0.1)}
                        step={0.05}
                        value={Number(clip.trimStart.toFixed(2))}
                        onChange={(e) => {
                          const v = Math.max(
                            0,
                            Math.min(clip.trimEnd - 0.1, Number(e.target.value) || 0),
                          )
                          updateClip(clip.id, { trimStart: v })
                        }}
                      />
                    </ToolField>

                    <ToolField label={copy.trimEndLabel}>
                      <ToolInput
                        type="number"
                        min={clip.trimStart + 0.1}
                        max={Number(clip.buffer.duration.toFixed(2))}
                        step={0.05}
                        value={Number(clip.trimEnd.toFixed(2))}
                        onChange={(e) => {
                          const v = Math.max(
                            clip.trimStart + 0.1,
                            Math.min(clip.buffer.duration, Number(e.target.value) || clip.buffer.duration),
                          )
                          updateClip(clip.id, { trimEnd: v })
                        }}
                      />
                    </ToolField>
                  </div>
                </div>
              ))}
            </div>
          </ToolPanel>
        </>
      )}
    </div>
  )
}
