import { Binary, RotateCcw, Shuffle } from 'lucide-react'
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

type BitWidth = 8 | 16 | 32 | 64
type BitwiseOp =
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'NAND'
  | 'NOR'
  | 'XNOR'
  | 'NOT'
  | 'SHL'
  | 'ASR'
  | 'LSR'
  | 'ROL'
  | 'ROR'

const WIDTHS: readonly BitWidth[] = [8, 16, 32, 64]

const OPERATIONS: Array<{ id: BitwiseOp; symbol: string; unary?: boolean; shift?: boolean }> = [
  { id: 'AND', symbol: 'A & B' },
  { id: 'OR', symbol: 'A | B' },
  { id: 'XOR', symbol: 'A ^ B' },
  { id: 'NAND', symbol: '~(A & B)' },
  { id: 'NOR', symbol: '~(A | B)' },
  { id: 'XNOR', symbol: '~(A ^ B)' },
  { id: 'NOT', symbol: '~A', unary: true },
  { id: 'SHL', symbol: 'A << n', shift: true },
  { id: 'ASR', symbol: 'A >> n', shift: true },
  { id: 'LSR', symbol: 'A >>> n', shift: true },
  { id: 'ROL', symbol: 'ROL(A, n)', shift: true },
  { id: 'ROR', symbol: 'ROR(A, n)', shift: true },
]

function widthMask(width: BitWidth): bigint {
  return (1n << BigInt(width)) - 1n
}

function toUnsigned(v: bigint, width: BitWidth): bigint {
  return v & widthMask(width)
}

function toSigned(u: bigint, width: BitWidth): bigint {
  const masked = toUnsigned(u, width)
  const signBit = 1n << BigInt(width - 1)
  return masked >= signBit ? masked - (1n << BigInt(width)) : masked
}

function parseIntegerInput(raw: string, width: BitWidth): bigint | null {
  const s = raw.trim().replace(/_/g, '').replace(/\s+/g, '')
  if (!s) return 0n
  try {
    let neg = false
    let body = s
    if (body.startsWith('-')) {
      neg = true
      body = body.slice(1)
    } else if (body.startsWith('+')) {
      body = body.slice(1)
    }
    let val: bigint
    if (/^0x[0-9a-fA-F]+$/.test(body)) {
      val = BigInt(body)
    } else if (/^0b[01]+$/.test(body)) {
      val = BigInt(body)
    } else if (/^0o[0-7]+$/.test(body)) {
      val = BigInt(body)
    } else if (/^[0-9]+$/.test(body)) {
      val = BigInt(body)
    } else {
      return null
    }
    if (neg) val = -val
    return toUnsigned(val, width)
  } catch {
    return null
  }
}

function formatBinary(u: bigint, width: BitWidth): string {
  const bits = toUnsigned(u, width).toString(2).padStart(width, '0')
  return bits.replace(/(.{4})(?=.)/g, '$1 ')
}

function formatHex(u: bigint, width: BitWidth): string {
  return '0x' + toUnsigned(u, width).toString(16).toUpperCase().padStart(width / 4, '0')
}

function formatOctal(u: bigint, width: BitWidth): string {
  return '0o' + toUnsigned(u, width).toString(8)
}

function popcount(u: bigint, width: BitWidth): number {
  let x = toUnsigned(u, width)
  let count = 0
  while (x > 0n) {
    x &= x - 1n
    count++
  }
  return count
}

function leadingZeros(u: bigint, width: BitWidth): number {
  const masked = toUnsigned(u, width)
  if (masked === 0n) return width
  const bin = masked.toString(2)
  return width - bin.length
}

function trailingZeros(u: bigint, width: BitWidth): number {
  const masked = toUnsigned(u, width)
  if (masked === 0n) return width
  let n = 0
  let x = masked
  while ((x & 1n) === 0n) {
    x >>= 1n
    n++
  }
  return n
}

function computeBitwise(a: bigint, b: bigint, op: BitwiseOp, width: BitWidth, shiftAmount: number): bigint {
  const mask = widthMask(width)
  const ua = toUnsigned(a, width)
  const ub = toUnsigned(b, width)
  const wBig = BigInt(width)
  const safeShift = Number.isFinite(shiftAmount) ? Math.trunc(shiftAmount) : 0
  const s = BigInt(((safeShift % width) + width) % width)

  switch (op) {
    case 'AND':
      return ua & ub
    case 'OR':
      return ua | ub
    case 'XOR':
      return ua ^ ub
    case 'NAND':
      return ~(ua & ub) & mask
    case 'NOR':
      return ~(ua | ub) & mask
    case 'XNOR':
      return ~(ua ^ ub) & mask
    case 'NOT':
      return ~ua & mask
    case 'SHL':
      return safeShift >= width ? 0n : (ua << BigInt(Math.max(0, safeShift))) & mask
    case 'LSR':
      return safeShift >= width ? 0n : ua >> BigInt(Math.max(0, safeShift))
    case 'ASR': {
      const signed = toSigned(ua, width)
      const shift = BigInt(Math.min(width, Math.max(0, safeShift)))
      return toUnsigned(signed >> shift, width)
    }
    case 'ROL':
      return s === 0n ? ua : ((ua << s) | (ua >> (wBig - s))) & mask
    case 'ROR':
      return s === 0n ? ua : ((ua >> s) | (ua << (wBig - s))) & mask
  }
}

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    bitWidth: string
    operation: string
    operandA: string
    operandB: string
    shiftBits: string
    inputHint: string
    invalidInput: string
    bitBoardTitle: string
    bitBoardHint: string
    resultBoard: string
    setAll: string
    clearAll: string
    invert: string
    swapAB: string
    reset: string
    repsEyebrow: string
    repsTitle: string
    unsignedDec: string
    signedDec: string
    hexLabel: string
    octalLabel: string
    binaryLabel: string
    onesComp: string
    twosComp: string
    bitStats: string
    popcountLabel: string
    clzLabel: string
    ctzLabel: string
    pow2Label: string
    yes: string
    no: string
    msbSign: string
  }
> = {
  en: {
    eyebrow: 'Programmer Bitwise Workbench',
    title: "Bitwise & Two's Complement Calculator",
    bitWidth: 'Bit Width',
    operation: 'Operation',
    operandA: 'Operand A',
    operandB: 'Operand B',
    shiftBits: 'Shift / Rotate Amount (n)',
    inputHint: 'Supports dec, -dec, 0xHEX, 0bBIN, 0oOCT',
    invalidInput: 'Invalid integer literal',
    bitBoardTitle: 'Interactive Bit Board',
    bitBoardHint: 'Click any bit cell to toggle 0 ↔ 1 (MSB on left)',
    resultBoard: 'Result Bits',
    setAll: 'All 1s',
    clearAll: 'Zero',
    invert: '~Not',
    swapAB: 'Swap A ↔ B',
    reset: 'Reset',
    repsEyebrow: 'Result Representations',
    repsTitle: "Radix & Two's Complement Breakdown",
    unsignedDec: 'Unsigned Decimal',
    signedDec: "Signed (Two's Complement)",
    hexLabel: 'Hexadecimal',
    octalLabel: 'Octal',
    binaryLabel: 'Binary (Grouped)',
    onesComp: "One's Complement (~R)",
    twosComp: "Two's Complement (-R)",
    bitStats: 'Bit Metrics',
    popcountLabel: 'Set Bits (Popcount)',
    clzLabel: 'Leading Zeros (CLZ)',
    ctzLabel: 'Trailing Zeros (CTZ)',
    pow2Label: 'Power of 2',
    yes: 'Yes',
    no: 'No',
    msbSign: 'MSB (Sign)',
  },
  'zh-CN': {
    eyebrow: '程序员位运算实验室',
    title: '位运算与补码计算器 (8/16/32/64 位)',
    bitWidth: '位宽选择',
    operation: '运算类型',
    operandA: '操作数 A',
    operandB: '操作数 B',
    shiftBits: '移位 / 循环移位位数 (n)',
    inputHint: '支持十进制、负数、0x十六进制、0b二进制、0o八进制',
    invalidInput: '请输入合法整数（如 42, -1, 0xFF, 0b1010）',
    bitBoardTitle: '可点击交互位板',
    bitBoardHint: '点击任意二进制位即可翻转 0 ↔ 1（最左为最高符号位 MSB）',
    resultBoard: '运算结果位图',
    setAll: '全置 1',
    clearAll: '清零',
    invert: '按位取反',
    swapAB: '交换 A ↔ B',
    reset: '重置',
    repsEyebrow: '结果多进制与补码解析',
    repsTitle: '原码 / 反码 / 补码与进制换算',
    unsignedDec: '无符号十进制 (Unsigned)',
    signedDec: '有符号十进制 (补码 Signed)',
    hexLabel: '十六进制 (Hex)',
    octalLabel: '八进制 (Octal)',
    binaryLabel: '二进制分组 (Binary)',
    onesComp: '按位取反 / 反码 (~R)',
    twosComp: '相反数 / 补码 (-R)',
    bitStats: '位级特征统计',
    popcountLabel: '置 1 位数 (Popcount)',
    clzLabel: '前导零 (CLZ)',
    ctzLabel: '尾随零 (CTZ)',
    pow2Label: '是否 2 的幂',
    yes: '是',
    no: '否',
    msbSign: '符号位',
  },
  ja: {
    eyebrow: 'プログラマ向けビット演算ラボ',
    title: 'ビット演算・2の補数計算機',
    bitWidth: 'ビット幅',
    operation: '演算子',
    operandA: 'オペランド A',
    operandB: 'オペランド B',
    shiftBits: 'シフト / ローテート数 (n)',
    inputHint: '10進・負数・0x16進・0b2進・0o8進に対応',
    invalidInput: '無効な整数リテラルです',
    bitBoardTitle: 'クリック可能なビットボード',
    bitBoardHint: '各ビットをクリックして 0 ↔ 1 を切替（左端が MSB）',
    resultBoard: '演算結果ビット',
    setAll: '全 1',
    clearAll: 'クリア',
    invert: '反転',
    swapAB: 'A ↔ B 入替',
    reset: 'リセット',
    repsEyebrow: '結果表現',
    repsTitle: '進数変換 & 2の補数内訳',
    unsignedDec: '符号なし 10 進',
    signedDec: '符号あり (2の補数)',
    hexLabel: '16 進数 (Hex)',
    octalLabel: '8 進数 (Octal)',
    binaryLabel: '2 進数 (4bit 区切り)',
    onesComp: '1の補数 (~R)',
    twosComp: '2の補数 (-R)',
    bitStats: 'ビット統計',
    popcountLabel: '1 の個数 (Popcount)',
    clzLabel: '先頭ゼロ (CLZ)',
    ctzLabel: '末尾ゼロ (CTZ)',
    pow2Label: '2 のべき乗',
    yes: 'はい',
    no: 'いいえ',
    msbSign: '符号ビット',
  },
}

function BitGrid({
  label,
  value,
  width,
  interactive,
  onToggleBit,
  msbLabel,
  actions,
}: {
  label: string
  value: bigint
  width: BitWidth
  interactive: boolean
  onToggleBit?: (bitIndex: number) => void
  msbLabel: string
  actions?: React.ReactNode
}) {
  const nibbleCount = width / 4
  const nibbles = Array.from({ length: nibbleCount }, (_, idx) => {
    const highBit = width - 1 - idx * 4
    return [highBit, highBit - 1, highBit - 2, highBit - 3]
  })

  return (
    <div className="space-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="pt-label">{label}</span>
          <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
            {formatHex(value, width)}
          </span>
          <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
            ({toSigned(value, width).toString()})
          </span>
        </div>
        {actions}
      </div>

      <div className="flex flex-wrap gap-2">
        {nibbles.map((bits, nIdx) => (
          <div key={nIdx} className="flex flex-col gap-0.5">
            <div className="flex justify-between px-0.5 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
              <span>{bits[0]}</span>
              <span>{bits[3]}</span>
            </div>
            <div className="flex gap-0.5">
              {bits.map((bitIdx) => {
                const isOne = ((value >> BigInt(bitIdx)) & 1n) === 1n
                const isMsb = bitIdx === width - 1
                const cls = [
                  'flex h-7 w-6 items-center justify-center border pt-mono text-xs font-bold transition-colors',
                  isOne
                    ? isMsb
                      ? 'border-[var(--pt-danger)] bg-[var(--pt-danger)] text-white'
                      : 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink-muted)]',
                  interactive ? 'cursor-pointer hover:border-[var(--pt-ink)]' : 'cursor-default',
                ].join(' ')
                return (
                  <button
                    key={bitIdx}
                    type="button"
                    disabled={!interactive}
                    title={isMsb ? `${msbLabel} (bit ${bitIdx})` : `bit ${bitIdx} (2^${bitIdx})`}
                    onClick={() => onToggleBit?.(bitIdx)}
                    className={cls}
                  >
                    {isOne ? '1' : '0'}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function BitwiseCalculatorTool() {
  const c = useLocalizedCopy(COPY)
  const [width, setWidth] = useState<BitWidth>(32)
  const [op, setOp] = useState<BitwiseOp>('AND')
  const [inputA, setInputA] = useState('0xCAFE00F5')
  const [inputB, setInputB] = useState('0x00FF00FF')
  const [shiftAmount, setShiftAmount] = useState(4)

  const opMeta = OPERATIONS.find((o) => o.id === op) ?? OPERATIONS[0]
  const parsedA = useMemo(() => parseIntegerInput(inputA, width), [inputA, width])
  const parsedB = useMemo(() => parseIntegerInput(inputB, width), [inputB, width])

  const valA = parsedA ?? 0n
  const valB = parsedB ?? 0n

  const result = useMemo(
    () => computeBitwise(valA, valB, op, width, shiftAmount),
    [valA, valB, op, width, shiftAmount],
  )

  const unsignedResult = toUnsigned(result, width)
  const signedResult = toSigned(result, width)
  const onesComp = ~unsignedResult & widthMask(width)
  const twosComp = toUnsigned(-signedResult, width)
  const setBits = popcount(unsignedResult, width)
  const clz = leadingZeros(unsignedResult, width)
  const ctz = trailingZeros(unsignedResult, width)
  const isPow2 = unsignedResult > 0n && (unsignedResult & (unsignedResult - 1n)) === 0n

  const toggleBit = (which: 'A' | 'B', bitIdx: number) => {
    const base = which === 'A' ? valA : valB
    const next = toUnsigned(base ^ (1n << BigInt(bitIdx)), width)
    const formatted = formatHex(next, width)
    if (which === 'A') setInputA(formatted)
    else setInputB(formatted)
  }

  const updateOperand = (which: 'A' | 'B', next: bigint) => {
    const formatted = formatHex(toUnsigned(next, width), width)
    if (which === 'A') setInputA(formatted)
    else setInputB(formatted)
  }

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={c.eyebrow}
        title={c.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                const tmp = inputA
                setInputA(inputB)
                setInputB(tmp)
              }}
            >
              <Shuffle className="h-3.5 w-3.5" />
              {c.swapAB}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setWidth(32)
                setOp('AND')
                setInputA('0xCAFE00F5')
                setInputB('0x00FF00FF')
                setShiftAmount(4)
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {c.reset}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pt-label mr-1">{c.bitWidth}</span>
            {WIDTHS.map((w) => (
              <ToolButton
                key={w}
                size="sm"
                variant={width === w ? 'primary' : 'ghost'}
                onClick={() => {
                  setWidth(w)
                  setShiftAmount((prev) => Math.min(prev, w))
                }}
              >
                {w}-bit
              </ToolButton>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {OPERATIONS.map((item) => (
              <ToolButton
                key={item.id}
                size="sm"
                variant={op === item.id ? 'primary' : 'secondary'}
                onClick={() => setOp(item.id)}
              >
                <span className="pt-mono">{item.id}</span>
              </ToolButton>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <ToolField label={c.operandA} hint={c.inputHint}>
            <ToolInput
              value={inputA}
              onChange={(e) => setInputA(e.target.value)}
              className="pt-mono"
            />
            {parsedA === null && (
              <p className="mt-1 text-xs text-[var(--pt-danger)]">{c.invalidInput}</p>
            )}
          </ToolField>

          {opMeta.shift ? (
            <ToolField label={c.shiftBits} hint={`0 – ${width}`}>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={width}
                  value={Math.min(shiftAmount, width)}
                  onChange={(e) => setShiftAmount(Math.trunc(Number(e.target.value)) || 0)}
                  className="w-full accent-[var(--pt-accent)]"
                />
                <ToolInput
                  type="number"
                  min={0}
                  max={width}
                  step={1}
                  value={shiftAmount}
                  onChange={(e) =>
                    setShiftAmount(Math.max(0, Math.min(width, Math.trunc(Number(e.target.value) || 0))))
                  }
                  className="pt-mono w-20 text-center"
                />
              </div>
            </ToolField>
          ) : !opMeta.unary ? (
            <ToolField label={c.operandB} hint={c.inputHint}>
              <ToolInput
                value={inputB}
                onChange={(e) => setInputB(e.target.value)}
                className="pt-mono"
              />
              {parsedB === null && (
                <p className="mt-1 text-xs text-[var(--pt-danger)]">{c.invalidInput}</p>
              )}
            </ToolField>
          ) : (
            <div className="flex items-center border border-dashed border-[var(--pt-border)] px-4 py-3 text-xs text-[var(--pt-ink-muted)]">
              <Binary className="mr-2 h-4 w-4" />
              <span className="pt-mono">{opMeta.symbol}</span>
            </div>
          )}
        </div>
      </ToolPanel>

      <ToolPanel
        eyebrow={c.bitBoardTitle}
        title={opMeta.symbol}
        actions={<span className="text-xs text-[var(--pt-ink-muted)]">{c.bitBoardHint}</span>}
      >
        <div className="space-y-3">
          <BitGrid
            label={c.operandA}
            value={valA}
            width={width}
            interactive
            msbLabel={c.msbSign}
            onToggleBit={(idx) => toggleBit('A', idx)}
            actions={
              <div className="flex gap-1">
                <ToolButton size="sm" variant="ghost" onClick={() => updateOperand('A', widthMask(width))}>
                  {c.setAll}
                </ToolButton>
                <ToolButton size="sm" variant="ghost" onClick={() => updateOperand('A', 0n)}>
                  {c.clearAll}
                </ToolButton>
                <ToolButton size="sm" variant="ghost" onClick={() => updateOperand('A', ~valA)}>
                  {c.invert}
                </ToolButton>
              </div>
            }
          />

          {!opMeta.unary && !opMeta.shift && (
            <BitGrid
              label={c.operandB}
              value={valB}
              width={width}
              interactive
              msbLabel={c.msbSign}
              onToggleBit={(idx) => toggleBit('B', idx)}
              actions={
                <div className="flex gap-1">
                  <ToolButton size="sm" variant="ghost" onClick={() => updateOperand('B', widthMask(width))}>
                    {c.setAll}
                  </ToolButton>
                  <ToolButton size="sm" variant="ghost" onClick={() => updateOperand('B', 0n)}>
                    {c.clearAll}
                  </ToolButton>
                  <ToolButton size="sm" variant="ghost" onClick={() => updateOperand('B', ~valB)}>
                    {c.invert}
                  </ToolButton>
                </div>
              }
            />
          )}

          <BitGrid
            label={c.resultBoard}
            value={unsignedResult}
            width={width}
            interactive={false}
            msbLabel={c.msbSign}
            actions={<ToolBadge tone="accent">{op}</ToolBadge>}
          />
        </div>
      </ToolPanel>

      <ToolPanel eyebrow={c.repsEyebrow} title={c.repsTitle}>
        <div className="grid gap-3 md:grid-cols-2">
          {[
            { label: c.unsignedDec, value: unsignedResult.toString() },
            { label: c.signedDec, value: signedResult.toString() },
            { label: c.hexLabel, value: formatHex(unsignedResult, width) },
            { label: c.octalLabel, value: formatOctal(unsignedResult, width) },
            { label: c.onesComp, value: `${formatHex(onesComp, width)} (${toSigned(onesComp, width)})` },
            { label: c.twosComp, value: `${formatHex(twosComp, width)} (${toSigned(twosComp, width)})` },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 px-3 py-2"
            >
              <div className="min-w-0">
                <div className="pt-label">{row.label}</div>
                <div className="pt-mono mt-0.5 truncate text-sm font-bold text-[var(--pt-ink)]">
                  {row.value}
                </div>
              </div>
              <CopyButton value={row.value} />
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/40 px-3 py-2">
          <div className="min-w-0">
            <div className="pt-label">{c.binaryLabel}</div>
            <div className="pt-mono mt-0.5 break-all text-xs font-semibold text-[var(--pt-ink)]">
              0b {formatBinary(unsignedResult, width)}
            </div>
          </div>
          <CopyButton value={'0b' + unsignedResult.toString(2).padStart(width, '0')} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label={c.popcountLabel} value={`${setBits} / ${width}`} />
          <StatTile label={c.clzLabel} value={clz} />
          <StatTile label={c.ctzLabel} value={ctz} />
          <StatTile label={c.pow2Label} value={isPow2 ? c.yes : c.no} />
        </div>
      </ToolPanel>
    </div>
  )
}
