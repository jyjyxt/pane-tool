import { Cake, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { diffCalendarYmd, pad2 } from '#/tools/time/timeFormat'

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
const ZODIAC_CN = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪']
const ZODIAC_EN = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig']

function getWesternZodiac(month: number, day: number): { en: string; zh: string; ja: string } {
  const md = month * 100 + day
  if (md <= 119 || md >= 1222) return { en: 'Capricorn', zh: '摩羯座', ja: '山羊座' }
  if (md <= 218) return { en: 'Aquarius', zh: '水瓶座', ja: '水瓶座' }
  if (md <= 320) return { en: 'Pisces', zh: '双鱼座', ja: '魚座' }
  if (md <= 419) return { en: 'Aries', zh: '白羊座', ja: '牡羊座' }
  if (md <= 520) return { en: 'Taurus', zh: '金牛座', ja: '牡牛座' }
  if (md <= 621) return { en: 'Gemini', zh: '双子座', ja: '双子座' }
  if (md <= 722) return { en: 'Cancer', zh: '巨蟹座', ja: '蟹座' }
  if (md <= 822) return { en: 'Leo', zh: '狮子座', ja: '獅子座' }
  if (md <= 922) return { en: 'Virgo', zh: '处女座', ja: '乙女座' }
  if (md <= 1023) return { en: 'Libra', zh: '天秤座', ja: '天秤座' }
  if (md <= 1122) return { en: 'Scorpio', zh: '天蝎座', ja: '蠍座' }
  return { en: 'Sagittarius', zh: '射手座', ja: '射手座' }
}

function parseYmd(str: string): { y: number; m: number; d: number } | null {
  const m = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    return null
  }
  return { y, m: mo, d }
}

function daysInUtcMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate()
}

function getChineseLunarYear(y: number, m: number, d: number): number {
  try {
    const dtf = new Intl.DateTimeFormat('en-u-ca-chinese', {
      year: 'numeric',
      timeZone: 'UTC',
    })
    const parts = dtf.formatToParts(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)))
    const relatedYear = parts.find((p) => (p.type as string) === 'relatedYear')?.value
    if (relatedYear && /^-?\d+$/.test(relatedYear)) {
      return Number(relatedYear)
    }
  } catch {
    // fallback to Gregorian year if Intl chinese calendar is unavailable
  }
  return y
}

function formatUtcYmd(ms: number): string {
  const dt = new Date(ms)
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`
}

const DAY_MS = 86_400_000

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    birthLabel: string
    targetLabel: string
    exactAgeLabel: string
    nominalAge: string
    nextBday: string
    totalDays: string
    totalWeeks: string
    totalHours: string
    heartbeats: string
    westernZodiac: string
    chineseZodiac: string
    milestonesTitle: string
    passed: string
    upcoming: string
    daysLeft: string
    daysAgo: string
    copySummary: string
    yearsUnit: string
    monthsUnit: string
    daysUnit: string
  }
> = {
  en: {
    inputTitle: 'Birth Date & Reference Date',
    birthLabel: 'Date of Birth',
    targetLabel: 'Calculate Age On',
    exactAgeLabel: 'Exact Chronological Age',
    nominalAge: 'East Asian Age (Nominal)',
    nextBday: 'Next Birthday In',
    totalDays: 'Total Days Lived',
    totalWeeks: 'Total Weeks',
    totalHours: 'Total Hours',
    heartbeats: 'Est. Heartbeats',
    westernZodiac: 'Western Zodiac',
    chineseZodiac: 'Chinese Zodiac & Stem-Branch',
    milestonesTitle: 'Life Milestones Timeline (Nth Day & Billionth Second)',
    passed: 'Passed',
    upcoming: 'Upcoming',
    daysLeft: 'days left',
    daysAgo: 'days ago',
    copySummary: 'Copy Summary',
    yearsUnit: 'y',
    monthsUnit: 'm',
    daysUnit: 'd',
  },
  'zh-CN': {
    inputTitle: '出生日期与计算基准日',
    birthLabel: '出生日期（公历）',
    targetLabel: '计算基准日期',
    exactAgeLabel: '精准周岁年龄',
    nominalAge: '传统虚岁参考',
    nextBday: '距离下次生日',
    totalDays: '已度过总天数',
    totalWeeks: '累计周数',
    totalHours: '累计小时数',
    heartbeats: '估算总心跳次数',
    westernZodiac: '西方星座',
    chineseZodiac: '生肖与干支纪年',
    milestonesTitle: '人生第 N 天与十亿秒里程碑时间轴',
    passed: '已达成',
    upcoming: '即将到来',
    daysLeft: '天后',
    daysAgo: '天前',
    copySummary: '复制结果',
    yearsUnit: '岁',
    monthsUnit: '个月',
    daysUnit: '天',
  },
  ja: {
    inputTitle: '生年月日＆基準日',
    birthLabel: '生年月日（西暦）',
    targetLabel: '計算基準日',
    exactAgeLabel: '正確な満年齢',
    nominalAge: '数え年（参考）',
    nextBday: '次の誕生日まで',
    totalDays: '生後日数',
    totalWeeks: '累計週数',
    totalHours: '累計時間',
    heartbeats: '推定心拍数',
    westernZodiac: '12星座',
    chineseZodiac: '干支・十二支',
    milestonesTitle: '人生マイルストーン（生後 N 日・10億秒記念日）',
    passed: '達成済',
    upcoming: 'これから',
    daysLeft: '日後',
    daysAgo: '日前',
    copySummary: '結果をコピー',
    yearsUnit: '歳',
    monthsUnit: 'ヶ月',
    daysUnit: '日',
  },
}

export function AgeMilestoneTool() {
  const copy = useLocalizedCopy(COPY)
  const [birthStr, setBirthStr] = useState('1996-05-18')
  const [targetStr, setTargetStr] = useState('2026-12-09')

  useEffect(() => {
    const now = new Date()
    setTargetStr(`${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`)
  }, [])

  const stats = useMemo(() => {
    const b = parseYmd(birthStr)
    const t = parseYmd(targetStr)
    if (!b || !t) return null

    const birthMs = Date.UTC(b.y, b.m - 1, b.d)
    const targetMs = Date.UTC(t.y, t.m - 1, t.d)
    if (targetMs < birthMs) return null

    // Exact Y / M / D
    const { years, months, days } = diffCalendarYmd(b, t)

    const totalDays = Math.floor((targetMs - birthMs) / DAY_MS)
    const nominalAge = t.y - b.y + 1

    // Next birthday (clamp Feb 29 to Feb 28 in non-leap years to stay consistent with diffCalendarYmd)
    const clampedBdayMs = (year: number) =>
      Date.UTC(year, b.m - 1, Math.min(b.d, daysInUtcMonth(year, b.m)))
    let nextBdayMs = clampedBdayMs(t.y)
    if (nextBdayMs <= targetMs) {
      nextBdayMs = clampedBdayMs(t.y + 1)
    }
    const daysToNextBday = Math.round((nextBdayMs - targetMs) / DAY_MS)

    const chineseYear = getChineseLunarYear(b.y, b.m, b.d)
    const stem = STEMS[((chineseYear - 4) % 10 + 10) % 10]
    const branchIdx = ((chineseYear - 4) % 12 + 12) % 12
    const branch = BRANCHES[branchIdx]
    const zodiac = getWesternZodiac(b.m, b.d)

    const milestoneSpecs: Array<{ label: string; targetDateMs: number }> = [
      { label: '1,000th Day', targetDateMs: birthMs + 1000 * DAY_MS },
      { label: '5,000th Day', targetDateMs: birthMs + 5000 * DAY_MS },
      { label: '10,000th Day', targetDateMs: birthMs + 10000 * DAY_MS },
      { label: '1,000,000,000th Second (1B sec)', targetDateMs: birthMs + 1_000_000_000 * 1000 },
      { label: '15,000th Day', targetDateMs: birthMs + 15000 * DAY_MS },
      { label: '20,000th Day', targetDateMs: birthMs + 20000 * DAY_MS },
      { label: '25,000th Day', targetDateMs: birthMs + 25000 * DAY_MS },
      { label: '2,000,000,000th Second (2B sec)', targetDateMs: birthMs + 2_000_000_000 * 1000 },
      { label: '30,000th Day', targetDateMs: birthMs + 30000 * DAY_MS },
    ]

    const milestones = milestoneSpecs
      .sort((a, x) => a.targetDateMs - x.targetDateMs)
      .map((m) => {
        const diffDays = Math.round((m.targetDateMs - targetMs) / DAY_MS)
        return {
          label: m.label,
          dateStr: formatUtcYmd(m.targetDateMs),
          passed: diffDays <= 0,
          diffDays: Math.abs(diffDays),
        }
      })

    return {
      years,
      months,
      days,
      nominalAge,
      totalDays,
      totalWeeks: Math.floor(totalDays / 7),
      totalHours: totalDays * 24,
      heartbeatsM: ((totalDays * 24 * 60 * 72) / 1e6).toFixed(1),
      daysToNextBday,
      nextBdayDate: formatUtcYmd(nextBdayMs),
      western: `${zodiac.en} / ${zodiac.zh}`,
      chinese: `${stem}${branch}年 · ${ZODIAC_CN[branchIdx]} (${ZODIAC_EN[branchIdx]})`,
      milestones,
    }
  }, [birthStr, targetStr])

  const summaryText = stats
    ? `${birthStr} → ${targetStr}: ${stats.years}${copy.yearsUnit} ${stats.months}${copy.monthsUnit} ${stats.days}${copy.daysUnit} (${stats.totalDays.toLocaleString()} days)`
    : ''

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="BIRTH & TARGET"
        title={copy.inputTitle}
        actions={summaryText && <CopyButton value={summaryText} label={copy.copySummary} />}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <ToolField label={copy.birthLabel}>
            <ToolInput
              type="date"
              value={birthStr}
              onChange={(e) => setBirthStr(e.target.value)}
            />
          </ToolField>
          <ToolField label={copy.targetLabel}>
            <ToolInput
              type="date"
              value={targetStr}
              onChange={(e) => setTargetStr(e.target.value)}
            />
          </ToolField>
        </div>
      </ToolPanel>

      {stats && (
        <>
          <ToolPanel
            eyebrow="EXACT AGE"
            title={copy.exactAgeLabel}
            actions={
              <ToolBadge tone="accent">
                <Cake className="h-3 w-3" />
                {copy.nextBday}: {stats.daysToNextBday}d ({stats.nextBdayDate})
              </ToolBadge>
            }
          >
            <div className="mb-4 rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-5 text-center">
              <div className="pt-mono text-2xl font-extrabold text-[var(--pt-ink)] sm:text-3xl">
                {stats.years} {copy.yearsUnit} · {stats.months} {copy.monthsUnit} · {stats.days}{' '}
                {copy.daysUnit}
              </div>
              <div className="mt-2 flex flex-wrap justify-center gap-2 text-xs text-[var(--pt-ink-muted)]">
                <span>
                  {copy.nominalAge}: <strong className="text-[var(--pt-ink)]">{stats.nominalAge}</strong>
                </span>
                <span>·</span>
                <span>{stats.western}</span>
                <span>·</span>
                <span>{stats.chinese}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label={copy.totalDays} value={stats.totalDays.toLocaleString()} />
              <StatTile label={copy.totalWeeks} value={stats.totalWeeks.toLocaleString()} />
              <StatTile label={copy.totalHours} value={stats.totalHours.toLocaleString()} />
              <StatTile label={copy.heartbeats} value={`${stats.heartbeatsM}M`} sub="~72 bpm" />
            </div>
          </ToolPanel>

          <ToolPanel eyebrow="MILESTONES" title={copy.milestonesTitle}>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {stats.milestones.map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--pt-ink)]">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                      {m.label}
                    </span>
                    <ToolBadge tone={m.passed ? 'neutral' : 'accent'}>
                      {m.passed ? copy.passed : copy.upcoming}
                    </ToolBadge>
                  </div>
                  <div className="pt-mono mt-1.5 text-sm font-extrabold text-[var(--pt-ink)]">
                    {m.dateStr}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--pt-ink-muted)]">
                    {m.diffDays.toLocaleString()} {m.passed ? copy.daysAgo : copy.daysLeft}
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
