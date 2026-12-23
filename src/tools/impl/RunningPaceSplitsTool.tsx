import {
  Activity,
  Download,
  Flag,
  Gauge,
  Sparkles,
  Timer,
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

const KM_PER_MILE = 1.609344

interface RacePreset {
  id: string
  km: number
  en: string
  zh: string
  ja: string
}

const RACE_PRESETS: RacePreset[] = [
  { id: '1500m', km: 1.5, en: '1500m', zh: '1500 米', ja: '1500m' },
  { id: '5k', km: 5, en: '5K', zh: '5 公里', ja: '5km' },
  { id: '10k', km: 10, en: '10K', zh: '10 公里', ja: '10km' },
  { id: '15k', km: 15, en: '15K', zh: '15 公里', ja: '15km' },
  { id: 'half', km: 21.0975, en: 'Half Marathon', zh: '半程马拉松 (21.1K)', ja: 'ハーフマラソン (21.1km)' },
  { id: 'full', km: 42.195, en: 'Marathon', zh: '全程马拉松 (42.2K)', ja: 'フルマラソン (42.2km)' },
  { id: '50k', km: 50, en: '50K Ultra', zh: '50K 越野/超马', ja: '50km ウルトラ' },
]

interface QuickGoal {
  label: string
  km: number
  sec: number
}

const QUICK_GOALS: QuickGoal[] = [
  { label: 'Sub-20 5K', km: 5, sec: 19 * 60 + 55 },
  { label: 'Sub-45 10K', km: 10, sec: 44 * 60 + 50 },
  { label: 'Sub-1:45 Half', km: 21.0975, sec: 104 * 60 + 45 },
  { label: 'Sub-3:00 Marathon (BQ)', km: 42.195, sec: 179 * 60 + 30 },
  { label: 'Sub-4:00 Marathon', km: 42.195, sec: 239 * 60 + 30 },
]

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rem = s % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

function formatPace(secPerUnit: number): string {
  if (!Number.isFinite(secPerUnit) || secPerUnit <= 0) return '—'
  const rounded = Math.round(secPerUnit)
  const m = Math.floor(rounded / 60)
  const s = rounded % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

interface CopyBundle {
  goalsTitle: string
  goalsEyebrow: string
  inputTitle: string
  inputEyebrow: string
  modeLabel: string
  modeByTime: string
  modeByPace: string
  unitLabel: string
  unitKm: string
  unitMi: string
  distanceLabel: string
  customDistLabel: string
  hours: string
  minutes: string
  seconds: string
  paceMin: string
  paceSec: string
  strategyLabel: string
  strategyNeg: string
  strategyEven: string
  strategyPos: string
  statFinish: string
  statPaceKm: string
  statPaceMi: string
  statSpeed: string
  zonesTitle: string
  zonesEyebrow: string
  zoneNames: [string, string, string, string, string]
  zoneDescs: [string, string, string, string, string]
  predictorTitle: string
  predictorEyebrow: string
  colDistance: string
  colPredictedTime: string
  colPaceKm: string
  colPaceMi: string
  splitsTitle: string
  splitsEyebrow: string
  colSplit: string
  colSegPace: string
  colCumulative: string
  colDelta: string
  copyMd: string
  exportCsv: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    goalsTitle: 'Popular Race Goals',
    goalsEyebrow: 'ONE-CLICK BENCHMARK PRESETS',
    inputTitle: 'Distance, Target Time / Pace & Split Strategy',
    inputEyebrow: 'BIDIRECTIONAL PACE ENGINE · NEGATIVE / EVEN / POSITIVE SPLITS',
    modeLabel: 'Calculate From',
    modeByTime: 'Target Finish Time → Pace',
    modeByPace: 'Target Pace → Finish Time',
    unitLabel: 'Split Unit',
    unitKm: 'Kilometers (min/km)',
    unitMi: 'Miles (min/mi)',
    distanceLabel: 'Race Distance',
    customDistLabel: 'Distance (km)',
    hours: 'Hours',
    minutes: 'Minutes',
    seconds: 'Seconds',
    paceMin: 'Pace Min',
    paceSec: 'Pace Sec',
    strategyLabel: 'Pacing Strategy (Second Half vs First Half)',
    strategyNeg: 'Negative Split (Faster Finish)',
    strategyEven: 'Even Split (Steady Pace)',
    strategyPos: 'Positive Split (Faster Start)',
    statFinish: 'Finish Time',
    statPaceKm: 'Avg Pace (/km)',
    statPaceMi: 'Avg Pace (/mi)',
    statSpeed: 'Avg Speed',
    zonesTitle: '5 Training Pace Zones',
    zonesEyebrow: 'DERIVED FROM YOUR EQUIVALENT 10K THRESHOLD SPEED',
    zoneNames: [
      'Z1 · Recovery / Easy',
      'Z2 · Aerobic Base',
      'Z3 · Marathon Pace',
      'Z4 · Lactate Threshold (Tempo)',
      'Z5 · VO2max Interval',
    ],
    zoneDescs: [
      'Conversational effort, active recovery & easy miles',
      'Endurance foundation & long-run cruise zone',
      'Sustained marathon race rhythm',
      'Comfortably hard ~60 min threshold pace',
      'Fast 400m–1200m track repeats',
    ],
    predictorTitle: 'Riegel Equivalent Race Time Predictor',
    predictorEyebrow: 'T2 = T1 × (D2 / D1)^1.06 · CROSS-DISTANCE PROJECTION',
    colDistance: 'Race',
    colPredictedTime: 'Predicted Finish',
    colPaceKm: 'Pace /km',
    colPaceMi: 'Pace /mi',
    splitsTitle: 'Kilometer / Mile Pace Band & Split Table',
    splitsEyebrow: 'CUMULATIVE RACE CLOCK & SEGMENT PACING',
    colSplit: 'Split',
    colSegPace: 'Segment Pace',
    colCumulative: 'Cumulative Time',
    colDelta: 'vs. Even',
    copyMd: 'Copy Markdown',
    exportCsv: 'Export CSV',
  },
  'zh-CN': {
    goalsTitle: '热门马拉松与路跑破速目标',
    goalsEyebrow: '一键加载经典完赛配速模板',
    inputTitle: '距离、目标成绩 / 配速与分段策略',
    inputEyebrow: '双向配速换算 · 支持负配速（后程加速）/ 匀速 / 正配速',
    modeLabel: '计算方向',
    modeByTime: '按目标完赛时间 → 算配速',
    modeByPace: '按目标配速 → 算完赛时间',
    unitLabel: '分段单位',
    unitKm: '公里（分/公里）',
    unitMi: '英里（分/英里）',
    distanceLabel: '赛事距离预设',
    customDistLabel: '自定义距离 (km)',
    hours: '小时',
    minutes: '分钟',
    seconds: '秒',
    paceMin: '配速（分）',
    paceSec: '配速（秒）',
    strategyLabel: '前后半程配速策略',
    strategyNeg: '负配速（前稳后快）',
    strategyEven: '全程匀速',
    strategyPos: '正配速（前快后稳）',
    statFinish: '预计完赛时间',
    statPaceKm: '平均配速 (/km)',
    statPaceMi: '平均配速 (/mi)',
    statSpeed: '平均时速',
    zonesTitle: '5 级科学训练配速区间',
    zonesEyebrow: '基于当前能力等效乳酸阈值自动推算',
    zoneNames: [
      'Z1 · 轻松恢复跑 (E)',
      'Z2 · 有氧耐力基础',
      'Z3 · 马拉松专项配速 (M)',
      'Z4 · 乳酸阈值节奏跑 (T)',
      'Z5 · 最大摄氧量间歇 (I)',
    ],
    zoneDescs: [
      '可轻松聊天，用于排酸恢复与日常慢跑',
      '有氧底盘积累与周末长距离拉练',
      '全马目标比赛巡航配速',
      '约 1 小时全力持续奔跑的舒适偏难区间',
      '操场 400m–1200m 高强度间歇跑',
    ],
    predictorTitle: 'Riegel 跨距离完赛成绩预测表',
    predictorEyebrow: '公式 T2 = T1 × (D2 / D1)^1.06 · 评估各距离等效成绩',
    colDistance: '项目距离',
    colPredictedTime: '预测完赛时间',
    colPaceKm: '配速 /km',
    colPaceMi: '配速 /mi',
    splitsTitle: '逐公里 / 逐英里分段配速手环表',
    splitsEyebrow: '含每段目标配速、累计用时与相对匀速偏差',
    colSplit: '分段',
    colSegPace: '本段配速',
    colCumulative: '累计时间',
    colDelta: '较匀速差',
    copyMd: '复制 Markdown',
    exportCsv: '导出 CSV 手环表',
  },
  ja: {
    goalsTitle: '定番レース目標プリセット',
    goalsEyebrow: 'サブ3・サブ4 などの目標ペースを即座に計算',
    inputTitle: '距離・目標タイム / ペース＆スプリット戦略',
    inputEyebrow: '双方向ペース換算 · ネガティブ / イーブン / ポジティブ対応',
    modeLabel: '計算モード',
    modeByTime: '目標タイム → ペース計算',
    modeByPace: '目標ペース → 完走タイム計算',
    unitLabel: 'スプリット単位',
    unitKm: 'キロメートル (分/km)',
    unitMi: 'マイル (分/mi)',
    distanceLabel: 'レース距離',
    customDistLabel: '距離 (km)',
    hours: '時間',
    minutes: '分',
    seconds: '秒',
    paceMin: 'ペース(分)',
    paceSec: 'ペース(秒)',
    strategyLabel: '前後半ペース配分戦略',
    strategyNeg: 'ネガティブスプリット（後半上げ）',
    strategyEven: 'イーブンペース（均等）',
    strategyPos: 'ポジティブスプリット（前半貯金）',
    statFinish: '完走タイム',
    statPaceKm: '平均ペース (/km)',
    statPaceMi: '平均ペース (/mi)',
    statSpeed: '平均時速',
    zonesTitle: '5 段階トレーニングペースゾーン',
    zonesEyebrow: '現在の走力（10km 等価閾値）から自動算出',
    zoneNames: [
      'Z1 · リカバリー / Eペース',
      'Z2 · 有酸素ベース / ジョグ',
      'Z3 · マラソンペース (M)',
      'Z4 · 乳酸閾値テンポ走 (T)',
      'Z5 · VO2max インターバル (I)',
    ],
    zoneDescs: [
      '会話できる強度・疲労抜きジョグ',
      '有酸素持久力づくり＆ロング走',
      'フルマラソン本番の巡航リズム',
      '約 60 分維持できるややきつい閾値走',
      '400m〜1200m のトラックインターバル',
    ],
    predictorTitle: 'リーゲル式（Riegel）距離別予測タイム',
    predictorEyebrow: 'T2 = T1 × (D2 / D1)^1.06 による等価走力予測',
    colDistance: '種目',
    colPredictedTime: '予測タイム',
    colPaceKm: 'ペース /km',
    colPaceMi: 'ペース /mi',
    splitsTitle: 'ラップ表＆ペースバンド（1km / 1mi 毎）',
    splitsEyebrow: '各区間の設定ペース・通過タイム・イーブン比差分',
    colSplit: '区間',
    colSegPace: '区間ペース',
    colCumulative: '通過タイム',
    colDelta: '均等比',
    copyMd: 'Markdown コピー',
    exportCsv: 'CSV 書出し',
  },
}

export function RunningPaceSplitsTool() {
  const copy = useLocalizedCopy(COPY)
  const localeKey: 'en' | 'zh' | 'ja' =
    copy === COPY['zh-CN'] ? 'zh' : copy === COPY.ja ? 'ja' : 'en'

  const [mode, setMode] = useState<'time' | 'pace'>('time')
  const [unit, setUnit] = useState<'km' | 'mi'>('km')
  const [distanceKm, setDistanceKm] = useState<number>(42.195)
  const [hours, setHours] = useState<number>(3)
  const [minutes, setMinutes] = useState<number>(59)
  const [seconds, setSeconds] = useState<number>(30)
  const [paceMin, setPaceMin] = useState<number>(5)
  const [paceSec, setPaceSec] = useState<number>(40)
  // Negative values = negative split (e.g. -3 means start 1.5% slower, finish 1.5% faster)
  const [splitBiasPct, setSplitBiasPct] = useState<number>(-2)

  const applyGoal = (goal: QuickGoal) => {
    setMode('time')
    setDistanceKm(goal.km)
    const h = Math.floor(goal.sec / 3600)
    const m = Math.floor((goal.sec % 3600) / 60)
    const s = Math.round(goal.sec % 60)
    setHours(h)
    setMinutes(m)
    setSeconds(s)
  }

  const core = useMemo(() => {
    const safeKm = Math.max(0.2, Math.min(250, distanceKm || 10))
    const safeMi = safeKm / KM_PER_MILE

    let totalSec: number
    let secPerKm: number
    if (mode === 'time') {
      totalSec = Math.max(10, hours * 3600 + minutes * 60 + seconds)
      secPerKm = totalSec / safeKm
    } else {
      const inputUnitPace = Math.max(60, paceMin * 60 + paceSec)
      secPerKm = unit === 'km' ? inputUnitPace : inputUnitPace / KM_PER_MILE
      totalSec = secPerKm * safeKm
    }

    const secPerMi = secPerKm * KM_PER_MILE
    const kmh = 3600 / secPerKm
    const mph = kmh / KM_PER_MILE

    // Riegel 10K equivalent pace for training zone calibration
    const eq10kSec = totalSec * Math.pow(10 / safeKm, 1.06)
    const eq10kPaceKm = eq10kSec / 10

    const zones = [
      { multLow: 1.24, multHigh: 1.35, color: 'bg-sky-500' },
      { multLow: 1.14, multHigh: 1.24, color: 'bg-emerald-500' },
      { multLow: 1.04, multHigh: 1.12, color: 'bg-amber-500' },
      { multLow: 0.97, multHigh: 1.03, color: 'bg-orange-500' },
      { multLow: 0.88, multHigh: 0.95, color: 'bg-rose-500' },
    ].map((z, idx) => ({
      name: copy.zoneNames[idx],
      desc: copy.zoneDescs[idx],
      color: z.color,
      kmRange: `${formatPace(eq10kPaceKm * z.multLow)} – ${formatPace(eq10kPaceKm * z.multHigh)} /km`,
      miRange: `${formatPace(eq10kPaceKm * z.multLow * KM_PER_MILE)} – ${formatPace(eq10kPaceKm * z.multHigh * KM_PER_MILE)} /mi`,
    }))

    const predictions = RACE_PRESETS.map((r) => {
      const predSec = totalSec * Math.pow(r.km / safeKm, 1.06)
      const pKm = predSec / r.km
      return {
        ...r,
        predSec,
        paceKm: pKm,
        paceMi: pKm * KM_PER_MILE,
      }
    })

    // Generate unit splits with linear strategy gradient preserving exact totalSec
    const totalUnits = unit === 'km' ? safeKm : safeMi
    const fullCount = Math.floor(totalUnits)
    const remainder = totalUnits - fullCount
    const segments: Array<{ label: string; distUnits: number; midRatio: number }> = []
    for (let i = 1; i <= fullCount; i++) {
      segments.push({
        label: `${i} ${unit}`,
        distUnits: 1,
        midRatio: (i - 0.5) / totalUnits,
      })
    }
    if (remainder > 0.02 || (remainder > 1e-6 && segments.length === 0)) {
      segments.push({
        label: `${totalUnits.toFixed(2)} ${unit} (Finish)`,
        distUnits: remainder,
        midRatio: (fullCount + remainder * 0.5) / totalUnits,
      })
    } else if (remainder > 1e-6 && segments.length > 0) {
      const last = segments[segments.length - 1]
      const combinedDist = last.distUnits + remainder
      last.label = `${totalUnits.toFixed(2)} ${unit} (Finish)`
      last.distUnits = combinedDist
      last.midRatio = (fullCount - 1 + combinedDist * 0.5) / totalUnits
    }

    // Weight factor: splitBiasPct < 0 => slower start, faster finish
    // For midpoint r in [0, 1], factor = 1 + (r - 0.5) * (splitBiasPct / 100)
    // Wait: if negative split (splitBiasPct = -4), start (r=0) should be SLOWER (higher pace sec -> +2%), end (r=1) FASTER (lower pace sec -> -2%)
    const rawWeights = segments.map((seg) => {
      const mult = 1 + (seg.midRatio - 0.5) * (splitBiasPct / 100)
      return seg.distUnits * mult
    })
    const weightSum = rawWeights.reduce((a, b) => a + b, 0)
    const unitEvenPace = totalSec / totalUnits

    let cumSec = 0
    let cumDist = 0
    const splits = segments.map((seg, idx) => {
      const segSec = totalSec * (rawWeights[idx] / weightSum)
      const segPace = segSec / seg.distUnits
      cumSec += segSec
      cumDist += seg.distUnits
      const evenCum = cumDist * unitEvenPace
      const deltaSec = Math.round(cumSec - evenCum)
      return {
        label: seg.label,
        segPace,
        cumSec,
        deltaSec,
      }
    })

    return {
      safeKm,
      totalSec,
      secPerKm,
      secPerMi,
      kmh,
      mph,
      zones,
      predictions,
      splits,
    }
  }, [copy.zoneDescs, copy.zoneNames, distanceKm, hours, minutes, mode, paceMin, paceSec, seconds, splitBiasPct, unit])

  const markdownTable = useMemo(() => {
    const head = `| ${copy.colSplit} | ${copy.colSegPace} (/${unit}) | ${copy.colCumulative} | ${copy.colDelta} |\n| :--- | :---: | :---: | :---: |`
    const body = core.splits.map(
      (s) =>
        `| ${s.label} | ${formatPace(s.segPace)} | ${formatClock(s.cumSec)} | ${s.deltaSec > 0 ? `+${s.deltaSec}s` : `${s.deltaSec}s`} |`,
    )
    return [head, ...body].join('\n')
  }, [copy.colCumulative, copy.colDelta, copy.colSegPace, copy.colSplit, core.splits, unit])

  const handleExportCsv = () => {
    const lines = [
      `Split,Segment Pace (/${unit}),Cumulative Time,Delta vs Even (s)`,
      ...core.splits.map(
        (s) => `"${s.label}","${formatPace(s.segPace)}","${formatClock(s.cumSec)}",${s.deltaSec}`,
      ),
    ]
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `race-pace-band-${core.safeKm.toFixed(1)}km.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  const strategyDesc =
    splitBiasPct < 0
      ? `${copy.strategyNeg} (${splitBiasPct}%)`
      : splitBiasPct > 0
        ? `${copy.strategyPos} (+${splitBiasPct}%)`
        : copy.strategyEven

  return (
    <div className="space-y-4">
      {/* Quick Goals */}
      <ToolPanel title={copy.goalsTitle} eyebrow={copy.goalsEyebrow}>
        <div className="flex flex-wrap gap-2">
          {QUICK_GOALS.map((g) => (
            <ToolButton key={g.label} variant="secondary" size="sm" onClick={() => applyGoal(g)}>
              <Sparkles className="h-3.5 w-3.5" />
              {g.label}
            </ToolButton>
          ))}
        </div>
      </ToolPanel>

      {/* Main Calculator Controls */}
      <ToolPanel title={copy.inputTitle} eyebrow={copy.inputEyebrow}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <ToolField label={copy.modeLabel}>
            <ToolSelect value={mode} onChange={(e) => setMode(e.target.value as 'time' | 'pace')}>
              <option value="time">{copy.modeByTime}</option>
              <option value="pace">{copy.modeByPace}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.unitLabel}>
            <ToolSelect value={unit} onChange={(e) => setUnit(e.target.value as 'km' | 'mi')}>
              <option value="km">{copy.unitKm}</option>
              <option value="mi">{copy.unitMi}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.customDistLabel}>
            <ToolInput
              type="number"
              min={0.4}
              max={250}
              step={0.1}
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value) || 0)}
              className="pt-mono"
            />
          </ToolField>
        </div>

        {/* Distance Preset Pills */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {RACE_PRESETS.map((r) => (
            <ToolButton
              key={r.id}
              size="sm"
              variant={Math.abs(distanceKm - r.km) < 0.05 ? 'primary' : 'ghost'}
              onClick={() => setDistanceKm(r.km)}
            >
              <Flag className="h-3 w-3" />
              {r[localeKey]}
            </ToolButton>
          ))}
        </div>

        {/* Time or Pace Inputs */}
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--pt-border-subtle)] pt-4 md:grid-cols-2">
          {mode === 'time' ? (
            <div className="grid grid-cols-3 gap-2">
              <ToolField label={copy.hours}>
                <ToolInput
                  type="number"
                  min={0}
                  max={48}
                  value={hours}
                  onChange={(e) => setHours(Math.max(0, Number(e.target.value) || 0))}
                  className="pt-mono"
                />
              </ToolField>
              <ToolField label={copy.minutes}>
                <ToolInput
                  type="number"
                  min={0}
                  max={59}
                  value={minutes}
                  onChange={(e) => setMinutes(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                  className="pt-mono"
                />
              </ToolField>
              <ToolField label={copy.seconds}>
                <ToolInput
                  type="number"
                  min={0}
                  max={59}
                  value={seconds}
                  onChange={(e) => setSeconds(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                  className="pt-mono"
                />
              </ToolField>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <ToolField label={`${copy.paceMin} (/${unit})`}>
                <ToolInput
                  type="number"
                  min={2}
                  max={25}
                  value={paceMin}
                  onChange={(e) => setPaceMin(Math.max(1, Number(e.target.value) || 1))}
                  className="pt-mono"
                />
              </ToolField>
              <ToolField label={`${copy.paceSec} (/${unit})`}>
                <ToolInput
                  type="number"
                  min={0}
                  max={59}
                  value={paceSec}
                  onChange={(e) => setPaceSec(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                  className="pt-mono"
                />
              </ToolField>
            </div>
          )}

          <ToolField label={copy.strategyLabel} hint={strategyDesc}>
            <input
              type="range"
              min={-6}
              max={6}
              step={0.5}
              value={splitBiasPct}
              onChange={(e) => setSplitBiasPct(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
            <div className="flex justify-between pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
              <span>-6% Negative</span>
              <span>0% Even</span>
              <span>+6% Positive</span>
            </div>
          </ToolField>
        </div>

        {/* Summary Stat Tiles */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <StatTile label={copy.statFinish} value={formatClock(core.totalSec)} sub={`${core.safeKm.toFixed(2)} km`} />
          <StatTile label={copy.statPaceKm} value={`${formatPace(core.secPerKm)} /km`} />
          <StatTile label={copy.statPaceMi} value={`${formatPace(core.secPerMi)} /mi`} />
          <StatTile
            label={copy.statSpeed}
            value={`${core.kmh.toFixed(2)} km/h`}
            sub={`${core.mph.toFixed(2)} mph`}
          />
        </div>
      </ToolPanel>

      {/* Training Pace Zones */}
      <ToolPanel title={copy.zonesTitle} eyebrow={copy.zonesEyebrow}>
        <div className="space-y-2.5">
          {core.zones.map((z, idx) => (
            <div
              key={z.name}
              className="flex flex-col justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-2.5">
                <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${z.color}`} />
                <div>
                  <div className="text-xs font-bold text-[var(--pt-ink)]">{z.name}</div>
                  <div className="text-xs text-[var(--pt-ink-muted)]">{z.desc}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <ToolBadge tone={idx >= 3 ? 'accent' : idx === 2 ? 'accent2' : 'neutral'}>
                  {z.kmRange}
                </ToolBadge>
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">{z.miRange}</span>
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>

      {/* Riegel Equivalent Race Predictor */}
      <ToolPanel title={copy.predictorTitle} eyebrow={copy.predictorEyebrow}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                <th className="py-2 pr-3">{copy.colDistance}</th>
                <th className="py-2 pr-3 pt-mono">{copy.colPredictedTime}</th>
                <th className="py-2 pr-3 pt-mono">{copy.colPaceKm}</th>
                <th className="py-2 pt-mono">{copy.colPaceMi}</th>
              </tr>
            </thead>
            <tbody>
              {core.predictions.map((p) => {
                const isCurrent = Math.abs(p.km - core.safeKm) < 0.05
                return (
                  <tr
                    key={p.id}
                    className={`border-b border-[var(--pt-border-subtle)] ${
                      isCurrent ? 'bg-[var(--pt-accent)]/10 font-bold' : ''
                    }`}
                  >
                    <td className="py-2 pr-3 text-[var(--pt-ink)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Activity className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                        {p[localeKey]}
                      </span>
                    </td>
                    <td className="py-2 pr-3 pt-mono text-[var(--pt-ink)]">{formatClock(p.predSec)}</td>
                    <td className="py-2 pr-3 pt-mono text-[var(--pt-ink-soft)]">
                      {formatPace(p.paceKm)} /km
                    </td>
                    <td className="py-2 pt-mono text-[var(--pt-ink-soft)]">
                      {formatPace(p.paceMi)} /mi
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </ToolPanel>

      {/* Full Split Pace Band Table */}
      <ToolPanel
        title={copy.splitsTitle}
        eyebrow={copy.splitsEyebrow}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={markdownTable} label={copy.copyMd} />
            <ToolButton variant="primary" size="sm" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              {copy.exportCsv}
            </ToolButton>
          </div>
        }
      >
        <div className="max-h-96 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[var(--pt-surface)]">
              <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                <th className="py-2 pr-3">{copy.colSplit}</th>
                <th className="py-2 pr-3 pt-mono">
                  <span className="inline-flex items-center gap-1">
                    <Gauge className="h-3 w-3" />
                    {copy.colSegPace} (/{unit})
                  </span>
                </th>
                <th className="py-2 pr-3 pt-mono">
                  <span className="inline-flex items-center gap-1">
                    <Timer className="h-3 w-3" />
                    {copy.colCumulative}
                  </span>
                </th>
                <th className="py-2 text-right pt-mono">{copy.colDelta}</th>
              </tr>
            </thead>
            <tbody>
              {core.splits.map((s) => (
                <tr key={s.label} className="border-b border-[var(--pt-border-subtle)]">
                  <td className="py-1.5 pr-3 pt-mono font-semibold text-[var(--pt-ink)]">
                    {s.label}
                  </td>
                  <td className="py-1.5 pr-3 pt-mono text-[var(--pt-ink)]">
                    {formatPace(s.segPace)}
                  </td>
                  <td className="py-1.5 pr-3 pt-mono font-bold text-[var(--pt-accent)]">
                    {formatClock(s.cumSec)}
                  </td>
                  <td className="py-1.5 text-right pt-mono text-[var(--pt-ink-muted)]">
                    {s.deltaSec === 0
                      ? '0s'
                      : s.deltaSec > 0
                        ? `+${s.deltaSec}s`
                        : `${s.deltaSec}s`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ToolPanel>
    </div>
  )
}
