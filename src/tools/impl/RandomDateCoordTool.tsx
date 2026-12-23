import { Calendar, Download, ExternalLink, MapPin, Sparkles } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import {
  CopyButton,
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
import { exportTextFile, randomFloat } from '#/tools/random/randomEngine'

type TabKind = 'dates' | 'coords'
type DateFormatKind = 'iso-date' | 'iso-full' | 'unix' | 'readable'
type RegionId = 'global' | 'east-asia' | 'europe' | 'north-america' | 'japan' | 'custom'

interface BBox {
  minLat: number
  maxLat: number
  minLng: number
  maxLng: number
}

const REGION_BOXES: Record<Exclude<RegionId, 'custom'>, BBox> = {
  global: { minLat: -90, maxLat: 90, minLng: -180, maxLng: 180 },
  'east-asia': { minLat: 18, maxLat: 53, minLng: 73, maxLng: 146 },
  europe: { minLat: 36, maxLat: 70, minLng: -10, maxLng: 40 },
  'north-america': { minLat: 15, maxLat: 70, minLng: -165, maxLng: -55 },
  japan: { minLat: 24.4, maxLat: 45.5, minLng: 122.9, maxLng: 145.8 },
}

interface CoordPoint {
  lat: number
  lng: number
}

function toDms(value: number, isLat: boolean): string {
  const hemi = isLat ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W'
  const totalTenths = Math.round(Math.abs(value) * 36000)
  const deg = Math.floor(totalTenths / 36000)
  const min = Math.floor((totalTenths % 36000) / 600)
  const sec = ((totalTenths % 600) / 10).toFixed(1)
  return `${deg}°${min}'${sec}"${hemi}`
}

function escapeCsvField(value: string): string {
  return `"${value.replaceAll('"', '""')}"`
}

const COPY: Record<
  LocaleId,
  {
    tabDates: string
    tabCoords: string
    configEyebrow: string
    configTitleDates: string
    configTitleCoords: string
    outputEyebrow: string
    outputTitle: string
    startDate: string
    endDate: string
    formatLabel: string
    formatIsoDate: string
    formatIsoFull: string
    formatUnix: string
    formatReadable: string
    weekdaysOnly: string
    sortChrono: string
    countLabel: string
    generateDates: string
    regionLabel: string
    regions: Record<RegionId, string>
    minLat: string
    maxLat: string
    minLng: string
    maxLng: string
    precisionLabel: string
    generateCoords: string
    copyAll: string
    exportCsv: string
    openMap: string
    emptyPrompt: string
  }
> = {
  en: {
    tabDates: 'Random Dates & Times',
    tabCoords: 'Random Coordinates',
    configEyebrow: 'Range & Rules',
    configTitleDates: 'Date & Time Generator',
    configTitleCoords: 'Geographic Coordinate Generator',
    outputEyebrow: 'Generated Samples',
    outputTitle: 'Results',
    startDate: 'Start Date',
    endDate: 'End Date',
    formatLabel: 'Output Format',
    formatIsoDate: 'YYYY-MM-DD',
    formatIsoFull: 'ISO 8601 UTC',
    formatUnix: 'Unix Timestamp (s)',
    formatReadable: 'Local Readable',
    weekdaysOnly: 'Weekdays only (Mon–Fri)',
    sortChrono: 'Sort chronologically',
    countLabel: 'Count (1–200)',
    generateDates: 'Generate Dates',
    regionLabel: 'Geographic Region',
    regions: {
      global: 'Global (Uniform Sphere)',
      'east-asia': 'East Asia',
      europe: 'Europe',
      'north-america': 'North America',
      japan: 'Japan',
      custom: 'Custom Bounding Box',
    },
    minLat: 'Min Latitude',
    maxLat: 'Max Latitude',
    minLng: 'Min Longitude',
    maxLng: 'Max Longitude',
    precisionLabel: 'Decimal Precision',
    generateCoords: 'Generate Coordinates',
    copyAll: 'Copy All',
    exportCsv: 'Export CSV',
    openMap: 'Map',
    emptyPrompt: 'Set your range and click Generate.',
  },
  'zh-CN': {
    tabDates: '随机日期与时间',
    tabCoords: '随机地理坐标',
    configEyebrow: '区间与规则',
    configTitleDates: '随机日期时间生成器',
    configTitleCoords: '随机经纬度生成器',
    outputEyebrow: '生成列表',
    outputTitle: '输出结果',
    startDate: '起始日期',
    endDate: '结束日期',
    formatLabel: '输出格式',
    formatIsoDate: 'YYYY-MM-DD',
    formatIsoFull: 'ISO 8601 UTC',
    formatUnix: 'Unix 时间戳（秒）',
    formatReadable: '本地可读时间',
    weekdaysOnly: '仅限工作日（周一至周五）',
    sortChrono: '按时间顺序排列',
    countLabel: '生成数量 (1–200)',
    generateDates: '生成随机日期',
    regionLabel: '地理范围',
    regions: {
      global: '全球（球面均匀分布）',
      'east-asia': '东亚范围',
      europe: '欧洲范围',
      'north-america': '北美范围',
      japan: '日本范围',
      custom: '自定义经纬度框',
    },
    minLat: '最小纬度',
    maxLat: '最大纬度',
    minLng: '最小经度',
    maxLng: '最大经度',
    precisionLabel: '小数精度',
    generateCoords: '生成随机坐标',
    copyAll: '复制全部',
    exportCsv: '导出 CSV',
    openMap: '查看地图',
    emptyPrompt: '设置参数后点击生成即可获取结果。',
  },
  ja: {
    tabDates: 'ランダム日時',
    tabCoords: 'ランダム緯度・経度',
    configEyebrow: '範囲・ルール設定',
    configTitleDates: 'ランダム日時ジェネレーター',
    configTitleCoords: 'ランダム座標ジェネレーター',
    outputEyebrow: '生成サンプル',
    outputTitle: '出力結果',
    startDate: '開始日',
    endDate: '終了日',
    formatLabel: '出力フォーマット',
    formatIsoDate: 'YYYY-MM-DD',
    formatIsoFull: 'ISO 8601 UTC',
    formatUnix: 'Unix タイムスタンプ（秒）',
    formatReadable: 'ローカル表記',
    weekdaysOnly: '平日のみ（月〜金）',
    sortChrono: '時系列順に並べる',
    countLabel: '生成数 (1–200)',
    generateDates: '日時を生成',
    regionLabel: 'エリア選択',
    regions: {
      global: '全世界（球面一様分布）',
      'east-asia': '東アジア',
      europe: 'ヨーロッパ',
      'north-america': '北米',
      japan: '日本周辺',
      custom: 'カスタム範囲',
    },
    minLat: '最小緯度',
    maxLat: '最大緯度',
    minLng: '最小経度',
    maxLng: '最大経度',
    precisionLabel: '小数桁数',
    generateCoords: '座標を生成',
    copyAll: 'すべてコピー',
    exportCsv: 'CSV 出力',
    openMap: '地図',
    emptyPrompt: '範囲を設定して生成ボタンを押してください。',
  },
}

export function RandomDateCoordTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<TabKind>('dates')

  // Date state
  const [startDate, setStartDate] = useState('2024-01-01')
  const [endDate, setEndDate] = useState('2026-12-31')
  const [dateFormat, setDateFormat] = useState<DateFormatKind>('iso-date')
  const [weekdaysOnly, setWeekdaysOnly] = useState(false)
  const [sortChrono, setSortChrono] = useState(true)
  const [dateCount, setDateCount] = useState(10)
  const [generatedDates, setGeneratedDates] = useState<Date[]>([])

  // Coord state
  const [region, setRegion] = useState<RegionId>('global')
  const [minLat, setMinLat] = useState(-90)
  const [maxLat, setMaxLat] = useState(90)
  const [minLng, setMinLng] = useState(-180)
  const [maxLng, setMaxLng] = useState(180)
  const [precision, setPrecision] = useState(5)
  const [coordCount, setCoordCount] = useState(8)
  const [coords, setCoords] = useState<CoordPoint[]>([])

  const generateDates = useCallback(() => {
    const startDayMs = Date.parse(`${startDate}T00:00:00Z`)
    const endDayMs = Date.parse(`${endDate}T00:00:00Z`)
    if (!Number.isFinite(startDayMs) || !Number.isFinite(endDayMs)) return
    const [minDate, maxDate] =
      startDayMs <= endDayMs ? [startDate, endDate] : [endDate, startDate]
    const lo = Date.parse(`${minDate}T00:00:00Z`)
    const hi = Date.parse(`${maxDate}T23:59:59.999Z`)
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return
    const qty = Math.max(1, Math.min(200, Math.floor(dateCount) || 1))

    const out: Date[] = []
    let attempts = 0
    while (out.length < qty && attempts < qty * 20) {
      attempts++
      const ms = lo + Math.floor(randomFloat() * (hi - lo + 1))
      const d = new Date(ms)
      if (weekdaysOnly) {
        const day = d.getUTCDay()
        if (day === 0 || day === 6) continue
      }
      out.push(d)
    }
    if (sortChrono) out.sort((a, b) => a.getTime() - b.getTime())
    setGeneratedDates(out)
  }, [dateCount, endDate, sortChrono, startDate, weekdaysOnly])

  const generateCoords = useCallback(() => {
    const box: BBox =
      region === 'custom'
        ? {
            minLat: Math.max(-90, Math.min(90, Math.min(minLat, maxLat))),
            maxLat: Math.max(-90, Math.min(90, Math.max(minLat, maxLat))),
            minLng: Math.max(-180, Math.min(180, Math.min(minLng, maxLng))),
            maxLng: Math.max(-180, Math.min(180, Math.max(minLng, maxLng))),
          }
        : REGION_BOXES[region]

    const qty = Math.max(1, Math.min(200, Math.floor(coordCount) || 1))
    const sinMin = Math.sin((box.minLat * Math.PI) / 180)
    const sinMax = Math.sin((box.maxLat * Math.PI) / 180)
    const out: CoordPoint[] = []

    for (let i = 0; i < qty; i++) {
      // Uniform surface area sampling on a sphere
      const sinLat = sinMin + randomFloat() * (sinMax - sinMin)
      const lat = (Math.asin(Math.max(-1, Math.min(1, sinLat))) * 180) / Math.PI
      const lng = box.minLng + randomFloat() * (box.maxLng - box.minLng)
      out.push({ lat, lng })
    }
    setCoords(out)
  }, [coordCount, maxLat, maxLng, minLat, minLng, region])

  const formattedDates = useMemo(
    () =>
      generatedDates.map((d) => {
        if (dateFormat === 'iso-date') return d.toISOString().slice(0, 10)
        if (dateFormat === 'iso-full') return d.toISOString()
        if (dateFormat === 'unix') return String(Math.floor(d.getTime() / 1000))
        return d.toLocaleString()
      }),
    [dateFormat, generatedDates],
  )

  const formattedCoords = useMemo(
    () =>
      coords.map((pt) => ({
        lat: pt.lat.toFixed(precision),
        lng: pt.lng.toFixed(precision),
        dms: `${toDms(pt.lat, true)}, ${toDms(pt.lng, false)}`,
        mapUrl: `https://www.openstreetmap.org/?mlat=${pt.lat.toFixed(precision)}&mlon=${pt.lng.toFixed(precision)}#map=6/${pt.lat.toFixed(precision)}/${pt.lng.toFixed(precision)}`,
      })),
    [coords, precision],
  )

  const copyPayload =
    tab === 'dates'
      ? formattedDates.join('\n')
      : formattedCoords.map((c) => `${c.lat}, ${c.lng}`).join('\n')

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <ToolButton
          variant={tab === 'dates' ? 'primary' : 'ghost'}
          onClick={() => setTab('dates')}
        >
          <Calendar className="h-4 w-4" />
          <span>{copy.tabDates}</span>
        </ToolButton>
        <ToolButton
          variant={tab === 'coords' ? 'primary' : 'ghost'}
          onClick={() => setTab('coords')}
        >
          <MapPin className="h-4 w-4" />
          <span>{copy.tabCoords}</span>
        </ToolButton>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <ToolPanel
          eyebrow={copy.configEyebrow}
          title={tab === 'dates' ? copy.configTitleDates : copy.configTitleCoords}
        >
          {tab === 'dates' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.startDate}>
                  <ToolInput
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </ToolField>
                <ToolField label={copy.endDate}>
                  <ToolInput
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </ToolField>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.formatLabel}>
                  <ToolSelect
                    value={dateFormat}
                    onChange={(e) => setDateFormat(e.target.value as DateFormatKind)}
                  >
                    <option value="iso-date">{copy.formatIsoDate}</option>
                    <option value="iso-full">{copy.formatIsoFull}</option>
                    <option value="unix">{copy.formatUnix}</option>
                    <option value="readable">{copy.formatReadable}</option>
                  </ToolSelect>
                </ToolField>
                <ToolField label={copy.countLabel}>
                  <ToolInput
                    type="number"
                    min={1}
                    max={200}
                    value={dateCount}
                    onChange={(e) => setDateCount(Number(e.target.value))}
                  />
                </ToolField>
              </div>

              <div className="space-y-2">
                <ToolToggle
                  checked={weekdaysOnly}
                  onChange={setWeekdaysOnly}
                  label={copy.weekdaysOnly}
                />
                <ToolToggle
                  checked={sortChrono}
                  onChange={setSortChrono}
                  label={copy.sortChrono}
                />
              </div>

              <ToolButton variant="primary" className="w-full" onClick={generateDates}>
                <Sparkles className="h-4 w-4" />
                <span>{copy.generateDates}</span>
              </ToolButton>
            </div>
          ) : (
            <div className="space-y-4">
              <ToolField label={copy.regionLabel}>
                <ToolSelect
                  value={region}
                  onChange={(e) => {
                    const next = e.target.value as RegionId
                    setRegion(next)
                    if (next !== 'custom') {
                      const b = REGION_BOXES[next]
                      setMinLat(b.minLat)
                      setMaxLat(b.maxLat)
                      setMinLng(b.minLng)
                      setMaxLng(b.maxLng)
                    }
                  }}
                >
                  {(Object.keys(copy.regions) as RegionId[]).map((r) => (
                    <option key={r} value={r}>
                      {copy.regions[r]}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>

              {region === 'custom' && (
                <div className="grid grid-cols-2 gap-3">
                  <ToolField label={copy.minLat}>
                    <ToolInput
                      type="number"
                      min={-90}
                      max={90}
                      step="0.1"
                      value={minLat}
                      onChange={(e) => setMinLat(Number(e.target.value))}
                    />
                  </ToolField>
                  <ToolField label={copy.maxLat}>
                    <ToolInput
                      type="number"
                      min={-90}
                      max={90}
                      step="0.1"
                      value={maxLat}
                      onChange={(e) => setMaxLat(Number(e.target.value))}
                    />
                  </ToolField>
                  <ToolField label={copy.minLng}>
                    <ToolInput
                      type="number"
                      min={-180}
                      max={180}
                      step="0.1"
                      value={minLng}
                      onChange={(e) => setMinLng(Number(e.target.value))}
                    />
                  </ToolField>
                  <ToolField label={copy.maxLng}>
                    <ToolInput
                      type="number"
                      min={-180}
                      max={180}
                      step="0.1"
                      value={maxLng}
                      onChange={(e) => setMaxLng(Number(e.target.value))}
                    />
                  </ToolField>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.countLabel}>
                  <ToolInput
                    type="number"
                    min={1}
                    max={200}
                    value={coordCount}
                    onChange={(e) => setCoordCount(Number(e.target.value))}
                  />
                </ToolField>
                <ToolField label={copy.precisionLabel}>
                  <ToolSelect
                    value={precision}
                    onChange={(e) => setPrecision(Number(e.target.value))}
                  >
                    {[2, 4, 5, 6].map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>
              </div>

              <ToolButton variant="primary" className="w-full" onClick={generateCoords}>
                <Sparkles className="h-4 w-4" />
                <span>{copy.generateCoords}</span>
              </ToolButton>
            </div>
          )}
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.outputEyebrow}
          title={copy.outputTitle}
          actions={
            copyPayload && (
              <div className="flex items-center gap-2">
                <CopyButton value={copyPayload} label={copy.copyAll} />
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (tab === 'dates') {
                      exportTextFile(
                        'random-dates.csv',
                        `index,date\n${formattedDates.map((d, i) => `${i + 1},${escapeCsvField(d)}`).join('\n')}`,
                        'text/csv;charset=utf-8',
                      )
                    } else {
                      exportTextFile(
                        'random-coordinates.csv',
                        `index,latitude,longitude,dms\n${formattedCoords.map((c, i) => `${i + 1},${c.lat},${c.lng},${escapeCsvField(c.dms)}`).join('\n')}`,
                        'text/csv;charset=utf-8',
                      )
                    }
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportCsv}</span>
                </ToolButton>
              </div>
            )
          }
        >
          {tab === 'dates' ? (
            formattedDates.length === 0 ? (
              <div className="flex min-h-[240px] items-center justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-xs text-[var(--pt-ink-muted)]">
                {copy.emptyPrompt}
              </div>
            ) : (
              <div className="max-h-80 divide-y divide-[var(--pt-border-subtle)] overflow-y-auto border border-[var(--pt-border)]">
                {formattedDates.map((val, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-2 pt-mono text-xs"
                  >
                    <span className="text-[var(--pt-ink-muted)]">#{idx + 1}</span>
                    <span className="font-semibold text-[var(--pt-ink)]">{val}</span>
                  </div>
                ))}
              </div>
            )
          ) : formattedCoords.length === 0 ? (
            <div className="flex min-h-[240px] items-center justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-xs text-[var(--pt-ink-muted)]">
              {copy.emptyPrompt}
            </div>
          ) : (
            <div className="max-h-80 divide-y divide-[var(--pt-border-subtle)] overflow-y-auto border border-[var(--pt-border)]">
              {formattedCoords.map((pt, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="pt-mono font-bold text-[var(--pt-ink)]">
                      {pt.lat}, {pt.lng}
                    </div>
                    <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {pt.dms}
                    </div>
                  </div>
                  <a
                    href={pt.mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1"
                  >
                    <ToolBadge tone="accent2">
                      <span>{copy.openMap}</span>
                      <ExternalLink className="h-3 w-3" />
                    </ToolBadge>
                  </a>
                </div>
              ))}
            </div>
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
