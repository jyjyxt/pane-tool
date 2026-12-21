import {
  applyPerspectiveWarp,
  applyPhotoRealismPostProcess,
  computeCompositionMetrics,
  drawPaperBackground,
} from './paperAndPhoto'
import { drawPerturbedGlyph, gaussianRandom, mulberry32 } from './strokePerturb'
import {
  PAPER_PIXEL_SIZES,
  type FontSlot,
  type HandwritingParams,
  type PaginatedPage,
  type ParagraphBlock,
  type PlacedGlyph,
  type TypoStyle,
  type WriteRegion,
} from './types'

const CLOSING_PUNCT = new Set('，。！？；：、）》】」』”’.,!?;:)]}')
const OPENING_PUNCT = new Set('（《【「『“‘([')
const HALF_WIDTH_PUNCT = new Set('，。！？；：、')

const CJK_CONFUSION_POOL = '的一是不了人我在有他这中大来上个国到说们为子和你地出道也时年得就那要下以生会自着去之过家学对可她里后小么心多天而能好都然没日于起还发成事只作当想看文无开手十用主行方又如前所本见经头面公同三已老从动两长知民样现分将外但身些与高意进把法此实回二理美点月明其种声全工己话儿者向情部正名定女问力机给等几很业最间新什打便位因重被走电四第门相次东政海口使教西再平真听世气信北少关并内加化由却代军产入先山五太水万市眼体别处总才场师书比住员九笑性通目华报立马命张活难神数件安表原车白应路期叫死常提感金何更反合放做系计或司利受光王果亲界及今京务制解各任至清物台象记边共风战干接它许八特觉望直服毛林题建南度统色字请交爱让认算论百吃义科声'

function isCjkChar(ch: string): boolean {
  const code = ch.charCodeAt(0)
  return (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0x3000 && code <= 0x30ff) ||
    (code >= 0xff00 && code <= 0xffef)
  )
}

function pickWrongChar(realChar: string, rng: () => number): string {
  if (isCjkChar(realChar)) {
    const idx = Math.floor(rng() * CJK_CONFUSION_POOL.length)
    const candidate = CJK_CONFUSION_POOL[idx]
    return candidate === realChar ? CJK_CONFUSION_POOL[(idx + 7) % CJK_CONFUSION_POOL.length] : candidate
  }
  if (/[a-z]/.test(realChar)) {
    const letters = 'etaoinshrdlcumwfgypbvkjxqz'
    const c = letters[Math.floor(rng() * letters.length)]
    return c === realChar ? 'e' : c
  }
  if (/[A-Z]/.test(realChar)) {
    const letters = 'ETAOINSHRDLCUMWFGYPBVKJXQZ'
    const c = letters[Math.floor(rng() * letters.length)]
    return c === realChar ? 'A' : c
  }
  return realChar
}

function pickWeightedFont(enabledFonts: FontSlot[], rng: () => number): FontSlot {
  if (enabledFonts.length === 1) return enabledFonts[0]
  let total = 0
  for (const f of enabledFonts) total += Math.max(0.05, f.mixWeight)
  let r = rng() * total
  for (const f of enabledFonts) {
    r -= Math.max(0.05, f.mixWeight)
    if (r <= 0) return f
  }
  return enabledFonts[0]
}

interface MeasureHelper {
  measure(char: string, font: FontSlot, fontSize: number): number
}

function createMeasureHelper(): MeasureHelper {
  if (typeof document === 'undefined') {
    return {
      measure(char: string, font: FontSlot, fontSize: number): number {
        const effSize = fontSize * (font.scale ?? 1)
        return isCjkChar(char) ? effSize : effSize * 0.56
      },
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 16
  const ctx = canvas.getContext('2d')!
  const cache = new Map<string, number>()

  return {
    measure(char: string, font: FontSlot, fontSize: number): number {
      const key = `${font.id}|${Math.round(fontSize)}|${char}`
      const hit = cache.get(key)
      if (hit !== undefined) return hit
      const effSize = fontSize * (font.scale ?? 1)
      ctx.font = `${font.weight} ${effSize}px ${font.family}`
      const w = ctx.measureText(char).width
      const result = Math.max(effSize * 0.22, w)
      cache.set(key, result)
      return result
    },
  }
}

interface ActiveBox {
  x: number
  y: number
  w: number
  h: number
}

function resolvePageBoxes(
  width: number,
  height: number,
  params: HandwritingParams,
  regions: WriteRegion[],
): ActiveBox[] {
  if (params.useRegions && regions.length > 0) {
    return regions.map((r) => ({
      x: r.x * width,
      y: r.y * height,
      w: Math.max(60, r.w * width),
      h: Math.max(40, r.h * height),
    }))
  }

  const mLeft = width * params.marginLeft
  const mRight = width * params.marginRight
  const mTop = height * params.marginTop
  const mBottom = height * params.marginBottom
  return [
    {
      x: mLeft,
      y: mTop,
      w: Math.max(120, width - mLeft - mRight),
      h: Math.max(120, height - mTop - mBottom),
    },
  ]
}

/**
 * Paginates paragraphs into multi-page positioned glyph layouts.
 * Handles both standard free-flow / lined / multi-region boxes AND
 * classic CJK composition grid snapping!
 */
export function paginateDocument(
  blocks: ParagraphBlock[],
  params: HandwritingParams,
  fonts: FontSlot[],
  regions: WriteRegion[],
): PaginatedPage[] {
  const paper = PAPER_PIXEL_SIZES[params.paperSize]
  const width = paper.width
  const height = paper.height
  const enabledFonts = fonts.filter((f) => f.enabled)
  const activeFonts = enabledFonts.length > 0 ? enabledFonts : [fonts[0]]
  const rng = mulberry32(params.seed)

  // Composition grid mode (when not using custom regions)
  if (params.paperTemplate === 'composition' && !params.useRegions) {
    return paginateCompositionGrid(blocks, params, activeFonts, width, height, rng)
  }

  const boxes = resolvePageBoxes(width, height, params, regions)
  const measurer = createMeasureHelper()
  const baseLineStep = params.fontSize * params.lineHeight

  const pages: PaginatedPage[] = []
  let currentGlyphs: PlacedGlyph[] = []
  let currentLineCount = 0
  let currentCharCount = 0
  let currentTypoCount = 0

  let boxIdx = 0
  let curBox = boxes[0]
  let cursorY = curBox.y + baseLineStep * 0.52

  const pushPage = () => {
    pages.push({
      pageIndex: pages.length,
      width,
      height,
      glyphs: currentGlyphs,
      lineCount: currentLineCount,
      charCount: currentCharCount,
      typoCount: currentTypoCount,
    })
    currentGlyphs = []
    currentLineCount = 0
    currentCharCount = 0
    currentTypoCount = 0
    boxIdx = 0
    curBox = boxes[0]
    cursorY = curBox.y + baseLineStep * 0.52
  }

  const advanceLine = (extraSpace = 0) => {
    const jitter = params.alignToPaperLines ? 0 : gaussianRandom(rng) * params.lineSpacingJitter
    cursorY += baseLineStep + extraSpace + jitter
    if (cursorY + params.fontSize * 0.4 > curBox.y + curBox.h) {
      if (boxIdx + 1 < boxes.length) {
        boxIdx++
        curBox = boxes[boxIdx]
        cursorY = curBox.y + baseLineStep * 0.52
      } else {
        pushPage()
      }
    }
  }

  interface TokenItem {
    char: string
    font: FontSlot
    fontSize: number
    width: number
    isTypo?: boolean
    typoStyle?: TypoStyle
  }

  const flushLine = (
    lineItems: TokenItem[],
    align: 'left' | 'center' | 'right',
    indentPx: number,
  ) => {
    if (lineItems.length === 0) return

    let totalW = 0
    const spacings: number[] = []
    for (let i = 0; i < lineItems.length; i++) {
      const item = lineItems[i]
      const sp =
        params.letterSpacing +
        gaussianRandom(rng) * params.letterSpacingJitter * (item.char === ' ' ? 0.4 : 1)
      spacings.push(sp)
      totalW += item.width + (i < lineItems.length - 1 ? sp : 0)
    }

    let startX = curBox.x + indentPx
    const availW = curBox.w - indentPx
    if (align === 'center') {
      startX = curBox.x + indentPx + Math.max(0, (availW - totalW) / 2)
    } else if (align === 'right') {
      startX = curBox.x + curBox.w - totalW
    }

    // Smooth human baseline wave + subtle line slant across the line
    const wavePhase = rng() * Math.PI * 2
    const waveFreq = (1.1 + rng() * 1.4) / Math.max(200, curBox.w)
    const slantRad = ((gaussianRandom(rng) * 0.4 + 0.6) * params.lineSlant * Math.PI) / 180
    const lineBaselineJitterY = gaussianRandom(rng) * (params.alignToPaperLines ? 1.4 : params.lineSpacingJitter * 0.5)

    let penX = startX
    for (let i = 0; i < lineItems.length; i++) {
      const item = lineItems[i]
      const cx = penX + item.width * 0.5
      const relX = cx - curBox.x
      const waveY = Math.sin(relX * waveFreq * Math.PI * 2 + wavePhase) * params.baselineWave
      const slantY = Math.tan(slantRad) * (relX - curBox.w * 0.5) * 0.28

      const ox = gaussianRandom(rng) * params.charOffsetX
      const oy = gaussianRandom(rng) * params.charOffsetY + waveY + slantY + lineBaselineJitterY
      const rotRad = (gaussianRandom(rng) * params.charRotation * Math.PI) / 180
      const inkAlpha = Math.max(
        0.42,
        Math.min(1, params.inkOpacity - Math.abs(gaussianRandom(rng)) * params.inkVariation),
      )

      if (item.char !== ' ' && item.char !== '\t') {
        currentGlyphs.push({
          char: item.char,
          x: cx + ox,
          y: cursorY + oy,
          fontSize: item.fontSize,
          rotationRad: rotRad,
          fontId: item.font.id,
          inkAlpha,
          isTypo: item.isTypo,
          typoStyle: item.typoStyle,
          glyphSeed: Math.floor(rng() * 0x7fffffff) || 1,
        })
        currentCharCount++
        if (item.isTypo) currentTypoCount++
      }

      penX += item.width + spacings[i]
    }
    currentLineCount++
  }

  for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
    const block = blocks[bIdx]
    const raw = block.text
    const align = block.align ?? params.align
    const indentCount =
      block.indentChars !== undefined
        ? block.indentChars
        : raw.trim().length > 0 && align === 'left'
          ? params.paragraphIndent
          : 0

    if (raw.trim().length === 0) {
      advanceLine()
      continue
    }

    const baseHeadingScale = block.isHeading ? 1.16 : 1
    const chars = Array.from(raw)
    let isFirstLineOfPara = true
    let lineItems: TokenItem[] = []
    let lineWidth = 0

    const getIndentPx = () => (isFirstLineOfPara ? indentCount * params.fontSize : 0)

    const buildItem = (ch: string, isTypo = false): TokenItem => {
      const font = pickWeightedFont(activeFonts, rng)
      const jitterScale = 1 + gaussianRandom(rng) * params.fontSizeJitter
      const fontSize = Math.max(12, params.fontSize * baseHeadingScale * jitterScale)
      let w = measurer.measure(ch, font, fontSize)
      if (params.punctuationSqueeze && HALF_WIDTH_PUNCT.has(ch)) {
        w = Math.min(w, fontSize * 0.62)
      }
      if (ch === ' ') w = fontSize * 0.38
      if (ch === '\t') w = fontSize * 1.4
      return {
        char: ch,
        font,
        fontSize,
        width: w,
        isTypo,
        typoStyle: isTypo ? params.typoStyle : undefined,
      }
    }

    const pushToken = (item: TokenItem) => {
      const maxW = curBox.w - getIndentPx()
      const nextW = lineWidth + item.width + (lineItems.length > 0 ? params.letterSpacing : 0)

      // Allow slight natural right-edge overhang for closing punctuation (kinsoku)
      const allowOverhang = CLOSING_PUNCT.has(item.char) ? params.fontSize * 0.45 : 0
      if (lineItems.length > 0 && nextW > maxW + allowOverhang) {
        // Avoid leaving opening punctuation stranded at end of line
        let carry: TokenItem | undefined
        if (
          lineItems.length > 1 &&
          OPENING_PUNCT.has(lineItems[lineItems.length - 1].char)
        ) {
          carry = lineItems.pop()
        }

        flushLine(lineItems, align, getIndentPx())
        isFirstLineOfPara = false
        advanceLine()
        lineItems = carry ? [carry] : []
        lineWidth = carry ? carry.width : 0
      }

      if (lineItems.length > 0) lineWidth += params.letterSpacing
      lineItems.push(item)
      lineWidth += item.width
    }

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i]
      // Optional typo + cross-out injection
      if (
        params.typoRate > 0 &&
        ch.trim().length > 0 &&
        !CLOSING_PUNCT.has(ch) &&
        !OPENING_PUNCT.has(ch) &&
        rng() < params.typoRate
      ) {
        const wrong = pickWrongChar(ch, rng)
        pushToken(buildItem(wrong, true))
      }
      pushToken(buildItem(ch, false))
    }

    if (lineItems.length > 0) {
      flushLine(lineItems, align, getIndentPx())
    }

    if (bIdx < blocks.length - 1) {
      const extraParaGap = params.alignToPaperLines ? 0 : baseLineStep * params.paragraphSpacing
      advanceLine(extraParaGap)
    }
  }

  if (currentGlyphs.length > 0 || pages.length === 0) {
    pages.push({
      pageIndex: pages.length,
      width,
      height,
      glyphs: currentGlyphs,
      lineCount: currentLineCount,
      charCount: currentCharCount,
      typoCount: currentTypoCount,
    })
  }

  return pages
}

/**
 * Dedicated grid-snapping paginator for classic Chinese/Japanese composition paper.
 */
function paginateCompositionGrid(
  blocks: ParagraphBlock[],
  params: HandwritingParams,
  activeFonts: FontSlot[],
  width: number,
  height: number,
  rng: () => number,
): PaginatedPage[] {
  const m = computeCompositionMetrics(width, height, params)
  const pages: PaginatedPage[] = []
  let glyphs: PlacedGlyph[] = []
  let charCount = 0
  let typoCount = 0
  let row = 0
  let col = 0

  const flushPage = () => {
    pages.push({
      pageIndex: pages.length,
      width,
      height,
      glyphs,
      lineCount: Math.min(m.rows, row + (col > 0 ? 1 : 0)),
      charCount,
      typoCount,
    })
    glyphs = []
    charCount = 0
    typoCount = 0
    row = 0
    col = 0
  }

  const nextRow = () => {
    col = 0
    row++
    if (row >= m.rows) {
      flushPage()
    }
  }

  const placeInCell = (ch: string, isTypo: boolean) => {
    // Kinsoku: if closing punctuation falls on col 0, tuck it neatly at end of previous cell or keep clean
    if (col >= m.cols) {
      nextRow()
    }
    const font = pickWeightedFont(activeFonts, rng)
    const maxCellFont = m.cellSize * 0.8
    const baseSize = Math.min(params.fontSize, maxCellFont)
    const fontSize = Math.max(12, baseSize * (1 + gaussianRandom(rng) * params.fontSizeJitter))
    const cx = m.originX + col * m.cellSize + m.cellSize * 0.5
    const cy = m.originY + row * (m.cellSize + m.rowGap) + m.cellSize * 0.52

    const ox = Math.max(-m.cellSize * 0.14, Math.min(m.cellSize * 0.14, gaussianRandom(rng) * params.charOffsetX * 0.7))
    const oy = Math.max(-m.cellSize * 0.14, Math.min(m.cellSize * 0.14, gaussianRandom(rng) * params.charOffsetY * 0.7))
    const rotRad = (gaussianRandom(rng) * params.charRotation * Math.PI) / 180
    const inkAlpha = Math.max(
      0.45,
      Math.min(1, params.inkOpacity - Math.abs(gaussianRandom(rng)) * params.inkVariation),
    )

    if (ch !== ' ' && ch !== '\t') {
      glyphs.push({
        char: ch,
        x: cx + ox,
        y: cy + oy,
        fontSize,
        rotationRad: rotRad,
        fontId: font.id,
        inkAlpha,
        isTypo,
        typoStyle: isTypo ? params.typoStyle : undefined,
        glyphSeed: Math.floor(rng() * 0x7fffffff) || 1,
      })
      charCount++
      if (isTypo) typoCount++
    }
    col++
  }

  for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
    const block = blocks[bIdx]
    const raw = block.text
    if (raw.trim().length === 0) {
      nextRow()
      continue
    }

    const align = block.align ?? params.align
    const chars = Array.from(raw)
    if (align === 'center' && chars.length < m.cols) {
      col = Math.floor((m.cols - chars.length) / 2)
    } else if (align === 'right' && chars.length < m.cols) {
      col = Math.max(0, m.cols - chars.length)
    } else {
      const indent =
        block.indentChars !== undefined ? block.indentChars : params.paragraphIndent
      col = Math.min(m.cols - 1, Math.max(0, indent))
    }

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i]
      if (
        params.typoRate > 0 &&
        ch.trim().length > 0 &&
        !CLOSING_PUNCT.has(ch) &&
        !OPENING_PUNCT.has(ch) &&
        rng() < params.typoRate
      ) {
        placeInCell(pickWrongChar(ch, rng), true)
      }
      placeInCell(ch, false)
    }

    if (bIdx < blocks.length - 1) {
      nextRow()
    }
  }

  if (glyphs.length > 0 || pages.length === 0) {
    pages.push({
      pageIndex: pages.length,
      width,
      height,
      glyphs,
      lineCount: Math.min(m.rows, row + (col > 0 ? 1 : 0)),
      charCount,
      typoCount,
    })
  }

  return pages
}

function drawTypoCrossOut(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  style: TypoStyle,
  inkColor: string,
  alpha: number,
  seed: number,
) {
  const rng = mulberry32(seed ^ 0x2f1a9)
  ctx.save()
  ctx.strokeStyle = inkColor
  ctx.globalAlpha = Math.min(1, alpha * 0.92)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const r = size * 0.44

  if (style === 'strikethrough') {
    ctx.lineWidth = Math.max(1.2, size * 0.065)
    for (let k = -1; k <= 1; k += 2) {
      const yOff = k * size * 0.1 + (rng() - 0.5) * size * 0.05
      ctx.beginPath()
      ctx.moveTo(cx - r * 1.05, cy + yOff + (rng() - 0.5) * 2)
      ctx.quadraticCurveTo(
        cx,
        cy + yOff + (rng() - 0.5) * size * 0.12,
        cx + r * 1.05,
        cy + yOff + (rng() - 0.5) * 2,
      )
      ctx.stroke()
    }
  } else if (style === 'cross') {
    ctx.lineWidth = Math.max(1.3, size * 0.07)
    ctx.beginPath()
    ctx.moveTo(cx - r * 0.85, cy - r * 0.78)
    ctx.lineTo(cx + r * 0.88, cy + r * 0.82)
    ctx.moveTo(cx + r * 0.85, cy - r * 0.75)
    ctx.lineTo(cx - r * 0.82, cy + r * 0.85)
    ctx.stroke()
  } else {
    // Organic hand-scribbled zig-zag smudge
    ctx.lineWidth = Math.max(1.4, size * 0.08)
    ctx.beginPath()
    const steps = 6
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = cx - r + (i % 2 === 0 ? 0.1 : 1.9) * r + (rng() - 0.5) * r * 0.35
      const y = cy - r * 0.75 + t * r * 1.55 + (rng() - 0.5) * r * 0.25
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  ctx.restore()
}

export interface RenderAssets {
  fonts: FontSlot[]
  customPaperImage?: HTMLImageElement | null
}

/**
 * Renders a single `PaginatedPage` onto `targetCanvas` at `scale` (e.g. 0.65 for fast preview, 1.0 for crisp export).
 */
export function renderPageToCanvas(
  page: PaginatedPage,
  params: HandwritingParams,
  targetCanvas: HTMLCanvasElement,
  assets: RenderAssets,
  scale = 1,
): number {
  const t0 = performance.now()
  const outW = Math.max(1, Math.round(page.width * scale))
  const outH = Math.max(1, Math.round(page.height * scale))

  if (targetCanvas.width !== outW || targetCanvas.height !== outH) {
    targetCanvas.width = outW
    targetCanvas.height = outH
  }

  // Render flat sheet on a working canvas (directly onto targetCanvas if perspective is disabled)
  const workCanvas = params.enablePerspective ? document.createElement('canvas') : targetCanvas
  if (params.enablePerspective) {
    workCanvas.width = outW
    workCanvas.height = outH
  }
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true })!

  // 1. Paper layer
  drawPaperBackground(ctx, outW, outH, params, scale, assets.customPaperImage)

  // 2. Ink layer (drawn separately when multiply blend is enabled so ink integrates naturally with paper texture)
  const inkCanvas = params.blendMultiply ? document.createElement('canvas') : workCanvas
  if (params.blendMultiply) {
    inkCanvas.width = outW
    inkCanvas.height = outH
  }
  const inkCtx = inkCanvas.getContext('2d')!

  const fontMap = new Map(assets.fonts.map((f) => [f.id, f]))
  const fallbackFont = assets.fonts[0]

  const strokeCfg = {
    offsetSigma: params.strokeOffsetSigma * scale,
    rotateSigmaRad: (params.strokeRotateSigma * Math.PI) / 180,
    scaleSigma: params.strokeScaleSigma,
    inkVariation: params.inkVariation,
    strokeWeight: params.strokeWeight * scale,
    inkBleed: params.inkBleed * scale,
  }

  for (let i = 0; i < page.glyphs.length; i++) {
    const g = page.glyphs[i]
    const slot = fontMap.get(g.fontId) ?? fallbackFont
    const effSize = g.fontSize * (slot.scale ?? 1) * scale
    const fontCss = `${slot.weight} ${effSize.toFixed(1)}px ${slot.family}`
    const gx = g.x * scale
    const gy = g.y * scale

    if (params.enableStrokePerturb) {
      drawPerturbedGlyph(
        inkCtx,
        g.char,
        gx,
        gy,
        fontCss,
        effSize,
        params.inkColor,
        g.inkAlpha,
        g.rotationRad,
        g.glyphSeed,
        strokeCfg,
      )
    } else {
      inkCtx.save()
      inkCtx.translate(gx, gy)
      inkCtx.rotate(g.rotationRad)
      inkCtx.globalAlpha = g.inkAlpha
      inkCtx.font = fontCss
      inkCtx.fillStyle = params.inkColor
      inkCtx.textAlign = 'center'
      inkCtx.textBaseline = 'middle'
      if (params.inkBleed > 0.05) {
        inkCtx.shadowColor = params.inkColor
        inkCtx.shadowBlur = params.inkBleed * scale
      }
      inkCtx.fillText(g.char, 0, 0)
      if (params.strokeWeight > 0.05) {
        inkCtx.strokeStyle = params.inkColor
        inkCtx.lineWidth = params.strokeWeight * scale
        inkCtx.lineJoin = 'round'
        inkCtx.strokeText(g.char, 0, 0)
      }
      inkCtx.restore()
    }

    if (g.isTypo && g.typoStyle) {
      drawTypoCrossOut(
        inkCtx,
        gx,
        gy,
        effSize,
        g.typoStyle,
        params.inkColor,
        g.inkAlpha,
        g.glyphSeed,
      )
    }
  }

  if (params.blendMultiply) {
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(inkCanvas, 0, 0)
    ctx.restore()
  }

  // 3. Realistic photo post-processing (grain, folds, lighting, noise, softness)
  applyPhotoRealismPostProcess(ctx, outW, outH, params)

  // 4. Optional 4-corner perspective warp
  if (params.enablePerspective) {
    const targetCtx = targetCanvas.getContext('2d', { willReadFrequently: true })!
    applyPerspectiveWarp(workCanvas, targetCtx, params.perspectiveQuad, params.perspectiveBgColor)
  }

  return Math.round(performance.now() - t0)
}
