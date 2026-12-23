import {
  AlarmClock,
  Coffee,
  Download,
  Moon,
  Sparkles,
  Sun,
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
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Mode = 'wake-at' | 'sleep-at' | 'nap-caffeine'

interface CycleSlot {
  cycles: number
  sleepMinutes: number
  targetTimeMin: number
  quality: 'optimal' | 'good' | 'minimum'
}

interface CaffeineDrink {
  id: string
  mg: number
  en: string
  zh: string
  ja: string
}

const CAFFEINE_DRINKS: CaffeineDrink[] = [
  { id: 'espresso', mg: 64, en: 'Single Espresso (64 mg)', zh: '单份意式浓缩 (64 mg)', ja: 'エスプレッソ 1ショット (64 mg)' },
  { id: 'latte', mg: 128, en: 'Double Latte / Americano (128 mg)', zh: '双份拿铁 / 美式 (128 mg)', ja: 'ダブルラテ・アメリカーノ (128 mg)' },
  { id: 'pourover', mg: 150, en: 'Pour-Over / Drip Coffee (150 mg)', zh: '手冲 / 美式滤泡咖啡 (150 mg)', ja: 'ハンドドリップコーヒー (150 mg)' },
  { id: 'coldbrew', mg: 200, en: 'Cold Brew 350ml (200 mg)', zh: '冷萃咖啡 350ml (200 mg)', ja: 'コールドブリュー 350ml (200 mg)' },
  { id: 'matcha', mg: 70, en: 'Matcha Latte (70 mg)', zh: '抹茶拿铁 (70 mg)', ja: '抹茶ラテ (70 mg)' },
  { id: 'blacktea', mg: 48, en: 'Black / Oolong Tea (48 mg)', zh: '红茶 / 乌龙茶 (48 mg)', ja: '紅茶・烏龍茶 (48 mg)' },
  { id: 'energy', mg: 160, en: 'Energy Drink 500ml (160 mg)', zh: '能量饮料 500ml (160 mg)', ja: 'エナジードリンク (160 mg)' },
]

function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':')
  const h = Number.parseInt(hStr ?? '7', 10)
  const m = Number.parseInt(mStr ?? '0', 10)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 7 * 60
  return ((h * 60 + m) % 1440 + 1440) % 1440
}

function formatMinutes(totalMin: number, use24h: boolean): string {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440
  const h = Math.floor(norm / 60)
  const m = norm % 60
  if (use24h) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  }
  const suffix = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`
}

function formatDurationHM(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

function currentTimeHHMM(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function downloadBedtimeIcs(
  bedtimeMin: number,
  wakeMin: number,
  cycles: number,
  mode: 'wake-at' | 'sleep-at',
) {
  const now = new Date()
  const nowMinuteMs = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    now.getHours(),
    now.getMinutes(),
    0,
    0,
  ).getTime()

  const normBed = ((Math.round(bedtimeMin) % 1440) + 1440) % 1440
  const bedH = Math.floor(normBed / 60)
  const bedM = normBed % 60
  const bedStart = new Date(now)
  bedStart.setHours(bedH, bedM, 0, 0)
  if (bedStart.getTime() < nowMinuteMs) bedStart.setDate(bedStart.getDate() + 1)

  const isWakeEvent = mode === 'sleep-at'
  const start = isWakeEvent
    ? new Date(bedStart.getTime() + Math.round(wakeMin - bedtimeMin) * 60 * 1000)
    : bedStart
  const end = new Date(start.getTime() + 15 * 60 * 1000)
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')

  const summary = isWakeEvent
    ? `Wake-Up Alarm (${cycles} Sleep Cycles · Bedtime ${formatMinutes(bedtimeMin, true)})`
    : `Bedtime (${cycles} Sleep Cycles → Wake ${formatMinutes(wakeMin, true)})`
  const description = isWakeEvent
    ? `Wake up cleanly at the end of ${cycles} complete sleep cycles.`
    : 'Wind down and head to bed to wake cleanly at the end of a REM cycle.'
  const alarmTrigger = isWakeEvent ? 'TRIGGER:PT0M' : 'TRIGGER:-PT15M'
  const alarmDesc = isWakeEvent ? 'Wake-Up Alarm' : 'Bedtime in 15 minutes'

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PaneTool//Sleep Cycle Calculator//EN',
    'BEGIN:VEVENT',
    `UID:panetool-sleep-${Date.now()}@panetool.com`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    alarmTrigger,
    'ACTION:DISPLAY',
    `DESCRIPTION:${alarmDesc}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = isWakeEvent ? `wakeup-${cycles}cycles.ics` : `bedtime-${cycles}cycles.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

interface CopyBundle {
  modes: Record<Mode, string>
  wakeInputLabel: string
  sleepInputLabel: string
  sleepNowBtn: string
  onsetLabel: string
  cycleLenLabel: string
  clockFormatLabel: string
  resultsTitleWake: string
  resultsTitleSleep: string
  resultsEyebrow: string
  qualityOptimal: string
  qualityGood: string
  qualityMin: string
  cyclesUnit: string
  exportIcs: string
  copyPlan: string
  hypnoTitle: string
  hypnoEyebrow: string
  stageAwake: string
  stageRem: string
  stageLight: string
  stageDeep: string
  napTitle: string
  napEyebrow: string
  nap20Name: string
  nap20Desc: string
  nap60Name: string
  nap60Desc: string
  nap90Name: string
  nap90Desc: string
  caffeineTitle: string
  caffeineEyebrow: string
  drinkLabel: string
  cupsLabel: string
  drinkTimeLabel: string
  bedTimeRefLabel: string
  halfLifeLabel: string
  statIntakeMg: string
  statBedtimeMg: string
  statCutoffTime: string
  statClearance: string
  safeTag: string
  cautionTag: string
  highTag: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    modes: {
      'wake-at': 'I Need to Wake Up At…',
      'sleep-at': 'I Am Going to Sleep At…',
      'nap-caffeine': 'Power Naps & Caffeine Cutoff',
    },
    wakeInputLabel: 'Target Wake-Up Time',
    sleepInputLabel: 'Target Bedtime',
    sleepNowBtn: 'Use Current Time (Sleep Now)',
    onsetLabel: 'Fall-Asleep Latency (min)',
    cycleLenLabel: 'Cycle Length (min)',
    clockFormatLabel: 'Clock Display',
    resultsTitleWake: 'Recommended Bedtimes',
    resultsTitleSleep: 'Recommended Wake-Up Alarms',
    resultsEyebrow: 'WAKE AT THE END OF A COMPLETE NREM + REM CYCLE TO AVOID GROGGINESS',
    qualityOptimal: 'Optimal (7.5–9h)',
    qualityGood: 'Solid (6h)',
    qualityMin: 'Short Recovery',
    cyclesUnit: 'cycles',
    exportIcs: 'Add .ics Reminder',
    copyPlan: 'Copy Schedule',
    hypnoTitle: '5-Cycle Sleep Architecture Hypnogram',
    hypnoEyebrow: 'DEEP SLEEP (N3) DOMINATES EARLY CYCLES · REM EXPANDS BEFORE DAWN',
    stageAwake: 'Awake',
    stageRem: 'REM',
    stageLight: 'Light (N1/N2)',
    stageDeep: 'Deep (N3)',
    napTitle: 'Science-Backed Power Nap Windows (Starting From Bedtime/Now)',
    napEyebrow: 'INCLUDES FALL-ASLEEP LATENCY BUFFER',
    nap20Name: 'NASA Power Nap (20 min)',
    nap20Desc: 'Boosts alertness & reaction time without entering deep slow-wave sleep inertia.',
    nap60Name: 'Memory Consolidation Nap (60 min)',
    nap60Desc: 'Includes slow-wave deep sleep for facts & names; mild grogginess for 10 min after.',
    nap90Name: 'Full Cycle Recovery Nap (90 min)',
    nap90Desc: 'Complete Light + Deep + REM cycle for creativity & emotional reset with easy wake-up.',
    caffeineTitle: 'Caffeine Half-Life Decay & Cutoff Calculator',
    caffeineEyebrow: 'EXPONENTIAL DECAY MODEL · TARGET < 50 MG AT BEDTIME',
    drinkLabel: 'Beverage Preset',
    cupsLabel: 'Servings',
    drinkTimeLabel: 'Last Drink Time',
    bedTimeRefLabel: 'Planned Bedtime',
    halfLifeLabel: 'Personal Half-Life (hours)',
    statIntakeMg: 'Total Caffeine',
    statBedtimeMg: 'Remaining at Bedtime',
    statCutoffTime: 'Safe Cutoff Time',
    statClearance: 'Bedtime Impact',
    safeTag: 'Low (< 50 mg)',
    cautionTag: 'Moderate (50–100 mg)',
    highTag: 'High (> 100 mg)',
  },
  'zh-CN': {
    modes: {
      'wake-at': '我想在几点起床…',
      'sleep-at': '我打算几点睡觉…',
      'nap-caffeine': '科学午睡与咖啡因代谢',
    },
    wakeInputLabel: '目标起床时间',
    sleepInputLabel: '计划上床时间',
    sleepNowBtn: '设为现在（立刻去睡）',
    onsetLabel: '入睡所需时间（分钟）',
    cycleLenLabel: '单个周期时长（分钟）',
    clockFormatLabel: '时间制式',
    resultsTitleWake: '推荐上床入睡时间',
    resultsTitleSleep: '推荐最佳闹钟起床时间',
    resultsEyebrow: '在完整 NREM + REM 周期结束处醒来，避开深睡期起床头晕',
    qualityOptimal: '黄金推荐 (7.5–9h)',
    qualityGood: '高效精力 (6h)',
    qualityMin: '应急恢复',
    cyclesUnit: '个周期',
    exportIcs: '导出 .ics 提醒',
    copyPlan: '复制计划',
    hypnoTitle: '5 周期睡眠结构脑电阶段图（Hypnogram）',
    hypnoEyebrow: '前半夜以 N3 深睡修复为主 · 后半夜以 REM 梦境与记忆巩固为主',
    stageAwake: '清醒',
    stageRem: 'REM 快速眼动',
    stageLight: '浅睡 (N1/N2)',
    stageDeep: '深睡 (N3)',
    napTitle: '科学日间小睡窗口（按当前设定时间起算）',
    napEyebrow: '已自动计入入睡潜伏缓冲时间',
    nap20Name: 'NASA 能量小睡 (20 分钟)',
    nap20Desc: '停留在浅睡期，迅速恢复专注力与反应速度，醒后零昏沉。',
    nap60Name: '深度记忆小睡 (60 分钟)',
    nap60Desc: '进入慢波深睡帮助巩固记忆，醒后可能有约 10 分钟轻微困倦。',
    nap90Name: '完整单周期午睡 (90 分钟)',
    nap90Desc: '走完浅睡+深睡+REM 全阶段，情绪与创造力满血恢复且易醒。',
    caffeineTitle: '咖啡因半衰期代谢与戒断时刻表',
    caffeineEyebrow: '指数衰减模型 · 建议睡前体内残留低于 50 mg',
    drinkLabel: '饮品类型',
    cupsLabel: '杯数',
    drinkTimeLabel: '饮用时间',
    bedTimeRefLabel: '计划睡觉时间',
    halfLifeLabel: '个人代谢半衰期（小时）',
    statIntakeMg: '摄入总量',
    statBedtimeMg: '睡前体内残留',
    statCutoffTime: '最晚安全饮用时间',
    statClearance: '睡眠影响评估',
    safeTag: '低影响 (< 50 mg)',
    cautionTag: '轻度干扰 (50–100 mg)',
    highTag: '易失眠 (> 100 mg)',
  },
  ja: {
    modes: {
      'wake-at': '起床時間から逆算…',
      'sleep-at': '就寝時間から計算…',
      'nap-caffeine': 'パワーナップ＆カフェイン半減期',
    },
    wakeInputLabel: '目標起床時刻',
    sleepInputLabel: '就寝予定時刻',
    sleepNowBtn: '現在時刻に設定（今から寝る）',
    onsetLabel: '入眠までの時間（分）',
    cycleLenLabel: '1 サイクルの長さ（分）',
    clockFormatLabel: '時刻表記',
    resultsTitleWake: 'おすすめの就寝時刻',
    resultsTitleSleep: 'おすすめの起床アラーム時刻',
    resultsEyebrow: 'ノンレム＋レム睡眠サイクルの切れ目で目覚め、寝起きのだるさを軽減',
    qualityOptimal: '最適 (7.5–9h)',
    qualityGood: '標準 (6h)',
    qualityMin: '短時間回復',
    cyclesUnit: 'サイクル',
    exportIcs: '.ics リマインダー保存',
    copyPlan: 'スケジュールコピー',
    hypnoTitle: '5 サイクル睡眠段階ヒプノグラム',
    hypnoEyebrow: '前半は深いノンレム睡眠 (N3)、明け方にレム睡眠 (REM) が増加',
    stageAwake: '覚醒',
    stageRem: 'REM 睡眠',
    stageLight: '浅い睡眠 (N1/N2)',
    stageDeep: '深い睡眠 (N3)',
    napTitle: '科学的な昼寝（パワーナップ）起床目安',
    napEyebrow: '入眠バッファ時間込みで計算',
    nap20Name: 'NASA パワーナップ (20 分)',
    nap20Desc: '深い睡眠に入る前に起床し、慣性（だるさ）なしで集中力を回復。',
    nap60Name: '記憶定着ナップ (60 分)',
    nap60Desc: '徐波睡眠を含み記憶整理に有効。起床後 10 分ほどぼんやり感あり。',
    nap90Name: 'フルサイクル仮眠 (90 分)',
    nap90Desc: '1 サイクル完結で創造力と疲労をリセットし、すっきり起床可能。',
    caffeineTitle: 'カフェイン半減期＆最終摂取カットオフ計算',
    caffeineEyebrow: '指数減衰モデル · 就寝時の残存量 50 mg 未満が目安',
    drinkLabel: '飲み物プリセット',
    cupsLabel: '杯数',
    drinkTimeLabel: '飲んだ時刻',
    bedTimeRefLabel: '就寝予定時刻',
    halfLifeLabel: '代謝半減期（時間）',
    statIntakeMg: '総摂取量',
    statBedtimeMg: '就寝時残存量',
    statCutoffTime: '安全な最終摂取時刻',
    statClearance: '睡眠への影響',
    safeTag: '影響小 (< 50 mg)',
    cautionTag: 'やや注意 (50–100 mg)',
    highTag: '影響大 (> 100 mg)',
  },
}

export function SleepCycleCalculatorTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<Mode>('wake-at')
  const [timeInput, setTimeInput] = useState('07:00')
  const [onsetMin, setOnsetMin] = useState(14)
  const [cycleLen, setCycleLen] = useState(90)
  const [use24h, setUse24h] = useState(true)

  // Caffeine state
  const [drinkId, setDrinkId] = useState('pourover')
  const [cups, setCups] = useState(1)
  const [drinkTime, setDrinkTime] = useState('14:30')
  const [bedTimeRef, setBedTimeRef] = useState('23:00')
  const [halfLifeHours, setHalfLifeHours] = useState(5)

  const baseMin = useMemo(() => parseTimeToMinutes(timeInput), [timeInput])

  const slots: CycleSlot[] = useMemo(() => {
    const cycleCounts = [6, 5, 4, 3]
    return cycleCounts.map((c) => {
      const sleepMinutes = c * cycleLen
      const targetTimeMin =
        mode === 'wake-at'
          ? baseMin - sleepMinutes - onsetMin
          : baseMin + onsetMin + sleepMinutes
      const quality: CycleSlot['quality'] =
        c >= 5 ? 'optimal' : c === 4 ? 'good' : 'minimum'
      return { cycles: c, sleepMinutes, targetTimeMin, quality }
    })
  }, [baseMin, cycleLen, mode, onsetMin])

  const scheduleSummaryText = useMemo(() => {
    return slots
      .map(
        (s) =>
          `${formatMinutes(s.targetTimeMin, use24h)} — ${s.cycles} ${copy.cyclesUnit} (${formatDurationHM(s.sleepMinutes)})`,
      )
      .join('\n')
  }, [copy.cyclesUnit, slots, use24h])

  const caffeineStats = useMemo(() => {
    const drink = CAFFEINE_DRINKS.find((d) => d.id === drinkId) ?? CAFFEINE_DRINKS[2]
    const totalMg = drink.mg * Math.max(1, cups)
    const drinkMin = parseTimeToMinutes(drinkTime)
    const bedMin = parseTimeToMinutes(bedTimeRef)
    let diffMin = bedMin - drinkMin
    if (diffMin < 0) diffMin += 1440
    const hoursElapsed = diffMin / 60
    const remainingMg = totalMg * 0.5 ** (hoursElapsed / Math.max(1, halfLifeHours))

    // Time needed for totalMg to decay below 50 mg
    const hoursNeeded =
      totalMg <= 50 ? 0 : Math.log2(totalMg / 50) * Math.max(1, halfLifeHours)
    const cutoffMin = bedMin - Math.round(hoursNeeded * 60)
    const cutoffDayOffset = Math.floor(cutoffMin / 1440)

    return {
      totalMg,
      remainingMg,
      hoursElapsed,
      hoursNeeded,
      cutoffMin,
      cutoffDayOffset,
      impact: remainingMg < 50 ? 'safe' : remainingMg <= 100 ? 'caution' : 'high',
    }
  }, [bedTimeRef, cups, drinkId, drinkTime, halfLifeHours])

  // Build Hypnogram polyline for 5 cycles
  const hypnoPath = useMemo(() => {
    const totalW = 720
    const padL = 92
    const usableW = totalW - padL - 20
    const yAwake = 24
    const yRem = 62
    const yLight = 104
    const yDeep = 148

    const pts: Array<[number, number]> = [[0, yAwake]]
    const numCycles = 5
    for (let c = 0; c < numCycles; c++) {
      const cStart = c / numCycles
      const cSpan = 1 / numCycles
      const deepDepth = c < 2 ? yDeep : c === 2 ? yDeep - 10 : yLight + 12
      const remDur = 0.14 + c * 0.055
      pts.push([cStart + cSpan * 0.08, yLight])
      pts.push([cStart + cSpan * 0.24, deepDepth])
      pts.push([cStart + cSpan * (0.58 - remDur * 0.5), deepDepth])
      pts.push([cStart + cSpan * (0.72 - remDur * 0.4), yLight])
      pts.push([cStart + cSpan * (0.85 - remDur * 0.5), yRem])
      pts.push([cStart + cSpan * 0.96, yRem])
      pts.push([cStart + cSpan, c === numCycles - 1 ? yAwake : yLight - 14])
    }

    const mapped = pts
      .map(([t, y]) => `${(padL + t * usableW).toFixed(1)},${y.toFixed(1)}`)
      .join(' ')
    const wakeMarks = Array.from({ length: numCycles }, (_, i) => ({
      cycle: i + 1,
      x: padL + ((i + 1) / numCycles) * usableW,
    }))
    return { mapped, wakeMarks, padL, totalW, yAwake, yRem, yLight, yDeep }
  }, [])

  return (
    <div className="space-y-4">
      <ToolPanel>
        <div className="flex flex-wrap gap-2">
          {(['wake-at', 'sleep-at', 'nap-caffeine'] as Mode[]).map((m) => (
            <ToolButton
              key={m}
              variant={mode === m ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setMode(m)}
            >
              {m === 'wake-at' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : m === 'sleep-at' ? (
                <Moon className="h-3.5 w-3.5" />
              ) : (
                <Coffee className="h-3.5 w-3.5" />
              )}
              <span>{copy.modes[m]}</span>
            </ToolButton>
          ))}
        </div>
      </ToolPanel>

      {mode !== 'nap-caffeine' ? (
        <>
          <ToolPanel>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <ToolField
                label={mode === 'wake-at' ? copy.wakeInputLabel : copy.sleepInputLabel}
              >
                <div className="flex gap-2">
                  <ToolInput
                    type="time"
                    value={timeInput}
                    onChange={(e) => setTimeInput(e.target.value)}
                    className="flex-1 pt-mono text-sm"
                  />
                  {mode === 'sleep-at' && (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setTimeInput(currentTimeHHMM())}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Now</span>
                    </ToolButton>
                  )}
                </div>
              </ToolField>

              <ToolField label={`${copy.onsetLabel}: ${onsetMin} min`}>
                <input
                  type="range"
                  min={5}
                  max={45}
                  step={1}
                  value={onsetMin}
                  onChange={(e) => setOnsetMin(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={`${copy.cycleLenLabel}: ${cycleLen} min`}>
                <input
                  type="range"
                  min={80}
                  max={110}
                  step={5}
                  value={cycleLen}
                  onChange={(e) => setCycleLen(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--pt-accent)]"
                />
              </ToolField>

              <ToolField label={copy.clockFormatLabel}>
                <ToolSelect
                  value={use24h ? '24' : '12'}
                  onChange={(e) => setUse24h(e.target.value === '24')}
                >
                  <option value="24">24-hour (22:46)</option>
                  <option value="12">12-hour (10:46 PM)</option>
                </ToolSelect>
              </ToolField>
            </div>
          </ToolPanel>

          <ToolPanel
            title={mode === 'wake-at' ? copy.resultsTitleWake : copy.resultsTitleSleep}
            eyebrow={copy.resultsEyebrow}
            actions={<CopyButton value={scheduleSummaryText} label={copy.copyPlan} />}
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {slots.map((slot) => {
                const bedMin = mode === 'wake-at' ? slot.targetTimeMin : baseMin
                const wakeMin = mode === 'wake-at' ? baseMin : slot.targetTimeMin
                return (
                  <div
                    key={slot.cycles}
                    className={`flex flex-col justify-between rounded border p-3.5 ${
                      slot.quality === 'optimal'
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)]/8'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                    }`}
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <ToolBadge
                          tone={
                            slot.quality === 'optimal'
                              ? 'accent'
                              : slot.quality === 'good'
                                ? 'success'
                                : 'neutral'
                          }
                        >
                          {slot.quality === 'optimal'
                            ? copy.qualityOptimal
                            : slot.quality === 'good'
                              ? copy.qualityGood
                              : copy.qualityMin}
                        </ToolBadge>
                        <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {slot.cycles} {copy.cyclesUnit}
                        </span>
                      </div>
                      <div className="pt-mono text-2xl font-bold text-[var(--pt-ink)]">
                        {formatMinutes(slot.targetTimeMin, use24h)}
                      </div>
                      <div className="mt-1 text-xs text-[var(--pt-ink-muted)]">
                        {formatDurationHM(slot.sleepMinutes)} (+{onsetMin}m onset)
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-[var(--pt-border)]/60">
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        className="w-full"
                        onClick={() => downloadBedtimeIcs(bedMin, wakeMin, slot.cycles, mode)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.exportIcs}</span>
                      </ToolButton>
                    </div>
                  </div>
                )
              })}
            </div>
          </ToolPanel>

          <ToolPanel title={copy.hypnoTitle} eyebrow={copy.hypnoEyebrow}>
            <div className="overflow-x-auto rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
              <svg
                viewBox={`0 0 ${hypnoPath.totalW} 182`}
                className="mx-auto block w-full min-w-[520px]"
                role="img"
                aria-label={copy.hypnoTitle}
              >
                {[
                  { y: hypnoPath.yAwake, label: copy.stageAwake },
                  { y: hypnoPath.yRem, label: copy.stageRem },
                  { y: hypnoPath.yLight, label: copy.stageLight },
                  { y: hypnoPath.yDeep, label: copy.stageDeep },
                ].map((row) => (
                  <g key={row.label}>
                    <line
                      x1={hypnoPath.padL}
                      y1={row.y}
                      x2={hypnoPath.totalW - 14}
                      y2={row.y}
                      stroke="var(--pt-border)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={8}
                      y={row.y + 4}
                      fill="var(--pt-ink-muted)"
                      fontSize={10.5}
                      fontWeight={600}
                    >
                      {row.label}
                    </text>
                  </g>
                ))}

                <polyline
                  points={hypnoPath.mapped}
                  fill="none"
                  stroke="var(--pt-accent)"
                  strokeWidth={3}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {hypnoPath.wakeMarks.map((m) => (
                  <g key={m.cycle}>
                    <circle
                      cx={m.x}
                      cy={m.cycle === 5 ? hypnoPath.yAwake : hypnoPath.yLight - 14}
                      r={4.5}
                      fill="var(--pt-accent)"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                    <text
                      x={m.x}
                      y={172}
                      textAnchor="middle"
                      fill="var(--pt-ink-muted)"
                      fontSize={10.5}
                      fontWeight={700}
                    >
                      C{m.cycle} ({formatDurationHM(m.cycle * cycleLen)})
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </ToolPanel>
        </>
      ) : (
        <div className="space-y-4">
          <ToolPanel
            title={copy.napTitle}
            eyebrow={copy.napEyebrow}
            actions={
              <div className="flex items-center gap-2">
                <ToolInput
                  type="time"
                  value={timeInput}
                  onChange={(e) => setTimeInput(e.target.value)}
                  className="w-28 py-1 pt-mono text-xs"
                />
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setTimeInput(currentTimeHHMM())}
                >
                  <AlarmClock className="h-3.5 w-3.5" />
                  <span>Now</span>
                </ToolButton>
              </div>
            }
          >
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { mins: 20, title: copy.nap20Name, desc: copy.nap20Desc, tone: 'success' as const },
                { mins: 60, title: copy.nap60Name, desc: copy.nap60Desc, tone: 'neutral' as const },
                { mins: 90, title: copy.nap90Name, desc: copy.nap90Desc, tone: 'accent' as const },
              ].map((nap) => (
                <div
                  key={nap.mins}
                  className="rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3.5"
                >
                  <ToolBadge tone={nap.tone}>{nap.title}</ToolBadge>
                  <div className="pt-mono mt-2 text-2xl font-bold text-[var(--pt-ink)]">
                    {formatMinutes(baseMin + onsetMin + nap.mins, use24h)}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                    {nap.desc}
                  </p>
                </div>
              ))}
            </div>
          </ToolPanel>

          <ToolPanel title={copy.caffeineTitle} eyebrow={copy.caffeineEyebrow}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <ToolField label={copy.drinkLabel} className="sm:col-span-2">
                <ToolSelect value={drinkId} onChange={(e) => setDrinkId(e.target.value)}>
                  {CAFFEINE_DRINKS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {locale === 'zh-CN' ? d.zh : locale === 'ja' ? d.ja : d.en}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.cupsLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={8}
                  value={cups}
                  onChange={(e) => setCups(Math.max(1, Math.min(8, Number(e.target.value) || 1)))}
                />
              </ToolField>

              <ToolField label={copy.drinkTimeLabel}>
                <ToolInput
                  type="time"
                  value={drinkTime}
                  onChange={(e) => setDrinkTime(e.target.value)}
                />
              </ToolField>

              <ToolField label={copy.bedTimeRefLabel}>
                <ToolInput
                  type="time"
                  value={bedTimeRef}
                  onChange={(e) => setBedTimeRef(e.target.value)}
                />
              </ToolField>
            </div>

            <div className="mt-3 max-w-xs">
              <ToolField label={`${copy.halfLifeLabel}: ${halfLifeHours.toFixed(1)} h`}>
                <input
                  type="range"
                  min={3}
                  max={8}
                  step={0.5}
                  value={halfLifeHours}
                  onChange={(e) => setHalfLifeHours(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label={copy.statIntakeMg} value={`${caffeineStats.totalMg} mg`} />
              <StatTile
                label={copy.statBedtimeMg}
                value={`${caffeineStats.remainingMg.toFixed(1)} mg`}
                sub={`after ${caffeineStats.hoursElapsed.toFixed(1)}h`}
              />
              <StatTile
                label={copy.statCutoffTime}
                value={`${formatMinutes(caffeineStats.cutoffMin, use24h)}${
                  caffeineStats.cutoffDayOffset === -1
                    ? ' (-1 day)'
                    : caffeineStats.cutoffDayOffset < -1
                      ? ` (${caffeineStats.cutoffDayOffset} days)`
                      : ''
                }`}
                sub={
                  caffeineStats.hoursNeeded > 0
                    ? `${caffeineStats.hoursNeeded.toFixed(1)}h before bed (< 50 mg)`
                    : 'for < 50 mg'
                }
              />
              <StatTile
                label={copy.statClearance}
                value={
                  caffeineStats.impact === 'safe'
                    ? copy.safeTag
                    : caffeineStats.impact === 'caution'
                      ? copy.cautionTag
                      : copy.highTag
                }
              />
            </div>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
