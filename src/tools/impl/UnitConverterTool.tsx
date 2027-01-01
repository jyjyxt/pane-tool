import { ArrowLeftRight, Check, Copy } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import type { ToolEngineProps } from '#/tools/types'

export interface UnitDefinition {
  id: string
  symbol: string
  label: string
  /** Multiply by `factor` (and add `offset` first if affine, e.g. Celsius/Fahrenheit) to reach base unit */
  factor: number
  offset?: number
  /** Optional custom affine scale for temperature: base = (val + preOffset) * factor + postOffset */
  postOffset?: number
}

export type UnitDimensionPreset =
  | 'length'
  | 'weight'
  | 'temperature'
  | 'data-storage'
  | 'speed'
  | 'area'
  | 'volume'
  | 'time'
  | 'css-units'
  | 'angle'

export interface UnitConverterEngineConfig {
  dimension?: UnitDimensionPreset
  defaultFrom?: string
  defaultTo?: string
  defaultValue?: number
  precision?: number
  units?: UnitDefinition[]
}

const PRESET_UNITS: Record<UnitDimensionPreset, readonly UnitDefinition[]> = {
  length: [
    { id: 'mm', symbol: 'mm', label: 'Millimeter (mm)', factor: 0.001 },
    { id: 'cm', symbol: 'cm', label: 'Centimeter (cm)', factor: 0.01 },
    { id: 'm', symbol: 'm', label: 'Meter (m)', factor: 1 },
    { id: 'km', symbol: 'km', label: 'Kilometer (km)', factor: 1000 },
    { id: 'in', symbol: 'in', label: 'Inch (in)', factor: 0.0254 },
    { id: 'ft', symbol: 'ft', label: 'Foot (ft)', factor: 0.3048 },
    { id: 'yd', symbol: 'yd', label: 'Yard (yd)', factor: 0.9144 },
    { id: 'mi', symbol: 'mi', label: 'Mile (mi)', factor: 1609.344 },
  ],
  weight: [
    { id: 'mg', symbol: 'mg', label: 'Milligram (mg)', factor: 0.001 },
    { id: 'g', symbol: 'g', label: 'Gram (g)', factor: 1 },
    { id: 'kg', symbol: 'kg', label: 'Kilogram (kg)', factor: 1000 },
    { id: 'oz', symbol: 'oz', label: 'Ounce (oz)', factor: 28.349523125 },
    { id: 'lb', symbol: 'lb', label: 'Pound (lb)', factor: 453.59237 },
    { id: 't', symbol: 't', label: 'Metric Ton (t)', factor: 1_000_000 },
  ],
  temperature: [
    { id: 'c', symbol: '°C', label: 'Celsius (°C)', factor: 1, offset: 0, postOffset: 0 },
    { id: 'f', symbol: '°F', label: 'Fahrenheit (°F)', factor: 5 / 9, offset: -32, postOffset: 0 },
    { id: 'k', symbol: 'K', label: 'Kelvin (K)', factor: 1, offset: -273.15, postOffset: 0 },
  ],
  'data-storage': [
    { id: 'b', symbol: 'B', label: 'Byte (B)', factor: 1 },
    { id: 'kb', symbol: 'KB', label: 'Kilobyte (KB, 1000)', factor: 1e3 },
    { id: 'kib', symbol: 'KiB', label: 'Kibibyte (KiB, 1024)', factor: 1024 },
    { id: 'mb', symbol: 'MB', label: 'Megabyte (MB, 1000²)', factor: 1e6 },
    { id: 'mib', symbol: 'MiB', label: 'Mebibyte (MiB, 1024²)', factor: 1024 ** 2 },
    { id: 'gb', symbol: 'GB', label: 'Gigabyte (GB, 1000³)', factor: 1e9 },
    { id: 'gib', symbol: 'GiB', label: 'Gibibyte (GiB, 1024³)', factor: 1024 ** 3 },
    { id: 'tb', symbol: 'TB', label: 'Terabyte (TB, 1000⁴)', factor: 1e12 },
    { id: 'tib', symbol: 'TiB', label: 'Tebibyte (TiB, 1024⁴)', factor: 1024 ** 4 },
  ],
  speed: [
    { id: 'mps', symbol: 'm/s', label: 'Meters/second (m/s)', factor: 1 },
    { id: 'kph', symbol: 'km/h', label: 'Kilometers/hour (km/h)', factor: 1 / 3.6 },
    { id: 'mph', symbol: 'mph', label: 'Miles/hour (mph)', factor: 0.44704 },
    { id: 'knot', symbol: 'kn', label: 'Knot (kn)', factor: 0.514444 },
  ],
  area: [
    { id: 'sqm', symbol: 'm²', label: 'Square Meter (m²)', factor: 1 },
    { id: 'sqkm', symbol: 'km²', label: 'Square Kilometer (km²)', factor: 1e6 },
    { id: 'sqft', symbol: 'ft²', label: 'Square Foot (ft²)', factor: 0.09290304 },
    { id: 'acre', symbol: 'ac', label: 'Acre (ac)', factor: 4046.8564224 },
    { id: 'ha', symbol: 'ha', label: 'Hectare (ha)', factor: 10000 },
  ],
  volume: [
    { id: 'ml', symbol: 'mL', label: 'Milliliter (mL)', factor: 0.001 },
    { id: 'l', symbol: 'L', label: 'Liter (L)', factor: 1 },
    { id: 'floz', symbol: 'fl oz', label: 'US Fluid Ounce (fl oz)', factor: 0.0295735296 },
    { id: 'cup', symbol: 'cup', label: 'US Cup', factor: 0.2365882365 },
    { id: 'gal', symbol: 'gal', label: 'US Gallon (gal)', factor: 3.785411784 },
  ],
  time: [
    { id: 'ms', symbol: 'ms', label: 'Millisecond (ms)', factor: 0.001 },
    { id: 's', symbol: 's', label: 'Second (s)', factor: 1 },
    { id: 'min', symbol: 'min', label: 'Minute (min)', factor: 60 },
    { id: 'h', symbol: 'h', label: 'Hour (h)', factor: 3600 },
    { id: 'd', symbol: 'd', label: 'Day (d)', factor: 86400 },
    { id: 'wk', symbol: 'wk', label: 'Week (wk)', factor: 604800 },
  ],
  'css-units': [
    { id: 'px', symbol: 'px', label: 'Pixels (px)', factor: 1 },
    { id: 'rem', symbol: 'rem', label: 'Root EM (rem, 16px base)', factor: 16 },
    { id: 'em', symbol: 'em', label: 'EM (em, 16px base)', factor: 16 },
    { id: 'pt', symbol: 'pt', label: 'Points (pt)', factor: 96 / 72 },
    { id: 'in', symbol: 'in', label: 'CSS Inches (in)', factor: 96 },
    { id: 'cm', symbol: 'cm', label: 'CSS Centimeters (cm)', factor: 96 / 2.54 },
  ],
  angle: [
    { id: 'deg', symbol: '°', label: 'Degree (°)', factor: 1 },
    { id: 'rad', symbol: 'rad', label: 'Radian (rad)', factor: 180 / Math.PI },
    { id: 'grad', symbol: 'gon', label: 'Gradian (gon)', factor: 0.9 },
    { id: 'turn', symbol: 'turn', label: 'Turn', factor: 360 },
  ],
}

function convertValue(value: number, from: UnitDefinition, to: UnitDefinition): number {
  const base = (value + (from.offset ?? 0)) * from.factor + (from.postOffset ?? 0)
  return (base - (to.postOffset ?? 0)) / to.factor - (to.offset ?? 0)
}

function formatNumber(n: number, precision: number): string {
  if (!Number.isFinite(n)) return '—'
  if (n === 0) return '0'
  const abs = Math.abs(n)
  if (abs >= 1e12 || abs < 1e-6) {
    return n.toExponential(Math.min(6, precision))
  }
  return Number(n.toFixed(precision)).toString()
}

interface CopyStrings {
  eyebrow: string
  title: string
  inputLabel: string
  fromLabel: string
  toLabel: string
  swap: string
  copy: string
  copied: string
  resultLabel: string
  allUnitsTitle: string
}

const COPY: Record<LocaleId, CopyStrings> = {
  en: {
    eyebrow: 'UNIT CONVERTER',
    title: 'Instant Conversion',
    inputLabel: 'Value',
    fromLabel: 'From',
    toLabel: 'To',
    swap: 'Swap',
    copy: 'Copy Result',
    copied: 'Copied',
    resultLabel: 'Converted Result',
    allUnitsTitle: 'All Equivalent Units',
  },
  'zh-CN': {
    eyebrow: '单位换算',
    title: '即时换算',
    inputLabel: '数值',
    fromLabel: '来源单位',
    toLabel: '目标单位',
    swap: '互换',
    copy: '复制结果',
    copied: '已复制',
    resultLabel: '换算结果',
    allUnitsTitle: '全单位对照表',
  },
  ja: {
    eyebrow: '単位変換',
    title: 'リアルタイム変換',
    inputLabel: '数値',
    fromLabel: '変換元',
    toLabel: '変換先',
    swap: '入替',
    copy: '結果をコピー',
    copied: 'コピー済み',
    resultLabel: '変換結果',
    allUnitsTitle: 'すべての換算一覧',
  },
}

export function UnitConverterTool({
  config,
}: ToolEngineProps<UnitConverterEngineConfig> = {}) {
  const copy = useLocalizedCopy(COPY)
  const units = useMemo<readonly UnitDefinition[]>(() => {
    if (config?.units && config.units.length >= 2) return config.units
    return PRESET_UNITS[config?.dimension ?? 'length'] ?? PRESET_UNITS.length
  }, [config])

  const precision = config?.precision ?? 6
  const [rawValue, setRawValue] = useState(String(config?.defaultValue ?? 1))
  const [fromId, setFromId] = useState(
    () => config?.defaultFrom && units.some((u) => u.id === config.defaultFrom)
      ? config.defaultFrom
      : units[0].id,
  )
  const [toId, setToId] = useState(
    () => config?.defaultTo && units.some((u) => u.id === config.defaultTo)
      ? config.defaultTo
      : (units[1]?.id ?? units[0].id),
  )
  const [copied, setCopied] = useState(false)

  const fromUnit = units.find((u) => u.id === fromId) ?? units[0]
  const toUnit = units.find((u) => u.id === toId) ?? units[1] ?? units[0]
  const numericValue = Number(rawValue)
  const isValid = rawValue.trim() !== '' && Number.isFinite(numericValue)
  const converted = isValid ? convertValue(numericValue, fromUnit, toUnit) : Number.NaN
  const formattedResult = formatNumber(converted, precision)

  const handleSwap = () => {
    setFromId(toUnit.id)
    setToId(fromUnit.id)
  }

  const handleCopy = async () => {
    if (!isValid) return
    try {
      await navigator.clipboard.writeText(`${formattedResult} ${toUnit.symbol}`)
      trackToolOutput('copy')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex items-center gap-2">
            <ToolButton variant="secondary" size="sm" onClick={handleSwap}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{copy.swap}</span>
            </ToolButton>
            <ToolButton variant="primary" size="sm" onClick={handleCopy} disabled={!isValid}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? copy.copied : copy.copy}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <ToolField label={copy.inputLabel}>
            <ToolInput
              type="number"
              step="any"
              value={rawValue}
              onChange={(e) => setRawValue(e.target.value)}
            />
          </ToolField>

          <ToolField label={copy.fromLabel}>
            <ToolSelect value={fromUnit.id} onChange={(e) => setFromId(e.target.value)}>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.toLabel}>
            <ToolSelect value={toUnit.id} onChange={(e) => setToId(e.target.value)}>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </ToolSelect>
          </ToolField>
        </div>

        <div className="mt-4">
          <StatTile
            label={copy.resultLabel}
            value={`${formattedResult} ${toUnit.symbol}`}
            sub={
              isValid
                ? `${rawValue} ${fromUnit.symbol} = ${formattedResult} ${toUnit.symbol}`
                : undefined
            }
          />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={copy.eyebrow} title={copy.allUnitsTitle}>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {units.map((unit) => {
            const val = isValid ? convertValue(numericValue, fromUnit, unit) : Number.NaN
            return (
              <div
                key={unit.id}
                className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="pt-mono text-[0.75rem] font-bold tracking-[0.1em] text-[var(--pt-ink-muted)] uppercase">
                  {unit.label}
                </div>
                <div className="pt-mono mt-1 text-base font-bold text-[var(--pt-ink)]">
                  {formatNumber(val, precision)} {unit.symbol}
                </div>
              </div>
            )
          })}
        </div>
      </ToolPanel>
    </div>
  )
}
