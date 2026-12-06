/**
 * Cryptographically uniform randomness utilities built on Web Crypto CSPRNG.
 * Uses rejection sampling for unbiased integer ranges and Box-Muller for normal distributions.
 */

const UINT32_MAX = 0x100000000 // 2^32

export function randomUint32(): number {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1)
    globalThis.crypto.getRandomValues(buf)
    return buf[0]
  }
  return Math.floor(Math.random() * UINT32_MAX) >>> 0
}

/** Uniform float in [0, 1) with 53-bit IEEE-754 mantissa precision. */
export function randomFloat(): number {
  const hi = randomUint32() >>> 5 // 27 bits
  const lo = randomUint32() >>> 6 // 26 bits
  return (hi * 67108864 + lo) / 9007199254740992 // 2^53
}

/** Unbiased integer in [min, max] inclusive using rejection sampling. */
export function randomInt(min: number, max: number): number {
  const lo = Math.ceil(Math.min(min, max))
  const hi = Math.floor(Math.max(min, max))
  if (lo >= hi) return lo

  const span = hi - lo + 1
  if (span <= UINT32_MAX) {
    const limit = Math.floor(UINT32_MAX / span) * span
    let value = randomUint32()
    while (value >= limit) {
      value = randomUint32()
    }
    return lo + (value % span)
  }

  return lo + Math.floor(randomFloat() * span)
}

export function randomBool(probabilityTrue = 0.5): boolean {
  return randomFloat() < probabilityTrue
}

/** Box-Muller normal (Gaussian) variate. */
export function randomGaussian(mean = 0, stdDev = 1): number {
  let u1 = 0
  let u2 = 0
  while (u1 <= Number.EPSILON) {
    u1 = randomFloat()
  }
  u2 = randomFloat()
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2)
  return mean + z0 * stdDev
}

/** Unbiased Fisher-Yates shuffle returning a new array. */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i)
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

export function pickOne<T>(items: readonly T[]): T | undefined {
  if (items.length === 0) return undefined
  return items[randomInt(0, items.length - 1)]
}

export function pickSample<T>(
  items: readonly T[],
  count: number,
  allowDuplicates: boolean,
): T[] {
  if (items.length === 0 || count <= 0) return []
  if (allowDuplicates) {
    const out: T[] = []
    for (let i = 0; i < count; i++) {
      out.push(items[randomInt(0, items.length - 1)])
    }
    return out
  }
  return shuffleArray(items).slice(0, Math.min(count, items.length))
}

/** Pick an index proportional to non-negative weights. Returns -1 if total weight <= 0. */
export function weightedPickIndex(weights: readonly number[]): number {
  let total = 0
  for (const w of weights) {
    if (Number.isFinite(w) && w > 0) total += w
  }
  if (total <= 0) return -1

  let threshold = randomFloat() * total
  for (let i = 0; i < weights.length; i++) {
    const w = weights[i]
    if (!Number.isFinite(w) || w <= 0) continue
    threshold -= w
    if (threshold < 0) return i
  }
  for (let i = weights.length - 1; i >= 0; i--) {
    if (Number.isFinite(weights[i]) && weights[i] > 0) return i
  }
  return -1
}

/**
 * Generates a single-cycle derangement (Secret Santa pairing) where no element maps to itself.
 * Requires at least 2 items.
 */
export function generateCyclePairs<T>(items: readonly T[]): Array<[T, T]> {
  if (items.length < 2) return []
  const order = shuffleArray(items)
  return order.map((giver, index) => [giver, order[(index + 1) % order.length]])
}

// ---------------------------------------------------------------------------
// Dice notation parser & roller (supports e.g. 2d6+3, 4d6kh3, 2d20kl1, 1d8+2d6-1)
// ---------------------------------------------------------------------------

export interface DiceRollDie {
  sides: number
  value: number
  kept: boolean
  isCritMax: boolean
  isCritMin: boolean
}

export interface DiceTermResult {
  sign: 1 | -1
  kind: 'dice' | 'constant'
  label: string
  sides?: number
  count?: number
  keepMode?: 'kh' | 'kl'
  keepCount?: number
  dice?: DiceRollDie[]
  subtotal: number
}

export interface DiceExpressionResult {
  expression: string
  terms: DiceTermResult[]
  total: number
  allDice: DiceRollDie[]
}

const TOKEN_RE = /([+-]?)\s*(?:(\d*)d(\d+)(?:(kh|kl)(\d+))?|(\d+))/gi

export function rollDiceExpression(rawExpression: string): DiceExpressionResult | { error: string } {
  const cleaned = rawExpression.trim().replace(/\s+/g, '')
  if (!cleaned) {
    return { error: 'Empty dice expression' }
  }

  // Validate that the entire string consists of valid signed terms
  const stripped = cleaned.replace(TOKEN_RE, '')
  if (stripped.length > 0) {
    return { error: `Invalid syntax near "${stripped}"` }
  }

  const terms: DiceTermResult[] = []
  const allDice: DiceRollDie[] = []
  let total = 0

  TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null
  let totalDiceCount = 0

  while ((match = TOKEN_RE.exec(cleaned)) !== null) {
    const sign: 1 | -1 = match[1] === '-' ? -1 : 1
    const rawCount = match[2]
    const rawSides = match[3]
    const keepMode = match[4]?.toLowerCase() as 'kh' | 'kl' | undefined
    const rawKeepCount = match[5]
    const rawConst = match[6]

    if (rawSides !== undefined) {
      const count = rawCount === '' ? 1 : Number.parseInt(rawCount, 10)
      const sides = Number.parseInt(rawSides, 10)
      if (!Number.isFinite(count) || count < 1 || count > 100) {
        return { error: 'Dice count must be between 1 and 100' }
      }
      if (!Number.isFinite(sides) || sides < 2 || sides > 1000) {
        return { error: 'Dice sides must be between 2 and 1000' }
      }
      totalDiceCount += count
      if (totalDiceCount > 200) {
        return { error: 'Total dice per roll cannot exceed 200' }
      }

      const dice: DiceRollDie[] = []
      for (let i = 0; i < count; i++) {
        const value = randomInt(1, sides)
        dice.push({
          sides,
          value,
          kept: true,
          isCritMax: value === sides,
          isCritMin: value === 1,
        })
      }

      let keepCount: number | undefined
      if (keepMode && rawKeepCount) {
        keepCount = Math.max(1, Math.min(count, Number.parseInt(rawKeepCount, 10)))
        const indexed = dice.map((d, idx) => ({ idx, val: d.value }))
        indexed.sort((a, b) => (keepMode === 'kh' ? b.val - a.val : a.val - b.val))
        const keptSet = new Set(indexed.slice(0, keepCount).map((entry) => entry.idx))
        for (let i = 0; i < dice.length; i++) {
          dice[i].kept = keptSet.has(i)
        }
      }

      const subtotal = dice.reduce((acc, d) => acc + (d.kept ? d.value : 0), 0) * sign
      total += subtotal
      allDice.push(...dice)

      const label = `${count}d${sides}${keepMode && keepCount ? `${keepMode}${keepCount}` : ''}`
      terms.push({
        sign,
        kind: 'dice',
        label,
        sides,
        count,
        keepMode,
        keepCount,
        dice,
        subtotal,
      })
    } else if (rawConst !== undefined) {
      const value = Number.parseInt(rawConst, 10)
      if (!Number.isFinite(value) || value > 1_000_000) {
        return { error: 'Modifier out of range' }
      }
      const subtotal = value * sign
      total += subtotal
      terms.push({
        sign,
        kind: 'constant',
        label: String(value),
        subtotal,
      })
    }
  }

  if (terms.length === 0) {
    return { error: 'No valid dice terms found' }
  }

  return {
    expression: cleaned,
    terms,
    total,
    allDice,
  }
}

export function exportTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  if (typeof window === 'undefined') return
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
