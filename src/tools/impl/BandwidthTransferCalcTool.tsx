import { ArrowLeftRight, Gauge, Globe2, HardDriveDownload } from 'lucide-react'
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

type SizeUnit = 'KB' | 'MB' | 'GB' | 'TB' | 'MiB' | 'GiB' | 'TiB'
type SpeedUnit = 'Kbps' | 'Mbps' | 'Gbps' | 'KB/s' | 'MB/s' | 'GB/s' | 'MiB/s'

const SIZE_TO_BYTES: Record<SizeUnit, number> = {
  KB: 1e3,
  MB: 1e6,
  GB: 1e9,
  TB: 1e12,
  MiB: 1024 ** 2,
  GiB: 1024 ** 3,
  TiB: 1024 ** 4,
}

// Convert speed unit -> bits per second (bps)
const SPEED_TO_BPS: Record<SpeedUnit, number> = {
  Kbps: 1e3,
  Mbps: 1e6,
  Gbps: 1e9,
  'KB/s': 8e3,
  'MB/s': 8e6,
  'GB/s': 8e9,
  'MiB/s': 8 * 1024 * 1024,
}

const SIZE_PRESETS: Array<{ label: string; value: number; unit: SizeUnit }> = [
  { label: '100 MB', value: 100, unit: 'MB' },
  { label: '1 GB', value: 1, unit: 'GB' },
  { label: '10 GB', value: 10, unit: 'GB' },
  { label: '50 GB', value: 50, unit: 'GB' },
  { label: '500 GB', value: 500, unit: 'GB' },
  { label: '2 TB', value: 2, unit: 'TB' },
]

const SPEED_PRESETS: Array<{ label: string; value: number; unit: SpeedUnit }> = [
  { label: '50 Mbps (4G)', value: 50, unit: 'Mbps' },
  { label: '100 Mbps', value: 100, unit: 'Mbps' },
  { label: '300 Mbps (Fiber)', value: 300, unit: 'Mbps' },
  { label: '500 Mbps', value: 500, unit: 'Mbps' },
  { label: '1 Gbps (LAN)', value: 1, unit: 'Gbps' },
  { label: '2.5 Gbps', value: 2.5, unit: 'Gbps' },
  { label: '10 Gbps', value: 10, unit: 'Gbps' },
]

const COMPARE_SPEEDS: Array<{ name: string; bps: number }> = [
  { name: '10 Mbps (DSL / Basic)', bps: 10e6 },
  { name: '50 Mbps (4G LTE)', bps: 50e6 },
  { name: '100 Mbps (Fast Ethernet)', bps: 100e6 },
  { name: '300 Mbps (Home Fiber)', bps: 300e6 },
  { name: '500 Mbps (5G / Wi-Fi 6)', bps: 500e6 },
  { name: '1 Gbps (Gigabit LAN)', bps: 1e9 },
  { name: '2.5 Gbps (NAS 2.5G)', bps: 2.5e9 },
  { name: '10 Gbps (10GbE / Data Center)', bps: 10e9 },
]

function formatDuration(seconds: number, locale: LocaleId): string {
  if (seconds === Number.POSITIVE_INFINITY) return '∞'
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s'
  if (seconds < 0.9995) return `${(seconds * 1000).toFixed(0)} ms`
  if (seconds < 59.95) return `${seconds.toFixed(1)} s`

  const total = Math.round(seconds)
  const d = Math.floor(total / 86400)
  const h = Math.floor((total % 86400) / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60

  const parts: string[] = []
  if (locale === 'zh-CN') {
    if (d > 0) parts.push(`${d}天`)
    if (h > 0) parts.push(`${h}小时`)
    if (m > 0) parts.push(`${m}分`)
    if (d === 0 && s > 0) parts.push(`${s}秒`)
    return parts.join(' ') || '0秒'
  }
  if (locale === 'ja') {
    if (d > 0) parts.push(`${d}日`)
    if (h > 0) parts.push(`${h}時間`)
    if (m > 0) parts.push(`${m}分`)
    if (d === 0 && s > 0) parts.push(`${s}秒`)
    return parts.join(' ') || '0秒'
  }
  if (d > 0) parts.push(`${d}d`)
  if (h > 0) parts.push(`${h}h`)
  if (m > 0) parts.push(`${m}m`)
  if (d === 0 && s > 0) parts.push(`${s}s`)
  return parts.join(' ') || '0s'
}

function formatNum(n: number): string {
  if (!Number.isFinite(n) || n === 0) return '0'
  if (n >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
  if (n >= 10) return n.toFixed(2).replace(/\.?0+$/, '')
  if (n >= 0.1) return n.toFixed(3).replace(/\.?0+$/, '')
  return n.toPrecision(3)
}

const COPY: Record<
  LocaleId,
  {
    transferTitle: string
    converterTitle: string
    cdnTitle: string
    compareTitle: string
    fileSize: string
    speedLabel: string
    overheadLabel: string
    overheadHint: string
    estTime: string
    effectiveRate: string
    rawBits: string
    convertInput: string
    pageSize: string
    dailyViews: string
    peakFactor: string
    monthlyTraffic: string
    yearlyTraffic: string
    avgBandwidth: string
    peakBandwidth: string
    colLink: string
    colEffective: string
    colTime: string
    egressCostNote: string
  }
> = {
  en: {
    transferTitle: 'File Download / Transfer Time Calculator',
    converterTitle: 'Bandwidth & Throughput Unit Converter',
    cdnTitle: 'Monthly CDN & Hosting Bandwidth Estimator',
    compareTitle: 'Transfer Time Across Common Connections',
    fileSize: 'File / Backup Size',
    speedLabel: 'Connection Speed',
    overheadLabel: 'Protocol Overhead',
    overheadHint: 'TCP/IP, TLS & Wi-Fi overhead (10% typical)',
    estTime: 'Estimated Transfer Time',
    effectiveRate: 'Effective Throughput',
    rawBits: 'Total Payload',
    convertInput: 'Enter Speed Value',
    pageSize: 'Avg Payload per View (MB)',
    dailyViews: 'Daily Pageviews / Downloads',
    peakFactor: 'Peak / Redundancy Multiplier',
    monthlyTraffic: 'Monthly Transfer (30d)',
    yearlyTraffic: 'Annual Transfer (365d)',
    avgBandwidth: 'Average Bandwidth',
    peakBandwidth: 'Recommended Peak Bandwidth',
    colLink: 'Connection',
    colEffective: 'Effective Speed',
    colTime: 'Transfer Time',
    egressCostNote: 'Reference egress cost',
  },
  'zh-CN': {
    transferTitle: '文件下载 / 传输耗时计算器',
    converterTitle: '带宽与下载速率实时换算',
    cdnTitle: '月度 CDN / 服务器流量与带宽估算',
    compareTitle: '常见网络环境耗时对比',
    fileSize: '文件 / 备份体积',
    speedLabel: '网络带宽 / 传输速率',
    overheadLabel: '协议与传输损耗',
    overheadHint: 'TCP/TLS/Wi-Fi 常见开销（默认约 10%）',
    estTime: '预计传输耗时',
    effectiveRate: '实际有效下载速率',
    rawBits: '总传输比特量',
    convertInput: '输入待换算速率',
    pageSize: '单次页面/文件体积 (MB)',
    dailyViews: '日均访问量 / 下载次数',
    peakFactor: '高峰冗余系数',
    monthlyTraffic: '月度总流量 (30天)',
    yearlyTraffic: '年度总流量 (365天)',
    avgBandwidth: '平均持续带宽',
    peakBandwidth: '建议峰值带宽',
    colLink: '网络规格',
    colEffective: '有效速率',
    colTime: '预计耗时',
    egressCostNote: '参考公网流量费用',
  },
  ja: {
    transferTitle: 'ファイル転送・ダウンロード時間計算',
    converterTitle: '回線速度・転送レート単位変換',
    cdnTitle: '月間 CDN・サーバー帯域見積もり',
    compareTitle: '主要回線での所要時間比較',
    fileSize: 'ファイル / バックアップ容量',
    speedLabel: '回線速度 / 転送速度',
    overheadLabel: 'プロトコルオーバーヘッド',
    overheadHint: 'TCP/TLS・Wi-Fi 損失（標準 10%）',
    estTime: '推定転送時間',
    effectiveRate: '実効スループット',
    rawBits: '総データ量',
    convertInput: '速度を入力',
    pageSize: '1リクエスト平均容量 (MB)',
    dailyViews: '1日あたりの PV / DL 数',
    peakFactor: 'ピーク倍率',
    monthlyTraffic: '月間転送量 (30日)',
    yearlyTraffic: '年間転送量 (365日)',
    avgBandwidth: '平均必要帯域',
    peakBandwidth: '推奨ピーク帯域',
    colLink: '回線種別',
    colEffective: '実効速度',
    colTime: '所要時間',
    egressCostNote: '参考転送料金',
  },
}

export function BandwidthTransferCalcTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  // File Transfer state
  const [sizeVal, setSizeVal] = useState(10)
  const [sizeUnit, setSizeUnit] = useState<SizeUnit>('GB')
  const [speedVal, setSpeedVal] = useState(300)
  const [speedUnit, setSpeedUnit] = useState<SpeedUnit>('Mbps')
  const [overheadPct, setOverheadPct] = useState(10)

  // Unit converter state
  const [convVal, setConvVal] = useState(1000)
  const [convUnit, setConvUnit] = useState<SpeedUnit>('Mbps')

  // CDN estimator state
  const [pageSizeMb, setPageSizeMb] = useState(2.5)
  const [dailyViews, setDailyViews] = useState(50000)
  const [peakFactor, setPeakFactor] = useState(2.5)

  const transfer = useMemo(() => {
    const bytes = Math.max(0, sizeVal) * SIZE_TO_BYTES[sizeUnit]
    const totalBits = bytes * 8
    const rawBps = Math.max(0, speedVal) * SPEED_TO_BPS[speedUnit]
    const efficiency = Math.max(0.1, (100 - overheadPct) / 100)
    const effectiveBps = rawBps * efficiency
    const seconds =
      effectiveBps <= 0 ? (totalBits > 0 ? Number.POSITIVE_INFINITY : 0) : totalBits / effectiveBps
    const effectiveMBs = effectiveBps <= 0 ? 0 : effectiveBps / 8e6
    const effectiveMbps = effectiveBps <= 0 ? 0 : effectiveBps / 1e6
    return {
      bytes,
      totalBits,
      seconds,
      effectiveMBs,
      effectiveMbps,
      efficiency,
    }
  }, [sizeVal, sizeUnit, speedVal, speedUnit, overheadPct])

  const convertedSpeeds = useMemo(() => {
    const bps = Math.max(0, convVal) * SPEED_TO_BPS[convUnit]
    return (Object.keys(SPEED_TO_BPS) as SpeedUnit[]).map((u) => ({
      unit: u,
      value: formatNum(bps / SPEED_TO_BPS[u]),
    }))
  }, [convVal, convUnit])

  const cdn = useMemo(() => {
    const dailyBytes = Math.max(0, pageSizeMb) * 1e6 * Math.max(0, dailyViews)
    const monthlyGB = (dailyBytes * 30) / 1e9
    const yearlyTB = (dailyBytes * 365) / 1e12
    const avgMbps = (dailyBytes * 8) / 86400 / 1e6
    const peakMbps = avgMbps * Math.max(1, peakFactor)
    return {
      monthlyGB,
      yearlyTB,
      avgMbps,
      peakMbps,
      costLow: monthlyGB * 0.01,
      costMid: monthlyGB * 0.05,
      costHigh: monthlyGB * 0.09,
    }
  }, [pageSizeMb, dailyViews, peakFactor])

  return (
    <div className="space-y-5">
      {/* Section 1: File Transfer Calculator */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
        <ToolPanel title={copy.transferTitle}>
          <div className="space-y-4">
            <ToolField label={copy.fileSize}>
              <div className="flex gap-2">
                <ToolInput
                  type="number"
                  min={0}
                  step="any"
                  value={sizeVal}
                  onChange={(e) => setSizeVal(Number(e.target.value) || 0)}
                  className="pt-mono flex-1"
                />
                <ToolSelect
                  value={sizeUnit}
                  onChange={(e) => setSizeUnit(e.target.value as SizeUnit)}
                  className="w-28"
                >
                  {(Object.keys(SIZE_TO_BYTES) as SizeUnit[]).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </ToolSelect>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SIZE_PRESETS.map((p) => (
                  <ToolButton
                    key={p.label}
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSizeVal(p.value)
                      setSizeUnit(p.unit)
                    }}
                  >
                    {p.label}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <ToolField label={copy.speedLabel}>
              <div className="flex gap-2">
                <ToolInput
                  type="number"
                  min={0}
                  step="any"
                  value={speedVal}
                  onChange={(e) => setSpeedVal(Number(e.target.value) || 0)}
                  className="pt-mono flex-1"
                />
                <ToolSelect
                  value={speedUnit}
                  onChange={(e) => setSpeedUnit(e.target.value as SpeedUnit)}
                  className="w-28"
                >
                  {(Object.keys(SPEED_TO_BPS) as SpeedUnit[]).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </ToolSelect>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SPEED_PRESETS.map((p) => (
                  <ToolButton
                    key={p.label}
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSpeedVal(p.value)
                      setSpeedUnit(p.unit)
                    }}
                  >
                    {p.label}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <ToolField label={`${copy.overheadLabel}: ${overheadPct}%`} hint={copy.overheadHint}>
              <input
                type="range"
                min={0}
                max={40}
                value={overheadPct}
                onChange={(e) => setOverheadPct(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
            </ToolField>

            <div className="grid gap-3 pt-1 sm:grid-cols-3">
              <StatTile
                label={copy.estTime}
                value={formatDuration(transfer.seconds, locale)}
              />
              <StatTile
                label={copy.effectiveRate}
                value={`${formatNum(transfer.effectiveMBs)} MB/s`}
                sub={`${formatNum(transfer.effectiveMbps)} Mbps`}
              />
              <StatTile
                label={copy.rawBits}
                value={`${formatNum(transfer.bytes / 1e9)} GB`}
                sub={`${formatNum(transfer.bytes / 1024 ** 3)} GiB`}
              />
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          title={copy.compareTitle}
          actions={<ToolBadge>{`${sizeVal} ${sizeUnit}`}</ToolBadge>}
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-left">
                  <th className="py-2 pr-2 pt-label">{copy.colLink}</th>
                  <th className="px-2 py-2 pt-label">{copy.colEffective}</th>
                  <th className="py-2 pl-2 text-right pt-label">{copy.colTime}</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_SPEEDS.map((row) => {
                  const effBps = row.bps * transfer.efficiency
                  const sec = transfer.totalBits / effBps
                  return (
                    <tr
                      key={row.name}
                      className="border-b border-[var(--pt-border)]/50 hover:bg-[var(--pt-surface-alt)]"
                    >
                      <td className="py-2 pr-2 font-medium text-[var(--pt-ink)]">{row.name}</td>
                      <td className="px-2 py-2 pt-mono text-[var(--pt-ink-muted)]">
                        {formatNum(effBps / 8e6)} MB/s
                      </td>
                      <td className="py-2 pl-2 text-right pt-mono font-semibold text-[var(--pt-accent)]">
                        {formatDuration(sec, locale)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </ToolPanel>
      </div>

      {/* Section 2: Speed Converter + Section 3: CDN Traffic Estimator */}
      <div className="grid gap-5 lg:grid-cols-2">
        <ToolPanel
          title={copy.converterTitle}
          actions={<ArrowLeftRight className="h-4 w-4 text-[var(--pt-accent)]" />}
        >
          <div className="space-y-4">
            <ToolField label={copy.convertInput}>
              <div className="flex gap-2">
                <ToolInput
                  type="number"
                  min={0}
                  step="any"
                  value={convVal}
                  onChange={(e) => setConvVal(Number(e.target.value) || 0)}
                  className="pt-mono flex-1"
                />
                <ToolSelect
                  value={convUnit}
                  onChange={(e) => setConvUnit(e.target.value as SpeedUnit)}
                  className="w-28"
                >
                  {(Object.keys(SPEED_TO_BPS) as SpeedUnit[]).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </ToolSelect>
              </div>
            </ToolField>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {convertedSpeeds.map((item) => (
                <div
                  key={item.unit}
                  className="flex flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="pt-label">{item.unit}</span>
                    <CopyButton value={`${item.value} ${item.unit}`} label="" />
                  </div>
                  <div className="mt-1 truncate pt-mono text-sm font-bold text-[var(--pt-ink)]">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          title={copy.cdnTitle}
          actions={<Globe2 className="h-4 w-4 text-[var(--pt-accent)]" />}
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <ToolField label={copy.pageSize}>
                <ToolInput
                  type="number"
                  min={0}
                  step="0.1"
                  value={pageSizeMb}
                  onChange={(e) => setPageSizeMb(Number(e.target.value) || 0)}
                  className="pt-mono"
                />
              </ToolField>
              <ToolField label={copy.dailyViews}>
                <ToolInput
                  type="number"
                  min={0}
                  step={1000}
                  value={dailyViews}
                  onChange={(e) => setDailyViews(Number(e.target.value) || 0)}
                  className="pt-mono"
                />
              </ToolField>
              <ToolField label={`${copy.peakFactor} (${peakFactor}×)`}>
                <ToolInput
                  type="number"
                  min={1}
                  max={20}
                  step={0.5}
                  value={peakFactor}
                  onChange={(e) => setPeakFactor(Math.max(1, Number(e.target.value) || 1))}
                  className="pt-mono"
                />
              </ToolField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <StatTile
                label={copy.monthlyTraffic}
                value={
                  cdn.monthlyGB >= 1000
                    ? `${formatNum(cdn.monthlyGB / 1000)} TB`
                    : `${formatNum(cdn.monthlyGB)} GB`
                }
                sub={`${formatNum(cdn.monthlyGB / 30)} GB / day`}
              />
              <StatTile
                label={copy.yearlyTraffic}
                value={`${formatNum(cdn.yearlyTB)} TB`}
              />
              <StatTile
                label={copy.avgBandwidth}
                value={`${formatNum(cdn.avgMbps)} Mbps`}
              />
              <StatTile
                label={copy.peakBandwidth}
                value={`${formatNum(cdn.peakMbps)} Mbps`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs text-[var(--pt-ink-muted)]">
              <Gauge className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
              <span>{copy.egressCostNote}:</span>
              <span className="pt-mono text-[var(--pt-ink)]">
                $0.01/GB ≈ ${formatNum(cdn.costLow)}/mo · $0.05/GB ≈ ${formatNum(cdn.costMid)}/mo · $0.09/GB ≈ ${formatNum(cdn.costHigh)}/mo
              </span>
            </div>
          </div>
        </ToolPanel>
      </div>
      <span className="sr-only">
        <HardDriveDownload />
      </span>
    </div>
  )
}
