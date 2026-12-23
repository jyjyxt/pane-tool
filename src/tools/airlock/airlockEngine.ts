export type AirlockCategoryId =
  | 'secrets'
  | 'jwt'
  | 'connStr'
  | 'email'
  | 'phone'
  | 'idCard'
  | 'bankCard'
  | 'ip'
  | 'custom'

export interface AirlockRuleConfig {
  secrets: boolean
  jwt: boolean
  connStr: boolean
  email: boolean
  phone: boolean
  idCard: boolean
  bankCard: boolean
  ip: boolean
  preserveLoopbackIp: boolean
  customTerms: string[]
}

export const DEFAULT_AIRLOCK_CONFIG: AirlockRuleConfig = {
  secrets: true,
  jwt: true,
  connStr: true,
  email: true,
  phone: true,
  idCard: true,
  bankCard: true,
  ip: true,
  preserveLoopbackIp: true,
  customTerms: [],
}

export interface AirlockVaultEntry {
  token: string
  original: string
  category: AirlockCategoryId
  count: number
}

export interface AirlockMatchSpan {
  start: number
  end: number
  original: string
  token: string
  category: AirlockCategoryId
}

export interface AirlockSanitizeResult {
  sanitizedText: string
  matches: AirlockMatchSpan[]
  entries: AirlockVaultEntry[]
  countsByCategory: Record<AirlockCategoryId, number>
  totalReplacements: number
}

export interface AirlockRestoreResult {
  restoredText: string
  restoredCount: number
  matchedTokens: string[]
  unknownTokens: string[]
}

const CATEGORY_PREFIX: Record<AirlockCategoryId, string> = {
  secrets: 'SECRET',
  jwt: 'JWT',
  connStr: 'CONN_URL',
  email: 'EMAIL',
  phone: 'PHONE',
  idCard: 'ID_NUM',
  bankCard: 'CARD',
  ip: 'IP',
  custom: 'CUSTOM',
}

interface RawSpan {
  start: number
  end: number
  original: string
  category: AirlockCategoryId
  priority: number
}

function luhnValid(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) return false
  let sum = 0
  let doubleNext = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48
    if (n < 0 || n > 9) return false
    if (doubleNext) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    doubleNext = !doubleNext
  }
  return sum % 10 === 0
}

const CN_ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
const CN_ID_CHECK = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2']

function isValidChinaIdCard(raw: string): boolean {
  if (!/^[1-9]\d{5}(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/.test(raw)) {
    return false
  }
  let sum = 0
  for (let i = 0; i < 17; i++) {
    sum += (raw.charCodeAt(i) - 48) * CN_ID_WEIGHTS[i]
  }
  return CN_ID_CHECK[sum % 11] === raw[17].toUpperCase()
}

function isValidIpv4(ip: string): boolean {
  const parts = ip.split('.')
  if (parts.length !== 4) return false
  for (const part of parts) {
    if (!part || (part.length > 1 && part.startsWith('0'))) return false
    const num = Number(part)
    if (!Number.isInteger(num) || num < 0 || num > 255) return false
  }
  return true
}

function isLoopbackIp(ip: string): boolean {
  return ip === '127.0.0.1' || ip === '0.0.0.0' || ip === '::1'
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function collectRegexSpans(
  text: string,
  regex: RegExp,
  category: AirlockCategoryId,
  priority: number,
  spans: RawSpan[],
  options?: {
    groupIndex?: number | readonly number[]
    validate?: (value: string, fullMatch: RegExpExecArray) => boolean
  },
): void {
  const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`)
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    let groupIdx = 0
    let value: string | undefined
    if (Array.isArray(options?.groupIndex)) {
      for (const idx of options.groupIndex) {
        if (m[idx] !== undefined && m[idx] !== '') {
          groupIdx = idx
          value = m[idx]
          break
        }
      }
    } else {
      groupIdx = (options?.groupIndex as number | undefined) ?? 0
      value = m[groupIdx]
    }
    if (!value) {
      if (m[0].length === 0) re.lastIndex++
      continue
    }
    if (options?.validate && !options.validate(value, m)) {
      continue
    }
    const offsetInMatch = groupIdx === 0 ? 0 : m[0].lastIndexOf(value)
    if (offsetInMatch < 0) continue
    const start = m.index + offsetInMatch
    const end = start + value.length
    spans.push({ start, end, original: value, category, priority })
  }
}

export function parseCustomTerms(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\n,;，；]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2),
    ),
  )
}

function emptyCounts(): Record<AirlockCategoryId, number> {
  return {
    secrets: 0,
    jwt: 0,
    connStr: 0,
    email: 0,
    phone: 0,
    idCard: 0,
    bankCard: 0,
    ip: 0,
    custom: 0,
  }
}

/**
 * Scan text for sensitive entities and replace them with reversible placeholders
 * like `[EMAIL_1]`, `[SECRET_1]`, `[JWT_1]`.
 *
 * Pass `existingEntries` to preserve consistent numbering across multiple turns
 * in the same AI conversation.
 */
export function sanitizeText(
  input: string,
  config: AirlockRuleConfig = DEFAULT_AIRLOCK_CONFIG,
  existingEntries: readonly AirlockVaultEntry[] = [],
): AirlockSanitizeResult {
  const counts = emptyCounts()
  if (!input) {
    return {
      sanitizedText: '',
      matches: [],
      entries: existingEntries.map((e) => ({ ...e })),
      countsByCategory: counts,
      totalReplacements: 0,
    }
  }

  const rawSpans: RawSpan[] = []

  // 1. Custom terms (highest priority so user-specified company/project names always win)
  if (config.customTerms.length > 0) {
    const sortedTerms = [...config.customTerms]
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
      .sort((a, b) => b.length - a.length)
    for (const term of sortedTerms) {
      collectRegexSpans(
        input,
        new RegExp(escapeRegExp(term), 'gi'),
        'custom',
        100,
        rawSpans,
      )
    }
  }

  // 2. PEM private key blocks & well-known API keys / secrets / key=value assignments
  if (config.secrets) {
    collectRegexSpans(
      input,
      /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
      'secrets',
      98,
      rawSpans,
    )
    // OpenAI / Anthropic / GitHub / GitLab / Slack / AWS / Google / Stripe / HuggingFace / Groq / npm / Supabase
    collectRegexSpans(
      input,
      /\b(?:sk-(?:proj-|ant-api\d*-|live-|test-)?[A-Za-z0-9_-]{20,}|sk_(?:live|test)_[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,}|glpat-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{16,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|rk_(?:live|test)_[A-Za-z0-9]{20,}|pk_(?:live|test)_[A-Za-z0-9]{20,}|hf_[A-Za-z0-9]{24,}|gsk_[A-Za-z0-9]{24,}|npm_[A-Za-z0-9]{20,}|sbp_[a-f0-9]{40}|sq0[a-z]{3}-[A-Za-z0-9_-]{20,}|SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,})\b/g,
      'secrets',
      95,
      rawSpans,
    )
    // Authorization: Bearer <token>
    collectRegexSpans(
      input,
      /\bBearer\s+([A-Za-z0-9._~+/-]{16,}=*)/g,
      'secrets',
      92,
      rawSpans,
      { groupIndex: 1 },
    )
    // .env / JSON / YAML / config assignments like:
    // DB_PASSWORD=..., POSTGRES_PASSWORD=..., JWT_SECRET=..., AWS_SECRET_ACCESS_KEY=...,
    // {"password": "..."}, apiKey: "...", 'client_secret' => '...'
    collectRegexSpans(
      input,
      /(?<![A-Za-z0-9_.-])["'`]?[A-Za-z0-9_.-]{0,64}(?:api[_.-]?key|api[_.-]?secret|secret[_.-]?access[_.-]?key|access[_.-]?key(?:[_.-]?id)?|secret[_.-]?key|private[_.-]?key|signing[_.-]?key|encryption[_.-]?key|master[_.-]?key|auth[_.-]?key|service[_.-]?(?:role[_.-]?)?key|app[_.-]?key|client[_.-]?key|license[_.-]?key|webhook[_.-]?key|secret|token|password|passwd|passphrase|passcode|(?:db|database|pg|postgres|mysql|mongo|redis|smtp|mail|ftp|ssh|auth|user|admin|root|proxy)[_.-]?(?:pass|pwd)|(?<![A-Za-z0-9])(?:pass|pwd))["'`]?\s*(?::|(?<![=!<>])=(?!=)|=>)\s*(?:"([^"\r\n]{6,})"|'([^'\r\n]{6,})'|`([^`\r\n]{6,})`|([^\s"'`,;}\])]{6,}))/gi,
      'secrets',
      88,
      rawSpans,
      {
        groupIndex: [1, 2, 3, 4],
        validate: (val) =>
          !/^\[(SECRET|JWT|CONN_URL|EMAIL|PHONE|ID_NUM|CARD|IP|CUSTOM)_\d+\]$/.test(val) &&
          !/^(?:true|false|null|undefined|none|empty|string|number|boolean|object|symbol|bigint|unknown|never|void|any|example|changeme|your[_-]?(?:key|secret|token|password)|placeholder|replace[_-]?me|xxx+|todo)$/i.test(
            val,
          ) &&
          !/^(?:\$\{[A-Za-z0-9_.:-]+\}?|\$[A-Z_][A-Z0-9_]*|process\.env\.[A-Za-z0-9_]+|import\.meta\.env\.[A-Za-z0-9_]+|<[^>\s]+>)$/.test(
            val,
          ),
      },
    )
    // URL query sensitive params (?token=..., &api_key=..., &sig=...)
    collectRegexSpans(
      input,
      /[?&](?:token|access_token|api_key|apikey|key|secret|sig|signature|auth)=([A-Za-z0-9._~%-]{12,})/gi,
      'secrets',
      86,
      rawSpans,
      { groupIndex: 1 },
    )
  }

  // 3. Database & authenticated connection URLs (postgres://user:pass@host/db, etc.)
  if (config.connStr) {
    collectRegexSpans(
      input,
      /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps|mssql|ftp|sftp):\/\/[^\s"'`<>]+/gi,
      'connStr',
      94,
      rawSpans,
    )
    collectRegexSpans(
      input,
      /\bhttps?:\/\/[^/\s:@"'`]+:[^/\s@"'`]+@[^\s"'`<>]+/gi,
      'connStr',
      93,
      rawSpans,
    )
  }

  // 4. JWTs (header.payload.signature)
  if (config.jwt) {
    collectRegexSpans(
      input,
      /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{10,}\b/g,
      'jwt',
      96,
      rawSpans,
    )
  }

  // 5. Email addresses
  if (config.email) {
    collectRegexSpans(
      input,
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      'email',
      82,
      rawSpans,
    )
  }

  // 6. China 18-digit Resident ID & US SSN
  if (config.idCard) {
    collectRegexSpans(
      input,
      /(?<![0-9A-Za-z])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![0-9A-Za-z])/g,
      'idCard',
      84,
      rawSpans,
      { validate: (val) => isValidChinaIdCard(val) },
    )
    collectRegexSpans(
      input,
      /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g,
      'idCard',
      83,
      rawSpans,
    )
  }

  // 7. Credit / Bank card numbers (Luhn verified to eliminate random numbers)
  if (config.bankCard) {
    collectRegexSpans(
      input,
      /(?<![\d-])(?:\d[ -]?){13,19}(?![\d-])/g,
      'bankCard',
      80,
      rawSpans,
      {
        validate: (val) => {
          const digits = val.replace(/[ -]/g, '')
          if (digits.length < 13 || digits.length > 19) return false
          // Avoid matching plain timestamps or repeated digits
          if (/^(\d)\1+$/.test(digits)) return false
          return luhnValid(digits)
        },
      },
    )
  }

  // 8. Phone numbers (China mobile + international E.164 / formatted)
  if (config.phone) {
    // China mobile: +86 138-1234-5678 or 13812345678
    collectRegexSpans(
      input,
      /(?<!\d)(?:\+?86[-.\s]?)?1[3-9]\d[-.\s]?\d{4}[-.\s]?\d{4}(?!\d)/g,
      'phone',
      78,
      rawSpans,
      {
        validate: (val) => {
          const digits = val.replace(/\D/g, '')
          return digits.length === 11 || (digits.length === 13 && digits.startsWith('86'))
        },
      },
    )
    // International phone numbers with country code (+1 415-555-2671, +81 90-1234-5678, etc.)
    collectRegexSpans(
      input,
      /(?<!\w)\+(?:1|44|49|33|61|65|81|82|852|886)[-.\s]?(?:\(?\d{2,4}\)?[-.\s]?){2,4}\d{2,4}(?!\d)/g,
      'phone',
      77,
      rawSpans,
      {
        validate: (val) => {
          const digits = val.replace(/\D/g, '')
          return digits.length >= 10 && digits.length <= 15
        },
      },
    )
  }

  // 9. IPv4 & IPv6 addresses
  if (config.ip) {
    collectRegexSpans(
      input,
      /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/g,
      'ip',
      74,
      rawSpans,
      {
        validate: (val) => {
          if (!isValidIpv4(val)) return false
          if (config.preserveLoopbackIp && isLoopbackIp(val)) return false
          return true
        },
      },
    )
    collectRegexSpans(
      input,
      /(?<![0-9A-Fa-f:])(?:[0-9A-Fa-f]{1,4}:){3,7}[0-9A-Fa-f]{1,4}(?![0-9A-Fa-f:])/g,
      'ip',
      73,
      rawSpans,
    )
  }

  if (rawSpans.length === 0) {
    return {
      sanitizedText: input,
      matches: [],
      entries: existingEntries.map((e) => ({ ...e })),
      countsByCategory: counts,
      totalReplacements: 0,
    }
  }

  // Resolve overlapping spans: higher priority first, then longer match, then earlier start
  rawSpans.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority
    const lenDiff = b.end - b.start - (a.end - a.start)
    if (lenDiff !== 0) return lenDiff
    return a.start - b.start
  })

  const accepted: RawSpan[] = []
  for (const span of rawSpans) {
    const overlaps = accepted.some((acc) => !(span.end <= acc.start || span.start >= acc.end))
    if (!overlaps) accepted.push(span)
  }
  accepted.sort((a, b) => a.start - b.start)

  // Maintain stable token numbering per category & deduplicate identical values
  const entriesMap = new Map<string, AirlockVaultEntry>()
  const nextIndexByCategory: Record<AirlockCategoryId, number> = {
    secrets: 1,
    jwt: 1,
    connStr: 1,
    email: 1,
    phone: 1,
    idCard: 1,
    bankCard: 1,
    ip: 1,
    custom: 1,
  }

  for (const existing of existingEntries) {
    entriesMap.set(existing.original, { ...existing })
    const numMatch = existing.token.match(/_(\d+)\]$/)
    if (numMatch) {
      const idx = Number(numMatch[1])
      if (idx >= nextIndexByCategory[existing.category]) {
        nextIndexByCategory[existing.category] = idx + 1
      }
    }
  }

  const resolvedMatches: AirlockMatchSpan[] = []
  let out = ''
  let cursor = 0

  for (const span of accepted) {
    out += input.slice(cursor, span.start)

    let entry = entriesMap.get(span.original)
    if (!entry) {
      const seq = nextIndexByCategory[span.category]++
      const token = `[${CATEGORY_PREFIX[span.category]}_${seq}]`
      entry = {
        token,
        original: span.original,
        category: span.category,
        count: 0,
      }
      entriesMap.set(span.original, entry)
    }
    entry.count += 1
    counts[entry.category] += 1

    out += entry.token
    resolvedMatches.push({
      start: span.start,
      end: span.end,
      original: span.original,
      token: entry.token,
      category: entry.category,
    })
    cursor = span.end
  }
  out += input.slice(cursor)

  return {
    sanitizedText: out,
    matches: resolvedMatches,
    entries: Array.from(entriesMap.values()),
    countsByCategory: counts,
    totalReplacements: resolvedMatches.length,
  }
}

const PLACEHOLDER_TOKEN_RE =
  /\[(?:SECRET|JWT|CONN_URL|EMAIL|PHONE|ID_NUM|CARD|IP|CUSTOM)_\d+\]/g

/**
 * Restore placeholders like `[EMAIL_1]` / `[SECRET_1]` in an AI response
 * back to their original values using the local Airlock Vault.
 */
export function restoreText(
  aiReply: string,
  entries: readonly AirlockVaultEntry[],
): AirlockRestoreResult {
  if (!aiReply) {
    return {
      restoredText: '',
      restoredCount: 0,
      matchedTokens: [],
      unknownTokens: [],
    }
  }

  const byToken = new Map<string, string>()
  for (const entry of entries) {
    byToken.set(entry.token, entry.original)
  }

  let restoredCount = 0
  const matchedSet = new Set<string>()
  const unknownSet = new Set<string>()

  const restoredText = aiReply.replace(PLACEHOLDER_TOKEN_RE, (token) => {
    const original = byToken.get(token)
    if (original !== undefined) {
      restoredCount += 1
      matchedSet.add(token)
      return original
    }
    unknownSet.add(token)
    return token
  })

  return {
    restoredText,
    restoredCount,
    matchedTokens: Array.from(matchedSet),
    unknownTokens: Array.from(unknownSet),
  }
}

/**
 * Quick check to detect whether arbitrary pasted text contains Airlock placeholders
 * that match the active local vault.
 */
export function findVaultMatchesInText(
  text: string,
  entries: readonly AirlockVaultEntry[],
): string[] {
  if (!text || entries.length === 0) return []
  const tokenSet = new Set(entries.map((e) => e.token))
  const found = new Set<string>()
  const matches = text.match(PLACEHOLDER_TOKEN_RE)
  if (!matches) return []
  for (const token of matches) {
    if (tokenSet.has(token)) found.add(token)
  }
  return Array.from(found)
}
