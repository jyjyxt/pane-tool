export interface SvgOptimizeOptions {
  removeComments: boolean
  removeMetadata: boolean
  removeDimensions: boolean
  removeEmptyGroups: boolean
  roundDecimals: number
  minifyWhitespace: boolean
  overrideFill: string | null
  overrideStroke: string | null
}

export interface SvgOptimizeResult {
  svg: string
  originalBytes: number
  optimizedBytes: number
  savedPercent: number
  viewBox: string | null
  elementCount: number
}

const EDITOR_NS_PREFIXES = ['inkscape', 'sodipodi', 'sketch', 'illustrator', 'adobe', 'rdf', 'cc', 'dc']
const STRIP_TAGS = new Set([
  'metadata',
  'title',
  'desc',
  'sodipodi:namedview',
  'inkscape:perspective',
  'rdf:rdf',
])

const SHAPE_TAGS = new Set([
  'path',
  'circle',
  'rect',
  'ellipse',
  'polygon',
  'polyline',
  'line',
])

const PATH_ARG_COUNTS: Record<string, number> = {
  m: 2,
  l: 2,
  h: 1,
  v: 1,
  c: 6,
  s: 4,
  q: 4,
  t: 2,
  a: 7,
  z: 0,
}

const PIXEL_LENGTH_RE = /^\s*(\d+(?:\.\d+)?|\.\d+)(?:px)?\s*$/i

function formatRoundedNum(raw: string, factor: number): string {
  const num = Number(raw)
  if (!Number.isFinite(num)) return raw
  const rounded = Math.round(num * factor) / factor
  return String(rounded === 0 ? 0 : rounded)
}

function roundSvgPathData(d: string, decimals: number): string {
  const factor = 10 ** Math.max(0, Math.min(6, decimals))
  const numRe = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y
  const len = d.length
  let i = 0
  let cmd = ''
  let argIndex = 0
  let out = ''

  while (i < len) {
    while (i < len && (d[i] === ' ' || d[i] === '\t' || d[i] === '\n' || d[i] === '\r' || d[i] === ',')) {
      i++
    }
    if (i >= len) break

    const ch = d[i]
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      const lower = ch.toLowerCase()
      if (!(lower in PATH_ARG_COUNTS)) return d
      cmd = ch
      argIndex = 0
      out += cmd
      i++
      continue
    }

    if (!cmd) return d
    const lowerCmd = cmd.toLowerCase()
    const argCount = PATH_ARG_COUNTS[lowerCmd]
    if (!argCount) return d

    const posInTuple = argIndex % argCount
    if (lowerCmd === 'a' && (posInTuple === 3 || posInTuple === 4)) {
      if (ch !== '0' && ch !== '1') return d
      if (argIndex > 0) out += ' '
      out += ch
      i++
      argIndex++
      continue
    }

    numRe.lastIndex = i
    const m = numRe.exec(d)
    if (!m) return d
    const formatted = formatRoundedNum(m[0], factor)
    if (argIndex > 0) out += ' '
    out += formatted
    i = numRe.lastIndex
    argIndex++
  }

  return out
}

function roundNumbersInText(text: string, decimals: number): string {
  const factor = 10 ** Math.max(0, Math.min(6, decimals))
  const rx = /-?(?:\d+\.\d+|\.\d+)(?:e[+-]?\d+)?/gi
  let out = ''
  let lastEnd = 0
  let m: RegExpExecArray | null

  while ((m = rx.exec(text)) !== null) {
    const gap = text.slice(lastEnd, m.index)
    out += gap
    const formatted = formatRoundedNum(m[0], factor)
    if (gap === '' && out.length > 0 && /[\d.]/.test(out[out.length - 1]) && /^[\d.]/.test(formatted)) {
      out += ' '
    }
    out += formatted
    lastEnd = m.index + m[0].length
  }

  out += text.slice(lastEnd)
  return out
}

function normalizePaint(val: string | null): string | null {
  return val === null ? null : val.trim().toLowerCase()
}

export function optimizeSvgMarkup(
  rawInput: string,
  options: SvgOptimizeOptions,
): SvgOptimizeResult {
  const trimmed = rawInput.trim()
  if (!trimmed) {
    throw new Error('Empty SVG input')
  }

  const encoder = new TextEncoder()
  const originalBytes = encoder.encode(rawInput).byteLength

  const parser = new DOMParser()
  const doc = parser.parseFromString(trimmed, 'image/svg+xml')
  const parserErr = doc.querySelector('parsererror')
  if (parserErr) {
    throw new Error(parserErr.textContent?.trim() || 'Invalid SVG XML syntax')
  }

  const svgEl = doc.documentElement
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
    throw new Error('Root element must be <svg>')
  }

  // Ensure viewBox exists before possibly removing width/height
  let viewBox = svgEl.getAttribute('viewBox')
  if (!viewBox) {
    const rawW = svgEl.getAttribute('width') || ''
    const rawH = svgEl.getAttribute('height') || ''
    const mw = rawW.match(PIXEL_LENGTH_RE)
    const mh = rawH.match(PIXEL_LENGTH_RE)
    if (mw && mh) {
      const w = parseFloat(mw[1])
      const h = parseFloat(mh[1])
      if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
        viewBox = `0 0 ${w} ${h}`
        svgEl.setAttribute('viewBox', viewBox)
      }
    }
  }

  if (options.removeDimensions && viewBox) {
    svgEl.removeAttribute('width')
    svgEl.removeAttribute('height')
  }

  // Ensure xmlns
  if (!svgEl.getAttribute('xmlns')) {
    svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  }

  const walk = (
    node: Node,
    inheritedFill: string | null,
    inheritedStroke: string | null,
  ) => {
    const children = Array.from(node.childNodes)
    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        if (options.removeComments) {
          node.removeChild(child)
        }
        continue
      }

      if (child.nodeType === Node.TEXT_NODE) {
        if (options.minifyWhitespace && !(node instanceof Element && node.tagName.toLowerCase() === 'text')) {
          const val = (child.nodeValue || '').trim()
          if (!val) {
            node.removeChild(child)
          } else {
            child.nodeValue = val
          }
        }
        continue
      }

      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element
        const tag = el.tagName.toLowerCase()
        if (
          options.removeMetadata &&
          (STRIP_TAGS.has(tag) || EDITOR_NS_PREFIXES.some((p) => tag.startsWith(`${p}:`)))
        ) {
          node.removeChild(el)
          continue
        }

        // Clean attributes
        const attrs = Array.from(el.attributes)
        for (const attr of attrs) {
          const name = attr.name
          const lower = name.toLowerCase()
          if (
            options.removeMetadata &&
            (EDITOR_NS_PREFIXES.some((p) => lower.startsWith(`${p}:`) || lower === `xmlns:${p}`) ||
              lower === 'data-name')
          ) {
            el.removeAttribute(name)
            continue
          }
          if (options.roundDecimals >= 0) {
            if (lower === 'd') {
              el.setAttribute(name, roundSvgPathData(attr.value, options.roundDecimals))
            } else if (
              lower === 'points' ||
              lower === 'viewbox' ||
              lower === 'transform' ||
              lower === 'x' ||
              lower === 'y' ||
              lower === 'x1' ||
              lower === 'y1' ||
              lower === 'x2' ||
              lower === 'y2' ||
              lower === 'cx' ||
              lower === 'cy' ||
              lower === 'r' ||
              lower === 'rx' ||
              lower === 'ry' ||
              lower === 'width' ||
              lower === 'height' ||
              lower === 'stroke-width'
            ) {
              el.setAttribute(name, roundNumbersInText(attr.value, options.roundDecimals))
            }
          }
        }

        // Optional color overrides respecting inherited fill/stroke on <svg> and <g>
        const ownFill = el.getAttribute('fill')
        const ownStroke = el.getAttribute('stroke')
        const isContainer = tag === 'g' || tag === 'svg'
        const isShape = SHAPE_TAGS.has(tag)

        let nextFill = ownFill !== null ? ownFill : inheritedFill
        let nextStroke = ownStroke !== null ? ownStroke : inheritedStroke

        if (isContainer) {
          if (options.overrideFill && ownFill !== null && normalizePaint(ownFill) !== 'none') {
            el.setAttribute('fill', options.overrideFill)
            nextFill = options.overrideFill
          }
          if (
            options.overrideStroke &&
            ownStroke !== null &&
            normalizePaint(ownStroke) !== 'none'
          ) {
            el.setAttribute('stroke', options.overrideStroke)
            nextStroke = options.overrideStroke
          }
        } else if (isShape) {
          if (options.overrideFill) {
            const effectiveFill = ownFill !== null ? ownFill : inheritedFill
            if (normalizePaint(effectiveFill) !== 'none') {
              if (ownFill !== null || inheritedFill !== options.overrideFill) {
                el.setAttribute('fill', options.overrideFill)
              }
              nextFill = options.overrideFill
            }
          }
          if (options.overrideStroke) {
            const effectiveStroke = ownStroke !== null ? ownStroke : inheritedStroke
            if (effectiveStroke !== null && normalizePaint(effectiveStroke) !== 'none') {
              if (ownStroke !== null || inheritedStroke !== options.overrideStroke) {
                el.setAttribute('stroke', options.overrideStroke)
              }
              nextStroke = options.overrideStroke
            }
          }
        }

        walk(el, nextFill, nextStroke)

        if (
          options.removeEmptyGroups &&
          tag === 'g' &&
          el.childNodes.length === 0 &&
          el.attributes.length === 0
        ) {
          node.removeChild(el)
        }
      }
    }
  }

  // Also clean root svg attributes
  if (options.removeMetadata) {
    for (const attr of Array.from(svgEl.attributes)) {
      const lower = attr.name.toLowerCase()
      if (
        lower === 'xml:space' ||
        lower === 'enable-background' ||
        lower === 'version' ||
        EDITOR_NS_PREFIXES.some((p) => lower.startsWith(`${p}:`) || lower === `xmlns:${p}`)
      ) {
        svgEl.removeAttribute(attr.name)
      }
    }
  }
  if (options.roundDecimals >= 0 && viewBox) {
    const roundedVb = roundNumbersInText(viewBox, options.roundDecimals)
    svgEl.setAttribute('viewBox', roundedVb)
    viewBox = roundedVb
  }

  let rootFill = svgEl.getAttribute('fill')
  let rootStroke = svgEl.getAttribute('stroke')
  if (options.overrideFill && rootFill !== null && normalizePaint(rootFill) !== 'none') {
    svgEl.setAttribute('fill', options.overrideFill)
    rootFill = options.overrideFill
  }
  if (options.overrideStroke && rootStroke !== null && normalizePaint(rootStroke) !== 'none') {
    svgEl.setAttribute('stroke', options.overrideStroke)
    rootStroke = options.overrideStroke
  }

  walk(svgEl, rootFill, rootStroke)

  let serialized = new XMLSerializer().serializeToString(svgEl)
  if (options.minifyWhitespace) {
    serialized = serialized
      .replace(/>\s+</g, '><')
      .replace(/\s{2,}/g, ' ')
      .trim()
  }

  const optimizedBytes = encoder.encode(serialized).byteLength
  const savedPercent =
    originalBytes > 0 ? ((originalBytes - optimizedBytes) / originalBytes) * 100 : 0
  const elementCount = svgEl.querySelectorAll('*').length

  return {
    svg: serialized,
    originalBytes,
    optimizedBytes,
    savedPercent,
    viewBox,
    elementCount,
  }
}

export function svgToDataUri(svg: string): string {
  const compact = svg
    .replace(/\r?\n|\r/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
  const encoded = encodeURIComponent(compact)
    .replace(/%20/g, ' ')
    .replace(/%3D/g, '=')
    .replace(/%3A/g, ':')
    .replace(/%2F/g, '/')
    .replace(/'/g, '%27')
  return `data:image/svg+xml,${encoded}`
}

const JS_RESERVED_WORDS = new Set([
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default',
  'delete', 'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for',
  'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return', 'super',
  'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with',
  'yield', 'let', 'static', 'implements', 'interface', 'package', 'private',
  'protected', 'public',
])

function sanitizeJsxComponentName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_$]/g, '')
  if (!cleaned) return 'SvgIcon'
  if (/^[0-9]/.test(cleaned)) return `Icon${cleaned}`
  if (JS_RESERVED_WORDS.has(cleaned)) return `${cleaned}Icon`
  return cleaned
}

function formatJsxAttrValue(val: string): string {
  if (!val.includes('"') && !val.includes('\n') && !val.includes('\r')) {
    return `"${val}"`
  }
  if (!val.includes("'") && !val.includes('\n') && !val.includes('\r')) {
    return `'${val}'`
  }
  return `{${JSON.stringify(val)}}`
}

function cssStyleToJsxObject(styleText: string): string | null {
  const entries: string[] = []
  let cur = ''
  let quote: string | null = null
  const parts: string[] = []

  for (let i = 0; i < styleText.length; i++) {
    const ch = styleText[i]
    if (quote) {
      cur += ch
      if (ch === quote && styleText[i - 1] !== '\\') quote = null
    } else if (ch === '"' || ch === "'") {
      quote = ch
      cur += ch
    } else if (ch === ';') {
      parts.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  if (cur.trim()) parts.push(cur)

  for (const part of parts) {
    const colonIdx = part.indexOf(':')
    if (colonIdx <= 0) continue
    const rawProp = part.slice(0, colonIdx).trim()
    const rawVal = part.slice(colonIdx + 1).trim()
    if (!rawProp || !rawVal) continue

    let key: string
    if (rawProp.startsWith('--')) {
      key = JSON.stringify(rawProp)
    } else {
      key = rawProp
        .toLowerCase()
        .replace(/^-ms-/, 'ms-')
        .replace(/-([a-z0-9])/g, (_, ch: string) => ch.toUpperCase())
      if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)) {
        key = JSON.stringify(rawProp)
      }
    }
    entries.push(`${key}: ${JSON.stringify(rawVal)}`)
  }

  return entries.length > 0 ? `style={{ ${entries.join(', ')} }}` : null
}

function convertSvgAttrToJsx(rawName: string, val: string): string | null {
  const lower = rawName.toLowerCase()
  if (lower === 'style') {
    return cssStyleToJsxObject(val)
  }
  if (rawName.includes(':')) {
    if (
      lower === 'xmlns:xlink' ||
      lower.startsWith('xml:') ||
      lower.startsWith('xlink:')
    ) {
      const [prefix, local] = lower.split(':', 2)
      const camelLocal = local.replace(/-([a-z0-9])/g, (_, ch: string) => ch.toUpperCase())
      const jsxName = `${prefix}${camelLocal[0]?.toUpperCase() ?? ''}${camelLocal.slice(1)}`
      return `${jsxName}=${formatJsxAttrValue(val)}`
    }
    return null
  }
  if (lower === 'class') return `className=${formatJsxAttrValue(val)}`
  if (lower === 'for') return `htmlFor=${formatJsxAttrValue(val)}`
  if (lower === 'tabindex') return `tabIndex=${formatJsxAttrValue(val)}`
  if (lower === 'readonly') return `readOnly=${formatJsxAttrValue(val)}`
  if (lower.startsWith('data-') || lower.startsWith('aria-')) {
    return `${rawName}=${formatJsxAttrValue(val)}`
  }
  if (rawName.includes('-')) {
    const jsxName = rawName.replace(/-([a-zA-Z0-9])/g, (_, ch: string) => ch.toUpperCase())
    return `${jsxName}=${formatJsxAttrValue(val)}`
  }
  return `${rawName}=${formatJsxAttrValue(val)}`
}

export function svgToReactJsx(svg: string, componentName = 'SvgIcon'): string {
  const safeName = sanitizeJsxComponentName(componentName)

  let body = svg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/^(?:\s*<!--(?:(?!-->)[\s\S])*-->\s*)+/, '')
    .replace(/(?:\s*<!--(?:(?!-->)[\s\S])*-->\s*)+$/, '')
    .trim()

  // Strip unsupported colon-namespaced elements (e.g. <rdf:RDF>, <sodipodi:namedview>)
  body = body
    .replace(/<[a-zA-Z0-9_-]+:[a-zA-Z0-9_-]+\b[^>]*\/>/g, '')
    .replace(/<([a-zA-Z0-9_-]+:[a-zA-Z0-9_-]+)\b[^>]*>[\s\S]*?<\/\1>/g, '')

  // Single-pass transform: convert XML comments to JSX comments and transform tag attributes
  let rootSvgPatched = false
  body = body.replace(
    /<!--([\s\S]*?)-->|<([a-zA-Z][a-zA-Z0-9-]*)((?:\s+(?:[^>"'/]|"[^"]*"|'[^']*')*)?)\s*(\/?)>/g,
    (
      _full,
      commentContent: string | undefined,
      tagName: string | undefined,
      rawAttrs: string | undefined,
      selfClose: string | undefined,
    ) => {
      if (commentContent !== undefined) {
        const safe = commentContent.replace(/\*\//g, '* /').trim()
        return `{/* ${safe} */}`
      }
      if (!tagName) return _full
      const attrsOut: string[] = []
      if (rawAttrs) {
        const attrRe = /([a-zA-Z_][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
        let m: RegExpExecArray | null
        while ((m = attrRe.exec(rawAttrs)) !== null) {
          const converted = convertSvgAttrToJsx(m[1], m[2] ?? m[3] ?? '')
          if (converted) attrsOut.push(converted)
        }
      }
      if (!rootSvgPatched && tagName.toLowerCase() === 'svg') {
        rootSvgPatched = true
        attrsOut.push('{...props}')
      }
      const attrStr = attrsOut.length > 0 ? ` ${attrsOut.join(' ')}` : ''
      return `<${tagName}${attrStr}${selfClose ? ' />' : '>'}`
    },
  )

  return `import type { SVGProps } from 'react'\n\nexport function ${safeName}(props: SVGProps<SVGSVGElement>) {\n  return (\n    ${body}\n  )\n}\n`
}

export interface TraceToSvgOptions {
  maxDimension: number
  colors: number
  minRegionPixels: number
  smoothing: number // 0 = crisp pixel blocks, 1..3 = smooth contours
  mode: 'color' | 'monochrome'
  threshold: number // used in monochrome mode
  ignoreWhiteBg: boolean
}

export interface TraceToSvgResult {
  svg: string
  width: number
  height: number
  pathCount: number
  palette: string[]
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  )
}

/**
 * Pure TypeScript raster-to-SVG vector tracer.
 * Uses K-means color quantization, horizontal run merging / marching-edge polygon tracing,
 * and optional Chaikin corner smoothing to generate clean, lightweight scalable SVG paths.
 */
export function traceCanvasToSvg(
  source: HTMLImageElement | HTMLCanvasElement,
  options: TraceToSvgOptions,
): TraceToSvgResult {
  const srcW = Math.max(
    1,
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width,
  )
  const srcH = Math.max(
    1,
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height,
  )

  const scale = Math.min(1, options.maxDimension / Math.max(1, srcW, srcH))
  const w = Math.max(1, Math.round(srcW * scale))
  const h = Math.max(1, Math.round(srcH * scale))
  const aspectDistorted =
    Math.abs(w * srcH - h * srcW) > 0.01 * Math.max(w * srcH, h * srcW)
  const parAttr = aspectDistorted ? ' preserveAspectRatio="none"' : ''

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.drawImage(source, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)

  const total = w * h
  const labels = new Int16Array(total).fill(-1)
  const paletteRgb: Array<[number, number, number]> = []

  if (options.mode === 'monochrome') {
    paletteRgb.push([20, 20, 24])
    for (let i = 0; i < total; i++) {
      const a = data[i * 4 + 3]
      if (a < 80) continue
      const lum = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]
      if (lum <= options.threshold) {
        labels[i] = 0
      }
    }
  } else {
    const k = Math.max(2, Math.min(24, options.colors))
    // Sample opaque pixels
    const sampleStep = Math.max(1, Math.floor(total / 4000))
    const samples: Array<[number, number, number]> = []
    for (let i = 0; i < total; i += sampleStep) {
      if (data[i * 4 + 3] < 80) continue
      samples.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]])
    }
    if (samples.length === 0) {
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${srcW}" height="${srcH}"${parAttr}></svg>`,
        width: srcW,
        height: srcH,
        pathCount: 0,
        palette: [],
      }
    }

    // Deterministic k-means++ style initialization
    const centroids: Array<[number, number, number]> = [samples[0]]
    while (centroids.length < k && centroids.length < samples.length) {
      let bestIdx = 0
      let bestDist = -1
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i]
        let minD = Infinity
        for (const c of centroids) {
          const dr = s[0] - c[0]
          const dg = s[1] - c[1]
          const db = s[2] - c[2]
          const d = dr * dr + dg * dg + db * db
          if (d < minD) minD = d
        }
        if (minD > bestDist) {
          bestDist = minD
          bestIdx = i
        }
      }
      centroids.push([...samples[bestIdx]])
    }

    // Run 8 K-means iterations
    for (let iter = 0; iter < 8; iter++) {
      const sumR = new Float64Array(centroids.length)
      const sumG = new Float64Array(centroids.length)
      const sumB = new Float64Array(centroids.length)
      const counts = new Int32Array(centroids.length)
      for (const s of samples) {
        let best = 0
        let bestD = Infinity
        for (let c = 0; c < centroids.length; c++) {
          const dr = s[0] - centroids[c][0]
          const dg = s[1] - centroids[c][1]
          const db = s[2] - centroids[c][2]
          const d = dr * dr + dg * dg + db * db
          if (d < bestD) {
            bestD = d
            best = c
          }
        }
        sumR[best] += s[0]
        sumG[best] += s[1]
        sumB[best] += s[2]
        counts[best]++
      }
      for (let c = 0; c < centroids.length; c++) {
        if (counts[c] > 0) {
          centroids[c] = [
            sumR[c] / counts[c],
            sumG[c] / counts[c],
            sumB[c] / counts[c],
          ]
        }
      }
    }

    for (const c of centroids) paletteRgb.push(c)

    // Assign every pixel
    for (let i = 0; i < total; i++) {
      if (data[i * 4 + 3] < 80) continue
      const r = data[i * 4]
      const g = data[i * 4 + 1]
      const b = data[i * 4 + 2]
      let best = 0
      let bestD = Infinity
      for (let c = 0; c < centroids.length; c++) {
        const dr = r - centroids[c][0]
        const dg = g - centroids[c][1]
        const db = b - centroids[c][2]
        const d = dr * dr + dg * dg + db * db
        if (d < bestD) {
          bestD = d
          best = c
        }
      }
      labels[i] = best
    }
  }

  // Optional 3x3 majority filter to reduce speckles when smoothing > 0
  if (options.smoothing > 0) {
    const cleaned = new Int16Array(labels)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x
        const cur = labels[idx]
        let same = 0
        const counts = new Map<number, number>()
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const v = labels[(y + dy) * w + (x + dx)]
            if (v === cur) same++
            counts.set(v, (counts.get(v) ?? 0) + 1)
          }
        }
        if (same <= 2) {
          let bestL = cur
          let bestC = 0
          for (const [lbl, cnt] of counts) {
            if (cnt > bestC) {
              bestC = cnt
              bestL = lbl
            }
          }
          cleaned[idx] = bestL
        }
      }
    }
    labels.set(cleaned)
  }

  // Trace closed boundary loops per color layer using directed grid edges
  const paths: string[] = []
  const usedPalette: string[] = []

  for (let colorIdx = 0; colorIdx < paletteRgb.length; colorIdx++) {
    const [r, g, b] = paletteRgb[colorIdx]
    if (options.ignoreWhiteBg && r > 242 && g > 242 && b > 242) {
      continue
    }

    // Count pixels for this color
    let colorPixels = 0
    for (let i = 0; i < total; i++) {
      if (labels[i] === colorIdx) colorPixels++
    }
    if (colorPixels < options.minRegionPixels) continue

    // Collect directed boundary edges around pixels matching colorIdx
    const edgeMap = new Map<number, number[]>()
    const ptKey = (x: number, y: number) => y * (w + 1) + x
    const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
      const k1 = ptKey(x1, y1)
      const k2 = ptKey(x2, y2)
      const arr = edgeMap.get(k1)
      if (arr) arr.push(k2)
      else edgeMap.set(k1, [k2])
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (labels[y * w + x] !== colorIdx) continue
        if (y === 0 || labels[(y - 1) * w + x] !== colorIdx) addEdge(x, y, x + 1, y)
        if (x === w - 1 || labels[y * w + (x + 1)] !== colorIdx) addEdge(x + 1, y, x + 1, y + 1)
        if (y === h - 1 || labels[(y + 1) * w + x] !== colorIdx) addEdge(x + 1, y + 1, x, y + 1)
        if (x === 0 || labels[y * w + (x - 1)] !== colorIdx) addEdge(x, y + 1, x, y)
      }
    }

    // Walk loops
    const dParts: string[] = []
    for (const [startKey, targets] of edgeMap) {
      while (targets.length > 0) {
        const loop: Array<[number, number]> = []
        let curr = startKey
        let guard = 0
        while (guard++ < total * 4) {
          const x = curr % (w + 1)
          const y = Math.floor(curr / (w + 1))
          loop.push([x, y])
          const nextList = edgeMap.get(curr)
          if (!nextList || nextList.length === 0) break
          const next = nextList.pop()!
          curr = next
          if (curr === startKey) break
        }
        if (loop.length < 4) continue

        // Remove collinear points
        const simplified: Array<[number, number]> = []
        for (let i = 0; i < loop.length; i++) {
          const prev = loop[(i - 1 + loop.length) % loop.length]
          const cur = loop[i]
          const next = loop[(i + 1) % loop.length]
          const dx1 = cur[0] - prev[0]
          const dy1 = cur[1] - prev[1]
          const dx2 = next[0] - cur[0]
          const dy2 = next[1] - cur[1]
          if (dx1 * dy2 !== dy1 * dx2) {
            simplified.push(cur)
          }
        }
        if (simplified.length < 3) continue

        // Compute rough polygon area to filter tiny noise rings
        let area2 = 0
        for (let i = 0; i < simplified.length; i++) {
          const a = simplified[i]
          const bPt = simplified[(i + 1) % simplified.length]
          area2 += a[0] * bPt[1] - bPt[0] * a[1]
        }
        if (Math.abs(area2) * 0.5 < Math.max(1, options.minRegionPixels * 0.5)) {
          continue
        }

        // Smooth with Chaikin / quadratic midpoint curves when smoothing > 0
        let pts = simplified
        if (options.smoothing >= 2 && pts.length >= 4) {
          const nextPts: Array<[number, number]> = []
          for (let i = 0; i < pts.length; i++) {
            const p0 = pts[i]
            const p1 = pts[(i + 1) % pts.length]
            nextPts.push([0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]])
            nextPts.push([0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]])
          }
          pts = nextPts
        }

        const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

        if (options.smoothing >= 1 && pts.length >= 4) {
          const m0x = (pts[pts.length - 1][0] + pts[0][0]) / 2
          const m0y = (pts[pts.length - 1][1] + pts[0][1]) / 2
          let sub = `M${fmt(m0x)} ${fmt(m0y)}`
          for (let i = 0; i < pts.length; i++) {
            const cur = pts[i]
            const next = pts[(i + 1) % pts.length]
            const mx = (cur[0] + next[0]) / 2
            const my = (cur[1] + next[1]) / 2
            sub += `Q${fmt(cur[0])} ${fmt(cur[1])} ${fmt(mx)} ${fmt(my)}`
          }
          sub += 'Z'
          dParts.push(sub)
        } else {
          let sub = `M${fmt(pts[0][0])} ${fmt(pts[0][1])}`
          for (let i = 1; i < pts.length; i++) {
            sub += `L${fmt(pts[i][0])} ${fmt(pts[i][1])}`
          }
          sub += 'Z'
          dParts.push(sub)
        }
      }
    }

    if (dParts.length > 0) {
      const hex = rgbToHex(r, g, b)
      usedPalette.push(hex)
      paths.push(`<path fill="${hex}" fill-rule="evenodd" d="${dParts.join('')}"/>`)
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${srcW}" height="${srcH}"${parAttr}>${paths.join('')}</svg>`

  return {
    svg,
    width: srcW,
    height: srcH,
    pathCount: paths.length,
    palette: usedPalette,
  }
}
