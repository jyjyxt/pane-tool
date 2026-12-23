import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Precision = 32 | 64

function floatToBits(val: number, precision: Precision): bigint {
  const buf = new ArrayBuffer(8)
  const view = new DataView(buf)
  if (precision === 32) {
    view.setFloat32(0, val, false)
    return BigInt(view.getUint32(0, false))
  }
  view.setFloat64(0, val, false)
  return view.getBigUint64(0, false)
}

function bitsToFloat(bits: bigint, precision: Precision): number {
  const buf = new ArrayBuffer(8)
  const view = new DataView(buf)
  if (precision === 32) {
    view.setUint32(0, Number(bits & 0xffffffffn), false)
    return view.getFloat32(0, false)
  }
  view.setBigUint64(0, bits & 0xffffffffffffffffn, false)
  return view.getFloat64(0, false)
}

function formatFloatExact(val: number): string {
  if (Number.isNaN(val)) return 'NaN'
  if (!Number.isFinite(val)) return val > 0 ? '+Infinity' : '-Infinity'
  if (Object.is(val, -0)) return '-0'
  if (val === 0) return '0'
  return val
    .toPrecision(17)
    .replace(/(\.\d*?[1-9])0+(e|$)/, '$1$2')
    .replace(/\.0+(e|$)/, '$1')
}

function formatHex(bits: bigint, precision: Precision): { be: string; le: string } {
  const hexLen = precision / 4
  const be = bits.toString(16).toUpperCase().padStart(hexLen, '0')
  const bytes = be.match(/.{2}/g) ?? []
  const le = [...bytes].reverse().join(' ')
  return { be: `0x${be}`, le }
}

const COPY: Record<
  LocaleId,
  {
    title: string
    decimalLabel: string
    hexLabel: string
    bitsTitle: string
    sign: string
    exponent: string
    mantissa: string
    clickHint: string
    value: string
    classification: string
    formula: string
    littleEndian: string
    binaryStr: string
    prevUlp: string
    nextUlp: string
    labTitle: string
    labDesc: string
  }
> = {
  en: {
    title: 'IEEE 754 Float32 / Float64 Value & Precision',
    decimalLabel: 'Decimal / JS Expression (e.g. 0.1, -3.14, NaN, Infinity)',
    hexLabel: 'Hexadecimal (Big-Endian)',
    bitsTitle: 'Interactive Binary Bit Layout (Click Any Bit to Toggle)',
    sign: 'Sign',
    exponent: 'Exponent',
    mantissa: 'Mantissa / Fraction',
    clickHint: 'Click any bit tile to flip 0 ↔ 1',
    value: 'Stored Value',
    classification: 'Classification',
    formula: 'Normalized Formula',
    littleEndian: 'Little-Endian Bytes',
    binaryStr: 'Full Binary String',
    prevUlp: '−1 ULP',
    nextUlp: '+1 ULP',
    labTitle: 'Why Does 0.1 + 0.2 !== 0.3?',
    labDesc:
      'Neither 0.1 nor 0.2 has a finite binary fraction (repeating base-2 mantissa). Adding their rounded IEEE 754 representations yields 0.30000000000000004440892098500626..., which differs by 1 ULP from 0.3.',
  },
  'zh-CN': {
    title: 'IEEE 754 单精度 / 双精度浮点数输入与切换',
    decimalLabel: '十进制数值（支持 0.1、-3.14、NaN、Infinity、-0）',
    hexLabel: '十六进制（大端 Big-Endian）',
    bitsTitle: '交互式二进制位结构（点击任意位翻转 0 / 1）',
    sign: '符号位 Sign',
    exponent: '指数位 Exponent',
    mantissa: '尾数位 Mantissa',
    clickHint: '点击单个位块实时切换 0 ↔ 1',
    value: '实际存储十进制值',
    classification: '数值分类',
    formula: '科学计数展开式',
    littleEndian: '小端字节序 (Little-Endian)',
    binaryStr: '完整二进制串',
    prevUlp: '−1 ULP (上一可表示数)',
    nextUlp: '+1 ULP (下一可表示数)',
    labTitle: '为什么 0.1 + 0.2 !== 0.3？',
    labDesc:
      '0.1 和 0.2 在二进制中均为无限循环小数，IEEE 754 尾数截断舍入后相加得到 0.30000000000000004...，比 0.3 的 IEEE 754 表示恰好大 1 个最小精度单位 (1 ULP)。',
  },
  ja: {
    title: 'IEEE 754 単精度 / 倍精度 浮動小数点ビジュアライザー',
    decimalLabel: '10進数値（例: 0.1, -3.14, NaN, Infinity, -0）',
    hexLabel: '16進数（ビッグエンディアン）',
    bitsTitle: 'インタラクティブ ビット配列（クリックで 0 / 1 反転）',
    sign: '符号部 Sign',
    exponent: '指数部 Exponent',
    mantissa: '仮数部 Mantissa',
    clickHint: '各ビットをクリックして 0 ↔ 1 を切替',
    value: '実際の格納値',
    classification: '分類',
    formula: '計算式',
    littleEndian: 'リトルエンディアン',
    binaryStr: '2進数ビット列',
    prevUlp: '−1 ULP',
    nextUlp: '+1 ULP',
    labTitle: 'なぜ 0.1 + 0.2 !== 0.3 になるのか？',
    labDesc:
      '0.1 も 0.2 も2進数では循環小数となるため、仮数部の丸め誤差が加算され、0.3 よりちょうど 1 ULP 大きい値（0.30000000000000004...）になります。',
  },
}

const PRESETS: Array<{ label: string; value: number }> = [
  { label: '0.1', value: 0.1 },
  { label: '0.2', value: 0.2 },
  { label: '0.1 + 0.2', value: 0.1 + 0.2 },
  { label: '0.3', value: 0.3 },
  { label: 'π', value: Math.PI },
  { label: '-0', value: -0 },
  { label: '+Infinity', value: Number.POSITIVE_INFINITY },
  { label: 'NaN', value: Number.NaN },
]

export function Ieee754FloatTool() {
  const copy = useLocalizedCopy(COPY)
  const [precision, setPrecision] = useState<Precision>(32)
  const [bits, setBits] = useState<bigint>(() => floatToBits(0.1, 32))
  const [decText, setDecText] = useState('0.1')
  const [hexText, setHexText] = useState(() => formatHex(floatToBits(0.1, 32), 32).be)

  const expBitsCount = precision === 32 ? 8 : 11
  const mantBitsCount = precision === 32 ? 23 : 52
  const bias = precision === 32 ? 127 : 1023
  const maxExp = (1 << expBitsCount) - 1

  const switchPrecision = (next: Precision) => {
    const currentFloat = bitsToFloat(bits, precision)
    const nextBits = floatToBits(currentFloat, next)
    setPrecision(next)
    setBits(nextBits)
    setHexText(formatHex(nextBits, next).be)
  }

  const applyDecimal = (raw: string) => {
    setDecText(raw)
    const trimmed = raw.trim()
    if (!trimmed) return
    let nextBits: bigint | null = null
    if (trimmed === '-0') {
      nextBits = floatToBits(-0, precision)
    } else if (trimmed.toLowerCase() === 'nan') {
      nextBits = floatToBits(Number.NaN, precision)
    } else {
      const parsed = Number(trimmed)
      if (!Number.isNaN(parsed)) {
        nextBits = floatToBits(parsed, precision)
      }
    }
    if (nextBits !== null) {
      setBits(nextBits)
      setHexText(formatHex(nextBits, precision).be)
    }
  }

  const applyHex = (raw: string) => {
    setHexText(raw)
    const clean = raw.trim().replace(/^0x/i, '').replace(/\s+/g, '')
    if (!clean || !/^[0-9a-fA-F]+$/.test(clean)) return
    const mask = precision === 32 ? 0xffffffffn : 0xffffffffffffffffn
    const nextBits = BigInt(`0x${clean}`) & mask
    setBits(nextBits)
    setDecText(formatFloatExact(bitsToFloat(nextBits, precision)))
  }

  const toggleBit = (bitIndexFromMsb: number) => {
    const shift = BigInt(precision - 1 - bitIndexFromMsb)
    const nextBits = bits ^ (1n << shift)
    setBits(nextBits)
    setDecText(formatFloatExact(bitsToFloat(nextBits, precision)))
    setHexText(formatHex(nextBits, precision).be)
  }

  const stepUlp = (delta: 1 | -1) => {
    const signMask = 1n << BigInt(precision - 1)
    const magMask = signMask - 1n
    const infBits = BigInt(maxExp) << BigInt(mantBitsCount)
    const mag = bits & magMask
    const isNeg = (bits & signMask) !== 0n

    if (mag > infBits) return
    if (mag === infBits) {
      if ((!isNeg && delta === 1) || (isNeg && delta === -1)) return
    }

    let nextBits: bigint
    if (mag === 0n) {
      nextBits = delta === 1 ? 1n : signMask | 1n
    } else if (!isNeg) {
      nextBits = bits + BigInt(delta)
    } else {
      nextBits = bits - BigInt(delta)
    }
    setBits(nextBits)
    setDecText(formatFloatExact(bitsToFloat(nextBits, precision)))
    setHexText(formatHex(nextBits, precision).be)
  }

  const decoded = useMemo(() => {
    const bin = bits.toString(2).padStart(precision, '0')
    const sign = bin[0] === '1' ? 1 : 0
    const expStr = bin.slice(1, 1 + expBitsCount)
    const mantStr = bin.slice(1 + expBitsCount)
    const rawExp = Number.parseInt(expStr, 2)
    const mantInt = BigInt(`0b${mantStr}`)
    const floatVal = bitsToFloat(bits, precision)
    const hex = formatHex(bits, precision)

    let classification = 'Normal'
    let formula = ''
    const signPrefix = sign ? '−1' : '+1'
    if (rawExp === maxExp) {
      classification = mantInt === 0n ? (sign ? '-Infinity' : '+Infinity') : 'NaN'
      formula = classification
    } else if (rawExp === 0) {
      if (mantInt === 0n) {
        classification = sign ? 'Negative Zero (-0)' : 'Positive Zero (+0)'
        formula = `${signPrefix} × 0`
      } else {
        classification = 'Subnormal (Denormalized)'
        const frac = Number(mantInt) / 2 ** mantBitsCount
        formula = `${signPrefix} × 2^(${1 - bias}) × ${frac.toPrecision(8)}`
      }
    } else {
      const unbiased = rawExp - bias
      const frac = 1 + Number(mantInt) / 2 ** mantBitsCount
      formula = `${signPrefix} × 2^(${unbiased}) × ${frac.toPrecision(9)}`
    }

    const unbiasedExp = rawExp === 0 ? 1 - bias : rawExp - bias
    let exponentDisplay: string
    if (rawExp === maxExp) {
      exponentDisplay = `Special (${rawExp})`
    } else if (rawExp === 0 && mantInt === 0n) {
      exponentDisplay = 'Zero (0)'
    } else if (rawExp === 0) {
      exponentDisplay = `1 − ${bias} = ${unbiasedExp} (subnormal)`
    } else {
      exponentDisplay = `${rawExp} − ${bias} = ${unbiasedExp}`
    }

    return {
      bin,
      sign,
      expStr,
      mantStr,
      rawExp,
      unbiasedExp,
      exponentDisplay,
      floatVal,
      exact: formatFloatExact(floatVal),
      hex,
      classification,
      formula,
    }
  }, [bits, precision, expBitsCount, mantBitsCount, bias, maxExp])

  const groupedBin = `${decoded.bin[0]} ${decoded.expStr} ${decoded.mantStr}`

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow="IEEE 754 FLOATING POINT"
        title={copy.title}
        actions={
          <div className="flex items-center gap-1.5">
            <ToolButton
              size="sm"
              variant={precision === 32 ? 'primary' : 'secondary'}
              onClick={() => switchPrecision(32)}
            >
              Float32 (32-bit)
            </ToolButton>
            <ToolButton
              size="sm"
              variant={precision === 64 ? 'primary' : 'secondary'}
              onClick={() => switchPrecision(64)}
            >
              Float64 (64-bit)
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <ToolField label={copy.decimalLabel}>
              <ToolInput
                className="pt-mono text-base"
                value={decText}
                onChange={(e) => applyDecimal(e.target.value)}
              />
            </ToolField>
            <ToolField
              label={copy.hexLabel}
              actions={<CopyButton value={decoded.hex.be} />}
            >
              <ToolInput
                className="pt-mono text-base"
                value={hexText}
                onChange={(e) => applyHex(e.target.value)}
              />
            </ToolField>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <ToolButton
                  key={p.label}
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const b = floatToBits(p.value, precision)
                    setBits(b)
                    setDecText(p.label === '0.1 + 0.2' ? formatFloatExact(p.value) : p.label)
                    setHexText(formatHex(b, precision).be)
                  }}
                >
                  {p.label}
                </ToolButton>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <ToolButton size="sm" variant="secondary" onClick={() => stepUlp(-1)}>
                <ChevronLeft className="h-3.5 w-3.5" />
                {copy.prevUlp}
              </ToolButton>
              <ToolButton size="sm" variant="secondary" onClick={() => stepUlp(1)}>
                {copy.nextUlp}
                <ChevronRight className="h-3.5 w-3.5" />
              </ToolButton>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label={copy.value} value={decoded.exact} />
            <StatTile label={copy.classification} value={decoded.classification} />
            <StatTile
              label={copy.exponent}
              value={decoded.exponentDisplay}
              sub={`raw 0b${decoded.expStr}`}
            />
            <StatTile label={copy.littleEndian} value={decoded.hex.le} />
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow="BIT MATRIX"
        title={copy.bitsTitle}
        actions={<CopyButton value={groupedBin} label={copy.binaryStr} />}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <ToolBadge tone="danger">
              {copy.sign} (1 bit: {decoded.sign ? '−' : '+'})
            </ToolBadge>
            <ToolBadge tone="accent">
              {copy.exponent} ({expBitsCount} bits)
            </ToolBadge>
            <ToolBadge tone="accent2">
              {copy.mantissa} ({mantBitsCount} bits)
            </ToolBadge>
            <span className="text-xs text-[var(--pt-ink-muted)]">{copy.clickHint}</span>
          </div>

          <div className="flex flex-wrap gap-1">
            {decoded.bin.split('').map((bit, idx) => {
              const region =
                idx === 0 ? 'sign' : idx <= expBitsCount ? 'exp' : 'mant'
              const colorClass =
                region === 'sign'
                  ? bit === '1'
                    ? 'border-[var(--pt-danger)] bg-[var(--pt-danger)] text-white'
                    : 'border-[var(--pt-danger)]/50 bg-[var(--pt-danger)]/10 text-[var(--pt-ink)]'
                  : region === 'exp'
                    ? bit === '1'
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-accent)]/40 bg-[var(--pt-accent)]/10 text-[var(--pt-ink)]'
                    : bit === '1'
                      ? 'border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)] text-[var(--pt-accent-2-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleBit(idx)}
                  title={`Bit ${precision - 1 - idx} (${region})`}
                  className={`pt-mono flex h-8 w-7 cursor-pointer flex-col items-center justify-center rounded border text-xs font-bold transition-transform hover:scale-105 ${colorClass}`}
                >
                  <span>{bit}</span>
                  <span className="text-[0.75rem] opacity-60">{precision - 1 - idx}</span>
                </button>
              )
            })}
          </div>

          <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/70 px-3.5 py-2.5 text-xs">
            <span className="pt-label mr-2">{copy.formula}:</span>
            <span className="pt-mono font-bold text-[var(--pt-ink)]">{decoded.formula}</span>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel eyebrow="FLOATING-POINT INSIGHT" title={copy.labTitle}>
        <div className="space-y-2 text-xs text-[var(--pt-ink-muted)]">
          <p>{copy.labDesc}</p>
          <div className="grid gap-2 pt-mono sm:grid-cols-3">
            {[
              ['0.1 (f64)', floatToBits(0.1, 64), 0.1],
              ['0.1 + 0.2 (f64)', floatToBits(0.1 + 0.2, 64), 0.1 + 0.2],
              ['0.3 (f64)', floatToBits(0.3, 64), 0.3],
            ].map(([label, b, v]) => (
              <div
                key={String(label)}
                className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/70 p-2.5"
              >
                <div className="flex items-center gap-1 font-bold text-[var(--pt-ink)]">
                  <Sparkles className="h-3 w-3 text-[var(--pt-accent)]" />
                  {String(label)}
                </div>
                <div className="mt-1 text-xs text-[var(--pt-ink)]">
                  {formatHex(b as bigint, 64).be}
                </div>
                <div className="mt-0.5 truncate text-[0.75rem]">{formatFloatExact(v as number)}</div>
              </div>
            ))}
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
