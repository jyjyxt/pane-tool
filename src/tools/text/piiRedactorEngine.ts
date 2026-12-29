export type DetectorId =
  | 'email'
  | 'phone'
  | 'ip'
  | 'card'
  | 'secret'
  | 'id'
  | 'ngId'
  | 'ngBank'
  | 'evmAddress'
  | 'solanaAddress'
  | 'privateKey'

export type EntityKind = DetectorId | 'custom'
export type MaskMode = 'placeholder' | 'partial' | 'block'

export type DetectorRules = Record<DetectorId, boolean>

export const DEFAULT_DETECTOR_RULES: DetectorRules = {
  email: true,
  phone: true,
  ip: true,
  card: true,
  secret: true,
  id: true,
  ngId: true,
  ngBank: true,
  evmAddress: true,
  solanaAddress: true,
  privateKey: true,
}

export interface DetectionMatch {
  start: number
  end: number
  kind: EntityKind
  tagPrefix: string
  raw: string
  canonicalKey: string
  replacement: string
}

export interface VaultEntry {
  kind: EntityKind
  replacement: string
  primaryRaw: string
  variants: string[]
  count: number
}

export interface RedactionResult {
  sanitized: string
  matches: DetectionMatch[]
  vault: VaultEntry[]
  replacementToRaw: Map<string, string>
  detectorCounts: Record<EntityKind, number>
  uniqueCount: number
}

interface Candidate {
  start: number
  end: number
  kind: EntityKind
  tagPrefix: string
  raw: string
  canonicalKey: string
  priority: number
}

const IPV4_SEGMENT_RE = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/
const IPV6_HEX_GROUP_RE = /^[0-9A-Fa-f]{1,4}$/

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const BASE58_MAP = new Int8Array(128).fill(-1)
for (let i = 0; i < BASE58_ALPHABET.length; i++) {
  BASE58_MAP[BASE58_ALPHABET.charCodeAt(i)] = i
}

// Horizontal whitespace only (never cross newlines when matching phones, cards, or IDs)
const HSPACE = '[ \\t\\u00A0]'
// Horizontal phone separator (space, tab, NBSP, dot, hyphen, unicode dash)
const PSEP = '[ \\t\\u00A0.\\-\\u2010-\\u2013]'

export function luhnValid(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) return false
  // Payment cards never start with 0 and are never all-same-digit placeholders (e.g. 0000...)
  if (digits.charCodeAt(0) === 48) return false
  if (/^(\d)\1+$/.test(digits)) return false

  let sum = 0
  let alt = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48
    if (n < 0 || n > 9) return false
    if (alt) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    alt = !alt
  }
  return sum % 10 === 0
}

export function isValidIpv6(candidate: string): boolean {
  if (candidate === '::' || candidate.includes(':::')) return false
  const halves = candidate.split('::')
  if (halves.length > 2) return false

  const hasCompression = halves.length === 2
  const parseSide = (side: string, allowIpv4Tail: boolean): number | null => {
    if (side === '') return 0
    const parts = side.split(':')
    let groups = 0
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]
      if (!part) return null
      if (allowIpv4Tail && i === parts.length - 1 && part.includes('.')) {
        if (!IPV4_SEGMENT_RE.test(part)) return null
        groups += 2
      } else if (IPV6_HEX_GROUP_RE.test(part)) {
        groups += 1
      } else {
        return null
      }
    }
    return groups
  }

  if (!hasCompression) {
    return parseSide(halves[0], true) === 8
  }
  const left = parseSide(halves[0], false)
  const right = parseSide(halves[1], true)
  if (left === null || right === null) return false
  const total = left + right
  return total >= 1 && total < 8
}

export function decodeBase58ByteLength(str: string): number {
  if (str.length === 0) return -1
  const bytes: number[] = [0]
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    if (code >= 128) return -1
    let carry = BASE58_MAP[code]
    if (carry < 0) return -1
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j] * 58
      bytes[j] = carry & 0xff
      carry >>= 8
    }
    while (carry > 0) {
      bytes.push(carry & 0xff)
      carry >>= 8
    }
  }

  let leadingZeros = 0
  while (leadingZeros < str.length && str[leadingZeros] === '1') {
    leadingZeros++
  }
  if (leadingZeros === str.length) return leadingZeros
  return leadingZeros + bytes.length
}

const SOLANA_LABEL_RE =
  /(?:sol(?:ana)?|wallet|pubkey|public[_\s]?key|mint|spl|token[_\s]?account|owner|recipient|treasury)[*_`"' \t]*[:=\-–—]?[*_`"' \t]*$/i

export function isLikelySolanaAddress(raw: string, precedingContext: string): boolean {
  if (raw.length < 32 || raw.length > 44) return false
  // Pure hex strings (MD5, SHA-1, partial SHA-256) are not Solana Base58 addresses
  if (/^[0-9a-fA-F]+$/.test(raw)) return false
  if (decodeBase58ByteLength(raw) !== 32) return false

  const hasDigit = /\d/.test(raw)
  const hasUpper = /[A-Z]/.test(raw)
  const hasLower = /[a-z]/.test(raw)
  if (hasDigit && hasUpper && hasLower) return true

  // Allow simpler character mixes (e.g. vanity addresses) when explicitly Solana-labelled
  if (SOLANA_LABEL_RE.test(precedingContext)) {
    return !/^1+$/.test(raw)
  }
  return false
}

const HASH_CONTEXT_RE =
  /(?:sha-?(?:256|512|3|1)|shasum|blake2b?|keccak256|digest|checksum|integrity|fingerprint|etag|commit|git|tx(?:[_\s]?hash|[_\s]?id)?|transaction[_\s]?hash|block[_\s]?hash|parent[_\s]?hash|state[_\s]?root|storage[_\s]?root|merkle[_\s]?root|receipt[_\s]?hash|code[_\s]?hash|content[_\s]?hash|file[_\s]?hash|blob[_\s]?hash|sig(?:nature)?[_\s]?hash|topic\d?|\/tx\/|\/block\/|\/commit\/|\/blob\/)[*_`"') \t]*(?:\([^)\n]{1,24}\)[ \t]*)?[:=@/\-–—]?[*_`"' \t]*$/i

const PRIVKEY_LABEL_RE =
  /(?:priv(?:ate)?[_\s]?key|secret(?:[_\s]?key)?|wallet[_\s]?key|signing[_\s]?key|signer[_\s]?key|deployer[_\s]?key|seed|mnemonic|pk)[*_`"' \t]*[:=\-–—]?[*_`"' \t]*$/i

export function isLikelyPrivateKeyHex(raw: string, precedingContext: string): boolean {
  const hex = raw.startsWith('0x') || raw.startsWith('0X') ? raw.slice(2) : raw
  if (hex.length !== 64) return false

  const lower = hex.toLowerCase()
  const distinctChars = new Set(lower).size
  // Reject trivial constants like 0x0000...0000 or 0xffff...ffff
  if (distinctChars <= 1) return false

  const isExplicitKeyLabel = PRIVKEY_LABEL_RE.test(precedingContext)
  if (isExplicitKeyLabel) return true

  // Reject ABI-padded 32-byte values (e.g. 0x000000000000000000000000<20-byte-address> or small uint256)
  if (/^0{16,}/.test(lower)) return false

  // Avoid flagging explicit SHA-256 / tx / block / git hashes
  if (HASH_CONTEXT_RE.test(precedingContext)) return false

  return distinctChars >= 6
}

export function canonicalizePhone(raw: string): string {
  const trimmed = raw.trim()
  const hasPlus = trimmed.startsWith('+')
  const digits = trimmed.replace(/\D/g, '')

  // Nigerian mobile: +234 801 234 5678, +234 (0)801 234 5678, 234 801 234 5678, 0801 234 5678
  if (/^2340(?:70|80|81|90|91)\d{8}$/.test(digits)) {
    return `+234${digits.slice(4)}`
  }
  if (/^234(?:70|80|81|90|91)\d{8}$/.test(digits)) {
    return `+${digits}`
  }
  if (/^0(?:70|80|81|90|91)\d{8}$/.test(digits)) {
    return `+234${digits.slice(1)}`
  }

  // Chinese mainland mobile: +86 138 0013 8000 / 138-0013-8000
  if (/^861[3-9]\d{9}$/.test(digits)) {
    return `+${digits}`
  }
  if (/^1[3-9]\d{9}$/.test(digits)) {
    return `+86${digits}`
  }

  return hasPlus ? `+${digits}` : digits
}

export function partialMask(raw: string, kind: EntityKind): string {
  if (kind === 'email') {
    const atIndex = raw.indexOf('@')
    if (atIndex > 0) {
      const localChars = Array.from(raw.slice(0, atIndex))
      const domain = raw.slice(atIndex + 1)
      return `${localChars[0] ?? ''}***@${domain || '***'}`
    }
  }
  if (kind === 'privateKey') {
    const prefix = raw.startsWith('0x') || raw.startsWith('0X') ? '0x' : ''
    return `${prefix}••••••••••••${raw.slice(-2)}`
  }
  const chars = Array.from(raw)
  if (chars.length <= 4) return '*'.repeat(chars.length)
  const head = chars.slice(0, 3).join('')
  const tail = chars.slice(-3).join('')
  const maskLen = Math.min(8, Math.max(3, chars.length - 6))
  return `${head}${'*'.repeat(maskLen)}${tail}`
}

// Label separator: allows markdown bold/backticks, quotes, optional "is", punctuation, optional single line break, or "("
const LABEL_TO_VALUE_SEP =
  `[*_"'` +
  '`' +
  `]*(?:${HSPACE}+(?:is\\b)?${HSPACE}*|${HSPACE}*[:=\\-–—#/]+${HSPACE}*|${HSPACE}*\\()[*_"'` +
  '`' +
  `]*` +
  `(?:\\r?\\n${HSPACE}*)?[*_"'` +
  '`' +
  `(]?`

const DIGIT_11_SPACED = `(\\d(?:[ \\t\\u00A0\\-\\u2010-\\u2013]?\\d){10})(?![A-Za-z0-9_]|\\.\\d)`
const DIGIT_10_SPACED = `(\\d(?:[ \\t\\u00A0\\-\\u2010-\\u2013]?\\d){9})(?![A-Za-z0-9_]|\\.\\d)`

// Use (?<![A-Za-z0-9]) instead of \b so snake_case keys like user_nin, customer_bvn, payout_account_number match
const NG_NIN_PATTERN =
  `(?<![A-Za-z0-9])(?:NIN(?:[_\\s]*(?:Number|No\\.?|Num|#))?|National\\s+ID(?:entification)?(?:[_\\s]*(?:Number|No\\.?|Num|#))?)(?![A-Za-z0-9])${LABEL_TO_VALUE_SEP}${DIGIT_11_SPACED}`

const NG_BVN_PATTERN =
  `(?<![A-Za-z0-9])(?:BVN(?:[_\\s]*(?:Number|No\\.?|Num|#))?|Bank\\s+Verification(?:[_\\s]*(?:Number|No\\.?|Num|#))?)(?![A-Za-z0-9])${LABEL_TO_VALUE_SEP}${DIGIT_11_SPACED}`

const NG_BANK_LABEL =
  `(?:NUBAN|Account(?:[_\\s]*(?:Number|No\\.?|Num|#))?|Acct\\.?(?:[_\\s]*(?:Number|No\\.?|Num|#))?|Bank[_\\s]+Account(?:[_\\s]*(?:Number|No\\.?|Num|#))?|A\\/C(?:${HSPACE}*(?:No\\.?|#))?|(?:GTB(?:ank)?|Guaranty\\s+Trust|Access\\s+Bank|Zenith(?:\\s+Bank)?|First\\s*Bank|UBA|OPay|PalmPay|Kuda(?:\\s+Bank)?|Moniepoint|Wema(?:\\s+Bank)?|Fidelity(?:\\s+Bank)?|Stanbic(?:\\s+IBTC)?|Sterling(?:\\s+Bank)?|Polaris(?:\\s+Bank)?|FCMB|Union\\s+Bank|Ecobank|Providus(?:\\s+Bank)?)(?:\\s+(?:Account|Acct\\.?)(?:[_\\s]*(?:Number|No\\.?|Num|#))?)?)`

const NG_BANK_PATTERN = `(?<![A-Za-z0-9])${NG_BANK_LABEL}(?![A-Za-z0-9])${LABEL_TO_VALUE_SEP}${DIGIT_10_SPACED}`

function insertIfNonOverlapping(accepted: Candidate[], candidate: Candidate): boolean {
  let lo = 0
  let hi = accepted.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (accepted[mid].start < candidate.start) {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  if (lo > 0 && accepted[lo - 1].end > candidate.start) return false
  if (lo < accepted.length && accepted[lo].start < candidate.end) return false
  accepted.splice(lo, 0, candidate)
  return true
}

export function redactPiiText(
  inputText: string,
  rules: DetectorRules,
  customWords: string,
  maskMode: MaskMode,
): RedactionResult {
  const candidates: Candidate[] = []

  const scanWhole = (
    re: RegExp,
    kind: EntityKind,
    priority: number,
    options?: {
      tagPrefix?: string
      canonicalize?: (raw: string) => string
      filter?: (raw: string, start: number) => boolean
    },
  ) => {
    const tagPrefix = options?.tagPrefix ?? kind.toUpperCase()
    let m: RegExpExecArray | null
    while ((m = re.exec(inputText)) !== null) {
      const raw = m[0]
      if (!raw) {
        re.lastIndex++
        continue
      }
      if (!options?.filter || options.filter(raw, m.index)) {
        const canonical = options?.canonicalize ? options.canonicalize(raw) : raw
        candidates.push({
          start: m.index,
          end: m.index + raw.length,
          kind,
          tagPrefix,
          raw,
          canonicalKey: `${tagPrefix}:${canonical}`,
          priority,
        })
      }
    }
  }

  const scanGroup1 = (
    re: RegExp,
    kind: EntityKind,
    priority: number,
    tagPrefix: string,
    canonicalize: (raw: string) => string,
  ) => {
    let m: RegExpExecArray | null
    while ((m = re.exec(inputText)) !== null) {
      const val = m[1]
      if (!val) continue
      const start = m.index + m[0].length - val.length
      candidates.push({
        start,
        end: start + val.length,
        kind,
        tagPrefix,
        raw: val,
        canonicalKey: `${tagPrefix}:${canonicalize(val)}`,
        priority,
      })
    }
  }

  if (rules.secret) {
    scanWhole(
      /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
      'secret',
      100,
    )
    scanWhole(
      /\b(?:sk_(?:live|test)_[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,})\b/g,
      'secret',
      100,
    )
  }

  if (rules.privateKey) {
    scanWhole(/(?<![A-Za-z0-9_])(?:0x)?[0-9a-fA-F]{64}(?![A-Za-z0-9_])/g, 'privateKey', 95, {
      tagPrefix: 'PRIVKEY',
      canonicalize: (v) => v.replace(/^0x/i, '').toLowerCase(),
      filter: (v, start) => {
        const ctx = inputText.slice(Math.max(0, start - 64), start)
        return isLikelyPrivateKeyHex(v, ctx)
      },
    })
  }

  if (rules.email) {
    scanWhole(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, 'email', 90, {
      canonicalize: (v) => v.toLowerCase(),
    })
  }

  if (rules.card) {
    scanWhole(
      new RegExp(`(?<![A-Za-z0-9_.])\\d(?:[ \\t\\u00A0-]?\\d){12,18}(?![A-Za-z0-9_.])`, 'g'),
      'card',
      85,
      {
        canonicalize: (v) => v.replace(/\D/g, ''),
        filter: (v) => luhnValid(v.replace(/\D/g, '')),
      },
    )
  }

  if (rules.ngId) {
    scanGroup1(new RegExp(NG_NIN_PATTERN, 'gi'), 'ngId', 82, 'NIN', (v) => v.replace(/\D/g, ''))
    scanGroup1(new RegExp(NG_BVN_PATTERN, 'gi'), 'ngId', 82, 'BVN', (v) => v.replace(/\D/g, ''))
  }

  if (rules.ngBank) {
    scanGroup1(new RegExp(NG_BANK_PATTERN, 'gi'), 'ngBank', 80, 'NG_BANK', (v) =>
      v.replace(/\D/g, ''),
    )
  }

  if (rules.id) {
    scanWhole(/(?<![A-Za-z0-9_-])\d{3}-\d{2}-\d{4}(?![A-Za-z0-9_-])/g, 'id', 78)
    scanWhole(
      /(?<![A-Za-z0-9_])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![A-Za-z0-9_])/g,
      'id',
      78,
      { canonicalize: (v) => v.toUpperCase() },
    )
  }

  if (rules.evmAddress) {
    scanWhole(/(?<![A-Za-z0-9_])0x[0-9a-fA-F]{40}(?![A-Za-z0-9_])/g, 'evmAddress', 75, {
      tagPrefix: 'EVM_ADDR',
      canonicalize: (v) => v.toLowerCase(),
    })
  }

  if (rules.ip) {
    scanWhole(
      /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/g,
      'ip',
      70,
    )
    scanWhole(
      /(?<![A-Za-z0-9_:])(?:[0-9A-Fa-f]{0,4}:){2,7}(?:(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)|[0-9A-Fa-f]{0,4})(?![A-Za-z0-9_:])/g,
      'ip',
      70,
      {
        canonicalize: (v) => v.toLowerCase(),
        filter: (v) => isValidIpv6(v),
      },
    )
  }

  if (rules.phone) {
    // 1. Nigerian international mobile (+234 / 234 with optional (0) and horizontal separators only)
    scanWhole(
      new RegExp(
        `(?<![A-Za-z0-9_+])\\+?234${PSEP}?(?:\\(0\\)${PSEP}?|0${PSEP}?)?(?:70|80|81|90|91)\\d(?:${PSEP}?\\d){7}(?![A-Za-z0-9_])`,
        'g',
      ),
      'phone',
      68,
      { canonicalize: canonicalizePhone },
    )
    // 2. Nigerian local 0-prefixed mobile (balanced parens only so "(0801 234 5678)" keeps outer parens intact)
    scanWhole(
      new RegExp(
        `(?<![A-Za-z0-9_])(?:\\(0(?:70|80|81|90|91)\\d\\)|0(?:70|80|81|90|91)\\d)(?:${PSEP}?\\d){7}(?![A-Za-z0-9_])`,
        'g',
      ),
      'phone',
      67,
      { canonicalize: canonicalizePhone },
    )
    // 3. International +prefixed phone numbers (E.164: 7..15 digits, horizontal whitespace only)
    scanWhole(
      new RegExp(
        `(?<![A-Za-z0-9_+])\\+\\d{1,3}${PSEP}?(?:\\(\\d{1,4}\\)${PSEP}?|\\d{1,4}${PSEP}?)\\d{2,4}${PSEP}?\\d{3,4}(?:${PSEP}?\\d{1,4})?(?![A-Za-z0-9_])`,
        'g',
      ),
      'phone',
      66,
      {
        canonicalize: canonicalizePhone,
        filter: (v) => {
          const len = v.replace(/\D/g, '').length
          return len >= 7 && len <= 15
        },
      },
    )
    // 4. Formatted local phones with balanced parens or consistent hyphens/dots/spaces (avoids bare spaced IDs & versions)
    scanWhole(
      new RegExp(
        `(?<![A-Za-z0-9_.])(?:\\(\\d{2,4}\\)${PSEP}?\\d{3,4}${PSEP}?\\d{3,4}|(?:1[3-9]\\d|0\\d{2,3}|[2-9]\\d{2})-\\d{3,4}-\\d{4}|(?:1[3-9]\\d|0\\d{2,3}|[2-9]\\d{2})\\.\\d{3,4}\\.\\d{4}|(?:1[3-9]\\d|0\\d{2,3})${HSPACE}\\d{3,4}${HSPACE}\\d{4})(?![A-Za-z0-9_.])`,
        'g',
      ),
      'phone',
      65,
      {
        canonicalize: canonicalizePhone,
        filter: (v) => {
          const len = v.replace(/\D/g, '').length
          return len >= 10 && len <= 11
        },
      },
    )
    // 5. Compact Chinese mainland 11-digit mobile numbers (13x..19x)
    scanWhole(/(?<![A-Za-z0-9_])1[3-9]\d{9}(?![A-Za-z0-9_])/g, 'phone', 64, {
      canonicalize: canonicalizePhone,
    })
  }

  if (rules.solanaAddress) {
    // Disallow adjacent "+" and trailing "=" to avoid slicing Base64 strings, while keeping "=" prefix (e.g. sol=...) and "/" (URLs)
    scanWhole(
      /(?<![A-Za-z0-9_+-])[1-9A-HJ-NP-Za-km-z]{32,44}(?![A-Za-z0-9_+=])/g,
      'solanaAddress',
      60,
      {
        tagPrefix: 'SOL_ADDR',
        filter: (v, start) => {
          const ctx = inputText.slice(Math.max(0, start - 40), start)
          return isLikelySolanaAddress(v, ctx)
        },
      },
    )
  }

  // Deduplicate custom terms (case-insensitive) to avoid redundant scans
  const seenCustom = new Set<string>()
  const customList: string[] = []
  for (const part of customWords.split(/[,，\n]/)) {
    const trimmed = part.trim()
    if (trimmed.length < 2) continue
    const key = trimmed.toLowerCase()
    if (seenCustom.has(key)) continue
    seenCustom.add(key)
    customList.push(trimmed)
  }

  for (const term of customList) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    try {
      scanWhole(new RegExp(escaped, 'gi'), 'custom', 50, {
        canonicalize: (v) => v.toLowerCase(),
      })
    } catch {
      // Ignore malformed custom expression defensively
    }
  }

  // Resolve overlaps: higher priority first, then longer span, then earlier start
  candidates.sort(
    (a, b) => b.priority - a.priority || b.end - b.start - (a.end - a.start) || a.start - b.start,
  )

  const accepted: Candidate[] = []
  for (const c of candidates) {
    insertIfNonOverlapping(accepted, c)
  }

  // `accepted` is already sorted by `start` ascending
  const tagCounters = new Map<string, number>()
  const canonicalToPlaceholder = new Map<string, string>()
  const replacementToRaw = new Map<string, string>()
  const vaultMap = new Map<string, VaultEntry>()
  const detectorCounts: Record<EntityKind, number> = {
    email: 0,
    phone: 0,
    ip: 0,
    card: 0,
    secret: 0,
    id: 0,
    ngId: 0,
    ngBank: 0,
    evmAddress: 0,
    solanaAddress: 0,
    privateKey: 0,
    custom: 0,
  }

  const matches: DetectionMatch[] = []

  for (const item of accepted) {
    detectorCounts[item.kind]++

    let rep: string
    let vaultKey: string

    if (maskMode === 'placeholder') {
      const existing = canonicalToPlaceholder.get(item.canonicalKey)
      if (existing) {
        rep = existing
      } else {
        let nextNum = (tagCounters.get(item.tagPrefix) ?? 0) + 1
        let candidateTag = `[${item.tagPrefix}_${nextNum}]`
        // Avoid colliding with literal [TAG_N] tokens already present in the raw input
        while (inputText.includes(candidateTag)) {
          nextNum++
          candidateTag = `[${item.tagPrefix}_${nextNum}]`
        }
        tagCounters.set(item.tagPrefix, nextNum)
        rep = candidateTag
        canonicalToPlaceholder.set(item.canonicalKey, rep)
        replacementToRaw.set(rep, item.raw)
      }
      vaultKey = item.canonicalKey
    } else if (maskMode === 'partial') {
      rep = partialMask(item.raw, item.kind)
      vaultKey = `${item.canonicalKey}:${item.raw}`
    } else {
      rep = '█'.repeat(Math.min(12, Math.max(4, Array.from(item.raw).length)))
      vaultKey = `${item.canonicalKey}:${item.raw}`
    }

    const existingVault = vaultMap.get(vaultKey)
    if (existingVault) {
      existingVault.count++
      if (!existingVault.variants.includes(item.raw)) {
        existingVault.variants.push(item.raw)
      }
    } else {
      vaultMap.set(vaultKey, {
        kind: item.kind,
        replacement: rep,
        primaryRaw: item.raw,
        variants: [item.raw],
        count: 1,
      })
    }

    matches.push({
      start: item.start,
      end: item.end,
      kind: item.kind,
      tagPrefix: item.tagPrefix,
      raw: item.raw,
      canonicalKey: item.canonicalKey,
      replacement: rep,
    })
  }

  let sanitized = ''
  let cursor = 0
  for (const m of matches) {
    sanitized += inputText.slice(cursor, m.start) + m.replacement
    cursor = m.end
  }
  sanitized += inputText.slice(cursor)

  const vault = Array.from(vaultMap.values())

  return {
    sanitized,
    matches,
    vault,
    replacementToRaw,
    detectorCounts,
    uniqueCount: vault.length,
  }
}

export function restoreRedactedReply(
  replyText: string,
  replacementToRaw: Map<string, string>,
): string {
  if (!replyText || replacementToRaw.size === 0) return replyText
  return replyText.replace(/\[[A-Z0-9_]+_\d+\]/g, (token) => replacementToRaw.get(token) ?? token)
}
