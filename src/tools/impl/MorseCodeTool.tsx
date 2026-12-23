import {
  ArrowLeftRight,
  Download,
  Play,
  Radio,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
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

const CHAR_TO_MORSE: Record<string, string> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
  '.': '.-.-.-',
  ',': '--..--',
  '?': '..--..',
  "'": '.----.',
  '!': '-.-.--',
  '/': '-..-.',
  '(': '-.--.',
  ')': '-.--.-',
  '&': '.-...',
  ':': '---...',
  ';': '-.-.-.',
  '=': '-...-',
  '+': '.-.-.',
  '-': '-....-',
  _: '..--.-',
  '"': '.-..-.',
  $: '...-..-',
  '@': '.--.-.',
}

const MORSE_TO_CHAR: Record<string, string> = Object.fromEntries(
  Object.entries(CHAR_TO_MORSE).map(([ch, code]) => [code, ch]),
)

const QUICK_PRESETS = [
  { label: 'SOS', text: 'SOS' },
  { label: 'HELLO', text: 'HELLO PANETOOL' },
  { label: 'CQ HAM', text: 'CQ CQ DE PANETOOL K' },
  { label: 'NUMBERS', text: 'TEST 2026 @ 700HZ!' },
]

function textToMorse(text: string, prettySymbols: boolean): {
  morse: string
  unknownCount: number
  tokens: Array<{ ch: string; code: string; isSpace: boolean }>
} {
  const tokens: Array<{ ch: string; code: string; isSpace: boolean }> = []
  let unknownCount = 0
  const words = text.trim().split(/\s+/).filter(Boolean)

  words.forEach((word, wIdx) => {
    if (wIdx > 0) {
      tokens.push({ ch: ' ', code: '/', isSpace: true })
    }
    for (const rawCh of word.toUpperCase()) {
      const code = CHAR_TO_MORSE[rawCh]
      if (code) {
        tokens.push({ ch: rawCh, code, isSpace: false })
      } else {
        unknownCount += 1
        tokens.push({ ch: rawCh, code: '?', isSpace: false })
      }
    }
  })

  const rawMorse = tokens.map((t) => t.code).join(' ')
  const morse = prettySymbols ? rawMorse.replace(/\./g, '·').replace(/-/g, '−') : rawMorse
  return { morse, unknownCount, tokens }
}

function morseToText(input: string): { text: string; unknownCount: number } {
  const normalized = input
    .trim()
    .replace(/[·•∙]/g, '.')
    .replace(/[−—–_]/g, '-')
    .replace(/\s*\|\s*/g, ' / ')
    .replace(/\s{3,}/g, ' / ')

  if (!normalized) return { text: '', unknownCount: 0 }

  let unknownCount = 0
  const words = normalized.split(/\s*\/\s*/)
  const decodedWords = words.map((word) => {
    const letters = word.trim().split(/\s+/).filter(Boolean)
    return letters
      .map((sym) => {
        const ch = MORSE_TO_CHAR[sym]
        if (!ch) {
          unknownCount += 1
          return ''
        }
        return ch
      })
      .join('')
  })

  return { text: decodedWords.join(' '), unknownCount }
}

interface TimelineStep {
  on: boolean
  units: number
  tokenIdx: number
}

function buildTimeline(morseAscii: string): TimelineStep[] {
  const steps: TimelineStep[] = []
  const tokens = morseAscii.trim().split(/\s+/).filter(Boolean)

  tokens.forEach((tok, idx) => {
    if (tok === '/') {
      // Word gap is 7 units total; previous char already ended or we add 4 extra units
      steps.push({ on: false, units: 4, tokenIdx: idx })
      return
    }
    const syms = tok.split('')
    syms.forEach((s, sIdx) => {
      if (s === '.') {
        steps.push({ on: true, units: 1, tokenIdx: idx })
      } else if (s === '-') {
        steps.push({ on: true, units: 3, tokenIdx: idx })
      }
      if (sIdx < syms.length - 1) {
        steps.push({ on: false, units: 1, tokenIdx: idx })
      }
    })
    if (idx < tokens.length - 1) {
      steps.push({ on: false, units: 3, tokenIdx: idx })
    }
  })

  return steps
}

function encodeWavFromTimeline(
  steps: TimelineStep[],
  wpm: number,
  freqHz: number,
  volume: number,
): Blob {
  const sampleRate = 22050
  const unitSec = 1.2 / Math.max(5, wpm)
  const totalUnits = steps.reduce((acc, s) => acc + s.units, 0) + 2
  const totalSamples = Math.max(1, Math.ceil(totalUnits * unitSec * sampleRate))
  const buffer = new ArrayBuffer(44 + totalSamples * 2)
  const view = new DataView(buffer)

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + totalSamples * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM
  view.setUint16(20, 1, true) // linear PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, totalSamples * 2, true)

  const rampSamples = Math.floor(sampleRate * 0.004)
  let sampleCursor = Math.floor(unitSec * sampleRate) // 1 unit leading silence

  for (const step of steps) {
    const count = Math.floor(step.units * unitSec * sampleRate)
    if (step.on) {
      for (let i = 0; i < count && sampleCursor + i < totalSamples; i++) {
        let env = 1
        if (i < rampSamples) env = i / rampSamples
        else if (i > count - rampSamples) env = Math.max(0, (count - i) / rampSamples)
        const t = (sampleCursor + i) / sampleRate
        const sample = Math.sin(2 * Math.PI * freqHz * t) * env * volume
        view.setInt16(44 + (sampleCursor + i) * 2, Math.round(sample * 32767), true)
      }
    }
    sampleCursor += count
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

const COPY: Record<
  LocaleId,
  {
    translatorTitle: string
    modeEncode: string
    modeDecode: string
    textLabel: string
    morseLabel: string
    morseHint: string
    prettyToggle: string
    audioTitle: string
    playBtn: string
    stopBtn: string
    exportWav: string
    wpmLabel: string
    freqLabel: string
    signalLamp: string
    lampOn: string
    lampIdle: string
    statDuration: string
    statDotsDashes: string
    statWords: string
    statUnknown: string
    chartTitle: string
    chartHint: string
    swapBtn: string
    clearBtn: string
  }
> = {
  en: {
    translatorTitle: 'Bidirectional ITU Morse Translator',
    modeEncode: 'Text → Morse',
    modeDecode: 'Morse → Text',
    textLabel: 'Plain Text (A-Z, 0-9, Punctuation)',
    morseLabel: 'Morse Code (. / - or · / −)',
    morseHint: 'Separate letters with spaces and words with /',
    prettyToggle: 'Use typographic dots (· −)',
    audioTitle: 'CW Audio Oscillator, Signal Lamp & WAV Export',
    playBtn: 'Play Audio',
    stopBtn: 'Stop',
    exportWav: 'Download WAV',
    wpmLabel: 'Speed (WPM)',
    freqLabel: 'Tone Pitch (Hz)',
    signalLamp: 'Signal Lamp',
    lampOn: 'TX ACTIVE',
    lampIdle: 'STANDBY',
    statDuration: 'Est. Duration',
    statDotsDashes: 'Dits / Dahs',
    statWords: 'Words',
    statUnknown: 'Unmapped',
    chartTitle: 'Interactive ITU Reference Table',
    chartHint: 'Click any character to append it to the message.',
    swapBtn: 'Swap Direction',
    clearBtn: 'Clear',
  },
  'zh-CN': {
    translatorTitle: '国际摩斯电码双向编解码器',
    modeEncode: '文本 → 摩斯电码',
    modeDecode: '摩斯电码 → 文本',
    textLabel: '明文输入（英文字母、数字、标点）',
    morseLabel: '摩斯电码（支持 . - 或 · −）',
    morseHint: '字母之间用空格分隔，单词之间用 / 分隔',
    prettyToggle: '使用印刷点划符号 (· −)',
    audioTitle: 'CW 蜂鸣音频播放、信号灯与 WAV 导出',
    playBtn: '播放电报音',
    stopBtn: '停止播放',
    exportWav: '下载 WAV 音频',
    wpmLabel: '发报速度 (WPM)',
    freqLabel: '音频频率 (Hz)',
    signalLamp: '光学信号灯',
    lampOn: '发射信号',
    lampIdle: '待机静默',
    statDuration: '预计时长',
    statDotsDashes: '点 (·) / 划 (−)',
    statWords: '词数',
    statUnknown: '未识别字符',
    chartTitle: 'ITU 国际摩斯电码速查表',
    chartHint: '点击任意字符即可快速追加到输入内容中。',
    swapBtn: '切换方向',
    clearBtn: '清空',
  },
  ja: {
    translatorTitle: '国際モールス符号 双方向変換ツール',
    modeEncode: 'テキスト → モールス',
    modeDecode: 'モールス → テキスト',
    textLabel: 'テキスト（英数字・記号）',
    morseLabel: 'モールス符号（. - / · − 対応）',
    morseHint: '文字間はスペース、単語間は / で区切ります',
    prettyToggle: '見やすい記号表示 (· −)',
    audioTitle: 'CW ビープ再生・シグナルランプ＆WAV 書き出し',
    playBtn: '音声を再生',
    stopBtn: '停止',
    exportWav: 'WAV 保存',
    wpmLabel: '速度 (WPM)',
    freqLabel: '周波数 (Hz)',
    signalLamp: 'シグナルランプ',
    lampOn: '送信中 (TX)',
    lampIdle: '待機中',
    statDuration: '再生時間',
    statDotsDashes: '短点 / 長点',
    statWords: '単語数',
    statUnknown: '未対応文字',
    chartTitle: 'ITU モールス符号一覧表',
    chartHint: '文字をクリックすると入力欄に追加できます。',
    swapBtn: '変換方向を切替',
    clearBtn: 'クリア',
  },
}

const CHART_KEYS = Object.keys(CHAR_TO_MORSE)

const SAMPLE_PLAIN_MORSE = 'HELLO PANETOOL'
const SAMPLE_MORSE_CODE = '.... . .-.. .-.. --- / .--. .- -. . - --- --- .-..'

export function MorseCodeTool() {
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<'encode' | 'decode'>('encode')
  const [plainInput, setPlainInput] = useState('')
  const [morseInput, setMorseInput] = useState('')
  const [prettySymbols, setPrettySymbols] = useState(false)
  const [wpm, setWpm] = useState(18)
  const [freqHz, setFreqHz] = useState(680)
  const [isPlaying, setIsPlaying] = useState(false)
  const [lampLit, setLampLit] = useState(false)
  const [activeTokenIdx, setActiveTokenIdx] = useState<number>(-1)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const timersRef = useRef<number[]>([])

  const encoded = useMemo(
    () => textToMorse(plainInput, prettySymbols),
    [plainInput, prettySymbols],
  )
  const decoded = useMemo(() => morseToText(morseInput), [morseInput])

  const asciiMorseForAudio = useMemo(() => {
    const raw = mode === 'encode' ? encoded.morse : morseInput
    return raw
      .replace(/[·•∙]/g, '.')
      .replace(/[−—–_]/g, '-')
      .replace(/\s*[|/]\s*/g, ' / ')
      .replace(/\s{3,}/g, ' / ')
  }, [mode, encoded.morse, morseInput])

  const timeline = useMemo(() => buildTimeline(asciiMorseForAudio), [asciiMorseForAudio])
  const totalUnits = useMemo(
    () => timeline.reduce((sum, s) => sum + s.units, 0),
    [timeline],
  )
  const unitMs = (1.2 / Math.max(5, wpm)) * 1000
  const estDurationSec = (totalUnits * unitMs) / 1000

  const ditsCount = (asciiMorseForAudio.match(/\./g) || []).length
  const dahsCount = (asciiMorseForAudio.match(/-/g) || []).length
  const outputValue = mode === 'encode' ? encoded.morse : decoded.text
  const unknownCount = mode === 'encode' ? encoded.unknownCount : decoded.unknownCount
  const wordCount = (mode === 'encode' ? plainInput : decoded.text)
    .trim()
    .split(/\s+/)
    .filter(Boolean).length

  const stopAudio = () => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    setIsPlaying(false)
    setLampLit(false)
    setActiveTokenIdx(-1)
  }

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id)
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {})
      }
    }
  }, [])

  const playAudio = () => {
    if (typeof window === 'undefined' || timeline.length === 0) return
    stopAudio()

    const ctx = new AudioContext()
    audioCtxRef.current = ctx
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freqHz
    gain.gain.setValueAtTime(0, ctx.currentTime)
    osc.connect(gain)
    gain.connect(ctx.destination)

    const unitSec = 1.2 / Math.max(5, wpm)
    let t = ctx.currentTime + 0.05
    let msOffset = 50
    const ramp = 0.005

    setIsPlaying(true)

    for (const step of timeline) {
      const dur = step.units * unitSec
      const durMs = dur * 1000
      if (step.on) {
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.linearRampToValueAtTime(0.35, t + ramp)
        gain.gain.setValueAtTime(0.35, Math.max(t + ramp, t + dur - ramp))
        gain.gain.linearRampToValueAtTime(0.0001, t + dur)
      }

      const startTimer = window.setTimeout(() => {
        setLampLit(step.on)
        setActiveTokenIdx(step.tokenIdx)
      }, msOffset)
      timersRef.current.push(startTimer)

      t += dur
      msOffset += durMs
    }

    osc.start(ctx.currentTime + 0.04)
    osc.stop(t + 0.05)

    const endTimer = window.setTimeout(() => {
      stopAudio()
    }, msOffset + 80)
    timersRef.current.push(endTimer)
  }

  const handleDownloadWav = () => {
    if (typeof window === 'undefined' || timeline.length === 0) return
    const blob = encodeWavFromTimeline(timeline, wpm, freqHz, 0.55)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `panetool-morse-${wpm}wpm-${freqHz}hz.wav`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleSwap = () => {
    stopAudio()
    if (mode === 'encode') {
      setMorseInput(encoded.morse)
      setMode('decode')
    } else {
      setPlainInput(decoded.text)
      setMode('encode')
    }
  }

  const displayTokens = useMemo(
    () => asciiMorseForAudio.trim().split(/\s+/).filter(Boolean),
    [asciiMorseForAudio],
  )

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="MORSE CODEC"
        title={copy.translatorTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={mode === 'encode' ? 'primary' : 'ghost'}
              onClick={() => {
                stopAudio()
                setMode('encode')
              }}
            >
              {copy.modeEncode}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={mode === 'decode' ? 'primary' : 'ghost'}
              onClick={() => {
                stopAudio()
                setMode('decode')
              }}
            >
              {copy.modeDecode}
            </ToolButton>
            <ToolButton size="sm" variant="secondary" onClick={handleSwap}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {copy.swapBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_PRESETS.map((preset) => (
              <ToolButton
                key={preset.label}
                size="sm"
                variant="ghost"
                onClick={() => {
                  stopAudio()
                  setMode('encode')
                  setPlainInput(preset.text)
                }}
              >
                <Sparkles className="h-3 w-3" />
                {preset.label}
              </ToolButton>
            ))}
          </div>
          {mode === 'encode' && (
            <ToolToggle
              checked={prettySymbols}
              onChange={setPrettySymbols}
              label={copy.prettyToggle}
            />
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToolField
            label={mode === 'encode' ? copy.textLabel : copy.morseLabel}
            hint={mode === 'decode' ? copy.morseHint : undefined}
            actions={
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  stopAudio()
                  if (mode === 'encode') setPlainInput('')
                  else setMorseInput('')
                }}
              >
                {copy.clearBtn}
              </ToolButton>
            }
          >
            <ToolTextarea
              rows={5}
              className="pt-mono text-sm"
              value={mode === 'encode' ? plainInput : morseInput}
              placeholder={mode === 'encode' ? SAMPLE_PLAIN_MORSE : SAMPLE_MORSE_CODE}
              onChange={(e) => {
                if (mode === 'encode') setPlainInput(e.target.value)
                else setMorseInput(e.target.value)
              }}
            />
          </ToolField>

          <ToolField
            label={mode === 'encode' ? copy.morseLabel : copy.textLabel}
            actions={<CopyButton value={outputValue} />}
          >
            <div className="pt-code-output min-h-[132px] p-3 pt-mono text-sm leading-relaxed break-words">
              {mode === 'encode' ? (
                displayTokens.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {displayTokens.map((tok, idx) => {
                      const shown = prettySymbols
                        ? tok.replace(/\./g, '·').replace(/-/g, '−')
                        : tok
                      const active = idx === activeTokenIdx
                      return (
                        <span
                          key={idx}
                          className={`rounded px-1.5 py-0.5 transition-colors ${
                            active
                              ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                              : tok === '/'
                                ? 'text-[var(--pt-ink-muted)]'
                                : 'bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]'
                          }`}
                        >
                          {shown}
                        </span>
                      )
                    })}
                  </div>
                ) : (
                  <span className="text-[var(--pt-ink-muted)]">—</span>
                )
              ) : (
                <span className="text-[var(--pt-ink)]">{decoded.text || '—'}</span>
              )}
            </div>
          </ToolField>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={copy.statDuration} value={`${estDurationSec.toFixed(1)}s`} />
          <StatTile label={copy.statDotsDashes} value={`${ditsCount} / ${dahsCount}`} />
          <StatTile label={copy.statWords} value={wordCount} />
          <StatTile label={copy.statUnknown} value={unknownCount} />
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="CW AUDIO & FLASH"
        title={copy.audioTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isPlaying ? (
              <ToolButton size="sm" variant="primary" onClick={stopAudio}>
                <Square className="h-3.5 w-3.5" />
                {copy.stopBtn}
              </ToolButton>
            ) : (
              <ToolButton
                size="sm"
                variant="primary"
                disabled={timeline.length === 0}
                onClick={playAudio}
              >
                <Play className="h-3.5 w-3.5" />
                {copy.playBtn}
              </ToolButton>
            )}
            <ToolButton
              size="sm"
              variant="secondary"
              disabled={timeline.length === 0}
              onClick={handleDownloadWav}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.exportWav}
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-3">
          <ToolField label={copy.wpmLabel} hint={`${wpm} WPM (${Math.round(unitMs)}ms/dit)`}>
            <input
              type="range"
              min={5}
              max={35}
              value={wpm}
              onChange={(e) => setWpm(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <ToolField label={copy.freqLabel} hint={`${freqHz} Hz`}>
            <input
              type="range"
              min={350}
              max={1000}
              step={10}
              value={freqHz}
              onChange={(e) => setFreqHz(Number(e.target.value))}
              className="w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <div className="flex items-center justify-between rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-block h-4 w-4 rounded-full transition-all duration-75 ${
                  lampLit
                    ? 'scale-110 bg-[var(--pt-accent)] shadow-[0_0_16px_var(--pt-accent)]'
                    : 'bg-[var(--pt-border-strong)]'
                }`}
              />
              <div>
                <div className="pt-label">{copy.signalLamp}</div>
                <div className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                  {lampLit ? copy.lampOn : copy.lampIdle}
                </div>
              </div>
            </div>
            <ToolBadge tone={lampLit ? 'accent' : 'neutral'}>
              {lampLit ? <Volume2 className="h-3 w-3" /> : <Radio className="h-3 w-3" />}
              {freqHz}Hz
            </ToolBadge>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="ITU REFERENCE" title={copy.chartTitle}>
        <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.chartHint}</p>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-9">
          {CHART_KEYS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => {
                if (mode === 'encode') {
                  setPlainInput((prev) => prev + ch)
                } else {
                  setMorseInput((prev) =>
                    prev.trim() ? `${prev.trim()} ${CHAR_TO_MORSE[ch]}` : CHAR_TO_MORSE[ch],
                  )
                }
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/55 px-2 py-2 transition-colors hover:border-[var(--pt-accent)] hover:bg-[var(--pt-surface-elevated)]"
            >
              <span className="pt-mono text-sm font-bold text-[var(--pt-ink)]">{ch}</span>
              <span className="pt-mono text-xs text-[var(--pt-accent)]">
                {prettySymbols
                  ? CHAR_TO_MORSE[ch].replace(/\./g, '·').replace(/-/g, '−')
                  : CHAR_TO_MORSE[ch]}
              </span>
            </button>
          ))}
        </div>
      </ToolPanel>
    </div>
  )
}
