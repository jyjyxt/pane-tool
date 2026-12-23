import { CalendarDays, Search } from 'lucide-react'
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

interface EraDef {
  id: 'reiwa' | 'heisei' | 'showa' | 'taisho' | 'meiji'
  kanji: string
  romaji: string
  abbr: string
  startYear: number
  startMonth: number
  startDay: number
  endYear: number | null
  endMonth: number | null
  endDay: number | null
  maxYear: number
}

// Official Japanese era boundaries (Gregorian dates)
const ERAS: EraDef[] = [
  {
    id: 'reiwa',
    kanji: '令和',
    romaji: 'Reiwa',
    abbr: 'R',
    startYear: 2019,
    startMonth: 5,
    startDay: 1,
    endYear: null,
    endMonth: null,
    endDay: null,
    maxYear: 80,
  },
  {
    id: 'heisei',
    kanji: '平成',
    romaji: 'Heisei',
    abbr: 'H',
    startYear: 1989,
    startMonth: 1,
    startDay: 8,
    endYear: 2019,
    endMonth: 4,
    endDay: 30,
    maxYear: 31,
  },
  {
    id: 'showa',
    kanji: '昭和',
    romaji: 'Showa',
    abbr: 'S',
    startYear: 1926,
    startMonth: 12,
    startDay: 25,
    endYear: 1989,
    endMonth: 1,
    endDay: 7,
    maxYear: 64,
  },
  {
    id: 'taisho',
    kanji: '大正',
    romaji: 'Taisho',
    abbr: 'T',
    startYear: 1912,
    startMonth: 7,
    startDay: 30,
    endYear: 1926,
    endMonth: 12,
    endDay: 24,
    maxYear: 15,
  },
  {
    id: 'meiji',
    kanji: '明治',
    romaji: 'Meiji',
    abbr: 'M',
    startYear: 1868,
    startMonth: 1,
    startDay: 25,
    endYear: 1912,
    endMonth: 7,
    endDay: 29,
    maxYear: 45,
  },
]

const ZODIAC: Array<{ en: string; zh: string; ja: string; kanji: string }> = [
  { en: 'Rat', zh: '鼠', ja: '子（ね）', kanji: '子' },
  { en: 'Ox', zh: '牛', ja: '丑（うし）', kanji: '丑' },
  { en: 'Tiger', zh: '虎', ja: '寅（とら）', kanji: '寅' },
  { en: 'Rabbit', zh: '兔', ja: '卯（う）', kanji: '卯' },
  { en: 'Dragon', zh: '龙', ja: '辰（たつ）', kanji: '辰' },
  { en: 'Snake', zh: '蛇', ja: '巳（み）', kanji: '巳' },
  { en: 'Horse', zh: '马', ja: '午（うま）', kanji: '午' },
  { en: 'Goat', zh: '羊', ja: '未（ひつじ）', kanji: '未' },
  { en: 'Monkey', zh: '猴', ja: '申（さる）', kanji: '申' },
  { en: 'Rooster', zh: '鸡', ja: '酉（とり）', kanji: '酉' },
  { en: 'Dog', zh: '狗', ja: '戌（いぬ）', kanji: '戌' },
  { en: 'Boar', zh: '猪', ja: '亥（い）', kanji: '亥' },
]

function dateKey(y: number, m: number, d: number): number {
  return y * 10000 + m * 100 + d
}

function getZodiac(year: number) {
  if (!Number.isFinite(year)) return ZODIAC[0]
  const y = Math.trunc(year)
  const idx = (((y - 4) % 12) + 12) % 12
  return ZODIAC[idx]
}

function gregorianToWareki(year: number, month: number, day: number) {
  const key = dateKey(year, month, day)
  for (const era of ERAS) {
    const startKey = dateKey(era.startYear, era.startMonth, era.startDay)
    const endKey =
      era.endYear !== null && era.endMonth !== null && era.endDay !== null
        ? dateKey(era.endYear, era.endMonth, era.endDay)
        : 99991231
    if (key >= startKey && key <= endKey) {
      const eraYear = year - era.startYear + 1
      const kanjiYear = eraYear === 1 ? '元年' : `${eraYear}年`
      return {
        era,
        eraYear,
        fullKanji: `${era.kanji}${kanjiYear}${month}月${day}日`,
        yearKanji: `${era.kanji}${kanjiYear}`,
        shortCode: `${era.abbr}${eraYear}`,
        romaji: `${era.romaji} ${eraYear}`,
      }
    }
  }
  return null
}

function formatYearWarekiSummary(year: number): {
  primary: string
  transition?: string
  abbr: string
  romaji: string
} {
  const jan1 = gregorianToWareki(year, 1, 1)
  const dec31 = gregorianToWareki(year, 12, 31)
  if (jan1 && dec31 && jan1.era.id !== dec31.era.id) {
    return {
      primary: `${jan1.yearKanji} / ${dec31.yearKanji}`,
      transition: `${dec31.era.startMonth}/${dec31.era.startDay} → ${dec31.era.kanji}`,
      abbr: `${jan1.shortCode} / ${dec31.shortCode}`,
      romaji: `${jan1.romaji} / ${dec31.romaji}`,
    }
  }
  const res = dec31 ?? jan1
  if (!res) return { primary: '—', abbr: '—', romaji: '' }
  return { primary: res.yearKanji, abbr: res.shortCode, romaji: res.romaji }
}

interface Copy {
  g2wEyebrow: string
  g2wTitle: string
  w2gEyebrow: string
  w2gTitle: string
  dateLabel: string
  todayBtn: string
  eraLabel: string
  eraYearLabel: string
  eraMonthLabel: string
  eraDayLabel: string
  warekiStat: string
  abbrStat: string
  ageStat: string
  zodiacStat: string
  gregorianResult: string
  outOfRange: string
  resumeEyebrow: string
  resumeTitle: string
  resumeHint: string
  birthYearLabel: string
  beforeAprilLabel: string
  tableEyebrow: string
  tableTitle: string
  searchPlaceholder: string
  colGregorian: string
  colWareki: string
  colAbbr: string
  colAge: string
  colZodiac: string
  milestones: {
    elementaryIn: string
    elementaryOut: string
    middleIn: string
    middleOut: string
    highIn: string
    highOut: string
    uniIn: string
    uniOut: string
  }
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    g2wEyebrow: 'GREGORIAN → WAREKI',
    g2wTitle: 'Date to Japanese Era',
    w2gEyebrow: 'WAREKI → GREGORIAN',
    w2gTitle: 'Japanese Era to Gregorian',
    dateLabel: 'Gregorian Date (YYYY-MM-DD)',
    todayBtn: 'Today',
    eraLabel: 'Era',
    eraYearLabel: 'Era Year (1 = 元年)',
    eraMonthLabel: 'Month',
    eraDayLabel: 'Day',
    warekiStat: 'Wareki Date',
    abbrStat: 'Short Code',
    ageStat: 'Age (This Year)',
    zodiacStat: 'Zodiac (Eto)',
    gregorianResult: 'Converted Gregorian Date',
    outOfRange: 'Date falls outside Meiji–Reiwa (1868-01-25 onward) or exceeds this era.',
    resumeEyebrow: 'RIREKISHO (JAPANESE RESUME) HELPER',
    resumeTitle: 'School Enrollment & Graduation Timeline',
    resumeHint: 'Standard Japanese academic year (April entry / March graduation) for visa & CV forms.',
    birthYearLabel: 'Birth Year (Gregorian)',
    beforeAprilLabel: 'Born Jan 1 – Apr 1 (早生まれ / Hayau-mare)',
    tableEyebrow: 'QUICK REFERENCE (1868–2035)',
    tableTitle: 'Wareki ↔ Gregorian & Age Chart',
    searchPlaceholder: 'Filter by year, era (Reiwa, 平成, S60, 1995)...',
    colGregorian: 'Gregorian',
    colWareki: 'Japanese Era',
    colAbbr: 'Code',
    colAge: 'Age',
    colZodiac: 'Zodiac',
    milestones: {
      elementaryIn: 'Elementary School Entry',
      elementaryOut: 'Elementary Graduation',
      middleIn: 'Junior High Entry',
      middleOut: 'Junior High Graduation',
      highIn: 'High School Entry',
      highOut: 'High School Graduation',
      uniIn: 'University Entry (4-yr)',
      uniOut: 'University Graduation',
    },
  },
  'zh-CN': {
    g2wEyebrow: '公历 → 和历',
    g2wTitle: '公历日期转日本和历',
    w2gEyebrow: '和历 → 公历',
    w2gTitle: '日本年号转公历日期',
    dateLabel: '公历日期 (YYYY-MM-DD)',
    todayBtn: '今天',
    eraLabel: '年号',
    eraYearLabel: '和历年份（1 = 元年）',
    eraMonthLabel: '月',
    eraDayLabel: '日',
    warekiStat: '日本和历',
    abbrStat: '简写代码',
    ageStat: '今年满周岁',
    zodiacStat: '生肖干支',
    gregorianResult: '对应公历日期',
    outOfRange: '日期超出明治至令和范围（1868-01-25 起）或超出该年号存续年份。',
    resumeEyebrow: '日本简历 / 签证入学毕业年份速算',
    resumeTitle: '日本学制入学・毕业和历时间线',
    resumeHint: '按日本 4 月入学、3 月毕业标准学制自动推算，填写履历书（履歴書）与在留资格表必备。',
    birthYearLabel: '出生年份（公历）',
    beforeAprilLabel: '早生儿（1 月 1 日 ～ 4 月 1 日出生，提前一年入学）',
    tableEyebrow: '速查对照表 (1868–2035)',
    tableTitle: '公历 ↔ 和历（明治/大正/昭和/平成/令和）与年龄对照',
    searchPlaceholder: '搜索年份、年号或简写（如 1995、平成、令和8、S60）...',
    colGregorian: '公历年份',
    colWareki: '日本和历',
    colAbbr: '简写',
    colAge: '今年年龄',
    colZodiac: '生肖',
    milestones: {
      elementaryIn: '小学入学（4月）',
      elementaryOut: '小学毕业（3月）',
      middleIn: '中学入学（4月）',
      middleOut: '中学毕业（3月）',
      highIn: '高中入学（4月）',
      highOut: '高中毕业（3月）',
      uniIn: '大学入学（4月）',
      uniOut: '大学毕业（3月）',
    },
  },
  ja: {
    g2wEyebrow: '西暦 → 和暦',
    g2wTitle: '西暦から和暦へ変換',
    w2gEyebrow: '和暦 → 西暦',
    w2gTitle: '和暦から西暦へ変換',
    dateLabel: '西暦日付 (YYYY-MM-DD)',
    todayBtn: '今日',
    eraLabel: '元号',
    eraYearLabel: '和暦年（1 = 元年）',
    eraMonthLabel: '月',
    eraDayLabel: '日',
    warekiStat: '和暦表記',
    abbrStat: 'アルファベット略記',
    ageStat: '今年の満年齢',
    zodiacStat: '干支',
    gregorianResult: '変換された西暦日付',
    outOfRange: '明治〜令和（1868年1月25日以降）の範囲外、または元号の上限を超えています。',
    resumeEyebrow: '履歴書・学歴年号ツール',
    resumeTitle: '入学・卒業年度 早見タイムライン',
    resumeHint: '4月入学・3月卒業の標準学制で履歴書用の入学・卒業年を自動計算します。',
    birthYearLabel: '生まれ年（西暦）',
    beforeAprilLabel: '早生まれ（1月1日〜4月1日生まれ）',
    tableEyebrow: '年号早見表 (1868〜2035)',
    tableTitle: '西暦・和暦・年齢・干支 一覧表',
    searchPlaceholder: '西暦・元号・略記で検索（例: 1995, 平成, 令和8, S60）...',
    colGregorian: '西暦',
    colWareki: '和暦',
    colAbbr: '略記',
    colAge: '年齢',
    colZodiac: '干支',
    milestones: {
      elementaryIn: '小学校 入学（4月）',
      elementaryOut: '小学校 卒業（3月）',
      middleIn: '中学校 入学（4月）',
      middleOut: '中学校 卒業（3月）',
      highIn: '高等学校 入学（4月）',
      highOut: '高等学校 卒業（3月）',
      uniIn: '大学 入学（4月）',
      uniOut: '大学 卒業（3月）',
    },
  },
}

const REFERENCE_CURRENT_YEAR = new Date().getFullYear()

export function JapaneseEraWarekiTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const todayIso = useMemo(() => {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }, [])

  const [gregorianDate, setGregorianDate] = useState<string>(todayIso)
  const [eraId, setEraId] = useState<EraDef['id']>('reiwa')
  const [eraYearInput, setEraYearInput] = useState<number>(Math.max(1, REFERENCE_CURRENT_YEAR - 2018))
  const [eraMonth, setEraMonth] = useState<number>(5)
  const [eraDay, setEraDay] = useState<number>(1)

  const [birthYear, setBirthYear] = useState<number>(1996)
  const [isEarlyBorn, setIsEarlyBorn] = useState<boolean>(false)
  const [search, setSearch] = useState<string>('')

  // Gregorian -> Wareki
  const g2w = useMemo(() => {
    const m = gregorianDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (!m) return null
    const y = Number(m[1])
    const mo = Number(m[2])
    const d = Number(m[3])
    const wareki = gregorianToWareki(y, mo, d)
    if (!wareki) return null
    const age = Math.max(0, REFERENCE_CURRENT_YEAR - y)
    const zodiac = getZodiac(y)
    return { ...wareki, y, mo, d, age, zodiac }
  }, [gregorianDate])

  // Wareki -> Gregorian
  const w2g = useMemo(() => {
    const era = ERAS.find((e) => e.id === eraId)
    if (!era) return null
    if (
      !Number.isInteger(eraYearInput) ||
      eraYearInput < 1 ||
      eraYearInput > era.maxYear ||
      !Number.isInteger(eraMonth) ||
      eraMonth < 1 ||
      eraMonth > 12 ||
      !Number.isInteger(eraDay) ||
      eraDay < 1 ||
      eraDay > 31
    ) {
      return { valid: false as const }
    }
    const y = era.startYear + eraYearInput - 1
    const dt = new Date(Date.UTC(y, eraMonth - 1, eraDay))
    if (
      dt.getUTCFullYear() !== y ||
      dt.getUTCMonth() + 1 !== eraMonth ||
      dt.getUTCDate() !== eraDay
    ) {
      return { valid: false as const }
    }
    const verified = gregorianToWareki(y, eraMonth, eraDay)
    if (!verified || verified.era.id !== era.id) {
      return { valid: false as const }
    }
    const pad = (n: number) => String(n).padStart(2, '0')
    return {
      valid: true as const,
      iso: `${y}-${pad(eraMonth)}-${pad(eraDay)}`,
      year: y,
      age: Math.max(0, REFERENCE_CURRENT_YEAR - y),
      zodiac: getZodiac(y),
      kanji: verified.fullKanji,
    }
  }, [eraId, eraYearInput, eraMonth, eraDay])

  // Japanese resume academic timeline
  const resumeTimeline = useMemo(() => {
    if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > 2050) return []
    const base = isEarlyBorn ? birthYear - 1 : birthYear
    const rows = [
      { label: copy.milestones.elementaryIn, year: base + 7, month: 4 },
      { label: copy.milestones.elementaryOut, year: base + 13, month: 3 },
      { label: copy.milestones.middleIn, year: base + 13, month: 4 },
      { label: copy.milestones.middleOut, year: base + 16, month: 3 },
      { label: copy.milestones.highIn, year: base + 16, month: 4 },
      { label: copy.milestones.highOut, year: base + 19, month: 3 },
      { label: copy.milestones.uniIn, year: base + 19, month: 4 },
      { label: copy.milestones.uniOut, year: base + 23, month: 3 },
    ]
    return rows.map((r) => {
      const w = gregorianToWareki(r.year, r.month, 1)
      return {
        ...r,
        wareki: w ? `${w.yearKanji}${r.month}月` : `${r.year}年${r.month}月`,
        gregorian: `${r.year}/${String(r.month).padStart(2, '0')}`,
      }
    })
  }, [birthYear, isEarlyBorn, copy.milestones])

  // Full reference table 2035 down to 1868
  const referenceRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const rows: Array<{
      year: number
      wareki: string
      transition?: string
      abbr: string
      age: number
      zodiac: string
    }> = []
    for (let year = 2035; year >= 1868; year--) {
      const summary = formatYearWarekiSummary(year)
      const z = getZodiac(year)
      const zodiacText = locale === 'ja' ? z.ja : locale === 'zh-CN' ? z.zh : `${z.en} (${z.kanji})`
      const age = REFERENCE_CURRENT_YEAR - year
      if (q) {
        const hay = `${year} ${summary.primary} ${summary.abbr} ${summary.romaji} ${zodiacText}`.toLowerCase()
        if (!hay.includes(q)) continue
      }
      rows.push({
        year,
        wareki: summary.primary,
        transition: summary.transition,
        abbr: summary.abbr,
        age,
        zodiac: zodiacText,
      })
    }
    return rows
  }, [search, locale])

  const zodiacDisplay = (z: (typeof ZODIAC)[number]) =>
    locale === 'ja' ? z.ja : locale === 'zh-CN' ? z.zh : `${z.en} (${z.kanji})`

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={copy.warekiStat}
          value={g2w ? g2w.fullKanji : '—'}
          sub={g2w ? g2w.romaji : undefined}
        />
        <StatTile label={copy.abbrStat} value={g2w ? g2w.shortCode : '—'} />
        <StatTile
          label={copy.ageStat}
          value={g2w ? `${g2w.age}` : '—'}
          sub={g2w ? `${g2w.y} → ${REFERENCE_CURRENT_YEAR}` : undefined}
        />
        <StatTile label={copy.zodiacStat} value={g2w ? zodiacDisplay(g2w.zodiac) : '—'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          eyebrow={copy.g2wEyebrow}
          title={copy.g2wTitle}
          actions={
            <ToolButton variant="ghost" size="sm" onClick={() => setGregorianDate(todayIso)}>
              <CalendarDays className="h-3.5 w-3.5" />
              <span>{copy.todayBtn}</span>
            </ToolButton>
          }
        >
          <div className="space-y-3">
            <ToolField label={copy.dateLabel}>
              <ToolInput
                type="date"
                min="1868-01-25"
                max="2099-12-31"
                value={gregorianDate}
                onChange={(e) => setGregorianDate(e.target.value)}
                className="pt-mono"
              />
            </ToolField>

            {g2w ? (
              <div className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="pt-display text-xl font-bold text-[var(--pt-ink)]">
                      {g2w.fullKanji}
                    </div>
                    <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                      {g2w.romaji} · {g2w.shortCode}.{g2w.mo}.{g2w.d}
                    </div>
                  </div>
                  <CopyButton value={g2w.fullKanji} />
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--pt-danger)]">{copy.outOfRange}</p>
            )}
          </div>
        </ToolPanel>

        <ToolPanel eyebrow={copy.w2gEyebrow} title={copy.w2gTitle}>
          <div className="space-y-3">
            <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-4">
              <ToolField label={copy.eraLabel}>
                <ToolSelect
                  value={eraId}
                  onChange={(e) => {
                    const nextId = e.target.value as EraDef['id']
                    setEraId(nextId)
                    const def = ERAS.find((item) => item.id === nextId)
                    if (def && eraYearInput > def.maxYear) setEraYearInput(1)
                  }}
                >
                  {ERAS.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.kanji} ({e.romaji})
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.eraYearLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={ERAS.find((e) => e.id === eraId)?.maxYear ?? 80}
                  value={eraYearInput}
                  onChange={(e) => setEraYearInput(Number(e.target.value))}
                  className="pt-mono"
                />
              </ToolField>

              <ToolField label={copy.eraMonthLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={12}
                  value={eraMonth}
                  onChange={(e) => setEraMonth(Number(e.target.value))}
                  className="pt-mono"
                />
              </ToolField>

              <ToolField label={copy.eraDayLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={31}
                  value={eraDay}
                  onChange={(e) => setEraDay(Number(e.target.value))}
                  className="pt-mono"
                />
              </ToolField>
            </div>

            {w2g && w2g.valid ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div>
                  <div className="pt-label">{copy.gregorianResult}</div>
                  <div className="pt-display mt-0.5 text-xl font-bold text-[var(--pt-ink)]">
                    {w2g.iso}
                  </div>
                  <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {w2g.kanji} · {zodiacDisplay(w2g.zodiac)}
                  </div>
                </div>
                <CopyButton value={w2g.iso} />
              </div>
            ) : (
              <p className="text-xs text-[var(--pt-danger)]">{copy.outOfRange}</p>
            )}
          </div>
        </ToolPanel>
      </div>

      <ToolPanel eyebrow={copy.resumeEyebrow} title={copy.resumeTitle}>
        <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.resumeHint}</p>
        <div className="mb-3 flex flex-wrap items-end gap-4">
          <ToolField label={copy.birthYearLabel} className="w-44">
            <ToolInput
              type="number"
              min={1920}
              max={2035}
              value={birthYear}
              onChange={(e) => setBirthYear(Number(e.target.value))}
              className="pt-mono"
            />
          </ToolField>
          <label className="inline-flex cursor-pointer items-center gap-2 pb-2 text-xs text-[var(--pt-ink)]">
            <input
              type="checkbox"
              checked={isEarlyBorn}
              onChange={(e) => setIsEarlyBorn(e.target.checked)}
              className="h-4 w-4 accent-[var(--pt-accent)]"
            />
            <span>{copy.beforeAprilLabel}</span>
          </label>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {resumeTimeline.map((item) => (
            <div
              key={item.label}
              className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2"
            >
              <div className="text-xs text-[var(--pt-ink-muted)]">{item.label}</div>
              <div className="pt-mono mt-0.5 text-sm font-bold text-[var(--pt-ink)]">
                {item.wareki}
              </div>
              <div className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                {item.gregorian}
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={copy.tableEyebrow}
        title={copy.tableTitle}
        actions={
          <div className="relative w-64 max-w-full">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
            <ToolInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full py-1.5 pl-8 text-xs"
            />
          </div>
        }
      >
        <div className="max-h-[380px] overflow-auto border border-[var(--pt-border)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
              <tr>
                <th className="px-3 py-2 font-semibold">{copy.colGregorian}</th>
                <th className="px-3 py-2 font-semibold">{copy.colWareki}</th>
                <th className="px-3 py-2 font-semibold">{copy.colAbbr}</th>
                <th className="px-3 py-2 font-semibold">{copy.colAge}</th>
                <th className="px-3 py-2 font-semibold">{copy.colZodiac}</th>
              </tr>
            </thead>
            <tbody>
              {referenceRows.map((row) => (
                <tr
                  key={row.year}
                  className={`border-b border-[var(--pt-border)] transition-colors hover:bg-[var(--pt-surface-alt)] ${
                    row.year === REFERENCE_CURRENT_YEAR ? 'bg-[var(--pt-surface-alt)] font-semibold' : ''
                  }`}
                >
                  <td className="pt-mono px-3 py-1.5">{row.year}</td>
                  <td className="pt-mono px-3 py-1.5">
                    <span>{row.wareki}</span>
                    {row.transition && (
                      <ToolBadge tone="accent2" className="ml-2">
                        {row.transition}
                      </ToolBadge>
                    )}
                  </td>
                  <td className="pt-mono px-3 py-1.5 text-[var(--pt-ink-muted)]">{row.abbr}</td>
                  <td className="pt-mono px-3 py-1.5">
                    {row.age >= 0 ? row.age : '—'}
                  </td>
                  <td className="px-3 py-1.5">{row.zodiac}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ToolPanel>
    </div>
  )
}
