import {
  ArrowRightLeft,
  Calculator,
  Clock,
  Download,
  Film,
  Plus,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface FpsPreset {
  id: string
  label: string
  nominal: number
  exact: number
  dropFrame: boolean
}

const FPS_PRESETS: FpsPreset[] = [
  { id: '23.976', label: '23.976 fps (NTSC Film)', nominal: 24, exact: 24000 / 1001, dropFrame: false },
  { id: '24', label: '24 fps (Cinema)', nominal: 24, exact: 24, dropFrame: false },
  { id: '25', label: '25 fps (PAL / EBU)', nominal: 25, exact: 25, dropFrame: false },
  { id: '29.97df', label: '29.97 fps DF (Drop-Frame ;)', nominal: 30, exact: 30000 / 1001, dropFrame: true },
  { id: '29.97ndf', label: '29.97 fps NDF (Non-Drop :)', nominal: 30, exact: 30000 / 1001, dropFrame: false },
  { id: '30', label: '30 fps (Web / NTSC)', nominal: 30, exact: 30, dropFrame: false },
  { id: '50', label: '50 fps (PAL HFR)', nominal: 50, exact: 50, dropFrame: false },
  { id: '59.94df', label: '59.94 fps DF (Drop-Frame ;)', nominal: 60, exact: 60000 / 1001, dropFrame: true },
  { id: '59.94ndf', label: '59.94 fps NDF (Non-Drop :)', nominal: 60, exact: 60000 / 1001, dropFrame: false },
  { id: '60', label: '60 fps (Gaming / HFR)', nominal: 60, exact: 60, dropFrame: false },
]

interface ClipRow {
  id: string
  name: string
  durationTc: string
}

const COPY: Record<
  LocaleId,
  {
    eyebrowConvert: string
    titleConvert: string
    eyebrowMath: string
    titleMath: string
    eyebrowReel: string
    titleReel: string
    fpsLabel: string
    tcInputLabel: string
    tcInputHint: string
    framesInputLabel: string
    secondsInputLabel: string
    sampleRateLabel: string
    statTc: string
    statFrames: string
    statWallClock: string
    statSamples: string
    conformTitle: string
    opLabel: string
    tcALabel: string
    tcBLabel: string
    factorLabel: string
    mathResult: string
    addClip: string
    exportCsv: string
    copyEdl: string
    colClip: string
    colRecIn: string
    colRecOut: string
    colDur: string
    colFrames: string
    totalRuntime: string
    dropFrameNote: string
    nonDropNote: string
  }
> = {
  en: {
    eyebrowConvert: 'SMPTE Timecode Converter',
    titleConvert: 'Timecode ↔ Frames, Wall-Clock & Audio Samples',
    eyebrowMath: 'Timecode Arithmetic',
    titleMath: 'Add, Subtract & Scale Timecodes',
    eyebrowReel: 'Edit Timeline & Marker Reel',
    titleReel: 'Batch Clip Duration Sequencer',
    fpsLabel: 'Frame Rate (Timebase)',
    tcInputLabel: 'SMPTE Timecode (HH:MM:SS:FF)',
    tcInputHint: 'Supports : or ; separator and shorthand like 01:02:03:04',
    framesInputLabel: 'Total Frames',
    secondsInputLabel: 'Real-Time Seconds',
    sampleRateLabel: 'Audio Sample Rate',
    statTc: 'Normalized Timecode',
    statFrames: 'Frame Count',
    statWallClock: 'Real-Time Duration',
    statSamples: 'Audio Samples',
    conformTitle: 'Cross-Framerate Conform Preview (Same Real-Time Duration)',
    opLabel: 'Operation',
    tcALabel: 'Timecode A',
    tcBLabel: 'Timecode B',
    factorLabel: 'Multiplier / Divisor',
    mathResult: 'Resulting Timecode',
    addClip: 'Add Clip',
    exportCsv: 'Export CSV',
    copyEdl: 'Copy Marker Table',
    colClip: 'Clip / Segment',
    colRecIn: 'Rec IN',
    colRecOut: 'Rec OUT',
    colDur: 'Duration',
    colFrames: 'Frames',
    totalRuntime: 'Total Sequence Runtime',
    dropFrameNote: 'Drop-Frame skips frames :00 and :01 at every minute except multiples of 10.',
    nonDropNote: 'Non-Drop Frame counts every integer frame sequentially without skips.',
  },
  'zh-CN': {
    eyebrowConvert: 'SMPTE 时间码换算',
    titleConvert: '时间码 ↔ 总帧数、实际秒数与音频采样点',
    eyebrowMath: '时间码四则运算',
    titleMath: '时间码加减与倍速缩放计算',
    eyebrowReel: '多片段串联时间线',
    titleReel: '批量镜头时长累加与出入点表',
    fpsLabel: '帧率制式 (Timebase)',
    tcInputLabel: 'SMPTE 时间码 (HH:MM:SS:FF)',
    tcInputHint: '支持冒号 : 或丢帧分号 ; 分隔，自动规范进位',
    framesInputLabel: '总帧数 (Frames)',
    secondsInputLabel: '实际挂钟秒数 (Seconds)',
    sampleRateLabel: '音频采样率',
    statTc: '规范化时间码',
    statFrames: '精确帧数',
    statWallClock: '实际播放时长',
    statSamples: '对应音频采样数',
    conformTitle: '跨帧率转制对照（保持相同实际播放时长）',
    opLabel: '运算类型',
    tcALabel: '时间码 A',
    tcBLabel: '时间码 B',
    factorLabel: '倍率 / 除数',
    mathResult: '运算结果',
    addClip: '添加片段',
    exportCsv: '导出 CSV',
    copyEdl: '复制时间线表',
    colClip: '镜头 / 片段名',
    colRecIn: '入点 IN',
    colRecOut: '出点 OUT',
    colDur: '片段时长',
    colFrames: '帧数',
    totalRuntime: '序列总时长',
    dropFrameNote: '丢帧制式 (DF) 会在非 10 分钟整倍数的每分钟跳过 00 与 01 帧标签，以对齐真实挂钟时间。',
    nonDropNote: '不丢帧制式 (NDF) 连续递增每一帧，不跳过任何帧号。',
  },
  ja: {
    eyebrowConvert: 'SMPTE タイムコード変換',
    titleConvert: 'タイムコード ↔ フレーム数・実時間・音声サンプル',
    eyebrowMath: 'タイムコード演算',
    titleMath: 'タイムコードの加減算＆スケーリング',
    eyebrowReel: 'シーケンス尺計算',
    titleReel: '複数クリップ連続 IN / OUT 尺リスト',
    fpsLabel: 'フレームレート (Timebase)',
    tcInputLabel: 'SMPTE タイムコード (HH:MM:SS:FF)',
    tcInputHint: ': またはドロップフレーム用 ; 区切りに対応',
    framesInputLabel: '総フレーム数',
    secondsInputLabel: '実時間（秒）',
    sampleRateLabel: '音声サンプルレート',
    statTc: '正規化タイムコード',
    statFrames: 'フレーム数',
    statWallClock: '実再生時間',
    statSamples: '音声サンプル数',
    conformTitle: 'フレームレート変換プレビュー（実時間維持）',
    opLabel: '演算モード',
    tcALabel: 'タイムコード A',
    tcBLabel: 'タイムコード B',
    factorLabel: '倍率 / 除数',
    mathResult: '計算結果',
    addClip: 'クリップ追加',
    exportCsv: 'CSV 書き出し',
    copyEdl: 'マーカー表コピー',
    colClip: 'クリップ名',
    colRecIn: '開始 IN',
    colRecOut: '終了 OUT',
    colDur: '尺',
    colFrames: 'フレーム',
    totalRuntime: '合計ランタイム',
    dropFrameNote: 'ドロップフレーム (DF) は10の倍数分以外の毎分先頭2フレーム番号をスキップします。',
    nonDropNote: 'ノンドロップフレーム (NDF) はすべてのフレーム番号を連続カウントします。',
  },
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0')
}

function parseTimecodeToFrames(tc: string, preset: FpsPreset): number {
  const clean = tc.trim()
  const negative = clean.startsWith('-')
  const parts = clean
    .replace(/^-/, '')
    .split(/[:;.]/)
    .map((p) => Math.max(0, Number.parseInt(p, 10) || 0))

  let h = 0
  let m = 0
  let s = 0
  let f = 0
  if (parts.length >= 4) {
    ;[h, m, s, f] = parts
  } else if (parts.length === 3) {
    ;[m, s, f] = parts
  } else if (parts.length === 2) {
    ;[s, f] = parts
  } else if (parts.length === 1) {
    f = parts[0]
  }

  let totalFrames: number
  if (preset.dropFrame) {
    const dropFrames = preset.nominal === 60 ? 4 : 2
    const totalMinutes = 60 * h + m
    if (s === 0 && totalMinutes % 10 !== 0 && f < dropFrames) {
      f = dropFrames
    }
    const nonDropTotal = (h * 3600 + m * 60 + s) * preset.nominal + f
    totalFrames = nonDropTotal - dropFrames * (totalMinutes - Math.floor(totalMinutes / 10))
  } else {
    totalFrames = (h * 3600 + m * 60 + s) * preset.nominal + f
  }
  return negative ? -totalFrames : totalFrames
}

function framesToTimecode(rawFrames: number, preset: FpsPreset): string {
  const negative = rawFrames < 0
  let frameNumber = Math.max(0, Math.round(Math.abs(rawFrames)))
  const sep = preset.dropFrame ? ';' : ':'

  if (preset.dropFrame) {
    const dropFrames = preset.nominal === 60 ? 4 : 2
    const framesPerMin = preset.nominal * 60 - dropFrames
    const framesPer10Min = preset.nominal * 600 - dropFrames * 9
    const tenMinBlocks = Math.floor(frameNumber / framesPer10Min)
    let remainder = frameNumber % framesPer10Min
    if (remainder >= dropFrames) {
      const extraMins = Math.floor((remainder - dropFrames) / framesPerMin)
      frameNumber += dropFrames * (9 * tenMinBlocks + extraMins)
    } else {
      frameNumber += dropFrames * 9 * tenMinBlocks
    }
  }

  const f = frameNumber % preset.nominal
  const totalSec = Math.floor(frameNumber / preset.nominal)
  const s = totalSec % 60
  const totalMin = Math.floor(totalSec / 60)
  const m = totalMin % 60
  const h = Math.floor(totalMin / 60)

  return `${negative ? '-' : ''}${pad2(h)}:${pad2(m)}:${pad2(s)}${sep}${pad2(f)}`
}

function formatWallClock(seconds: number): string {
  if (!Number.isFinite(seconds)) return '00:00:00.000'
  const totalMs = Math.round(Math.abs(seconds) * 1000)
  const neg = seconds < 0 && totalMs > 0
  const h = Math.floor(totalMs / 3_600_000)
  const m = Math.floor((totalMs % 3_600_000) / 60_000)
  const s = Math.floor((totalMs % 60_000) / 1000)
  const ms = totalMs % 1000
  return `${neg ? '-' : ''}${pad2(h)}:${pad2(m)}:${pad2(s)}.${String(ms).padStart(3, '0')}`
}

export function SmpteTimecodeCalculatorTool() {
  const t = useLocalizedCopy(COPY)
  const [fpsId, setFpsId] = useState('29.97df')
  const [sampleRate, setSampleRate] = useState(48000)
  const [tcInput, setTcInput] = useState('00:10:00;00')
  const [secondsDraft, setSecondsDraft] = useState<string | null>(null)

  // Arithmetic state
  const [tcA, setTcA] = useState('00:04:18;12')
  const [tcB, setTcB] = useState('00:01:45;20')
  const [mathOp, setMathOp] = useState<'add' | 'sub' | 'mul' | 'div'>('add')
  const [factorInput, setFactorInput] = useState('2')

  // Clip sequencer state
  const [clips, setClips] = useState<ClipRow[]>([
    { id: 'c1', name: 'Cold Open / Title', durationTc: '00:00:24;00' },
    { id: 'c2', name: 'Act 1 — Setup', durationTc: '00:03:12;15' },
    { id: 'c3', name: 'Act 2 — Walkthrough', durationTc: '00:05:40;08' },
    { id: 'c4', name: 'Outro & Credits', durationTc: '00:00:43;07' },
  ])

  const preset = useMemo(
    () => FPS_PRESETS.find((p) => p.id === fpsId) ?? FPS_PRESETS[3],
    [fpsId],
  )

  const totalFrames = useMemo(() => parseTimecodeToFrames(tcInput, preset), [tcInput, preset])
  const normalizedTc = useMemo(() => framesToTimecode(totalFrames, preset), [totalFrames, preset])
  const realSeconds = useMemo(() => totalFrames / preset.exact, [totalFrames, preset])
  const audioSamples = useMemo(() => Math.round(realSeconds * sampleRate), [realSeconds, sampleRate])

  const conformRows = useMemo(() => {
    return FPS_PRESETS.filter((p) => ['23.976', '24', '25', '29.97df', '30', '60'].includes(p.id)).map(
      (target) => {
        const targetFrames = Math.round(realSeconds * target.exact)
        return {
          preset: target,
          frames: targetFrames,
          tc: framesToTimecode(targetFrames, target),
        }
      },
    )
  }, [realSeconds])

  const parsedFactor = useMemo(() => {
    const trimmed = factorInput.trim()
    if (!trimmed) return Number.NaN
    const n = Number(trimmed)
    return Number.isFinite(n) ? n : Number.NaN
  }, [factorInput])

  const mathInvalid =
    (mathOp === 'div' && (!Number.isFinite(parsedFactor) || Math.abs(parsedFactor) < 1e-6)) ||
    (mathOp === 'mul' && !Number.isFinite(parsedFactor))

  const mathFrames = useMemo(() => {
    const a = parseTimecodeToFrames(tcA, preset)
    const b = parseTimecodeToFrames(tcB, preset)
    if (mathOp === 'add') return a + b
    if (mathOp === 'sub') return a - b
    if (mathOp === 'mul') {
      return Number.isFinite(parsedFactor) ? Math.round(a * parsedFactor) : 0
    }
    if (!Number.isFinite(parsedFactor) || Math.abs(parsedFactor) < 1e-6) return 0
    return Math.round(a / parsedFactor)
  }, [tcA, tcB, mathOp, parsedFactor, preset])

  const mathTc = useMemo(
    () => (mathInvalid ? '—' : framesToTimecode(mathFrames, preset)),
    [mathFrames, mathInvalid, preset],
  )

  const sequence = useMemo(() => {
    let cursor = 0
    const rows = clips.map((clip) => {
      const durFrames = Math.max(0, parseTimecodeToFrames(clip.durationTc, preset))
      const inFrames = cursor
      const outFrames = cursor + durFrames
      cursor = outFrames
      return {
        ...clip,
        durFrames,
        recIn: framesToTimecode(inFrames, preset),
        recOut: framesToTimecode(outFrames, preset),
        normDur: framesToTimecode(durFrames, preset),
      }
    })
    return {
      rows,
      totalFrames: cursor,
      totalTc: framesToTimecode(cursor, preset),
      totalSec: cursor / preset.exact,
    }
  }, [clips, preset])

  const reelMarkdown = useMemo(() => {
    const header = `| # | ${t.colClip} | ${t.colRecIn} | ${t.colRecOut} | ${t.colDur} | ${t.colFrames} |\n| --- | --- | --- | --- | --- | --- |`
    const lines = sequence.rows.map(
      (r, idx) => `| ${idx + 1} | ${r.name} | ${r.recIn} | ${r.recOut} | ${r.normDur} | ${r.durFrames} |`,
    )
    return [header, ...lines].join('\n')
  }, [sequence.rows, t])

  const exportCsv = () => {
    const lines = [
      'Index,Clip,RecIn,RecOut,Duration,Frames',
      ...sequence.rows.map(
        (r, i) => `${i + 1},"${r.name.replaceAll('"', '""')}",${r.recIn},${r.recOut},${r.normDur},${r.durFrames}`,
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `timecode-sequence-${fpsId}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t.statTc} value={normalizedTc} sub={preset.label} />
        <StatTile label={t.statFrames} value={totalFrames.toLocaleString()} />
        <StatTile label={t.statWallClock} value={formatWallClock(realSeconds)} sub={`${realSeconds.toFixed(3)}s`} />
        <StatTile label={t.statSamples} value={audioSamples.toLocaleString()} sub={`${sampleRate / 1000} kHz`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <ToolPanel
          eyebrow={t.eyebrowConvert}
          title={t.titleConvert}
          actions={<CopyButton value={normalizedTc} />}
        >
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={t.fpsLabel}>
                <ToolSelect
                  value={fpsId}
                  onChange={(e) => {
                    setSecondsDraft(null)
                    setFpsId(e.target.value)
                  }}
                >
                  {FPS_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={t.sampleRateLabel}>
                <ToolSelect
                  value={sampleRate}
                  onChange={(e) => setSampleRate(Number(e.target.value))}
                >
                  <option value={44100}>44.1 kHz (CD / Music)</option>
                  <option value={48000}>48 kHz (Video / Broadcast)</option>
                  <option value={96000}>96 kHz (Hi-Res Mastering)</option>
                </ToolSelect>
              </ToolField>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <ToolField label={t.tcInputLabel} hint={t.tcInputHint}>
                <ToolInput
                  value={tcInput}
                  onChange={(e) => {
                    setSecondsDraft(null)
                    setTcInput(e.target.value)
                  }}
                  className="pt-mono font-semibold"
                />
              </ToolField>

              <ToolField label={t.framesInputLabel}>
                <ToolInput
                  type="number"
                  value={totalFrames}
                  onChange={(e) => {
                    setSecondsDraft(null)
                    const nextF = Number.parseInt(e.target.value, 10) || 0
                    setTcInput(framesToTimecode(nextF, preset))
                  }}
                  className="pt-mono"
                />
              </ToolField>

              <ToolField label={t.secondsInputLabel}>
                <ToolInput
                  type="number"
                  step="0.01"
                  value={secondsDraft ?? String(Number(realSeconds.toFixed(3)))}
                  onChange={(e) => {
                    const raw = e.target.value
                    setSecondsDraft(raw)
                    const trimmed = raw.trim()
                    if (trimmed === '') return
                    const sec = Number(trimmed)
                    if (Number.isFinite(sec)) {
                      setTcInput(framesToTimecode(Math.round(sec * preset.exact), preset))
                    }
                  }}
                  onBlur={() => setSecondsDraft(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setSecondsDraft(null)
                  }}
                  className="pt-mono"
                />
              </ToolField>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink-soft)]">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--pt-accent)]" />
              <span>{preset.dropFrame ? t.dropFrameNote : t.nonDropNote}</span>
            </div>

            <div className="pt-1">
              <div className="pt-label mb-2 flex items-center gap-1.5">
                <ArrowRightLeft className="h-3.5 w-3.5" />
                <span>{t.conformTitle}</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {conformRows.map((row) => (
                  <div
                    key={row.preset.id}
                    className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2"
                  >
                    <div className="text-xs text-[var(--pt-ink-muted)]">{row.preset.id} fps</div>
                    <div className="pt-mono text-sm font-bold text-[var(--pt-ink)]">{row.tc}</div>
                    <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {row.frames.toLocaleString()} f
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={t.eyebrowMath}
          title={t.titleMath}
          actions={<CopyButton value={mathInvalid ? '' : mathTc} />}
        >
          <div className="space-y-3">
            <ToolField label={t.opLabel}>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'add', label: 'A + B' },
                    { id: 'sub', label: 'A − B' },
                    { id: 'mul', label: 'A × N' },
                    { id: 'div', label: 'A ÷ N' },
                  ] as const
                ).map((item) => (
                  <ToolButton
                    key={item.id}
                    variant={mathOp === item.id ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setMathOp(item.id)}
                  >
                    {item.label}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <ToolField label={t.tcALabel}>
              <ToolInput
                value={tcA}
                onChange={(e) => setTcA(e.target.value)}
                className="pt-mono"
              />
            </ToolField>

            {mathOp === 'add' || mathOp === 'sub' ? (
              <ToolField label={t.tcBLabel}>
                <ToolInput
                  value={tcB}
                  onChange={(e) => setTcB(e.target.value)}
                  className="pt-mono"
                />
              </ToolField>
            ) : (
              <ToolField label={t.factorLabel}>
                <ToolInput
                  type="number"
                  step="0.25"
                  value={factorInput}
                  onChange={(e) => setFactorInput(e.target.value)}
                  className="pt-mono"
                />
              </ToolField>
            )}

            <div className="rounded-xl border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] p-4">
              <div className="flex items-center justify-between">
                <span className="pt-label flex items-center gap-1.5">
                  <Calculator className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{t.mathResult}</span>
                </span>
                <ToolBadge tone="accent">
                  {mathInvalid ? '—' : `${mathFrames.toLocaleString()} f`}
                </ToolBadge>
              </div>
              <div className="pt-mono mt-2 text-2xl font-extrabold text-[var(--pt-ink)]">
                {mathTc}
              </div>
              <div className="pt-mono mt-1 text-xs text-[var(--pt-ink-muted)]">
                {mathInvalid
                  ? '—'
                  : `${formatWallClock(mathFrames / preset.exact)} (${(mathFrames / preset.exact).toFixed(3)}s)`}
              </div>
            </div>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        eyebrow={t.eyebrowReel}
        title={t.titleReel}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() =>
                setClips((prev) => [
                  ...prev,
                  {
                    id: `c-${Date.now()}`,
                    name: `Clip ${prev.length + 1}`,
                    durationTc: preset.dropFrame ? '00:00:30;00' : '00:00:30:00',
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.addClip}</span>
            </ToolButton>
            <CopyButton value={reelMarkdown} label={t.copyEdl} />
            <ToolButton variant="ghost" size="sm" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportCsv}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                <th className="py-2 pr-3 font-semibold">{t.colClip}</th>
                <th className="py-2 pr-3 font-semibold">{t.colDur}</th>
                <th className="py-2 pr-3 font-semibold">{t.colRecIn}</th>
                <th className="py-2 pr-3 font-semibold">{t.colRecOut}</th>
                <th className="py-2 pr-3 text-right font-semibold">{t.colFrames}</th>
                <th className="py-2 text-right font-semibold" />
              </tr>
            </thead>
            <tbody>
              {sequence.rows.map((row) => (
                <tr key={row.id} className="border-b border-[var(--pt-border-subtle)]">
                  <td className="py-1.5 pr-3">
                    <ToolInput
                      value={row.name}
                      onChange={(e) =>
                        setClips((prev) =>
                          prev.map((c) => (c.id === row.id ? { ...c, name: e.target.value } : c)),
                        )
                      }
                      className="h-8 py-1 text-xs"
                    />
                  </td>
                  <td className="py-1.5 pr-3">
                    <ToolInput
                      value={row.durationTc}
                      onChange={(e) =>
                        setClips((prev) =>
                          prev.map((c) =>
                            c.id === row.id ? { ...c, durationTc: e.target.value } : c,
                          ),
                        )
                      }
                      className="pt-mono h-8 w-36 py-1 text-xs"
                    />
                  </td>
                  <td className="py-1.5 pr-3 pt-mono text-[var(--pt-ink-soft)]">{row.recIn}</td>
                  <td className="py-1.5 pr-3 pt-mono font-semibold text-[var(--pt-ink)]">
                    {row.recOut}
                  </td>
                  <td className="py-1.5 pr-3 text-right pt-mono text-[var(--pt-ink-muted)]">
                    {row.durFrames.toLocaleString()}
                  </td>
                  <td className="py-1.5 text-right">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => setClips((prev) => prev.filter((c) => c.id !== row.id))}
                      disabled={clips.length <= 1}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ToolButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-[var(--pt-ink)]">
            <Film className="h-4 w-4 text-[var(--pt-accent)]" />
            <span>{t.totalRuntime}</span>
          </span>
          <div className="flex flex-wrap items-center gap-3 pt-mono">
            <span className="font-bold text-[var(--pt-accent)]">{sequence.totalTc}</span>
            <span className="text-[var(--pt-ink-muted)]">
              {sequence.totalFrames.toLocaleString()} f
            </span>
            <span className="text-[var(--pt-ink-soft)]">
              {formatWallClock(sequence.totalSec)}
            </span>
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
