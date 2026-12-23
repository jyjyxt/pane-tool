import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Code2,
  Dice5,
  FileCode2,
  Gauge,
  Layers,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Waves,
  Zap,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type LabTab = 'limiter' | 'backoff' | 'codegen'
type AlgorithmId = 'token-bucket' | 'leaky-bucket' | 'fixed-window' | 'sliding-window'
type TrafficProfile = 'steady' | 'flash-burst' | 'boundary-attack' | 'thundering-herd'
type JitterStrategy = 'none' | 'full' | 'equal' | 'decorrelated'
type SnippetTab = 'ietf' | 'nginx' | 'redis' | 'typescript'
type BoundarySafety = 'vulnerable' | 'burst-capped' | 'safe'

interface SecondBucket {
  sec: number
  incoming: number
  allowed: number
  rejected: number
  forwarded: number
  remainingQuota: number
  quotaCap: number
  windowIndex: number
}

interface AlgorithmResult {
  algo: AlgorithmId
  buckets: SecondBucket[]
  totalIncoming: number
  totalAllowed: number
  totalRejected: number
  rejectionRatePct: number
  peak1sThroughput: number
  peakRollingWindowAllowed: number
  boundarySafety: BoundarySafety
}

interface RetryEvent {
  clientIdx: number
  attempt: number
  delayMs: number
  cumulativeMs: number
}

interface AttemptSummaryRow {
  attempt: number
  minTheoryMs: number
  maxTheoryMs: number
  sampleDelayMs: number
  meanDelayMs: number
  sampleCumulativeMs: number
}

interface DensityBin {
  startMs: number
  endMs: number
  hits: number
}

interface BackoffSimulation {
  strategy: JitterStrategy
  events: RetryEvent[]
  clientTotals: number[]
  attemptRows: AttemptSummaryRow[]
  densityBins: DensityBin[]
  maxTimestampMs: number
  peakBinHits: number
  meanTotalMs: number
  p95TotalMs: number
  totalRetries: number
}

interface ParsedHeaderItem {
  name: string
  rawValue: string
  standard: 'ietf' | 'legacy' | 'standard' | 'unknown'
  tone: 'success' | 'accent' | 'danger' | 'neutral'
  details: string[]
}

const ALGORITHMS: AlgorithmId[] = [
  'token-bucket',
  'leaky-bucket',
  'fixed-window',
  'sliding-window',
]

const JITTER_STRATEGIES: JitterStrategy[] = ['none', 'full', 'equal', 'decorrelated']

const TRAFFIC_PROFILES: TrafficProfile[] = [
  'boundary-attack',
  'flash-burst',
  'thundering-herd',
  'steady',
]

// Fixed deterministic epoch (2026-01-01T00:00:00Z) to guarantee 100% SSR/hydration match
const DETERMINISTIC_EPOCH_SEC = 1767225600

function clampInt(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback
  return Math.max(min, Math.min(max, Math.round(val)))
}

function clampFloat(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback
  return Math.max(min, Math.min(max, val))
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function nextDeterministicSeed(seed: number): number {
  return (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0
}

function fmtMs(ms: number): string {
  if (!Number.isFinite(ms)) return '0ms'
  if (ms >= 10000) return `${(ms / 1000).toFixed(1)}s`
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`
  return `${Math.round(ms)}ms`
}

function generateTrafficTrace(
  profile: TrafficProfile,
  limit: number,
  windowSec: number,
  durationSec: number,
): number[] {
  const rate = limit / windowSec
  const trace: number[] = []

  for (let t = 0; t < durationSec; t++) {
    if (profile === 'steady') {
      const wave = 0.92 + 0.38 * Math.sin(t * 0.65 + 0.4)
      trace.push(Math.max(1, Math.round(rate * wave)))
    } else if (profile === 'flash-burst') {
      const base = Math.max(1, Math.round(rate * 0.55))
      const burstStart = Math.max(2, Math.floor(durationSec * 0.32))
      const burstEnd = Math.min(durationSec - 2, burstStart + 2)
      const secondWave = Math.floor(durationSec * 0.72)
      if (t >= burstStart && t <= burstEnd) {
        trace.push(Math.max(Math.ceil(limit * 0.85), Math.round(rate * 5)))
      } else if (t === secondWave || t === secondWave + 1) {
        trace.push(Math.max(Math.ceil(limit * 0.55), Math.round(rate * 3)))
      } else {
        trace.push(base)
      }
    } else if (profile === 'boundary-attack') {
      const base = Math.max(0, Math.floor(rate * 0.2))
      const isBeforeBoundary = (t + 1) % windowSec === 0 && t + 1 < durationSec
      const isAfterBoundary = t > 0 && t % windowSec === 0
      if (isBeforeBoundary || isAfterBoundary) {
        trace.push(limit)
      } else {
        trace.push(base)
      }
    } else {
      // thundering-herd: synchronized top-of-interval cron spikes
      const cadence = Math.max(5, Math.min(10, windowSec))
      if (t % cadence === 0) {
        trace.push(Math.max(Math.ceil(limit * 0.95), Math.round(rate * 4.5)))
      } else if (t % cadence === 1) {
        trace.push(Math.max(1, Math.round(rate * 1.4)))
      } else {
        trace.push(Math.max(0, Math.floor(rate * 0.25)))
      }
    }
  }

  return trace
}

function simulateAlgorithm(
  algo: AlgorithmId,
  trace: number[],
  limit: number,
  windowSec: number,
  burstCapacity: number,
): AlgorithmResult {
  const rate = limit / windowSec
  const cap = Math.max(1, burstCapacity)
  const buckets: SecondBucket[] = []

  // Algorithm state
  let tokens = cap
  let lastTokenT = 0

  let water = 0
  let lastWaterT = 0

  let fixedWindowIdx = -1
  let fixedCount = 0

  let slideWindowIdx = 0
  let slidePrevCount = 0
  let slideCurrCount = 0

  for (let sec = 0; sec < trace.length; sec++) {
    const incoming = trace[sec]
    const w = Math.floor(sec / windowSec)
    let allowed = 0
    let rejected = 0
    let forwarded = 0
    let remainingQuota = 0
    let quotaCap = limit

    if (algo === 'token-bucket') {
      quotaCap = cap
      for (let i = 0; i < incoming; i++) {
        const tau = sec + (i + 0.5) / incoming
        tokens = Math.min(cap, tokens + (tau - lastTokenT) * rate)
        lastTokenT = tau
        if (tokens >= 1 - 1e-9) {
          tokens = Math.max(0, tokens - 1)
          allowed++
        } else {
          rejected++
        }
      }
      tokens = Math.min(cap, tokens + (sec + 1 - lastTokenT) * rate)
      lastTokenT = sec + 1
      forwarded = allowed
      remainingQuota = Number(tokens.toFixed(2))
    } else if (algo === 'leaky-bucket') {
      quotaCap = cap
      let drainedThisSec = 0
      for (let i = 0; i < incoming; i++) {
        const tau = sec + (i + 0.5) / incoming
        const leaked = Math.min(water, (tau - lastWaterT) * rate)
        water -= leaked
        drainedThisSec += leaked
        lastWaterT = tau
        if (water + 1 <= cap + 1e-9) {
          water += 1
          allowed++
        } else {
          rejected++
        }
      }
      const leakedEnd = Math.min(water, (sec + 1 - lastWaterT) * rate)
      water -= leakedEnd
      drainedThisSec += leakedEnd
      lastWaterT = sec + 1
      forwarded = Number(drainedThisSec.toFixed(2))
      remainingQuota = Number(Math.max(0, cap - water).toFixed(2))
    } else if (algo === 'fixed-window') {
      quotaCap = limit
      if (w !== fixedWindowIdx) {
        fixedWindowIdx = w
        fixedCount = 0
      }
      for (let i = 0; i < incoming; i++) {
        if (fixedCount < limit) {
          fixedCount++
          allowed++
        } else {
          rejected++
        }
      }
      forwarded = allowed
      remainingQuota = Math.max(0, limit - fixedCount)
    } else {
      // sliding-window counter (weighted approximation)
      quotaCap = limit
      if (w === slideWindowIdx + 1) {
        slidePrevCount = slideCurrCount
        slideCurrCount = 0
        slideWindowIdx = w
      } else if (w > slideWindowIdx + 1) {
        slidePrevCount = 0
        slideCurrCount = 0
        slideWindowIdx = w
      }

      for (let i = 0; i < incoming; i++) {
        const tau = sec + (i + 0.5) / incoming
        const frac = (tau - w * windowSec) / windowSec
        const est = slidePrevCount * (1 - frac) + slideCurrCount
        if (est + 1 <= limit + 1e-9) {
          slideCurrCount++
          allowed++
        } else {
          rejected++
        }
      }
      const endFrac = Math.min(1, (sec + 1 - w * windowSec) / windowSec)
      const estEnd = slidePrevCount * (1 - endFrac) + slideCurrCount
      forwarded = allowed
      remainingQuota = Number(Math.max(0, limit - estEnd).toFixed(2))
    }

    buckets.push({
      sec,
      incoming,
      allowed,
      rejected,
      forwarded,
      remainingQuota,
      quotaCap,
      windowIndex: w,
    })
  }

  let totalIncoming = 0
  let totalAllowed = 0
  let totalRejected = 0
  let peak1sThroughput = 0

  for (const b of buckets) {
    totalIncoming += b.incoming
    totalAllowed += b.allowed
    totalRejected += b.rejected
    if (b.forwarded > peak1sThroughput) peak1sThroughput = b.forwarded
  }

  // Rolling window peak allowed (detects boundary double-burst)
  let peakRollingWindowAllowed = 0
  let rollingSum = 0
  for (let i = 0; i < buckets.length; i++) {
    rollingSum += buckets[i].allowed
    if (i >= windowSec) rollingSum -= buckets[i - windowSec].allowed
    if (rollingSum > peakRollingWindowAllowed) peakRollingWindowAllowed = rollingSum
  }

  let boundarySafety: BoundarySafety = 'safe'
  if (algo === 'fixed-window') {
    boundarySafety = 'vulnerable'
  } else if (algo === 'token-bucket') {
    boundarySafety = cap > limit ? 'burst-capped' : 'safe'
  } else {
    boundarySafety = 'safe'
  }

  return {
    algo,
    buckets,
    totalIncoming,
    totalAllowed,
    totalRejected,
    rejectionRatePct: totalIncoming > 0 ? (totalRejected / totalIncoming) * 100 : 0,
    peak1sThroughput: Number(peak1sThroughput.toFixed(2)),
    peakRollingWindowAllowed,
    boundarySafety,
  }
}

function simulateBackoff(
  baseDelayMs: number,
  multiplier: number,
  maxCapMs: number,
  maxRetries: number,
  concurrentClients: number,
  strategy: JitterStrategy,
  seed: number,
): BackoffSimulation {
  const rng = mulberry32(seed)
  const events: RetryEvent[] = []
  const clientTotals: number[] = []
  const perAttemptDelays: number[][] = Array.from({ length: maxRetries }, () => [])
  const sampleClientDelays: number[] = []
  const sampleClientCum: number[] = []

  for (let c = 0; c < concurrentClients; c++) {
    let elapsed = 0
    let prevDelay = baseDelayMs

    for (let idx = 0; idx < maxRetries; idx++) {
      const tempCap = Math.min(maxCapMs, baseDelayMs * Math.pow(multiplier, idx))
      let delay = tempCap

      if (strategy === 'none') {
        delay = tempCap
      } else if (strategy === 'full') {
        delay = rng() * tempCap
      } else if (strategy === 'equal') {
        delay = tempCap / 2 + rng() * (tempCap / 2)
      } else {
        // AWS Decorrelated Jitter: min(cap, random(base, prev * 3))
        const upper = Math.max(baseDelayMs, prevDelay * 3)
        delay = Math.min(maxCapMs, baseDelayMs + rng() * (upper - baseDelayMs))
      }

      prevDelay = delay
      elapsed += delay
      perAttemptDelays[idx].push(delay)
      if (c === 0) {
        sampleClientDelays.push(delay)
        sampleClientCum.push(elapsed)
      }
      events.push({
        clientIdx: c,
        attempt: idx + 1,
        delayMs: delay,
        cumulativeMs: elapsed,
      })
    }
    clientTotals.push(elapsed)
  }

  const maxTimestampMs = Math.max(
    1,
    ...events.map((e) => e.cumulativeMs),
  )

  const binCount = 48
  const binWidth = maxTimestampMs / binCount
  const densityBins: DensityBin[] = Array.from({ length: binCount }, (_, i) => ({
    startMs: i * binWidth,
    endMs: (i + 1) * binWidth,
    hits: 0,
  }))

  for (const e of events) {
    const idx = Math.max(0, Math.min(binCount - 1, Math.floor(e.cumulativeMs / (binWidth || 1))))
    densityBins[idx].hits++
  }

  const peakBinHits = Math.max(0, ...densityBins.map((b) => b.hits))

  const sortedTotals = [...clientTotals].sort((a, b) => a - b)
  const meanTotalMs =
    clientTotals.reduce((acc, v) => acc + v, 0) / Math.max(1, clientTotals.length)
  const p95Idx = Math.min(
    sortedTotals.length - 1,
    Math.floor(sortedTotals.length * 0.95),
  )
  const p95TotalMs = sortedTotals[p95Idx] ?? 0

  const attemptRows: AttemptSummaryRow[] = Array.from({ length: maxRetries }, (_, idx) => {
    const expCap = Math.min(maxCapMs, baseDelayMs * Math.pow(multiplier, idx))
    let minTheoryMs = expCap
    let maxTheoryMs = expCap
    if (strategy === 'full') {
      minTheoryMs = 0
      maxTheoryMs = expCap
    } else if (strategy === 'equal') {
      minTheoryMs = expCap / 2
      maxTheoryMs = expCap
    } else if (strategy === 'decorrelated') {
      minTheoryMs = Math.min(maxCapMs, baseDelayMs)
      maxTheoryMs = Math.min(maxCapMs, baseDelayMs * Math.pow(3, idx + 1))
    }

    const arr = perAttemptDelays[idx]
    const meanDelayMs = arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length)

    return {
      attempt: idx + 1,
      minTheoryMs,
      maxTheoryMs,
      sampleDelayMs: sampleClientDelays[idx] ?? 0,
      meanDelayMs,
      sampleCumulativeMs: sampleClientCum[idx] ?? 0,
    }
  })

  return {
    strategy,
    events,
    clientTotals,
    attemptRows,
    densityBins,
    maxTimestampMs,
    peakBinHits,
    meanTotalMs,
    p95TotalMs,
    totalRetries: events.length,
  }
}

function buildIetfHeaders(
  limit: number,
  windowSec: number,
  burstCapacity: number,
  throttled429: boolean,
): string {
  const remaining = throttled429 ? 0 : Math.max(0, Math.floor(limit * 0.4))
  const resetSec = throttled429 ? Math.max(1, Math.ceil(windowSec * 0.6)) : windowSec
  const statusLine = throttled429 ? 'HTTP/1.1 429 Too Many Requests' : 'HTTP/1.1 200 OK'
  const lines = [
    statusLine,
    `RateLimit-Policy: "default";q=${limit};w=${windowSec}, "burst";q=${burstCapacity};w=1`,
    `RateLimit: "default";r=${remaining};t=${resetSec}`,
  ]
  if (throttled429) {
    lines.push(`Retry-After: ${resetSec}`)
  }
  lines.push(
    `X-RateLimit-Limit: ${limit}`,
    `X-RateLimit-Remaining: ${remaining}`,
    `X-RateLimit-Reset: ${DETERMINISTIC_EPOCH_SEC + resetSec}`,
  )
  return lines.join('\n')
}

const SAMPLE_HEADERS = buildIetfHeaders(10, 10, 15, true)

function buildNginxConfig(
  limit: number,
  windowSec: number,
  burstCapacity: number,
  algo: AlgorithmId,
): string {
  const rps = limit / windowSec
  const rateExpr =
    rps >= 1 ? `${Math.max(1, Math.round(rps))}r/s` : `${Math.max(1, Math.round(rps * 60))}r/m`
  const useNoDelay = algo !== 'leaky-bucket'
  const burstDirective = useNoDelay
    ? `limit_req zone=api_limit burst=${burstCapacity} nodelay;`
    : `limit_req zone=api_limit burst=${burstCapacity}; # smooth leaky-bucket pacing`

  return `# http {} block — keyed by client IP (or $http_x_api_key)
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=${rateExpr};

server {
    location /api/ {
        ${burstDirective}
        limit_req_status 429;

        # Expose IETF RateLimit policy headers to clients
        add_header RateLimit-Policy '"default";q=${limit};w=${windowSec}' always;
        add_header Retry-After ${Math.max(1, Math.ceil(windowSec / 2))} always;

        proxy_pass http://api_upstream;
    }
}`
}

function buildRedisLuaScript(
  limit: number,
  windowSec: number,
  burstCapacity: number,
): string {
  const refillPerSec = (limit / windowSec).toFixed(4)
  return `-- Atomic Token Bucket Rate Limiter (Redis Lua)
-- KEYS[1] = rate-limit key (e.g. "rl:user:42")
-- ARGV[1] = burst capacity (${burstCapacity})
-- ARGV[2] = refill rate tokens/sec (${refillPerSec})
-- ARGV[3] = current unix timestamp in ms
-- ARGV[4] = requested tokens (default 1)

local key        = KEYS[1]
local capacity   = tonumber(ARGV[1])
local rate       = tonumber(ARGV[2])
local now_ms     = tonumber(ARGV[3])
local cost       = tonumber(ARGV[4]) or 1

local state      = redis.call("HMGET", key, "tokens", "ts")
local tokens     = tonumber(state[1])
local last_ts    = tonumber(state[2])

if tokens == nil then
  tokens  = capacity
  last_ts = now_ms
else
  local elapsed_sec = math.max(0, (now_ms - last_ts) / 1000.0)
  tokens  = math.min(capacity, tokens + elapsed_sec * rate)
  last_ts = now_ms
end

local allowed = 0
local retry_after_ms = 0

if tokens >= cost then
  tokens  = tokens - cost
  allowed = 1
else
  retry_after_ms = math.ceil(((cost - tokens) / rate) * 1000)
end

local ttl_ms = math.ceil((capacity / rate) * 2000)
redis.call("HMSET", key, "tokens", tokens, "ts", last_ts)
redis.call("PEXPIRE", key, math.max(ttl_ms, ${windowSec * 1000}))

return { allowed, math.floor(tokens), retry_after_ms }

-- Example invocation:
-- redis-cli --eval token_bucket.lua rl:user:42 , ${burstCapacity} ${refillPerSec} ${DETERMINISTIC_EPOCH_SEC * 1000} 1`
}

function buildTypeScriptRetrySnippet(
  baseDelayMs: number,
  multiplier: number,
  maxCapMs: number,
  maxRetries: number,
  strategy: JitterStrategy,
): string {
  const delayBlock =
    strategy === 'none'
      ? `  const delay = Math.min(maxCapMs, baseDelayMs * multiplier ** attempt)`
      : strategy === 'full'
        ? `  const ceiling = Math.min(maxCapMs, baseDelayMs * multiplier ** attempt)\n  const delay = Math.random() * ceiling`
        : strategy === 'equal'
          ? `  const ceiling = Math.min(maxCapMs, baseDelayMs * multiplier ** attempt)\n  const delay = ceiling / 2 + Math.random() * (ceiling / 2)`
          : `  const upper = Math.max(baseDelayMs, prevDelayMs * 3)\n  const delay = Math.min(maxCapMs, baseDelayMs + Math.random() * (upper - baseDelayMs))`

  return `export interface RetryOptions {
  baseDelayMs?: number
  multiplier?: number
  maxCapMs?: number
  maxRetries?: number
  signal?: AbortSignal
}

function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null
  const seconds = Number(header)
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000
  const dateMs = Date.parse(header)
  return Number.isFinite(dateMs) ? Math.max(0, dateMs - Date.now()) : null
}

function computeDelayMs(
  attempt: number,
  prevDelayMs: number,
  baseDelayMs: number,
  multiplier: number,
  maxCapMs: number,
): number {
  // Strategy: ${strategy}
${delayBlock}
  return Math.round(delay)
}

export async function fetchWithRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  opts: RetryOptions = {},
): Promise<Response> {
  const {
    baseDelayMs = ${baseDelayMs},
    multiplier = ${multiplier},
    maxCapMs = ${maxCapMs},
    maxRetries = ${maxRetries},
    signal,
  } = opts

  let prevDelayMs = baseDelayMs

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(input, { ...init, signal })
    if (res.status !== 429 && res.status !== 503) return res
    if (attempt === maxRetries) return res

    const retryAfter = parseRetryAfterMs(res.headers.get('Retry-After'))
    const computed = computeDelayMs(attempt, prevDelayMs, baseDelayMs, multiplier, maxCapMs)
    const waitMs = retryAfter !== null ? Math.min(maxCapMs, Math.max(retryAfter, computed)) : computed
    prevDelayMs = waitMs

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, waitMs)
      signal?.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(signal.reason)
      }, { once: true })
    })
  }

  throw new Error('Retry loop exhausted')
}`
}

interface Copy {
  tabLimiter: string
  tabBackoff: string
  tabCodegen: string
  // Limiter controls
  limiterConfigTitle: string
  limiterConfigEyebrow: string
  activeAlgorithm: string
  algoNames: Record<AlgorithmId, string>
  algoShortDesc: Record<AlgorithmId, string>
  trafficProfileLabel: string
  profileNames: Record<TrafficProfile, string>
  profileDesc: Record<TrafficProfile, string>
  limitLabel: string
  limitHint: string
  windowLabel: string
  windowHint: string
  burstLabel: string
  burstHint: string
  durationLabel: string
  durationHint: string
  // Stats
  statAllowed: string
  statRejected: string
  statRejectionRate: string
  statPeak1s: string
  statSustainedRate: string
  // Chart
  timelineTitle: string
  timelineEyebrow: string
  legendAllowed: string
  legendRejected: string
  legendQuota: string
  legendBoundary: string
  clickBarHint: string
  inspectorSec: string
  inspectorIncoming: string
  inspectorAllowed: string
  inspectorRejected: string
  inspectorQuota: string
  inspectorWindow: string
  leakyDrainNote: string
  // Comparison table
  compareTitle: string
  compareEyebrow: string
  colAlgo: string
  colAllowed: string
  colRejected: string
  colRejectionPct: string
  colPeak1s: string
  colRollingPeak: string
  colSafety: string
  safetyLabels: Record<BoundarySafety, string>
  boundaryWarningBanner: string
  // Backoff tab
  backoffConfigTitle: string
  backoffConfigEyebrow: string
  baseDelayLabel: string
  multiplierLabel: string
  maxCapLabel: string
  maxRetriesLabel: string
  clientsLabel: string
  jitterLabel: string
  rerollSeed: string
  seedLabel: string
  jitterNames: Record<JitterStrategy, string>
  jitterFormulas: Record<JitterStrategy, string>
  statPeakStorm: string
  statMeanWait: string
  statP95Wait: string
  statTotalCalls: string
  scatterTitle: string
  scatterEyebrow: string
  scatterYAxis: string
  scatterDensityLabel: string
  jitterCompareTitle: string
  colStrategy: string
  colPeakHits: string
  colMeanTotal: string
  colP95Total: string
  scheduleTitle: string
  scheduleEyebrow: string
  colAttempt: string
  colMinTheory: string
  colMaxTheory: string
  colSampleDelay: string
  colMeanDelay: string
  colCumulative: string
  // Codegen tab
  codegenTitle: string
  codegenEyebrow: string
  snippetIetf: string
  snippetNginx: string
  snippetRedis: string
  snippetTs: string
  simulate429Toggle: string
  parserTitle: string
  parserEyebrow: string
  parserInputLabel: string
  syncFromLab: string
  presetIetfOk: string
  preset429: string
  presetLegacy: string
  parserEmpty: string
  stdIetf: string
  stdLegacy: string
  stdStandard: string
  stdUnknown: string
  explainQuota: (q: string, w: string, policy: string) => string
  explainRemaining: (r: string, t: string, policy: string) => string
  explainRetryAfterSec: (s: string) => string
  explainRetryAfterDate: (d: string) => string
  explainXLimit: (v: string) => string
  explainXRemaining: (v: string, zero: boolean) => string
  explainXReset: (v: string) => string
  explainStatus429: string
  explainStatus200: string
  explainStatus2xx: (code: number) => string
  explainStatus503: string
  explainStatus5xx: (code: number) => string
  explainStatus4xx: (code: number) => string
  explainStatusOther: (code: number) => string
  explainUnrecognized: string
  reqUnit: string
  rpsUnit: string
  hitsUnit: string
  activeTag: string
  burstBadge: string
  backoffBadge: string
  maxPrefix: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    tabLimiter: '1. Rate Limiter Simulator',
    tabBackoff: '2. Backoff & Jitter Storm Lab',
    tabCodegen: '3. Production Config & IETF Headers',
    limiterConfigTitle: 'Traffic & Quota Controls',
    limiterConfigEyebrow: 'Deterministic 1-second trace simulator',
    activeAlgorithm: 'Focus Algorithm',
    algoNames: {
      'token-bucket': 'Token Bucket',
      'leaky-bucket': 'Leaky Bucket / GCRA',
      'fixed-window': 'Fixed Window Counter',
      'sliding-window': 'Sliding Window Counter',
    },
    algoShortDesc: {
      'token-bucket': 'Refills continuously at Limit/Window up to Burst Capacity; allows controlled bursts immediately.',
      'leaky-bucket': 'Queues up to Burst Capacity and drains upstream at a strict constant Limit/Window rate.',
      'fixed-window': 'Resets counter abruptly at window boundaries — vulnerable to 2× boundary double-bursts.',
      'sliding-window': 'Weights previous & current window counts smoothly to eliminate boundary double-bursts.',
    },
    trafficProfileLabel: 'Traffic Profile Preset',
    profileNames: {
      'boundary-attack': 'Boundary Double-Burst',
      'flash-burst': 'Flash Sale 5× Spike',
      'thundering-herd': 'Cron Thundering Herd',
      steady: 'Steady API Traffic',
    },
    profileDesc: {
      'boundary-attack': 'Fires full quota right before and right after every window reset to test fixed-window exploits.',
      'flash-burst': 'Low baseline interrupted by a sudden 5× flash sale spike mid-window and a 3× aftershock.',
      'thundering-herd': 'Synchronized cron jobs slam the API simultaneously every interval tick.',
      steady: 'Smooth oscillating API load hovering around the nominal sustained rate.',
    },
    limitLabel: 'Quota Limit',
    limitHint: 'req / window',
    windowLabel: 'Window Size',
    windowHint: 'seconds',
    burstLabel: 'Burst / Queue Cap',
    burstHint: 'tokens / slots',
    durationLabel: 'Simulation Duration',
    durationHint: '10–60s',
    statAllowed: 'Allowed (200 OK)',
    statRejected: 'Throttled (429)',
    statRejectionRate: 'Rejection Rate',
    statPeak1s: 'Peak 1s Upstream',
    statSustainedRate: 'Sustained Rate',
    timelineTitle: 'Interactive Request Timeline & Quota Curve',
    timelineEyebrow: 'Stacked 200 OK vs 429 bars with remaining capacity overlay',
    legendAllowed: 'Allowed (200)',
    legendRejected: 'Throttled (429)',
    legendQuota: 'Remaining Quota',
    legendBoundary: 'Window Boundary',
    clickBarHint: 'Click any second bar to inspect exact counters',
    inspectorSec: 'Second',
    inspectorIncoming: 'Incoming',
    inspectorAllowed: '200 Allowed',
    inspectorRejected: '429 Rejected',
    inspectorQuota: 'End Quota',
    inspectorWindow: 'Window #',
    leakyDrainNote: 'Leaky Bucket smooths accepted bursts to a steady upstream drain rate.',
    compareTitle: '4-Algorithm Side-by-Side Comparison',
    compareEyebrow: 'Identical traffic trace evaluated across every limiter',
    colAlgo: 'Algorithm',
    colAllowed: 'Allowed (200)',
    colRejected: 'Throttled (429)',
    colRejectionPct: 'Rejection %',
    colPeak1s: 'Peak 1s Upstream',
    colRollingPeak: 'Peak Rolling Window',
    colSafety: 'Boundary-Burst Safety',
    safetyLabels: {
      vulnerable: 'Vulnerable (2× Risk)',
      'burst-capped': 'Burst-Capped',
      safe: 'Safe (Smooth)',
    },
    boundaryWarningBanner:
      'Boundary Double-Burst Detected: Fixed Window admitted more requests across a rolling window than the configured quota limit!',
    backoffConfigTitle: 'Exponential Backoff & Jitter Parameters',
    backoffConfigEyebrow: 'Seeded Mulberry32 PRNG — 100% deterministic & hydration-safe',
    baseDelayLabel: 'Base Delay (ms)',
    multiplierLabel: 'Backoff Multiplier',
    maxCapLabel: 'Max Cap (ms)',
    maxRetriesLabel: 'Max Retries',
    clientsLabel: 'Concurrent Clients',
    jitterLabel: 'Jitter Strategy',
    rerollSeed: 'Re-roll Seed',
    seedLabel: 'PRNG Seed',
    jitterNames: {
      none: 'None (Pure Exponential)',
      full: 'AWS Full Jitter',
      equal: 'Equal Jitter',
      decorrelated: 'Decorrelated Jitter',
    },
    jitterFormulas: {
      none: 'min(cap, base × mult^attempt)',
      full: 'random(0, min(cap, base × mult^attempt))',
      equal: 'temp/2 + random(0, temp/2)',
      decorrelated: 'min(cap, random(base, prev × 3))',
    },
    statPeakStorm: 'Peak Bucket Collisions',
    statMeanWait: 'Mean Total Wait',
    statP95Wait: 'P95 Completion',
    statTotalCalls: 'Total Retry Calls',
    scatterTitle: 'Concurrent Retry Wave Scatter & Collision Density',
    scatterEyebrow: 'Watch vertical synchronized storms dissolve into smooth traffic with jitter',
    scatterYAxis: 'Client #1 → #N',
    scatterDensityLabel: 'Collision Density (hits / time bucket)',
    jitterCompareTitle: '4-Strategy Jitter Effectiveness (Same Seed)',
    colStrategy: 'Strategy',
    colPeakHits: 'Peak Collision Hits',
    colMeanTotal: 'Mean Total Wait',
    colP95Total: 'P95 Total Wait',
    scheduleTitle: 'Per-Attempt Backoff Schedule (Client #1 + Fleet Mean)',
    scheduleEyebrow: 'Theoretical bounds vs sampled delays across retry attempts',
    colAttempt: 'Attempt',
    colMinTheory: 'Theoretical Min',
    colMaxTheory: 'Theoretical Max',
    colSampleDelay: 'Sampled Delay (#1)',
    colMeanDelay: 'Fleet Mean Delay',
    colCumulative: 'Cumulative (#1)',
    codegenTitle: 'Synced Production Snippets',
    codegenEyebrow: 'Live-bound to your current Rate Limiter & Backoff settings',
    snippetIetf: 'IETF HTTP Headers',
    snippetNginx: 'Nginx limit_req',
    snippetRedis: 'Redis Lua Bucket',
    snippetTs: 'TypeScript Fetch Retry',
    simulate429Toggle: 'Simulate 429 Throttled Response',
    parserTitle: 'Live IETF & Legacy RateLimit Header Parser',
    parserEyebrow: 'Paste raw HTTP response headers to decode policies, quotas & backoff hints',
    parserInputLabel: 'Raw HTTP Headers',
    syncFromLab: 'Sync from Lab',
    presetIetfOk: 'IETF 200 OK',
    preset429: '429 + Retry-After',
    presetLegacy: 'Legacy X-RateLimit',
    parserEmpty: 'Paste HTTP response headers above to inspect them.',
    stdIetf: 'IETF Draft',
    stdLegacy: 'Legacy De-Facto',
    stdStandard: 'RFC 9110',
    stdUnknown: 'Header',
    explainQuota: (q, w, policy) =>
      `Policy "${policy}": allows up to ${q} requests per ${w}s window.`,
    explainRemaining: (r, t, policy) =>
      `Policy "${policy}": ${r} requests remaining; quota resets in ${t}s.`,
    explainRetryAfterSec: (s) =>
      `Server explicitly requests backing off for at least ${s} seconds before retrying.`,
    explainRetryAfterDate: (d) =>
      `Server requests waiting until HTTP-date: ${d}.`,
    explainXLimit: (v) => `Maximum quota ceiling per window is ${v} requests.`,
    explainXRemaining: (v, zero) =>
      zero
        ? `Quota exhausted (0 remaining) — subsequent requests will receive HTTP 429.`
        : `${v} requests still available in the current window.`,
    explainXReset: (v) => `Window reset timestamp or delta-seconds: ${v}.`,
    explainStatus429: 'HTTP 429 Too Many Requests — client must obey Retry-After / exponential backoff.',
    explainStatus200: 'HTTP 200 OK — request accepted within rate-limit quota.',
    explainStatus2xx: (code) => `HTTP ${code} — request succeeded within rate-limit quota.`,
    explainStatus503: 'HTTP 503 Service Unavailable — server overloaded or in maintenance; obey Retry-After and exponential backoff.',
    explainStatus5xx: (code) => `HTTP ${code} Server Error — upstream failure; retry cautiously with exponential backoff.`,
    explainStatus4xx: (code) => `HTTP ${code} Client Error — request rejected (not a 429 rate-limit response); avoid blind retries.`,
    explainStatusOther: (code) => `HTTP ${code} — informational or redirect status response.`,
    explainUnrecognized: 'General HTTP header (no rate-limit directive detected).',
    reqUnit: 'req',
    rpsUnit: 'req/s',
    hitsUnit: 'hits',
    activeTag: 'ACTIVE',
    burstBadge: 'Burst',
    backoffBadge: 'Backoff',
    maxPrefix: 'max',
  },
  'zh-CN': {
    tabLimiter: '1. 限流算法仿真',
    tabBackoff: '2. 指数退避与抖动实验室',
    tabCodegen: '3. 生产配置与 IETF 响应头',
    limiterConfigTitle: '流量波形与配额参数',
    limiterConfigEyebrow: '1 秒粒度确定性限流仿真引擎',
    activeAlgorithm: '主视窗聚焦算法',
    algoNames: {
      'token-bucket': '令牌桶 (Token Bucket)',
      'leaky-bucket': '漏桶 / GCRA (Leaky Bucket)',
      'fixed-window': '固定窗口计数器 (Fixed Window)',
      'sliding-window': '滑动窗口计数器 (Sliding Window)',
    },
    algoShortDesc: {
      'token-bucket': '按 Limit/Window 恒定速率补充令牌，允许瞬时消耗至多 Burst 容量应对突发。',
      'leaky-bucket': '允许进入至多 Burst 容量的缓冲队列，但严格按 Limit/Window 恒定速率向下游平滑放行。',
      'fixed-window': '在每个窗口整点瞬间清零计数，存在经典的临界边界 2× 双倍突发击穿漏洞。',
      'sliding-window': '按时间比例加权上一窗口与当前窗口计数，平滑限制跨边界瞬时突发流量。',
    },
    trafficProfileLabel: '流量场景预设',
    profileNames: {
      'boundary-attack': '窗口边界双倍突发',
      'flash-burst': '秒杀 5× 瞬时洪峰',
      'thundering-herd': '定时任务惊群效应',
      steady: '平稳 API 流量',
    },
    profileDesc: {
      'boundary-attack': '在每个窗口结束前 1 秒与新窗口第 1 秒连续打满配额，直观复现固定窗口 2× 穿透。',
      'flash-burst': '低基线流量中突然出现 5× 抢购洪峰与 3× 二次余震，测试各算法的突发吸收能力。',
      'thundering-herd': '模拟整点 Cron 任务同步唤醒，每隔固定周期同时向接口发起高并发冲击。',
      steady: '围绕额定持续速率轻微波动的常规线上请求波形。',
    },
    limitLabel: '窗口配额 Limit',
    limitHint: '请求数 / 窗口',
    windowLabel: '统计窗口 Window',
    windowHint: '秒',
    burstLabel: '突发 / 队列容量 Burst',
    burstHint: '令牌 / 队列槽位',
    durationLabel: '仿真总时长',
    durationHint: '10–60 秒',
    statAllowed: '放行请求 (200 OK)',
    statRejected: '限流拒绝 (429)',
    statRejectionRate: '拒绝率',
    statPeak1s: '峰值 1 秒上游吞吐',
    statSustainedRate: '额定持续速率',
    timelineTitle: '交互式请求时间线与剩余配额曲线',
    timelineEyebrow: '200 放行 / 429 限流堆叠柱状图 + 实时剩余配额折线',
    legendAllowed: '放行 (200)',
    legendRejected: '限流 (429)',
    legendQuota: '剩余配额 / 令牌',
    legendBoundary: '窗口重置边界',
    clickBarHint: '点击任意时间柱查看该秒精确明细',
    inspectorSec: '时刻',
    inspectorIncoming: '到达请求',
    inspectorAllowed: '200 放行',
    inspectorRejected: '429 拒绝',
    inspectorQuota: '秒末余量',
    inspectorWindow: '所属窗口',
    leakyDrainNote: '漏桶会将突发请求缓存在队列中，上游实际承受的峰值速率被严格削平至额定流速。',
    compareTitle: '四大限流算法同源流量横向对比',
    compareEyebrow: '完全相同的请求序列并行评测，一眼看清差异',
    colAlgo: '限流算法',
    colAllowed: '放行 (200)',
    colRejected: '拒绝 (429)',
    colRejectionPct: '拒绝率',
    colPeak1s: '峰值 1s 上游吞吐',
    colRollingPeak: '滚动窗口峰值放行',
    colSafety: '边界突发安全性',
    safetyLabels: {
      vulnerable: '存在 2× 击穿风险',
      'burst-capped': '受控突发上限',
      safe: '安全（平滑限流）',
    },
    boundaryWarningBanner:
      '检测到窗口边界双倍击穿：固定窗口算法在跨界滚动窗口内放行了远超额定配额的请求数！',
    backoffConfigTitle: '指数退避与抖动策略配置',
    backoffConfigEyebrow: 'Mulberry32 确定性随机种子 — SSR 零水合偏差且支持一键重抽',
    baseDelayLabel: '基础延迟 Base (ms)',
    multiplierLabel: '退避倍率 Multiplier',
    maxCapLabel: '最大封顶 Cap (ms)',
    maxRetriesLabel: '最大重试次数',
    clientsLabel: '并发客户端数',
    jitterLabel: '抖动策略 Jitter',
    rerollSeed: '更换随机种子',
    seedLabel: '当前种子',
    jitterNames: {
      none: '无抖动 (Pure Exponential)',
      full: 'AWS Full Jitter (全抖动)',
      equal: 'Equal Jitter (半随机抖动)',
      decorrelated: 'Decorrelated Jitter (去相关抖动)',
    },
    jitterFormulas: {
      none: 'min(cap, base × mult^attempt)',
      full: 'random(0, min(cap, base × mult^attempt))',
      equal: 'temp/2 + random(0, temp/2)',
      decorrelated: 'min(cap, random(base, prev × 3))',
    },
    statPeakStorm: '单桶峰值碰撞',
    statMeanWait: '平均总等待耗时',
    statP95Wait: 'P95 完成耗时',
    statTotalCalls: '总重试调用数',
    scatterTitle: '并发客户端重试时间散点图与碰撞密度直方图',
    scatterEyebrow: '直观对比无抖动的“垂直齐射惊群”与 Full / Decorrelated Jitter 的均匀散列',
    scatterYAxis: '客户端 #1 → #N',
    scatterDensityLabel: '同时间片重试碰撞密度（次/时间桶）',
    jitterCompareTitle: '四种抖动策略同种子量化对比',
    colStrategy: '抖动策略',
    colPeakHits: '峰值碰撞次数',
    colMeanTotal: '平均总耗时',
    colP95Total: 'P95 总耗时',
    scheduleTitle: '逐次重试退避时间表（客户端 #1 与全集群均值）',
    scheduleEyebrow: '展示每次重试的理论区间、抽样延迟与累计耗时',
    colAttempt: '重试次序',
    colMinTheory: '理论下界',
    colMaxTheory: '理论上界',
    colSampleDelay: '客户端 #1 抽样',
    colMeanDelay: '全集群均值',
    colCumulative: '累计耗时 (#1)',
    codegenTitle: '生产级配置与代码生成器',
    codegenEyebrow: '实时同步限流仿真与退避实验参数，复制即可上线',
    snippetIetf: 'IETF HTTP 响应头',
    snippetNginx: 'Nginx limit_req',
    snippetRedis: 'Redis Lua 令牌桶',
    snippetTs: 'TypeScript 重试封装',
    simulate429Toggle: '切换模拟 429 限流响应头',
    parserTitle: 'IETF 与传统 RateLimit 响应头实时解析器',
    parserEyebrow: '粘贴任意 HTTP 响应头，自动拆解配额策略、剩余次数与退避建议',
    parserInputLabel: '原始 HTTP 响应头',
    syncFromLab: '同步当前参数',
    presetIetfOk: 'IETF 200 示例',
    preset429: '429 + Retry-After',
    presetLegacy: '传统 X-RateLimit',
    parserEmpty: '请在上方粘贴 HTTP 响应头以查看逐行解析。',
    stdIetf: 'IETF 草案标准',
    stdLegacy: '传统通用头',
    stdStandard: 'RFC 9110 标准',
    stdUnknown: '普通响应头',
    explainQuota: (q, w, policy) => `策略「${policy}」：每个 ${w} 秒窗口最多允许 ${q} 次请求。`,
    explainRemaining: (r, t, policy) =>
      `策略「${policy}」：当前剩余 ${r} 次配额，将在 ${t} 秒后重置。`,
    explainRetryAfterSec: (s) => `服务端明确要求客户端至少等待 ${s} 秒后再重试。`,
    explainRetryAfterDate: (d) => `服务端要求等待至指定 HTTP 时间后再发起重试：${d}。`,
    explainXLimit: (v) => `当前统计窗口配额上限为 ${v} 次请求。`,
    explainXRemaining: (v, zero) =>
      zero ? '当前窗口配额已耗尽（剩余 0），后续请求将触发 HTTP 429。' : `当前窗口内仍剩余 ${v} 次可用配额。`,
    explainXReset: (v) => `配额重置时间戳或倒计时秒数：${v}。`,
    explainStatus429: 'HTTP 429 Too Many Requests — 已触发限流，请严格遵守 Retry-After 与指数退避。',
    explainStatus200: 'HTTP 200 OK — 请求在限流配额范围内正常放行。',
    explainStatus2xx: (code) => `HTTP ${code} — 请求在限流配额范围内成功处理。`,
    explainStatus503: 'HTTP 503 Service Unavailable — 服务端暂时不可用或过载，请遵守 Retry-After 并采用指数退避重试。',
    explainStatus5xx: (code) => `HTTP ${code} 服务端错误 — 上游处理失败，请结合指数退避谨慎重试。`,
    explainStatus4xx: (code) => `HTTP ${code} 客户端错误 — 请求被拒绝（非 429 限流响应），请勿盲目重试。`,
    explainStatusOther: (code) => `HTTP ${code} — 信息或重定向类 HTTP 状态响应。`,
    explainUnrecognized: '常规 HTTP 响应头（未包含限流语义字段）。',
    reqUnit: '次',
    rpsUnit: 'req/s',
    hitsUnit: '次碰撞',
    activeTag: '当前',
    burstBadge: '突发容量',
    backoffBadge: '退避参数',
    maxPrefix: '最大',
  },
  ja: {
    tabLimiter: '1. レート制限シミュレーター',
    tabBackoff: '2. バックオフ＆ジッター実験',
    tabCodegen: '3. 本番設定＆IETF ヘッダー',
    limiterConfigTitle: 'トラフィック＆クォータ設定',
    limiterConfigEyebrow: '1秒刻みの決定論的レート制限シミュレーター',
    activeAlgorithm: '詳細表示アルゴリズム',
    algoNames: {
      'token-bucket': 'トークンバケット (Token Bucket)',
      'leaky-bucket': 'リーキーバケット / GCRA',
      'fixed-window': '固定ウィンドウ (Fixed Window)',
      'sliding-window': 'スライディングウィンドウ',
    },
    algoShortDesc: {
      'token-bucket': 'Limit/Window でトークンを補充し、Burst 容量までのバーストを即座に許容します。',
      'leaky-bucket': 'Burst 分をキューで吸収しつつ、アップストリームへは一定レート Limit/Window で平滑出力します。',
      'fixed-window': 'ウィンドウ境界でカウンタを一括リセットするため、境界2倍バースト攻撃に脆弱です。',
      'sliding-window': '前ウィンドウと現ウィンドウを重み付け合算し、境界バーストを滑らかに抑制します。',
    },
    trafficProfileLabel: 'トラフィック波形プリセット',
    profileNames: {
      'boundary-attack': '境界ダブルバースト攻撃',
      'flash-burst': 'フラッシュセール 5× スパイク',
      'thundering-herd': 'Cron 一斉集中 (Thundering Herd)',
      steady: '定常 API トラフィック',
    },
    profileDesc: {
      'boundary-attack': '各ウィンドウの最終1秒と次の開始1秒にクォータ上限を連射し、固定ウィンドウの弱点を再現します。',
      'flash-burst': '穏やかな定常負荷の途中で 5× の急激なバーストと 3× の余波を発生させます。',
      'thundering-herd': '定期バッチが一斉起動するスパイク波形を一定間隔で再現します。',
      steady: '設定した持続レート付近で緩やかに変動する通常トラフィックです。',
    },
    limitLabel: 'クォータ上限 Limit',
    limitHint: 'req / window',
    windowLabel: 'ウィンドウ幅 Window',
    windowHint: '秒',
    burstLabel: 'バースト / キュー容量',
    burstHint: 'トークン / スロット',
    durationLabel: 'シミュレーション時間',
    durationHint: '10–60秒',
    statAllowed: '許可 (200 OK)',
    statRejected: '拒否 (429)',
    statRejectionRate: '拒否率',
    statPeak1s: 'ピーク1秒出力',
    statSustainedRate: '定常許容レート',
    timelineTitle: 'インタラクティブ時系列＆残クォータ推移',
    timelineEyebrow: '200 許可 / 429 拒否の積み上げ棒グラフと残容量曲線',
    legendAllowed: '許可 (200)',
    legendRejected: '拒否 (429)',
    legendQuota: '残クォータ',
    legendBoundary: 'ウィンドウ境界',
    clickBarHint: '任意の棒をクリックすると該当秒の詳細を表示',
    inspectorSec: '時刻',
    inspectorIncoming: '到着数',
    inspectorAllowed: '200 許可',
    inspectorRejected: '429 拒否',
    inspectorQuota: '秒末残量',
    inspectorWindow: 'ウィンドウ #',
    leakyDrainNote: 'Leaky Bucket はバーストをキューで吸収し、アップストリームへのピーク出力を一定レートへ平滑化します。',
    compareTitle: '4アルゴリズム同一トレース並列比較',
    compareEyebrow: '同じリクエスト列に対する各方式の挙動を一括評価',
    colAlgo: 'アルゴリズム',
    colAllowed: '許可 (200)',
    colRejected: '拒否 (429)',
    colRejectionPct: '拒否率',
    colPeak1s: 'ピーク1秒出力',
    colRollingPeak: '移動窓ピーク許可',
    colSafety: '境界バースト耐性',
    safetyLabels: {
      vulnerable: '脆弱 (2× 超過リスク)',
      'burst-capped': 'バースト上限管理',
      safe: '安全 (平滑制御)',
    },
    boundaryWarningBanner:
      '境界ダブルバースト検出：Fixed Window が移動ウィンドウ内で設定上限を大きく超えるリクエストを通過させました。',
    backoffConfigTitle: '指数バックオフ＆ジッター設定',
    backoffConfigEyebrow: 'シード固定 Mulberry32 PRNG — SSR 安全・再現可能',
    baseDelayLabel: '基本遅延 Base (ms)',
    multiplierLabel: '倍率 Multiplier',
    maxCapLabel: '最大上限 Cap (ms)',
    maxRetriesLabel: '最大リトライ回数',
    clientsLabel: '同時クライアント数',
    jitterLabel: 'ジッター戦略',
    rerollSeed: 'シード再生成',
    seedLabel: 'シード値',
    jitterNames: {
      none: 'なし (Pure Exponential)',
      full: 'AWS Full Jitter',
      equal: 'Equal Jitter',
      decorrelated: 'Decorrelated Jitter',
    },
    jitterFormulas: {
      none: 'min(cap, base × mult^attempt)',
      full: 'random(0, min(cap, base × mult^attempt))',
      equal: 'temp/2 + random(0, temp/2)',
      decorrelated: 'min(cap, random(base, prev × 3))',
    },
    statPeakStorm: 'ピーク同時衝突',
    statMeanWait: '平均総待機時間',
    statP95Wait: 'P95 完了時間',
    statTotalCalls: '総リトライ回数',
    scatterTitle: '同時クライアント・リトライ散布図＆衝突密度',
    scatterEyebrow: 'ジッターなしの一斉集中スパイクが分散される様子を可視化',
    scatterYAxis: 'クライアント #1 → #N',
    scatterDensityLabel: '衝突密度（時間バケットあたり同時ヒット数）',
    jitterCompareTitle: '4種ジッター戦略の同一シード比較',
    colStrategy: 'ジッター戦略',
    colPeakHits: 'ピーク衝突数',
    colMeanTotal: '平均総待機',
    colP95Total: 'P95 総待機',
    scheduleTitle: '試行回数別バックオフ表（クライアント #1 ＆ 全体平均）',
    scheduleEyebrow: '各リトライの理論範囲・サンプル遅延・累積経過時間',
    colAttempt: '試行',
    colMinTheory: '理論最小',
    colMaxTheory: '理論最大',
    colSampleDelay: 'サンプル遅延 (#1)',
    colMeanDelay: '全体平均遅延',
    colCumulative: '累積時間 (#1)',
    codegenTitle: '本番設定＆コードスニペット生成',
    codegenEyebrow: '現在のレート制限・バックオフ設定とリアルタイム同期',
    snippetIetf: 'IETF HTTP ヘッダー',
    snippetNginx: 'Nginx limit_req',
    snippetRedis: 'Redis Lua バケット',
    snippetTs: 'TypeScript Retry',
    simulate429Toggle: '429 レート制限レスポンスをシミュレート',
    parserTitle: 'IETF / レガシー RateLimit ヘッダー解析ツール',
    parserEyebrow: 'HTTP レスポンスヘッダーを貼り付けてクォータ・残数・待機秒数を自動解読',
    parserInputLabel: 'HTTP レスポンスヘッダー入力',
    syncFromLab: '設定から同期',
    presetIetfOk: 'IETF 200 OK',
    preset429: '429 + Retry-After',
    presetLegacy: 'レガシー X-RateLimit',
    parserEmpty: '上に HTTP レスポンスヘッダーを入力すると解析結果が表示されます。',
    stdIetf: 'IETF ドラフト',
    stdLegacy: 'レガシー慣例',
    stdStandard: 'RFC 9110',
    stdUnknown: '一般ヘッダー',
    explainQuota: (q, w, policy) =>
      `ポリシー「${policy}」：${w}秒ウィンドウあたり最大 ${q} リクエストを許可。`,
    explainRemaining: (r, t, policy) =>
      `ポリシー「${policy}」：残り ${r} リクエスト（${t}秒後にリセット）。`,
    explainRetryAfterSec: (s) =>
      `サーバーは再試行まで最低 ${s} 秒の待機を指示しています。`,
    explainRetryAfterDate: (d) =>
      `サーバーは次の HTTP 日時まで待機するよう指示しています：${d}`,
    explainXLimit: (v) => `ウィンドウあたりの最大クォータ上限は ${v} リクエストです。`,
    explainXRemaining: (v, zero) =>
      zero
        ? '残クォータが 0 です。以降のアクセスは HTTP 429 で拒否されます。'
        : `現在のウィンドウで残り ${v} リクエスト利用可能です。`,
    explainXReset: (v) => `ウィンドウリセット時刻（UNIX 秒または残り秒数）：${v}`,
    explainStatus429: 'HTTP 429 Too Many Requests — Retry-After と指数バックオフに従ってください。',
    explainStatus200: 'HTTP 200 OK — クォータ範囲内で正常に処理されました。',
    explainStatus2xx: (code) => `HTTP ${code} — クォータ範囲内で正常に処理されました。`,
    explainStatus503: 'HTTP 503 Service Unavailable — サーバー過負荷またはメンテナンス中です。Retry-After と指数バックオフに従ってください。',
    explainStatus5xx: (code) => `HTTP ${code} サーバーエラー — アップストリーム障害のため、指数バックオフで慎重に再試行してください。`,
    explainStatus4xx: (code) => `HTTP ${code} クライアントエラー — リクエストが拒否されました（429 レート制限ではありません）。無条件の再試行は避けてください。`,
    explainStatusOther: (code) => `HTTP ${code} — 情報またはリダイレクト系の HTTP ステータス応答です。`,
    explainUnrecognized: '一般的な HTTP ヘッダー（レート制限ディレクティブなし）。',
    reqUnit: '件',
    rpsUnit: 'req/s',
    hitsUnit: '件衝突',
    activeTag: '選択中',
    burstBadge: 'バースト',
    backoffBadge: 'バックオフ',
    maxPrefix: '最大',
  },
}

function parseRateLimitHeaders(raw: string, c: Copy): ParsedHeaderItem[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  const items: ParsedHeaderItem[] = []

  for (const line of lines) {
    if (/^HTTP\/\d/i.test(line)) {
      const statusMatch = line.match(/^HTTP\/\S+\s+(\d{3})\b/i)
      const statusCode = statusMatch ? Number(statusMatch[1]) : null
      let tone: ParsedHeaderItem['tone'] = 'neutral'
      let detail: string

      if (statusCode === 429) {
        tone = 'danger'
        detail = c.explainStatus429
      } else if (statusCode === 503) {
        tone = 'danger'
        detail = c.explainStatus503
      } else if (statusCode !== null && statusCode >= 500 && statusCode <= 599) {
        tone = 'danger'
        detail = c.explainStatus5xx(statusCode)
      } else if (statusCode !== null && statusCode >= 400 && statusCode <= 499) {
        tone = 'danger'
        detail = c.explainStatus4xx(statusCode)
      } else if (statusCode !== null && statusCode >= 200 && statusCode <= 299) {
        tone = 'success'
        detail = statusCode === 200 ? c.explainStatus200 : c.explainStatus2xx(statusCode)
      } else if (statusCode !== null) {
        tone = 'accent'
        detail = c.explainStatusOther(statusCode)
      } else {
        tone = 'neutral'
        detail = c.explainUnrecognized
      }

      items.push({
        name: 'Status',
        rawValue: line,
        standard: 'standard',
        tone,
        details: [detail],
      })
      continue
    }

    const colonIdx = line.indexOf(':')
    if (colonIdx === -1) continue
    const name = line.slice(0, colonIdx).trim()
    const value = line.slice(colonIdx + 1).trim()
    const lower = name.toLowerCase()

    if (lower === 'ratelimit-policy') {
      const segments = value.split(',').map((s) => s.trim()).filter(Boolean)
      const details: string[] = []
      for (const seg of segments) {
        const policyMatch = seg.match(/^"([^"]+)"/)
        const qMatch = seg.match(/(?:^|;)\s*q=(\d+)/i)
        const wMatch = seg.match(/(?:^|;)\s*w=(\d+)/i)
        const policy = policyMatch?.[1] ?? 'default'
        if (qMatch && wMatch) {
          details.push(c.explainQuota(qMatch[1], wMatch[1], policy))
        } else {
          const bareNum = seg.match(/^(\d+)/)
          if (bareNum && wMatch) {
            details.push(c.explainQuota(bareNum[1], wMatch[1], policy))
          }
        }
      }
      items.push({
        name,
        rawValue: value,
        standard: 'ietf',
        tone: 'accent',
        details: details.length > 0 ? details : [value],
      })
    } else if (lower === 'ratelimit') {
      const segments = value.split(',').map((s) => s.trim()).filter(Boolean)
      const details: string[] = []
      let zeroRemaining = false
      for (const seg of segments) {
        const policyMatch = seg.match(/^"([^"]+)"/)
        const rMatch = seg.match(/(?:^|;)\s*r=(\d+)/i)
        const tMatch = seg.match(/(?:^|;)\s*t=(\d+)/i)
        const policy = policyMatch?.[1] ?? 'default'
        if (rMatch) {
          if (Number(rMatch[1]) === 0) zeroRemaining = true
          details.push(c.explainRemaining(rMatch[1], tMatch?.[1] ?? '?', policy))
        }
      }
      items.push({
        name,
        rawValue: value,
        standard: 'ietf',
        tone: zeroRemaining ? 'danger' : 'success',
        details: details.length > 0 ? details : [value],
      })
    } else if (lower === 'retry-after') {
      const numeric = /^\d+$/.test(value)
      items.push({
        name,
        rawValue: value,
        standard: 'standard',
        tone: 'danger',
        details: [numeric ? c.explainRetryAfterSec(value) : c.explainRetryAfterDate(value)],
      })
    } else if (lower === 'x-ratelimit-limit' || lower === 'ratelimit-limit') {
      items.push({
        name,
        rawValue: value,
        standard: lower.startsWith('x-') ? 'legacy' : 'ietf',
        tone: 'accent',
        details: [c.explainXLimit(value)],
      })
    } else if (lower === 'x-ratelimit-remaining' || lower === 'ratelimit-remaining') {
      const isZero = Number(value) === 0
      items.push({
        name,
        rawValue: value,
        standard: lower.startsWith('x-') ? 'legacy' : 'ietf',
        tone: isZero ? 'danger' : 'success',
        details: [c.explainXRemaining(value, isZero)],
      })
    } else if (lower === 'x-ratelimit-reset' || lower === 'ratelimit-reset') {
      items.push({
        name,
        rawValue: value,
        standard: lower.startsWith('x-') ? 'legacy' : 'ietf',
        tone: 'neutral',
        details: [c.explainXReset(value)],
      })
    } else {
      items.push({
        name,
        rawValue: value,
        standard: 'unknown',
        tone: 'neutral',
        details: [c.explainUnrecognized],
      })
    }
  }

  return items
}

export function RateLimitBackoffLabTool() {
  const c = useLocalizedCopy(COPY)

  // Active lab tab
  const [activeTab, setActiveTab] = useState<LabTab>('limiter')

  // Tab 1: Rate Limiter state
  const [focusAlgo, setFocusAlgo] = useState<AlgorithmId>('fixed-window')
  const [profile, setProfile] = useState<TrafficProfile>('boundary-attack')
  const [limit, setLimit] = useState(10)
  const [windowSec, setWindowSec] = useState(10)
  const [burstCapacity, setBurstCapacity] = useState(15)
  const [durationSec, setDurationSec] = useState(30)
  const [selectedSec, setSelectedSec] = useState<number | null>(10)

  // Tab 2: Backoff & Jitter state
  const [baseDelayMs, setBaseDelayMs] = useState(200)
  const [multiplier, setMultiplier] = useState(2.0)
  const [maxCapMs, setMaxCapMs] = useState(15000)
  const [maxRetries, setMaxRetries] = useState(6)
  const [concurrentClients, setConcurrentClients] = useState(24)
  const [jitterStrategy, setJitterStrategy] = useState<JitterStrategy>('full')
  const [seed, setSeed] = useState(42019)

  // Tab 3: Codegen & IETF Header parser state
  const [snippetTab, setSnippetTab] = useState<SnippetTab>('ietf')
  const [simulate429, setSimulate429] = useState(true)
  const [rawHeadersInput, setRawHeadersInput] = useState('')

  // Clamped safe parameters
  const safeLimit = clampInt(limit, 1, 200, 10)
  const safeWindow = clampInt(windowSec, 2, 30, 10)
  const safeBurst = clampInt(burstCapacity, 1, 300, 15)
  const safeDuration = clampInt(durationSec, 10, 60, 30)

  const safeBaseDelay = clampInt(baseDelayMs, 25, 5000, 200)
  const safeMultiplier = clampFloat(multiplier, 1.5, 3.0, 2.0)
  const safeMaxCap = clampInt(maxCapMs, 500, 120000, 15000)
  const safeRetries = clampInt(maxRetries, 1, 10, 6)
  const safeClients = clampInt(concurrentClients, 5, 50, 24)

  // Tab 1 simulations
  const trafficTrace = useMemo(
    () => generateTrafficTrace(profile, safeLimit, safeWindow, safeDuration),
    [profile, safeLimit, safeWindow, safeDuration],
  )

  const allAlgoResults = useMemo(() => {
    const map = {} as Record<AlgorithmId, AlgorithmResult>
    for (const algo of ALGORITHMS) {
      map[algo] = simulateAlgorithm(algo, trafficTrace, safeLimit, safeWindow, safeBurst)
    }
    return map
  }, [trafficTrace, safeLimit, safeWindow, safeBurst])

  const activeResult = allAlgoResults[focusAlgo]
  const inspectedBucket =
    selectedSec !== null && selectedSec < activeResult.buckets.length
      ? activeResult.buckets[selectedSec]
      : activeResult.buckets[Math.min(safeWindow, activeResult.buckets.length - 1)]

  const fixedWindowOvershoot =
    allAlgoResults['fixed-window'].peakRollingWindowAllowed > safeLimit

  // Tab 2 simulations
  const allBackoffResults = useMemo(() => {
    const map = {} as Record<JitterStrategy, BackoffSimulation>
    for (const s of JITTER_STRATEGIES) {
      map[s] = simulateBackoff(
        safeBaseDelay,
        safeMultiplier,
        safeMaxCap,
        safeRetries,
        safeClients,
        s,
        seed,
      )
    }
    return map
  }, [safeBaseDelay, safeMultiplier, safeMaxCap, safeRetries, safeClients, seed])

  const activeBackoff = allBackoffResults[jitterStrategy]

  // Tab 3 generated snippets & header parser
  const ietfSnippet = useMemo(
    () => buildIetfHeaders(safeLimit, safeWindow, safeBurst, simulate429),
    [safeLimit, safeWindow, safeBurst, simulate429],
  )
  const nginxSnippet = useMemo(
    () => buildNginxConfig(safeLimit, safeWindow, safeBurst, focusAlgo),
    [safeLimit, safeWindow, safeBurst, focusAlgo],
  )
  const redisSnippet = useMemo(
    () => buildRedisLuaScript(safeLimit, safeWindow, safeBurst),
    [safeLimit, safeWindow, safeBurst],
  )
  const tsSnippet = useMemo(
    () =>
      buildTypeScriptRetrySnippet(
        safeBaseDelay,
        safeMultiplier,
        safeMaxCap,
        safeRetries,
        jitterStrategy,
      ),
    [safeBaseDelay, safeMultiplier, safeMaxCap, safeRetries, jitterStrategy],
  )

  const parsedHeaders = useMemo(
    () => parseRateLimitHeaders(rawHeadersInput, c),
    [rawHeadersInput, c],
  )

  // SVG Timeline geometry (Tab 1)
  const chartW = 760
  const chartH = 264
  const padL = 44
  const padR = 46
  const padT = 22
  const padB = 34
  const plotW = chartW - padL - padR
  const plotH = chartH - padT - padB

  const maxReqY = Math.max(
    safeLimit,
    ...activeResult.buckets.map((b) => b.incoming),
    1,
  )
  const maxQuotaY = Math.max(activeResult.buckets[0]?.quotaCap ?? safeLimit, safeLimit, 1)
  const barStep = plotW / Math.max(1, activeResult.buckets.length)
  const barW = Math.max(4, barStep * 0.72)

  const quotaPoints = activeResult.buckets
    .map((b, i) => {
      const cx = padL + i * barStep + barStep / 2
      const cy = padT + plotH - (b.remainingQuota / maxQuotaY) * plotH
      return `${cx.toFixed(1)},${cy.toFixed(1)}`
    })
    .join(' ')

  const sustainedRate = safeLimit / safeWindow
  const thresholdY =
    padT + plotH - Math.min(1, sustainedRate / maxReqY) * plotH

  // SVG Backoff Scatter + Density geometry (Tab 2)
  const scW = 760
  const scH = 310
  const scPadL = 48
  const scPadR = 20
  const scPadT = 20
  const scScatterH = 178
  const scGap = 18
  const scDensityH = 62
  const scPlotW = scW - scPadL - scPadR
  const scDensityTop = scPadT + scScatterH + scGap

  const maxDensityHits = Math.max(1, activeBackoff.peakBinHits)

  const attemptColors = [
    'var(--pt-accent-2)',
    'var(--pt-success)',
    'var(--pt-warning)',
    'var(--pt-accent)',
    'var(--pt-danger)',
    'var(--pt-ink)',
  ]

  const currentCodeSnippet =
    snippetTab === 'ietf'
      ? ietfSnippet
      : snippetTab === 'nginx'
        ? nginxSnippet
        : snippetTab === 'redis'
          ? redisSnippet
          : tsSnippet

  return (
    <div className="space-y-4">
      {/* Top Lab Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
        <ToolButton
          variant={activeTab === 'limiter' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setActiveTab('limiter')}
        >
          <Gauge className="h-3.5 w-3.5" />
          <span>{c.tabLimiter}</span>
        </ToolButton>
        <ToolButton
          variant={activeTab === 'backoff' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setActiveTab('backoff')}
        >
          <Waves className="h-3.5 w-3.5" />
          <span>{c.tabBackoff}</span>
        </ToolButton>
        <ToolButton
          variant={activeTab === 'codegen' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setActiveTab('codegen')}
        >
          <Code2 className="h-3.5 w-3.5" />
          <span>{c.tabCodegen}</span>
        </ToolButton>
      </div>

      {/* ==================================================================
          TAB 1: RATE LIMITER ALGORITHM SIMULATOR
         ================================================================== */}
      {activeTab === 'limiter' && (
        <div className="space-y-4">
          <ToolPanel
            title={c.limiterConfigTitle}
            eyebrow={c.limiterConfigEyebrow}
            actions={
              <ToolBadge tone="accent2">
                {sustainedRate.toFixed(2)} {c.rpsUnit}
              </ToolBadge>
            }
          >
            {/* Algorithm focus pills */}
            <div className="mb-3.5">
              <div className="pt-label mb-2">{c.activeAlgorithm}</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {ALGORITHMS.map((algo) => {
                  const isActive = focusAlgo === algo
                  return (
                    <button
                      key={algo}
                      type="button"
                      onClick={() => setFocusAlgo(algo)}
                      className={cn(
                        'cursor-pointer border p-2.5 text-left transition-colors',
                        isActive
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-border)]',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--pt-ink)]">
                          {c.algoNames[algo]}
                        </span>
                        {isActive && <ToolBadge tone="accent">{c.activeTag}</ToolBadge>}
                      </div>
                      <p className="mt-1 text-xs leading-snug text-[var(--pt-ink-muted)]">
                        {c.algoShortDesc[algo]}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Traffic profile selector */}
            <div className="mb-4">
              <div className="pt-label mb-2">{c.trafficProfileLabel}</div>
              <div className="flex flex-wrap gap-2">
                {TRAFFIC_PROFILES.map((p) => (
                  <ToolButton
                    key={p}
                    size="sm"
                    variant={profile === p ? 'primary' : 'ghost'}
                    onClick={() => setProfile(p)}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>{c.profileNames[p]}</span>
                  </ToolButton>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-[var(--pt-ink-muted)]">
                {c.profileDesc[profile]}
              </p>
            </div>

            {/* Numeric inputs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ToolField label={c.limitLabel} hint={c.limitHint}>
                <ToolInput
                  type="number"
                  min={1}
                  max={200}
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={c.windowLabel} hint={c.windowHint}>
                <ToolInput
                  type="number"
                  min={2}
                  max={30}
                  value={windowSec}
                  onChange={(e) => setWindowSec(Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={c.burstLabel} hint={c.burstHint}>
                <ToolInput
                  type="number"
                  min={1}
                  max={300}
                  value={burstCapacity}
                  onChange={(e) => setBurstCapacity(Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={c.durationLabel} hint={c.durationHint}>
                <ToolInput
                  type="number"
                  min={10}
                  max={60}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                />
              </ToolField>
            </div>
          </ToolPanel>

          {/* Summary KPIs for focused algorithm */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <StatTile
              label={c.statAllowed}
              value={activeResult.totalAllowed}
              sub={`/ ${activeResult.totalIncoming} ${c.reqUnit}`}
            />
            <StatTile
              label={c.statRejected}
              value={activeResult.totalRejected}
              sub="HTTP 429"
            />
            <StatTile
              label={c.statRejectionRate}
              value={`${activeResult.rejectionRatePct.toFixed(1)}%`}
              sub={c.algoNames[focusAlgo]}
            />
            <StatTile
              label={c.statPeak1s}
              value={`${activeResult.peak1sThroughput}`}
              sub={c.rpsUnit}
            />
            <StatTile
              label={c.statSustainedRate}
              value={`${sustainedRate.toFixed(2)}`}
              sub={`${safeLimit} / ${safeWindow}s`}
            />
          </div>

          {/* Boundary Double-Burst Alert Banner */}
          {fixedWindowOvershoot && focusAlgo === 'fixed-window' && (
            <div className="flex items-start gap-2.5 border border-[var(--pt-danger)] bg-[var(--pt-diff-del-bg)] px-3.5 py-2.5 text-xs text-[var(--pt-diff-del-ink)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <span className="font-semibold">{c.boundaryWarningBanner}</span>{' '}
                <span className="pt-mono">
                  ({allAlgoResults['fixed-window'].peakRollingWindowAllowed} / {safeLimit} ={' '}
                  {(allAlgoResults['fixed-window'].peakRollingWindowAllowed / safeLimit).toFixed(2)}×)
                </span>
              </div>
            </div>
          )}

          {/* Interactive SVG Timeline Chart */}
          <ToolPanel
            title={c.timelineTitle}
            eyebrow={c.timelineEyebrow}
            actions={
              <span className="text-xs text-[var(--pt-ink-muted)]">
                {c.clickBarHint}
              </span>
            }
          >
            {/* Legend */}
            <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-[var(--pt-ink-soft)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 border border-[var(--pt-border)]"
                  style={{ backgroundColor: 'var(--pt-success)' }}
                />
                {c.legendAllowed}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 border border-[var(--pt-border)]"
                  style={{ backgroundColor: 'var(--pt-danger)' }}
                />
                {c.legendRejected}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-4"
                  style={{ backgroundColor: 'var(--pt-accent-2)' }}
                />
                {c.legendQuota}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-0 border-l border-dashed border-[var(--pt-accent)]" />
                {c.legendBoundary} ({safeWindow}s)
              </span>
            </div>

            <div className="overflow-x-auto border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-2">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-auto w-full min-w-[560px]"
                role="img"
                aria-label={c.timelineTitle}
              >
                <defs>
                  <pattern
                    id="pt-rl-hatch"
                    width="5"
                    height="5"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="5"
                      stroke="var(--pt-surface-elevated)"
                      strokeWidth="1.5"
                      strokeOpacity="0.45"
                    />
                  </pattern>
                </defs>

                {/* Horizontal Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padT + plotH * (1 - frac)
                  const reqTick = Math.round(maxReqY * frac)
                  const quotaTick = Math.round(maxQuotaY * frac)
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke="var(--pt-border-subtle)"
                        strokeWidth="1"
                        strokeDasharray={frac === 0 ? undefined : '2 3'}
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill="var(--pt-ink-muted)"
                        fontSize="10"
                        fontFamily="var(--pt-font-mono)"
                      >
                        {reqTick}
                      </text>
                      <text
                        x={padL + plotW + 6}
                        y={y + 3}
                        textAnchor="start"
                        fill="var(--pt-accent-2)"
                        fontSize="10"
                        fontFamily="var(--pt-font-mono)"
                      >
                        {quotaTick}
                      </text>
                    </g>
                  )
                })}

                {/* Sustained rate reference line */}
                <line
                  x1={padL}
                  y1={thresholdY}
                  x2={padL + plotW}
                  y2={thresholdY}
                  stroke="var(--pt-warning)"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                />

                {/* Window boundary vertical guides */}
                {activeResult.buckets.map((b, i) => {
                  if (i === 0 || i % safeWindow !== 0) return null
                  const bx = padL + i * barStep
                  return (
                    <g key={`wb-${b.sec}`}>
                      <line
                        x1={bx}
                        y1={padT - 4}
                        x2={bx}
                        y2={padT + plotH}
                        stroke="var(--pt-accent)"
                        strokeWidth="1.3"
                        strokeDasharray="4 3"
                      />
                      <text
                        x={bx + 3}
                        y={padT + 8}
                        fill="var(--pt-accent)"
                        fontSize="9"
                        fontFamily="var(--pt-font-mono)"
                      >
                        W{b.windowIndex}
                      </text>
                    </g>
                  )
                })}

                {/* Stacked Bars: Allowed (200) + Rejected (429) */}
                {activeResult.buckets.map((b, i) => {
                  const x = padL + i * barStep + (barStep - barW) / 2
                  const allowedH = (b.allowed / maxReqY) * plotH
                  const rejectedH = (b.rejected / maxReqY) * plotH
                  const yAllowed = padT + plotH - allowedH
                  const yRejected = yAllowed - rejectedH
                  const isSelected = inspectedBucket?.sec === b.sec

                  return (
                    <g
                      key={b.sec}
                      className="cursor-pointer"
                      onClick={() => setSelectedSec(b.sec)}
                    >
                      {/* Transparent hit target */}
                      <rect
                        x={padL + i * barStep}
                        y={padT}
                        width={barStep}
                        height={plotH}
                        fill={isSelected ? 'var(--pt-accent-soft)' : 'transparent'}
                      />
                      {/* Allowed bar */}
                      {b.allowed > 0 && (
                        <rect
                          x={x}
                          y={yAllowed}
                          width={barW}
                          height={Math.max(1, allowedH)}
                          fill="var(--pt-success)"
                          opacity={isSelected ? 1 : 0.86}
                        />
                      )}
                      {/* Rejected 429 bar with E-Ink friendly hatch */}
                      {b.rejected > 0 && (
                        <>
                          <rect
                            x={x}
                            y={yRejected}
                            width={barW}
                            height={Math.max(1, rejectedH)}
                            fill="var(--pt-danger)"
                            opacity={isSelected ? 1 : 0.9}
                          />
                          <rect
                            x={x}
                            y={yRejected}
                            width={barW}
                            height={Math.max(1, rejectedH)}
                            fill="url(#pt-rl-hatch)"
                          />
                        </>
                      )}
                      {/* X axis label every 5s (or 2s for short traces) */}
                      {(i % (safeDuration <= 20 ? 2 : 5) === 0 || i === safeDuration - 1) && (
                        <text
                          x={padL + i * barStep + barStep / 2}
                          y={padT + plotH + 16}
                          textAnchor="middle"
                          fill="var(--pt-ink-muted)"
                          fontSize="10"
                          fontFamily="var(--pt-font-mono)"
                        >
                          {b.sec}s
                        </text>
                      )}
                    </g>
                  )
                })}

                {/* Remaining Quota Curve Overlay */}
                <polyline
                  fill="none"
                  stroke="var(--pt-accent-2)"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  points={quotaPoints}
                />
                {activeResult.buckets.map((b, i) => {
                  const cx = padL + i * barStep + barStep / 2
                  const cy = padT + plotH - (b.remainingQuota / maxQuotaY) * plotH
                  const isSelected = inspectedBucket?.sec === b.sec
                  return (
                    <circle
                      key={`q-${b.sec}`}
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 4.2 : 2.3}
                      fill={isSelected ? 'var(--pt-accent)' : 'var(--pt-accent-2)'}
                      stroke="var(--pt-surface-elevated)"
                      strokeWidth="1"
                      className="cursor-pointer"
                      onClick={() => setSelectedSec(b.sec)}
                    />
                  )
                })}
              </svg>
            </div>

            {/* Selected Second Inspector Strip */}
            {inspectedBucket && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-3 pt-mono">
                  <span>
                    <strong className="text-[var(--pt-ink-muted)]">{c.inspectorSec}:</strong>{' '}
                    t={inspectedBucket.sec}s ({c.inspectorWindow}
                    {inspectedBucket.windowIndex})
                  </span>
                  <span>
                    <strong className="text-[var(--pt-ink-muted)]">{c.inspectorIncoming}:</strong>{' '}
                    {inspectedBucket.incoming}
                  </span>
                  <span style={{ color: 'var(--pt-success)' }}>
                    <strong>{c.inspectorAllowed}:</strong> {inspectedBucket.allowed}
                  </span>
                  <span style={{ color: 'var(--pt-danger)' }}>
                    <strong>{c.inspectorRejected}:</strong> {inspectedBucket.rejected}
                  </span>
                  <span style={{ color: 'var(--pt-accent-2)' }}>
                    <strong>{c.inspectorQuota}:</strong> {inspectedBucket.remainingQuota} /{' '}
                    {inspectedBucket.quotaCap}
                  </span>
                </div>
                {focusAlgo === 'leaky-bucket' && (
                  <span className="text-xs text-[var(--pt-ink-muted)]">
                    {c.leakyDrainNote}
                  </span>
                )}
              </div>
            )}
          </ToolPanel>

          {/* 4-Algorithm Side-by-Side Comparison Table */}
          <ToolPanel title={c.compareTitle} eyebrow={c.compareEyebrow}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--pt-border)] text-xs uppercase tracking-wider text-[var(--pt-ink-muted)]">
                    <th className="py-2 pr-3">{c.colAlgo}</th>
                    <th className="px-2 py-2 text-right">{c.colAllowed}</th>
                    <th className="px-2 py-2 text-right">{c.colRejected}</th>
                    <th className="px-2 py-2 text-right">{c.colRejectionPct}</th>
                    <th className="px-2 py-2 text-right">{c.colPeak1s}</th>
                    <th className="px-2 py-2 text-right">{c.colRollingPeak}</th>
                    <th className="py-2 pl-3">{c.colSafety}</th>
                  </tr>
                </thead>
                <tbody>
                  {ALGORITHMS.map((algo) => {
                    const r = allAlgoResults[algo]
                    const isFocused = focusAlgo === algo
                    const safetyTone =
                      r.boundarySafety === 'vulnerable'
                        ? 'danger'
                        : r.boundarySafety === 'burst-capped'
                          ? 'accent'
                          : 'success'

                    return (
                      <tr
                        key={algo}
                        onClick={() => setFocusAlgo(algo)}
                        className={cn(
                          'cursor-pointer border-b border-[var(--pt-border-subtle)] transition-colors',
                          isFocused
                            ? 'bg-[var(--pt-accent-soft)]'
                            : 'hover:bg-[var(--pt-surface-alt)]',
                        )}
                      >
                        <td className="py-2.5 pr-3 font-semibold text-[var(--pt-ink)]">
                          {c.algoNames[algo]}
                        </td>
                        <td className="pt-mono px-2 py-2.5 text-right font-semibold">
                          {r.totalAllowed}
                        </td>
                        <td
                          className="pt-mono px-2 py-2.5 text-right font-semibold"
                          style={{ color: r.totalRejected > 0 ? 'var(--pt-danger)' : undefined }}
                        >
                          {r.totalRejected}
                        </td>
                        <td className="pt-mono px-2 py-2.5 text-right">
                          {r.rejectionRatePct.toFixed(1)}%
                        </td>
                        <td className="pt-mono px-2 py-2.5 text-right">
                          {r.peak1sThroughput} {c.rpsUnit}
                        </td>
                        <td className="pt-mono px-2 py-2.5 text-right">
                          {r.peakRollingWindowAllowed} / {safeLimit}
                        </td>
                        <td className="py-2.5 pl-3">
                          <ToolBadge tone={safetyTone}>
                            {r.boundarySafety === 'vulnerable' ? (
                              <ShieldAlert className="h-3 w-3" />
                            ) : (
                              <ShieldCheck className="h-3 w-3" />
                            )}
                            <span>{c.safetyLabels[r.boundarySafety]}</span>
                          </ToolBadge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </ToolPanel>
        </div>
      )}

      {/* ==================================================================
          TAB 2: EXPONENTIAL BACKOFF & JITTER STORM LAB
         ================================================================== */}
      {activeTab === 'backoff' && (
        <div className="space-y-4">
          <ToolPanel
            title={c.backoffConfigTitle}
            eyebrow={c.backoffConfigEyebrow}
            actions={
              <div className="flex items-center gap-2">
                <ToolBadge tone="neutral">
                  {c.seedLabel}: {seed}
                </ToolBadge>
                <ToolButton
                  size="sm"
                  variant="secondary"
                  onClick={() => setSeed((prev) => nextDeterministicSeed(prev))}
                >
                  <Dice5 className="h-3.5 w-3.5" />
                  <span>{c.rerollSeed}</span>
                </ToolButton>
              </div>
            }
          >
            {/* Jitter Strategy Cards */}
            <div className="mb-4">
              <div className="pt-label mb-2">{c.jitterLabel}</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {JITTER_STRATEGIES.map((s) => {
                  const isActive = jitterStrategy === s
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setJitterStrategy(s)}
                      className={cn(
                        'cursor-pointer border p-2.5 text-left transition-colors',
                        isActive
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] hover:border-[var(--pt-border)]',
                      )}
                    >
                      <div className="text-xs font-bold text-[var(--pt-ink)]">
                        {c.jitterNames[s]}
                      </div>
                      <div className="pt-mono mt-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {c.jitterFormulas[s]}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Numeric inputs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <ToolField label={c.baseDelayLabel}>
                <ToolInput
                  type="number"
                  min={25}
                  max={5000}
                  step={50}
                  value={baseDelayMs}
                  onChange={(e) => setBaseDelayMs(Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={c.multiplierLabel}>
                <ToolInput
                  type="number"
                  min={1.5}
                  max={3.0}
                  step={0.1}
                  value={multiplier}
                  onChange={(e) => setMultiplier(Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={c.maxCapLabel}>
                <ToolInput
                  type="number"
                  min={500}
                  max={120000}
                  step={500}
                  value={maxCapMs}
                  onChange={(e) => setMaxCapMs(Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={c.maxRetriesLabel}>
                <ToolInput
                  type="number"
                  min={1}
                  max={10}
                  value={maxRetries}
                  onChange={(e) => setMaxRetries(Number(e.target.value))}
                />
              </ToolField>
              <ToolField label={c.clientsLabel}>
                <ToolInput
                  type="number"
                  min={5}
                  max={50}
                  value={concurrentClients}
                  onChange={(e) => setConcurrentClients(Number(e.target.value))}
                />
              </ToolField>
            </div>
          </ToolPanel>

          {/* Backoff Storm KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={c.statPeakStorm}
              value={`${activeBackoff.peakBinHits}`}
              sub={`/ ${safeClients} (${Math.round((activeBackoff.peakBinHits / safeClients) * 100)}%)`}
            />
            <StatTile
              label={c.statMeanWait}
              value={fmtMs(activeBackoff.meanTotalMs)}
              sub={c.jitterNames[jitterStrategy]}
            />
            <StatTile
              label={c.statP95Wait}
              value={fmtMs(activeBackoff.p95TotalMs)}
              sub={`${c.maxPrefix} ${fmtMs(activeBackoff.maxTimestampMs)}`}
            />
            <StatTile
              label={c.statTotalCalls}
              value={activeBackoff.totalRetries}
              sub={`${safeClients} × ${safeRetries}`}
            />
          </div>

          {/* Interactive SVG Retry Wave Scatter + Collision Density Histogram */}
          <ToolPanel
            title={c.scatterTitle}
            eyebrow={c.scatterEyebrow}
            actions={
              <ToolBadge
                tone={
                  activeBackoff.peakBinHits >= safeClients * 0.7
                    ? 'danger'
                    : activeBackoff.peakBinHits >= safeClients * 0.35
                      ? 'accent'
                      : 'success'
                }
              >
                {activeBackoff.peakBinHits} {c.hitsUnit}
              </ToolBadge>
            }
          >
            {/* Attempt Color Legend */}
            <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-[var(--pt-ink-soft)]">
              {Array.from({ length: safeRetries }, (_, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 pt-mono">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: attemptColors[i % attemptColors.length] }}
                  />
                  #{i + 1}
                </span>
              ))}
            </div>

            <div className="overflow-x-auto border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-2">
              <svg
                viewBox={`0 0 ${scW} ${scH}`}
                className="h-auto w-full min-w-[560px]"
                role="img"
                aria-label={c.scatterTitle}
              >
                {/* Vertical time gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const x = scPadL + scPlotW * frac
                  const tMs = activeBackoff.maxTimestampMs * frac
                  return (
                    <g key={frac}>
                      <line
                        x1={x}
                        y1={scPadT}
                        x2={x}
                        y2={scDensityTop + scDensityH}
                        stroke="var(--pt-border-subtle)"
                        strokeDasharray="2 3"
                      />
                      <text
                        x={x}
                        y={scDensityTop + scDensityH + 16}
                        textAnchor={frac === 0 ? 'start' : frac === 1 ? 'end' : 'middle'}
                        fill="var(--pt-ink-muted)"
                        fontSize="10"
                        fontFamily="var(--pt-font-mono)"
                      >
                        {fmtMs(tMs)}
                      </text>
                    </g>
                  )
                })}

                {/* Scatter panel border */}
                <rect
                  x={scPadL}
                  y={scPadT}
                  width={scPlotW}
                  height={scScatterH}
                  fill="none"
                  stroke="var(--pt-border-subtle)"
                />
                <text
                  x={12}
                  y={scPadT + scScatterH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 12 ${scPadT + scScatterH / 2})`}
                  fill="var(--pt-ink-muted)"
                  fontSize="10"
                  fontFamily="var(--pt-font-mono)"
                >
                  {c.scatterYAxis}
                </text>

                {/* Retry event scatter dots */}
                {activeBackoff.events.map((ev, idx) => {
                  const cx =
                    scPadL + (ev.cumulativeMs / Math.max(1, activeBackoff.maxTimestampMs)) * scPlotW
                  const cy =
                    scPadT +
                    8 +
                    (ev.clientIdx / Math.max(1, safeClients - 1)) * (scScatterH - 16)
                  return (
                    <circle
                      key={idx}
                      cx={cx}
                      cy={cy}
                      r={safeClients > 35 ? 2.4 : 3.2}
                      fill={attemptColors[(ev.attempt - 1) % attemptColors.length]}
                      opacity={0.85}
                    />
                  )
                })}

                {/* Collision density histogram header */}
                <text
                  x={scPadL}
                  y={scDensityTop - 5}
                  fill="var(--pt-ink-muted)"
                  fontSize="10"
                  fontFamily="var(--pt-font-mono)"
                >
                  {c.scatterDensityLabel}
                </text>

                <rect
                  x={scPadL}
                  y={scDensityTop}
                  width={scPlotW}
                  height={scDensityH}
                  fill="none"
                  stroke="var(--pt-border-subtle)"
                />

                {/* Density histogram bars */}
                {activeBackoff.densityBins.map((bin, i) => {
                  const bw = scPlotW / activeBackoff.densityBins.length
                  const bh = (bin.hits / maxDensityHits) * (scDensityH - 4)
                  const bx = scPadL + i * bw
                  const by = scDensityTop + scDensityH - bh
                  const isStorm = bin.hits >= safeClients * 0.5
                  return (
                    <rect
                      key={i}
                      x={bx + 0.5}
                      y={by}
                      width={Math.max(1.5, bw - 1)}
                      height={bh}
                      fill={isStorm ? 'var(--pt-danger)' : 'var(--pt-accent-2)'}
                      opacity={0.88}
                    />
                  )
                })}
              </svg>
            </div>
          </ToolPanel>

          {/* 4-Strategy Quick Comparison + Per-Attempt Schedule Table */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolPanel title={c.jitterCompareTitle}>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--pt-border)] text-xs uppercase tracking-wider text-[var(--pt-ink-muted)]">
                      <th className="py-2 pr-2">{c.colStrategy}</th>
                      <th className="px-2 py-2 text-right">{c.colPeakHits}</th>
                      <th className="px-2 py-2 text-right">{c.colMeanTotal}</th>
                      <th className="py-2 pl-2 text-right">{c.colP95Total}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {JITTER_STRATEGIES.map((s) => {
                      const sim = allBackoffResults[s]
                      const isActive = jitterStrategy === s
                      return (
                        <tr
                          key={s}
                          onClick={() => setJitterStrategy(s)}
                          className={cn(
                            'cursor-pointer border-b border-[var(--pt-border-subtle)]',
                            isActive
                              ? 'bg-[var(--pt-accent-soft)]'
                              : 'hover:bg-[var(--pt-surface-alt)]',
                          )}
                        >
                          <td className="py-2 pr-2 font-semibold text-[var(--pt-ink)]">
                            {c.jitterNames[s]}
                          </td>
                          <td className="pt-mono px-2 py-2 text-right">
                            <ToolBadge
                              tone={
                                sim.peakBinHits >= safeClients * 0.7
                                  ? 'danger'
                                  : sim.peakBinHits >= safeClients * 0.35
                                    ? 'accent'
                                    : 'success'
                              }
                            >
                              {sim.peakBinHits}
                            </ToolBadge>
                          </td>
                          <td className="pt-mono px-2 py-2 text-right">
                            {fmtMs(sim.meanTotalMs)}
                          </td>
                          <td className="pt-mono py-2 pl-2 text-right">
                            {fmtMs(sim.p95TotalMs)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </ToolPanel>

            <ToolPanel title={c.scheduleTitle} eyebrow={c.scheduleEyebrow}>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--pt-border)] text-xs uppercase tracking-wider text-[var(--pt-ink-muted)]">
                      <th className="py-2 pr-2">{c.colAttempt}</th>
                      <th className="px-2 py-2 text-right">{c.colMinTheory}</th>
                      <th className="px-2 py-2 text-right">{c.colMaxTheory}</th>
                      <th className="px-2 py-2 text-right">{c.colSampleDelay}</th>
                      <th className="px-2 py-2 text-right">{c.colMeanDelay}</th>
                      <th className="py-2 pl-2 text-right">{c.colCumulative}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeBackoff.attemptRows.map((row) => (
                      <tr
                        key={row.attempt}
                        className="border-b border-[var(--pt-border-subtle)]"
                      >
                        <td className="pt-mono py-2 pr-2 font-bold">#{row.attempt}</td>
                        <td className="pt-mono px-2 py-2 text-right text-[var(--pt-ink-muted)]">
                          {fmtMs(row.minTheoryMs)}
                        </td>
                        <td className="pt-mono px-2 py-2 text-right text-[var(--pt-ink-muted)]">
                          {fmtMs(row.maxTheoryMs)}
                        </td>
                        <td className="pt-mono px-2 py-2 text-right font-semibold">
                          {fmtMs(row.sampleDelayMs)}
                        </td>
                        <td className="pt-mono px-2 py-2 text-right">
                          {fmtMs(row.meanDelayMs)}
                        </td>
                        <td className="pt-mono py-2 pl-2 text-right font-semibold text-[var(--pt-accent-2)]">
                          {fmtMs(row.sampleCumulativeMs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ToolPanel>
          </div>
        </div>
      )}

      {/* ==================================================================
          TAB 3: PRODUCTION CONFIG & IETF HTTP HEADER GENERATOR
         ================================================================== */}
      {activeTab === 'codegen' && (
        <div className="space-y-4">
          <ToolPanel
            title={c.codegenTitle}
            eyebrow={c.codegenEyebrow}
            actions={<CopyButton value={currentCodeSnippet} />}
          >
            {/* Current synced parameter summary */}
            <div className="mb-3.5 flex flex-wrap items-center gap-2">
              <ToolBadge tone="accent2">
                {safeLimit} {c.reqUnit} / {safeWindow}s
              </ToolBadge>
              <ToolBadge tone="neutral">
                {c.burstBadge}: {safeBurst}
              </ToolBadge>
              <ToolBadge tone="neutral">{c.algoNames[focusAlgo]}</ToolBadge>
              <ToolBadge tone="accent">
                {c.backoffBadge}: {safeBaseDelay}ms × {safeMultiplier} ({c.jitterNames[jitterStrategy]})
              </ToolBadge>
            </div>

            {/* Snippet selector buttons */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <ToolButton
                  size="sm"
                  variant={snippetTab === 'ietf' ? 'primary' : 'ghost'}
                  onClick={() => setSnippetTab('ietf')}
                >
                  <Activity className="h-3.5 w-3.5" />
                  <span>{c.snippetIetf}</span>
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant={snippetTab === 'nginx' ? 'primary' : 'ghost'}
                  onClick={() => setSnippetTab('nginx')}
                >
                  <Server className="h-3.5 w-3.5" />
                  <span>{c.snippetNginx}</span>
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant={snippetTab === 'redis' ? 'primary' : 'ghost'}
                  onClick={() => setSnippetTab('redis')}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>{c.snippetRedis}</span>
                </ToolButton>
                <ToolButton
                  size="sm"
                  variant={snippetTab === 'typescript' ? 'primary' : 'ghost'}
                  onClick={() => setSnippetTab('typescript')}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>{c.snippetTs}</span>
                </ToolButton>
              </div>

              {snippetTab === 'ietf' && (
                <ToolToggle
                  checked={simulate429}
                  onChange={setSimulate429}
                  label={c.simulate429Toggle}
                />
              )}
            </div>

            <CodeOutput value={currentCodeSnippet} />
          </ToolPanel>

          {/* Live IETF & Legacy HTTP RateLimit Header Parser */}
          <ToolPanel
            title={c.parserTitle}
            eyebrow={c.parserEyebrow}
            actions={
              <ToolButton
                size="sm"
                variant="secondary"
                onClick={() => setRawHeadersInput(ietfSnippet)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{c.syncFromLab}</span>
              </ToolButton>
            }
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-2">
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setRawHeadersInput(buildIetfHeaders(safeLimit, safeWindow, safeBurst, false))
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{c.presetIetfOk}</span>
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setRawHeadersInput(buildIetfHeaders(safeLimit, safeWindow, safeBurst, true))
                    }
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>{c.preset429}</span>
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setRawHeadersInput(
                        `HTTP/1.1 429 Too Many Requests\nX-RateLimit-Limit: 60\nX-RateLimit-Remaining: 0\nX-RateLimit-Reset: ${DETERMINISTIC_EPOCH_SEC + 45}\nRetry-After: 45`,
                      )
                    }
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>{c.presetLegacy}</span>
                  </ToolButton>
                </div>

                <ToolField label={c.parserInputLabel}>
                  <ToolTextarea
                    rows={8}
                    className="pt-mono text-xs"
                    value={rawHeadersInput}
                    placeholder={SAMPLE_HEADERS}
                    onChange={(e) => setRawHeadersInput(e.target.value)}
                  />
                </ToolField>

                {/* Quick selector to switch algorithm/jitter right from Codegen if desired */}
                <div className="grid grid-cols-2 gap-2">
                  <ToolField label={c.activeAlgorithm}>
                    <ToolSelect
                      value={focusAlgo}
                      onChange={(e) => setFocusAlgo(e.target.value as AlgorithmId)}
                    >
                      {ALGORITHMS.map((a) => (
                        <option key={a} value={a}>
                          {c.algoNames[a]}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>
                  <ToolField label={c.jitterLabel}>
                    <ToolSelect
                      value={jitterStrategy}
                      onChange={(e) => setJitterStrategy(e.target.value as JitterStrategy)}
                    >
                      {JITTER_STRATEGIES.map((s) => (
                        <option key={s} value={s}>
                          {c.jitterNames[s]}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>
                </div>
              </div>

              {/* Decoded Header Cards */}
              <div className="space-y-2">
                {parsedHeaders.length === 0 ? (
                  <div className="border border-dashed border-[var(--pt-border-subtle)] p-4 text-xs text-[var(--pt-ink-muted)]">
                    {c.parserEmpty}
                  </div>
                ) : (
                  parsedHeaders.map((item, idx) => {
                    const stdLabel =
                      item.standard === 'ietf'
                        ? c.stdIetf
                        : item.standard === 'legacy'
                          ? c.stdLegacy
                          : item.standard === 'standard'
                            ? c.stdStandard
                            : c.stdUnknown
                    return (
                      <div
                        key={`${item.name}-${idx}`}
                        className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] p-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                            {item.name}
                          </span>
                          <ToolBadge tone={item.tone}>
                            {item.tone === 'success' ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : item.tone === 'danger' ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : null}
                            <span>{stdLabel}</span>
                          </ToolBadge>
                        </div>
                        <div className="pt-mono mt-1 break-all text-xs text-[var(--pt-ink-muted)]">
                          {item.rawValue}
                        </div>
                        <ul className="mt-1.5 space-y-0.5 text-xs text-[var(--pt-ink-soft)]">
                          {item.details.map((d, di) => (
                            <li key={di}>• {d}</li>
                          ))}
                        </ul>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
