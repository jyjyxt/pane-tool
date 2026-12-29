export type ArrayMode = 'dot-index' | 'bracket' | 'keep'

export interface FlattenCollisionEntry {
  path: string
  valuePreview: string
}

export interface FlattenCollision {
  flattenedKey: string
  entries: FlattenCollisionEntry[]
}

export interface AmbiguousKeyWarning {
  key: string
  path: string
  reason: 'delimiter' | 'bracket' | 'both'
}

export interface FlattenOptions {
  delimiter: string
  arrayMode: ArrayMode
  maxDepth: number
  escapeKeys: boolean
}

export interface FlattenResult {
  flat: Record<string, unknown>
  collisions: FlattenCollision[]
  ambiguousKeys: AmbiguousKeyWarning[]
  escapeChar: string
}

export interface UnflattenCollision {
  targetPath: string
  previousKey: string
  previousPreview: string
  overwritingKey: string
  overwritingPreview: string
}

export interface UnflattenOptions {
  delimiter: string
  unescapeKeys: boolean
}

export interface UnflattenResult {
  nested: unknown
  collisions: UnflattenCollision[]
  escapeChar: string
}

export interface PathSegment {
  key: string
  fromBracket: boolean
}

const MAX_SAFE_ARRAY_INDEX = 100_000
const MAX_SAFE_ARRAY_GAPS = 1_000
const MAX_VALUE_PREVIEW_CHARS = 48
const ESCAPE_CANDIDATES = ['\\', '~', '^', '!'] as const

export function defineOwnProp(obj: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(obj, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  })
}

export function getEscapeChar(delimiter: string): string {
  for (const candidate of ESCAPE_CANDIDATES) {
    if (!delimiter.includes(candidate)) return candidate
  }
  return '\\'
}

export function escapeKeySegment(segment: string, delimiter: string): string {
  const esc = getEscapeChar(delimiter)
  const delimFirst = delimiter[0] ?? '.'
  let out = ''
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i]
    if (ch === esc || ch === '[' || ch === ']' || ch === delimFirst) {
      out += esc + ch
    } else {
      out += ch
    }
  }
  return out
}

export function formatSourcePath(segments: ReadonlyArray<string | number>): string {
  if (segments.length === 0) return '$'
  let out = '$'
  for (const seg of segments) {
    out += typeof seg === 'number' ? `[${seg}]` : `[${JSON.stringify(seg)}]`
  }
  return out
}

export function formatValuePreview(value: unknown): string {
  let raw: string
  try {
    raw = JSON.stringify(value) ?? String(value)
  } catch {
    raw = String(value)
  }
  const chars = Array.from(raw)
  if (chars.length <= MAX_VALUE_PREVIEW_CHARS) return raw
  return `${chars.slice(0, MAX_VALUE_PREVIEW_CHARS).join('')}…`
}

export function flattenJson(input: unknown, options: FlattenOptions): FlattenResult {
  const delimiter = options.delimiter || '.'
  const { arrayMode, maxDepth, escapeKeys } = options
  const escapeChar = getEscapeChar(delimiter)

  const out: Record<string, unknown> = Object.create(null)
  const firstSeen = new Map<string, FlattenCollisionEntry>()
  const collisionMap = new Map<string, FlattenCollision>()
  const ambiguousKeys: AmbiguousKeyWarning[] = []

  const recordLeaf = (flatKey: string, val: unknown, pathSegs: ReadonlyArray<string | number>) => {
    const entry: FlattenCollisionEntry = {
      path: formatSourcePath(pathSegs),
      valuePreview: formatValuePreview(val),
    }

    const existing = firstSeen.get(flatKey)
    if (existing) {
      let collision = collisionMap.get(flatKey)
      if (!collision) {
        collision = { flattenedKey: flatKey, entries: [existing] }
        collisionMap.set(flatKey, collision)
      }
      collision.entries.push(entry)
    } else {
      firstSeen.set(flatKey, entry)
    }

    defineOwnProp(out, flatKey, val)
  }

  const walk = (val: unknown, prefix: string, depth: number, pathSegs: Array<string | number>) => {
    const isArray = Array.isArray(val)
    const isPlainObj = val !== null && typeof val === 'object' && !isArray

    if (depth >= maxDepth || (!isPlainObj && !(isArray && arrayMode !== 'keep'))) {
      if (depth > 0) recordLeaf(prefix, val, pathSegs)
      return
    }

    if (isArray) {
      if (val.length === 0) {
        if (depth > 0) recordLeaf(prefix, [], pathSegs)
        return
      }
      val.forEach((item, idx) => {
        const nextKey =
          arrayMode === 'bracket'
            ? `${prefix}[${idx}]`
            : depth > 0
              ? `${prefix}${delimiter}${idx}`
              : String(idx)
        pathSegs.push(idx)
        walk(item, nextKey, depth + 1, pathSegs)
        pathSegs.pop()
      })
      return
    }

    const entries = Object.entries(val as Record<string, unknown>)
    if (entries.length === 0) {
      if (depth > 0) recordLeaf(prefix, {}, pathSegs)
      return
    }

    for (const [k, v] of entries) {
      pathSegs.push(k)
      if (!escapeKeys) {
        const hasDelim = k.includes(delimiter)
        const hasBracket = /\[\d+\]/.test(k)
        if (hasDelim || hasBracket) {
          ambiguousKeys.push({
            key: k,
            path: formatSourcePath(pathSegs),
            reason: hasDelim && hasBracket ? 'both' : hasDelim ? 'delimiter' : 'bracket',
          })
        }
      }

      const encodedKey = escapeKeys ? escapeKeySegment(k, delimiter) : k
      const nextKey = depth > 0 ? `${prefix}${delimiter}${encodedKey}` : encodedKey
      walk(v, nextKey, depth + 1, pathSegs)
      pathSegs.pop()
    }
  }

  if (Array.isArray(input) && arrayMode === 'keep') {
    recordLeaf('value', input, [])
  } else if (input !== null && typeof input === 'object') {
    walk(input, '', 0, [])
  } else {
    recordLeaf('value', input, [])
  }

  return {
    flat: out,
    collisions: Array.from(collisionMap.values()),
    ambiguousKeys,
    escapeChar,
  }
}

export function parsePathSegments(key: string, delimiter: string, unescapeKeys: boolean): PathSegment[] {
  const delim = delimiter || '.'
  if (key.length === 0) {
    return [{ key: '', fromBracket: false }]
  }

  const esc = getEscapeChar(delim)
  const segments: PathSegment[] = []
  let buf = ''
  let hasBuf = false
  let expectSegment = false
  let justClosedBracket = false

  let i = 0
  const n = key.length

  while (i < n) {
    if (unescapeKeys && key[i] === esc) {
      if (i + 1 < n) {
        buf += key[i + 1]
        i += 2
      } else {
        buf += esc
        i += 1
      }
      hasBuf = true
      expectSegment = false
      justClosedBracket = false
      continue
    }

    if (key.startsWith(delim, i)) {
      if (justClosedBracket && !hasBuf) {
        justClosedBracket = false
        expectSegment = true
        i += delim.length
        continue
      }
      segments.push({ key: buf, fromBracket: false })
      buf = ''
      hasBuf = false
      expectSegment = true
      justClosedBracket = false
      i += delim.length
      continue
    }

    if (key[i] === '[') {
      let j = i + 1
      while (j < n && key.charCodeAt(j) >= 48 && key.charCodeAt(j) <= 57) {
        j++
      }
      if (j > i + 1 && j < n && key[j] === ']') {
        if (hasBuf || expectSegment) {
          segments.push({ key: buf, fromBracket: false })
          buf = ''
          hasBuf = false
          expectSegment = false
        }
        segments.push({ key: key.slice(i + 1, j), fromBracket: true })
        justClosedBracket = true
        i = j + 1
        continue
      }
    }

    buf += key[i]
    hasBuf = true
    expectSegment = false
    justClosedBracket = false
    i += 1
  }

  if (hasBuf || expectSegment) {
    segments.push({ key: buf, fromBracket: false })
  }

  return segments
}

export function unflattenJson(flat: Record<string, unknown>, options: UnflattenOptions): UnflattenResult {
  const delimiter = options.delimiter || '.'
  const { unescapeKeys } = options
  const escapeChar = getEscapeChar(delimiter)

  const entries = Object.entries(flat)
  if (entries.length === 0) {
    return { nested: {}, collisions: [], escapeChar }
  }

  const createdContainers = new WeakSet<object>()
  const propSources = new WeakMap<object, Map<string, string>>()
  const collisions: UnflattenCollision[] = []

  const getSourceMap = (obj: object): Map<string, string> => {
    let map = propSources.get(obj)
    if (!map) {
      map = new Map<string, string>()
      propSources.set(obj, map)
    }
    return map
  }

  const root: Record<string, unknown> = Object.create(null)
  createdContainers.add(root)

  for (const [rawKey, value] of entries) {
    const segs = parsePathSegments(rawKey, delimiter, unescapeKeys)
    if (segs.length === 0) continue

    let curr: Record<string, unknown> = root
    const pathSoFar: Array<string | number> = []

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i]
      const prop = seg.key
      const isLast = i === segs.length - 1
      pathSoFar.push(seg.fromBracket && /^(?:0|[1-9]\d*)$/.test(prop) ? Number(prop) : prop)

      const hasExisting = Object.prototype.hasOwnProperty.call(curr, prop)
      const existing = hasExisting ? curr[prop] : undefined
      const sourceMap = getSourceMap(curr)

      if (isLast) {
        if (hasExisting) {
          collisions.push({
            targetPath: formatSourcePath(pathSoFar),
            previousKey: sourceMap.get(prop) ?? prop,
            previousPreview: formatValuePreview(existing),
            overwritingKey: rawKey,
            overwritingPreview: formatValuePreview(value),
          })
        }
        defineOwnProp(curr, prop, value)
        sourceMap.set(prop, rawKey)
      } else if (
        existing === undefined ||
        existing === null ||
        typeof existing !== 'object' ||
        !createdContainers.has(existing)
      ) {
        if (hasExisting) {
          collisions.push({
            targetPath: formatSourcePath(pathSoFar),
            previousKey: sourceMap.get(prop) ?? prop,
            previousPreview: formatValuePreview(existing),
            overwritingKey: rawKey,
            overwritingPreview: formatValuePreview(value),
          })
        }
        const nextObj: Record<string, unknown> = Object.create(null)
        createdContainers.add(nextObj)
        defineOwnProp(curr, prop, nextObj)
        sourceMap.set(prop, rawKey)
        curr = nextObj
      } else {
        curr = existing as Record<string, unknown>
      }
    }
  }

  const finalize = (node: unknown): unknown => {
    if (node === null || typeof node !== 'object' || !createdContainers.has(node)) {
      return node
    }
    const rec = node as Record<string, unknown>
    const keys = Object.keys(rec)
    for (const k of keys) {
      defineOwnProp(rec, k, finalize(rec[k]))
    }

    if (keys.length === 0) return rec

    let allIndices = true
    let maxIdx = -1
    for (const k of keys) {
      if (!/^(?:0|[1-9]\d*)$/.test(k)) {
        allIndices = false
        break
      }
      const idx = Number(k)
      if (!Number.isSafeInteger(idx) || idx >= MAX_SAFE_ARRAY_INDEX) {
        allIndices = false
        break
      }
      if (idx > maxIdx) maxIdx = idx
    }

    if (allIndices && maxIdx >= 0 && maxIdx + 1 - keys.length <= MAX_SAFE_ARRAY_GAPS) {
      const arr: unknown[] = new Array(maxIdx + 1).fill(null)
      for (const k of keys) {
        arr[Number(k)] = rec[k]
      }
      return arr
    }

    return rec
  }

  return {
    nested: finalize(root),
    collisions,
    escapeChar,
  }
}
